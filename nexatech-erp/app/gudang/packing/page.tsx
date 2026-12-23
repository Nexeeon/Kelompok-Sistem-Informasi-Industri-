'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import StatusBadge from '@/components/StatusBadge';
import ProofPreviewModal from '@/components/ProofPreviewModal';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasAnyPermission, hasPermission } from '@/lib/permissions';
import { validateProofImageFile } from '@/lib/storage';
import { OrderFulfillmentProof } from '@/lib/supabase';

interface PackingItem {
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
    stok: number;
    lokasi_rak: string;
  } | null;
}

interface PackingOrder {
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
    alamat: string;
  } | null;
  items: PackingItem[];
  pickingProof: OrderFulfillmentProof | null;
  packingProof: OrderFulfillmentProof | null;
  proofHistory?: OrderFulfillmentProof[];
}

export default function PackingPage() {
  const { user } = useAuthSession();
  const [orders, setOrders] = useState<PackingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('Antrean');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<PackingOrder | null>(null);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Proof upload modal state
  const [uploadTarget, setUploadTarget] = useState<{
    order: PackingOrder;
    stage: 'PICKING' | 'PACKING';
    isReplace: boolean;
  } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Proof preview modal state
  const [previewProof, setPreviewProof] = useState<{
    proof: OrderFulfillmentProof;
    orderNumber: string;
  } | null>(null);

  const fetchOrders = async (status: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/gudang/packing?status=${encodeURIComponent(status)}`, {
        cache: 'no-store',
      });
      const result = await response.json();
      if (result.success) {
        const fetched: PackingOrder[] = result.orders || [];
        setOrders(fetched);
        if (selectedOrder) {
          const refreshed = fetched.find((o) => o.id === selectedOrder.id);
          if (refreshed) setSelectedOrder(refreshed);
        }
      }
    } catch (error) {
      console.error('Error fetching packing orders:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (
      user &&
      hasAnyPermission(user, ['gudang.picking', 'gudang.packing', 'gudang.upload_bukti'])
    ) {
      fetchOrders(filterStatus);
    } else if (user) {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, filterStatus]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const openUploadModal = (
    order: PackingOrder,
    stage: 'PICKING' | 'PACKING',
    isReplace = false
  ) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setUploadTarget({ order, stage, isReplace });
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadNotes('');
    setUploadError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }

    const validationErr = validateProofImageFile(file);
    if (validationErr) {
      setUploadError(validationErr);
      e.target.value = '';
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTarget || !selectedFile || uploading) return;

    const validationErr = validateProofImageFile(selectedFile);
    if (validationErr) {
      setUploadError(validationErr);
      return;
    }

    setUploading(true);
    setUploadError(null);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append('salesOrderId', String(uploadTarget.order.id));
      formData.append('stage', uploadTarget.stage);
      formData.append('notes', uploadNotes.trim());
      formData.append('file', selectedFile);

      const res = await fetch('/api/gudang/proofs', {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();
      if (!res.ok) {
        setUploadError(result.error || 'Gagal mengunggah foto bukti.');
        return;
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setSelectedFile(null);
      setUploadTarget(null);
      setFeedback({
        type: 'success',
        message: result.message || 'Foto bukti berhasil diunggah.',
      });
      await fetchOrders(filterStatus);
    } catch (err) {
      console.error('Upload proof error:', err);
      setUploadError('Terjadi kesalahan jaringan saat mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleAction = async (orderId: number, action: 'start' | 'complete' | 'ship') => {
    if (!user || processingId === orderId) return;
    setProcessingId(orderId);
    setFeedback(null);

    try {
      const response = await fetch('/api/gudang/process-packing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, userId: user.id, action }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Status pesanan diperbarui' });
        setSelectedOrder(null);
        await fetchOrders(filterStatus);
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal memperbarui status pesanan' });
      }
    } catch (error) {
      console.error('Error updating packing order:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setProcessingId(null);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const canUpload = hasAnyPermission(user, [
    'gudang.upload_bukti',
    'gudang.picking',
    'gudang.packing',
  ]);
  const canPicking = hasPermission(user, 'gudang.picking');
  const canPacking = hasPermission(user, 'gudang.packing');

  const filteredOrders = orders.filter((order) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const matchOrder = order.no_pesanan.toLowerCase().includes(q);
    const matchCustomer = order.customer?.nama_pelanggan?.toLowerCase().includes(q);
    const matchProduct = order.items.some(
      (i) =>
        i.product?.nama_produk?.toLowerCase().includes(q) ||
        i.product?.sku?.toLowerCase().includes(q)
    );
    return matchOrder || matchCustomer || matchProduct;
  });

  const countMenunggu = orders.filter((o) => o.status === 'Menunggu Gudang').length;
  const countDiproses = orders.filter((o) => o.status === 'Diproses Gudang').length;
  const countSiap = orders.filter((o) => o.status === 'Siap Dikirim').length;

  return (
    <AppShell
      user={user}
      requiredAny={['gudang.picking', 'gudang.packing', 'gudang.upload_bukti']}
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Picking, Packing &amp; Bukti Foto Gudang
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Wajib mengunggah foto bukti secara berurutan: tahap <strong>PICKING</strong> lalu tahap <strong>PACKING</strong> sebelum pesanan siap dikirim.
          </p>
        </div>
        <button onClick={() => fetchOrders(filterStatus)} className="btn-secondary">
          Refresh Data
        </button>
      </div>

      {feedback && (
        <div
          className={`mb-6 p-4 rounded-md border text-sm flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-neutral-50 border-neutral-900 text-neutral-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="ml-4 font-bold">
            ×
          </button>
        </div>
      )}

      {/* Filter & Search */}
      <div className="card mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              {
                key: 'Antrean',
                label: `Antrean Aktif (${
                  filterStatus === 'Antrean' ? orders.length : countMenunggu + countDiproses
                })`,
              },
              { key: 'Menunggu Gudang', label: 'Tahap Picking (Menunggu)' },
              { key: 'Diproses Gudang', label: 'Tahap Packing (Diproses)' },
              {
                key: 'Siap Dikirim',
                label: `Siap Dikirim${filterStatus === 'Semua' ? ` (${countSiap})` : ''}`,
              },
              { key: 'Selesai', label: 'Selesai' },
              { key: 'Semua', label: 'Semua' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilterStatus(tab.key)}
                className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors border ${
                  filterStatus === tab.key
                    ? 'bg-nexatech-button-primary text-white border-nexatech-button-primary'
                    : 'bg-white text-nexatech-text-secondary border-nexatech-border hover:bg-gray-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Cari no. pesanan, pelanggan, produk..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field w-72 text-sm"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="card">
        {loading ? (
          <p className="text-nexatech-text-muted text-center py-12">Memuat antrean packing...</p>
        ) : filteredOrders.length === 0 ? (
          <p className="text-nexatech-text-muted text-center py-12">
            Tidak ada pesanan pada filter ini
          </p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>No. Pesanan</th>
                  <th>Pelanggan</th>
                  <th>Item &amp; Lokasi Rak</th>
                  <th>Bukti Picking</th>
                  <th>Bukti Packing</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const hasPicking = Boolean(order.pickingProof);
                  const hasPacking = Boolean(order.packingProof);

                  return (
                    <tr key={order.id}>
                      <td className="font-semibold text-nexatech-text-primary whitespace-nowrap">
                        {order.no_pesanan}
                        <p className="text-xs font-normal text-nexatech-text-muted">
                          {new Date(order.tanggal).toLocaleDateString('id-ID')} · {order.sales_nama}
                        </p>
                      </td>
                      <td>
                        <p className="font-medium text-nexatech-text-primary">
                          {order.customer?.nama_pelanggan || '-'}
                        </p>
                        <p className="text-xs text-nexatech-text-muted">
                          {order.customer?.telepon || '-'}
                        </p>
                      </td>
                      <td>
                        <ul className="space-y-1">
                          {order.items.map((item) => (
                            <li key={item.id} className="text-xs">
                              <span className="font-medium text-nexatech-text-primary">
                                {item.qty}x {item.product?.nama_produk || '-'}
                              </span>{' '}
                              <span className="font-mono text-nexatech-text-muted">
                                [{item.product?.lokasi_rak || '-'}]
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>

                      {/* Bukti Picking Column */}
                      <td>
                        <div className="flex flex-col gap-1.5 items-start">
                          {hasPicking && order.pickingProof ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewProof({
                                    proof: order.pickingProof!,
                                    orderNumber: order.no_pesanan,
                                  })
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold bg-neutral-900 text-white rounded hover:bg-neutral-700"
                              >
                                Tersedia (Lihat)
                              </button>
                              {canUpload &&
                                ['Menunggu Gudang', 'Diproses Gudang'].includes(order.status) && (
                                  <button
                                    type="button"
                                    onClick={() => openUploadModal(order, 'PICKING', true)}
                                    className="text-[11px] text-nexatech-text-secondary hover:underline"
                                  >
                                    Ganti Foto
                                  </button>
                                )}
                            </>
                          ) : (
                            <>
                              <span className="px-2.5 py-1 text-[11px] border border-dashed border-neutral-400 text-neutral-600 rounded">
                                Belum Ada
                              </span>
                              {canUpload && order.status === 'Menunggu Gudang' && (
                                <button
                                  type="button"
                                  onClick={() => openUploadModal(order, 'PICKING', false)}
                                  className="px-2.5 py-1 text-[11px] bg-white border border-neutral-900 text-neutral-900 font-medium rounded hover:bg-neutral-100"
                                >
                                  + Upload Picking
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>

                      {/* Bukti Packing Column */}
                      <td>
                        <div className="flex flex-col gap-1.5 items-start">
                          {hasPacking && order.packingProof ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewProof({
                                    proof: order.packingProof!,
                                    orderNumber: order.no_pesanan,
                                  })
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold bg-neutral-900 text-white rounded hover:bg-neutral-700"
                              >
                                Tersedia (Lihat)
                              </button>
                              {canUpload &&
                                ['Menunggu Gudang', 'Diproses Gudang'].includes(order.status) && (
                                  <button
                                    type="button"
                                    onClick={() => openUploadModal(order, 'PACKING', true)}
                                    className="text-[11px] text-nexatech-text-secondary hover:underline"
                                  >
                                    Ganti Foto
                                  </button>
                                )}
                            </>
                          ) : (
                            <>
                              <span className="px-2.5 py-1 text-[11px] border border-dashed border-neutral-400 text-neutral-600 rounded">
                                Belum Ada
                              </span>
                              {canUpload &&
                                ['Menunggu Gudang', 'Diproses Gudang'].includes(order.status) && (
                                  <button
                                    type="button"
                                    disabled={!hasPicking}
                                    title={
                                      !hasPicking
                                        ? 'Unggah foto bukti PICKING terlebih dahulu'
                                        : 'Unggah foto bukti PACKING'
                                    }
                                    onClick={() => openUploadModal(order, 'PACKING', false)}
                                    className="px-2.5 py-1 text-[11px] bg-white border border-neutral-900 text-neutral-900 font-medium rounded hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    + Upload Packing
                                  </button>
                                )}
                            </>
                          )}
                        </div>
                      </td>

                      <td>
                        <StatusBadge status={order.status} />
                      </td>

                      <td>
                        <div className="flex flex-wrap gap-2">
                          {order.status === 'Menunggu Gudang' && canPicking && (
                            <button
                              disabled={processingId === order.id || !hasPicking}
                              title={
                                !hasPicking
                                  ? 'Wajib unggah foto bukti PICKING terlebih dahulu'
                                  : 'Selesaikan Picking & masuk tahap Packing'
                              }
                              onClick={() => handleAction(order.id, 'start')}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {processingId === order.id ? 'Memproses...' : 'Selesai Picking'}
                            </button>
                          )}

                          {order.status === 'Diproses Gudang' && canPacking && (
                            <button
                              disabled={processingId === order.id || !hasPicking || !hasPacking}
                              title={
                                !hasPacking
                                  ? 'Wajib unggah foto bukti PACKING terlebih dahulu'
                                  : 'Selesai Packing & update stok siap kirim'
                              }
                              onClick={() => handleAction(order.id, 'complete')}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {processingId === order.id ? 'Memproses...' : 'Selesai Packing'}
                            </button>
                          )}

                          {order.status === 'Siap Dikirim' && canPacking && (
                            <button
                              disabled={processingId === order.id}
                              onClick={() => handleAction(order.id, 'ship')}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                            >
                              Tandai Terkirim (Selesai)
                            </button>
                          )}

                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                          >
                            Detail
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Proof Modal */}
      {uploadTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full border border-nexatech-border max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="inline-block px-2 py-0.5 text-[11px] font-mono uppercase bg-neutral-900 text-white rounded">
                  Tahap {uploadTarget.stage}
                </span>
                <h2 className="text-xl font-bold text-nexatech-text-primary mt-1">
                  {uploadTarget.isReplace ? 'Upload Ulang / Ganti Foto' : 'Upload Foto Bukti'}{' '}
                  {uploadTarget.stage === 'PICKING' ? 'Picking' : 'Packing'}
                </h2>
                <p className="text-xs text-nexatech-text-muted mt-0.5">
                  Pesanan {uploadTarget.order.no_pesanan} —{' '}
                  {uploadTarget.order.customer?.nama_pelanggan || '-'}
                </p>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => setUploadTarget(null)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            {uploadError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
                {uploadError}
              </div>
            )}

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                  Pilih Foto / Gunakan Kamera *
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  disabled={uploading}
                  className="block w-full text-sm text-nexatech-text-secondary file:mr-4 file:py-2 file:px-4 file:rounded-md file:border file:border-nexatech-border file:text-xs file:font-semibold file:bg-neutral-900 file:text-white hover:file:bg-neutral-700"
                  required
                />
                <p className="text-[11px] text-nexatech-text-muted mt-1">
                  Format: JPG, PNG, atau WEBP. Ukuran maksimal 5 MB.
                </p>
              </div>

              {previewUrl && (
                <div className="border border-nexatech-border rounded-md p-3 bg-neutral-50">
                  <p className="text-xs font-medium text-nexatech-text-secondary mb-2">
                    Pratinjau Foto Sebelum Dikirim:
                  </p>
                  <img
                    src={previewUrl}
                    alt="Preview bukti"
                    className="max-h-60 mx-auto object-contain rounded border border-neutral-200 bg-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                  Catatan Petugas (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  disabled={uploading}
                  placeholder={
                    uploadTarget.stage === 'PICKING'
                      ? 'Contoh: Seluruh item sudah diambil dari rak A-01 dan dicek kondisi fisik.'
                      : 'Contoh: Paket sudah dibungkus bubble wrap dan disegel rapi.'
                  }
                  className="input-field text-sm"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setUploadTarget(null)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  className="btn-primary flex-1 disabled:opacity-50"
                >
                  {uploading ? 'Mengunggah ke Storage...' : 'Kirim Foto Bukti'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-nexatech-border">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold text-nexatech-text-primary">
                  Detail Picking &amp; Packing Pesanan
                </h2>
                <p className="text-sm text-nexatech-text-muted">{selectedOrder.no_pesanan}</p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
              <div>
                <p className="text-nexatech-text-muted">Pelanggan</p>
                <p className="font-semibold">{selectedOrder.customer?.nama_pelanggan || '-'}</p>
                <p className="text-xs text-nexatech-text-secondary">
                  {selectedOrder.customer?.telepon || '-'}
                </p>
                <p className="text-xs text-nexatech-text-secondary mt-1">
                  {selectedOrder.customer?.alamat || '-'}
                </p>
              </div>
              <div>
                <p className="text-nexatech-text-muted">Status &amp; Tanggal</p>
                <div className="mt-1">
                  <StatusBadge status={selectedOrder.status} />
                </div>
                <p className="text-xs text-nexatech-text-secondary mt-2">
                  Tanggal Order: {new Date(selectedOrder.tanggal).toLocaleString('id-ID')}
                </p>
                <p className="text-xs text-nexatech-text-secondary">
                  Sales: {selectedOrder.sales_nama}
                </p>
              </div>
            </div>

            {/* Proof Status Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <div className="border border-nexatech-border rounded-md p-3 bg-neutral-50">
                <p className="text-xs font-bold uppercase text-nexatech-text-primary mb-1">
                  1. Bukti Picking
                </p>
                {selectedOrder.pickingProof ? (
                  <div className="space-y-2">
                    <p className="text-xs text-nexatech-text-secondary">
                      Oleh: {selectedOrder.pickingProof.uploaded_by_name}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewProof({
                            proof: selectedOrder.pickingProof!,
                            orderNumber: selectedOrder.no_pesanan,
                          })
                        }
                        className="px-2.5 py-1 text-xs bg-neutral-900 text-white rounded"
                      >
                        Lihat Foto
                      </button>
                      {canUpload &&
                        ['Menunggu Gudang', 'Diproses Gudang'].includes(selectedOrder.status) && (
                          <button
                            type="button"
                            onClick={() => openUploadModal(selectedOrder, 'PICKING', true)}
                            className="px-2.5 py-1 text-xs border border-nexatech-border bg-white rounded"
                          >
                            Upload Ulang
                          </button>
                        )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-nexatech-text-muted">Belum ada bukti foto picking.</p>
                    {canUpload && selectedOrder.status === 'Menunggu Gudang' && (
                      <button
                        type="button"
                        onClick={() => openUploadModal(selectedOrder, 'PICKING', false)}
                        className="px-3 py-1 text-xs bg-neutral-900 text-white rounded"
                      >
                        + Upload Foto Picking
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="border border-nexatech-border rounded-md p-3 bg-neutral-50">
                <p className="text-xs font-bold uppercase text-nexatech-text-primary mb-1">
                  2. Bukti Packing
                </p>
                {selectedOrder.packingProof ? (
                  <div className="space-y-2">
                    <p className="text-xs text-nexatech-text-secondary">
                      Oleh: {selectedOrder.packingProof.uploaded_by_name}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewProof({
                            proof: selectedOrder.packingProof!,
                            orderNumber: selectedOrder.no_pesanan,
                          })
                        }
                        className="px-2.5 py-1 text-xs bg-neutral-900 text-white rounded"
                      >
                        Lihat Foto
                      </button>
                      {canUpload &&
                        ['Menunggu Gudang', 'Diproses Gudang'].includes(selectedOrder.status) && (
                          <button
                            type="button"
                            onClick={() => openUploadModal(selectedOrder, 'PACKING', true)}
                            className="px-2.5 py-1 text-xs border border-nexatech-border bg-white rounded"
                          >
                            Upload Ulang
                          </button>
                        )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-nexatech-text-muted">Belum ada bukti foto packing.</p>
                    {canUpload &&
                      ['Menunggu Gudang', 'Diproses Gudang'].includes(selectedOrder.status) && (
                        <button
                          type="button"
                          disabled={!selectedOrder.pickingProof}
                          onClick={() => openUploadModal(selectedOrder, 'PACKING', false)}
                          className="px-3 py-1 text-xs bg-neutral-900 text-white rounded disabled:opacity-40"
                        >
                          + Upload Foto Packing
                        </button>
                      )}
                  </div>
                )}
              </div>
            </div>

            <div className="table-container mb-6 border border-nexatech-border rounded">
              <table className="table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Produk</th>
                    <th>Lokasi Rak</th>
                    <th>Qty Order</th>
                    <th>Stok Gudang</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="font-mono text-xs">{item.product?.sku || '-'}</td>
                      <td className="font-medium">{item.product?.nama_produk || '-'}</td>
                      <td className="font-mono font-semibold">{item.product?.lokasi_rak || '-'}</td>
                      <td className="font-semibold">{item.qty} unit</td>
                      <td>{item.product?.stok ?? 0} unit</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-3">
              <button onClick={() => setSelectedOrder(null)} className="btn-secondary">
                Tutup
              </button>
              {selectedOrder.status === 'Menunggu Gudang' && canPicking && (
                <button
                  disabled={processingId === selectedOrder.id || !selectedOrder.pickingProof}
                  onClick={() => handleAction(selectedOrder.id, 'start')}
                  className="btn-primary disabled:opacity-40"
                >
                  {processingId === selectedOrder.id ? 'Memproses...' : 'Selesai Picking'}
                </button>
              )}
              {selectedOrder.status === 'Diproses Gudang' && canPacking && (
                <button
                  disabled={
                    processingId === selectedOrder.id ||
                    !selectedOrder.pickingProof ||
                    !selectedOrder.packingProof
                  }
                  onClick={() => handleAction(selectedOrder.id, 'complete')}
                  className="btn-primary disabled:opacity-40"
                >
                  {processingId === selectedOrder.id
                    ? 'Memproses...'
                    : 'Selesai Packing & Update Stok'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Proof Photo Preview Modal */}
      <ProofPreviewModal
        proof={previewProof?.proof || null}
        orderNumber={previewProof?.orderNumber}
        onClose={() => setPreviewProof(null)}
      />
    </AppShell>
  );
}
