'use client';

import { useEffect, useState } from 'react';
import StatusBadge from '@/components/StatusBadge';
import ProofPreviewModal from '@/components/ProofPreviewModal';
import { OrderFulfillmentProof } from '@/lib/supabase';
import { validatePaymentProofFile } from '@/lib/storage';

interface ProcurementReturnItem {
  id: number;
  restock_order_id: number;
  restock_request_id: number | null;
  invoice_id: number | null;
  product_id: number;
  condition: 'RUSAK' | 'HILANG' | 'SEBAGIAN';
  affected_qty: number;
  warehouse_notes: string;
  proof_url: string | null;
  proof_path: string | null;
  return_status:
    | 'PERLU_PENGEMBALIAN'
    | 'MENUNGGU_RESPON_PEMASOK'
    | 'PENGIRIMAN_ULANG'
    | 'PENGEMBALIAN_DANA'
    | 'REFUND_DITERIMA_MANAJER';
  supplier_response: string | null;
  reship_tracking_no: string | null;
  refund_amount: number | null;
  refund_date: string | null;
  refund_method: string | null;
  refund_reference: string | null;
  refund_proof_url: string | null;
  refund_notes: string | null;
  manager_confirmed_at: string | null;
  created_at: string;
  restock_orders?: {
    id: number;
    no_po: string;
    qty: number;
    total_biaya: number;
    suppliers?: { id: number; nama_supplier: string; kontak: string } | null;
  } | null;
  products?: { id: number; sku: string; nama_produk: string } | null;
  invoices?: { id: number; invoice_number: string; total_amount: number; status: string } | null;
  submitted_user?: { id: number; nama: string } | null;
  confirmed_user?: { id: number; nama: string } | null;
}

interface ProcurementReturnsPanelProps {
  mode: 'admin' | 'manajer';
  onUpdated?: () => void;
}

