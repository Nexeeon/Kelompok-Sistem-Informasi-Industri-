-- NEXATECH ERP Database Schema for Supabase
-- Copy dan paste script ini ke Supabase SQL Editor

-- Enable UUID extension (optional, jika ingin gunakan UUID)
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. USERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(20) CHECK(role IN ('manajer', 'admin', 'sales', 'gudang')) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index untuk performa
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- ============================================
-- 2. PRODUCTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  sku VARCHAR(50) UNIQUE NOT NULL,
  nama_produk VARCHAR(150) NOT NULL,
  kategori VARCHAR(50) NOT NULL,
  harga DECIMAL(15,2) NOT NULL,
  stok INTEGER NOT NULL DEFAULT 0,
  stok_minimum INTEGER NOT NULL DEFAULT 10,
  lokasi_rak VARCHAR(50)
);

-- Index untuk performa
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_kategori ON products(kategori);
CREATE INDEX IF NOT EXISTS idx_products_stok ON products(stok);

-- ============================================
-- 3. SUPPLIERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS suppliers (
  id BIGSERIAL PRIMARY KEY,
  nama_supplier VARCHAR(150) NOT NULL,
  kontak VARCHAR(50),
  alamat TEXT
);

-- ============================================
-- 4. CUSTOMERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS customers (
  id BIGSERIAL PRIMARY KEY,
  nama_pelanggan VARCHAR(150) NOT NULL,
  telepon VARCHAR(30),
  email VARCHAR(100),
  alamat TEXT
);

-- ============================================
-- 5. SALES ORDERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS sales_orders (
  id BIGSERIAL PRIMARY KEY,
  no_pesanan VARCHAR(50) UNIQUE NOT NULL,
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  sales_id BIGINT NOT NULL REFERENCES users(id),
  tanggal TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  total_harga DECIMAL(15,2) NOT NULL,
  status VARCHAR(50) CHECK(status IN ('Draft', 'Menunggu Gudang', 'Diproses Gudang', 'Siap Dikirim', 'Selesai', 'Dibatalkan')) NOT NULL DEFAULT 'Draft'
);

-- Index untuk performa
CREATE INDEX IF NOT EXISTS idx_sales_orders_status ON sales_orders(status);
CREATE INDEX IF NOT EXISTS idx_sales_orders_tanggal ON sales_orders(tanggal);
CREATE INDEX IF NOT EXISTS idx_sales_orders_customer ON sales_orders(customer_id);

-- ============================================
-- 6. SALES ORDER ITEMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS sales_order_items (
  id BIGSERIAL PRIMARY KEY,
  sales_order_id BIGINT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL,
  harga_satuan DECIMAL(15,2) NOT NULL,
  subtotal DECIMAL(15,2) NOT NULL
);

-- Index untuk performa
CREATE INDEX IF NOT EXISTS idx_sales_order_items_order ON sales_order_items(sales_order_id);
CREATE INDEX IF NOT EXISTS idx_sales_order_items_product ON sales_order_items(product_id);

