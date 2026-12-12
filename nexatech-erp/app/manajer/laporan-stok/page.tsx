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

export default function LaporanStokPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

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
    fetchProducts();
  }, [router]);

  const fetchProducts = async () => {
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
    { label: 'Dashboard', path: '/manajer/dashboard' },
    { label: 'Verifikasi & Pembayaran', path: '/manajer/verifikasi' },
    { label: 'Laporan Penjualan', path: '/manajer/laporan-penjualan' },
    { label: 'Laporan Stok & Gudang', path: '/manajer/laporan-stok' },
    { label: 'Rekap Bulanan', path: '/manajer/rekap-bulanan' },
  ];

  const totalStok = products.reduce((sum, p) => sum + p.stok, 0);
  const stokKritis = products.filter(p => p.stok <= p.stok_minimum).length;
  const totalLokasiRak = new Set(products.map(p => p.lokasi_rak || 'Belum diatur')).size;

  return (
    <div className="flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Laporan Stok & Gudang
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Monitoring persediaan barang dan kondisi gudang
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Produk</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{products.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Unit Stok</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">
              {totalStok.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Stok Kritis</p>
            <p className="text-3xl font-bold text-red-600">{stokKritis}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Lokasi Gudang</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{totalLokasiRak} Rak</p>
          </div>
        </div>

        {/* All Products Table */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Daftar Stok Produk
          </h2>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Nama Produk</th>
                  <th>Kategori</th>
                  <th>Stok</th>
                  <th>Min. Stok</th>
                  <th>Lokasi</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td className="font-medium">{product.sku}</td>
                    <td>{product.nama_produk}</td>
                    <td>{product.kategori}</td>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
