'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import StatusBadge from '@/components/StatusBadge';
import ProofPreviewModal from '@/components/ProofPreviewModal';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasAnyPermission, hasPermission } from '@/lib/permissions';
import { OrderFulfillmentProof } from '@/lib/supabase';

interface Order {
  id: number;
  no_pesanan: string;
  tanggal: string;
  total_harga: number;
  status: string;
  sales_nama?: string;
  customer: { nama_pelanggan: string; telepon: string } | null;
  items: any[];
  pickingProof?: OrderFulfillmentProof | null;
  packingProof?: OrderFulfillmentProof | null;
}

export default function PesananPage() {
  const router = useRouter();
  const { user } = useAuthSession();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [previewProof, setPreviewProof] = useState<{
    proof: OrderFulfillmentProof;
    orderNumber: string;
  } | null>(null);

  const fetchOrders = async (salesId: number, role: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (role === 'sales') params.set('sales_id', String(salesId));
      if (filterStatus) params.set('status', filterStatus);
      const response = await fetch(`/api/sales/orders?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = await response.json();
      if (data.success) setOrders(data.orders || []);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && hasAnyPermission(user, ['sales.orders', 'gudang.bukti_view'])) {
      fetchOrders(user.id, user.role);
    } else if (user) {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterStatus, user]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Memuat...</p>
      </div>
    );
  }

  const canViewProofs = hasPermission(user, 'gudang.bukti_view');
  const formatDate = (d: string) => new Date(d).toLocaleDateString('id-ID');
  const fmt = (a: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(a);

  return (
    <AppShell user={user} requiredAny={['sales.orders', 'gudang.bukti_view']}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-nexatech-text">Pesanan Penjualan</h1>
          <p className="text-nexatech-text-muted mt-2">
            Kelola pesanan penjualan dan pantau foto bukti picking &amp; packing dari gudang
          </p>
        </div>
        {hasPermission(user, 'sales.orders') && (
          <button onClick={() => router.push('/sales/buat-pesanan')} className="btn-primary">
            + Buat Pesanan
          </button>
        )}
      </div>

      <div className="card mb-6 flex flex-wrap items-end gap-4">
        <div>
          <label className="text-sm font-medium block mb-1">Filter Status</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="input-field w-64 bg-white text-sm"
          >
            <option value="">Semua Status</option>
            <option value="Menunggu Gudang">Menunggu Gudang</option>
            <option value="Diproses Gudang">Diproses Gudang</option>
            <option value="Siap Dikirim">Siap Dikirim</option>
            <option value="Selesai">Selesai</option>
            <option value="Dibatalkan">Dibatalkan</option>
          </select>
        </div>
        <button
          onClick={() => fetchOrders(user.id, user.role)}
          className="btn-secondary"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="card text-center py-12">
          <p className="text-nexatech-text-muted">Memuat data...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-nexatech-text-muted">Belum ada pesanan</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>No. Pesanan</th>
                  <th>Tanggal</th>
                  <th>Pelanggan</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Bukti Picking</th>
                  <th>Bukti Packing</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="font-semibold text-nexatech-text-primary whitespace-nowrap">
                      {o.no_pesanan}
                    </td>
                    <td className="text-xs whitespace-nowrap">{formatDate(o.tanggal)}</td>
                    <td>
                      <p className="font-medium text-nexatech-text-primary">
                        {o.customer?.nama_pelanggan}
                      </p>
                      <p className="text-xs text-nexatech-text-muted">
                        {o.customer?.telepon}
                      </p>
                    </td>
                    <td className="text-xs">{o.items.length} item</td>
                    <td className="font-semibold whitespace-nowrap">{fmt(o.total_harga)}</td>

                    <td>
                      {canViewProofs && o.pickingProof ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              proof: o.pickingProof!,
                              orderNumber: o.no_pesanan,
                            })
                          }
                          className="px-2.5 py-1 text-[11px] font-semibold bg-neutral-900 text-white rounded hover:bg-neutral-700 whitespace-nowrap"
                        >
                          Tersedia
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 text-[11px] border border-dashed border-neutral-400 text-neutral-600 rounded whitespace-nowrap">
                          Belum Ada
                        </span>
                      )}
                    </td>

                    <td>
                      {canViewProofs && o.packingProof ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              proof: o.packingProof!,
                              orderNumber: o.no_pesanan,
                            })
                          }
                          className="px-2.5 py-1 text-[11px] font-semibold bg-neutral-900 text-white rounded hover:bg-neutral-700 whitespace-nowrap"
                        >
                          Tersedia
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 text-[11px] border border-dashed border-neutral-400 text-neutral-600 rounded whitespace-nowrap">
                          Belum Ada
                        </span>
                      )}
                    </td>

                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      <button
                        onClick={() => setSelectedOrder(o)}
                        className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-nexatech-border">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold">Detail Pesanan</h2>
                <p className="text-nexatech-text-muted">{selectedOrder.no_pesanan}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-lg">
                ×
              </button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-nexatech-text-muted">Tanggal</label>
                  <p className="font-medium">{formatDate(selectedOrder.tanggal)}</p>
                </div>
                <div>
                  <label className="text-sm text-nexatech-text-muted">Status</label>
                  <div className="mt-1">
                    <StatusBadge status={selectedOrder.status} />
                  </div>
                </div>
              </div>
              <div>
                <label className="text-sm text-nexatech-text-muted">Pelanggan</label>
                <p className="font-medium">{selectedOrder.customer?.nama_pelanggan}</p>
                <p className="text-sm">{selectedOrder.customer?.telepon}</p>
              </div>

              {/* Bukti Foto Gudang (Read-Only) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="border border-nexatech-border rounded p-3 bg-neutral-50">
                  <p className="text-xs font-bold uppercase mb-1">Bukti Picking</p>
                  {canViewProofs && selectedOrder.pickingProof ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewProof({
                          proof: selectedOrder.pickingProof!,
                          orderNumber: selectedOrder.no_pesanan,
                        })
                      }
                      className="px-3 py-1.5 text-xs bg-neutral-900 text-white rounded hover:bg-neutral-700"
                    >
                      Lihat Foto Bukti Picking
                    </button>
                  ) : (
                    <p className="text-xs text-nexatech-text-muted">Belum ada bukti foto</p>
                  )}
                </div>

                <div className="border border-nexatech-border rounded p-3 bg-neutral-50">
                  <p className="text-xs font-bold uppercase mb-1">Bukti Packing</p>
                  {canViewProofs && selectedOrder.packingProof ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewProof({
                          proof: selectedOrder.packingProof!,
                          orderNumber: selectedOrder.no_pesanan,
                        })
                      }
                      className="px-3 py-1.5 text-xs bg-neutral-900 text-white rounded hover:bg-neutral-700"
                    >
                      Lihat Foto Bukti Packing
                    </button>
                  ) : (
                    <p className="text-xs text-nexatech-text-muted">Belum ada bukti foto</p>
                  )}
                </div>
              </div>

              <div>
                <label className="text-sm text-nexatech-text-muted mb-2 block">Produk</label>
                <div className="border border-nexatech-border rounded">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-nexatech-secondary-bg">
                        <th className="text-left py-2 px-3">Produk</th>
                        <th className="text-center py-2 px-3">Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items.map((i, idx) => (
                        <tr key={idx} className="border-b">
                          <td className="py-2 px-3">{i.product?.nama_produk}</td>
                          <td className="text-center py-2 px-3">{i.qty}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button onClick={() => setSelectedOrder(null)} className="btn-secondary">
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      <ProofPreviewModal
        proof={previewProof?.proof || null}
        orderNumber={previewProof?.orderNumber}
        onClose={() => setPreviewProof(null)}
      />
    </AppShell>
  );
}
