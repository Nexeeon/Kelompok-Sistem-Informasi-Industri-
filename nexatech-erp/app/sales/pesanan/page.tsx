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

interface Order {
  id: number;
  no_pesanan: string;
  tanggal: string;
  total_harga: number;
  status: string;
  customer: { nama_pelanggan: string; telepon: string } | null;
  items: any[];
}

export default function PesananPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      router.push('/');
      return;
    }
    const parsedUser = JSON.parse(userData);
    if (parsedUser.role !== 'sales') {
      router.push('/');
      return;
    }
    setUser(parsedUser);
    fetchOrders(parsedUser.id);
  }, [router]);

  const fetchOrders = async (salesId: number) => {
    setLoading(true);
    try {
      const url = filterStatus
        ? '/api/sales/orders?sales_id=' + salesId + '&status=' + filterStatus
        : '/api/sales/orders?sales_id=' + salesId;
      const response = await fetch(url);
      const data = await response.json();
      if (data.success) setOrders(data.orders || []);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchOrders(user.id);
  }, [filterStatus, user]);

  if (!user) return <div className="min-h-screen flex items-center justify-center"><p>Memuat...</p></div>;

  const menuItems = [
    { label: 'Dashboard', path: '/sales/dashboard' },
    { label: '+ Buat Pesanan', path: '/sales/buat-pesanan' },
    { label: 'Pesanan Penjualan', path: '/sales/pesanan' },
    { label: 'Data Pelanggan', path: '/sales/pelanggan' },
    { label: 'Cek Ketersediaan Stok', path: '/sales/cek-stok' },
  ];

  const formatDate = (d: string) => new Date(d).toLocaleDateString('id-ID');
  const fmt = (a: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(a);

  return (
    <div className="flex min-h-screen bg-nexatech-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text">Pesanan Penjualan</h1>
          <p className="text-nexatech-text-muted mt-2">Kelola semua pesanan penjualan Anda</p>
        </div>

        <div className="card mb-6 flex items-end gap-4">
          <div>
            <label className="text-sm font-medium block mb-1">Filter Status</label>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="input w-64">
              <option value="">Semua Status</option>
              <option value="Menunggu Gudang">Menunggu Gudang</option>
              <option value="Diproses Gudang">Diproses Gudang</option>
              <option value="Siap Dikirim">Siap Dikirim</option>
              <option value="Selesai">Selesai</option>
              <option value="Dibatalkan">Dibatalkan</option>
            </select>
          </div>
          <button onClick={() => fetchOrders(user.id)} className="btn btn-secondary">Refresh</button>
        </div>

        {loading ? (
          <div className="card text-center py-12"><p className="text-nexatech-text-muted">Memuat data...</p></div>
        ) : orders.length === 0 ? (
          <div className="card text-center py-12">
            <p className="text-nexatech-text-muted">Belum ada pesanan</p>
            <button onClick={() => router.push('/sales/buat-pesanan')} className="btn btn-primary mt-4">Buat Pesanan</button>
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-nexatech-border">
                  <th className="text-left py-3 px-4">No. Pesanan</th>
                  <th className="text-left py-3 px-4">Tanggal</th>
                  <th className="text-left py-3 px-4">Pelanggan</th>
                  <th className="text-center py-3 px-4">Items</th>
                  <th className="text-right py-3 px-4">Total</th>
                  <th className="text-center py-3 px-4">Status</th>
                  <th className="text-center py-3 px-4">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b border-nexatech-border hover:bg-nexatech-secondary-bg">
                    <td className="py-3 px-4 font-medium">{o.no_pesanan}</td>
                    <td className="py-3 px-4 text-nexatech-text-secondary">{formatDate(o.tanggal)}</td>
                    <td className="py-3 px-4"><p className="font-medium">{o.customer?.nama_pelanggan}</p><p className="text-sm text-nexatech-text-muted">{o.customer?.telepon}</p></td>
                    <td className="text-center py-3 px-4">{o.items.length}</td>
                    <td className="text-right py-3 px-4 font-medium">{fmt(o.total_harga)}</td>
                    <td className="text-center py-3 px-4"><StatusBadge status={o.status} /></td>
                    <td className="text-center py-3 px-4"><button onClick={() => setSelectedOrder(o)} className="text-nexatech-primary hover:underline text-sm">Detail</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedOrder && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-2xl font-bold">Detail Pesanan</h2>
                  <p className="text-nexatech-text-muted">{selectedOrder.no_pesanan}</p>
                </div>
                <button onClick={() => setSelectedOrder(null)} className="text-lg">×</button>
              </div>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-nexatech-text-muted">Tanggal</label>
                    <p className="font-medium">{formatDate(selectedOrder.tanggal)}</p>
                  </div>
                  <div>
                    <label className="text-sm text-nexatech-text-muted">Status</label>
                    <div className="mt-1"><StatusBadge status={selectedOrder.status} /></div>
                  </div>
                </div>
                <div>
                  <label className="text-sm text-nexatech-text-muted">Pelanggan</label>
                  <p className="font-medium">{selectedOrder.customer?.nama_pelanggan}</p>
                  <p className="text-sm">{selectedOrder.customer?.telepon}</p>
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
                <button onClick={() => setSelectedOrder(null)} className="btn btn-secondary">Tutup</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
