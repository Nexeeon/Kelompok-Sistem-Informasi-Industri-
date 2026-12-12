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
    <div className="flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Data Produk (SKU)
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Master data produk elektronik
            </p>
          </div>
          <button className="btn-primary">
            + Tambah Produk
          </button>
        </div>

        {/* Search Bar */}
        <div className="card mb-6">
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="Cari produk berdasarkan nama atau SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              className="input-field flex-1"
            />
            <button onClick={handleSearch} className="btn-primary">
              🔍 Cari
            </button>
            <button onClick={() => { setSearchQuery(''); fetchProducts(); }} className="btn-secondary">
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
              {new Set(products.map(p => p.kategori)).size}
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
              {products.filter(p => p.stok <= p.stok_minimum).length}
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
                    <th>Harga</th>
                    <th>Stok</th>
                    <th>Min. Stok</th>
                    <th>Lokasi</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="font-medium font-mono text-sm">{product.sku}</td>
                      <td>{product.nama_produk}</td>
                      <td>{product.kategori}</td>
                      <td className="font-semibold">
                        Rp {product.harga.toLocaleString('id-ID')}
                      </td>
                      <td className="font-semibold">{product.stok} unit</td>
                      <td>{product.stok_minimum} unit</td>
                      <td className="font-mono text-sm">{product.lokasi_rak}</td>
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
                          <button className="text-xs text-nexatech-text-secondary hover:text-nexatech-text-primary">
                            Edit
                          </button>
                          <button className="text-xs text-red-600 hover:text-red-700">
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
    </div>
  );
}
