import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActor(request, 'approval.pembayaran');
  if ('errorResponse' in auth) return auth.errorResponse;
  const { actor } = auth;

  try {
    const { id } = await context.params;
    const invoiceId = Number(id);
    if (!invoiceId) {
      return NextResponse.json({ error: 'ID invoice tidak valid' }, { status: 400 });
    }

    const body = await request.json();
    const action = String(body.action || '').trim();
    const managerNotes = String(body.manager_notes || '').trim() || null;
    const revisionReason = String(body.revision_reason || '').trim();

    const { data: invoice, error: invErr } = await supabaseAdmin
      .from('invoices')
      .select('*')
      .eq('id', invoiceId)
      .single();

    if (invErr || !invoice) {
      return NextResponse.json({ error: 'Invoice tidak ditemukan' }, { status: 404 });
    }

    if (invoice.status !== 'DIBAYAR_MENUNGGU_KONFIRMASI') {
      return NextResponse.json(
        {
          error: `Invoice berstatus "${invoice.status}", tidak dalam status menunggu konfirmasi pembayaran.`,
        },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();

    if (action === 'revise') {
      if (!revisionReason) {
        return NextResponse.json(
          { error: 'Alasan revisi bukti pembayaran wajib diisi.' },
          { status: 400 }
        );
      }

      const { data: updated, error: updErr } = await supabaseAdmin
        .from('invoices')
        .update({
          status: 'REVISI_PEMBAYARAN',
          revision_reason: revisionReason,
          updated_at: nowIso,
        })
        .eq('id', invoiceId)
        .select('*')
        .single();

      if (updErr || !updated) throw updErr || new Error('Gagal memperbarui status revisi');

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'PAYMENT_REVISION_REQUESTED',
        entityType: 'invoice',
        entityId: invoiceId,
        metadata: {
          invoice_number: invoice.invoice_number,
          revision_reason: revisionReason,
        },
      });

      await createAppNotifications([
        {
          targetRole: 'admin',
          title: `Revisi Bukti Pembayaran: ${invoice.invoice_number}`,
          message: `Manajer (${actor.nama}) meminta revisi bukti pembayaran untuk ${invoice.invoice_number}. Alasan: ${revisionReason}`,
          referenceType: 'invoice',
          referenceId: invoiceId,
        },
      ]);

      return NextResponse.json({
        success: true,
        message: `Permintaan revisi bukti untuk ${invoice.invoice_number} telah dikirim ke Admin.`,
        invoice: updated,
      });
    }

    if (action === 'confirm') {
      const { data: updated, error: updErr } = await supabaseAdmin
        .from('invoices')
        .update({
          status: 'LUNAS',
          confirmed_by: actor.id,
          confirmed_by_name: actor.nama,
          confirmed_at: nowIso,
          ...(managerNotes ? { manager_notes: managerNotes } : {}),
          updated_at: nowIso,
        })
        .eq('id', invoiceId)
        .select('*')
        .single();

      if (updErr || !updated) throw updErr || new Error('Gagal mengonfirmasi pelunasan');

      // Update restock_order menjadi Lunas & Dikirim agar Gudang dapat memproses Receiving
      if (invoice.restock_order_id) {
        await supabaseAdmin
          .from('restock_orders')
          .update({
            status_pembayaran: 'Lunas',
            status_pengiriman: 'Dikirim',
            approved_by: actor.id,
          })
          .eq('id', invoice.restock_order_id);
      }

      // Lanjutkan restock_requests ke SIAP_DITERIMA_GUDANG
      if (invoice.restock_request_id) {
        await supabaseAdmin
          .from('restock_requests')
          .update({
            status: 'SIAP_DITERIMA_GUDANG',
            latest_invoice_id: invoice.id,
            updated_at: nowIso,
          })
          .eq('id', invoice.restock_request_id);
      } else if (invoice.restock_order_id) {
        const { data: poRow } = await supabaseAdmin
          .from('restock_orders')
          .select('product_id, restock_request_id')
          .eq('id', invoice.restock_order_id)
          .maybeSingle();

        if (poRow?.restock_request_id) {
          await supabaseAdmin
            .from('restock_requests')
            .update({
              status: 'SIAP_DITERIMA_GUDANG',
              latest_invoice_id: invoice.id,
              updated_at: nowIso,
            })
            .eq('id', poRow.restock_request_id);
        } else if (poRow?.product_id) {
          await supabaseAdmin
            .from('restock_requests')
            .update({
              status: 'SIAP_DITERIMA_GUDANG',
              latest_invoice_id: invoice.id,
              updated_at: nowIso,
            })
            .eq('product_id', poRow.product_id)
            .eq('status', 'Diproses');
        }
      }

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'PAYMENT_CONFIRMED',
        entityType: 'invoice',
        entityId: invoiceId,
        metadata: {
          invoice_number: invoice.invoice_number,
          restock_order_id: invoice.restock_order_id,
          restock_request_id: invoice.restock_request_id,
        },
      });

      await createAppNotifications([
        {
          targetRole: 'admin',
          title: `Invoice Lunas: ${invoice.invoice_number}`,
          message: `Manajer (${actor.nama}) telah mengonfirmasi pembayaran ${invoice.invoice_number} sebagai LUNAS.`,
          referenceType: 'invoice',
          referenceId: invoiceId,
        },
        {
          targetRole: 'gudang',
          title: `Barang Siap Diterima Gudang (${invoice.invoice_number})`,
          message: `Pembayaran pengadaan ${invoice.invoice_number} telah LUNAS. Barang siap diterima pada menu Verifikasi Barang Masuk (Receiving).`,
          referenceType: 'restock_order',
          referenceId: invoice.restock_order_id || invoiceId,
        },
      ]);

      return NextResponse.json({
        success: true,
        message: `Pembayaran ${invoice.invoice_number} dikonfirmasi LUNAS. Status pengadaan dilanjutkan ke Siap Diterima Gudang.`,
        invoice: updated,
      });
    }

    return NextResponse.json({ error: 'Aksi tidak valid' }, { status: 400 });
  } catch (err: any) {
    console.error('Error confirming invoice payment:', err);
    return NextResponse.json(
      { error: err?.message || 'Gagal memproses konfirmasi pembayaran' },
      { status: 500 }
    );
  }
}