export default function ProcurementReturnsPanel({ mode, onUpdated }: ProcurementReturnsPanelProps) {
  const [returns, setReturns] = useState<ProcurementReturnItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [previewProof, setPreviewProof] = useState<{
    proof: OrderFulfillmentProof;
    orderNumber: string;
  } | null>(null);

  // Action modal state
  const [activeReturn, setActiveReturn] = useState<ProcurementReturnItem | null>(null);
  const [modalAction, setModalAction] = useState<'submit_to_supplier' | 'reship' | 'refund' | null>(null);
  const [supplierResponse, setSupplierResponse] = useState('');
  const [reshipTrackingNo, setReshipTrackingNo] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundDate, setRefundDate] = useState('');
  const [refundMethod, setRefundMethod] = useState('Transfer Bank');
  const [refundRef, setRefundRef] = useState('');
  const [isRefundRefEdited, setIsRefundRefEdited] = useState(false);
  const [refundNotes, setRefundNotes] = useState('');
  const [refundFile, setRefundFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const generateRefundRef = (method: string, dateStr: string, existingCode?: string) => {
    const prefixMap: Record<string, string> = {
      'Transfer Bank': 'TRF',
      'Virtual Account': 'VA',
      QRIS: 'QRS',
      'Kas/Tunai': 'KAS',
    };
    const prefix = prefixMap[method] || 'RFD';
    const cleanDate = (dateStr || new Date().toISOString().split('T')[0]).replace(/-/g, '');
    const code = existingCode || String(Math.floor(1000 + Math.random() * 9000));
    return `${prefix}-${cleanDate}-${code}`;
  };

  const fetchReturns = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/procurement-returns');
      const data = await res.json();
      if (res.ok) {
        setReturns(data.returns || []);
      }
    } catch (err) {
      console.error('Error fetching procurement returns:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns();
  }, []);

  const openModal = (
    item: ProcurementReturnItem,
    action: 'submit_to_supplier' | 'reship' | 'refund'
  ) => {
    setActiveReturn(item);
    setModalAction(action);
    setSupplierResponse('');
    setReshipTrackingNo('');
    const today = new Date().toISOString().split('T')[0];
    setRefundAmount(String(item.invoices?.total_amount || item.restock_orders?.total_biaya || ''));
    setRefundDate(today);
    setRefundMethod('Transfer Bank');
    setRefundRef(generateRefundRef('Transfer Bank', today));
    setIsRefundRefEdited(false);
    setRefundNotes('');
    setRefundFile(null);
    setFeedback(null);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReturn || !modalAction) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      let res: Response;
      if (modalAction === 'refund') {
        if (!refundFile) {
          setFeedback({ type: 'error', message: 'Bukti pengembalian dana wajib diunggah.' });
          setSubmitting(false);
          return;
        }
        const formData = new FormData();
        formData.append('action', 'refund');
        formData.append('returnId', String(activeReturn.id));
        formData.append('refundAmount', refundAmount);
        formData.append('refundDate', refundDate);
        formData.append('refundMethod', refundMethod);
        formData.append('refundReference', refundRef);
        formData.append('refundNotes', refundNotes);
        formData.append('file', refundFile);
        res = await fetch('/api/procurement-returns', { method: 'POST', body: formData });
      } else {
        res = await fetch('/api/procurement-returns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: modalAction,
            returnId: activeReturn.id,
            supplierResponse,
            reshipTrackingNo,
          }),
        });
      }

      const data = await res.json();
      if (res.ok) {
        setFeedback({ type: 'success', message: data.message || 'Berhasil diperbarui.' });
        setActiveReturn(null);
        setModalAction(null);
        await fetchReturns();
        onUpdated?.();
      } else {
        setFeedback({ type: 'error', message: data.error || 'Gagal memproses aksi.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRefund = async (item: ProcurementReturnItem) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/procurement-returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm_refund', returnId: item.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ type: 'success', message: data.message || 'Dana refund dikonfirmasi.' });
        await fetchReturns();
        onUpdated?.();
      } else {
        setFeedback({ type: 'error', message: data.error || 'Gagal konfirmasi refund.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card mt-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-xl font-bold text-nexatech-text-primary">
            Pengembalian Barang &amp; Refund Pengadaan
          </h2>
          <p className="text-sm text-nexatech-text-secondary">
            {mode === 'admin'
              ? 'Tindak lanjut barang rusak/hilang ke pemasok (kirim ulang pengganti atau pengembalian dana).'
              : 'Konfirmasi penerimaan pengembalian dana (refund) dari pemasok.'}
          </p>
        </div>
        <button type="button" onClick={fetchReturns} className="btn-secondary text-xs">
          Refresh Pengembalian
        </button>
      </div>

      {feedback && (
        <div
          className={`mb-4 p-3 rounded border text-sm flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-neutral-50 border-neutral-900 text-neutral-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-3 font-bold">
            ×
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-nexatech-text-muted py-6 text-center">Memuat data pengembalian...</p>
      ) : returns.length === 0 ? (
        <p className="text-sm text-nexatech-text-muted py-6 text-center">
          Belum ada laporan barang pengadaan rusak atau hilang.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-auto">
            <thead>
              <tr>
                <th>No. PO &amp; Pemasok</th>
                <th>Produk &amp; Kondisi</th>
                <th>Catatan &amp; Bukti Gudang</th>
                <th>Status</th>
                <th>Detail Refund / Resi</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {returns.map((item) => (
                <tr key={item.id}>
                  <td>
                    <p className="font-mono font-semibold text-sm">
                      {item.restock_orders?.no_po || `PO-${item.restock_order_id}`}
                    </p>
                    <p className="text-xs text-nexatech-text-muted">
                      {item.restock_orders?.suppliers?.nama_supplier || '-'}
                    </p>
                    {item.invoices?.invoice_number && (
                      <p className="text-[11px] font-mono text-nexatech-text-secondary">
                        {item.invoices.invoice_number}
                      </p>
                    )}
                  </td>
                  <td>
                    <p className="font-medium text-sm">{item.products?.nama_produk || '-'}</p>
                    <p className="text-xs text-nexatech-text-secondary">
                      Kondisi: <span className="font-semibold">{item.condition}</span> ({item.affected_qty} unit)
                    </p>
                  </td>
                  <td className="max-w-xs">
                    <p className="text-xs text-nexatech-text-secondary">{item.warehouse_notes}</p>
                    {item.proof_url && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewProof({
                            orderNumber: item.restock_orders?.no_po || `PO-${item.restock_order_id}`,
                            proof: {
                              id: item.id,
                              sales_order_id: item.restock_order_id,
                              stage: 'RECEIVING' as any,
                              photo_url: item.proof_url!,
                              file_path: item.proof_path || '',
                              is_latest: true,
                              notes: item.warehouse_notes,
                              uploaded_by: 0,
                              uploaded_by_name: item.submitted_user?.nama || 'Staf Gudang',
                              created_at: item.created_at,
                            },
                          })
                        }
                        className="text-[11px] underline text-nexatech-text-primary mt-1 inline-block"
                      >
                        Lihat Foto Bukti
                      </button>
                    )}
                  </td>
                  <td>
                    <StatusBadge status={item.return_status} />
                  </td>
                  <td className="text-xs">
                    {item.return_status === 'PENGIRIMAN_ULANG' && (
                      <div>
                        <p className="font-medium">Kirim Ulang</p>
                        <p className="text-nexatech-text-muted">Resi: {item.reship_tracking_no || '-'}</p>
                      </div>
                    )}
                    {(item.return_status === 'PENGEMBALIAN_DANA' ||
                      item.return_status === 'REFUND_DITERIMA_MANAJER') && (
                      <div className="space-y-0.5">
                        <p className="font-semibold">
                          Rp {Number(item.refund_amount || 0).toLocaleString('id-ID')}
                        </p>
                        <p className="text-nexatech-text-muted font-mono">{item.refund_reference}</p>
                        {item.refund_proof_url && (
                          <a
                            href={item.refund_proof_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline text-nexatech-text-primary inline-block"
                          >
                            Lihat Bukti Refund
                          </a>
                        )}
                      </div>
                    )}
                    {item.supplier_response &&
                      item.return_status === 'MENUNGGU_RESPON_PEMASOK' && (
                        <p className="text-nexatech-text-muted">{item.supplier_response}</p>
                      )}
                  </td>
                  <td>
                    {mode === 'admin' && item.return_status === 'PERLU_PENGEMBALIAN' && (
                      <button
                        type="button"
                        onClick={() => openModal(item, 'submit_to_supplier')}
                        className="btn-primary text-xs px-3 py-1.5 whitespace-nowrap"
                      >
                        Ajukan ke Pemasok
                      </button>
                    )}
                    {mode === 'admin' && item.return_status === 'MENUNGGU_RESPON_PEMASOK' && (
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => openModal(item, 'reship')}
                          className="btn-secondary text-xs px-3 py-1 whitespace-nowrap"
                        >
                          Kirim Ulang Pengganti
                        </button>
                        <button
                          type="button"
                          onClick={() => openModal(item, 'refund')}
                          className="btn-primary text-xs px-3 py-1 whitespace-nowrap"
                        >
                          Catat Refund Dana
                        </button>
                      </div>
                    )}
                    {mode === 'manajer' && item.return_status === 'PENGEMBALIAN_DANA' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleConfirmRefund(item)}
                        className="btn-primary text-xs px-3 py-1.5 whitespace-nowrap"
                      >
                        Konfirmasi Dana Refund Diterima
                      </button>
                    )}
                    {item.return_status === 'REFUND_DITERIMA_MANAJER' && (
                      <span className="text-xs text-nexatech-text-muted">Selesai</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Action Modal */}
      {activeReturn && modalAction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full border border-neutral-300 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-lg font-bold text-nexatech-text-primary">
                  {modalAction === 'submit_to_supplier'
                    ? 'Ajukan Pengembalian ke Pemasok'
                    : modalAction === 'reship'
                    ? 'Catat Pengiriman Ulang Pemasok'
                    : 'Catat Pengembalian Dana (Refund)'}
                </h3>
                <p className="text-xs text-nexatech-text-muted">
                  {activeReturn.restock_orders?.no_po} — {activeReturn.products?.nama_produk}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveReturn(null);
                  setModalAction(null);
                }}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-4">
              {modalAction === 'submit_to_supplier' && (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Catatan Komplain ke Pemasok *
                  </label>
                  <textarea
                    rows={3}
                    value={supplierResponse}
                    onChange={(e) => setSupplierResponse(e.target.value)}
                    placeholder="Contoh: 5 unit layar pecah saat diterima, mohon penggantian atau refund."
                    className="input-field text-sm"
                    required
                  />
                </div>
              )}

              {modalAction === 'reship' && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Nomor Resi Pengiriman Ulang
                    </label>
                    <input
                      type="text"
                      value={reshipTrackingNo}
                      onChange={(e) => setReshipTrackingNo(e.target.value)}
                      placeholder="Contoh: JNE-882910293"
                      className="input-field text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Catatan Respons Pemasok *
                    </label>
                    <textarea
                      rows={2}
                      value={supplierResponse}
                      onChange={(e) => setSupplierResponse(e.target.value)}
                      placeholder="Pemasok menyetujui kirim ulang unit pengganti."
                      className="input-field text-sm"
                      required
                    />
                  </div>
                </>
              )}

              {modalAction === 'refund' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Nominal Refund (Rp) *</label>
                      <input
                        type="number"
                        min={1}
                        value={refundAmount}
                        onChange={(e) => setRefundAmount(e.target.value)}
                        className="input-field text-sm"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Tanggal Terima Refund *</label>
                      <input
                        type="date"
                        value={refundDate}
                        onChange={(e) => {
                          const d = e.target.value;
                          setRefundDate(d);
                          if (!isRefundRefEdited) {
                            const code = refundRef.split('-')[2];
                            setRefundRef(generateRefundRef(refundMethod, d, code));
                          }
                        }}
                        className="input-field text-sm"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Metode Refund *</label>
                      <select
                        value={refundMethod}
                        onChange={(e) => {
                          const m = e.target.value;
                          setRefundMethod(m);
                          if (!isRefundRefEdited) {
                            const code = refundRef.split('-')[2];
                            setRefundRef(generateRefundRef(m, refundDate, code));
                          }
                        }}
                        className="input-field bg-white text-sm"
                      >
                        <option value="Transfer Bank">Transfer Bank</option>
                        <option value="Virtual Account">Virtual Account</option>
                        <option value="QRIS">QRIS</option>
                        <option value="Kas/Tunai">Kas/Tunai</option>
                      </select>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-sm font-medium">No. Referensi *</label>
                        <button
                          type="button"
                          onClick={() => {
                            setIsRefundRefEdited(false);
                            setRefundRef(generateRefundRef(refundMethod, refundDate));
                          }}
                          className="text-[11px] px-2 py-0.5 border border-nexatech-border rounded bg-neutral-50"
                        >
                          Generate Ulang
                        </button>
                      </div>
                      <input
                        type="text"
                        value={refundRef}
                        onChange={(e) => {
                          setIsRefundRefEdited(true);
                          setRefundRef(e.target.value);
                        }}
                        className="input-field text-sm font-mono"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Upload Bukti Refund (JPG, PNG, WEBP, PDF maks 5 MB) *
                    </label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        if (f) {
                          const err = validatePaymentProofFile(f);
                          if (err) {
                            setFeedback({ type: 'error', message: err });
                            e.target.value = '';
                            return;
                          }
                        }
                        setRefundFile(f);
                      }}
                      className="input-field text-xs"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Catatan Refund (Opsional)</label>
                    <textarea
                      rows={2}
                      value={refundNotes}
                      onChange={(e) => setRefundNotes(e.target.value)}
                      className="input-field text-sm"
                    />
                  </div>
                </>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveReturn(null);
                    setModalAction(null);
                  }}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="btn-primary flex-1">
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ProofPreviewModal
        proof={previewProof?.proof || null}
        orderNumber={previewProof?.orderNumber}
        onClose={() => setPreviewProof(null)}
      />
    </div>
  );
}

