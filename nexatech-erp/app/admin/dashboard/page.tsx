'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import KPICard from '@/components/KPICard';
import StatusBadge from '@/components/StatusBadge';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface RestockRequest {
  id: number;
  product_id: number;
  qty_requested: number;
  alasan: string | null;
  status: string;
  created_at: string;
  requested_by_nama: string;
  nama_produk: string;
  sku: string;
  kategori: string;
  stok: number;
  stok_minimum: number;
  harga_beli: number;
}

interface PurchaseOrder {
  id: number;
  no_po: string;
  qty: number;
  total_biaya: number;
  nama_supplier: string;
  nama_produk: string;
  status_pembayaran: string;
  status_pengiriman: string;
}

interface SupplierOption {
  id: number;
  nama_supplier: string;
  kategori_produk?: string;
}

interface DashboardData {
  permintaanRestock: number;
  menungguPembayaran: number;
  barangDalamPengiriman: number;
  totalProdukAktif: number;
  restockRequests: RestockRequest[];
  purchaseOrders: PurchaseOrder[];
}

export default function AdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPOModal, setShowPOModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<RestockRequest | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // PO modal states
  const [supplierId, setSupplierId] = useState('');
  const [qty, setQty] = useState('10');
  const [hargaBeli, setHargaBeli] = useState('0');
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);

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
    fetchDashboardData();
  }, [router]);

  const fetchDashboardData = async () => {
    try {
      const [dashRes, supRes] = await Promise.all([
        fetch('/api/admin/dashboard'),
        fetch('/api/admin/suppliers'),
      ]);
      const dashData = await dashRes.json();
      const supData = await supRes.json();
      setData(dashData);
      setSuppliers(supData.suppliers || []);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreatePO = (req: RestockRequest) => {
    setSelectedRequest(req);
    setQty(String(req.qty_requested || 10));
    setHargaBeli(String(req.harga_beli || 0));
    setSupplierId(suppliers[0] ? String(suppliers[0].id) : '');
    setTanggal(new Date().toISOString().split('T')[0]);
    setShowPOModal(true);
  };

  const handleSubmitPO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedRequest) return;

    const qtyNum = Number(qty);
    const unitPrice = Number(hargaBeli);
    if (!supplierId || qtyNum <= 0 || unitPrice <= 0) {
      setFeedback({ type: 'error', message: 'Lengkapi pemasok, jumlah (> 0), dan harga beli (> 0)' });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/pengadaan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: selectedRequest.product_id,
          supplier_id: Number(supplierId),
          qty: qtyNum,
          harga_beli: unitPrice,
          total_biaya: qtyNum * unitPrice,
          tanggal,
          requested_by: user.id,
          restock_request_id: selectedRequest.id,
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setShowPOModal(false);
        setFeedback({
          type: 'success',
          message: result.message || 'Purchase Order berhasil dibuat dan menunggu verifikasi Manajer',
        });
        fetchDashboardData();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal membuat Purchase Order' });
      }
    } catch (error) {
      console.error('Error creating PO:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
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
    { label: 'Dashboard', path: '/admin/dashboard' },
    { label: 'Pengadaan & Pemasok', path: '/admin/pengadaan' },
    { label: 'Data Produk (SKU)', path: '/admin/produk' },
    { label: 'Data Pemasok', path: '/admin/pemasok' },
    { label: 'Manajemen Pengguna', path: '/admin/pengguna' },
  ];

  const totalPreview = (Number(qty) || 0) * (Number(hargaBeli) || 0);

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Dashboard Admin
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Selamat datang, {user.nama}
          </p>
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

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KPICard
            title="Permintaan Restock dari Gudang"
            value={data.permintaanRestock}
          />
          <KPICard
            title="Menunggu Pembayaran Manajer"
            value={data.menungguPembayaran}
          />
          <KPICard
            title="Barang dalam Pengiriman"
            value={data.barangDalamPengiriman}
          />
          <KPICard
            title="Total Produk Aktif"
            value={data.totalProdukAktif}
          />
        </div>

        {/* Panel Permintaan Restock dari Gudang */}
        <div className="card mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-semibold text-nexatech-text-primary">
                Permintaan Restock Masuk dari Gudang
              </h2>
              <p className="text-xs text-nexatech-text-muted mt-1">
                Pengajuan pengadaan barang oleh Staf Gudang yang menunggu dibuatkan PO
              </p>
            </div>
            <button
              onClick={() => router.push('/admin/pengadaan')}
              className="text-sm text-nexatech-text-primary hover:underline font-medium"
            >
              Kelola Semua Pengadaan →
            </button>
          </div>

          {data.restockRequests.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Tidak ada permintaan restock baru dari gudang
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Kategori</th>
                    <th>Stok Saat Ini</th>
                    <th>Diminta</th>
                    <th>Catatan Gudang</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.restockRequests.map((req) => (
                    <tr key={req.id}>
                      <td>
                        <p className="font-medium text-nexatech-text-primary">{req.nama_produk}</p>
                        <p className="text-xs font-mono text-nexatech-text-muted">{req.sku}</p>
                      </td>
                      <td>{req.kategori}</td>
                      <td>
                        <span className="font-semibold">{req.stok} unit</span>
                        <span className="text-xs text-nexatech-text-muted ml-1">
                          (min: {req.stok_minimum})
                        </span>
                      </td>
                      <td className="font-semibold">{req.qty_requested} unit</td>
                      <td className="text-xs max-w-xs">{req.alasan || '-'}</td>
                      <td>
                        <button
                          onClick={() => handleOpenCreatePO(req)}
                          className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                        >
                          + Buat Purchase Order
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Tabel Monitoring Pengadaan */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Monitoring Pengadaan ke Pemasok
          </h2>

          {data.purchaseOrders.length === 0 ? (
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
                    <th>Status Manajer</th>
                    <th>Status Pengiriman</th>
                  </tr>
                </thead>
                <tbody>
                  {data.purchaseOrders.map((po) => (
                    <tr key={po.id}>
                      <td className="font-medium">{po.no_po}</td>
                      <td>{po.nama_supplier}</td>
                      <td>{po.nama_produk}</td>
                      <td>{po.qty} unit</td>
                      <td className="font-semibold">
                        Rp {po.total_biaya.toLocaleString('id-ID')}
                      </td>
                      <td>
                        <StatusBadge status={po.status_pembayaran} />
                      </td>
                      <td>
                        <StatusBadge status={po.status_pengiriman} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal Create PO */}
      {showPOModal && selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 border border-nexatech-border">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-xl font-semibold text-nexatech-text-primary">
                  Buat Purchase Order
                </h3>
                <p className="text-xs text-nexatech-text-muted">
                  Permintaan dari {selectedRequest.requested_by_nama}
                </p>
              </div>
              <button
                onClick={() => setShowPOModal(false)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            <div className="mb-4 p-3 bg-nexatech-secondary-bg border border-nexatech-border rounded text-sm">
              <p className="font-semibold">{selectedRequest.nama_produk}</p>
              <p className="text-xs text-nexatech-text-muted">
                SKU: {selectedRequest.sku} | Stok saat ini: {selectedRequest.stok} unit
              </p>
            </div>

            <form onSubmit={handleSubmitPO} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Pilih Pemasok
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="input-field bg-white text-sm"
                  required
                >
                  <option value="">-- Pilih Pemasok --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama_supplier}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Jumlah (Unit)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Tanggal PO
                  </label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Harga Beli per Unit (Rp)
                </label>
                <input
                  type="number"
                  min={1}
                  value={hargaBeli}
                  onChange={(e) => setHargaBeli(e.target.value)}
                  className="input-field text-sm"
                  required
                />
              </div>

              <div className="p-3 bg-nexatech-secondary-bg border border-nexatech-border rounded flex justify-between items-center text-sm">
                <span className="text-nexatech-text-secondary">Total Biaya PO:</span>
                <span className="font-bold text-nexatech-text-primary">
                  Rp {totalPreview.toLocaleString('id-ID')}
                </span>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPOModal(false)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1"
                >
                  {submitting ? 'Menyimpan...' : 'Buat PO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
