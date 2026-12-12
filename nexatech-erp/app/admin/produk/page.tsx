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

interface Product {
  id: number;
  sku: string;
  nama_produk: string;
  kategori: string;
  harga: number;
  harga_beli?: number;
  harga_jual?: number;
  stok: number;
  stok_minimum: number;
  lokasi_rak: string;
}

export default function ProdukPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal state for Add / Edit Product
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [sku, setSku] = useState('');
  const [namaProduk, setNamaProduk] = useState('');
  const [kategori, setKategori] = useState('Laptop');
  const [hargaBeli, setHargaBeli] = useState('');
  const [hargaJual, setHargaJual] = useState('');
  const [stok, setStok] = useState('0');
  const [stokMinimum, setStokMinimum] = useState('5');
  const [lokasiRak, setLokasiRak] = useState('');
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
    fetchProducts();
  }, [router]);

  const fetchProducts = async (search?: string) => {
    try {
      const url = search
        ? `/api/products?search=${encodeURIComponent(search)}`
        : '/api/products';
      const response = await fetch(url);
      const data = await response.json();
      setProducts(data.products || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchProducts(searchQuery);
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setSku('');
    setNamaProduk('');
    setKategori('Laptop');
    setHargaBeli('');
    setHargaJual('');
    setStok('0');
    setStokMinimum('5');
    setLokasiRak('');
    setShowModal(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setSku(product.sku);
    setNamaProduk(product.nama_produk);
    setKategori(product.kategori);
    setHargaBeli(String(product.harga_beli ?? Math.round(product.harga * 0.7)));
    setHargaJual(String(product.harga_jual ?? product.harga));
    setStok(String(product.stok));
    setStokMinimum(String(product.stok_minimum));
    setLokasiRak(product.lokasi_rak || '');
    setShowModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const payload = {
        ...(editingProduct ? { id: editingProduct.id } : {}),
        sku,
        nama_produk: namaProduk,
        kategori,
        harga_beli: Number(hargaBeli),
        harga_jual: Number(hargaJual),
        harga: Number(hargaJual),
        stok: Number(stok),
        stok_minimum: Number(stokMinimum),
        lokasi_rak: lokasiRak,
      };

      const response = await fetch('/api/products', {
        method: editingProduct ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (response.ok) {
        setShowModal(false);
        setFeedback({
          type: 'success',
          message: editingProduct ? 'Produk berhasil diperbarui' : 'Produk baru berhasil ditambahkan',
        });
        fetchProducts(searchQuery);
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal menyimpan produk' });
      }
    } catch (error) {
      console.error('Error saving product:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!confirm(`Yakin ingin menghapus produk "${product.nama_produk}" (${product.sku})?`)) return;
    setFeedback(null);

    try {
      const response = await fetch(`/api/products?id=${product.id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Produk berhasil dihapus' });
        fetchProducts(searchQuery);
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal menghapus produk' });
      }
    } catch (error) {
      console.error('Error deleting product:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    }
  };

  if (loading || !user) {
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

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Data Produk (SKU)
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Master data produk elektronik, harga beli/jual, stok, dan lokasi rak
            </p>
          </div>
          <button onClick={openAddModal} className="btn-primary">
            + Tambah Produk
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

        {/* Search Bar */}
        <div className="card mb-6">
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="Cari produk berdasarkan nama atau SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="input-field flex-1"
            />
            <button onClick={handleSearch} className="btn-primary">
              Cari
            </button>
            <button
              onClick={() => {
                setSearchQuery('');
                fetchProducts();
              }}
              className="btn-secondary"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Produk</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{products.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Kategori</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {new Set(products.map((p) => p.kategori)).size}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Stok</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {products.reduce((sum, p) => sum + p.stok, 0).toLocaleString('id-ID')}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Stok Kritis</p>
            <p className="text-3xl font-bold text-red-600">
              {products.filter((p) => p.stok <= p.stok_minimum).length}
            </p>
          </div>
        </div>

        {/* Products Table */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Daftar Produk
          </h2>

          {products.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Tidak ada produk ditemukan
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Nama Produk</th>
                    <th>Kategori</th>
                    <th>Harga Beli</th>
                    <th>Harga Jual</th>
                    <th>Stok</th>
                    <th>Lokasi</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="font-medium font-mono text-sm whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td>{product.nama_produk}</td>
                      <td>{product.kategori}</td>
                      <td className="text-xs whitespace-nowrap">
                        Rp {(product.harga_beli ?? Math.round(product.harga * 0.7)).toLocaleString('id-ID')}
                      </td>
                      <td className="font-semibold whitespace-nowrap">
                        Rp {(product.harga_jual ?? product.harga).toLocaleString('id-ID')}
                      </td>
                      <td className="font-semibold whitespace-nowrap">
                        {product.stok} unit
                        <span className="text-xs text-nexatech-text-muted font-normal ml-1">
                          (min: {product.stok_minimum})
                        </span>
                      </td>
                      <td className="font-mono text-sm">{product.lokasi_rak || '-'}</td>
                      <td>
                        {product.stok > product.stok_minimum ? (
                          <StatusBadge status="Tersedia" />
                        ) : product.stok > 0 ? (
                          <StatusBadge status="Terbatas" />
                        ) : (
                          <StatusBadge status="Habis" />
                        )}
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => openEditModal(product)}
                            className="text-xs px-2.5 py-1 border border-nexatech-border rounded hover:bg-gray-50"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(product)}
                            className="text-xs text-red-600 hover:text-red-700 px-2 py-1"
                          >
                            Hapus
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

      {/* Modal Add / Edit Product */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full mx-4 border border-nexatech-border max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-xl font-bold text-nexatech-text-primary">
                {editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    SKU / Kode Produk
                  </label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Contoh: LAP-AS-009"
                    className="input-field text-sm font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Kategori
                  </label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="input-field bg-white text-sm"
                  >
                    <option value="Laptop">Laptop</option>
                    <option value="Monitor">Monitor</option>
                    <option value="Printer">Printer</option>
                    <option value="Jaringan">Jaringan</option>
                    <option value="Komponen">Komponen</option>
                    <option value="Aksesori">Aksesori</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  value={namaProduk}
                  onChange={(e) => setNamaProduk(e.target.value)}
                  placeholder="Contoh: Laptop ASUS ROG Zephyrus G14"
                  className="input-field text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Harga Beli (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={hargaBeli}
                    onChange={(e) => setHargaBeli(e.target.value)}
                    placeholder="5000000"
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Harga Jual (Rp)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={hargaJual}
                    onChange={(e) => setHargaJual(e.target.value)}
                    placeholder="7500000"
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    {editingProduct ? 'Stok' : 'Stok Awal'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={stok}
                    onChange={(e) => setStok(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Stok Minimum
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={stokMinimum}
                    onChange={(e) => setStokMinimum(e.target.value)}
                    className="input-field text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Lokasi Rak
                  </label>
                  <input
                    type="text"
                    value={lokasiRak}
                    onChange={(e) => setLokasiRak(e.target.value)}
                    placeholder="Rak A-03"
                    className="input-field text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1"
                >
                  {submitting ? 'Menyimpan...' : editingProduct ? 'Simpan Perubahan' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
