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

interface PurchaseOrder {
  id: number;
  no_po: string;
  product_id: number;
  supplier_id: number;
  qty: number;
  total_biaya: number;
  status_pembayaran: string;
  status_pengiriman: string;
  created_at: string;
  products: {
    id: number;
    sku: string;
    nama_produk: string;
    kategori: string;
  } | null;
  suppliers: {
    id: number;
    nama_supplier: string;
    kontak: string;
  } | null;
}

interface ReturnRecord {
  id: number;
  no_po: string;
  nama_supplier: string;
  product_id: number;
  sku: string;
  nama_produk: string;
  qty_returned: number;
  alasan: string;
  status: string;
  petugas: string;
  created_at: string;
}

export default function BarangMasukPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ready' | 'pending_payment' | 'received' | 'all' | 'returns'>('ready');
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [receivedQty, setReceivedQty] = useState<string>('');
  const [catatan, setCatatan] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Return modal states
  const [returnPO, setReturnPO] = useState<PurchaseOrder | null>(null);
  const [returnQty, setReturnQty] = useState<string>('1');
  const [returnReason, setReturnReason] = useState<string>('');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      router.push('/');
      return;
    }

    const parsedUser = JSON.parse(userData);
    if (parsedUser.role !== 'gudang') {
      router.push('/');
      return;
    }

    setUser(parsedUser);
    fetchPurchaseOrders();
  }, [router]);

  const fetchPurchaseOrders = async () => {
    setLoading(true);
    try {
      const [poRes, retRes] = await Promise.all([
        fetch('/api/pengadaan'),
        fetch('/api/gudang/returns'),
      ]);
      const poResult = await poRes.json();
      const retResult = await retRes.json();
      setOrders(poResult.orders || []);
      setReturns(retResult.returns || []);
    } catch (error) {
      console.error('Error fetching purchase orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const openVerifyModal = (po: PurchaseOrder) => {
    setSelectedPO(po);
    setReceivedQty(String(po.qty));
    setCatatan('');
    setFeedback(null);
  };

  const handleConfirmArrival = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPO || !user) return;

    const qtyNum = Number(receivedQty);
    if (!qtyNum || qtyNum <= 0) {
      setFeedback({ type: 'error', message: 'Jumlah barang diterima harus lebih dari 0' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await fetch('/api/gudang/verify-arrival', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restockId: selectedPO.id,
          productId: selectedPO.product_id,
          qty: selectedPO.qty,
          receivedQty: qtyNum,
          catatan,
          userId: user.id,
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Barang masuk berhasil diverifikasi' });
        setSelectedPO(null);
        fetchPurchaseOrders();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal verifikasi barang masuk' });
      }
    } catch (error) {
      console.error('Error verifying arrival:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
    }
  };

  const openReturnModal = (po: PurchaseOrder) => {
    setReturnPO(po);
    setReturnQty('1');
    setReturnReason('');
    setFeedback(null);
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnPO || !user) return;

    const qtyNum = Number(returnQty);
    if (!qtyNum || qtyNum <= 0 || qtyNum > returnPO.qty) {
      setFeedback({
        type: 'error',
        message: `Jumlah unit diretur harus antara 1 dan ${returnPO.qty}`,
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/gudang/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_po: returnPO.no_po,
          product_id: returnPO.product_id,
          qty_returned: qtyNum,
          alasan: returnReason,
          user_id: user.id,
        }),
      });
      const result = await response.json();
      if (response.ok) {
        setReturnPO(null);
        setFeedback({ type: 'success', message: result.message || 'Pengembalian barang dicatat' });
        setActiveTab('returns');
        fetchPurchaseOrders();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal mencatat pengembalian barang' });
      }
    } catch (error) {
      console.error('Error submitting return:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteReturn = async (returnId: number) => {
    try {
      const response = await fetch('/api/gudang/returns', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: returnId, status: 'Selesai Diretur' }),
      });
      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message });
        fetchPurchaseOrders();
      }
    } catch (error) {
      console.error('Error completing return:', error);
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
    { label: 'Dashboard', path: '/gudang/dashboard' },
    { label: 'Antrean Packing', path: '/gudang/packing' },
    { label: 'Verifikasi Barang Masuk', path: '/gudang/barang-masuk' },
    { label: 'Data Stok & Lokasi Rak', path: '/gudang/stok' },
    { label: 'Penyesuaian Stok', path: '/gudang/penyesuaian' },
  ];

  const readyOrders = orders.filter(
    (o) => o.status_pembayaran === 'Lunas' && o.status_pengiriman === 'Dikirim'
  );
  const pendingPaymentOrders = orders.filter((o) => o.status_pembayaran === 'Menunggu');
  const receivedOrders = orders.filter((o) => o.status_pengiriman === 'Tiba di Gudang');

  const displayedOrders =
    activeTab === 'ready'
      ? readyOrders
      : activeTab === 'pending_payment'
      ? pendingPaymentOrders
      : activeTab === 'received'
      ? receivedOrders
      : orders;

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Verifikasi Barang Masuk
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Konfirmasi penerimaan barang dari Purchase Order (PO) Admin untuk menambah stok gudang
            </p>
          </div>
          <button onClick={fetchPurchaseOrders} className="btn-secondary">
            Refresh Data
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

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Siap Diverifikasi (Dalam Pengiriman)</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{readyOrders.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Menunggu Pembayaran Manajer</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{pendingPaymentOrders.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Sudah Diterima di Gudang</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{receivedOrders.length}</p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="card mb-6">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'ready', label: `Siap Verifikasi (${readyOrders.length})` },
              { key: 'pending_payment', label: `Menunggu Pembayaran (${pendingPaymentOrders.length})` },
              { key: 'received', label: `Tiba di Gudang (${receivedOrders.length})` },
              { key: 'all', label: `Semua PO (${orders.length})` },
              { key: 'returns', label: `Pengembalian Barang (${returns.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as typeof activeTab)}
                className={`px-4 py-2 rounded-md text-xs font-medium border transition-colors ${
                  activeTab === tab.key
                    ? 'bg-nexatech-button-primary text-white border-nexatech-button-primary'
                    : 'bg-white text-nexatech-text-secondary border-nexatech-border hover:bg-gray-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* PO Table or Returns Table */}
        <div className="card">
          {loading ? (
            <p className="text-nexatech-text-muted text-center py-12">Memuat data pengadaan...</p>
          ) : activeTab === 'returns' ? (
            returns.length === 0 ? (
              <p className="text-nexatech-text-muted text-center py-12">
                Belum ada data pengembalian barang rusak
              </p>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>No. PO</th>
                      <th>Pemasok</th>
                      <th>Barang Elektronik</th>
                      <th>Jumlah Diretur</th>
                      <th>Alasan Kerusakan</th>
                      <th>Tanggal Pengajuan</th>
                      <th>Status Pengembalian</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {returns.map((ret) => (
                      <tr key={ret.id}>
                        <td className="font-semibold text-nexatech-text-primary">{ret.no_po}</td>
                        <td>{ret.nama_supplier}</td>
                        <td>
                          <p className="font-medium text-nexatech-text-primary">{ret.nama_produk}</p>
                          <p className="text-xs font-mono text-nexatech-text-muted">{ret.sku}</p>
                        </td>
                        <td className="font-semibold">{ret.qty_returned} unit</td>
                        <td className="text-xs max-w-xs">{ret.alasan}</td>
                        <td className="text-xs whitespace-nowrap">
                          {new Date(ret.created_at).toLocaleDateString('id-ID')}
                        </td>
                        <td>
                          <StatusBadge status={ret.status} />
                        </td>
                        <td>
                          {ret.status === 'Menunggu Penggantian Supplier' ? (
                            <button
                              onClick={() => handleCompleteReturn(ret.id)}
                              className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50 font-medium"
                            >
                              Tandai Selesai
                            </button>
                          ) : (
                            <span className="text-xs text-nexatech-text-muted">Selesai</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : displayedOrders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-12">
              Tidak ada Purchase Order pada kategori ini
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. PO</th>
                    <th>Tanggal PO</th>
                    <th>Pemasok</th>
                    <th>Produk</th>
                    <th>Qty PO</th>
                    <th>Status Pembayaran</th>
                    <th>Status Pengiriman</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedOrders.map((po) => (
                    <tr key={po.id}>
                      <td className="font-semibold text-nexatech-text-primary">{po.no_po}</td>
                      <td className="text-xs whitespace-nowrap">
                        {po.created_at ? new Date(po.created_at).toLocaleDateString('id-ID') : '-'}
                      </td>
                      <td>
                        <p className="font-medium text-nexatech-text-primary">
                          {po.suppliers?.nama_supplier || '-'}
                        </p>
                        <p className="text-xs text-nexatech-text-muted">
                          {po.suppliers?.kontak || '-'}
                        </p>
                      </td>
                      <td>
                        <p className="font-medium text-nexatech-text-primary">
                          {po.products?.nama_produk || '-'}
                        </p>
                        <p className="text-xs font-mono text-nexatech-text-muted">
                          {po.products?.sku || '-'}
                        </p>
                      </td>
                      <td className="font-semibold">{po.qty} unit</td>
                      <td>
                        <StatusBadge status={po.status_pembayaran} />
                      </td>
                      <td>
                        <StatusBadge status={po.status_pengiriman} />
                      </td>
                      <td>
                        {po.status_pembayaran === 'Lunas' && po.status_pengiriman === 'Dikirim' ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => openVerifyModal(po)}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                            >
                              Verifikasi Penerimaan
                            </button>
                            <button
                              onClick={() => openReturnModal(po)}
                              className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50 font-medium"
                            >
                              Ajukan Return
                            </button>
                          </div>
                        ) : po.status_pengiriman === 'Tiba di Gudang' ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-nexatech-text-muted">Terverifikasi</span>
                            <button
                              onClick={() => openReturnModal(po)}
                              className="px-2.5 py-1 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                            >
                              Ajukan Return
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-nexatech-text-muted">Menunggu Pembayaran</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Verification Modal */}
        {selectedPO && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 border border-nexatech-border">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-nexatech-text-primary">
                    Verifikasi Penerimaan Barang
                  </h3>
                  <p className="text-sm text-nexatech-text-muted">{selectedPO.no_po}</p>
                </div>
                <button
                  onClick={() => setSelectedPO(null)}
                  className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
                >
                  ×
                </button>
              </div>

              <div className="mb-4 p-3 bg-nexatech-secondary-bg rounded-md border border-nexatech-border text-sm space-y-1">
                <p>
                  <span className="text-nexatech-text-muted">Produk:</span>{' '}
                  <span className="font-semibold">{selectedPO.products?.nama_produk}</span>
                </p>
                <p>
                  <span className="text-nexatech-text-muted">Pemasok:</span>{' '}
                  <span>{selectedPO.suppliers?.nama_supplier}</span>
                </p>
                <p>
                  <span className="text-nexatech-text-muted">Jumlah Dipesan (PO):</span>{' '}
                  <span className="font-semibold">{selectedPO.qty} unit</span>
                </p>
              </div>

              <form onSubmit={handleConfirmArrival} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                    Jumlah Barang Diterima (Fisik)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={receivedQty}
                    onChange={(e) => setReceivedQty(e.target.value)}
                    className="input-field"
                    required
                  />
                  <p className="text-xs text-nexatech-text-muted mt-1">
                    Stok produk di sistem akan otomatis bertambah sejumlah ini.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                    Catatan Penerimaan (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Contoh: Kondisi segel baik, sesuai surat jalan"
                    className="input-field text-sm"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPO(null)}
                    className="btn-secondary flex-1"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary flex-1"
                  >
                    {submitting ? 'Menyimpan...' : 'Konfirmasi & Tambah Stok'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Return Modal */}
        {returnPO && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 border border-nexatech-border">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-nexatech-text-primary">
                    Ajukan Pengembalian / Return
                  </h3>
                  <p className="text-sm text-nexatech-text-muted">{returnPO.no_po}</p>
                </div>
                <button
                  onClick={() => setReturnPO(null)}
                  className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
                >
                  ×
                </button>
              </div>

              <div className="mb-4 p-3 bg-nexatech-secondary-bg rounded-md border border-nexatech-border text-sm space-y-1">
                <p>
                  <span className="text-nexatech-text-muted">Produk:</span>{' '}
                  <span className="font-semibold">{returnPO.products?.nama_produk}</span>
                </p>
                <p>
                  <span className="text-nexatech-text-muted">Pemasok:</span>{' '}
                  <span>{returnPO.suppliers?.nama_supplier}</span>
                </p>
                <p>
                  <span className="text-nexatech-text-muted">Jumlah PO:</span>{' '}
                  <span className="font-semibold">{returnPO.qty} unit</span>
                </p>
              </div>

              <form onSubmit={handleSubmitReturn} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                    Jumlah Unit Dikembalikan (Rusak)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={returnPO.qty}
                    value={returnQty}
                    onChange={(e) => setReturnQty(e.target.value)}
                    className="input-field"
                    required
                  />
                  <p className="text-xs text-nexatech-text-muted mt-1">
                    Unit rusak tidak akan ditambahkan ke stok siap jual.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                    Alasan Kerusakan / Kondisi Barang
                  </label>
                  <textarea
                    rows={3}
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="Contoh: Layar retak saat pengiriman, segel rusak"
                    className="input-field text-sm"
                    required
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setReturnPO(null)}
                    className="btn-secondary flex-1"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary flex-1"
                  >
                    {submitting ? 'Menyimpan...' : 'Kirim Pengajuan Return'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
