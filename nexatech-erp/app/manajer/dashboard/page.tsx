'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import KPICard from '@/components/KPICard';
import StatusBadge from '@/components/StatusBadge';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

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
}

interface MonthlyPoint {
  bulan: string;
  penjualan: number;
  pembelian: number;
}

interface DashboardData {
  totalPenjualanBulanIni: number;
  totalPesananSelesai: number;
  menungguVerifikasi: number;
  produkStokKritis: number;
  restockOrders: RestockOrder[];
  monthlyChart: MonthlyPoint[];
}

export default function ManajerDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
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
    fetchDashboardData();
  }, [router]);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/manajer/dashboard');
      const data = await response.json();
      setData(data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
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
        fetchDashboardData();
      }
    } catch (error) {
      console.error('Error processing verification:', error);
    }
  };

  if (loading || !user || !data) {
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
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Dashboard Manajer
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Selamat datang, {user.nama}
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KPICard
            title="Total Penjualan Bulan Ini"
            value={`Rp ${data.totalPenjualanBulanIni.toLocaleString('id-ID')}`}
          />
          <KPICard
            title="Total Pesanan Selesai"
            value={data.totalPesananSelesai}
          />
          <KPICard
            title="Menunggu Verifikasi & Pembayaran"
            value={data.menungguVerifikasi}
            subtitle="Purchase Order"
          />
          <KPICard
            title="Produk Stok Kritis"
            value={data.produkStokKritis}
            subtitle="Perlu segera direstock"
          />
        </div>

        {/* Antrean Verifikasi & Pembayaran */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Antrean Verifikasi & Pembayaran Restock
          </h2>

          {data.restockOrders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Tidak ada pengajuan restock yang menunggu verifikasi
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
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.restockOrders.map((order) => (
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
                        {order.status_pembayaran === 'Menunggu' && (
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
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Grafik Penjualan vs Pembelian Bulanan */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Rekap Penjualan & Pembelian Bulanan (6 Bulan Terakhir)
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyChart || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="bulan" tick={{ fontSize: 12, fill: '#4B5563' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#4B5563' }}
                  tickFormatter={(v) => `Rp ${(Number(v) / 1000000).toFixed(0)}jt`}
                />
                <Tooltip
                  formatter={(value: number) => `Rp ${Number(value).toLocaleString('id-ID')}`}
                />
                <Legend />
                <Bar dataKey="penjualan" name="Penjualan" fill="#111827" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pembelian" name="Pembelian (PO)" fill="#9CA3AF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
