import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createAppNotifications, recordAuditLog, requireActor } from '@/lib/api-auth';

const LOCK_WINDOW_SECONDS = 30;
const MAX_FAILED_ATTEMPTS = 3;

async function checkReauthLockout(actorId: number): Promise<number> {
  const sinceIso = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { data: logs, error } = await supabaseAdmin
    .from('audit_logs')
    .select('action, created_at')
    .eq('actor_id', actorId)
    .in('action', ['REAUTH_FAILED', 'REAUTH_SUCCESS'])
    .gte('created_at', sinceIso)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error || !logs || logs.length === 0) return 0;

  let consecutiveFails = 0;
  let latestFailTime = 0;

  for (const log of logs) {
    if (log.action === 'REAUTH_SUCCESS') break;
    if (log.action === 'REAUTH_FAILED') {
      if (consecutiveFails === 0) {
        latestFailTime = new Date(log.created_at).getTime();
      }
      consecutiveFails += 1;
    }
  }

  if (consecutiveFails >= MAX_FAILED_ATTEMPTS && latestFailTime > 0) {
    const elapsedSec = Math.floor((Date.now() - latestFailTime) / 1000);
    const remaining = LOCK_WINDOW_SECONDS - elapsedSec;
    return remaining > 0 ? remaining : 0;
  }

  return 0;
}

