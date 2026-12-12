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

export default function LaporanPenjualanPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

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
  }, [router]);

  if (!user) {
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
            Laporan Penjualan
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Analisis dan rekap penjualan perusahaan
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Penjualan Hari Ini</p>
            <p className="text-2xl font-bold text-nexatech-text-primary">Rp 0</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Penjualan Minggu Ini</p>
            <p className="text-2xl font-bold text-nexatech-text-primary">Rp 0</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Penjualan Bulan Ini</p>
            <p className="text-2xl font-bold text-nexatech-text-primary">Rp 0</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Transaksi</p>
            <p className="text-2xl font-bold text-nexatech-text-primary">0</p>
          </div>
        </div>

        {/* Chart Placeholder */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-4">
            Grafik Penjualan Bulanan
          </h2>
          <div className="h-80 bg-nexatech-secondary-bg rounded-lg flex items-center justify-center">
            <div className="text-center">
              <p className="text-nexatech-text-muted mb-2">📊 Grafik Visualisasi</p>
              <p className="text-sm text-nexatech-text-muted">
                (Akan diimplementasikan dengan Recharts)
              </p>
            </div>
          </div>
        </div>

        {/* Top Products */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Produk Terlaris
          </h2>
          <div className="text-center py-8 text-nexatech-text-muted">
            Data produk terlaris akan ditampilkan di sini
          </div>
        </div>
      </div>
    </div>
  );
}
