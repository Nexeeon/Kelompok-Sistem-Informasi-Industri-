'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuthSession } from '@/lib/useAuthSession';
import {
  BaseRole,
  DEFAULT_ROLE_PERMISSIONS,
  hasPermission,
  PERMISSION_DEFINITIONS,
  PermissionKey,
  PRESET_GUDANG_MAGANG,
  ROLE_LABELS,
} from '@/lib/permissions';

interface SystemUser {
  id: number;
  nama: string;
  email: string;
  username?: string | null;
  role: BaseRole;
  job_title?: string | null;
  permissions: PermissionKey[];
  status: 'active' | 'offline';
  is_active: boolean;
  created_at?: string;
}

const MODULES_ORDER: Array<'Manajer' | 'Admin' | 'Sales' | 'Gudang' | 'Lintas Role'> = [
  'Manajer',
  'Admin',
  'Sales',
  'Gudang',
  'Lintas Role',
];

export default function PenggunaPage() {
  const { user, refreshSession } = useAuthSession();
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null);
  const [formNama, setFormNama] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<BaseRole>('gudang');
  const [formJobTitle, setFormJobTitle] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formPermissions, setFormPermissions] = useState<PermissionKey[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/users', { cache: 'no-store' });
      const result = await response.json();
      if (response.ok) {
        setUsers(result.users || []);
      } else {
        setFeedback({ type: 'error', message: result.error || 'Gagal memuat pengguna' });
      }
    } catch (error) {
      console.error('Error fetching users:', error);
      setFeedback({ type: 'error', message: 'Terjadi kesalahan saat mengambil data pengguna' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && hasPermission(user, 'admin.kelola_akun')) {
      fetchUsers();
    } else if (user) {
      setLoading(false);
    }
  }, [user]);

  const handleToggleStatus = async (target: SystemUser) => {
    if (user && target.id === user.id) {
      setFeedback({
        type: 'error',
        message: 'Anda tidak dapat menonaktifkan akun Admin yang sedang Anda gunakan sendiri.',
      });
      return;
    }

    const nextActive = !target.is_active;
    setFeedback(null);

    try {
      const response = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: target.id,
          is_active: nextActive,
          status: nextActive ? 'active' : 'offline',
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setFeedback({
          type: 'success',
          message: `Status akun ${target.nama} diubah menjadi ${nextActive ? 'Aktif' : 'Nonaktif'}`,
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

  const openCreateModal = () => {
    setEditingUser(null);
    setFormNama('');
    setFormUsername('');
    setFormEmail('');
    setFormPassword('');
    setFormRole('gudang');
    setFormJobTitle('');
    setFormIsActive(true);
    setFormPermissions([...DEFAULT_ROLE_PERMISSIONS.gudang]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (target: SystemUser) => {
    setEditingUser(target);
    setFormNama(target.nama);
    setFormUsername(target.username || target.email.split('@')[0] || '');
    setFormEmail(target.email);
    setFormPassword('');
    setFormRole(target.role);
    setFormJobTitle(target.job_title || '');
    setFormIsActive(target.is_active !== false && target.status !== 'offline');
    setFormPermissions(
      Array.isArray(target.permissions) && target.permissions.length > 0
        ? [...target.permissions]
        : [...DEFAULT_ROLE_PERMISSIONS[target.role]]
    );
    setFormError(null);
    setModalOpen(true);
  };

  const applyDefaultRolePreset = (roleToApply: BaseRole = formRole) => {
    setFormPermissions([...DEFAULT_ROLE_PERMISSIONS[roleToApply]]);
    setFormError(null);
  };

  const applyMagangPreset = () => {
    setFormRole('gudang');
    if (!formJobTitle.trim()) {
      setFormJobTitle('Staf Gudang Magang');
    }
    setFormPermissions([...PRESET_GUDANG_MAGANG]);
    setFormError(null);
  };

  const togglePermission = (key: PermissionKey) => {
    // Anti self-lockout pada checkbox admin.kelola_akun
    if (editingUser && user && editingUser.id === user.id && key === 'admin.kelola_akun') {
      setFormError('Hak akses "Kelola Akun & Hak Akses" tidak dapat dicabut dari akun Anda sendiri.');
      return;
    }

    setFormError(null);
    setFormPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);

    if (formPermissions.length === 0) {
      setFormError('Wajib mencentang minimal 1 hak akses fitur sebelum menyimpan.');
      return;
    }

    if (!editingUser && formPassword.trim().length < 6) {
      setFormError('Password awal wajib diisi minimal 6 karakter.');
      return;
    }

    if (editingUser && user && editingUser.id === user.id && !formIsActive) {
      setFormError('Anda tidak dapat menonaktifkan akun Anda sendiri.');
      return;
    }

    setSubmitting(true);
    try {
      const isCreate = !editingUser;
      const response = await fetch('/api/admin/users', {
        method: isCreate ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingUser ? { id: editingUser.id } : {}),
          nama: formNama,
          username: formUsername,
          email: formEmail,
          role: formRole,
          job_title: formJobTitle,
          is_active: formIsActive,
          status: formIsActive ? 'active' : 'offline',
          permissions: formPermissions,
          ...(formPassword.trim() ? { password: formPassword.trim() } : {}),
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setModalOpen(false);
        setFeedback({
          type: 'success',
          message:
            result.message ||
            (isCreate ? 'Akun baru berhasil dibuat' : 'Hak akses pengguna berhasil diperbarui'),
        });
        await fetchUsers();
        if (editingUser && user && editingUser.id === user.id) {
          await refreshSession();
        }
      } else {
        setFormError(result.error || 'Gagal menyimpan akun pengguna');
      }
    } catch (error) {
      console.error('Error saving user:', error);
      setFormError('Terjadi kesalahan server saat menyimpan pengguna');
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

  const activeCount = users.filter((u) => u.is_active !== false && u.status !== 'offline').length;
  const inactiveCount = users.length - activeCount;

  const permissionLabelMap = new Map(PERMISSION_DEFINITIONS.map((p) => [p.key, p.label]));

  return (
    <AppShell user={user} requiredAny={['admin.kelola_akun']}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-nexatech-text-primary">
            Manajemen Akun &amp; Hak Akses
          </h1>
          <p className="text-nexatech-text-secondary mt-2">
            Buat akun pengguna baru dan atur hak akses fitur secara granular menggunakan checkbox
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={fetchUsers} className="btn-secondary">
            Refresh Data
          </button>
          <button onClick={openCreateModal} className="btn-primary">
            + Buat Akun Baru
          </button>
        </div>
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
          <p className="text-sm text-nexatech-text-secondary mb-2">Akun Aktif</p>
          <p className="text-3xl font-bold text-nexatech-text-primary">{activeCount}</p>
        </div>
        <div className="card">
          <p className="text-sm text-nexatech-text-secondary mb-2">Akun Nonaktif</p>
          <p className="text-3xl font-bold text-nexatech-text-muted">{inactiveCount}</p>
        </div>
      </div>

      {/* Users Table */}
      <div className="card">
        <h2 className="text-xl font-semibold text-nexatech-text-primary mb-6">
          Daftar Akun &amp; Matriks Akses NEXATECH ERP
        </h2>

        {loading ? (
          <p className="text-nexatech-text-muted text-center py-12">Memuat data pengguna...</p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Nama Lengkap</th>
                  <th>Username / Email</th>
                  <th>Role Dasar</th>
                  <th>Label Jabatan</th>
                  <th>Ringkasan Fitur Aktif</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isActive = u.is_active !== false && u.status !== 'offline';
                  const isSelf = u.id === user.id;
                  const perms = u.permissions || [];
                  const previewPerms = perms.slice(0, 3);
                  const extraCount = Math.max(0, perms.length - 3);

                  return (
                    <tr key={u.id}>
                      <td className="font-semibold text-nexatech-text-primary whitespace-nowrap">
                        {u.nama}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-normal px-2 py-0.5 rounded bg-nexatech-badge-bg border border-nexatech-border text-nexatech-text-secondary">
                            Akun Anda
                          </span>
                        )}
                      </td>
                      <td>
                        <p className="font-mono text-xs text-nexatech-text-primary font-medium">
                          @{u.username || u.email.split('@')[0]}
                        </p>
                        <p className="font-mono text-xs text-nexatech-text-muted">{u.email}</p>
                      </td>
                      <td className="whitespace-nowrap">{ROLE_LABELS[u.role] || u.role}</td>
                      <td className="whitespace-nowrap">
                        {u.job_title || ROLE_LABELS[u.role] || '-'}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1 max-w-xs">
                          <span className="text-xs font-semibold text-nexatech-text-primary mr-1">
                            {perms.length} fitur:
                          </span>
                          {previewPerms.map((pKey) => (
                            <span
                              key={pKey}
                              title={permissionLabelMap.get(pKey) || pKey}
                              className="text-[11px] px-2 py-0.5 rounded bg-nexatech-secondary-bg border border-nexatech-border text-nexatech-text-secondary font-mono"
                            >
                              {pKey}
                            </span>
                          ))}
                          {extraCount > 0 && (
                            <span className="text-[11px] px-2 py-0.5 rounded bg-nexatech-badge-bg text-nexatech-text-muted">
                              +{extraCount} lainnya
                            </span>
                          )}
                        </div>
                      </td>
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
                              isActive ? 'bg-white' : 'bg-gray-400'
                            }`}
                          />
                          {isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => openEditModal(u)}
                            className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover whitespace-nowrap"
                          >
                            Edit Akses
                          </button>
                          <button
                            onClick={() => handleToggleStatus(u)}
                            disabled={isSelf}
                            title={isSelf ? 'Tidak dapat menonaktifkan akun sendiri' : undefined}
                            className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50 font-medium disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {isActive ? 'Nonaktifkan' : 'Aktifkan'}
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

      {/* Create / Edit Account Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-3xl w-full mx-4 border border-nexatech-border max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-xl font-bold text-nexatech-text-primary">
                  {editingUser ? `Edit Akun & Hak Akses: ${editingUser.nama}` : 'Buat Akun Pengguna Baru'}
                </h2>
                <p className="text-xs text-nexatech-text-muted mt-1">
                  Tentukan identitas akun, role dasar, label jabatan, dan centang fitur yang diizinkan.
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-xl text-nexatech-text-muted hover:text-nexatech-text-primary"
              >
                ×
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveUser} className="space-y-5">
              {/* Identitas Akun */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    value={formNama}
                    onChange={(e) => setFormNama(e.target.value)}
                    placeholder="Contoh: Andi Pratama"
                    className="input-field text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Username (Unik)
                  </label>
                  <input
                    type="text"
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value)}
                    placeholder="Contoh: gudang.magang1"
                    className="input-field text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Email Login *
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="Contoh: magang@nexatech.id"
                    className="input-field text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    {editingUser ? 'Reset Password (Opsional)' : 'Password Awal *'}
                  </label>
                  <input
                    type="password"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={
                      editingUser
                        ? 'Kosongkan jika tidak ingin mengganti'
                        : 'Minimal 6 karakter'
                    }
                    className="input-field text-sm"
                    required={!editingUser}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Role Dasar (Template)
                  </label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as BaseRole)}
                    className="input-field bg-white text-sm"
                  >
                    <option value="manajer">Manajer</option>
                    <option value="admin">Admin</option>
                    <option value="sales">Sales</option>
                    <option value="gudang">Staf Gudang</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-nexatech-text-primary mb-1">
                    Label Jabatan (Bebas)
                  </label>
                  <input
                    type="text"
                    value={formJobTitle}
                    onChange={(e) => setFormJobTitle(e.target.value)}
                    placeholder="Contoh: Staf Gudang Magang, Sales Junior"
                    className="input-field text-sm"
                  />
                </div>
              </div>

              {/* Status Akun */}
              <div className="flex items-center justify-between p-3 bg-nexatech-secondary-bg border border-nexatech-border rounded-md">
                <div>
                  <p className="text-sm font-medium text-nexatech-text-primary">Status Keaktifan Akun</p>
                  <p className="text-xs text-nexatech-text-muted">
                    Akun berstatus Nonaktif akan otomatis ditolak saat mencoba login.
                  </p>
                </div>
                <select
                  value={formIsActive ? 'active' : 'offline'}
                  disabled={Boolean(editingUser && editingUser.id === user.id)}
                  onChange={(e) => setFormIsActive(e.target.value === 'active')}
                  className="input-field bg-white text-sm w-36 disabled:opacity-60"
                >
                  <option value="active">Aktif</option>
                  <option value="offline">Nonaktif</option>
                </select>
              </div>

              {/* Preset Cepat */}
              <div className="border-t border-nexatech-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-nexatech-text-primary">
                      Matriks Hak Akses Fitur ({formPermissions.length} dipilih)
                    </h3>
                    <p className="text-xs text-nexatech-text-muted">
                      Gunakan preset cepat atau centang fitur per modul sesuai kebutuhan.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyDefaultRolePreset(formRole)}
                      className="px-3 py-1.5 text-xs border border-nexatech-border rounded hover:bg-gray-50 font-medium bg-white"
                    >
                      Gunakan Default Role ({ROLE_LABELS[formRole]})
                    </button>
                    <button
                      type="button"
                      onClick={applyMagangPreset}
                      className="px-3 py-1.5 text-xs bg-nexatech-button-primary text-white rounded hover:bg-nexatech-button-hover font-medium"
                    >
                      Preset: Staf Gudang Magang (Picking &amp; Packing)
                    </button>
                  </div>
                </div>

                {/* Checkbox Matrix per Modul */}
                <div className="space-y-3">
                  {MODULES_ORDER.map((moduleName) => {
                    const items = PERMISSION_DEFINITIONS.filter((p) => p.module === moduleName);
                    return (
                      <div
                        key={moduleName}
                        className="border border-nexatech-border rounded-md p-3 bg-nexatech-secondary-bg"
                      >
                        <p className="text-xs font-bold uppercase tracking-wider text-nexatech-text-primary mb-2">
                          Modul {moduleName}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {items.map((perm) => {
                            const checked = formPermissions.includes(perm.key);
                            const lockedSelf = Boolean(
                              editingUser &&
                                editingUser.id === user.id &&
                                perm.key === 'admin.kelola_akun'
                            );

                            return (
                              <label
                                key={perm.key}
                                className={`flex items-start gap-2.5 p-2 rounded border text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-white border-nexatech-text-primary text-nexatech-text-primary'
                                    : 'bg-white border-nexatech-border text-nexatech-text-secondary hover:bg-gray-50'
                                } ${lockedSelf ? 'opacity-75 cursor-not-allowed' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={lockedSelf}
                                  onChange={() => togglePermission(perm.key)}
                                  className="mt-0.5 h-4 w-4 accent-neutral-900 rounded border-nexatech-border"
                                />
                                <div>
                                  <span className="font-medium block">{perm.label}</span>
                                  <span className="font-mono text-[10px] text-nexatech-text-muted">
                                    {perm.key}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary flex-1"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1"
                >
                  {submitting
                    ? 'Menyimpan...'
                    : editingUser
                    ? 'Simpan Perubahan Hak Akses'
                    : 'Buat Akun Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
