'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import KPICard from '@/components/KPICard';
import StatusBadge from '@/components/StatusBadge';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasAnyPermission, hasPermission } from '@/lib/permissions';

interface PackingOrder {
  id: number;
  no_pesanan: string;
  status: string;
  nama_produk: string;
  lokasi_rak: string;
  qty: number;
}

interface IncomingRestock {
  id: number;
  no_po: string;
  nama_supplier: string;
  nama_produk: string;
  qty: number;
  product_id: number;
}

interface CriticalStock {
  id: number;
  sku: string;
  nama_produk: string;
  stok: number;
  stok_minimum: number;
  kategori: string;
}

interface ProductOption {
  id: number;
  sku: string;
  nama_produk: string;
  kategori: string;
  stok: number;
  stok_minimum: number;
  lokasi_rak: string;
}

interface RestockRequestItem {
  id: number;
  product_id: number;
  qty_requested: number;
  alasan: string | null;
  status: string;
  created_at: string;
  products: {
    id: number;
    sku: string;
    nama_produk: string;
    kategori: string;
    stok: number;
    stok_minimum: number;
  } | null;
  users?: {
    id: number;
    nama: string;
  } | null;
}

interface DashboardData {
  antreanPacking: number;
  kedatanganBarang: number;
  stokKritis: number;
  totalUnitGudang: number;
  packingOrders: PackingOrder[];
  incomingRestocks: IncomingRestock[];
  criticalStocks: CriticalStock[];
  allProducts: ProductOption[];
  restockRequests: RestockRequestItem[];
}