-- ============================================
-- 7. RESTOCK ORDERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS restock_orders (
  id BIGSERIAL PRIMARY KEY,
  no_po VARCHAR(50) UNIQUE NOT NULL,
  product_id BIGINT NOT NULL REFERENCES products(id),
  supplier_id BIGINT NOT NULL REFERENCES suppliers(id),
  qty INTEGER NOT NULL,
  total_biaya DECIMAL(15,2) NOT NULL,
  status_pembayaran VARCHAR(20) CHECK(status_pembayaran IN ('Menunggu', 'Lunas', 'Ditolak')) NOT NULL DEFAULT 'Menunggu',
  status_pengiriman VARCHAR(50) CHECK(status_pengiriman IN ('Menunggu Pembayaran', 'Dikirim', 'Tiba di Gudang')) NOT NULL DEFAULT 'Menunggu Pembayaran',
  requested_by BIGINT NOT NULL REFERENCES users(id),
  approved_by BIGINT REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index untuk performa
CREATE INDEX IF NOT EXISTS idx_restock_orders_status_pembayaran ON restock_orders(status_pembayaran);
CREATE INDEX IF NOT EXISTS idx_restock_orders_status_pengiriman ON restock_orders(status_pengiriman);
CREATE INDEX IF NOT EXISTS idx_restock_orders_product ON restock_orders(product_id);

-- ============================================
-- 8. STOCK LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS stock_logs (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id),
  jenis_transaksi VARCHAR(20) CHECK(jenis_transaksi IN ('Masuk', 'Keluar', 'Penyesuaian')) NOT NULL,
  jumlah INTEGER NOT NULL,
  keterangan VARCHAR(255),
  user_id BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index untuk performa
CREATE INDEX IF NOT EXISTS idx_stock_logs_product ON stock_logs(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_logs_created_at ON stock_logs(created_at);

-- ============================================
-- INSERT SAMPLE DATA
-- ============================================

-- Users (password: password123, hashed dengan bcrypt)
-- Hash: $2a$10$5ZjF.vgQH6Y6J5hD7qXkOekG.L0J0UZxK3rYKxJ0MPXH7YvJ5xjvS
INSERT INTO users (nama, email, password, role) VALUES
('Winne', 'winne@nexatech.id', '$2a$10$5ZjF.vgQH6Y6J5hD7qXkOekG.L0J0UZxK3rYKxJ0MPXH7YvJ5xjvS', 'manajer'),
('Imelda', 'imelda@nexatech.id', '$2a$10$5ZjF.vgQH6Y6J5hD7qXkOekG.L0J0UZxK3rYKxJ0MPXH7YvJ5xjvS', 'admin'),
('Habibie', 'habibie@nexatech.id', '$2a$10$5ZjF.vgQH6Y6J5hD7qXkOekG.L0J0UZxK3rYKxJ0MPXH7YvJ5xjvS', 'sales'),
('Rifki', 'rifki@nexatech.id', '$2a$10$5ZjF.vgQH6Y6J5hD7qXkOekG.L0J0UZxK3rYKxJ0MPXH7YvJ5xjvS', 'gudang')
ON CONFLICT (email) DO NOTHING;

-- Products
INSERT INTO products (sku, nama_produk, kategori, harga, stok, stok_minimum, lokasi_rak) VALUES
('LAP-AS-001', 'Laptop ASUS VivoBook 14 i5-1135G7 8GB 512GB SSD', 'Laptop', 7500000, 15, 5, 'Rak A-01'),
('LAP-HP-002', 'Laptop HP Pavilion 15 Ryzen 5 5500U 16GB 512GB', 'Laptop', 8200000, 8, 5, 'Rak A-02'),
('MON-LG-001', 'Monitor LG 24" IPS Full HD 75Hz', 'Monitor', 1850000, 25, 10, 'Rak B-01'),
('PRN-EPS-001', 'Printer Epson L3250 All-in-One Wi-Fi', 'Printer', 2450000, 12, 5, 'Rak C-01'),
('NET-TP-001', 'TP-Link Router Wi-Fi 6 AX3000 Dual Band', 'Jaringan', 850000, 30, 15, 'Rak D-01'),
('KEY-LOG-001', 'Logitech MX Keys Wireless Keyboard', 'Aksesori', 1650000, 20, 10, 'Rak E-01'),
('SSD-SAM-001', 'Samsung 970 EVO Plus NVMe SSD 1TB', 'Komponen', 1950000, 3, 10, 'Rak F-01'),
('RAM-COR-001', 'Corsair Vengeance DDR4 16GB 3200MHz', 'Komponen', 950000, 18, 10, 'Rak F-02')
ON CONFLICT (sku) DO NOTHING;

-- Suppliers
INSERT INTO suppliers (nama_supplier, kontak, alamat) VALUES
('PT Distributor ASUS Indonesia', '021-5550-1234', 'Kawasan Industri Jakarta, Cakung'),
('PT HP Technology Indonesia', '021-5550-5678', 'BSD City, Tangerang Selatan'),
('PT LG Electronics Indonesia', '021-5550-9012', 'MM2100 Industrial Town, Bekasi'),
('PT Epson Indonesia', '021-5550-3456', 'Jl. Rasuna Said, Jakarta Selatan');

-- Customers
INSERT INTO customers (nama_pelanggan, telepon, email, alamat) VALUES
('PT Maju Jaya Teknologi', '0812-3456-7890', 'purchasing@majujaya.co.id', 'Jl. Sudirman No. 123, Jakarta Pusat'),
('CV Digital Nusantara', '0813-5678-9012', 'admin@digitalnusantara.com', 'Jl. Gatot Subroto 45, Bandung'),
('Budi Santoso', '0821-9876-5432', 'budi.santoso@email.com', 'Jl. Ahmad Yani 78, Surabaya'),
('PT Cipta Komputer', '0856-1234-5678', 'procurement@ciptakomputer.id', 'Jl. HR Rasuna Said 90, Jakarta Selatan');

-- Sales Orders (akan diisi setelah products dan customers tersedia)
-- Ambil ID sales user (Habibie)
DO $$
DECLARE
  sales_user_id BIGINT;
BEGIN
  SELECT id INTO sales_user_id FROM users WHERE role = 'sales' LIMIT 1;
  
  -- Sales Order 1
  INSERT INTO sales_orders (no_pesanan, customer_id, sales_id, total_harga, status) 
  VALUES ('SO-2026-001', 1, sales_user_id, 15000000, 'Menunggu Gudang')
  ON CONFLICT (no_pesanan) DO NOTHING;
  
  -- Sales Order 2
  INSERT INTO sales_orders (no_pesanan, customer_id, sales_id, total_harga, status) 
  VALUES ('SO-2026-002', 2, sales_user_id, 11250000, 'Menunggu Gudang')
  ON CONFLICT (no_pesanan) DO NOTHING;
  
  -- Sales Order 3
  INSERT INTO sales_orders (no_pesanan, customer_id, sales_id, total_harga, status) 
  VALUES ('SO-2026-003', 3, sales_user_id, 5550000, 'Selesai')
  ON CONFLICT (no_pesanan) DO NOTHING;
END $$;

-- Sales Order Items
DO $$
DECLARE
  order1_id BIGINT;
  order2_id BIGINT;
  order3_id BIGINT;
  product1_id BIGINT;
  product2_id BIGINT;
  product3_id BIGINT;
  product4_id BIGINT;
  product8_id BIGINT;
BEGIN
  -- Get order IDs
  SELECT id INTO order1_id FROM sales_orders WHERE no_pesanan = 'SO-2026-001';
  SELECT id INTO order2_id FROM sales_orders WHERE no_pesanan = 'SO-2026-002';
  SELECT id INTO order3_id FROM sales_orders WHERE no_pesanan = 'SO-2026-003';
  
  -- Get product IDs
  SELECT id INTO product1_id FROM products WHERE sku = 'LAP-AS-001';
  SELECT id INTO product2_id FROM products WHERE sku = 'LAP-HP-002';
  SELECT id INTO product3_id FROM products WHERE sku = 'MON-LG-001';
  SELECT id INTO product4_id FROM products WHERE sku = 'PRN-EPS-001';
  SELECT id INTO product8_id FROM products WHERE sku = 'RAM-COR-001';
  
  -- Order 1 items
  IF order1_id IS NOT NULL THEN
    INSERT INTO sales_order_items (sales_order_id, product_id, qty, harga_satuan, subtotal)
    VALUES (order1_id, product1_id, 2, 7500000, 15000000);
  END IF;
  
  -- Order 2 items
  IF order2_id IS NOT NULL THEN
    INSERT INTO sales_order_items (sales_order_id, product_id, qty, harga_satuan, subtotal)
    VALUES 
      (order2_id, product2_id, 1, 8200000, 8200000),
      (order2_id, product4_id, 1, 2450000, 2450000);
  END IF;
  
  -- Order 3 items
  IF order3_id IS NOT NULL THEN
    INSERT INTO sales_order_items (sales_order_id, product_id, qty, harga_satuan, subtotal)
    VALUES (order3_id, product3_id, 3, 1850000, 5550000);
  END IF;
END $$;

-- Restock Orders
DO $$
DECLARE
  gudang_user_id BIGINT;
  product7_id BIGINT;
  product2_id BIGINT;
  product4_id BIGINT;
BEGIN
  -- Get gudang user ID
  SELECT id INTO gudang_user_id FROM users WHERE role = 'gudang' LIMIT 1;
  
  -- Get product IDs
  SELECT id INTO product7_id FROM products WHERE sku = 'SSD-SAM-001';
  SELECT id INTO product2_id FROM products WHERE sku = 'LAP-HP-002';
  SELECT id INTO product4_id FROM products WHERE sku = 'PRN-EPS-001';
  
  -- Restock Order 1
  INSERT INTO restock_orders (no_po, product_id, supplier_id, qty, total_biaya, status_pembayaran, status_pengiriman, requested_by)
  VALUES ('PO-2026-001', product7_id, 1, 20, 39000000, 'Menunggu', 'Menunggu Pembayaran', gudang_user_id)
  ON CONFLICT (no_po) DO NOTHING;
  
  -- Restock Order 2
  INSERT INTO restock_orders (no_po, product_id, supplier_id, qty, total_biaya, status_pembayaran, status_pengiriman, requested_by)
  VALUES ('PO-2026-002', product2_id, 2, 10, 82000000, 'Lunas', 'Dikirim', gudang_user_id)
  ON CONFLICT (no_po) DO NOTHING;
  
  -- Restock Order 3
  INSERT INTO restock_orders (no_po, product_id, supplier_id, qty, total_biaya, status_pembayaran, status_pengiriman, requested_by)
  VALUES ('PO-2026-003', product4_id, 4, 5, 12250000, 'Menunggu', 'Menunggu Pembayaran', gudang_user_id)
  ON CONFLICT (no_po) DO NOTHING;
END $$;

-- ============================================
-- ROW LEVEL SECURITY (Optional - untuk keamanan ekstra)
-- ============================================

-- Enable RLS jika diperlukan
-- ALTER TABLE users ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE products ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE restock_orders ENABLE ROW LEVEL SECURITY;

-- Policy contoh: semua user authenticated bisa read products
-- CREATE POLICY "Public products are viewable by everyone"
--   ON products FOR SELECT
--   USING (true);

-- ============================================
-- SELESAI!
-- ============================================
-- Database NEXATECH ERP sudah siap di Supabase
