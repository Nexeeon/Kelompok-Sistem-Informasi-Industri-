import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  try {
    const { orderId, action = 'complete' } = await request.json();

    const requiredPerms =
      action === 'start'
        ? (['gudang.picking', 'gudang.packing'] as const)
        : (['gudang.packing'] as const);

    const auth = await requireActor(request, [...requiredPerms]);
    if ('errorResponse' in auth) return auth.errorResponse;
    const { actor } = auth;

    if (!orderId) {
      return NextResponse.json(
        { error: 'ID pesanan wajib diisi' },
        { status: 400 }
      );
    }

    // Fetch current order status & number
    const { data: order, error: orderError } = await supabaseAdmin
      .from('sales_orders')
      .select('id, no_pesanan, status')
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      return NextResponse.json(
        { error: 'Pesanan tidak ditemukan' },
        { status: 404 }
      );
    }

    // Fetch latest proofs for sequential validation
    const { data: latestProofs, error: proofErr } = await supabaseAdmin
      .from('order_fulfillment_proofs')
      .select('id, stage')
      .eq('sales_order_id', orderId)
      .eq('is_latest', true);

    if (proofErr && (proofErr.code === '42P01' || proofErr.message?.includes('does not exist'))) {
      return NextResponse.json(
        {
          error:
            'Tabel bukti foto belum tersedia di Supabase. Jalankan migrasi supabase/migrations/20261223_revisi_dosen.sql terlebih dahulu.',
        },
        { status: 400 }
      );
    }

    const hasPickingProof = (latestProofs || []).some((p: any) => p.stage === 'PICKING');
    const hasPackingProof = (latestProofs || []).some((p: any) => p.stage === 'PACKING');

    // Action: 'start' (Selesai Picking -> Masuk Tahap Packing / 'Diproses Gudang')
    if (action === 'start') {
      if (order.status !== 'Menunggu Gudang') {
        return NextResponse.json(
          { error: `Pesanan berstatus "${order.status}", tidak dapat diproses tahap picking` },
          { status: 400 }
        );
      }

      if (!hasPickingProof) {
        return NextResponse.json(
          {
            error:
              'Wajib mengunggah minimal 1 foto bukti PICKING terlebih dahulu sebelum melanjutkan ke tahap Packing.',
          },
          { status: 400 }
        );
      }

      const { error: updateErr } = await supabaseAdmin
        .from('sales_orders')
        .update({ status: 'Diproses Gudang' })
        .eq('id', orderId);

      if (updateErr) throw updateErr;

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'ORDER_PICKING_COMPLETED',
        entityType: 'sales_order',
        entityId: orderId,
        metadata: { no_pesanan: order.no_pesanan },
      });

      return NextResponse.json({
        success: true,
        status: 'Diproses Gudang',
        message: `Picking pesanan ${order.no_pesanan} selesai. Silakan lanjutkan proses Packing & unggah foto bukti packing.`,
      });
    }

    // Action: Mark shipped / completed ('Siap Dikirim' -> 'Selesai')
    if (action === 'ship') {
      if (order.status !== 'Siap Dikirim') {
        return NextResponse.json(
          { error: `Pesanan berstatus "${order.status}", harus "Siap Dikirim" terlebih dahulu` },
          { status: 400 }
        );
      }

      const { error: updateErr } = await supabaseAdmin
        .from('sales_orders')
        .update({ status: 'Selesai' })
        .eq('id', orderId);

      if (updateErr) throw updateErr;

      return NextResponse.json({
        success: true,
        status: 'Selesai',
        message: `Pesanan ${order.no_pesanan} selesai dikirim`,
      });
    }

    // Default Action: 'complete' packing ('Menunggu Gudang' | 'Diproses Gudang' -> 'Siap Dikirim')
    if (!['Menunggu Gudang', 'Diproses Gudang'].includes(order.status)) {
      return NextResponse.json(
        { error: `Pesanan ${order.no_pesanan} sudah berstatus "${order.status}"` },
        { status: 400 }
      );
    }

    if (!hasPickingProof) {
      return NextResponse.json(
        {
          error:
            'Wajib mengunggah foto bukti PICKING terlebih dahulu sebelum menyelesaikan Packing.',
        },
        { status: 400 }
      );
    }

    if (!hasPackingProof) {
      return NextResponse.json(
        {
          error:
            'Wajib mengunggah minimal 1 foto bukti PACKING terlebih dahulu sebelum mengubah status menjadi Siap Dikirim.',
        },
        { status: 400 }
      );
    }

    // Get order items
    const { data: items, error: itemsError } = await supabaseAdmin
      .from('sales_order_items')
      .select('product_id, qty')
      .eq('sales_order_id', orderId);

    if (itemsError) throw itemsError;

    // Validate stock availability before decrementing
    for (const item of items || []) {
      const { data: product } = await supabaseAdmin
        .from('products')
        .select('stok, nama_produk')
        .eq('id', item.product_id)
        .single();

      if (!product) {
        return NextResponse.json(
          { error: `Produk ID ${item.product_id} tidak ditemukan` },
          { status: 404 }
        );
      }

      if ((product.stok || 0) < item.qty) {
        return NextResponse.json(
          {
            error: `Stok "${product.nama_produk}" tidak mencukupi (${product.stok} tersedia, butuh ${item.qty})`,
          },
          { status: 400 }
        );
      }
    }

    // Update stock for each item and create logs
    for (const item of items || []) {
      const { error: rpcError } = await supabaseAdmin.rpc('decrement_stock', {
        product_id_param: item.product_id,
        qty_param: item.qty,
      });

      if (rpcError) {
        const { data: product } = await supabaseAdmin
          .from('products')
          .select('stok')
          .eq('id', item.product_id)
          .single();

        await supabaseAdmin
          .from('products')
          .update({ stok: Math.max(0, (product?.stok || 0) - item.qty) })
          .eq('id', item.product_id);
      }

      await supabaseAdmin.from('stock_logs').insert({
        product_id: item.product_id,
        jenis_transaksi: 'Keluar',
        jumlah: item.qty,
        keterangan: `Packing pesanan ${order.no_pesanan}`,
        user_id: actor.id,
      });
    }

    // Update order status to Siap Dikirim
    const { error: statusErr } = await supabaseAdmin
      .from('sales_orders')
      .update({ status: 'Siap Dikirim' })
      .eq('id', orderId);

    if (statusErr) throw statusErr;

    await createAppNotifications([
      {
        targetRole: 'sales',
        title: `Pesanan Siap Dikirim: ${order.no_pesanan}`,
        message: `Packing pesanan ${order.no_pesanan} telah selesai dengan bukti foto oleh ${actor.nama}.`,
        referenceType: 'sales_order',
        referenceId: order.id,
      },
      {
        targetRole: 'admin',
        title: `Pesanan Siap Dikirim: ${order.no_pesanan}`,
        message: `Packing pesanan ${order.no_pesanan} telah selesai dengan bukti foto oleh ${actor.nama}.`,
        referenceType: 'sales_order',
        referenceId: order.id,
      },
    ]);

    await recordAuditLog({
      actorId: actor.id,
      actorName: actor.nama,
      actorRole: actor.role,
      action: 'ORDER_PACKING_COMPLETED',
      entityType: 'sales_order',
      entityId: orderId,
      metadata: { no_pesanan: order.no_pesanan },
    });

    return NextResponse.json({
      success: true,
      status: 'Siap Dikirim',
      message: `Packing pesanan ${order.no_pesanan} selesai & stok diperbarui`,
    });
  } catch (error) {
    console.error('Error processing packing:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
