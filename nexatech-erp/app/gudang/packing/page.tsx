'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import StatusBadge from '@/components/StatusBadge';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface PackingItem {
  id: number;
  product_id: number;
  qty: number;
  harga_satuan: number;
  subtotal: number;
  product: {
    id: number;
    sku: string;
    nama_produk: string;
    kategori: string;
    stok: number;
    lokasi_rak: string;
  } | null;
}

interface PackingOrder {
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
    alamat: string;
  } | null;
  items: PackingItem[];
}

export default function PackingPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<PackingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('Antrean');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<PackingOrder | null>(null);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      router.push('/');
      return;
    }

    const parsedUser = JSON.parse(userData);
    if (parsedUser.role !== 'gudang') {
      router.push('/');
      return;
    }

    setUser(parsedUser);
  }, [router]);

  const fetchOrders = async (status: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/gudang/packing?status=${encodeURIComponent(status)}`);
      const result = await response.json();
      if (result.success) {
        setOrders(result.orders || []);
      }
    } catch (error) {
      console.error('Error fetching packing orders:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchOrders(filterStatus);
    }
  }, [user, filterStatus]);

  const handleAction = async (orderId: number, action: 'start' | 'complete' | 'ship') => {
    if (!user) return;
    setProcessingId(orderId);
    setFeedback(null);

    try {
      const response = await fetch('/api/gudang/process-packing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, userId: user.id, action }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Status pesanan diperbarui' });
        setSelectedOrder(null);
        fetchOrders(filterStatus);
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal memperbarui status pesanan' });
      }
    } catch (error) {
      console.error('Error updating packing order:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setProcessingId(null);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const menuItems = [
    { label: 'Dashboard', path: '/gudang/dashboard' },
    { label: 'Antrean Packing', path: '/gudang/packing' },
    { label: 'Verifikasi Barang Masuk', path: '/gudang/barang-masuk' },
    { label: 'Data Stok & Lokasi Rak', path: '/gudang/stok' },
    { label: 'Penyesuaian Stok', path: '/gudang/penyesuaian' },
  ];

  const filteredOrders = orders.filter((order) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const matchOrder = order.no_pesanan.toLowerCase().includes(q);
    const matchCustomer = order.customer?.nama_pelanggan?.toLowerCase().includes(q);
    const matchProduct = order.items.some((i) =>
      i.product?.nama_produk?.toLowerCase().includes(q) || i.product?.sku?.toLowerCase().includes(q)
    );
    return matchOrder || matchCustomer || matchProduct;
  });

  const countMenunggu = orders.filter((o) => o.status === 'Menunggu Gudang').length;
  const countDiproses = orders.filter((o) => o.status === 'Diproses Gudang').length;
  const countSiap = orders.filter((o) => o.status === 'Siap Dikirim').length;

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Antrean Packing
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Daftar pesanan penjualan dari Sales yang perlu disiapkan dan dikemas
            </p>
          </div>
          <button
            onClick={() => fetchOrders(filterStatus)}
            className="btn-secondary"
          >
            Refresh Data
          </button>
        </div>

        {feedback && (
          <div
            className={`mb-6 p-4 rounded-md border text-sm flex items-center justify-between ${
              feedback.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="ml-4 font-bold">
              ×
            </button>
          </div>
        )}

        {/* Filter & Search */}
        <div className="card mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'Antrean', label: `Antrean Aktif (${filterStatus === 'Antrean' ? orders.length : countMenunggu + countDiproses})` },
                { key: 'Menunggu Gudang', label: 'Menunggu Gudang' },
                { key: 'Diproses Gudang', label: 'Diproses Gudang' },
                { key: 'Siap Dikirim', label: `Siap Dikirim${filterStatus === 'Semua' ? ` (${countSiap})` : ''}` },
                { key: 'Selesai', label: 'Selesai' },
                { key: 'Semua', label: 'Semua' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setFilterStatus(tab.key)}
                  className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors border ${
                    filterStatus === tab.key
                      ? 'bg-nexatech-button-primary text-white border-nexatech-button-primary'
                      : 'bg-white text-nexatech-text-secondary border-nexatech-border hover:bg-gray-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Cari no. pesanan, pelanggan, produk..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field w-72 text-sm"
            />
          </div>
        </div>

        {/* Orders Table */}
        <div className="card">
          {loading ? (
            <p className="text-nexatech-text-muted text-center py-12">Memuat antrean packing...</p>
          ) : filteredOrders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-12">
              Tidak ada pesanan pada filter ini
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. Pesanan</th>
                    <th>Tanggal</th>
                    <th>Pelanggan</th>
                    <th>Item & Lokasi Rak</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-semibold text-nexatech-text-primary whitespace-nowrap">
                        {order.no_pesanan}
                        <p className="text-xs font-normal text-nexatech-text-muted">
                          Sales: {order.sales_nama}
                        </p>
                      </td>
                      <td className="whitespace-nowrap text-xs">
                        {new Date(order.tanggal).toLocaleDateString('id-ID')}
                      </td>
                      <td>
                        <p className="font-medium text-nexatech-text-primary">
                          {order.customer?.nama_pelanggan || '-'}
                        </p>
                        <p className="text-xs text-nexatech-text-muted">
                          {order.customer?.telepon || '-'}
                        </p>
                      </td>
                      <td>
                        <ul className="space-y-1">
                          {order.items.map((item) => (
                            <li key={item.id} className="text-xs">
                              <span className="font-medium text-nexatech-text-primary">
                                {item.qty}x {item.product?.nama_produk || '-'}
                              </span>{' '}
                              <span className="font-mono text-nexatech-text-muted">
                                [{item.product?.lokasi_rak || '-'}]
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-2">
                          {order.status === 'Menunggu Gudang' && (
                            <button
                              disabled={processingId === order.id}
                              onClick={() => handleAction(order.id, 'start')}
                              className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50 font-medium"
                            >
                              Mulai Packing
                            </button>
                          )}
                          {(order.status === 'Menunggu Gudang' || order.status === 'Diproses Gudang') && (
                            <button
                              disabled={processingId === order.id}
                              onClick={() => handleAction(order.id, 'complete')}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                            >
                              {processingId === order.id ? 'Memproses...' : 'Selesai Packing'}
                            </button>
                          )}
                          {order.status === 'Siap Dikirim' && (
                            <button
                              disabled={processingId === order.id}
                              onClick={() => handleAction(order.id, 'ship')}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                            >
                              Tandai Terkirim (Selesai)
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                          >
                            Detail
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Order Detail Modal */}
        {selectedOrder && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto border border-nexatech-border">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-nexatech-text-primary">
                    Detail Packing Pesanan
                  </h2>
                  <p className="text-sm text-nexatech-text-muted">{selectedOrder.no_pesanan}</p>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
                >
                  ×
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div>
                  <p className="text-nexatech-text-muted">Pelanggan</p>
                  <p className="font-semibold">{selectedOrder.customer?.nama_pelanggan || '-'}</p>
                  <p className="text-xs text-nexatech-text-secondary">
                    {selectedOrder.customer?.telepon || '-'}
                  </p>
                  <p className="text-xs text-nexatech-text-secondary mt-1">
                    {selectedOrder.customer?.alamat || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-nexatech-text-muted">Status & Tanggal</p>
                  <div className="mt-1">
                    <StatusBadge status={selectedOrder.status} />
                  </div>
                  <p className="text-xs text-nexatech-text-secondary mt-2">
                    Tanggal Order: {new Date(selectedOrder.tanggal).toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-nexatech-text-secondary">
                    Sales: {selectedOrder.sales_nama}
                  </p>
                </div>
              </div>

              <div className="table-container mb-6 border border-nexatech-border rounded">
                <table className="table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Produk</th>
                      <th>Lokasi Rak</th>
                      <th>Qty Order</th>
                      <th>Stok Gudang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.map((item) => (
                      <tr key={item.id}>
                        <td className="font-mono text-xs">{item.product?.sku || '-'}</td>
                        <td className="font-medium">{item.product?.nama_produk || '-'}</td>
                        <td className="font-mono font-semibold">{item.product?.lokasi_rak || '-'}</td>
                        <td className="font-semibold">{item.qty} unit</td>
                        <td>{item.product?.stok ?? 0} unit</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="btn-secondary"
                >
                  Tutup
                </button>
                {(selectedOrder.status === 'Menunggu Gudang' ||
                  selectedOrder.status === 'Diproses Gudang') && (
                  <button
                    disabled={processingId === selectedOrder.id}
                    onClick={() => handleAction(selectedOrder.id, 'complete')}
                    className="btn-primary"
                  >
                    {processingId === selectedOrder.id
                      ? 'Memproses...'
                      : 'Selesai Packing & Update Stok'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
