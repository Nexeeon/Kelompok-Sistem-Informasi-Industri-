'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import StatusBadge from '@/components/StatusBadge';
import ProofPreviewModal from '@/components/ProofPreviewModal';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasPermission } from '@/lib/permissions';
import { OrderFulfillmentProof } from '@/lib/supabase';

interface SalesOrderView {
  id: number;
  no_pesanan: string;
  tanggal: string;
  total_harga: number;
  status: string;
  sales_nama: string;
  customer: {
    id: number;
    nama_pelanggan: string;
    telepon: string;
    email: string;
  } | null;
  items: Array<{
    id: number;
    qty: number;
    harga_satuan: number;
    subtotal: number;
    product: {
      id: number;
      sku: string;
      nama_produk: string;
      kategori: string;
    } | null;
  }>;
  pickingProof?: OrderFulfillmentProof | null;
  packingProof?: OrderFulfillmentProof | null;
}

export default function AdminPesananPage() {
  const { user } = useAuthSession();
  const [orders, setOrders] = useState<SalesOrderView[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<SalesOrderView | null>(null);
  const [previewProof, setPreviewProof] = useState<{
    proof: OrderFulfillmentProof;
    orderNumber: string;
  } | null>(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sales_id: 'all' });
      if (filterStatus) params.set('status', filterStatus);
      const res = await fetch(`/api/sales/orders?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.success) setOrders(data.orders || []);
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && hasPermission(user, 'gudang.bukti_view')) {
      fetchOrders();
    } else if (user) {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, filterStatus]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const filtered = orders.filter((o) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      o.no_pesanan.toLowerCase().includes(q) ||
      (o.customer?.nama_pelanggan || '').toLowerCase().includes(q) ||
      (o.sales_nama || '').toLowerCase().includes(q)
    );
  });

  return (
    <AppShell user={user} requiredAny={['gudang.bukti_view']}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Pesanan Penjualan &amp; Bukti Foto Gudang
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Pantau status pemenuhan pesanan dan verifikasi foto bukti Picking &amp; Packing dari Gudang (Read-Only)
          </p>
        </div>
        <button onClick={fetchOrders} className="btn-secondary">
          Refresh Data
        </button>
      </div>

      <div className="card mb-6 flex flex-wrap items-center justify-between gap-4">
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="input-field bg-white text-sm w-60"
        >
          <option value="">Semua Status</option>
          <option value="Menunggu Gudang">Menunggu Gudang</option>
          <option value="Diproses Gudang">Diproses Gudang</option>
          <option value="Siap Dikirim">Siap Dikirim</option>
          <option value="Selesai">Selesai</option>
          <option value="Dibatalkan">Dibatalkan</option>
        </select>

        <input
          type="text"
          placeholder="Cari no. pesanan, pelanggan, atau sales..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="input-field text-sm w-72"
        />
      </div>

      <div className="card">
        {loading ? (
          <p className="text-nexatech-text-muted text-center py-12">Memuat daftar pesanan...</p>
        ) : filtered.length === 0 ? (
          <p className="text-nexatech-text-muted text-center py-12">Tidak ada pesanan ditemukan</p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>No. Pesanan</th>
                  <th>Tanggal</th>
                  <th>Pelanggan</th>
                  <th>Sales</th>
                  <th>Total</th>
                  <th>Bukti Picking</th>
                  <th>Bukti Packing</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td className="font-semibold text-nexatech-text-primary whitespace-nowrap">
                      {o.no_pesanan}
                    </td>
                    <td className="text-xs whitespace-nowrap">
                      {new Date(o.tanggal).toLocaleDateString('id-ID')}
                    </td>
                    <td>{o.customer?.nama_pelanggan || '-'}</td>
                    <td className="text-xs">{o.sales_nama}</td>
                    <td className="font-semibold whitespace-nowrap">
                      Rp {Number(o.total_harga || 0).toLocaleString('id-ID')}
                    </td>
                    <td>
                      {o.pickingProof ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              proof: o.pickingProof!,
                              orderNumber: o.no_pesanan,
                            })
                          }
                          className="px-2.5 py-1 text-[11px] font-semibold bg-neutral-900 text-white rounded hover:bg-neutral-700"
                        >
                          Tersedia
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 text-[11px] border border-dashed border-neutral-400 text-neutral-600 rounded">
                          Belum Ada
                        </span>
                      )}
                    </td>
                    <td>
                      {o.packingProof ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              proof: o.packingProof!,
                              orderNumber: o.no_pesanan,
                            })
                          }
                          className="px-2.5 py-1 text-[11px] font-semibold bg-neutral-900 text-white rounded hover:bg-neutral-700"
                        >
                          Tersedia
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 text-[11px] border border-dashed border-neutral-400 text-neutral-600 rounded">
                          Belum Ada
                        </span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      <button
                        type="button"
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
        )}
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-nexatech-border">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-xl font-bold text-nexatech-text-primary">
                  Detail Pesanan &amp; Bukti Gudang
                </h2>
                <p className="text-xs text-nexatech-text-muted">{selectedOrder.no_pesanan}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-xl">
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm mb-4">
              <div>
                <p className="text-xs text-nexatech-text-muted">Pelanggan</p>
                <p className="font-semibold">{selectedOrder.customer?.nama_pelanggan || '-'}</p>
                <p className="text-xs text-nexatech-text-secondary">
                  Sales: {selectedOrder.sales_nama}
                </p>
              </div>
              <div>
                <p className="text-xs text-nexatech-text-muted">Status</p>
                <div className="mt-1">
                  <StatusBadge status={selectedOrder.status} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div className="border border-nexatech-border rounded p-3 bg-neutral-50">
                <p className="text-xs font-bold uppercase mb-1">Bukti Picking</p>
                {selectedOrder.pickingProof ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewProof({
                        proof: selectedOrder.pickingProof!,
                        orderNumber: selectedOrder.no_pesanan,
                      })
                    }
                    className="px-3 py-1.5 text-xs bg-neutral-900 text-white rounded"
                  >
                    Lihat Foto Picking
                  </button>
                ) : (
                  <p className="text-xs text-nexatech-text-muted">Belum ada bukti foto</p>
                )}
              </div>
              <div className="border border-nexatech-border rounded p-3 bg-neutral-50">
                <p className="text-xs font-bold uppercase mb-1">Bukti Packing</p>
                {selectedOrder.packingProof ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewProof({
                        proof: selectedOrder.packingProof!,
                        orderNumber: selectedOrder.no_pesanan,
                      })
                    }
                    className="px-3 py-1.5 text-xs bg-neutral-900 text-white rounded"
                  >
                    Lihat Foto Packing
                  </button>
                ) : (
                  <p className="text-xs text-nexatech-text-muted">Belum ada bukti foto</p>
                )}
              </div>
            </div>

            <div className="table-container border border-nexatech-border rounded mb-4">
              <table className="table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Produk</th>
                    <th>Qty</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="font-mono text-xs">{item.product?.sku || '-'}</td>
                      <td>{item.product?.nama_produk || '-'}</td>
                      <td>{item.qty}</td>
                      <td className="font-semibold">
                        Rp {Number(item.subtotal || 0).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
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

