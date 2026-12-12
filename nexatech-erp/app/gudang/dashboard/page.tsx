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

interface PackingOrder {
  id: number;
  no_pesanan: string;
  nama_produk: string;
  lokasi_rak: string;
  qty: number;
}

interface IncomingRestock {
  id: number;
  no_po: string;
  nama_supplier: string;
  nama_produk: string;
  qty: number;
  product_id: number;
}

interface CriticalStock {
  id: number;
  nama_produk: string;
  stok: number;
  stok_minimum: number;
  kategori: string;
}

interface DashboardData {
  antreanPacking: number;
  kedatanganBarang: number;
  stokKritis: number;
  totalUnitGudang: number;
  packingOrders: PackingOrder[];
  incomingRestocks: IncomingRestock[];
  criticalStocks: CriticalStock[];
}

export default function GudangDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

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
    fetchDashboardData();
  }, [router]);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/gudang/dashboard');
      const data = await response.json();
      setData(data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleProcessPacking = async (orderId: number) => {
    try {
      const response = await fetch('/api/gudang/process-packing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, userId: user?.id }),
      });

      if (response.ok) {
        alert('Packing berhasil diproses dan stok telah diperbarui');
        fetchDashboardData();
      }
    } catch (error) {
      console.error('Error processing packing:', error);
    }
  };

  const handleVerifyArrival = async (restockId: number, productId: number, qty: number) => {
    try {
      const response = await fetch('/api/gudang/verify-arrival', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restockId, productId, qty, userId: user?.id }),
      });

      if (response.ok) {
        alert('Kedatangan barang berhasil diverifikasi dan stok telah ditambahkan');
        fetchDashboardData();
      }
    } catch (error) {
      console.error('Error verifying arrival:', error);
    }
  };

  if (loading || !user || !data) {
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
    <div className="flex">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />
      
      <div className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Dashboard Staf Gudang
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Selamat datang, {user.nama}
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KPICard
            title="Antrean Perlu Packing"
            value={data.antreanPacking}
          />
          <KPICard
            title="Kedatangan Barang Restock"
            value={data.kedatanganBarang}
          />
          <KPICard
            title="Stok Terbatas / Kritis"
            value={data.stokKritis}
          />
          <KPICard
            title="Total Unit Barang di Gudang"
            value={data.totalUnitGudang.toLocaleString('id-ID')}
          />
        </div>

        {/* Tabel Antrean Picking & Packing */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Antrean Picking & Packing
          </h2>

          {data.packingOrders.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Tidak ada pesanan yang perlu diproses
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. Pesanan</th>
                    <th>Nama Produk</th>
                    <th>Lokasi Rak / Bin</th>
                    <th>Qty</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.packingOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-medium">{order.no_pesanan}</td>
                      <td>{order.nama_produk}</td>
                      <td className="font-semibold">{order.lokasi_rak}</td>
                      <td>{order.qty} unit</td>
                      <td>
                        <button
                          onClick={() => handleProcessPacking(order.id)}
                          className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                        >
                          Proses Packing & Update Stok
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Tabel Verifikasi Kedatangan Barang */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Verifikasi Kedatangan Barang (Restock)
          </h2>

          {data.incomingRestocks.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Tidak ada barang yang perlu diverifikasi
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>No. PO</th>
                    <th>Pemasok</th>
                    <th>Barang</th>
                    <th>Qty</th>
                    <th>Status Pembayaran</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.incomingRestocks.map((restock) => (
                    <tr key={restock.id}>
                      <td className="font-medium">{restock.no_po}</td>
                      <td>{restock.nama_supplier}</td>
                      <td>{restock.nama_produk}</td>
                      <td>{restock.qty} unit</td>
                      <td>
                        <StatusBadge status="Lunas" />
                      </td>
                      <td>
                        <button
                          onClick={() =>
                            handleVerifyArrival(restock.id, restock.product_id, restock.qty)
                          }
                          className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                        >
                          Verifikasi Kedatangan & Tambah Stok
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Panel Peringatan Stok Terbatas */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Peringatan Stok Terbatas
          </h2>

          {data.criticalStocks.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-8">
              Semua produk memiliki stok yang cukup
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
                  {data.criticalStocks.map((product) => (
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
                          onClick={() =>
                            alert('Permintaan restock telah dikirim ke Admin (simulasi)')
                          }
                          className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                        >
                          Ajukan Restock ke Admin
                        </button>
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
