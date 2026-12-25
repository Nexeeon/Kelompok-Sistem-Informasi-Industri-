import { createClient } from '@supabase/supabase-js';

// Client-side Supabase client (dengan anon key)
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

import type { BaseRole, PermissionKey } from '@/lib/permissions';

// Types untuk TypeScript
export interface User {
  id: number;
  nama: string;
  email: string;
  username?: string | null;
  password?: string;
  role: BaseRole;
  job_title?: string | null;
  permissions?: PermissionKey[] | null;
  status?: 'active' | 'offline';
  is_active?: boolean;
  created_by?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface OrderFulfillmentProof {
  id: number;
  sales_order_id: number;
  stage: 'PICKING' | 'PACKING';
  photo_url: string;
  file_path: string;
  notes?: string | null;
  is_latest: boolean;
  uploaded_by?: number | null;
  uploaded_by_name: string;
  created_at: string;
}

export type InvoiceStatus =
  | 'MENUNGGU_PEMBAYARAN'
  | 'DIBAYAR_MENUNGGU_KONFIRMASI'
  | 'REVISI_PEMBAYARAN'
  | 'SUDAH_TERBAYAR'
  | 'PENGEMBALIAN_DANA'
  | 'LUNAS'
  | 'DITOLAK';

export interface InvoiceItemSnapshot {
  product_id: number;
  sku?: string;
  nama_produk: string;
  qty: number;
  unit_price: number;
  subtotal: number;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  restock_order_id?: number | null;
  restock_request_id?: number | null;
  supplier_name: string;
  items_snapshot: InvoiceItemSnapshot[];
  total_amount: number;
  due_date: string;
  status: InvoiceStatus;
  authorized_by?: number | null;
  authorized_by_name?: string | null;
  authorized_at?: string | null;
  manager_notes?: string | null;
  payment_method?: string | null;
  paid_amount?: number | null;
  paid_at?: string | null;
  payment_reference?: string | null;
  payment_proof_url?: string | null;
  payment_proof_path?: string | null;
  paid_by?: number | null;
  paid_by_name?: string | null;
  confirmed_by?: number | null;
  confirmed_by_name?: string | null;
  confirmed_at?: string | null;
  revision_reason?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface AppNotification {
  id: number;
  target_role: BaseRole;
  target_account_id?: number | null;
  title: string;
  message: string;
  reference_type?: string | null;
  reference_id?: string | null;
  is_read: boolean;
  read_by?: number[];
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_id?: number | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface Product {
  id: number;
  sku: string;
  nama_produk: string;
  kategori: string;
  harga: number;
  harga_beli?: number;
  harga_jual?: number;
  stok: number;
  stok_minimum: number;
  lokasi_rak: string;
}

export interface RestockRequest {
  id: number;
  product_id: number;
  qty_requested: number;
  alasan: string | null;
  status: 'Pending' | 'Diproses' | 'SIAP_DITERIMA_GUDANG' | 'Selesai' | 'Ditolak';
  latest_invoice_id?: number | null;
  rejection_reason?: string | null;
  requested_by: number;
  created_at?: string;
  updated_at?: string;
}

export interface StockAdjustment {
  id: number;
  product_id: number;
  jenis_penyesuaian: 'Stock Opname' | 'Barang Rusak' | 'Barang Hilang' | 'Koreksi Data' | 'Lainnya';
  qty_sebelum: number;
  qty_penyesuaian: number;
  qty_sesudah: number;
  keterangan: string | null;
  user_id: number;
  created_at?: string;
}

export interface Supplier {
  id: number;
  nama_supplier: string;
  kontak: string;
  alamat: string;
}

export interface RestockOrder {
  id: number;
  no_po: string;
  product_id: number;
  supplier_id: number;
  qty: number;
  total_biaya: number;
  status_pembayaran: 'Menunggu' | 'Lunas' | 'Ditolak';
  status_pengiriman: 'Menunggu Pembayaran' | 'Dikirim' | 'Tiba di Gudang';
  requested_by: number;
  approved_by?: number;
  created_at?: string;
}

export interface Customer {
  id: number;
  nama_pelanggan: string;
  telepon: string;
  email: string;
  alamat: string;
}

export interface SalesOrder {
  id: number;
  no_pesanan: string;
  customer_id: number;
  sales_id: number;
  tanggal: string;
  total_harga: number;
  status: 'Draft' | 'Menunggu Gudang' | 'Diproses Gudang' | 'Siap Dikirim' | 'Selesai' | 'Dibatalkan';
}

export interface SalesOrderItem {
  id: number;
  sales_order_id: number;
  product_id: number;
  qty: number;
  harga_satuan: number;
  subtotal: number;
}

export interface StockLog {
  id: number;
  product_id: number;
  jenis_transaksi: 'Masuk' | 'Keluar' | 'Penyesuaian';
  jumlah: number;
  keterangan: string;
  user_id: number;
  created_at?: string;
}
