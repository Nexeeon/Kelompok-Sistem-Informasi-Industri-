'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import StatusBadge from '@/components/StatusBadge';
import ProofPreviewModal from '@/components/ProofPreviewModal';
import ProcurementReturnsPanel from '@/components/ProcurementReturnsPanel';
import { OrderFulfillmentProof } from '@/lib/supabase';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasPermission } from '@/lib/permissions';

interface ProductOption {
  id: number;
  sku: string;
  nama_produk: string;
  kategori: string;
  harga: number;
  harga_beli?: number;
  stok: number;
}

interface SupplierOption {
  id: number;
  nama_supplier: string;
  kontak?: string;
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
    harga?: number;
    harga_beli?: number;
  } | null;
  users?: {
    id: number;
    nama: string;
  } | null;
}

interface RestockOrder {
  id: number;
  no_po: string;
  product_id: number;
  supplier_id: number;
  products: { id: number; sku: string; nama_produk: string } | null;
  suppliers: { id: number; nama_supplier: string; kontak?: string } | null;
  qty: number;
  harga_beli?: number;
  total_biaya: number;
  status_pembayaran: string;
  status_pengiriman: string;
  created_at: string;
}

export default function PengadaanPage() {
  const { user } = useAuthSession();
  const [orders, setOrders] = useState<RestockOrder[]>([]);
  const [requests, setRequests] = useState<RestockRequestItem[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Create PO modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [noPo, setNoPo] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [qty, setQty] = useState('10');
  const [hargaBeli, setHargaBeli] = useState('0');
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().split('T')[0]);
  const [linkedRequestId, setLinkedRequestId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Detail PO modal
  const [detailOrder, setDetailOrder] = useState<RestockOrder | null>(null);
  const [previewProof, setPreviewProof] = useState<{ proof: OrderFulfillmentProof; orderNumber: string } | null>(null);

  useEffect(() => {
    if (user && hasPermission(user, 'admin.pengadaan')) {
      fetchAllData();
    } else if (user) {
      setLoading(false);
    }
  }, [user]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [poRes, reqRes, prodRes, supRes] = await Promise.all([
        fetch('/api/pengadaan'),
        fetch('/api/gudang/restock-requests'),
        fetch('/api/products'),
        fetch('/api/admin/suppliers'),
      ]);

      const [poData, reqData, prodData, supData] = await Promise.all([
        poRes.json(),
        reqRes.json(),
        prodRes.json(),
        supRes.json(),
      ]);

      setOrders(poData.orders || []);
      setRequests(reqData.requests || []);
      setProducts(prodData.products || []);
      setSuppliers(supData.suppliers || []);
    } catch (error) {
      console.error('Error fetching procurement data:', error);
    } finally {
      setLoading(false);
    }
  };

  const openNewPOModal = (fromRequest?: RestockRequestItem) => {
    setFeedback(null);
    setNoPo('');
    setTanggal(new Date().toISOString().split('T')[0]);

    if (fromRequest) {
      setLinkedRequestId(fromRequest.id);
      setSelectedProductId(String(fromRequest.product_id));
      setQty(String(fromRequest.qty_requested));
      const unitBuy =
        fromRequest.products?.harga_beli ??
        Math.round(Number(fromRequest.products?.harga || 0) * 0.7);
      setHargaBeli(String(unitBuy));
    } else {
      setLinkedRequestId(null);
      const firstProd = products[0];
      setSelectedProductId(firstProd ? String(firstProd.id) : '');
      setQty('10');
      setHargaBeli(
        firstProd
          ? String(firstProd.harga_beli ?? Math.round(Number(firstProd.harga || 0) * 0.7))
          : '0'
      );
    }

    setSelectedSupplierId(suppliers[0] ? String(suppliers[0].id) : '');
    setShowCreateModal(true);
  };

  const handleProductChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find((p) => p.id === Number(prodId));
    if (prod) {
      setHargaBeli(String(prod.harga_beli ?? Math.round(Number(prod.harga || 0) * 0.7)));
    }
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFeedback(null);

    const qtyNum = Number(qty);
    const buyNum = Number(hargaBeli);

    if (!selectedProductId || !selectedSupplierId || qtyNum <= 0 || buyNum <= 0) {
      setFeedback({
        type: 'error',
        message: 'Pilih produk, pemasok, jumlah (> 0), dan harga beli (> 0)',
      });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/pengadaan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_po: noPo.trim() || undefined,
          product_id: Number(selectedProductId),
          supplier_id: Number(selectedSupplierId),
          qty: qtyNum,
          harga_beli: buyNum,
          total_biaya: qtyNum * buyNum,
          tanggal,
          requested_by: user.id,
          restock_request_id: linkedRequestId,
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setShowCreateModal(false);
        setFeedback({ type: 'success', message: result.message || 'Purchase Order berhasil dibuat' });
        fetchAllData();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal membuat PO' });
      }
    } catch (error) {
      console.error('Error creating PO:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectRequest = async (requestId: number) => {
    try {
      const response = await fetch('/api/gudang/restock-requests', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: requestId, status: 'Ditolak' }),
      });

      if (response.ok) {
        setFeedback({ type: 'success', message: 'Permintaan restock ditolak' });
        fetchAllData();
      }
    } catch (error) {
      console.error('Error rejecting request:', error);
    }
  };

  const handleDeletePO = async (id: number, noPoLabel: string) => {
    if (!confirm(`Hapus Purchase Order ${noPoLabel}?`)) return;
    try {
      const response = await fetch(`/api/pengadaan?id=${id}`, { method: 'DELETE' });
      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'PO berhasil dihapus' });
        setDetailOrder(null);
        fetchAllData();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal menghapus PO' });
      }
    } catch (error) {
      console.error('Error deleting PO:', error);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const totalPreview = (Number(qty) || 0) * (Number(hargaBeli) || 0);
  const pendingRequests = requests.filter((r) => r.status === 'Pending');

  return (
    <AppShell user={user} requiredAny={['admin.pengadaan']}>
      <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Pengadaan & Pemasok
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Kelola permintaan restock dari gudang dan buat Purchase Order ke pemasok
            </p>
          </div>
          <button onClick={() => openNewPOModal()} className="btn-primary">
            + Buat PO Baru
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
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Permintaan Gudang (Pending)</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{pendingRequests.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total PO</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{orders.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Menunggu Pembayaran</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {orders.filter((o) => o.status_pembayaran === 'Menunggu').length}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Tiba di Gudang</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {orders.filter((o) => o.status_pengiriman === 'Tiba di Gudang').length}
            </p>
          </div>
        </div>

        {/* Permintaan Restock dari Gudang */}
        <div className="card mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-semibold text-nexatech-text-primary">
                Permintaan Restock dari Staff Gudang
              </h2>
              <p className="text-xs text-nexatech-text-muted mt-1">
                Buat PO langsung dari permintaan gudang agar status otomatis berubah menjadi Diproses
              </p>
            </div>
            <span className="text-xs text-nexatech-text-muted">{requests.length} total pengajuan</span>
          </div>

          {requests.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Belum ada permintaan restock dari Staff Gudang
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Produk</th>
                    <th>Stok Sekarang</th>
                    <th>Jumlah Diminta</th>
                    <th>Catatan Gudang</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((req) => (
                    <tr key={req.id}>
                      <td className="text-xs whitespace-nowrap">
                        {new Date(req.created_at).toLocaleDateString('id-ID')}
                      </td>
                      <td>
                        <p className="font-medium text-nexatech-text-primary">
                          {req.products?.nama_produk || '-'}
                        </p>
                        <p className="text-xs font-mono text-nexatech-text-muted">
                          {req.products?.sku || '-'} · Pemohon: {req.users?.nama || 'Gudang'}
                        </p>
                      </td>
                      <td>{req.products?.stok ?? 0} unit</td>
                      <td className="font-semibold">{req.qty_requested} unit</td>
                      <td className="text-xs max-w-xs">{req.alasan || '-'}</td>
                      <td>
                        <StatusBadge
                          status={
                            req.status === 'Pending'
                              ? 'Menunggu'
                              : req.status === 'Diproses'
                              ? 'Diproses Admin'
                              : req.status
                          }
                        />
                      </td>
                      <td>
                        {req.status === 'Pending' ? (
                          <div className="flex gap-2">
                            <button
                              onClick={() => openNewPOModal(req)}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                            >
                              + Buat PO
                            </button>
                            <button
                              onClick={() => handleRejectRequest(req.id)}
                              className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                            >
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-nexatech-text-muted">{req.status}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* All PO Table */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Daftar Purchase Order (PO)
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
                    <th>Tanggal</th>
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
                      <td className="font-medium whitespace-nowrap">{order.no_po}</td>
                      <td className="text-xs whitespace-nowrap">
                        {order.created_at
                          ? new Date(order.created_at).toLocaleDateString('id-ID')
                          : '-'}
                      </td>
                      <td>{order.suppliers?.nama_supplier || '-'}</td>
                      <td>{order.products?.nama_produk || '-'}</td>
                      <td>{order.qty} unit</td>
                      <td className="font-semibold whitespace-nowrap">
                        Rp {order.total_biaya.toLocaleString('id-ID')}
                      </td>
                      <td>
                        <StatusBadge status={order.status_pembayaran} />
                      </td>
                      <td>
                        <div className="space-y-1">
                          <StatusBadge status={order.status_pengiriman} />
                          {(order as any).receiving_proof && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase border border-nexatech-border bg-neutral-100 text-nexatech-text-primary rounded">
                                {(order as any).receiving_proof.condition_status === 'BAGUS'
                                  ? 'Bagus'
                                  : (order as any).receiving_proof.condition_status === 'RUSAK_RETUR'
                                  ? 'Rusak - Retur'
                                  : 'Sebagian Rusak'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const rp = (order as any).receiving_proof;
                                  setPreviewProof({
                                    orderNumber: order.no_po,
                                    proof: {
                                      id: rp.id,
                                      sales_order_id: order.id,
                                      stage: 'RECEIVING' as any,
                                      photo_url: rp.photo_url,
                                      file_path: rp.storage_path || '',
                                      is_latest: true,
                                      notes: rp.notes,
                                      uploaded_by: rp.uploaded_by,
                                      uploaded_by_name: rp.uploaded_by_name,
                                      created_at: rp.created_at,
                                    },
                                  });
                                }}
                                className="text-[11px] underline text-nexatech-text-primary hover:text-nexatech-text-muted"
                              >
                                Lihat Foto
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setDetailOrder(order)}
                            className="text-xs px-2.5 py-1 border border-nexatech-border rounded hover:bg-gray-50"
                          >
                            Detail
                          </button>
                          {order.status_pembayaran === 'Menunggu' && (
                            <button
                              onClick={() => handleDeletePO(order.id, order.no_po)}
                              className="text-xs text-red-600 hover:text-red-700 px-2 py-1"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      {/* Modal Create PO */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full mx-4 border border-nexatech-border max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-xl font-bold text-nexatech-text-primary">
                  Buat Purchase Order (PO) Baru
                </h2>
                <p className="text-xs text-nexatech-text-muted mt-1">
                  {linkedRequestId
                    ? 'Memproses permintaan restock dari Staff Gudang'
                    : 'Buat pesanan pembelian barang ke pemasok'}
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreatePO} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    No. PO (Opsional)
                  </label>
                  <input
                    type="text"
                    value={noPo}
                    onChange={(e) => setNoPo(e.target.value)}
                    placeholder="Otomatis jika dikosongkan"
                    className="input-field text-sm"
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
                  Pilih Pemasok
                </label>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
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

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Pilih Produk
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="input-field bg-white text-sm"
                  required
                >
                  <option value="">-- Pilih Produk --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} - {p.nama_produk} (Stok: {p.stok})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Jumlah Pembelian (Unit)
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
                    Harga Beli / Unit (Rp)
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
              </div>

              <div className="p-3 bg-nexatech-secondary-bg border border-nexatech-border rounded flex justify-between items-center text-sm">
                <span className="text-nexatech-text-secondary">Total Tagihan PO:</span>
                <span className="text-lg font-bold text-nexatech-text-primary">
                  Rp {totalPreview.toLocaleString('id-ID')}
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan & Kirim ke Manajer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail PO Modal */}
      {detailOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 border border-nexatech-border">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-xl font-bold text-nexatech-text-primary">Detail Purchase Order</h3>
                <p className="text-sm text-nexatech-text-muted">{detailOrder.no_po}</p>
              </div>
              <button
                onClick={() => setDetailOrder(null)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            <div className="space-y-3 text-sm mb-6">
              <div className="flex justify-between border-b border-nexatech-border pb-2">
                <span className="text-nexatech-text-muted">Pemasok</span>
                <span className="font-medium">{detailOrder.suppliers?.nama_supplier || '-'}</span>
              </div>
              <div className="flex justify-between border-b border-nexatech-border pb-2">
                <span className="text-nexatech-text-muted">Produk</span>
                <span className="font-medium">{detailOrder.products?.nama_produk || '-'}</span>
              </div>
              <div className="flex justify-between border-b border-nexatech-border pb-2">
                <span className="text-nexatech-text-muted">Jumlah</span>
                <span className="font-semibold">{detailOrder.qty} unit</span>
              </div>
              <div className="flex justify-between border-b border-nexatech-border pb-2">
                <span className="text-nexatech-text-muted">Total Biaya</span>
                <span className="font-bold">Rp {detailOrder.total_biaya.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between border-b border-nexatech-border pb-2">
                <span className="text-nexatech-text-muted">Status Pembayaran</span>
                <StatusBadge status={detailOrder.status_pembayaran} />
              </div>
              <div className="flex justify-between">
                <span className="text-nexatech-text-muted">Status Pengiriman</span>
                <StatusBadge status={detailOrder.status_pengiriman} />
              </div>
            </div>

            <button onClick={() => setDetailOrder(null)} className="btn-secondary w-full">
              Tutup
            </button>
          </div>
        </div>
      )}

      <ProofPreviewModal
        proof={previewProof?.proof || null}
        orderNumber={previewProof?.orderNumber}
        onClose={() => setPreviewProof(null)}
      />

      <ProcurementReturnsPanel mode="admin" onUpdated={fetchAllData} />
    </AppShell>
  );
}
