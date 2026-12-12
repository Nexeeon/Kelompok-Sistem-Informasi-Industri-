'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import KPICard from '@/components/KPICard';
import StatusBadge from '@/components/StatusBadge';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface RestockRequest {
  id: number;
  nama_produk: string;
  stok: number;
  stok_minimum: number;
  kategori: string;
}

interface PurchaseOrder {
  id: number;
  no_po: string;
  nama_supplier: string;
  nama_produk: string;
  status_pembayaran: string;
  status_pengiriman: string;
}

interface DashboardData {
  permintaanRestock: number;
  menungguPembayaran: number;
  barangDalamPengiriman: number;
  totalProdukAktif: number;
  restockRequests: RestockRequest[];
  purchaseOrders: PurchaseOrder[];
}

export default function AdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showRestockModal, setShowRestockModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<RestockRequest | null>(null);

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
    fetchDashboardData();
  }, [router]);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/admin/dashboard');
      const data = await response.json();
      setData(data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePO = (product: RestockRequest) => {
    setSelectedProduct(product);
    setShowRestockModal(true);
  };

  if (loading || !user || !data) {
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
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Dashboard Admin
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Selamat datang, {user.nama}
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KPICard
            title="Permintaan Restock dari Gudang"
            value={data.permintaanRestock}
          />
          <KPICard
            title="Menunggu Pembayaran Manajer"
            value={data.menungguPembayaran}
          />
          <KPICard
            title="Barang dalam Pengiriman"
            value={data.barangDalamPengiriman}
          />
          <KPICard
            title="Total Produk Aktif"
            value={data.totalProdukAktif}
          />
        </div>

        {/* Panel Permintaan Stok Terbatas */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Permintaan Stok Terbatas dari Gudang
          </h2>

          {data.restockRequests.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Tidak ada produk yang memerlukan restock
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Kategori</th>
                    <th>Stok Saat Ini</th>
                    <th>Stok Minimum</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.restockRequests.map((product) => (
                    <tr key={product.id}>
                      <td className="font-medium">{product.nama_produk}</td>
                      <td>{product.kategori}</td>
                      <td>{product.stok} unit</td>
                      <td>{product.stok_minimum} unit</td>
                      <td>
                        <StatusBadge status="Stok Kritis" />
                      </td>
                      <td>
                        <button
                          onClick={() => handleCreatePO(product)}
                          className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                        >
                          + Buat Pesanan Pemasok
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Tabel Monitoring Pengadaan */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Monitoring Pengadaan ke Pemasok
          </h2>

          {data.purchaseOrders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Belum ada purchase order
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. PO</th>
                    <th>Pemasok</th>
                    <th>Produk</th>
                    <th>Status Manajer</th>
                    <th>Status Pengiriman</th>
                  </tr>
                </thead>
                <tbody>
                  {data.purchaseOrders.map((po) => (
                    <tr key={po.id}>
                      <td className="font-medium">{po.no_po}</td>
                      <td>{po.nama_supplier}</td>
                      <td>{po.nama_produk}</td>
                      <td>
                        <StatusBadge status={po.status_pembayaran} />
                      </td>
                      <td>
                        <StatusBadge status={po.status_pengiriman} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal Create PO (Simplified) */}
      {showRestockModal && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-semibold mb-4">Buat Purchase Order</h3>
            <p className="text-sm text-nexatech-text-secondary mb-4">
              Produk: {selectedProduct.nama_produk}
            </p>
            <p className="text-xs text-nexatech-text-muted mb-6">
              Fitur lengkap formulir PO akan tersedia pada implementasi final
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowRestockModal(false)}
                className="btn-secondary flex-1"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  setShowRestockModal(false);
                  alert('PO berhasil dibuat (simulasi)');
                }}
                className="btn-primary flex-1"
              >
                Buat PO
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
