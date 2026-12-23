import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';
import { uploadFileToSupabaseStorage } from '@/lib/storage-server';
import { WAREHOUSE_PROOFS_BUCKET } from '@/lib/storage';

type ConditionStatus = 'BAGUS' | 'RUSAK_RETUR' | 'SEBAGIAN_RUSAK';

export async function POST(request: NextRequest) {
  const auth = await requireActor(request, 'gudang.receiving');
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const restockId = Number(formData.get('restockId'));
    const productIdRaw = formData.get('productId');
    const conditionStatus = String(formData.get('conditionStatus') || 'BAGUS') as ConditionStatus;
    const goodQty = Number(formData.get('goodQty') || 0);
    const damagedQty = Number(formData.get('damagedQty') || 0);
    const catatan = String(formData.get('catatan') || '').trim();
    const photo = formData.get('photo');

    if (!restockId) {
      return NextResponse.json({ error: 'ID PO wajib diisi' }, { status: 400 });
    }

    if (!['BAGUS', 'RUSAK_RETUR', 'SEBAGIAN_RUSAK'].includes(conditionStatus)) {
      return NextResponse.json({ error: 'Status kondisi barang tidak valid' }, { status: 400 });
    }

    if (!(photo instanceof File) || photo.size <= 0) {
      return NextResponse.json(
        { error: 'Foto bukti kondisi barang wajib diunggah (JPG, PNG, atau WEBP, maks 5 MB)' },
        { status: 400 }
      );
    }

    if ((conditionStatus === 'RUSAK_RETUR' || conditionStatus === 'SEBAGIAN_RUSAK') && !catatan) {
      return NextResponse.json(
        { error: 'Catatan / alasan kerusakan wajib diisi untuk barang rusak' },
        { status: 400 }
      );
    }

    if (conditionStatus === 'BAGUS' && goodQty <= 0) {
      return NextResponse.json(
        { error: 'Jumlah barang bagus harus lebih dari 0' },
        { status: 400 }
      );
    }

    if (conditionStatus === 'RUSAK_RETUR' && damagedQty <= 0) {
      return NextResponse.json(
        { error: 'Jumlah barang rusak harus lebih dari 0' },
        { status: 400 }
      );
    }

    if (conditionStatus === 'SEBAGIAN_RUSAK' && (goodQty <= 0 || damagedQty <= 0)) {
      return NextResponse.json(
        { error: 'Untuk kondisi Sebagian Rusak, jumlah bagus dan jumlah rusak masing-masing harus lebih dari 0' },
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
      return NextResponse.json({ error: 'Purchase Order tidak ditemukan' }, { status: 404 });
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

    const finalProductId = Number(productIdRaw || restock.product_id);
    const requestRefId = restock.restock_request_id || restock.id;

    // Upload proof photo to Supabase Storage
    const { publicUrl, filePath } = await uploadFileToSupabaseStorage({
      bucket: WAREHOUSE_PROOFS_BUCKET,
      pathPrefix: `receiving/${requestRefId}/${conditionStatus}`,
      file: photo,
    });

    // Save receiving proof record
    const { error: proofError } = await supabaseAdmin.from('receiving_proofs').insert({
      restock_order_id: restock.id,
      restock_request_id: restock.restock_request_id || null,
      product_id: finalProductId,
      condition_status: conditionStatus,
      good_qty: goodQty,
      damaged_qty: damagedQty,
      photo_url: publicUrl,
      storage_path: filePath,
      notes: catatan || null,
      uploaded_by: auth.actor.id,
      uploaded_by_name: auth.actor.nama,
    });

    if (proofError) {
      console.warn('receiving_proofs insert warning:', proofError.message);
    }

    // Update restock order status
    const { error: updatePoError } = await supabaseAdmin
      .from('restock_orders')
      .update({ status_pengiriman: 'Tiba di Gudang' })
      .eq('id', restockId);

    if (updatePoError) throw updatePoError;

    // Increment product stock ONLY for goodQty
    if (goodQty > 0) {
      const { error: rpcError } = await supabaseAdmin.rpc('increment_stock', {
        product_id_param: finalProductId,
        qty_param: goodQty,
      });

      if (rpcError) {
        const { data: product } = await supabaseAdmin
          .from('products')
          .select('stok')
          .eq('id', finalProductId)
          .single();

        await supabaseAdmin
          .from('products')
          .update({ stok: (product?.stok || 0) + goodQty })
          .eq('id', finalProductId);
      }

      await supabaseAdmin.from('stock_logs').insert({
        product_id: finalProductId,
        jenis_transaksi: 'Masuk',
        jumlah: goodQty,
        keterangan: `Restock dari PO ${restock.no_po}${catatan ? ` - ${catatan}` : ''}`,
        user_id: auth.actor.id,
      });
    }

    // Record damaged items into return flow (stock_logs with [RETURN PO ...])
    if (damagedQty > 0) {
      await supabaseAdmin.from('stock_logs').insert({
        product_id: finalProductId,
        jenis_transaksi: 'Retur',
        jumlah: damagedQty,
        keterangan: `[RETURN PO ${restock.no_po}] ${catatan} | Status: Menunggu Penggantian Supplier`,
        user_id: auth.actor.id,
      });
    }

    // Mark linked restock_requests as 'Selesai'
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

    // Send notifications to Admin and Manajer
    const isDamaged = conditionStatus === 'RUSAK_RETUR' || conditionStatus === 'SEBAGIAN_RUSAK';
    const notifTitle = isDamaged
      ? `Barang Pengadaan Rusak / Perlu Retur — ${restock.no_po}`
      : `Barang Pengadaan Diterima (Bagus) — ${restock.no_po}`;
    const notifMessage = isDamaged
      ? `PO ${restock.no_po} diterima dengan ${damagedQty} unit rusak${goodQty > 0 ? ` (${goodQty} unit bagus masuk stok)` : ''}. Alasan: ${catatan}. Perlu tindak lanjut retur ke supplier.`
      : `PO ${restock.no_po} (${goodQty} unit) telah diterima dalam kondisi baik dan stok aktif sudah bertambah.`;

    await createAppNotifications([
      {
        targetRole: 'admin',
        title: notifTitle,
        message: notifMessage,
        referenceType: 'restock_order',
        referenceId: restock.id,
      },
      {
        targetRole: 'manajer',
        title: notifTitle,
        message: notifMessage,
        referenceType: 'restock_order',
        referenceId: restock.id,
      },
    ]);

    await recordAuditLog({
      actorId: auth.actor.id,
      actorName: auth.actor.nama,
      actorRole: auth.actor.role,
      action: isDamaged ? 'GOODS_RECEIVED_WITH_DAMAGE' : 'GOODS_RECEIVED',
      entityType: 'restock_order',
      entityId: restockId,
      metadata: {
        no_po: restock.no_po,
        condition_status: conditionStatus,
        good_qty: goodQty,
        damaged_qty: damagedQty,
        photo_url: publicUrl,
      },
    });

    return NextResponse.json({
      success: true,
      message: isDamaged
        ? `Verifikasi PO ${restock.no_po} selesai. ${goodQty} unit masuk stok, ${damagedQty} unit dicatat ke retur.`
        : `PO ${restock.no_po} berhasil diverifikasi (+${goodQty} stok).`,
      photoUrl: publicUrl,
    });
  } catch (error: any) {
    console.error('Error in verify-arrival POST:', error);
    return NextResponse.json(
      { error: error?.message || 'Gagal memverifikasi kedatangan barang' },
      { status: 500 }
    );
  }
}