async function generateInvoiceNumber(): Promise<string> {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const datePart = `${y}${m}${d}`;
  const prefix = `INV-NXT-${datePart}-`;

  const { data: latest } = await supabaseAdmin
    .from('invoices')
    .select('invoice_number')
    .like('invoice_number', `${prefix}%`)
    .order('invoice_number', { ascending: false })
    .limit(1)
    .maybeSingle();

  let seq = 1;
  if (latest?.invoice_number) {
    const parts = latest.invoice_number.split('-');
    const lastNum = parseInt(parts[parts.length - 1] || '0', 10);
    if (Number.isFinite(lastNum) && lastNum > 0) {
      seq = lastNum + 1;
    }
  }

  return `${prefix}${String(seq).padStart(4, '0')}`;
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(request, 'approval.restock');
  if ('errorResponse' in auth) return auth.errorResponse;
  const { actor } = auth;

  try {
    const body = await request.json();
    const orderId = Number(body.orderId);
    const action = String(body.action || '').trim();

    if (!orderId) {
      return NextResponse.json({ error: 'ID Purchase Order wajib diisi' }, { status: 400 });
    }

    // Fetch PO + product + supplier details
    const { data: po, error: poErr } = await supabaseAdmin
      .from('restock_orders')
      .select(`
        *,
        products (id, sku, nama_produk, kategori, harga_beli),
        suppliers (id, nama_supplier)
      `)
      .eq('id', orderId)
      .single();

    if (poErr || !po) {
      return NextResponse.json({ error: 'Purchase Order tidak ditemukan' }, { status: 404 });
    }

    if (action === 'reject') {
      const rejectionReason = String(body.rejectionReason || '').trim();
      if (!rejectionReason) {
        return NextResponse.json(
          { error: 'Alasan penolakan wajib diisi' },
          { status: 400 }
        );
      }

      if (po.status_pembayaran !== 'Menunggu') {
        return NextResponse.json(
          { error: `PO ${po.no_po} sudah berstatus "${po.status_pembayaran}"` },
          { status: 400 }
        );
      }

      const { error: updErr } = await supabaseAdmin
        .from('restock_orders')
        .update({
          status_pembayaran: 'Ditolak',
          rejection_reason: rejectionReason,
          approved_by: actor.id,
        })
        .eq('id', orderId);

      if (updErr) {
        // Fallback if rejection_reason column hasn't been migrated
        await supabaseAdmin
          .from('restock_orders')
          .update({
            status_pembayaran: 'Ditolak',
            approved_by: actor.id,
          })
          .eq('id', orderId);
      }

      if (po.restock_request_id) {
        await supabaseAdmin
          .from('restock_requests')
          .update({
            status: 'Ditolak',
            rejection_reason: rejectionReason,
            updated_at: new Date().toISOString(),
          })
          .eq('id', po.restock_request_id);
      }

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'INVOICE_REJECTED',
        entityType: 'restock_order',
        entityId: orderId,
        metadata: { no_po: po.no_po, rejection_reason: rejectionReason },
      });

      await createAppNotifications([
        {
          targetRole: 'admin',
          title: `Pengajuan PO Ditolak: ${po.no_po}`,
          message: `Manajer (${actor.nama}) menolak ${po.no_po}. Alasan: ${rejectionReason}`,
          referenceType: 'restock_order',
          referenceId: orderId,
        },
        {
          targetRole: 'gudang',
          title: `Pengajuan Restock Ditolak: ${po.no_po}`,
          message: `Pengajuan restock terkait ${po.no_po} ditolak oleh Manajer. Alasan: ${rejectionReason}`,
          referenceType: 'restock_request',
          referenceId: po.restock_request_id || orderId,
        },
      ]);

      return NextResponse.json({
        success: true,
        message: `Purchase Order ${po.no_po} berhasil ditolak`,
      });
    }

    // Action: authorize_invoice (atau 'approve' dengan re-autentikasi wajib)
    if (action === 'authorize_invoice' || action === 'approve') {
      const password = String(body.password || '');
      const dueDateInput = String(body.dueDate || '').trim();
      const managerNotes = String(body.managerNotes || '').trim() || null;

      if (!password) {
        return NextResponse.json(
          { error: 'Konfirmasi password Manajer wajib diisi untuk otorisasi invoice.' },
          { status: 400 }
        );
      }

      // Check brute-force lockout
      const lockRemaining = await checkReauthLockout(actor.id);
      if (lockRemaining > 0) {
        return NextResponse.json(
          {
            error: `Terlalu banyak percobaan password salah. Silakan tunggu ${lockRemaining} detik sebelum mencoba lagi.`,
            lockedSeconds: lockRemaining,
          },
          { status: 429 }
        );
      }

      // Verify Manager's password against actual users table in Supabase
      const { data: managerRow, error: mgrErr } = await supabaseAdmin
        .from('users')
        .select('id, password')
        .eq('id', actor.id)
        .single();

      if (mgrErr || !managerRow?.password) {
        return NextResponse.json(
          { error: 'Gagal memverifikasi kredensial akun Manajer.' },
          { status: 500 }
        );
      }

      const validPassword = await bcrypt.compare(password, managerRow.password);
      if (!validPassword) {
        await recordAuditLog({
          actorId: actor.id,
          actorName: actor.nama,
          actorRole: actor.role,
          action: 'REAUTH_FAILED',
          entityType: 'restock_order',
          entityId: orderId,
          metadata: { no_po: po.no_po },
        });

        const newLockSeconds = await checkReauthLockout(actor.id);
        if (newLockSeconds > 0) {
          return NextResponse.json(
            {
              error: `Password salah 3x berturut-turut. Tombol otorisasi dikunci sementara selama ${newLockSeconds} detik.`,
              lockedSeconds: newLockSeconds,
            },
            { status: 429 }
          );
        }

        return NextResponse.json(
          { error: 'Password Manajer salah. Otorisasi penerbitan invoice ditolak.' },
          { status: 401 }
        );
      }

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'REAUTH_SUCCESS',
        entityType: 'restock_order',
        entityId: orderId,
        metadata: { no_po: po.no_po },
      });

      if (po.status_pembayaran !== 'Menunggu') {
        return NextResponse.json(
          { error: `PO ${po.no_po} sudah berstatus "${po.status_pembayaran}"` },
          { status: 400 }
        );
      }

      // Cegah duplikasi invoice aktif untuk PO ini
      const { data: existingInv, error: existingErr } = await supabaseAdmin
        .from('invoices')
        .select('id, invoice_number, status')
        .eq('restock_order_id', orderId)
        .neq('status', 'DITOLAK')
        .maybeSingle();

      if (existingErr && (existingErr.code === '42P01' || existingErr.message?.includes('does not exist'))) {
        return NextResponse.json(
          {
            error:
              'Tabel invoices belum ada di Supabase. Jalankan file migrasi supabase/migrations/20261223_revisi_dosen.sql terlebih dahulu.',
          },
          { status: 400 }
        );
      }

      if (existingInv) {
        return NextResponse.json(
          {
            error: `Invoice ${existingInv.invoice_number} sudah diterbitkan untuk ${po.no_po} (status: ${existingInv.status}).`,
          },
          { status: 400 }
        );
      }

      const defaultDue = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0];
      const dueDate = dueDateInput || defaultDue;
      const invoiceNumber = await generateInvoiceNumber();
      const totalAmount = Number(po.total_biaya || 0);
      const unitPrice = po.qty > 0 ? Math.round(totalAmount / po.qty) : totalAmount;
      const nowIso = new Date().toISOString();

      const itemsSnapshot = [
        {
          product_id: po.product_id,
          sku: po.products?.sku || '-',
          nama_produk: po.products?.nama_produk || '-',
          qty: po.qty,
          unit_price: unitPrice,
          subtotal: totalAmount,
        },
      ];

      const { data: invoice, error: invErr } = await supabaseAdmin
        .from('invoices')
        .insert([
          {
            invoice_number: invoiceNumber,
            restock_order_id: po.id,
            restock_request_id: po.restock_request_id || null,
            supplier_name: po.suppliers?.nama_supplier || '-',
            items_snapshot: itemsSnapshot,
            total_amount: totalAmount,
            due_date: dueDate,
            status: 'MENUNGGU_PEMBAYARAN',
            authorized_by: actor.id,
            authorized_by_name: actor.nama,
            authorized_at: nowIso,
            manager_notes: managerNotes,
          },
        ])
        .select('*')
        .single();

      if (invErr || !invoice) {
        throw invErr || new Error('Gagal menerbitkan invoice');
      }

      await supabaseAdmin
        .from('restock_orders')
        .update({
          latest_invoice_id: invoice.id,
          approved_by: actor.id,
        })
        .eq('id', po.id);

      if (po.restock_request_id) {
        await supabaseAdmin
          .from('restock_requests')
          .update({
            latest_invoice_id: invoice.id,
            updated_at: nowIso,
          })
          .eq('id', po.restock_request_id);
      }

      await recordAuditLog({
        actorId: actor.id,
        actorName: actor.nama,
        actorRole: actor.role,
        action: 'INVOICE_ISSUED',
        entityType: 'invoice',
        entityId: invoice.id,
        metadata: {
          invoice_number: invoiceNumber,
          no_po: po.no_po,
          total_amount: totalAmount,
          due_date: dueDate,
        },
      });

      await createAppNotifications([
        {
          targetRole: 'admin',
          title: `Invoice Baru Diterbitkan: ${invoiceNumber}`,
          message: `Manajer (${actor.nama}) mengotorisasi ${po.no_po} dan menerbitkan invoice ${invoiceNumber} senilai Rp ${totalAmount.toLocaleString('id-ID')}. Silakan proses pembayaran.`,
          referenceType: 'invoice',
          referenceId: invoice.id,
        },
      ]);

      return NextResponse.json({
        success: true,
        message: `Otorisasi berhasil. Invoice ${invoiceNumber} telah diterbitkan ke Admin.`,
        invoice,
      });
    }

    return NextResponse.json({ error: 'Aksi tidak valid' }, { status: 400 });
  } catch (error: any) {
    console.error('Error processing verification:', error);
    return NextResponse.json(
      { error: error?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
