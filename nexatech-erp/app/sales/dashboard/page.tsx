'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import KPICard from '@/components/KPICard';
import StatusBadge from '@/components/StatusBadge';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface SalesOrder {
  id: number;
  no_pesanan: string;
  nama_pelanggan: string;
  products: string;
  total_harga: number;
  status: string;
  tanggal: string;
}

interface Product {
  id: number;
  sku: string;
  nama_produk: string;
  stok: number;
  harga: number;
}

interface DashboardData {
  pesananHariIni: number;
  menungguProses: number;
  siapDikirim: number;
  dibatalkan: number;
  salesOrders: SalesOrder[];
}

export default function SalesDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);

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
    fetchDashboardData();
  }, [router]);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/sales/dashboard');
      const data = await response.json();
      setData(data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      const response = await fetch(`/api/sales/search-product?q=${encodeURIComponent(searchQuery)}`);
      const data = await response.json();
      setSearchResults(data.products || []);
    } catch (error) {
      console.error('Error searching products:', error);
    }
  }, [searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, handleSearch]);

  if (loading || !user || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const menuItems = [
    { label: 'Dashboard', path: '/sales/dashboard' },
    { label: '+ Buat Pesanan', path: '/sales/buat-pesanan' },
    { label: 'Pesanan Penjualan', path: '/sales/pesanan' },
    { label: 'Data Pelanggan', path: '/sales/pelanggan' },
    { label: 'Cek Ketersediaan Stok', path: '/sales/cek-stok' },
  ];

  return (
    <div className="flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Dashboard Staf Sales
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Selamat datang, {user.nama}
            </p>
          </div>
          <button
            onClick={() => router.push('/sales/buat-pesanan')}
            className="btn-primary"
          >
            + Buat Pesanan Penjualan
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KPICard
            title="Pesanan Hari Ini"
            value={data.pesananHariIni}
          />
          <KPICard
            title="Menunggu Proses Gudang"
            value={data.menungguProses}
          />
          <KPICard
            title="Siap Dikirim / Selesai"
            value={data.siapDikirim}
          />
          <KPICard
            title="Dibatalkan (Stok Kurang)"
            value={data.dibatalkan}
          />
        </div>

        {/* Widget Cek Cepat Stok */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-4">
            Cek Cepat Ketersediaan Stok
          </h2>
          <input
            type="text"
            placeholder="Cari berdasarkan nama barang atau kode SKU..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field mb-4"
          />
          
          {searchResults.length > 0 && (
            <div className="border border-nexatech-border rounded-md overflow-hidden">
              {searchResults.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between p-4 border-b border-nexatech-border last:border-b-0"
                >
                  <div>
                    <p className="font-medium text-nexatech-text-primary">
                      {product.nama_produk}
                    </p>
                    <p className="text-sm text-nexatech-text-muted">
                      SKU: {product.sku} | Rp {product.harga.toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">
                      Stok: {product.stok} unit
                    </p>
                    <StatusBadge
                      status={
                        product.stok > 10
                          ? 'Tersedia'
                          : product.stok > 0
                          ? 'Terbatas'
                          : 'Habis'
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tabel Pemantauan Pesanan */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Pemantauan Status Pesanan
          </h2>

          {data.salesOrders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Belum ada pesanan penjualan
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. Pesanan</th>
                    <th>Pelanggan</th>
                    <th>Produk</th>
                    <th>Total Harga</th>
                    <th>Tanggal</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.salesOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-medium">{order.no_pesanan}</td>
                      <td>{order.nama_pelanggan}</td>
                      <td className="text-sm">{order.products}</td>
                      <td className="font-semibold">
                        Rp {order.total_harga.toLocaleString('id-ID')}
                      </td>
                      <td className="text-sm">
                        {new Date(order.tanggal).toLocaleDateString('id-ID')}
                      </td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal Create Order (Simplified) */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-semibold mb-4">Buat Pesanan Penjualan</h3>
            <p className="text-sm text-nexatech-text-secondary mb-6">
              Formulir lengkap pembuatan pesanan dengan validasi stok otomatis
              akan tersedia pada implementasi final
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowCreateModal(false)}
                className="btn-secondary flex-1"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  alert('Pesanan berhasil dibuat (simulasi)');
                }}
                className="btn-primary flex-1"
              >
                Buat Pesanan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
