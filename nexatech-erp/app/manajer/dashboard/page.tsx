'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import KPICard from '@/components/KPICard';
import StatusBadge from '@/components/StatusBadge';
import ManagerAuthorizeModal, {
  AuthorizeOrderTarget,
} from '@/components/ManagerAuthorizeModal';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasPermission } from '@/lib/permissions';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

interface RestockOrder {
  id: number;
  no_po: string;
  nama_supplier: string;
  nama_produk: string;
  qty: number;
  total_biaya: number;
  status_pembayaran: string;
  latest_invoice?: {
    id: number;
    invoice_number: string;
    status: string;
  } | null;
}

interface MonthlyPoint {
  bulan: string;
  penjualan: number;
  pembelian: number;
}

interface DashboardData {
  totalPenjualanBulanIni: number;
  totalPesananSelesai: number;
  menungguVerifikasi: number;
  produkStokKritis: number;
  restockOrders: RestockOrder[];
  monthlyChart: MonthlyPoint[];
}

export default function ManajerDashboard() {
  const router = useRouter();
  const { user } = useAuthSession();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [modalState, setModalState] = useState<{
    order: AuthorizeOrderTarget;
    mode: 'authorize' | 'reject';
  } | null>(null);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/manajer/dashboard', { cache: 'no-store' });
      const result = await response.json();
      setData(result);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && hasPermission(user, 'dashboard.manajer')) {
      fetchDashboardData();
    } else if (user) {
      setLoading(false);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-nexatech-text-muted">Memuat...</p>
      </div>
    );
  }

  const canAuthorize = hasPermission(user, 'approval.restock');

  return (
    <AppShell user={user} requiredAny={['dashboard.manajer']}>
      {loading || !data ? (
        <div className="py-12 text-center">
          <p className="text-nexatech-text-muted">Memuat...</p>
        </div>
      ) : (
        <>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-nexatech-text-primary">
                Dashboard Manajer
              </h1>
              <p className="text-nexatech-text-secondary mt-2">
                Selamat datang, {user.nama}
              </p>
            </div>
            {hasPermission(user, 'approval.pembayaran') && (
              <button
                onClick={() => router.push('/manajer/invoice')}
                className="btn-secondary text-sm"
              >
                Kelola Invoice &amp; Konfirmasi Lunas
              </button>
            )}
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

          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <KPICard
              title="Total Penjualan Bulan Ini"
              value={`Rp ${data.totalPenjualanBulanIni.toLocaleString('id-ID')}`}
            />
            <KPICard
              title="Total Pesanan Selesai"
              value={data.totalPesananSelesai}
            />
            <KPICard
              title="Menunggu Otorisasi & Invoice"
              value={data.menungguVerifikasi}
              subtitle="Purchase Order"
            />
            <KPICard
              title="Produk Stok Kritis"
              value={data.produkStokKritis}
              subtitle="Perlu segera direstock"
            />
          </div>

          {/* Antrean Verifikasi & Pembayaran */}
          <div className="card mb-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-nexatech-text-primary">
                Antrean Otorisasi &amp; Penerbitan Invoice Restock
              </h2>
              <button
                onClick={() => router.push('/manajer/verifikasi')}
                className="text-sm font-medium text-nexatech-text-primary hover:underline"
              >
                Lihat Semua →
              </button>
            </div>

            {data.restockOrders.length === 0 ? (
              <p className="text-nexatech-text-muted text-center py-8">
                Tidak ada pengajuan restock yang menunggu otorisasi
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
                      <th>Total Tagihan</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.restockOrders.map((order) => (
                      <tr key={order.id}>
                        <td className="font-medium">{order.no_po}</td>
                        <td>{order.nama_supplier}</td>
                        <td>{order.nama_produk}</td>
                        <td>{order.qty} unit</td>
                        <td className="font-semibold">
                          Rp {order.total_biaya.toLocaleString('id-ID')}
                        </td>
                        <td>
                          {order.latest_invoice ? (
                            <div className="space-y-1">
                              <StatusBadge status={order.latest_invoice.status} />
                              <p className="text-[11px] font-mono text-nexatech-text-muted">
                                {order.latest_invoice.invoice_number}
                              </p>
                            </div>
                          ) : (
                            <StatusBadge status={order.status_pembayaran} />
                          )}
                        </td>
                        <td>
                          {order.status_pembayaran === 'Menunggu' &&
                          !order.latest_invoice &&
                          canAuthorize ? (
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => setModalState({ order, mode: 'authorize' })}
                                className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover whitespace-nowrap"
                              >
                                Setujui &amp; Terbitkan Invoice
                              </button>
                              <button
                                onClick={() => setModalState({ order, mode: 'reject' })}
                                className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50"
                              >
                                Tolak
                              </button>
                            </div>
                          ) : order.latest_invoice ? (
                            <button
                              onClick={() => router.push('/manajer/invoice')}
                              className="px-3 py-1.5 text-xs border border-neutral-900 text-neutral-900 rounded hover:bg-neutral-100 whitespace-nowrap"
                            >
                              Lihat Invoice
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Grafik Penjualan vs Pembelian Bulanan */}
          <div className="card">
            <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
              Rekap Penjualan &amp; Pembelian Bulanan (6 Bulan Terakhir)
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyChart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="bulan" tick={{ fontSize: 12, fill: '#4B5563' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#4B5563' }}
                    tickFormatter={(v) => `Rp ${(Number(v) / 1000000).toFixed(0)}jt`}
                  />
                  <Tooltip
                    formatter={(value: number) => `Rp ${Number(value).toLocaleString('id-ID')}`}
                  />
                  <Legend />
                  <Bar dataKey="penjualan" name="Penjualan" fill="#111827" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pembelian" name="Pembelian (PO)" fill="#9CA3AF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <ManagerAuthorizeModal
            order={modalState?.order || null}
            mode={modalState?.mode || 'authorize'}
            managerName={user.nama}
            onClose={() => setModalState(null)}
            onSuccess={(msg) => {
              setModalState(null);
              setFeedback({ type: 'success', message: msg });
              fetchDashboardData();
            }}
          />
        </>
      )}
    </AppShell>
  );
}
