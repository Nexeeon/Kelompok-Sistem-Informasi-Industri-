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
  products: { nama_produk: string };
  suppliers: { nama_supplier: string };
  qty: number;
  total_biaya: number;
  status_pembayaran: string;
  status_pengiriman: string;
}

export default function PengadaanPage() {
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
    if (parsedUser.role !== 'admin') {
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

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const menuItems = [
    { label: 'Dashboard', path: '/admin/dashboard' },
    { label: 'Pengadaan & Pemasok', path: '/admin/pengadaan' },
    { label: 'Data Produk (SKU)', path: '/admin/produk' },
    { label: 'Data Pemasok', path: '/admin/pemasok' },
    { label: 'Manajemen Pengguna', path: '/admin/pengguna' },
  ];

  return (
    <div className="flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Pengadaan & Pemasok
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Kelola purchase order dan hubungan dengan supplier
            </p>
          </div>
          <button className="btn-primary">
            + Buat PO Baru
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total PO</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{orders.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Menunggu Pembayaran</p>
            <p className="text-3xl font-bold text-yellow-600">
              {orders.filter(o => o.status_pembayaran === 'Menunggu').length}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Dalam Pengiriman</p>
            <p className="text-3xl font-bold text-blue-600">
              {orders.filter(o => o.status_pengiriman === 'Dikirim').length}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Selesai</p>
            <p className="text-3xl font-bold text-green-600">
              {orders.filter(o => o.status_pengiriman === 'Tiba di Gudang').length}
            </p>
          </div>
        </div>

        {/* All PO Table */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Daftar Purchase Order
          </h2>

          {orders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Belum ada purchase order
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. PO</th>
                    <th>Pemasok</th>
                    <th>Produk</th>
                    <th>Qty</th>
                    <th>Total Biaya</th>
                    <th>Status Pembayaran</th>
                    <th>Status Pengiriman</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-medium">{order.no_po}</td>
                      <td>{order.suppliers?.nama_supplier || '-'}</td>
                      <td>{order.products?.nama_produk || '-'}</td>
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
                        <button className="text-sm text-nexatech-text-secondary hover:text-nexatech-text-primary">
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
      </div>
    </div>
  );
}
