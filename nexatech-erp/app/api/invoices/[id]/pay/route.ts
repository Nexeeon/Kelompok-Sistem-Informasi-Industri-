import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';
import { PAYMENT_PROOFS_BUCKET } from '@/lib/storage';
import { uploadFileToSupabaseStorage } from '@/lib/storage-server';

const ALLOWED_PAYMENT_METHODS = [
  'Transfer Bank',
  'Virtual Account',
  'QRIS',
  'Kas/Tunai',
];

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActor(request, 'approval.pembayaran');
  if ('errorResponse' in auth) return auth.errorResponse;
  const { actor } = auth;
  if (actor.role !== 'manajer') {
    return NextResponse.json(
      { error: 'Hanya Manajer yang berwenang melakukan pembayaran invoice.' },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const invoiceId = Number(id);
    if (!invoiceId) {
      return NextResponse.json({ error: 'ID invoice tidak valid' }, { status: 400 });
    }

    const { data: invoice, error: invErr } = await supabaseAdmin
      .from('invoices')
      .select('*')
      .eq('id', invoiceId)
      .single();

    if (invErr || !invoice) {
      return NextResponse.json({ error: 'Invoice tidak ditemukan' }, { status: 404 });
    }

    if (!['MENUNGGU_PEMBAYARAN', 'REVISI_PEMBAYARAN'].includes(invoice.status)) {
      return NextResponse.json(
        {
          error: `Invoice berstatus "${invoice.status}" dan tidak dapat dibayar pada tahap ini.`,
        },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const paymentMethod = String(formData.get('payment_method') || '').trim();
    const paidAmount = Number(formData.get('paid_amount'));
    const paidAtRaw = String(formData.get('paid_at') || '').trim();
    const paymentReference = String(formData.get('payment_reference') || '').trim();
    const file = formData.get('file');

    if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
      return NextResponse.json(
        { error: 'Metode pembayaran tidak valid.' },
        { status: 400 }
      );
    }

    const expectedAmount = Number(invoice.total_amount || 0);
    if (!Number.isFinite(paidAmount) || paidAmount <= 0 || Math.abs(paidAmount - expectedAmount) >= 1) {
      return NextResponse.json(
        {
          error: `Nominal dibayar wajib sesuai dengan total tagihan invoice (Rp ${expectedAmount.toLocaleString('id-ID')}).`,
        },
        { status: 400 }
      );
    }

    if (!paidAtRaw) {
      return NextResponse.json({ error: 'Tanggal pembayaran wajib diisi.' }, { status: 400 });
    }

    let finalPaymentReference = paymentReference;
    if (!finalPaymentReference) {
      const prefixMap: Record<string, string> = {
        'Transfer Bank': 'TRF',
        'Virtual Account': 'VA',
        QRIS: 'QRS',
        'Kas/Tunai': 'KAS',
      };
      const prefix = prefixMap[paymentMethod] || 'TRF';
      const datePart = new Date(paidAtRaw).toISOString().split('T')[0].replace(/-/g, '');
      const code = String(Math.floor(1000 + Math.random() * 9000));
      finalPaymentReference = `${prefix}-${datePart}-${code}`;
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'File bukti pembayaran (JPG, PNG, WEBP, atau PDF) wajib diunggah.' },
        { status: 400 }
      );
    }

    const { publicUrl, filePath } = await uploadFileToSupabaseStorage({
      bucket: PAYMENT_PROOFS_BUCKET,
      pathPrefix: `invoices/${invoiceId}/payment`,
      file,
    });

    const paidAtIso = new Date(paidAtRaw).toISOString();
    const nowIso = new Date().toISOString();

    const { data: updated, error: updErr } = await supabaseAdmin
      .from('invoices')
      .update({
        status: 'SUDAH_TERBAYAR',
        payment_method: paymentMethod,
        paid_amount: paidAmount,
        paid_at: paidAtIso,
        payment_reference: finalPaymentReference,
        payment_proof_url: publicUrl,
        payment_proof_path: filePath,
        paid_by: actor.id,
        paid_by_name: actor.nama,
        confirmed_by: actor.id,
        confirmed_by_name: actor.nama,
        confirmed_at: nowIso,
        revision_reason: null,
        updated_at: nowIso,
      })
      .eq('id', invoiceId)
      .select('*')
      .single();

    if (updErr || !updated) {
      throw updErr || new Error('Gagal menyimpan pembayaran invoice');
    }

    // Update linked restock_orders and restock_requests
    if (invoice.restock_order_id) {
      await supabaseAdmin
        .from('restock_orders')
        .update({
          status_pembayaran: 'Lunas',
          approved_by: actor.id,
          approved_at: nowIso,
        })
        .eq('id', invoice.restock_order_id);
    }

    if (invoice.restock_request_id) {
      await supabaseAdmin
        .from('restock_requests')
        .update({
          status: 'SIAP_DITERIMA_GUDANG',
          updated_at: nowIso,
        })
        .eq('id', invoice.restock_request_id);
    }

    await recordAuditLog({
      actorId: actor.id,
      actorName: actor.nama,
      actorRole: actor.role,
      action: 'INVOICE_PAID_AND_CONFIRMED',
      entityType: 'invoice',
      entityId: invoiceId,
      metadata: {
        invoice_number: invoice.invoice_number,
        payment_method: paymentMethod,
        paid_amount: paidAmount,
        payment_reference: finalPaymentReference,
        file_path: filePath,
      },
    });

    await createAppNotifications([
      {
        targetRole: 'admin',
        title: `Invoice Sudah Terbayar: ${invoice.invoice_number}`,
        message: `Manajer (${actor.nama}) telah membayar invoice ${invoice.invoice_number} sebesar Rp ${paidAmount.toLocaleString('id-ID')} (${paymentMethod}). Resi/invoice siap dicetak.`,
        referenceType: 'invoice',
        referenceId: invoiceId,
      },
      {
        targetRole: 'gudang',
        title: `Pengadaan Siap Diterima Gudang: ${invoice.invoice_number}`,
        message: `Invoice ${invoice.invoice_number} telah dibayar oleh Manajer (${actor.nama}). Barang pengadaan siap diverifikasi kedatangannya di gudang.`,
        referenceType: 'invoice',
        referenceId: invoiceId,
      },
    ]);

    return NextResponse.json({
      success: true,
      message: `Pembayaran untuk ${invoice.invoice_number} berhasil! Status invoice kini SUDAH TERBAYAR dan pengadaan siap diterima gudang.`,
      invoice: updated,
    });
  } catch (err: any) {
    console.error('Error submitting invoice payment:', err);
    return NextResponse.json(
      { error: err?.message || 'Gagal mencatat pembayaran invoice' },
      { status: 500 }
    );
  }
}

