'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import StatusBadge from '@/components/StatusBadge';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasAnyPermission, hasPermission, PermissionKey } from '@/lib/permissions';
import { validatePaymentProofFile } from '@/lib/storage';
import { Invoice } from '@/lib/supabase';

interface InvoiceWithRelations extends Invoice {
  restock_orders?: {
    id: number;
    no_po: string;
    status_pembayaran: string;
    status_pengiriman: string;
  } | null;
  restock_requests?: {
    id: number;
    status: string;
  } | null;
}

interface InvoiceManagementViewProps {
  requiredAny: PermissionKey[];
  title?: string;
  subtitle?: string;
}

export default function InvoiceManagementView({
  requiredAny,
  title = 'Invoice & Pembayaran',
  subtitle = 'Kelola invoice pengadaan resmi NEXATECH, proses pembayaran Admin, dan konfirmasi pelunasan Manajer',
}: InvoiceManagementViewProps) {
  const { user } = useAuthSession();
  const [invoices, setInvoices] = useState<InvoiceWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Printable Invoice Detail Modal
  const [printInvoice, setPrintInvoice] = useState<InvoiceWithRelations | null>(null);

  // Admin Pay Modal
  const [payTarget, setPayTarget] = useState<InvoiceWithRelations | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank');
  const [paidAmount, setPaidAmount] = useState('');
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().split('T')[0]);
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentFile, setPaymentFile] = useState<File | null>(null);
  const [paymentPreviewUrl, setPaymentPreviewUrl] = useState<string | null>(null);
  const [isRefManuallyEdited, setIsRefManuallyEdited] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  // Manager Confirm / Revise Modal
  const [confirmTarget, setConfirmTarget] = useState<InvoiceWithRelations | null>(null);
  const [confirmMode, setConfirmMode] = useState<'confirm' | 'revise'>('confirm');
  const [managerNotes, setManagerNotes] = useState('');
  const [revisionReason, setRevisionReason] = useState('');
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/invoices', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setInvoices(data.invoices || []);
      } else {
        setFeedback({ type: 'error', message: data.error || 'Gagal memuat daftar invoice' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Terjadi kesalahan saat mengambil data invoice' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && hasAnyPermission(user, requiredAny)) {
      fetchInvoices();
    } else if (user) {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    return () => {
      if (paymentPreviewUrl) URL.revokeObjectURL(paymentPreviewUrl);
    };
  }, [paymentPreviewUrl]);

  const generatePaymentReference = (method: string, dateStr: string, existingCode?: string) => {
    const prefixMap: Record<string, string> = {
      'Transfer Bank': 'TRF',
      'Virtual Account': 'VA',
      QRIS: 'QRS',
      'Kas/Tunai': 'KAS',
    };
    const prefix = prefixMap[method] || 'TRF';
    const cleanDate = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
    const code = existingCode || String(Math.floor(1000 + Math.random() * 9000));
    return `${prefix}-${cleanDate}-${code}`;
  };

  const openPayModal = (inv: InvoiceWithRelations) => {
    if (paymentPreviewUrl) URL.revokeObjectURL(paymentPreviewUrl);
    const todayStr = new Date().toISOString().split('T')[0];
    setPayTarget(inv);
    setPaymentMethod('Transfer Bank');
    setPaidAmount(String(inv.total_amount));
    setPaidAt(todayStr);
    setPaymentRef(generatePaymentReference('Transfer Bank', todayStr));
    setIsRefManuallyEdited(false);
    setPaymentFile(null);
    setPaymentPreviewUrl(null);
    setPayError(null);
  };

  const handlePaymentFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPayError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      if (paymentPreviewUrl) URL.revokeObjectURL(paymentPreviewUrl);
      setPaymentFile(null);
      setPaymentPreviewUrl(null);
      return;
    }

    const err = validatePaymentProofFile(file);
    if (err) {
      setPayError(err);
      e.target.value = '';
      if (paymentPreviewUrl) URL.revokeObjectURL(paymentPreviewUrl);
      setPaymentFile(null);
      setPaymentPreviewUrl(null);
      return;
    }

    if (paymentPreviewUrl) URL.revokeObjectURL(paymentPreviewUrl);
    setPaymentFile(file);
    if (file.type.startsWith('image/')) {
      setPaymentPreviewUrl(URL.createObjectURL(file));
    } else {
      setPaymentPreviewUrl(null);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || !paymentFile || paying) return;
    setPayError(null);

    const err = validatePaymentProofFile(paymentFile);
    if (err) {
      setPayError(err);
      return;
    }

    setPaying(true);
    try {
      const formData = new FormData();
      formData.append('payment_method', paymentMethod);
      formData.append('paid_amount', paidAmount);
      formData.append('paid_at', paidAt);
      formData.append('payment_reference', paymentRef.trim());
      formData.append('file', paymentFile);

      const res = await fetch(`/api/invoices/${payTarget.id}/pay`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setPayError(data.error || 'Gagal mencatat pembayaran.');
        return;
      }

      if (paymentPreviewUrl) URL.revokeObjectURL(paymentPreviewUrl);
      setPaymentPreviewUrl(null);
      setPayTarget(null);
      setFeedback({ type: 'success', message: data.message });
      await fetchInvoices();
    } catch {
      setPayError('Terjadi kesalahan jaringan saat mengirim pembayaran.');
    } finally {
      setPaying(false);
    }
  };

  const openConfirmModal = (inv: InvoiceWithRelations, mode: 'confirm' | 'revise') => {
    setConfirmTarget(inv);
    setConfirmMode(mode);
    setManagerNotes('');
    setRevisionReason('');
    setConfirmError(null);
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmTarget || confirming) return;
    setConfirmError(null);

    if (confirmMode === 'revise' && !revisionReason.trim()) {
      setConfirmError('Alasan revisi bukti pembayaran wajib diisi.');
      return;
    }

    setConfirming(true);
    try {
      const res = await fetch(`/api/invoices/${confirmTarget.id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: confirmMode,
          manager_notes: managerNotes.trim() || undefined,
          revision_reason: revisionReason.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setConfirmError(data.error || 'Gagal memproses konfirmasi pembayaran.');
        return;
      }

      setConfirmTarget(null);
      setFeedback({ type: 'success', message: data.message });
      await fetchInvoices();
    } catch {
      setConfirmError('Terjadi kesalahan jaringan saat memproses konfirmasi.');
    } finally {
      setConfirming(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const canPayInvoice = user?.role === 'manajer' && hasPermission(user, 'approval.pembayaran');
  const canConfirmPayment = user?.role === 'manajer' && hasPermission(user, 'approval.pembayaran');

  const filtered = invoices.filter((inv) => {
    if (statusFilter === 'SUDAH_TERBAYAR') {
      if (inv.status !== 'SUDAH_TERBAYAR' && inv.status !== 'LUNAS') return false;
    } else if (statusFilter === 'MENUNGGU_PEMBAYARAN') {
      if (inv.status !== 'MENUNGGU_PEMBAYARAN' && inv.status !== 'REVISI_PEMBAYARAN') return false;
    } else if (statusFilter !== 'ALL' && inv.status !== statusFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      inv.invoice_number.toLowerCase().includes(q) ||
      inv.supplier_name.toLowerCase().includes(q) ||
      (inv.restock_orders?.no_po || '').toLowerCase().includes(q)
    );
  });

  const countWaiting = invoices.filter(
    (i) => i.status === 'MENUNGGU_PEMBAYARAN' || i.status === 'REVISI_PEMBAYARAN'
  ).length;
  const countPendingConfirm = invoices.filter(
    (i) => i.status === 'DIBAYAR_MENUNGGU_KONFIRMASI'
  ).length;
  const countPaid = invoices.filter(
    (i) => i.status === 'SUDAH_TERBAYAR' || i.status === 'LUNAS'
  ).length;
  const countRefund = invoices.filter((i) => i.status === 'PENGEMBALIAN_DANA').length;

  const isPdfUrl = (url?: string | null) =>
    Boolean(url && url.toLowerCase().split('?')[0].endsWith('.pdf'));

  return (
    <AppShell user={user} requiredAny={requiredAny}>
      {/* Main Screen Content (hidden when printing invoice modal) */}
      <div className={printInvoice ? 'print:hidden' : ''}>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">{title}</h1>
            <p className="text-nexatech-text-secondary mt-2">{subtitle}</p>
          </div>
          <button onClick={fetchInvoices} className="btn-secondary">
            Refresh Data
          </button>
        </div>

        {feedback && (
          <div
            className={`mb-6 p-4 rounded-md border text-sm flex items-center justify-between ${
              feedback.type === 'success'
                ? 'bg-neutral-50 border-neutral-900 text-neutral-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="ml-4 font-bold">
              ×
            </button>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Menunggu Pembayaran</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{countWaiting}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Sudah Terbayar</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{countPaid}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Pengembalian Dana</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{countRefund}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'ALL', label: `Semua (${invoices.length})` },
              { key: 'MENUNGGU_PEMBAYARAN', label: `Menunggu Pembayaran (${countWaiting})` },
              { key: 'SUDAH_TERBAYAR', label: `Sudah Terbayar (${countPaid})` },
              { key: 'PENGEMBALIAN_DANA', label: `Pengembalian Dana (${countRefund})` },
              ...(countPendingConfirm > 0
                ? [{ key: 'DIBAYAR_MENUNGGU_KONFIRMASI', label: `Legacy Menunggu Konfirmasi (${countPendingConfirm})` }]
                : []),
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-2 rounded-md text-xs font-medium border transition-colors ${
                  statusFilter === tab.key
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white text-nexatech-text-secondary border-nexatech-border hover:bg-neutral-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Cari no. invoice, PO, atau pemasok..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field w-72 text-sm"
          />
        </div>

        {/* Invoices Table */}
        <div className="card">
          {loading ? (
            <p className="text-nexatech-text-muted text-center py-12">Memuat daftar invoice...</p>
          ) : filtered.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-12">
              Belum ada dokumen invoice pada filter ini
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. Invoice</th>
                    <th>No. PO &amp; Pemasok</th>
                    <th>Total Tagihan</th>
                    <th>Jatuh Tempo</th>
                    <th>Otorisasi Manajer</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((inv) => (
                    <tr key={inv.id}>
                      <td className="font-mono font-semibold text-nexatech-text-primary whitespace-nowrap">
                        {inv.invoice_number}
                      </td>
                      <td>
                        <p className="font-medium text-nexatech-text-primary">
                          {inv.supplier_name}
                        </p>
                        <p className="text-xs font-mono text-nexatech-text-muted">
                          {inv.restock_orders?.no_po || `Req #${inv.restock_request_id || '-'}`}
                        </p>
                      </td>
                      <td className="font-bold whitespace-nowrap">
                        Rp {inv.total_amount.toLocaleString('id-ID')}
                      </td>
                      <td className="text-xs whitespace-nowrap">
                        {new Date(inv.due_date).toLocaleDateString('id-ID')}
                      </td>
                      <td className="text-xs">
                        <p className="font-medium">{inv.authorized_by_name || '-'}</p>
                        <p className="text-nexatech-text-muted">
                          {inv.authorized_at
                            ? new Date(inv.authorized_at).toLocaleDateString('id-ID')
                            : '-'}
                        </p>
                      </td>
                      <td>
                        <StatusBadge status={inv.status} />
                        {inv.status === 'REVISI_PEMBAYARAN' && inv.revision_reason && (
                          <p className="text-[11px] text-neutral-700 mt-1 max-w-xs">
                            Alasan revisi: {inv.revision_reason}
                          </p>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setPrintInvoice(inv)}
                            className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-neutral-50 font-medium whitespace-nowrap"
                          >
                            Lihat / Cetak
                          </button>

                          {canPayInvoice &&
                            (inv.status === 'MENUNGGU_PEMBAYARAN' ||
                              inv.status === 'REVISI_PEMBAYARAN') && (
                              <button
                                type="button"
                                onClick={() => openPayModal(inv)}
                                className="px-3 py-1.5 text-xs bg-neutral-900 text-white rounded hover:bg-neutral-700 font-medium whitespace-nowrap"
                              >
                                {inv.status === 'REVISI_PEMBAYARAN'
                                  ? 'Upload Ulang Bukti'
                                  : 'Proses Pembayaran'}
                              </button>
                            )}

                          {canConfirmPayment &&
                            inv.status === 'DIBAYAR_MENUNGGU_KONFIRMASI' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openConfirmModal(inv, 'confirm')}
                                  className="px-3 py-1.5 text-xs bg-neutral-900 text-white rounded hover:bg-neutral-700 font-medium whitespace-nowrap"
                                >
                                  Konfirmasi Lunas
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openConfirmModal(inv, 'revise')}
                                  className="px-3 py-1.5 text-xs border border-neutral-900 text-neutral-900 rounded hover:bg-neutral-100 font-medium whitespace-nowrap"
                                >
                                  Minta Revisi Bukti
                                </button>
                              </>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Official Monochrome Invoice View / Print Modal */}
      {printInvoice && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4 print:static print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-lg border border-neutral-300 max-w-3xl w-full max-h-[92vh] overflow-y-auto print:border-0 print:rounded-none print:max-w-none print:max-h-none print:overflow-visible">
            {/* Modal Action Bar (Hidden on Print) */}
            <div className="px-6 py-3 border-b border-nexatech-border bg-neutral-50 flex items-center justify-between print:hidden">
              <span className="text-xs font-mono text-nexatech-text-muted">
                Dokumen Resmi Invoice Monokrom — {printInvoice.invoice_number}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 text-xs bg-neutral-900 text-white rounded hover:bg-neutral-700 font-medium"
                >
                  Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintInvoice(null)}
                  className="px-3 py-1.5 text-xs border border-nexatech-border bg-white rounded hover:bg-neutral-100"
                >
                  Tutup
                </button>
              </div>
            </div>

            {/* Printable Invoice Body */}
            <div className="p-8 space-y-6 text-neutral-900">
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-neutral-900 pb-6">
                <div className="flex items-center gap-3">
                  <img
                    src="/img/logo.png"
                    alt="NEXATECH"
                    className="w-12 h-12 object-contain"
                  />
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight">NEXATECH</h2>
                    <p className="text-xs text-neutral-600">
                      Sistem Informasi ERP Perusahaan Elektronik — Divisi Pengadaan
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-mono uppercase tracking-widest text-neutral-500">
                    INVOICE PEMBAYARAN PENGADAAN
                  </p>
                  <p className="text-lg font-mono font-bold mt-0.5">
                    {printInvoice.invoice_number}
                  </p>
                  <div className="mt-2">
                    <StatusBadge status={printInvoice.status} />
                  </div>
                </div>
              </div>

              {/* Meta Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Ditujukan Kepada Pemasok
                  </p>
                  <p className="font-bold text-base">{printInvoice.supplier_name}</p>
                  <p className="text-xs text-neutral-600">
                    Referensi PO: {printInvoice.restock_orders?.no_po || '-'}
                  </p>
                </div>
                <div className="space-y-1 sm:text-right">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Tanggal Terbit &amp; Jatuh Tempo
                  </p>
                  <p className="text-xs">
                    Diterbitkan:{' '}
                    <span className="font-semibold">
                      {new Date(printInvoice.created_at).toLocaleDateString('id-ID')}
                    </span>
                  </p>
                  <p className="text-xs">
                    Jatuh Tempo:{' '}
                    <span className="font-semibold">
                      {new Date(printInvoice.due_date).toLocaleDateString('id-ID')}
                    </span>
                  </p>
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-neutral-300 rounded overflow-hidden">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-neutral-100 border-b border-neutral-300">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">SKU</th>
                      <th className="px-4 py-2.5 font-semibold">Nama Barang</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Qty</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Harga Satuan</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printInvoice.items_snapshot.map((item, idx) => (
                      <tr key={idx} className="border-b border-neutral-200 last:border-b-0">
                        <td className="px-4 py-2.5 font-mono text-xs">{item.sku || '-'}</td>
                        <td className="px-4 py-2.5 font-medium">{item.nama_produk}</td>
                        <td className="px-4 py-2.5 text-right">{item.qty} unit</td>
                        <td className="px-4 py-2.5 text-right">
                          Rp {Number(item.unit_price || 0).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          Rp {Number(item.subtotal || 0).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-neutral-50 border-t-2 border-neutral-900">
                    <tr>
                      <td colSpan={4} className="px-4 py-3 text-right font-bold">
                        TOTAL TAGIHAN INVOICE
                      </td>
                      <td className="px-4 py-3 text-right text-base font-bold">
                        Rp {printInvoice.total_amount.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Authorization Stamp */}
              <div className="p-4 border-2 border-neutral-900 bg-neutral-50 text-center">
                <p className="text-xs font-mono font-bold tracking-wider uppercase">
                  TEROTORISASI OLEH MANAJER — {printInvoice.authorized_by_name || '-'} —{' '}
                  {printInvoice.authorized_at
                    ? new Date(printInvoice.authorized_at).toLocaleString('id-ID')
                    : '-'}
                </p>
                {printInvoice.manager_notes && (
                  <p className="text-xs text-neutral-700 mt-1">
                    Catatan Manajer: {printInvoice.manager_notes}
                  </p>
                )}
              </div>

              {/* Payment Details if Paid */}
              {printInvoice.paid_at && (
                <div className="border border-neutral-300 rounded p-4 bg-white space-y-2 text-xs">
                  <p className="font-bold uppercase tracking-wider text-neutral-700">
                    Informasi Pembayaran Admin
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <p>
                      Metode: <span className="font-semibold">{printInvoice.payment_method}</span>
                    </p>
                    <p>
                      Nominal:{' '}
                      <span className="font-semibold">
                        Rp {Number(printInvoice.paid_amount || 0).toLocaleString('id-ID')}
                      </span>
                    </p>
                    <p>
                      Tanggal Bayar:{' '}
                      <span className="font-semibold">
                        {new Date(printInvoice.paid_at).toLocaleDateString('id-ID')}
                      </span>
                    </p>
                    <p>
                      No. Referensi:{' '}
                      <span className="font-mono font-semibold">
                        {printInvoice.payment_reference}
                      </span>
                    </p>
                    <p>
                      Diproses Oleh: <span className="font-semibold">{printInvoice.paid_by_name}</span>
                    </p>
                    {printInvoice.confirmed_at && (
                      <p>
                        Dikonfirmasi Lunas:{' '}
                        <span className="font-semibold">
                          {printInvoice.confirmed_by_name} (
                          {new Date(printInvoice.confirmed_at).toLocaleDateString('id-ID')})
                        </span>
                      </p>
                    )}
                  </div>

                  {printInvoice.payment_proof_url && (
                    <div className="pt-2 print:hidden">
                      <a
                        href={printInvoice.payment_proof_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block px-3 py-1.5 border border-neutral-900 rounded font-medium hover:bg-neutral-100"
                      >
                        Buka Bukti Pembayaran
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 print:hidden">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full border border-neutral-300 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="inline-block px-2 py-0.5 text-[11px] font-mono uppercase bg-neutral-900 text-white rounded">
                  Pembayaran Invoice
                </span>
                <h2 className="text-xl font-bold text-nexatech-text-primary mt-1">
                  {payTarget.invoice_number}
                </h2>
                <p className="text-xs text-nexatech-text-muted">
                  Pemasok: {payTarget.supplier_name} · Total: Rp{' '}
                  {payTarget.total_amount.toLocaleString('id-ID')}
                </p>
              </div>
              <button
                type="button"
                disabled={paying}
                onClick={() => setPayTarget(null)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            {payTarget.status === 'REVISI_PEMBAYARAN' && payTarget.revision_reason && (
              <div className="mb-4 p-3 bg-neutral-100 border-2 border-neutral-900 text-xs rounded">
                <p className="font-bold">Catatan Revisi dari Manajer:</p>
                <p className="mt-0.5">{payTarget.revision_reason}</p>
              </div>
            )}

            {payError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
                {payError}
              </div>
            )}

            <form onSubmit={handleSubmitPayment} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Metode Pembayaran *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => {
                      const nextMethod = e.target.value;
                      setPaymentMethod(nextMethod);
                      if (!isRefManuallyEdited) {
                        const existingCode = paymentRef.split('-')[2];
                        setPaymentRef(generatePaymentReference(nextMethod, paidAt, existingCode));
                      }
                    }}
                    disabled={paying}
                    className="input-field bg-white text-sm"
                  >
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="Virtual Account">Virtual Account</option>
                    <option value="QRIS">QRIS</option>
                    <option value="Kas/Tunai">Kas/Tunai</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Tanggal Pembayaran *</label>
                  <input
                    type="date"
                    value={paidAt}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setPaidAt(nextDate);
                      if (!isRefManuallyEdited) {
                        const existingCode = paymentRef.split('-')[2];
                        setPaymentRef(generatePaymentReference(paymentMethod, nextDate, existingCode));
                      }
                    }}
                    disabled={paying}
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Nominal Dibayar (Rp) *</label>
                  <input
                    type="number"
                    min={1}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    disabled={paying}
                    className="input-field text-sm font-semibold"
                    required
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-medium">No. Referensi / ID Transaksi *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsRefManuallyEdited(false);
                        setPaymentRef(generatePaymentReference(paymentMethod, paidAt));
                      }}
                      disabled={paying}
                      className="text-[11px] font-medium px-2 py-0.5 rounded border border-nexatech-border bg-neutral-50 hover:bg-neutral-100 text-nexatech-text-primary"
                    >
                      Generate Ulang
                    </button>
                  </div>
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => {
                      setIsRefManuallyEdited(true);
                      setPaymentRef(e.target.value);
                    }}
                    disabled={paying}
                    placeholder="Contoh: TRF-20261223-8891"
                    className="input-field text-sm font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Upload Bukti Pembayaran (JPG, PNG, WEBP, PDF maks 5 MB) *
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handlePaymentFileChange}
                  disabled={paying}
                  className="block w-full text-sm text-nexatech-text-secondary file:mr-4 file:py-2 file:px-4 file:rounded-md file:border file:border-nexatech-border file:text-xs file:font-semibold file:bg-neutral-900 file:text-white hover:file:bg-neutral-700"
                  required
                />
              </div>

              {paymentPreviewUrl && (
                <div className="border border-nexatech-border rounded p-3 bg-neutral-50">
                  <p className="text-xs font-medium mb-2">Pratinjau Bukti Pembayaran:</p>
                  <img
                    src={paymentPreviewUrl}
                    alt="Preview bukti bayar"
                    className="max-h-48 mx-auto object-contain rounded border border-neutral-200 bg-white"
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={paying}
                  onClick={() => setPayTarget(null)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={paying || !paymentFile}
                  className="btn-primary flex-1 disabled:opacity-50"
                >
                  {paying ? 'Mengunggah & Menyimpan...' : 'Kirim Bukti Pembayaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manager Confirm / Revise Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 print:hidden">
          <div className="bg-white rounded-lg p-6 max-w-xl w-full border border-neutral-300 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="inline-block px-2 py-0.5 text-[11px] font-mono uppercase bg-neutral-900 text-white rounded">
                  {confirmMode === 'confirm' ? 'Konfirmasi Pelunasan' : 'Permintaan Revisi Bukti'}
                </span>
                <h2 className="text-xl font-bold text-nexatech-text-primary mt-1">
                  {confirmTarget.invoice_number}
                </h2>
              </div>
              <button
                type="button"
                disabled={confirming}
                onClick={() => setConfirmTarget(null)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            {/* Rincian Pembayaran Admin + Preview Bukti */}
            <div className="mb-4 p-4 bg-neutral-50 border border-nexatech-border rounded text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-nexatech-text-muted">Dibayar Oleh Admin:</span>
                <span className="font-semibold">{confirmTarget.paid_by_name || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-muted">Metode &amp; Referensi:</span>
                <span className="font-mono font-semibold">
                  {confirmTarget.payment_method} ({confirmTarget.payment_reference})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-muted">Nominal Dibayar:</span>
                <span className="font-bold">
                  Rp {Number(confirmTarget.paid_amount || 0).toLocaleString('id-ID')}
                </span>
              </div>
              {confirmTarget.payment_proof_url && (
                <div className="pt-3 border-t border-nexatech-border mt-2">
                  <p className="font-semibold mb-2">Bukti Pembayaran Terunggah:</p>
                  {isPdfUrl(confirmTarget.payment_proof_url) ? (
                    <a
                      href={confirmTarget.payment_proof_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block px-3 py-1.5 bg-neutral-900 text-white rounded font-medium"
                    >
                      Buka Dokumen Bukti (PDF)
                    </a>
                  ) : (
                    <a
                      href={confirmTarget.payment_proof_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <img
                        src={confirmTarget.payment_proof_url}
                        alt="Bukti pembayaran"
                        className="max-h-56 mx-auto object-contain rounded border border-neutral-300 bg-white"
                      />
                    </a>
                  )}
                </div>
              )}
            </div>

            {confirmError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
                {confirmError}
              </div>
            )}

            <form onSubmit={handleConfirmSubmit} className="space-y-4">
              {confirmMode === 'confirm' ? (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Catatan Konfirmasi Pelunasan (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={managerNotes}
                    onChange={(e) => setManagerNotes(e.target.value)}
                    disabled={confirming}
                    placeholder="Contoh: Dana terverifikasi masuk rekening, lanjutkan pengiriman ke gudang."
                    className="input-field text-sm"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Alasan Revisi Bukti Pembayaran *
                  </label>
                  <textarea
                    rows={3}
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    disabled={confirming}
                    placeholder="Contoh: Foto struk buram / nomor referensi tidak terbaca."
                    className="input-field text-sm"
                    required
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => setConfirmTarget(null)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={confirming}
                  className="btn-primary flex-1"
                >
                  {confirming
                    ? 'Memproses...'
                    : confirmMode === 'confirm'
                    ? 'Konfirmasi Lunas & Lanjut ke Gudang'
                    : 'Kirim Permintaan Revisi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

