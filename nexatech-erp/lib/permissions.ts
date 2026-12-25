export type BaseRole = 'manajer' | 'admin' | 'sales' | 'gudang';

export type PermissionKey =
  | 'dashboard.manajer'
  | 'laporan.view'
  | 'laporan.export'
  | 'approval.restock'
  | 'approval.pembayaran'
  | 'dashboard.admin'
  | 'admin.kelola_akun'
  | 'admin.master_produk'
  | 'admin.master_pelanggan'
  | 'admin.pengadaan'
  | 'admin.bayar_invoice'
  | 'dashboard.sales'
  | 'sales.orders'
  | 'sales.cek_stok'
  | 'dashboard.gudang'
  | 'gudang.picking'
  | 'gudang.packing'
  | 'gudang.upload_bukti'
  | 'gudang.receiving'
  | 'gudang.tabel_stok'
  | 'gudang.penyesuaian_stok'
  | 'gudang.restock_request'
  | 'gudang.retur'
  | 'gudang.bukti_view';

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  module: 'Manajer' | 'Admin' | 'Sales' | 'Gudang' | 'Lintas Role';
  defaultRoles: BaseRole[];
}

export interface SessionUser {
  id: number;
  nama: string;
  email: string;
  username?: string | null;
  role: BaseRole;
  job_title?: string | null;
  permissions?: PermissionKey[] | null;
  status?: 'active' | 'offline';
  is_active?: boolean;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  // Manajer
  { key: 'dashboard.manajer', label: 'Dashboard Analitik Manajer', module: 'Manajer', defaultRoles: ['manajer'] },
  { key: 'laporan.view', label: 'Lihat Laporan Bulanan', module: 'Manajer', defaultRoles: ['manajer'] },
  { key: 'laporan.export', label: 'Export Laporan', module: 'Manajer', defaultRoles: ['manajer'] },
  { key: 'approval.restock', label: 'Otorisasi Lanjutan & Terbit Invoice Restock', module: 'Manajer', defaultRoles: ['manajer'] },
  { key: 'approval.pembayaran', label: 'Konfirmasi Lunas Pembayaran Invoice', module: 'Manajer', defaultRoles: ['manajer'] },

  // Admin
  { key: 'dashboard.admin', label: 'Dashboard Admin', module: 'Admin', defaultRoles: ['admin'] },
  { key: 'admin.kelola_akun', label: 'Kelola Akun & Hak Akses', module: 'Admin', defaultRoles: ['admin'] },
  { key: 'admin.master_produk', label: 'Master Data Produk', module: 'Admin', defaultRoles: ['admin'] },
  { key: 'admin.master_pelanggan', label: 'Master Data Pelanggan & Supplier', module: 'Admin', defaultRoles: ['admin'] },
  { key: 'admin.pengadaan', label: 'Pengadaan & Lihat Invoice', module: 'Admin', defaultRoles: ['admin'] },
  { key: 'admin.bayar_invoice', label: 'Proses Pembayaran & Upload Bukti Bayar', module: 'Admin', defaultRoles: ['admin'] },

  // Sales
  { key: 'dashboard.sales', label: 'Dashboard Sales', module: 'Sales', defaultRoles: ['sales'] },
  { key: 'sales.orders', label: 'Buat & Kelola Sales Orders', module: 'Sales', defaultRoles: ['sales'] },
  { key: 'sales.cek_stok', label: 'Cek Ketersediaan Stok', module: 'Sales', defaultRoles: ['sales'] },

  // Gudang
  { key: 'dashboard.gudang', label: 'Dashboard Gudang', module: 'Gudang', defaultRoles: ['gudang'] },
  { key: 'gudang.picking', label: 'Picking Barang', module: 'Gudang', defaultRoles: ['gudang'] },
  { key: 'gudang.packing', label: 'Packing Barang', module: 'Gudang', defaultRoles: ['gudang'] },
  { key: 'gudang.upload_bukti', label: 'Upload Foto Bukti Picking & Packing', module: 'Gudang', defaultRoles: ['gudang'] },
  { key: 'gudang.receiving', label: 'Penerimaan Barang Masuk (Receiving)', module: 'Gudang', defaultRoles: ['gudang'] },
  { key: 'gudang.tabel_stok', label: 'Tabel & Monitoring Stok', module: 'Gudang', defaultRoles: ['gudang'] },
  { key: 'gudang.penyesuaian_stok', label: 'Penyesuaian Stok (Stock Adjustment)', module: 'Gudang', defaultRoles: ['gudang'] },
  { key: 'gudang.restock_request', label: 'Ajukan Permintaan Restock', module: 'Gudang', defaultRoles: ['gudang'] },
  { key: 'gudang.retur', label: 'Alur Retur Barang Gudang', module: 'Gudang', defaultRoles: ['gudang'] },

