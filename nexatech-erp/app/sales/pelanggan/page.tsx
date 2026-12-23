'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuthSession } from '@/lib/useAuthSession';
import { hasAnyPermission } from '@/lib/permissions';

interface Customer {
  id: number;
  nama_pelanggan: string;
  telepon: string;
  email: string;
  alamat: string;
}

export default function PelangganPage() {
  const { user } = useAuthSession();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (user && hasAnyPermission(user, ['sales.orders', 'admin.master_pelanggan'])) {
      fetchCustomers();
    } else if (user) {
      setLoading(false);
    }
  }, [user]);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/sales/customers');
      const d = await r.json();
      if (d.success) setCustomers(d.customers || []);
    } catch (e) {
      console.error('Error:', e);
    } finally {
      setLoading(false);
    }
  };

  if (!user) return <div className="min-h-screen flex items-center justify-center"><p>Memuat...</p></div>;

  const filtered = customers.filter(c =>
    c.nama_pelanggan.toLowerCase().includes(search.toLowerCase()) ||
    c.telepon.includes(search) ||
    c.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell user={user} requiredAny={['sales.orders', 'admin.master_pelanggan']}>
      <div className="mb-8">
          <h1 className="text-3xl font-bold text-nexatech-text">Data Pelanggan</h1>
          <p className="text-nexatech-text-muted mt-2">Kelola data pelanggan dan riwayat transaksi</p>
        </div>

        <div className="card mb-6">
          <input
            type="text"
            placeholder="Cari berdasarkan nama, telepon, atau email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input w-full"
          />
        </div>

        {loading ? (
          <div className="card text-center py-12"><p className="text-nexatech-text-muted">Memuat data pelanggan...</p></div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-12"><p className="text-nexatech-text-muted">Belum ada data pelanggan</p></div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-nexatech-border">
                  <th className="text-left py-3 px-4">Nama</th>
                  <th className="text-left py-3 px-4">Telepon</th>
                  <th className="text-left py-3 px-4">Email</th>
                  <th className="text-left py-3 px-4">Alamat</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b border-nexatech-border hover:bg-nexatech-secondary-bg">
                    <td className="py-3 px-4 font-medium">{c.nama_pelanggan}</td>
                    <td className="py-3 px-4 text-nexatech-text-secondary">{c.telepon}</td>
                    <td className="py-3 px-4 text-nexatech-text-secondary">{c.email}</td>
                    <td className="py-3 px-4 text-nexatech-text-secondary text-sm">{c.alamat || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </AppShell>
  );
}
