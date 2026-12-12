'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface User {
  id: number;
  nama: string;
  role: string;
}

export default function PenyesuaianPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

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
  }, [router]);

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center"><p>Memuat...</p></div>;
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
        <h1 className="text-3xl font-bold mb-4">Penyesuaian Stok</h1>
        <div className="card">
          <p>Halaman Penyesuaian Stok / Stock Opname (Dalam Pengembangan)</p>
        </div>
      </div>
    </div>
  );
}
