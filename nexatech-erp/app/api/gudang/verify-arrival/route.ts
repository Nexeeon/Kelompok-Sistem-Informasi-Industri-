import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';
import { uploadFileToSupabaseStorage } from '@/lib/storage-server';
import { WAREHOUSE_PROOFS_BUCKET } from '@/lib/storage';

type ConditionStatus =
  | 'BAGUS'
  | 'RUSAK'
  | 'HILANG'
  | 'SEBAGIAN'
  | 'RUSAK_RETUR'
  | 'SEBAGIAN_RUSAK';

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

    const allowedConditions: ConditionStatus[] = [
      'BAGUS',
      'RUSAK',
      'HILANG',
      'SEBAGIAN',
      'RUSAK_RETUR',
      'SEBAGIAN_RUSAK',
    ];
    if (!allowedConditions.includes(conditionStatus)) {
      return NextResponse.json({ error: 'Status kondisi barang tidak valid' }, { status: 400 });
    }

    const isHilang = conditionStatus === 'HILANG';
    const isBagus = conditionStatus === 'BAGUS';
    const isPartial = conditionStatus === 'SEBAGIAN' || conditionStatus === 'SEBAGIAN_RUSAK';
    const isFullProblem = conditionStatus === 'RUSAK' || conditionStatus === 'RUSAK_RETUR' || isHilang;

    const hasPhoto = photo instanceof File && photo.size > 0;
    if (!isHilang && !hasPhoto) {
      return NextResponse.json(
        { error: 'Foto bukti kondisi barang wajib diunggah (JPG, PNG, atau WEBP, maks 5 MB)' },
        { status: 400 }
      );
    }

    if (!isBagus && !catatan) {
      return NextResponse.json(
        { error: 'Catatan / alasan kerusakan atau kehilangan wajib diisi' },
        { status: 400 }
      );
    }

    if (isBagus && goodQty <= 0) {
      return NextResponse.json(
        { error: 'Jumlah barang bagus harus lebih dari 0' },
        { status: 400 }
      );
    }

    if (isFullProblem && damagedQty <= 0) {
      return NextResponse.json(
        { error: 'Jumlah barang bermasalah (rusak/hilang) harus lebih dari 0' },
        { status: 400 }
      );
    }

    if (isPartial && (goodQty <= 0 || damagedQty <= 0)) {
      return NextResponse.json(
        { error: 'Untuk kondisi Sebagian, jumlah bagus dan jumlah bermasalah masing-masing harus lebih dari 0' },
        { status: 400 }
      );
    }

    // Get PO details to prevent duplicate verification
    const { data: restock, error: restockError } = await supabaseAdmin
      .from('restock_orders')
      .select('id, no_po, product_id, qty, status_pembayaran, status_pengiriman, restock_request_id, latest_invoice_id')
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
        { error: `PO ${restock.no_po} belum berstatus Sudah Terbayar / Lunas` },
        { status: 400 }
      );
    }

    const finalProductId = Number(productIdRaw || restock.product_id);
    const requestRefId = restock.restock_request_id || restock.id;

    let publicUrl = '';
    let filePath = '';
    if (hasPhoto && photo instanceof File) {
      const uploaded = await uploadFileToSupabaseStorage({
        bucket: WAREHOUSE_PROOFS_BUCKET,
        pathPrefix: `receiving/${requestRefId}/${conditionStatus}`,
        file: photo,
      });
      publicUrl = uploaded.publicUrl;
      filePath = uploaded.filePath;
    }

    // Save receiving proof record if photo exists
    if (publicUrl) {
      const mappedProofCondition = isBagus
        ? 'BAGUS'
        : isPartial
        ? 'SEBAGIAN_RUSAK'
        : 'RUSAK_RETUR';
      const { error: proofError } = await supabaseAdmin.from('receiving_proofs').insert({
        restock_order_id: restock.id,
        restock_request_id: restock.restock_request_id || null,
        product_id: finalProductId,
        condition_status: mappedProofCondition,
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

    // If there are damaged/missing items, insert into procurement_returns + stock_logs
    const hasProblem = !isBagus && damagedQty > 0;
    if (hasProblem) {
      const returnCondition = isHilang ? 'HILANG' : isPartial ? 'SEBAGIAN' : 'RUSAK';

      const { error: retErr } = await supabaseAdmin.from('procurement_returns').insert({
        restock_order_id: restock.id,
        restock_request_id: restock.restock_request_id || null,
        invoice_id: restock.latest_invoice_id || null,
        product_id: finalProductId,
        condition: returnCondition,
        affected_qty: damagedQty,
        warehouse_notes: catatan,
        proof_url: publicUrl || null,
        proof_path: filePath || null,
        return_status: 'PERLU_PENGEMBALIAN',
        submitted_by: auth.actor.id,
      });

      if (retErr) {
        console.warn('procurement_returns insert warning:', retErr.message);
      }

      await supabaseAdmin.from('stock_logs').insert({
        product_id: finalProductId,
        jenis_transaksi: 'Retur',
        jumlah: damagedQty,
        keterangan: `[RETURN PO ${restock.no_po}] (${returnCondition}) ${catatan} | Status: Perlu Pengembalian ke Pemasok`,
        user_id: auth.actor.id,
      });
    }

    // Update linked restock_requests status
    const nextRequestStatus = hasProblem ? 'PERLU_PENGEMBALIAN' : 'Selesai';
    if (restock.restock_request_id) {
      await supabaseAdmin
        .from('restock_requests')
        .update({
          status: nextRequestStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', restock.restock_request_id);
    } else {
      await supabaseAdmin
        .from('restock_requests')
        .update({
          status: nextRequestStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('product_id', finalProductId)
        .in('status', ['Diproses', 'SIAP_DITERIMA_GUDANG']);
    }

    // Send notifications
    if (hasProblem) {
      const label = isHilang ? 'Hilang' : isPartial ? 'Sebagian Rusak/Hilang' : 'Rusak';
      await createAppNotifications([
        {
          targetRole: 'admin',
          title: `Barang Pengadaan ${label} / Perlu Pengembalian — ${restock.no_po}`,
          message: `PO ${restock.no_po} dilaporkan ${label} (${damagedQty} unit bermasalah${goodQty > 0 ? `, ${goodQty} unit bagus masuk stok` : ''}). Catatan: ${catatan}. Segera ajukan pengembalian ke pemasok.`,
          referenceType: 'restock_order',
          referenceId: restock.id,
        },
        {
          targetRole: 'manajer',
          title: `Laporan Barang ${label} — ${restock.no_po}`,
          message: `PO ${restock.no_po} memiliki ${damagedQty} unit ${label.toLowerCase()} dan diteruskan ke Admin untuk tindak lanjut pengembalian ke pemasok.`,
          referenceType: 'restock_order',
          referenceId: restock.id,
        },
      ]);
    } else {
      await createAppNotifications([
        {
          targetRole: 'admin',
          title: `Barang Pengadaan Diterima (Bagus) — ${restock.no_po}`,
          message: `PO ${restock.no_po} (${goodQty} unit) telah diterima dalam kondisi baik dan stok aktif sudah bertambah.`,
          referenceType: 'restock_order',
          referenceId: restock.id,
        },
        {
          targetRole: 'manajer',
          title: `Barang Pengadaan Diterima (Bagus) — ${restock.no_po}`,
          message: `PO ${restock.no_po} (${goodQty} unit) telah diterima dalam kondisi baik dan stok aktif sudah bertambah.`,
          referenceType: 'restock_order',
          referenceId: restock.id,
        },
      ]);
    }

    await recordAuditLog({
      actorId: auth.actor.id,
      actorName: auth.actor.nama,
      actorRole: auth.actor.role,
      action: hasProblem ? 'GOODS_RECEIVED_WITH_ISSUE' : 'GOODS_RECEIVED',
      entityType: 'restock_order',
      entityId: restockId,
      metadata: {
        no_po: restock.no_po,
        condition_status: conditionStatus,
        good_qty: goodQty,
        damaged_qty: damagedQty,
        photo_url: publicUrl || null,
      },
    });

    return NextResponse.json({
      success: true,
      message: hasProblem
        ? `Verifikasi PO ${restock.no_po} selesai. ${goodQty} unit masuk stok, ${damagedQty} unit diteruskan ke Pengembalian & Refund.`
        : `PO ${restock.no_po} berhasil diverifikasi (+${goodQty} stok).`,
      photoUrl: publicUrl || null,
    });
  } catch (error: any) {
    console.error('Error in verify-arrival POST:', error);
    return NextResponse.json(
      { error: error?.message || 'Gagal memverifikasi kedatangan barang' },
      { status: 500 }
    );
  }
}
