'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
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

interface MonthlyComparisonRow {
  monthKey: string;
  monthLabel: string;
  totalPenjualan: number;
  totalPembelian: number;
  labaKotor: number;
  jumlahPenjualan: number;
  jumlahPO: number;
}

interface SalesDetailRow {
  id: number;
  no_pesanan: string;
  tanggal: string;
  nama_pelanggan: string;
  total_harga: number;
  status: string;
}

interface PurchaseDetailRow {
  id: number;
  no_po: string;
  tanggal: string;
  nama_supplier: string;
  nama_produk: string;
  qty: number;
  total_biaya: number;
  status_pembayaran: string;
  status_pengiriman: string;
}

export default function RekapBulananPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [loading, setLoading] = useState(true);

  const [summary, setSummary] = useState({
    totalPenjualan: 0,
    totalPembelian: 0,
    labaKotor: 0,
    jumlahTransaksiPenjualan: 0,
    totalOrder: 0,
    orderSelesai: 0,
    orderDibatalkan: 0,
    tingkatKeberhasilan: 0,
    barangKeluar: 0,
    barangMasuk: 0,
    totalPO: 0,
    poDisetujui: 0,
    poTibaDiGudang: 0,
  });
  const [monthlyComparison, setMonthlyComparison] = useState<MonthlyComparisonRow[]>([]);
  const [salesDetails, setSalesDetails] = useState<SalesDetailRow[]>([]);
  const [purchaseDetails, setPurchaseDetails] = useState<PurchaseDetailRow[]>([]);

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

  const fetchRekap = async (monthStr: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/manajer/rekap-bulanan?month=${encodeURIComponent(monthStr)}`);
      const data = await response.json();
      if (data.success) {
        setSummary(data.summary);
        setMonthlyComparison(data.monthlyComparison || []);
        setSalesDetails(data.salesDetails || []);
        setPurchaseDetails(data.purchaseDetails || []);
      }
    } catch (error) {
      console.error('Error fetching monthly recap:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchRekap(selectedMonth);
    }
  }, [user, selectedMonth]);

  const fmt = (n: number) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

  const formatPeriodLabel = (monthStr: string) => {
    const [y, m] = monthStr.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });
  };

  const handleExportExcelCsv = () => {
    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows: (string | number)[][] = [
      ['LAPORAN BULANAN NEXATECH ERP'],
      ['Periode', formatPeriodLabel(selectedMonth)],
      ['Dicetak Oleh', user?.nama || 'Manajer'],
      [],
      ['RINGKASAN EKSEKUTIF'],
      ['Total Penjualan', summary.totalPenjualan],
      ['Total Pembelian (PO)', summary.totalPembelian],
      ['Selisih / Laba Kotor', summary.labaKotor],
      ['Jumlah Transaksi Penjualan Aktif', summary.jumlahTransaksiPenjualan],
      ['Total PO Pengadaan', summary.totalPO],
      [],
      ['PERBANDINGAN 6 BULAN TERAKHIR'],
      ['Bulan', 'Total Penjualan', 'Total Pembelian (PO)', 'Selisih / Laba Kotor', 'Jml Order', 'Jml PO'],
      ...monthlyComparison.map((m) => [
        m.monthLabel,
        m.totalPenjualan,
        m.totalPembelian,
        m.labaKotor,
        m.jumlahPenjualan,
        m.jumlahPO,
      ]),
      [],
      ['DETAIL PENJUALAN PERIODE INI'],
      ['No. Pesanan', 'Tanggal', 'Pelanggan', 'Total Harga', 'Status'],
      ...salesDetails.map((s) => [
        s.no_pesanan,
        new Date(s.tanggal).toLocaleDateString('id-ID'),
        s.nama_pelanggan,
        s.total_harga,
        s.status,
      ]),
      [],
      ['DETAIL PEMBELIAN / PENGADAAN (PO) PERIODE INI'],
      ['No. PO', 'Tanggal', 'Pemasok', 'Produk', 'Qty', 'Total Biaya', 'Status Pembayaran', 'Status Pengiriman'],
      ...purchaseDetails.map((p) => [
        p.no_po,
        new Date(p.tanggal).toLocaleDateString('id-ID'),
        p.nama_supplier,
        p.nama_produk,
        p.qty,
        p.total_biaya,
        p.status_pembayaran,
        p.status_pengiriman,
      ]),
    ];

    const csvContent =
      '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan-Bulanan-NEXATECH-${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    window.print();
  };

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
    <div className="flex min-h-screen bg-nexatech-secondary-bg print:bg-white">
      <div className="print:hidden">
        <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      </div>

      <div className="ml-64 print:ml-0 flex-1 p-8 print:p-4">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Laporan Bulanan (Penjualan & Pembelian)
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Periode: <span className="font-semibold">{formatPeriodLabel(selectedMonth)}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="input-field w-44 text-sm bg-white"
            />
            <button onClick={handleExportPdf} className="btn-secondary text-sm">
              Export PDF / Cetak
            </button>
            <button onClick={handleExportExcelCsv} className="btn-primary text-sm">
              Export Excel (.csv)
            </button>
          </div>
        </div>

        {/* Executive Summary */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Ringkasan Eksekutif Keuangan
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="border-l-4 border-nexatech-button-primary pl-4">
              <p className="text-sm text-nexatech-text-muted mb-1">Total Penjualan</p>
              <p className="text-2xl font-bold text-nexatech-text-primary">
                {fmt(summary.totalPenjualan)}
              </p>
            </div>
            <div className="border-l-4 border-gray-500 pl-4">
              <p className="text-sm text-nexatech-text-muted mb-1">Total Pembelian (PO)</p>
              <p className="text-2xl font-bold text-nexatech-text-primary">
                {fmt(summary.totalPembelian)}
              </p>
            </div>
            <div className="border-l-4 border-black pl-4">
              <p className="text-sm text-nexatech-text-muted mb-1">Selisih / Laba Kotor</p>
              <p
                className={`text-2xl font-bold ${
                  summary.labaKotor >= 0 ? 'text-green-700' : 'text-red-700'
                }`}
              >
                {fmt(summary.labaKotor)}
              </p>
            </div>
            <div className="border-l-4 border-gray-300 pl-4">
              <p className="text-sm text-nexatech-text-muted mb-1">Total Aktivitas</p>
              <p className="text-2xl font-bold text-nexatech-text-primary">
                {summary.jumlahTransaksiPenjualan} Sales / {summary.totalPO} PO
              </p>
            </div>
          </div>
        </div>

        {/* Monthly Comparison Chart + Table */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-4">
            Perbandingan Penjualan vs Pembelian (6 Bulan Terakhir)
          </h2>

          <div className="h-72 w-full mb-6 print:hidden">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 12, fill: '#4B5563' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#4B5563' }}
                  tickFormatter={(v) => `Rp ${(Number(v) / 1000000).toFixed(0)}jt`}
                />
                <Tooltip formatter={(val: number) => fmt(val)} />
                <Legend />
                <Bar dataKey="totalPenjualan" name="Total Penjualan" fill="#111827" radius={[4, 4, 0, 0]} />
                <Bar dataKey="totalPembelian" name="Total Pembelian (PO)" fill="#9CA3AF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Bulan</th>
                  <th>Jml Penjualan</th>
                  <th>Total Penjualan</th>
                  <th>Jml PO</th>
                  <th>Total Pembelian (PO)</th>
                  <th>Selisih / Laba Kotor</th>
                </tr>
              </thead>
              <tbody>
                {monthlyComparison.map((row) => (
                  <tr
                    key={row.monthKey}
                    className={row.monthKey === selectedMonth ? 'bg-nexatech-secondary-bg font-semibold' : ''}
                  >
                    <td>{row.monthLabel}</td>
                    <td>{row.jumlahPenjualan} transaksi</td>
                    <td>{fmt(row.totalPenjualan)}</td>
                    <td>{row.jumlahPO} PO</td>
                    <td>{fmt(row.totalPembelian)}</td>
                    <td className={row.labaKotor >= 0 ? 'text-green-700 font-semibold' : 'text-red-700 font-semibold'}>
                      {fmt(row.labaKotor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="card">
            <h3 className="text-lg font-semibold text-nexatech-text-primary mb-4">
              Performa Penjualan ({formatPeriodLabel(selectedMonth)})
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Total Order</span>
                <span className="font-semibold">{summary.totalOrder}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Order Siap Dikirim / Selesai</span>
                <span className="font-semibold">{summary.orderSelesai}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Order Dibatalkan</span>
                <span className="font-semibold">{summary.orderDibatalkan}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Tingkat Penyelesaian</span>
                <span className="font-semibold">{summary.tingkatKeberhasilan}%</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="text-lg font-semibold text-nexatech-text-primary mb-4">
              Performa Pengadaan & Gudang
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Barang Keluar (Logs)</span>
                <span className="font-semibold">{summary.barangKeluar} unit</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">Barang Masuk (Logs)</span>
                <span className="font-semibold">{summary.barangMasuk} unit</span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">PO Disetujui / Lunas</span>
                <span className="font-semibold">
                  {summary.poDisetujui} dari {summary.totalPO} PO
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-secondary">PO Tiba di Gudang</span>
                <span className="font-semibold">{summary.poTibaDiGudang} PO</span>
              </div>
            </div>
          </div>
        </div>

        {/* Rincian Penjualan & Pembelian Bulan Ini */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="card">
            <h3 className="text-lg font-semibold text-nexatech-text-primary mb-4">
              Rincian Transaksi Penjualan
            </h3>
            {loading ? (
              <p className="text-nexatech-text-muted text-sm py-6 text-center">Memuat...</p>
            ) : salesDetails.length === 0 ? (
              <p className="text-nexatech-text-muted text-sm py-6 text-center">
                Tidak ada transaksi penjualan pada bulan ini
              </p>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>No. Pesanan</th>
                      <th>Pelanggan</th>
                      <th>Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salesDetails.map((s) => (
                      <tr key={s.id}>
                        <td className="font-medium text-xs">{s.no_pesanan}</td>
                        <td className="text-xs">{s.nama_pelanggan}</td>
                        <td className="text-xs font-semibold">{fmt(s.total_harga)}</td>
                        <td>
                          <StatusBadge status={s.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="text-lg font-semibold text-nexatech-text-primary mb-4">
              Rincian Pembelian / Pengadaan (PO)
            </h3>
            {loading ? (
              <p className="text-nexatech-text-muted text-sm py-6 text-center">Memuat...</p>
            ) : purchaseDetails.length === 0 ? (
              <p className="text-nexatech-text-muted text-sm py-6 text-center">
                Tidak ada Purchase Order pada bulan ini
              </p>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>No. PO</th>
                      <th>Produk & Pemasok</th>
                      <th>Total Biaya</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchaseDetails.map((p) => (
                      <tr key={p.id}>
                        <td className="font-medium text-xs">{p.no_po}</td>
                        <td className="text-xs">
                          <p className="font-medium">{p.nama_produk} ({p.qty} unit)</p>
                          <p className="text-nexatech-text-muted">{p.nama_supplier}</p>
                        </td>
                        <td className="text-xs font-semibold">{fmt(p.total_biaya)}</td>
                        <td>
                          <StatusBadge status={p.status_pembayaran} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Export Footer */}
        <div className="card print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-nexatech-text-primary">
                Export Laporan Bulanan
              </h3>
              <p className="text-sm text-nexatech-text-muted mt-1">
                Unduh rekap perbandingan penjualan dan pembelian dalam format Excel (.csv) atau PDF siap cetak
              </p>
            </div>
            <div className="flex gap-3">
              <button onClick={handleExportPdf} className="btn-secondary">
                Export PDF
              </button>
              <button onClick={handleExportExcelCsv} className="btn-primary">
                Export Excel (.csv)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
