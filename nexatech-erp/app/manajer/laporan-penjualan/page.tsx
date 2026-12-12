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
} from 'recharts';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface SalesOrderDetail {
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
  items: {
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
    } | null;
  }[];
}

interface TopProduct {
  product_id: number;
  sku: string;
  nama_produk: string;
  kategori: string;
  total_qty: number;
  total_pendapatan: number;
}

interface MonthlyChartPoint {
  bulan: string;
  totalPenjualan: number;
  jumlahOrder: number;
}

interface CustomerOption {
  id: number;
  nama_pelanggan: string;
}

interface ProductOption {
  id: number;
  sku: string;
  nama_produk: string;
  harga: number;
}

export default function LaporanPenjualanPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Report data
  const [summary, setSummary] = useState({
    penjualanHariIni: 0,
    penjualanMingguIni: 0,
    penjualanBulanIni: 0,
    totalPendapatan: 0,
    totalTransaksi: 0,
    totalTransaksiAktif: 0,
  });
  const [monthlyChart, setMonthlyChart] = useState<MonthlyChartPoint[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [orders, setOrders] = useState<SalesOrderDetail[]>([]);

  // Detail & Adjustment modals
  const [selectedOrder, setSelectedOrder] = useState<SalesOrderDetail | null>(null);
  const [adjustingOrder, setAdjustingOrder] = useState<SalesOrderDetail | null>(null);
  const [adjTotalHarga, setAdjTotalHarga] = useState('');
  const [adjStatus, setAdjStatus] = useState('');

  // Manual entry modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [manualCustomerId, setManualCustomerId] = useState('');
  const [manualProductId, setManualProductId] = useState('');
  const [manualQty, setManualQty] = useState('1');
  const [manualPrice, setManualPrice] = useState('0');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [manualStatus, setManualStatus] = useState('Selesai');
  const [submitting, setSubmitting] = useState(false);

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

  const fetchReport = async (sDate = startDate, eDate = endDate, status = filterStatus) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (sDate) params.set('startDate', sDate);
      if (eDate) params.set('endDate', eDate);
      if (status) params.set('status', status);

      const response = await fetch(`/api/manajer/laporan-penjualan?${params.toString()}`);
      const data = await response.json();
      if (data.success) {
        setSummary(data.summary);
        setMonthlyChart(data.monthlyChart || []);
        setTopProducts(data.topProducts || []);
        setOrders(data.orders || []);
      }
    } catch (error) {
      console.error('Error fetching sales report:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDropdownOptions = async () => {
    try {
      const [custRes, prodRes] = await Promise.all([
        fetch('/api/sales/customers'),
        fetch('/api/products'),
      ]);
      const custData = await custRes.json();
      const prodData = await prodRes.json();
      setCustomers(custData.customers || []);
      setProducts(prodData.products || []);
    } catch (error) {
      console.error('Error fetching options:', error);
    }
  };

  useEffect(() => {
    if (user) {
      fetchReport('', '', '');
      fetchDropdownOptions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const openAdjustOrder = (order: SalesOrderDetail) => {
    setAdjustingOrder(order);
    setAdjTotalHarga(String(order.total_harga));
    setAdjStatus(order.status);
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingOrder) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await fetch('/api/manajer/laporan-penjualan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'adjust_order',
          order_id: adjustingOrder.id,
          total_harga: Number(adjTotalHarga),
          status: adjStatus,
        }),
      });
      const result = await response.json();
      if (response.ok) {
        setAdjustingOrder(null);
        setFeedback({ type: 'success', message: result.message || 'Penyesuaian berhasil disimpan' });
        fetchReport();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal menyimpan penyesuaian' });
      }
    } catch (error) {
      console.error('Error saving adjustment:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
    }
  };

  const openManualModal = () => {
    setManualCustomerId(customers[0] ? String(customers[0].id) : '');
    const firstProd = products[0];
    setManualProductId(firstProd ? String(firstProd.id) : '');
    setManualQty('1');
    setManualPrice(firstProd ? String(firstProd.harga) : '0');
    setManualDate(new Date().toISOString().split('T')[0]);
    setManualStatus('Selesai');
    setShowManualModal(true);
  };

  const handleSaveManualEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const qtyNum = Number(manualQty);
      const priceNum = Number(manualPrice);
      const response = await fetch('/api/manajer/laporan-penjualan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'manual_entry',
          customer_id: Number(manualCustomerId),
          product_id: Number(manualProductId),
          qty: qtyNum,
          harga_satuan: priceNum,
          total_harga: qtyNum * priceNum,
          tanggal: manualDate,
          status: manualStatus,
          user_id: user.id,
        }),
      });
      const result = await response.json();
      if (response.ok) {
        setShowManualModal(false);
        setFeedback({ type: 'success', message: result.message || 'Catatan penjualan berhasil disimpan' });
        fetchReport();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal menyimpan catatan penjualan' });
      }
    } catch (error) {
      console.error('Error creating manual entry:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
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
    { label: 'Dashboard', path: '/manajer/dashboard' },
    { label: 'Verifikasi & Pembayaran', path: '/manajer/verifikasi' },
    { label: 'Laporan Penjualan', path: '/manajer/laporan-penjualan' },
    { label: 'Laporan Stok & Gudang', path: '/manajer/laporan-stok' },
    { label: 'Rekap Bulanan', path: '/manajer/rekap-bulanan' },
  ];

  const fmt = (n: number) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Laporan Penjualan
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Rekap transaksi penjualan real-time dari modul Sales dan penyesuaian laporan
            </p>
          </div>
          <button onClick={openManualModal} className="btn-primary">
            + Catat Penyesuaian Penjualan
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

        {/* Filter Periode & Status */}
        <div className="card mb-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-nexatech-text-secondary mb-1.5">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-nexatech-text-secondary mb-1.5">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-nexatech-text-secondary mb-1.5">
                Status Pesanan
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="input-field bg-white text-sm"
              >
                <option value="">Semua Status</option>
                <option value="Menunggu Gudang">Menunggu Gudang</option>
                <option value="Diproses Gudang">Diproses Gudang</option>
                <option value="Siap Dikirim">Siap Dikirim</option>
                <option value="Selesai">Selesai</option>
                <option value="Dibatalkan">Dibatalkan</option>
              </select>
            </div>
            <div className="flex gap-2 md:col-span-2">
              <button
                onClick={() => fetchReport(startDate, endDate, filterStatus)}
                className="btn-primary flex-1 text-sm"
              >
                Terapkan Filter
              </button>
              <button
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setFilterStatus('');
                  fetchReport('', '', '');
                }}
                className="btn-secondary text-sm"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Penjualan Hari Ini</p>
            <p className="text-2xl font-bold text-nexatech-text-primary">
              {fmt(summary.penjualanHariIni)}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Penjualan 7 Hari Terakhir</p>
            <p className="text-2xl font-bold text-nexatech-text-primary">
              {fmt(summary.penjualanMingguIni)}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Pendapatan (Filter)</p>
            <p className="text-2xl font-bold text-nexatech-text-primary">
              {fmt(summary.totalPendapatan)}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Jumlah Transaksi</p>
            <p className="text-2xl font-bold text-nexatech-text-primary">
              {summary.totalTransaksi}
            </p>
            <p className="text-xs text-nexatech-text-muted mt-1">
              {summary.totalTransaksiAktif} transaksi aktif
            </p>
          </div>
        </div>

        {/* Chart & Top Products */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="card lg:col-span-2">
            <h2 className="text-xl font-semibold text-nexatech-text-primary mb-4">
              Grafik Penjualan 6 Bulan Terakhir
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="bulan" tick={{ fontSize: 12, fill: '#4B5563' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#4B5563' }}
                    tickFormatter={(v) => `Rp ${(Number(v) / 1000000).toFixed(0)}jt`}
                  />
                  <Tooltip formatter={(val: number) => fmt(val)} />
                  <Bar dataKey="totalPenjualan" name="Total Penjualan" fill="#111827" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card">
            <h2 className="text-xl font-semibold text-nexatech-text-primary mb-4">
              Produk Terlaris
            </h2>
            {topProducts.length === 0 ? (
              <p className="text-nexatech-text-muted text-sm text-center py-12">
                Belum ada data penjualan produk
              </p>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {topProducts.map((tp, idx) => (
                  <div
                    key={tp.product_id}
                    className="flex items-center justify-between border-b border-nexatech-border pb-2.5 last:border-b-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-nexatech-text-primary">
                        {idx + 1}. {tp.nama_produk}
                      </p>
                      <p className="text-xs text-nexatech-text-muted font-mono">
                        {tp.sku} · {tp.total_qty} unit terjual
                      </p>
                    </div>
                    <p className="text-xs font-bold text-nexatech-text-primary whitespace-nowrap ml-2">
                      {fmt(tp.total_pendapatan)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Detailed Sales Transactions Table */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-nexatech-text-primary">
              Detail Transaksi Penjualan
            </h2>
            <span className="text-xs text-nexatech-text-muted">
              Menampilkan {orders.length} transaksi
            </span>
          </div>

          {loading ? (
            <p className="text-nexatech-text-muted text-center py-12">Memuat data transaksi...</p>
          ) : orders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-12">
              Tidak ada transaksi penjualan pada periode ini
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. Pesanan</th>
                    <th>Tanggal</th>
                    <th>Pelanggan</th>
                    <th>Sales</th>
                    <th>Item</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-semibold text-nexatech-text-primary whitespace-nowrap">
                        {order.no_pesanan}
                      </td>
                      <td className="text-xs whitespace-nowrap">
                        {new Date(order.tanggal).toLocaleDateString('id-ID')}
                      </td>
                      <td>
                        <p className="font-medium">{order.customer?.nama_pelanggan || '-'}</p>
                        <p className="text-xs text-nexatech-text-muted">
                          {order.customer?.telepon || '-'}
                        </p>
                      </td>
                      <td className="text-xs">{order.sales_nama}</td>
                      <td className="text-xs">{order.items.length} produk</td>
                      <td className="font-semibold whitespace-nowrap">{fmt(order.total_harga)}</td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="text-xs px-2.5 py-1 border border-nexatech-border rounded hover:bg-gray-50"
                          >
                            Detail
                          </button>
                          <button
                            onClick={() => openAdjustOrder(order)}
                            className="text-xs px-2.5 py-1 bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                          >
                            Sesuaikan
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
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-xl w-full mx-4 border border-nexatech-border max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-xl font-bold">Detail Transaksi Penjualan</h3>
                <p className="text-sm text-nexatech-text-muted">{selectedOrder.no_pesanan}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-xl">
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm mb-4">
              <div>
                <p className="text-nexatech-text-muted">Pelanggan</p>
                <p className="font-semibold">{selectedOrder.customer?.nama_pelanggan || '-'}</p>
                <p className="text-xs text-nexatech-text-secondary">
                  {selectedOrder.customer?.telepon || '-'}
                </p>
              </div>
              <div>
                <p className="text-nexatech-text-muted">Tanggal & Status</p>
                <p className="text-xs mb-1">
                  {new Date(selectedOrder.tanggal).toLocaleString('id-ID')}
                </p>
                <StatusBadge status={selectedOrder.status} />
              </div>
            </div>

            <div className="table-container border border-nexatech-border rounded mb-4">
              <table className="table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Qty</th>
                    <th>Harga</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.product?.nama_produk || '-'}</td>
                      <td>{item.qty}</td>
                      <td>{fmt(item.harga_satuan)}</td>
                      <td className="font-semibold">{fmt(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center font-bold text-base mb-4">
              <span>Total Transaksi</span>
              <span>{fmt(selectedOrder.total_harga)}</span>
            </div>

            <button onClick={() => setSelectedOrder(null)} className="btn-secondary w-full">
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Adjust Order Modal */}
      {adjustingOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 border border-nexatech-border">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-xl font-bold">Penyesuaian Transaksi</h3>
                <p className="text-sm text-nexatech-text-muted">{adjustingOrder.no_pesanan}</p>
              </div>
              <button onClick={() => setAdjustingOrder(null)} className="text-xl">
                ×
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Total Harga (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={adjTotalHarga}
                  onChange={(e) => setAdjTotalHarga(e.target.value)}
                  className="input-field text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Status Pesanan</label>
                <select
                  value={adjStatus}
                  onChange={(e) => setAdjStatus(e.target.value)}
                  className="input-field bg-white text-sm"
                >
                  <option value="Menunggu Gudang">Menunggu Gudang</option>
                  <option value="Diproses Gudang">Diproses Gudang</option>
                  <option value="Siap Dikirim">Siap Dikirim</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Dibatalkan">Dibatalkan</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustingOrder(null)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="btn-primary flex-1">
                  {submitting ? 'Menyimpan...' : 'Simpan Penyesuaian'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Sales Entry Modal */}
      {showManualModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 border border-nexatech-border">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-xl font-bold">Catat Penyesuaian Penjualan</h3>
                <p className="text-xs text-nexatech-text-muted">
                  Tambahkan catatan transaksi penjualan baru langsung ke database
                </p>
              </div>
              <button onClick={() => setShowManualModal(false)} className="text-xl">
                ×
              </button>
            </div>

            <form onSubmit={handleSaveManualEntry} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Pelanggan</label>
                <select
                  value={manualCustomerId}
                  onChange={(e) => setManualCustomerId(e.target.value)}
                  className="input-field bg-white text-sm"
                  required
                >
                  <option value="">-- Pilih Pelanggan --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama_pelanggan}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Produk</label>
                <select
                  value={manualProductId}
                  onChange={(e) => {
                    setManualProductId(e.target.value);
                    const p = products.find((x) => x.id === Number(e.target.value));
                    if (p) setManualPrice(String(p.harga));
                  }}
                  className="input-field bg-white text-sm"
                  required
                >
                  <option value="">-- Pilih Produk --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} - {p.nama_produk}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Qty</label>
                  <input
                    type="number"
                    min={1}
                    value={manualQty}
                    onChange={(e) => setManualQty(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Harga Satuan (Rp)</label>
                  <input
                    type="number"
                    min={1}
                    value={manualPrice}
                    onChange={(e) => setManualPrice(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Status</label>
                  <select
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value)}
                    className="input-field bg-white text-sm"
                  >
                    <option value="Selesai">Selesai</option>
                    <option value="Siap Dikirim">Siap Dikirim</option>
                    <option value="Menunggu Gudang">Menunggu Gudang</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-nexatech-secondary-bg border border-nexatech-border rounded flex justify-between text-sm">
                <span>Total Nominal:</span>
                <span className="font-bold">
                  {fmt((Number(manualQty) || 0) * (Number(manualPrice) || 0))}
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="btn-primary flex-1">
                  {submitting ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
