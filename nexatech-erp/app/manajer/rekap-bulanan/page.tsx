'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface User {
  id: number;
  nama: string;
  role: string;
}

export default function RekapBulananPage() {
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

  const currentMonth = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  return (
    <div className="flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Rekap Bulanan
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Periode: {currentMonth}
          </p>
        </div>

        {/* Executive Summary */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Ringkasan Eksekutif
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border-l-4 border-nexatech-button-primary pl-4">
              <p className="text-sm text-nexatech-text-muted mb-1">Total Pendapatan</p>
              <p className="text-2xl font-bold">Rp 0</p>
            </div>
            <div className="border-l-4 border-gray-400 pl-4">
              <p className="text-sm text-nexatech-text-muted mb-1">Total Pengeluaran (Pengadaan)</p>
              <p className="text-2xl font-bold">Rp 0</p>
            </div>
            <div className="border-l-4 border-green-500 pl-4">
              <p className="text-sm text-nexatech-text-muted mb-1">Laba Kotor</p>
              <p className="text-2xl font-bold">Rp 0</p>
            </div>
            <div className="border-l-4 border-blue-500 pl-4">
              <p className="text-sm text-nexatech-text-muted mb-1">Jumlah Transaksi</p>
              <p className="text-2xl font-bold">0</p>
            </div>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="card">
            <h3 className="text-lg font-semibold text-nexatech-text-primary mb-4">
              Performa Penjualan
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Total Order</span>
                <span className="font-semibold">0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Order Selesai</span>
                <span className="font-semibold">0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Order Dibatalkan</span>
                <span className="font-semibold">0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Tingkat Keberhasilan</span>
                <span className="font-semibold">0%</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="text-lg font-semibold text-nexatech-text-primary mb-4">
              Performa Gudang
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Barang Keluar</span>
                <span className="font-semibold">0 unit</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Barang Masuk</span>
                <span className="font-semibold">0 unit</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">PO Disetujui</span>
                <span className="font-semibold">0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Waktu Proses Rata-rata</span>
                <span className="font-semibold">-</span>
              </div>
            </div>
          </div>
        </div>

        {/* Export Button */}
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-nexatech-text-primary">
                Export Laporan
              </h3>
              <p className="text-sm text-nexatech-text-muted mt-1">
                Download laporan dalam format PDF atau Excel
              </p>
            </div>
            <div className="flex gap-3">
              <button className="btn-secondary">
                📄 Export PDF
              </button>
              <button className="btn-primary">
                📊 Export Excel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
