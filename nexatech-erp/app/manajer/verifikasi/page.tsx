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

interface RestockOrder {
  id: number;
  no_po: string;
  nama_supplier: string;
  nama_produk: string;
  qty: number;
  total_biaya: number;
  status_pembayaran: string;
  status_pengiriman: string;
}

export default function VerifikasiPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<RestockOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      router.push('/');
      return;
    }

    const parsedUser = JSON.parse(userData);
    if (parsedUser.role !== 'manajer') {
      router.push('/');
      return;
    }

    setUser(parsedUser);
    fetchOrders();
  }, [router]);

  const fetchOrders = async () => {
    try {
      const response = await fetch('/api/pengadaan');
      const data = await response.json();
      setOrders(data.orders || []);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifikasi = async (orderId: number, action: 'approve' | 'reject') => {
    try {
      const response = await fetch('/api/manajer/verifikasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, action, userId: user?.id }),
      });

      if (response.ok) {
        alert(action === 'approve' ? 'PO berhasil diverifikasi dan dibayar!' : 'PO ditolak');
        fetchOrders();
      }
    } catch (error) {
      console.error('Error processing verification:', error);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const menuItems = [
    { label: 'Dashboard', path: '/manajer/dashboard' },
    { label: 'Verifikasi & Pembayaran', path: '/manajer/verifikasi' },
    { label: 'Laporan Penjualan', path: '/manajer/laporan-penjualan' },
    { label: 'Laporan Stok & Gudang', path: '/manajer/laporan-stok' },
    { label: 'Rekap Bulanan', path: '/manajer/rekap-bulanan' },
  ];

  return (
    <div className="flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Verifikasi & Pembayaran
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Kelola persetujuan dan pembayaran Purchase Order
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Menunggu Verifikasi</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {orders.filter(o => o.status_pembayaran === 'Menunggu').length}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Sudah Diverifikasi</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {orders.filter(o => o.status_pembayaran === 'Lunas').length}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Ditolak</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {orders.filter(o => o.status_pembayaran === 'Ditolak').length}
            </p>
          </div>
        </div>

        {/* All Orders Table */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Semua Purchase Order
          </h2>

          {orders.length === 0 ? (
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
                    <th>Status Pembayaran</th>
                    <th>Status Pengiriman</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-medium">{order.no_po}</td>
                      <td>{order.nama_supplier}</td>
                      <td>{order.nama_produk}</td>
                      <td>{order.qty} unit</td>
                      <td className="font-semibold">
                        Rp {order.total_biaya.toLocaleString('id-ID')}
                      </td>
                      <td>
                        <StatusBadge status={order.status_pembayaran} />
                      </td>
                      <td>
                        <StatusBadge status={order.status_pengiriman} />
                      </td>
                      <td>
                        {order.status_pembayaran === 'Menunggu' ? (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleVerifikasi(order.id, 'approve')}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                            >
                              Verifikasi & Bayar
                            </button>
                            <button
                              onClick={() => handleVerifikasi(order.id, 'reject')}
                              className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                            >
                              Tolak
                            </button>
                          </div>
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
      </div>
    </div>
  );
}
