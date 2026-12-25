import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';
import { uploadFileToSupabaseStorage } from '@/lib/storage-server';
import { PAYMENT_PROOFS_BUCKET } from '@/lib/storage';

const ALLOWED_REFUND_METHODS = [
  'Transfer Bank',
  'Virtual Account',
  'QRIS',
  'Kas/Tunai',
];

export async function GET(request: NextRequest) {
  const auth = await requireActor(request);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const { data, error } = await supabaseAdmin
      .from('procurement_returns')
      .select(`
        *,
        restock_orders (id, no_po, qty, total_biaya, status_pengiriman, suppliers (id, nama_supplier, kontak)),
        products (id, sku, nama_produk),
        invoices (id, invoice_number, total_amount, status),
        submitted_user:users!procurement_returns_submitted_by_fkey (id, nama),
        confirmed_user:users!procurement_returns_manager_confirmed_by_fkey (id, nama)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        return NextResponse.json({ success: true, returns: [] });
      }
      throw error;
    }

    return NextResponse.json({ success: true, returns: data || [] });
  } catch (err: any) {
    console.error('Error fetching procurement_returns:', err);
    return NextResponse.json(
      { error: err?.message || 'Gagal mengambil data pengembalian pengadaan' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(request);
  if ('errorResponse' in auth) return auth.errorResponse;
  const { actor } = auth;

  try {
    const contentType = request.headers.get('content-type') || '';
    let action = '';
    let returnId = 0;
    let supplierResponse = '';
    let reshipTrackingNo = '';
    let refundAmount = 0;
    let refundDate = '';
    let refundMethod = '';
    let refundReference = '';
    let refundNotes = '';
    let refundFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      action = String(formData.get('action') || '');
      returnId = Number(formData.get('returnId'));
      supplierResponse = String(formData.get('supplierResponse') || '').trim();
      reshipTrackingNo = String(formData.get('reshipTrackingNo') || '').trim();
      refundAmount = Number(formData.get('refundAmount') || 0);
      refundDate = String(formData.get('refundDate') || '').trim();
      refundMethod = String(formData.get('refundMethod') || '').trim();
      refundReference = String(formData.get('refundReference') || '').trim();
      refundNotes = String(formData.get('refundNotes') || '').trim();
      const file = formData.get('file');
      refundFile = file instanceof File && file.size > 0 ? file : null;
    } else {
      const body = await request.json();
      action = String(body.action || '');
      returnId = Number(body.returnId);
      supplierResponse = String(body.supplierResponse || '').trim();
      reshipTrackingNo = String(body.reshipTrackingNo || '').trim();
    }

    if (!returnId || !action) {
      return NextResponse.json({ error: 'ID pengembalian dan aksi wajib diisi' }, { status: 400 });
    }

    const { data: ret, error: retErr } = await supabaseAdmin
      .from('procurement_returns')
      .select(`
        *,
        restock_orders (id, no_po, restock_request_id),
        invoices (id, invoice_number, total_amount, status)
      `)
      .eq('id', returnId)
      .single();

    if (retErr || !ret) {
      return NextResponse.json({ error: 'Data pengembalian tidak ditemukan' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const noPo = (ret as any).restock_orders?.no_po || `PO-${ret.restock_order_id}`;

    if (action === 'submit_to_supplier') {
      if (actor.role !== 'admin') {
        return NextResponse.json({ error: 'Hanya Admin yang dapat mengajukan pengembalian ke pemasok' }, { status: 403 });
      }
      if (ret.return_status !== 'PERLU_PENGEMBALIAN') {
        return NextResponse.json({ error: 'Status pengembalian tidak valid untuk diajukan' }, { status: 400 });
      }
      if (!supplierResponse) {
        return NextResponse.json({ error: 'Catatan komplain ke pemasok wajib diisi' }, { status: 400 });
      }

      const { error: updErr } = await supabaseAdmin
        .from('procurement_returns')
        .update({
          return_status: 'MENUNGGU_RESPON_PEMASOK',
          supplier_response: supplierResponse,
          updated_at: nowIso,
        })
        .eq('id', returnId);
      if (updErr) throw updErr;

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'PROCUREMENT_RETURN_SUBMITTED',
        entityType: 'procurement_return',
        entityId: returnId,
        metadata: { no_po: noPo, supplier_response: supplierResponse },
      });

      return NextResponse.json({
        success: true,
        message: `Pengajuan pengembalian ${noPo} berhasil dicatat dan menunggu respons pemasok.`,
      });
    }

    if (action === 'reship') {
      if (actor.role !== 'admin') {
        return NextResponse.json({ error: 'Hanya Admin yang dapat mencatat pengiriman ulang pemasok' }, { status: 403 });
      }
      if (ret.return_status !== 'MENUNGGU_RESPON_PEMASOK') {
        return NextResponse.json({ error: 'Status harus Menunggu Respon Pemasok' }, { status: 400 });
      }
      if (!supplierResponse && !reshipTrackingNo) {
        return NextResponse.json({ error: 'Catatan atau nomor resi pengiriman ulang wajib diisi' }, { status: 400 });
      }

      const { error: updErr } = await supabaseAdmin
        .from('procurement_returns')
        .update({
          return_status: 'PENGIRIMAN_ULANG',
          supplier_response: supplierResponse || ret.supplier_response,
          reship_tracking_no: reshipTrackingNo || null,
          updated_at: nowIso,
        })
        .eq('id', returnId);
      if (updErr) throw updErr;

      // Re-open PO & restock_request so Gudang can verify arrival again
      await supabaseAdmin
        .from('restock_orders')
        .update({ status_pengiriman: 'Dikirim' })
        .eq('id', ret.restock_order_id);

      const reqId = ret.restock_request_id || (ret as any).restock_orders?.restock_request_id;
      if (reqId) {
        await supabaseAdmin
          .from('restock_requests')
          .update({ status: 'SIAP_DITERIMA_GUDANG', updated_at: nowIso })
          .eq('id', reqId);
      }

      await createAppNotifications([
        {
          targetRole: 'gudang',
          title: `Pengiriman Ulang Pengadaan — ${noPo}`,
          message: `Pemasok mengirim ulang barang pengganti untuk ${noPo}${reshipTrackingNo ? ` (Resi: ${reshipTrackingNo})` : ''}. Silakan lakukan Verifikasi Barang Masuk ulang saat barang tiba.`,
          referenceType: 'restock_order',
          referenceId: ret.restock_order_id,
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'PROCUREMENT_RETURN_RESHIP',
        entityType: 'procurement_return',
        entityId: returnId,
        metadata: { no_po: noPo, reship_tracking_no: reshipTrackingNo },
      });

      return NextResponse.json({
        success: true,
        message: `Pengiriman ulang ${noPo} dicatat. Antrean Verifikasi Barang Masuk Gudang telah dibuka kembali.`,
      });
    }

    if (action === 'refund') {
      if (actor.role !== 'admin') {
        return NextResponse.json({ error: 'Hanya Admin yang dapat mencatat pengembalian dana pemasok' }, { status: 403 });
      }
      if (ret.return_status !== 'MENUNGGU_RESPON_PEMASOK') {
        return NextResponse.json({ error: 'Status harus Menunggu Respon Pemasok' }, { status: 400 });
      }

      const maxInvoiceAmount = Number((ret as any).invoices?.total_amount || 0);
      if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
        return NextResponse.json({ error: 'Nominal refund harus lebih dari 0' }, { status: 400 });
      }
      if (maxInvoiceAmount > 0 && refundAmount > maxInvoiceAmount) {
        return NextResponse.json(
          { error: `Nominal refund tidak boleh melebihi total invoice (Rp ${maxInvoiceAmount.toLocaleString('id-ID')})` },
          { status: 400 }
        );
      }
      if (!refundDate) {
        return NextResponse.json({ error: 'Tanggal terima refund wajib diisi' }, { status: 400 });
      }
      if (!ALLOWED_REFUND_METHODS.includes(refundMethod)) {
        return NextResponse.json({ error: 'Metode refund tidak valid' }, { status: 400 });
      }
      if (!refundFile) {
        return NextResponse.json(
          { error: 'Bukti pengembalian dana (JPG, PNG, WEBP, atau PDF maks 5 MB) wajib diunggah' },
          { status: 400 }
        );
      }

      let finalRefundRef = refundReference;
      if (!finalRefundRef) {
        const prefixMap: Record<string, string> = {
          'Transfer Bank': 'TRF',
          'Virtual Account': 'VA',
          QRIS: 'QRS',
          'Kas/Tunai': 'KAS',
        };
        const prefix = prefixMap[refundMethod] || 'RFD';
        const datePart = refundDate.replace(/-/g, '');
        const code = String(Math.floor(1000 + Math.random() * 9000));
        finalRefundRef = `${prefix}-${datePart}-${code}`;
      }

      const { publicUrl, filePath } = await uploadFileToSupabaseStorage({
        bucket: PAYMENT_PROOFS_BUCKET,
        pathPrefix: `refunds/${returnId}/refund`,
        file: refundFile,
      });

      const { error: updErr } = await supabaseAdmin
        .from('procurement_returns')
        .update({
          return_status: 'PENGEMBALIAN_DANA',
          refund_amount: refundAmount,
          refund_date: refundDate,
          refund_method: refundMethod,
          refund_reference: finalRefundRef,
          refund_proof_url: publicUrl,
          refund_proof_path: filePath,
          refund_notes: refundNotes || null,
          updated_at: nowIso,
        })
        .eq('id', returnId);
      if (updErr) throw updErr;

      if (ret.invoice_id) {
        await supabaseAdmin
          .from('invoices')
          .update({ status: 'PENGEMBALIAN_DANA', updated_at: nowIso })
          .eq('id', ret.invoice_id);
      }

      const reqId = ret.restock_request_id || (ret as any).restock_orders?.restock_request_id;
      if (reqId) {
        await supabaseAdmin
          .from('restock_requests')
          .update({ status: 'PENGEMBALIAN_DANA', updated_at: nowIso })
          .eq('id', reqId);
      }

      await createAppNotifications([
        {
          targetRole: 'manajer',
          title: `Pengembalian Dana (Refund) Pemasok — ${noPo}`,
          message: `Pemasok melakukan refund untuk ${noPo} sebesar Rp ${refundAmount.toLocaleString('id-ID')} (${refundMethod}, Ref: ${finalRefundRef}). Silakan konfirmasi dana refund diterima.`,
          referenceType: 'procurement_return',
          referenceId: returnId,
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'PROCUREMENT_REFUND_RECORDED',
        entityType: 'procurement_return',
        entityId: returnId,
        metadata: {
          no_po: noPo,
          refund_amount: refundAmount,
          refund_reference: finalRefundRef,
          file_path: filePath,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Pengembalian dana ${noPo} berhasil dicatat dan diteruskan ke Manajer untuk konfirmasi.`,
      });
    }

    if (action === 'confirm_refund') {
      if (actor.role !== 'manajer') {
        return NextResponse.json({ error: 'Hanya Manajer yang dapat mengonfirmasi penerimaan dana refund' }, { status: 403 });
      }
      if (ret.return_status !== 'PENGEMBALIAN_DANA') {
        return NextResponse.json({ error: 'Status pengembalian harus PENGEMBALIAN_DANA' }, { status: 400 });
      }

      const { error: updErr } = await supabaseAdmin
        .from('procurement_returns')
        .update({
          return_status: 'REFUND_DITERIMA_MANAJER',
          manager_confirmed_by: actor.id,
          manager_confirmed_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', returnId);
      if (updErr) throw updErr;

      await createAppNotifications([
        {
          targetRole: 'admin',
          title: `Dana Refund Dikonfirmasi Manajer — ${noPo}`,
          message: `Manajer (${actor.nama}) telah mengonfirmasi penerimaan dana refund untuk ${noPo} sebesar Rp ${Number(ret.refund_amount || 0).toLocaleString('id-ID')}.`,
          referenceType: 'procurement_return',
          referenceId: returnId,
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'PROCUREMENT_REFUND_CONFIRMED',
        entityType: 'procurement_return',
        entityId: returnId,
        metadata: { no_po: noPo, refund_amount: ret.refund_amount },
      });

      return NextResponse.json({
        success: true,
        message: `Dana refund untuk ${noPo} telah dikonfirmasi diterima.`,
      });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
  } catch (err: any) {
    console.error('Error in procurement-returns POST:', err);
    return NextResponse.json(
      { error: err?.message || 'Gagal memproses pengembalian pengadaan' },
      { status: 500 }
    );
  }
}

