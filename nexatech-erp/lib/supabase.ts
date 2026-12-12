import { createClient } from '@supabase/supabase-js';

// Client-side Supabase client (dengan anon key)
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Server-side Supabase client (dengan service role key untuk admin operations)
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

// Types untuk TypeScript
export interface User {
  id: number;
  nama: string;
  email: string;
  password?: string;
  role: 'manajer' | 'admin' | 'sales' | 'gudang';
  status?: 'active' | 'offline';
  created_at?: string;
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
  status: 'Pending' | 'Diproses' | 'Selesai' | 'Ditolak';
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