  // Lintas Role
  { key: 'gudang.bukti_view', label: 'Lihat Foto Bukti Picking & Packing', module: 'Lintas Role', defaultRoles: ['sales', 'admin', 'manajer'] },
];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_DEFINITIONS.map((d) => d.key);

export const DEFAULT_ROLE_PERMISSIONS: Record<BaseRole, PermissionKey[]> = {
  manajer: PERMISSION_DEFINITIONS.filter((d) => d.defaultRoles.includes('manajer')).map((d) => d.key),
  admin: PERMISSION_DEFINITIONS.filter((d) => d.defaultRoles.includes('admin')).map((d) => d.key),
  sales: PERMISSION_DEFINITIONS.filter((d) => d.defaultRoles.includes('sales')).map((d) => d.key),
  gudang: PERMISSION_DEFINITIONS.filter((d) => d.defaultRoles.includes('gudang')).map((d) => d.key),
};

export const PRESET_GUDANG_MAGANG: PermissionKey[] = [
  'dashboard.gudang',
  'gudang.picking',
  'gudang.packing',
  'gudang.upload_bukti',
];

export const ROLE_LABELS: Record<BaseRole, string> = {
  manajer: 'Manajer',
  admin: 'Admin',
  sales: 'Sales',
  gudang: 'Staf Gudang',
};

export function normalizeRole(role: string | undefined | null): BaseRole {
  const lower = String(role || '').toLowerCase().trim();
  if (lower === 'staf_gudang' || lower === 'gudang') return 'gudang';
  if (lower === 'manajer') return 'manajer';
  if (lower === 'admin') return 'admin';
  if (lower === 'sales') return 'sales';
  return 'gudang';
}

export function isUserActive(user: Partial<SessionUser> | null | undefined): boolean {
  if (!user) return false;
  if (user.is_active === false) return false;
  if (user.status === 'offline') return false;
  return true;
}

export function resolveUserPermissions(user: Partial<SessionUser> | null | undefined): PermissionKey[] {
  if (!user) return [];
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions.filter((k): k is PermissionKey =>
      ALL_PERMISSION_KEYS.includes(k as PermissionKey)
    );
  }
  const role = normalizeRole(user.role);
  return DEFAULT_ROLE_PERMISSIONS[role] || [];
}

export function hasPermission(
  user: Partial<SessionUser> | null | undefined,
  permissionKey: PermissionKey
): boolean {
  if (!user || !isUserActive(user)) return false;
  const perms = resolveUserPermissions(user);
  return perms.includes(permissionKey);
}

export function hasAnyPermission(
  user: Partial<SessionUser> | null | undefined,
  keys: PermissionKey[]
): boolean {
  if (!user || !isUserActive(user)) return false;
  const perms = resolveUserPermissions(user);
  return keys.some((k) => perms.includes(k));
}

export interface NavItemConfig {
  label: string;
  path: string;
  requiredAny: PermissionKey[];
  roleGroup: BaseRole;
}