export default function GudangDashboard() {
  const router = useRouter();
  const restockFormRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthSession();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Restock request form states
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [qtyRequested, setQtyRequested] = useState<string>('10');
  const [prioritas, setPrioritas] = useState<'Normal' | 'Tinggi' | 'Kritis'>('Normal');
  const [alasan, setAlasan] = useState<string>('');
  const [submittingRestock, setSubmittingRestock] = useState(false);

  useEffect(() => {
    if (user && hasPermission(user, 'dashboard.gudang')) {
      fetchDashboardData();
    } else if (user) {
      setLoading(false);
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/gudang/dashboard');
      const result = await response.json();
      setData(result);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleProcessPacking = async (orderId: number) => {
    setFeedback(null);
    try {
      const response = await fetch('/api/gudang/process-packing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, userId: user?.id }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Packing berhasil diproses dan stok telah diperbarui' });
        fetchDashboardData();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal memproses packing' });
      }
    } catch (error) {
      console.error('Error processing packing:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan saat memproses packing' });
    }
  };

  const handleVerifyArrival = async (restockId: number, productId: number, qty: number) => {
    setFeedback(null);
    try {
      const response = await fetch('/api/gudang/verify-arrival', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restockId, productId, qty, userId: user?.id }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Kedatangan barang berhasil diverifikasi dan stok telah ditambahkan' });
        fetchDashboardData();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal verifikasi kedatangan' });
      }
    } catch (error) {
      console.error('Error verifying arrival:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan saat verifikasi barang masuk' });
    }
  };

  const handlePrefillRestock = (product: CriticalStock) => {
    const suggestedQty = Math.max(product.stok_minimum * 2 - product.stok, 10);
    setSelectedProductId(String(product.id));
    setQtyRequested(String(suggestedQty));
    setPrioritas(product.stok === 0 ? 'Kritis' : 'Tinggi');
    setAlasan(`Stok saat ini ${product.stok} unit (minimum ${product.stok_minimum} unit)`);
    restockFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitRestockRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFeedback(null);

    if (!selectedProductId || Number(qtyRequested) <= 0) {
      setFeedback({ type: 'error', message: 'Pilih produk dan masukkan jumlah permintaan yang valid' });
      return;
    }

    setSubmittingRestock(true);
    try {
      const response = await fetch('/api/gudang/restock-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: Number(selectedProductId),
          qty_requested: Number(qtyRequested),
          prioritas,
          alasan,
          requested_by: user.id,
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Permintaan restock berhasil diajukan ke Admin' });
        setSelectedProductId('');
        setQtyRequested('10');
        setPrioritas('Normal');
        setAlasan('');
        fetchDashboardData();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal mengajukan permintaan restock' });
      }
    } catch (error) {
      console.error('Error submitting restock request:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server saat mengirim permintaan restock' });
    } finally {
      setSubmittingRestock(false);
    }
  };

  const formatRequestStatusLabel = (status: string) => {
    if (status === 'Pending') return 'Menunggu';
    if (status === 'Diproses') return 'Diproses Admin';
    if (status === 'SIAP_DITERIMA_GUDANG') return 'Siap Diterima Gudang';
    return status;
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const canRestockRequest = hasPermission(user, 'gudang.restock_request');
  const canReceiving = hasPermission(user, 'gudang.receiving');
  const canPacking = hasAnyPermission(user, ['gudang.picking', 'gudang.packing', 'gudang.upload_bukti']);

  return (
    <AppShell user={user} requiredAny={['dashboard.gudang']}>
      {loading || !data ? (
        <div className="py-12 text-center">
          <p className="text-nexatech-text-muted">Memuat...</p>
        </div>
      ) : (
        <>
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Dashboard Staf Gudang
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
            title="Antrean Perlu Packing"
            value={data.antreanPacking}
          />
          <KPICard
            title="Kedatangan Barang Restock"
            value={data.kedatanganBarang}
          />
          <KPICard
            title="Stok Terbatas / Kritis"
            value={data.stokKritis}
          />
          <KPICard
            title="Total Unit Barang di Gudang"
            value={data.totalUnitGudang.toLocaleString('id-ID')}
          />
        </div>

        {/* Form & Daftar Permintaan Pembelian / Restock Barang ke Admin */}
        {canRestockRequest && (
          <div ref={restockFormRef} className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="card lg:col-span-1">
            <h2 className="text-xl font-semibold text-nexatech-text-primary mb-2">
              Ajukan Permintaan Restock
            </h2>
            <p className="text-xs text-nexatech-text-muted mb-5">
              Kirim permintaan pembelian barang ke Admin untuk produk yang menipis.
            </p>

            <form onSubmit={handleSubmitRestockRequest} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                  Pilih Produk
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="input-field bg-white text-sm"
                  required
                >
                  <option value="">-- Pilih Produk --</option>
                  {(data.allProducts || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} - {p.nama_produk} (Stok: {p.stok})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                    Jumlah (Unit)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={qtyRequested}
                    onChange={(e) => setQtyRequested(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                    Prioritas
                  </label>
                  <select
                    value={prioritas}
                    onChange={(e) => setPrioritas(e.target.value as 'Normal' | 'Tinggi' | 'Kritis')}
                    className="input-field bg-white text-sm"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Kritis">Kritis</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                  Catatan / Alasan
                </label>
                <textarea
                  rows={3}
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  placeholder="Contoh: Stok tinggal 3 unit, permintaan pelanggan meningkat"
                  className="input-field text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submittingRestock}
                className="btn-primary w-full text-sm"
              >
                {submittingRestock ? 'Mengirim...' : 'Kirim Permintaan ke Admin'}
              </button>
            </form>
          </div>

          <div className="card lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-semibold text-nexatech-text-primary">
                  Status Permintaan Restock Saya
                </h2>
                <p className="text-xs text-nexatech-text-muted mt-1">
                  Pantau progres permintaan pengadaan dari Admin hingga barang diterima
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded bg-nexatech-secondary-bg border border-nexatech-border text-nexatech-text-secondary">
                {data.restockRequests?.length || 0} pengajuan
              </span>
            </div>

            {!data.restockRequests || data.restockRequests.length === 0 ? (
              <p className="text-nexatech-text-muted text-center py-12">
                Belum ada permintaan restock yang diajukan
              </p>
            ) : (
              <div className="table-container max-h-96 overflow-y-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Produk</th>
                      <th>Jumlah</th>
                      <th>Catatan & Prioritas</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.restockRequests.map((req) => (
                      <tr key={req.id}>
                        <td className="whitespace-nowrap text-xs">
                          {new Date(req.created_at).toLocaleDateString('id-ID')}
                        </td>
                        <td>
                          <p className="font-medium text-nexatech-text-primary">
                            {req.products?.nama_produk || '-'}
                          </p>
                          <p className="text-xs text-nexatech-text-muted font-mono">
                            {req.products?.sku || '-'} (Stok: {req.products?.stok ?? 0})
                          </p>
                        </td>
                        <td className="font-semibold whitespace-nowrap">{req.qty_requested} unit</td>
                        <td className="text-xs max-w-xs">{req.alasan || '-'}</td>
                        <td>
                          <StatusBadge status={formatRequestStatusLabel(req.status)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        )}

        {/* Tabel Antrean Picking & Packing */}
        {canPacking && (
        <div className="card mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-nexatech-text-primary">
              Antrean Picking & Packing
            </h2>
            <button
              onClick={() => router.push('/gudang/packing')}
              className="text-sm text-nexatech-text-primary hover:underline font-medium"
            >
              Lihat Semua Antrean →
            </button>
          </div>

          {data.packingOrders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Tidak ada pesanan yang perlu diproses
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. Pesanan</th>
                    <th>Nama Produk</th>
                    <th>Lokasi Rak / Bin</th>
                    <th>Qty</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.packingOrders.map((order, idx) => (
                    <tr key={`${order.id}-${idx}`}>
                      <td className="font-medium">{order.no_pesanan}</td>
                      <td>{order.nama_produk}</td>
                      <td className="font-semibold">{order.lokasi_rak}</td>
                      <td>{order.qty} unit</td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td>
                        <button
                          onClick={() => router.push('/gudang/packing')}
                          className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                        >
                          Proses &amp; Upload Bukti
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        )}

        {/* Tabel Verifikasi Kedatangan Barang */}
        {canReceiving && (
        <div className="card mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-nexatech-text-primary">
              Verifikasi Kedatangan Barang (Restock)
            </h2>
            <button
              onClick={() => router.push('/gudang/barang-masuk')}
              className="text-sm text-nexatech-text-primary hover:underline font-medium"
            >
              Lihat Halaman Barang Masuk →
            </button>
          </div>

          {data.incomingRestocks.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Tidak ada barang yang perlu diverifikasi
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
                    <th>Status Pembayaran</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.incomingRestocks.map((restock) => (
                    <tr key={restock.id}>
                      <td className="font-medium">{restock.no_po}</td>
                      <td>{restock.nama_supplier}</td>
                      <td>{restock.nama_produk}</td>
                      <td>{restock.qty} unit</td>
                      <td>
                        <StatusBadge status="Lunas" />
                      </td>
                      <td>
                        <button
                          onClick={() =>
                            handleVerifyArrival(restock.id, restock.product_id, restock.qty)
                          }
                          className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                        >
                          Verifikasi Kedatangan & Tambah Stok
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        )}

        {/* Panel Peringatan Stok Terbatas */}
        {canRestockRequest && (
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Peringatan Stok Terbatas
          </h2>

          {data.criticalStocks.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Semua produk memiliki stok yang cukup
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Kategori</th>
                    <th>Stok Saat Ini</th>
                    <th>Stok Minimum</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.criticalStocks.map((product) => (
                    <tr key={product.id}>
                      <td className="font-medium">{product.nama_produk}</td>
                      <td>{product.kategori}</td>
                      <td>{product.stok} unit</td>
                      <td>{product.stok_minimum} unit</td>
                      <td>
                        <StatusBadge status="Stok Kritis" />
                      </td>
                      <td>
                        <button
                          onClick={() => handlePrefillRestock(product)}
                          className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50 font-medium"
                        >
                          Ajukan Restock ke Admin
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        )}
        </>
      )}
    </AppShell>
  );
}
