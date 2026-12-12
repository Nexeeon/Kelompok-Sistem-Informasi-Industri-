'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

interface User {
  id: number;
  nama: string;
  role: string;
}

interface SystemUser {
  id: number;
  nama: string;
  email: string;
  role: 'manajer' | 'admin' | 'sales' | 'gudang';
  status: 'active' | 'offline';
  created_at?: string;
}

export default function PenggunaPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Edit user modal
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'manajer' | 'admin' | 'sales' | 'gudang'>('sales');
  const [editStatus, setEditStatus] = useState<'active' | 'offline'>('active');
  const [editPassword, setEditPassword] = useState('');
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
    fetchUsers();
  }, [router]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/users');
      const result = await response.json();
      setUsers(result.users || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (target: SystemUser) => {
    const nextStatus: 'active' | 'offline' = target.status === 'active' ? 'offline' : 'active';
    setFeedback(null);

    try {
      const response = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: target.id, status: nextStatus }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({
          type: 'success',
          message: `Status ${target.nama} diubah menjadi ${nextStatus === 'active' ? 'Active' : 'Offline'}`,
        });
        fetchUsers();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal mengubah status pengguna' });
      }
    } catch (error) {
      console.error('Error toggling user status:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    }
  };

  const openEditModal = (target: SystemUser) => {
    setEditingUser(target);
    setEditNama(target.nama);
    setEditEmail(target.email);
    setEditRole(target.role);
    setEditStatus(target.status || 'active');
    setEditPassword('');
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setFeedback(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingUser.id,
          nama: editNama,
          email: editEmail,
          role: editRole,
          status: editStatus,
          password: editPassword.trim() || undefined,
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setEditingUser(null);
        setFeedback({ type: 'success', message: result.message || 'Data pengguna diperbarui' });
        fetchUsers();
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal memperbarui pengguna' });
      }
    } catch (error) {
      console.error('Error saving user:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan server' });
    } finally {
      setSubmitting(false);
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

  const roleLabels: Record<string, string> = {
    manajer: 'Manajer',
    admin: 'Admin',
    sales: 'Sales',
    gudang: 'Staff Gudang',
  };

  const activeCount = users.filter((u) => u.status === 'active').length;
  const offlineCount = users.filter((u) => u.status === 'offline').length;

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg">
      <Sidebar userName={user.nama} userRole={user.role} menuItems={menuItems} />

      <div className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-nexatech-text-primary">
              Manajemen Pengguna
            </h1>
            <p className="text-nexatech-text-secondary mt-2">
              Kelola akun pengguna sistem ERP NEXATECH dan status keaktifan (Active / Offline)
            </p>
          </div>
          <button onClick={fetchUsers} className="btn-secondary">
            Refresh Data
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

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Total Pengguna Sistem</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{users.length}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Pengguna Active</p>
            <p className="text-3xl font-bold text-nexatech-text-primary">{activeCount}</p>
          </div>
          <div className="card">
            <p className="text-sm text-nexatech-text-secondary mb-2">Pengguna Offline</p>
            <p className="text-3xl font-bold text-nexatech-text-muted">{offlineCount}</p>
          </div>
        </div>

        {/* Users Table */}
        <div className="card">
          <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
            Daftar Pengguna NEXATECH ERP
          </h2>

          {loading ? (
            <p className="text-nexatech-text-muted text-center py-12">Memuat data pengguna...</p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Nama Pengguna</th>
                    <th>Email</th>
                    <th>Role / Jabatan</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isActive = u.status === 'active';
                    return (
                      <tr key={u.id}>
                        <td className="font-semibold text-nexatech-text-primary">{u.nama}</td>
                        <td className="font-mono text-xs">{u.email}</td>
                        <td>{roleLabels[u.role] || u.role}</td>
                        <td>
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
                              isActive
                                ? 'bg-nexatech-button-primary text-white border-nexatech-button-primary'
                                : 'bg-gray-100 text-gray-600 border-gray-300'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isActive ? 'bg-green-400' : 'bg-gray-400'
                              }`}
                            />
                            {isActive ? 'Active' : 'Offline'}
                          </span>
                        </td>
                        <td>
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleToggleStatus(u)}
                              className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50 font-medium"
                            >
                              {isActive ? 'Set Offline' : 'Set Active'}
                            </button>
                            <button
                              onClick={() => openEditModal(u)}
                              className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover"
                            >
                              Edit Data
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 border border-nexatech-border">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-xl font-bold text-nexatech-text-primary">
                Edit Data Pengguna
              </h2>
              <button
                onClick={() => setEditingUser(null)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={editNama}
                  onChange={(e) => setEditNama(e.target.value)}
                  className="input-field text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="input-field text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Role
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) =>
                      setEditRole(e.target.value as 'manajer' | 'admin' | 'sales' | 'gudang')
                    }
                    className="input-field bg-white text-sm"
                  >
                    <option value="manajer">Manajer</option>
                    <option value="admin">Admin</option>
                    <option value="sales">Sales</option>
                    <option value="gudang">Staff Gudang</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'active' | 'offline')}
                    className="input-field bg-white text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                  Password Baru (Opsional)
                </label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak ingin mengganti password"
                  className="input-field text-sm"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
