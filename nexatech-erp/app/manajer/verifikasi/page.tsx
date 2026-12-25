'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import StatusBadge from '@/components/StatusBadge';
import ProofPreviewModal from '@/components/ProofPreviewModal';
import ProcurementReturnsPanel from '@/components/ProcurementReturnsPanel';
import { OrderFulfillmentProof } from '@/lib/supabase';
import ManagerAuthorizeModal, {
  AuthorizeOrderTarget,
} from '@/components/ManagerAuthorizeModal';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasPermission } from '@/lib/permissions';

interface RestockOrder {
  id: number;
  no_po: string;
  nama_supplier: string;
  nama_produk: string;
  qty: number;
  total_biaya: number;
  status_pembayaran: string;
  status_pengiriman: string;
  latest_invoice?: {
    id: number;
    invoice_number: string;
    status: string;
  } | null;
}

export default function VerifikasiPage() {
  const router = useRouter();
  const { user } = useAuthSession();
  const [orders, setOrders] = useState<RestockOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [previewProof, setPreviewProof] = useState<{ proof: OrderFulfillmentProof; orderNumber: string } | null>(null);
  const [modalState, setModalState] = useState<{
    order: AuthorizeOrderTarget;
    mode: 'authorize' | 'reject';
  } | null>(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/pengadaan', { cache: 'no-store' });
      const data = await response.json();
      setOrders(data.orders || []);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && hasPermission(user, 'approval.restock')) {
      fetchOrders();
    } else if (user) {
      setLoading(false);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const awaitingAuthCount = orders.filter(
    (o) => o.status_pembayaran === 'Menunggu' && !o.latest_invoice
  ).length;
  const invoicedWaitingCount = orders.filter(
    (o) => o.status_pembayaran === 'Menunggu' && Boolean(o.latest_invoice)
  ).length;
  const settledCount = orders.filter((o) => o.status_pembayaran === 'Lunas').length;

  return (
    <AppShell user={user} requiredAny={['approval.restock']}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Otorisasi Pengadaan &amp; Penerbitan Invoice
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Verifikasi ulang kredensial Manajer untuk menerbitkan Invoice resmi ke Admin
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={fetchOrders} className="btn-secondary">
            Refresh Data
          </button>
          <button
            onClick={() => router.push('/manajer/invoice')}
            className="btn-primary"
          >
            Buka Menu Invoice &amp; Konfirmasi Lunas
          </button>
        </div>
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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card">
          <p className="text-sm text-nexatech-text-secondary mb-2">Menunggu Otorisasi Manajer</p>
          <p className="text-3xl font-bold text-nexatech-text-primary">{awaitingAuthCount}</p>
        </div>
        <div className="card">
          <p className="text-sm text-nexatech-text-secondary mb-2">Invoice Terbit (Proses Admin)</p>
          <p className="text-3xl font-bold text-nexatech-text-primary">{invoicedWaitingCount}</p>
        </div>
        <div className="card">
          <p className="text-sm text-nexatech-text-secondary mb-2">Lunas &amp; Terotorisasi</p>
          <p className="text-3xl font-bold text-nexatech-text-primary">{settledCount}</p>
        </div>
      </div>

      {/* All Orders Table */}
      <div className="card">
        <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
          Daftar Purchase Order Pengadaan
        </h2>

        {loading ? (
          <p className="text-nexatech-text-muted text-center py-8">Memuat data...</p>
        ) : orders.length === 0 ? (
          <p className="text-nexatech-text-muted text-center py-8">
            Tidak ada purchase order
          </p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>No. PO</th>
                  <th>Pemasok</th>
                  <th>Barang</th>
                  <th>Qty</th>
                  <th>Total Tagihan</th>
                  <th>Status Pembayaran / Invoice</th>
                  <th>Status Pengiriman</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="font-medium whitespace-nowrap">{order.no_po}</td>
                    <td>{order.nama_supplier}</td>
                    <td>{order.nama_produk}</td>
                    <td>{order.qty} unit</td>
                    <td className="font-semibold whitespace-nowrap">
                      Rp {order.total_biaya.toLocaleString('id-ID')}
                    </td>
                    <td>
                      {order.latest_invoice ? (
                        <div className="space-y-1">
                          <StatusBadge status={order.latest_invoice.status} />
                          <p className="text-[11px] font-mono text-nexatech-text-muted">
                            {order.latest_invoice.invoice_number}
                          </p>
                        </div>
                      ) : (
                        <StatusBadge status={order.status_pembayaran} />
                      )}
                    </td>
                    <td>
                      <div className="space-y-1">
                        <StatusBadge status={order.status_pengiriman} />
                        {(order as any).receiving_proof && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase border border-nexatech-border bg-neutral-100 text-nexatech-text-primary rounded">
                              {(order as any).receiving_proof.condition_status === 'BAGUS'
                                ? 'Bagus'
                                : (order as any).receiving_proof.condition_status === 'RUSAK_RETUR'
                                ? 'Rusak - Retur'
                                : 'Sebagian Rusak'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const rp = (order as any).receiving_proof;
                                setPreviewProof({
                                  orderNumber: order.no_po,
                                  proof: {
                                    id: rp.id,
                                    sales_order_id: order.id,
                                    stage: 'RECEIVING' as any,
                                    photo_url: rp.photo_url,
                                    file_path: rp.storage_path || '',
                                    is_latest: true,
                                    notes: rp.notes,
                                    uploaded_by: rp.uploaded_by,
                                    uploaded_by_name: rp.uploaded_by_name,
                                    created_at: rp.created_at,
                                  },
                                });
                              }}
                              className="text-[11px] underline text-nexatech-text-primary hover:text-nexatech-text-muted"
                            >
                              Lihat Foto
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      {order.status_pembayaran === 'Menunggu' && !order.latest_invoice ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => setModalState({ order, mode: 'authorize' })}
                            className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover whitespace-nowrap"
                          >
                            Setujui &amp; Terbitkan Invoice
                          </button>
                          <button
                            onClick={() => setModalState({ order, mode: 'reject' })}
                            className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                          >
                            Tolak
                          </button>
                        </div>
                      ) : order.latest_invoice ? (
                        <button
                          onClick={() => router.push('/manajer/invoice')}
                          className="px-3 py-1.5 text-xs border border-neutral-900 text-neutral-900 rounded hover:bg-neutral-100 whitespace-nowrap"
                        >
                          Lihat Invoice
                        </button>
                      ) : (
                        <span className="text-sm text-nexatech-text-muted">
                          {order.status_pembayaran === 'Lunas' ? 'Selesai' : 'Ditolak'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ManagerAuthorizeModal
        order={modalState?.order || null}
        mode={modalState?.mode || 'authorize'}
        managerName={user.nama}
        onClose={() => setModalState(null)}
        onSuccess={(msg) => {
          setModalState(null);
          setFeedback({ type: 'success', message: msg });
          fetchOrders();
        }}
      />

      <ProofPreviewModal
        proof={previewProof?.proof || null}
        orderNumber={previewProof?.orderNumber}
        onClose={() => setPreviewProof(null)}
      />

      <ProcurementReturnsPanel mode="manajer" onUpdated={fetchOrders} />
    </AppShell>
  );
}
