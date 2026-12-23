import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { recordAuditLog, requireActor } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  const auth = await requireActor(request, 'gudang.receiving');
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { restockId, productId, qty, receivedQty, catatan, userId } = await request.json();

    if (!restockId) {
      return NextResponse.json(
        { error: 'ID PO wajib diisi' },
        { status: 400 }
      );
    }

    // Get PO details to prevent duplicate verification
    const { data: restock, error: restockError } = await supabaseAdmin
      .from('restock_orders')
      .select('id, no_po, product_id, qty, status_pembayaran, status_pengiriman, restock_request_id')
      .eq('id', restockId)
      .single();

    if (restockError || !restock) {
      return NextResponse.json(
        { error: 'Purchase Order tidak ditemukan' },
        { status: 404 }
      );
    }

    if (restock.status_pengiriman === 'Tiba di Gudang') {
      return NextResponse.json(
        { error: `PO ${restock.no_po} sudah diverifikasi sebelumnya` },
        { status: 400 }
      );
    }

    if (restock.status_pembayaran !== 'Lunas') {
      return NextResponse.json(
        { error: `PO ${restock.no_po} belum berstatus Lunas / disetujui Manajer` },
        { status: 400 }
      );
    }

    const finalProductId = Number(productId || restock.product_id);
    const finalQty = Number(receivedQty ?? qty ?? restock.qty);

    if (!finalQty || finalQty <= 0) {
      return NextResponse.json(
        { error: 'Jumlah barang diterima harus lebih dari 0' },
        { status: 400 }
      );
    }

    // Update restock order status
    const { error: updatePoError } = await supabaseAdmin
      .from('restock_orders')
      .update({ status_pengiriman: 'Tiba di Gudang' })
      .eq('id', restockId);

    if (updatePoError) throw updatePoError;

    // Increment product stock using RPC first, fallback to manual update
    const { error: rpcError } = await supabaseAdmin.rpc('increment_stock', {
      product_id_param: finalProductId,
      qty_param: finalQty,
    });

    if (rpcError) {
      const { data: product } = await supabaseAdmin
        .from('products')
        .select('stok')
        .eq('id', finalProductId)
        .single();

      await supabaseAdmin
        .from('products')
        .update({ stok: (product?.stok || 0) + finalQty })
        .eq('id', finalProductId);
    }

    // Insert stock log
    if (userId) {
      await supabaseAdmin.from('stock_logs').insert({
        product_id: finalProductId,
        jenis_transaksi: 'Masuk',
        jumlah: finalQty,
        keterangan: `Restock dari PO ${restock.no_po}${catatan ? ` - ${catatan}` : ''}`,
        user_id: userId,
      });
    }

    // Mark linked restock_requests (SIAP_DITERIMA_GUDANG or Diproses) as 'Selesai'
    if (restock.restock_request_id) {
      await supabaseAdmin
        .from('restock_requests')
        .update({
          status: 'Selesai',
          updated_at: new Date().toISOString(),
        })
        .eq('id', restock.restock_request_id);
    } else {
      await supabaseAdmin
        .from('restock_requests')
        .update({
          status: 'Selesai',
          updated_at: new Date().toISOString(),
        })
        .eq('product_id', finalProductId)
        .in('status', ['Diproses', 'SIAP_DITERIMA_GUDANG']);
    }

    await recordAuditLog({
      actorId: auth.actor.id,
      actorName: auth.actor.nama,
      actorRole: auth.actor.role,
      action: 'GOODS_RECEIVED',
      entityType: 'restock_order',
      entityId: restockId,
      metadata: { no_po: restock.no_po, qty: finalQty },
    });

    return NextResponse.json({
      success: true,
      message: `Barang masuk dari ${restock.no_po} (${finalQty} unit) berhasil diverifikasi`,
    });
  } catch (error) {
    console.error('Error verifying arrival:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
