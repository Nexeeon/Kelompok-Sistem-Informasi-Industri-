'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface Product {
  id: number;
  sku: string;
  nama_produk: string;
  kategori: string;
  stok: number;
  lokasi_rak: string;
}

interface StockAdjustmentRecord {
  id: number;
  product_id: number;
  jenis_penyesuaian: string;
  qty_sebelum: number;
  qty_penyesuaian: number;
  qty_sesudah: number;
  keterangan: string | null;
  created_at: string;
  products: {
    id: number;
    sku: string;
    nama_produk: string;
    lokasi_rak: string;
  } | null;
  users?: {
    id: number;
    nama: string;
  } | null;
}

export default function PenyesuaianPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [adjustments, setAdjustments] = useState<StockAdjustmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form states
  const [productId, setProductId] = useState<string>('');
  const [jenisPenyesuaian, setJenisPenyesuaian] = useState<string>('Stock Opname');
  const [tipeSelisih, setTipeSelisih] = useState<'tambah' | 'kurang'>('tambah');
  const [jumlah, setJumlah] = useState<string>('1');
  const [keterangan, setKeterangan] = useState<string>('');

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
    fetchData();
  }, [router]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [prodRes, adjRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/gudang/adjustments'),
      ]);

      const prodData = await prodRes.json();
      const adjData = await adjRes.json();

      setProducts(prodData.products || []);
      setAdjustments(adjData.adjustments || []);
    } catch (error) {
      console.error('Error fetching adjustment data:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedProduct = products.find((p) => p.id === Number(productId));
  const qtyInput = Math.max(0, Number(jumlah) || 0);
  const previewSesudah = selectedProduct
    ? tipeSelisih === 'tambah'
      ? selectedProduct.stok + qtyInput
      : selectedProduct.stok - qtyInput
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFeedback(null);

    if (!productId || qtyInput <= 0) {
      setFeedback({ type: 'error', message: 'Pilih produk dan masukkan jumlah selisih lebih dari 0' });
      return;
    }

    if (previewSesudah !== null && previewSesudah < 0) {
      setFeedback({ type: 'error', message: 'Stok sesudah penyesuaian tidak boleh kurang dari 0' });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/gudang/adjustments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: Number(productId),
          jenis_penyesuaian: jenisPenyesuaian,
          tipe_selisih: tipeSelisih,
          jumlah: qtyInput,
          keterangan,
          user_id: user.id,
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Penyesuaian stok berhasil disimpan' });
        setProductId('');
        setJumlah('1');
        setKeterangan('');
        fetchData();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal menyimpan penyesuaian stok' });
      }
    } catch (error) {
      console.error('Error submitting stock adjustment:', error);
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
    { label: 'Dashboard', path: '/gudang/dashboard' },
    { label: 'Antrean Packing', path: '/gudang/packing' },
    { label: 'Verifikasi Barang Masuk', path: '/gudang/barang-masuk' },
    { label: 'Data Stok & Lokasi Rak', path: '/gudang/stok' },
    { label: 'Penyesuaian Stok', path: '/gudang/penyesuaian' },
  ];

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Penyesuaian Stok (Stock Opname)
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Catat selisih stok fisik gudang dan perbarui jumlah stok secara langsung di database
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form Tambah Penyesuaian Stok */}
          <div className="card lg:col-span-1 h-fit">
            <h2 className="text-xl font-semibold text-nexatech-text-primary mb-5">
              Tambah Penyesuaian Stok
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                  Pilih Produk
                </label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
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

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                  Kategori Penyesuaian
                </label>
                <select
                  value={jenisPenyesuaian}
                  onChange={(e) => setJenisPenyesuaian(e.target.value)}
                  className="input-field bg-white text-sm"
                >
                  <option value="Stock Opname">Stock Opname</option>
                  <option value="Barang Rusak">Barang Rusak</option>
                  <option value="Barang Hilang">Barang Hilang</option>
                  <option value="Koreksi Data">Koreksi Data</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                    Jenis Selisih
                  </label>
                  <select
                    value={tipeSelisih}
                    onChange={(e) => setTipeSelisih(e.target.value as 'tambah' | 'kurang')}
                    className="input-field bg-white text-sm"
                  >
                    <option value="tambah">Tambah (+)</option>
                    <option value="kurang">Kurang (-)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                    Jumlah (Unit)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={jumlah}
                    onChange={(e) => setJumlah(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              {selectedProduct && (
                <div className="p-3 bg-nexatech-secondary-bg border border-nexatech-border rounded-md text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-nexatech-text-muted">Stok Sistem Saat Ini:</span>
                    <span className="font-semibold">{selectedProduct.stok} unit</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-nexatech-text-muted">Selisih:</span>
                    <span className="font-semibold">
                      {tipeSelisih === 'tambah' ? `+${qtyInput}` : `-${qtyInput}`} unit
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-nexatech-border pt-1 mt-1">
                    <span className="text-nexatech-text-primary font-medium">Stok Akhir:</span>
                    <span
                      className={`font-bold ${
                        previewSesudah !== null && previewSesudah < 0
                          ? 'text-red-600'
                          : 'text-nexatech-text-primary'
                      }`}
                    >
                      {previewSesudah} unit
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1.5">
                  Alasan Penyesuaian
                </label>
                <textarea
                  rows={3}
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Jelaskan alasan penyesuaian stok..."
                  className="input-field text-sm"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full text-sm"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Penyesuaian & Update Stok'}
              </button>
            </form>
          </div>

          {/* Riwayat Penyesuaian Stok */}
          <div className="card lg:col-span-2">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-nexatech-text-primary">
                Riwayat Penyesuaian Stok
              </h2>
              <button onClick={fetchData} className="btn-secondary px-3 py-1.5 text-xs">
                Refresh
              </button>
            </div>

            {loading ? (
              <p className="text-nexatech-text-muted text-center py-12">Memuat riwayat...</p>
            ) : adjustments.length === 0 ? (
              <p className="text-nexatech-text-muted text-center py-12">
                Belum ada riwayat penyesuaian stok
              </p>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Produk</th>
                      <th>Jenis</th>
                      <th>Sebelum</th>
                      <th>Selisih</th>
                      <th>Sesudah</th>
                      <th>Alasan & Petugas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adjustments.map((adj) => (
                      <tr key={adj.id}>
                        <td className="text-xs whitespace-nowrap">
                          {new Date(adj.created_at).toLocaleDateString('id-ID')}
                        </td>
                        <td>
                          <p className="font-medium text-nexatech-text-primary">
                            {adj.products?.nama_produk || '-'}
                          </p>
                          <p className="text-xs font-mono text-nexatech-text-muted">
                            {adj.products?.sku || '-'}
                          </p>
                        </td>
                        <td className="text-xs font-medium">{adj.jenis_penyesuaian}</td>
                        <td>{adj.qty_sebelum}</td>
                        <td
                          className={`font-semibold ${
                            adj.qty_penyesuaian > 0
                              ? 'text-green-700'
                              : adj.qty_penyesuaian < 0
                              ? 'text-red-700'
                              : 'text-nexatech-text-secondary'
                          }`}
                        >
                          {adj.qty_penyesuaian > 0
                            ? `+${adj.qty_penyesuaian}`
                            : adj.qty_penyesuaian}
                        </td>
                        <td className="font-semibold text-nexatech-text-primary">
                          {adj.qty_sesudah}
                        </td>
                        <td className="text-xs max-w-xs">
                          <p>{adj.keterangan || '-'}</p>
                          <p className="text-nexatech-text-muted mt-0.5">
                            Oleh: {adj.users?.nama || '-'}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
