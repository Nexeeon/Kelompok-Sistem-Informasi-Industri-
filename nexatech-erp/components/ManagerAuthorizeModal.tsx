'use client';

import { useEffect, useState } from 'react';

export interface AuthorizeOrderTarget {
  id: number;
  no_po: string;
  nama_supplier: string;
  nama_produk: string;
  qty: number;
  total_biaya: number;
}

interface ManagerAuthorizeModalProps {
  order: AuthorizeOrderTarget | null;
  mode: 'authorize' | 'reject';
  managerName: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export default function ManagerAuthorizeModal({
  order,
  mode,
  managerName,
  onClose,
  onSuccess,
}: ManagerAuthorizeModalProps) {
  const [password, setPassword] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (order) {
      const defaultDue = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0];
      setDueDate(defaultDue);
      setPassword('');
      setNotes('');
      setRejectionReason('');
      setError(null);
    }
  }, [order, mode]);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

  if (!order) return null;

  const unitPrice = order.qty > 0 ? Math.round(order.total_biaya / order.qty) : order.total_biaya;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || lockSeconds > 0) return;
    setError(null);

    if (mode === 'authorize' && !password) {
      setError('Masukkan kembali password akun Manajer Anda untuk otorisasi.');
      return;
    }

    if (mode === 'reject' && !rejectionReason.trim()) {
      setError('Alasan penolakan wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/manajer/verifikasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'authorize'
            ? {
                orderId: order.id,
                action: 'authorize_invoice',
                password,
                dueDate,
                managerNotes: notes.trim() || undefined,
              }
            : {
                orderId: order.id,
                action: 'reject',
                rejectionReason: rejectionReason.trim(),
              }
        ),
      });

      const data = await res.json();
      if (!res.ok) {
        if (typeof data.lockedSeconds === 'number' && data.lockedSeconds > 0) {
          setLockSeconds(data.lockedSeconds);
        }
        setError(data.error || 'Gagal memproses otorisasi.');
        return;
      }

      onSuccess(
        data.message ||
          (mode === 'authorize'
            ? 'Invoice berhasil diterbitkan ke Admin.'
            : 'Purchase Order ditolak.')
      );
    } catch {
      setError('Terjadi kesalahan jaringan saat memproses permintaan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg p-6 max-w-lg w-full border border-neutral-300 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start mb-4">
          <div>
            <span className="inline-block px-2 py-0.5 text-[11px] font-mono uppercase bg-neutral-900 text-white rounded">
              {mode === 'authorize' ? 'Autentikasi Lanjutan Manajer' : 'Penolakan Pengadaan'}
            </span>
            <h2 className="text-xl font-bold text-nexatech-text-primary mt-1">
              {mode === 'authorize'
                ? 'Otorisasi & Terbitkan Invoice Pembayaran'
                : `Tolak Pengajuan ${order.no_po}`}
            </h2>
            <p className="text-xs text-nexatech-text-muted mt-0.5">
              Otorisator aktif: <span className="font-semibold">{managerName}</span>
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
          >
            ×
          </button>
        </div>

        {/* Ringkasan Transaksi */}
        <div className="mb-4 p-4 bg-neutral-50 border border-nexatech-border rounded-md text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-nexatech-text-muted">No. Purchase Order:</span>
            <span className="font-mono font-semibold text-nexatech-text-primary">{order.no_po}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-nexatech-text-muted">Pemasok:</span>
            <span className="font-medium text-nexatech-text-primary">{order.nama_supplier}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-nexatech-text-muted">Produk &amp; Jumlah:</span>
            <span className="font-medium text-nexatech-text-primary">
              {order.nama_produk} ({order.qty} unit)
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-nexatech-text-muted">Estimasi Harga Satuan:</span>
            <span>Rp {unitPrice.toLocaleString('id-ID')}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-nexatech-border text-sm">
            <span className="font-semibold text-nexatech-text-primary">Total Nominal Disetujui:</span>
            <span className="font-bold text-nexatech-text-primary">
              Rp {order.total_biaya.toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'authorize' ? (
            <>
              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Konfirmasi Password Akun Manajer *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting || lockSeconds > 0}
                  placeholder="Masukkan password login Anda"
                  className="input-field text-sm"
                  autoFocus
                  required
                />
                <p className="text-[11px] text-nexatech-text-muted mt-1">
                  Wajib memverifikasi ulang kredensial sebelum menerbitkan invoice resmi.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Tanggal Jatuh Tempo Pembayaran *
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  disabled={submitting}
                  className="input-field text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Catatan Otorisasi (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={submitting}
                  placeholder="Contoh: Disetujui sesuai anggaran pengadaan kuartal ini."
                  className="input-field text-sm"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                Alasan Penolakan *
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                disabled={submitting}
                placeholder="Jelaskan alasan penolakan pengajuan PO ini..."
                className="input-field text-sm"
                required
              />
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="btn-secondary flex-1"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || (mode === 'authorize' && lockSeconds > 0)}
              className="btn-primary flex-1 disabled:opacity-50"
            >
              {lockSeconds > 0
                ? `Terkunci (${lockSeconds}d)`
                : submitting
                ? 'Memproses...'
                : mode === 'authorize'
                ? 'Otorisasi & Terbitkan Invoice'
                : 'Konfirmasi Tolak PO'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