export const ALL_MENU_ITEMS: NavItemConfig[] = [
  // Manajer
  { label: 'Dashboard', path: '/manajer/dashboard', requiredAny: ['dashboard.manajer'], roleGroup: 'manajer' },
  { label: 'Verifikasi & Pembayaran', path: '/manajer/verifikasi', requiredAny: ['approval.restock'], roleGroup: 'manajer' },
  { label: 'Invoice & Pembayaran', path: '/manajer/invoice', requiredAny: ['approval.restock', 'approval.pembayaran'], roleGroup: 'manajer' },
  { label: 'Laporan Penjualan', path: '/manajer/laporan-penjualan', requiredAny: ['laporan.view'], roleGroup: 'manajer' },
  { label: 'Laporan Stok & Gudang', path: '/manajer/laporan-stok', requiredAny: ['laporan.view'], roleGroup: 'manajer' },
  { label: 'Rekap Bulanan', path: '/manajer/rekap-bulanan', requiredAny: ['laporan.view'], roleGroup: 'manajer' },

  // Admin
  { label: 'Dashboard', path: '/admin/dashboard', requiredAny: ['dashboard.admin'], roleGroup: 'admin' },
  { label: 'Pengadaan & Pemasok', path: '/admin/pengadaan', requiredAny: ['admin.pengadaan'], roleGroup: 'admin' },
  { label: 'Invoice & Pembayaran', path: '/admin/invoice', requiredAny: ['admin.pengadaan', 'admin.bayar_invoice'], roleGroup: 'admin' },
  { label: 'Pesanan & Bukti Gudang', path: '/admin/pesanan', requiredAny: ['gudang.bukti_view'], roleGroup: 'admin' },
  { label: 'Data Produk (SKU)', path: '/admin/produk', requiredAny: ['admin.master_produk'], roleGroup: 'admin' },
  { label: 'Data Pemasok', path: '/admin/pemasok', requiredAny: ['admin.master_pelanggan'], roleGroup: 'admin' },
  { label: 'Manajemen Pengguna', path: '/admin/pengguna', requiredAny: ['admin.kelola_akun'], roleGroup: 'admin' },

  // Sales
  { label: 'Dashboard', path: '/sales/dashboard', requiredAny: ['dashboard.sales'], roleGroup: 'sales' },
  { label: '+ Buat Pesanan', path: '/sales/buat-pesanan', requiredAny: ['sales.orders'], roleGroup: 'sales' },
  { label: 'Pesanan Penjualan', path: '/sales/pesanan', requiredAny: ['sales.orders', 'gudang.bukti_view'], roleGroup: 'sales' },
  { label: 'Data Pelanggan', path: '/sales/pelanggan', requiredAny: ['sales.orders', 'admin.master_pelanggan'], roleGroup: 'sales' },
  { label: 'Cek Ketersediaan Stok', path: '/sales/cek-stok', requiredAny: ['sales.cek_stok'], roleGroup: 'sales' },

  // Gudang
  { label: 'Dashboard', path: '/gudang/dashboard', requiredAny: ['dashboard.gudang'], roleGroup: 'gudang' },
  { label: 'Picking & Packing', path: '/gudang/packing', requiredAny: ['gudang.picking', 'gudang.packing', 'gudang.upload_bukti'], roleGroup: 'gudang' },
  { label: 'Verifikasi Barang Masuk', path: '/gudang/barang-masuk', requiredAny: ['gudang.receiving', 'gudang.retur'], roleGroup: 'gudang' },
  { label: 'Data Stok & Lokasi Rak', path: '/gudang/stok', requiredAny: ['gudang.tabel_stok'], roleGroup: 'gudang' },
  { label: 'Penyesuaian Stok', path: '/gudang/penyesuaian', requiredAny: ['gudang.penyesuaian_stok'], roleGroup: 'gudang' },
];

export function getMenuItemsForUser(user: Partial<SessionUser> | null | undefined): { label: string; path: string }[] {
  if (!user || !isUserActive(user)) return [];
  const role = normalizeRole(user.role);

  // Tampilkan menu pada modul base role yang sesuai permission,
  // serta menu lintas modul apabila akun diberi permission modul lain secara granular
  const sameRoleItems = ALL_MENU_ITEMS.filter(
    (item) => item.roleGroup === role && hasAnyPermission(user, item.requiredAny)
  );

  // Cek apakah user juga punya permission khusus ke halaman modul lain (di luar role dasar)
  const existingPaths = new Set(sameRoleItems.map((i) => i.path));
  const extraCrossModuleItems = ALL_MENU_ITEMS.filter((item) => {
    if (item.roleGroup === role) return false;
    if (existingPaths.has(item.path)) return false;
    // Hindari duplikasi halaman Sales Orders untuk Admin/Manajer yang sudah punya view masing-masing
    if (item.path === '/sales/pesanan' && (role === 'admin' || role === 'manajer')) return false;
    if (item.path === '/admin/pesanan' && (role === 'sales' || role === 'manajer')) return false;
    if (item.path === '/admin/invoice' && role === 'manajer') return false;
    if (item.path === '/manajer/invoice' && role === 'admin') return false;
    if (item.path === '/sales/pelanggan' && role === 'admin') return false;
    return hasAnyPermission(user, item.requiredAny);
  });

  return [...sameRoleItems, ...extraCrossModuleItems].map(({ label, path }) => ({
    label,
    path,
  }));
}

export function getDefaultLandingRoute(user: Partial<SessionUser> | null | undefined): string {
  if (!user || !isUserActive(user)) return '/';
  const role = normalizeRole(user.role);

  const primaryByRole: Record<BaseRole, { perm: PermissionKey; path: string }> = {
    manajer: { perm: 'dashboard.manajer', path: '/manajer/dashboard' },
    admin: { perm: 'dashboard.admin', path: '/admin/dashboard' },
    sales: { perm: 'dashboard.sales', path: '/sales/dashboard' },
    gudang: { perm: 'dashboard.gudang', path: '/gudang/dashboard' },
  };

  const preferred = primaryByRole[role];
  if (preferred && hasPermission(user, preferred.perm)) {
    return preferred.path;
  }

  const menu = getMenuItemsForUser(user);
  if (menu.length > 0) return menu[0].path;
  return '/';
}

