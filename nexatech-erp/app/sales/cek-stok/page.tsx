'use client';

import { useEffect, useState, useCallback } from 'react';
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
  stok: number;
  harga: number;
  kategori: string;
  lokasi_rak: string;
}

export default function CekStokPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      router.push('/');
      return;
    }

    const parsedUser = JSON.parse(userData);
    if (parsedUser.role !== 'sales') {
      router.push('/');
      return;
    }

    setUser(parsedUser);
  }, [router]);

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/products?search=${encodeURIComponent(searchQuery)}`);
      const data = await response.json();
      setSearchResults(data.products || []);
    } catch (error) {
      console.error('Error searching products:', error);
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, handleSearch]);

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center"><p>Memuat...</p></div>;
  }

  const menuItems = [
    { label: 'Dashboard', path: '/sales/dashboard' },
    { label: 'Pesanan Penjualan', path: '/sales/pesanan' },
    { label: 'Data Pelanggan', path: '/sales/pelanggan' },
    { label: 'Cek Ketersediaan Stok', path: '/sales/cek-stok' },
  ];

  return (
    <div className="flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Cek Ketersediaan Stok
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Cari dan cek stok produk real-time
          </p>
        </div>

        {/* Search Box */}
        <div className="card mb-8">
          <label className="block text-sm font-medium text-nexatech-text-primary mb-2">
            Cari Produk
          </label>
          <input
            type="text"
            placeholder="Ketik nama produk atau kode SKU..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field"
            autoFocus
          />
          {loading && (
            <p className="text-sm text-nexatech-text-muted mt-2">Mencari...</p>
          )}
        </div>

        {/* Search Results */}
        {searchResults.length > 0 && (
          <div className="card">
            <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
              Hasil Pencarian ({searchResults.length})
            </h2>
            
            <div className="space-y-4">
              {searchResults.map((product) => (
                <div
                  key={product.id}
                  className="border border-nexatech-border rounded-lg p-4 hover:bg-nexatech-secondary-bg transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-nexatech-text-primary">
                          {product.nama_produk}
                        </h3>
                        {product.stok > 10 ? (
                          <StatusBadge status="Tersedia" />
                        ) : product.stok > 0 ? (
                          <StatusBadge status="Terbatas" />
                        ) : (
                          <StatusBadge status="Habis" />
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                        <p className="text-nexatech-text-secondary">
                          <span className="font-medium">SKU:</span> {product.sku}
                        </p>
                        <p className="text-nexatech-text-secondary">
                          <span className="font-medium">Kategori:</span> {product.kategori}
                        </p>
                        <p className="text-nexatech-text-secondary">
                          <span className="font-medium">Harga:</span> Rp {product.harga.toLocaleString('id-ID')}
                        </p>
                        <p className="text-nexatech-text-secondary">
                          <span className="font-medium">Lokasi:</span> {product.lokasi_rak}
                        </p>
                      </div>
                    </div>
                    <div className="text-right ml-6">
                      <p className="text-sm text-nexatech-text-muted mb-1">Stok Tersedia</p>
                      <p className="text-3xl font-bold text-nexatech-text-primary">
                        {product.stok}
                      </p>
                      <p className="text-xs text-nexatech-text-muted">unit</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && searchQuery && searchResults.length === 0 && (
          <div className="card text-center py-12">
            <p className="text-nexatech-text-muted">
              Tidak ada produk ditemukan untuk &quot;{searchQuery}&quot;
            </p>
          </div>
        )}

        {!searchQuery && (
          <div className="card text-center py-12">
            <p className="text-nexatech-text-muted">
              Ketik nama produk atau SKU untuk mulai mencari
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
