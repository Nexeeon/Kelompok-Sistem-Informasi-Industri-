'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface User {
  id: number;
  nama: string;
  role: string;
}

export default function PenggunaPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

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
  }, [router]);

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center"><p>Memuat...</p></div>;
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
        <h1 className="text-3xl font-bold mb-4">Manajemen Pengguna</h1>
        <div className="card">
          <p>Halaman Manajemen Pengguna (Dalam Pengembangan)</p>
        </div>
      </div>
    </div>
  );
}
