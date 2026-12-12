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
  stok: number;
  stok_minimum: number;
  lokasi_rak: string;
}

export default function StokPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKategori, setFilterKategori] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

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
    fetchProducts();
  }, [router]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/products');
      const data = await response.json();
      setProducts(data.products || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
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
    { label: 'Dashboard', path: '/gudang/dashboard' },
    { label: 'Antrean Packing', path: '/gudang/packing' },
    { label: 'Verifikasi Barang Masuk', path: '/gudang/barang-masuk' },
    { label: 'Data Stok & Lokasi Rak', path: '/gudang/stok' },
    { label: 'Penyesuaian Stok', path: '/gudang/penyesuaian' },
  ];

  const categories = Array.from(new Set(products.map((p) => p.kategori))).sort();
  const rackCount = new Set(products.map((p) => p.lokasi_rak || 'Belum diatur')).size;

  const getStockStatus = (p: Product) => {
    if (p.stok <= 0) return 'Habis';
    if (p.stok <= p.stok_minimum) return 'Terbatas';
    return 'Tersedia';
  };

  const filteredProducts = products.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.sku.toLowerCase().includes(q) ||
      p.nama_produk.toLowerCase().includes(q) ||
      (p.lokasi_rak || '').toLowerCase().includes(q);
    const matchKategori = !filterKategori || p.kategori === filterKategori;
    const status = getStockStatus(p);
    const matchStatus = !filterStatus || status === filterStatus;
    return matchSearch && matchKategori && matchStatus;
  });

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Data Stok & Lokasi Rak
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Daftar terstruktur stok barang dan lokasi rak penyimpanan di gudang
            </p>
          </div>
          <button onClick={fetchProducts} className="btn-secondary">
            Refresh Data
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Lokasi Rak</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{rackCount}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Produk (SKU)</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{products.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Unit</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {products.reduce((sum, p) => sum + p.stok, 0).toLocaleString('id-ID')}
            </p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="card mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-nexatech-text-secondary mb-1.5">
                Cari SKU, Nama Produk, atau Lokasi Rak
              </label>
              <input
                type="text"
                placeholder="Ketik SKU, nama produk, atau rak (misal: Rak A-01)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-field text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-nexatech-text-secondary mb-1.5">
                Filter Kategori
              </label>
              <select
                value={filterKategori}
                onChange={(e) => setFilterKategori(e.target.value)}
                className="input-field bg-white text-sm"
              >
                <option value="">Semua Kategori</option>
                {categories.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-nexatech-text-secondary mb-1.5">
                Filter Status Stok
              </label>
              <div className="flex gap-2">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="input-field bg-white text-sm"
                >
                  <option value="">Semua Status</option>
                  <option value="Tersedia">Tersedia</option>
                  <option value="Terbatas">Terbatas</option>
                  <option value="Habis">Habis</option>
                </select>
                {(searchQuery || filterKategori || filterStatus) && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setFilterKategori('');
                      setFilterStatus('');
                    }}
                    className="btn-secondary px-3 py-2 text-xs"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Structured Stock Table */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-nexatech-text-primary">
              Tabel Stok & Lokasi Gudang
            </h2>
            <span className="text-xs text-nexatech-text-muted">
              Menampilkan {filteredProducts.length} dari {products.length} produk
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-12">
              Tidak ada produk yang sesuai dengan filter pencarian
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Kode/SKU Produk</th>
                    <th>Nama Produk</th>
                    <th>Kategori</th>
                    <th>Jumlah Stok</th>
                    <th>Lokasi Rak/Gudang</th>
                    <th>Status Stok</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => {
                    const status = getStockStatus(product);
                    return (
                      <tr key={product.id}>
                        <td className="font-mono text-sm font-medium text-nexatech-text-primary whitespace-nowrap">
                          {product.sku}
                        </td>
                        <td className="font-medium text-nexatech-text-primary">
                          {product.nama_produk}
                        </td>
                        <td>{product.kategori}</td>
                        <td>
                          <span className="font-semibold text-nexatech-text-primary">
                            {product.stok} unit
                          </span>
                          <span className="text-xs text-nexatech-text-muted ml-2">
                            (min: {product.stok_minimum})
                          </span>
                        </td>
                        <td className="font-mono text-sm font-semibold">
                          {product.lokasi_rak || '-'}
                        </td>
                        <td>
                          <StatusBadge status={status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
