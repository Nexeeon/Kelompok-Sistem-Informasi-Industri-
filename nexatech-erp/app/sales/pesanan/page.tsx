'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface User {
  id: number;
  nama: string;
  role: string;
}

export default function PesananPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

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
        <h1 className="text-3xl font-bold mb-4">Pesanan Penjualan</h1>
        <div className="card">
          <p>Halaman Pesanan Penjualan (Dalam Pengembangan)</p>
        </div>
      </div>
    </div>
  );
}
