'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface Supplier {
  id: number;
  nama_supplier: string;
  pic: string;
  telepon: string;
  email: string;
  alamat: string;
  kategori_produk: string;
}

export default function PemasokPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [namaSupplier, setNamaSupplier] = useState('');
  const [pic, setPic] = useState('');
  const [telepon, setTelepon] = useState('');
  const [email, setEmail] = useState('');
  const [alamat, setAlamat] = useState('');
  const [kategoriProduk, setKategoriProduk] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    fetchSuppliers();
  }, [router]);

  const fetchSuppliers = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/suppliers');
      const result = await response.json();
      setSuppliers(result.suppliers || []);
    } catch (error) {
      console.error('Error fetching suppliers:', error);
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingSupplier(null);
    setNamaSupplier('');
    setPic('');
    setTelepon('');
    setEmail('');
    setAlamat('');
    setKategoriProduk('');
    setShowModal(true);
  };

  const openEditModal = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setNamaSupplier(supplier.nama_supplier || '');
    setPic(supplier.pic || '');
    setTelepon(supplier.telepon || '');
    setEmail(supplier.email || '');
    setAlamat(supplier.alamat || '');
    setKategoriProduk(supplier.kategori_produk || '');
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const payload = {
        ...(editingSupplier ? { id: editingSupplier.id } : {}),
        nama_supplier: namaSupplier,
        pic,
        telepon,
        email,
        alamat,
        kategori_produk: kategoriProduk,
      };

      const response = await fetch('/api/admin/suppliers', {
        method: editingSupplier ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (response.ok) {
        setShowModal(false);
        setFeedback({
          type: 'success',
          message: result.message || 'Data pemasok berhasil disimpan',
        });
        fetchSuppliers();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal menyimpan pemasok' });
      }
    } catch (error) {
      console.error('Error saving supplier:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (supplier: Supplier) => {
    if (!confirm(`Hapus pemasok "${supplier.nama_supplier}"?`)) return;
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/suppliers?id=${supplier.id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (response.ok) {
        setFeedback({ type: 'success', message: result.message || 'Pemasok berhasil dihapus' });
        fetchSuppliers();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal menghapus pemasok' });
      }
    } catch (error) {
      console.error('Error deleting supplier:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    }
  };

  if (!user) {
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

  const filteredSuppliers = suppliers.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.nama_supplier.toLowerCase().includes(q) ||
      (s.pic || '').toLowerCase().includes(q) ||
      (s.telepon || '').toLowerCase().includes(q) ||
      (s.kategori_produk || '').toLowerCase().includes(q) ||
      (s.alamat || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Data Pemasok (Suppliers)
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Kelola mitra pemasok resmi yang terhubung dengan pengadaan Purchase Order
            </p>
          </div>
          <button onClick={openAddModal} className="btn-primary">
            + Tambah Pemasok Baru
          </button>
        </div>

        {feedback && (
          <div
            className={`mb-6 p-4 rounded-md border text-sm flex items-center justify-between ${
              feedback.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="ml-4 font-bold">
              ×
            </button>
          </div>
        )}

        {/* Summary + Search */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Pemasok Terdaftar</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{suppliers.length}</p>
          </div>
          <div className="card md:col-span-2 flex items-center">
            <input
              type="text"
              placeholder="Cari nama pemasok, PIC, telepon, alamat, atau kategori..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field text-sm"
            />
          </div>
        </div>

        {/* Suppliers Table */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Daftar Pemasok
          </h2>

          {loading ? (
            <p className="text-nexatech-text-muted text-center py-12">Memuat data pemasok...</p>
          ) : filteredSuppliers.length === 0 ? (
            <p className="text-nexatech-text-muted text-center py-12">
              Belum ada data pemasok yang sesuai
            </p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Nama Pemasok</th>
                    <th>Kontak / PIC</th>
                    <th>No. Telepon</th>
                    <th>Email</th>
                    <th>Kategori Produk</th>
                    <th>Alamat</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSuppliers.map((sup) => (
                    <tr key={sup.id}>
                      <td className="font-semibold text-nexatech-text-primary">
                        {sup.nama_supplier}
                      </td>
                      <td>{sup.pic || '-'}</td>
                      <td className="whitespace-nowrap font-mono text-xs">
                        {sup.telepon || '-'}
                      </td>
                      <td className="text-xs">{sup.email || '-'}</td>
                      <td>{sup.kategori_produk || '-'}</td>
                      <td className="text-xs max-w-xs">{sup.alamat || '-'}</td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => openEditModal(sup)}
                            className="text-xs px-2.5 py-1 border border-nexatech-border rounded hover:bg-gray-50"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(sup)}
                            className="text-xs text-red-600 hover:text-red-700 px-2 py-1"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal Add / Edit Supplier */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full mx-4 border border-nexatech-border max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-xl font-bold text-nexatech-text-primary">
                {editingSupplier ? 'Edit Data Pemasok' : 'Tambah Pemasok Baru'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Nama Pemasok
                </label>
                <input
                  type="text"
                  value={namaSupplier}
                  onChange={(e) => setNamaSupplier(e.target.value)}
                  placeholder="Contoh: PT Distributor Elektronik Nusantara"
                  className="input-field text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Kontak / PIC
                  </label>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    placeholder="Nama penanggung jawab"
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Nomor Telepon
                  </label>
                  <input
                    type="text"
                    value={telepon}
                    onChange={(e) => setTelepon(e.target.value)}
                    placeholder="021-5550-XXXX"
                    className="input-field text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sales@supplier.co.id"
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Kategori Produk
                  </label>
                  <input
                    type="text"
                    value={kategoriProduk}
                    onChange={(e) => setKategoriProduk(e.target.value)}
                    placeholder="Laptop, Monitor, Komponen"
                    className="input-field text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Alamat Lengkap
                </label>
                <textarea
                  rows={3}
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Alamat gudang / kantor pemasok"
                  className="input-field text-sm"
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Pemasok'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
