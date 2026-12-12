-- ============================================
-- NEXATECH ERP - Schema Update for PRD Requirements
-- Run this AFTER the main schema.sql
-- ============================================

-- ============================================
-- 1. ADD STATUS COLUMN TO USERS TABLE
-- For Admin's User Management (Active/Offline status)
-- ============================================
ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active' CHECK(status IN ('active', 'offline'));

-- Update existing users to 'active'
UPDATE users SET status = 'active' WHERE status IS NULL;

-- ============================================
-- 2. CREATE RESTOCK_REQUESTS TABLE
-- For Staff Gudang to request restock to Admin
-- ============================================
CREATE TABLE IF NOT EXISTS restock_requests (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id),
  qty_requested INTEGER NOT NULL,
  alasan TEXT,
  status VARCHAR(20) CHECK(status IN ('Pending', 'Diproses', 'Selesai', 'Ditolak')) NOT NULL DEFAULT 'Pending',
  requested_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restock_requests_status ON restock_requests(status);
CREATE INDEX IF NOT EXISTS idx_restock_requests_product ON restock_requests(product_id);

-- ============================================
-- 3. CREATE STOCK_ADJUSTMENTS TABLE
-- For Staff Gudang to log stock opname/adjustments
-- ============================================
CREATE TABLE IF NOT EXISTS stock_adjustments (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id),
  jenis_penyesuaian VARCHAR(50) CHECK(jenis_penyesuaian IN ('Stock Opname', 'Barang Rusak', 'Barang Hilang', 'Koreksi Data', 'Lainnya')) NOT NULL,
  qty_sebelum INTEGER NOT NULL,
  qty_penyesuaian INTEGER NOT NULL,
  qty_sesudah INTEGER NOT NULL,
  keterangan TEXT,
  user_id BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_adjustments_product ON stock_adjustments(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_adjustments_created_at ON stock_adjustments(created_at);

-- ============================================
-- 4. ADD COLUMNS TO PRODUCTS TABLE
-- Add buy_price (harga beli) and sell_price (harga jual) for procurement tracking
-- ============================================
ALTER TABLE products ADD COLUMN IF NOT EXISTS harga_beli DECIMAL(15,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS harga_jual DECIMAL(15,2);

-- Migrate existing 'harga' to 'harga_jual' if harga_jual is null
UPDATE products SET harga_jual = harga WHERE harga_jual IS NULL;
UPDATE products SET harga_beli = harga * 0.7 WHERE harga_beli IS NULL; -- Estimate 30% margin

-- ============================================
-- 5. INSERT SAMPLE RESTOCK REQUESTS DATA
-- ============================================
DO $$
DECLARE
  gudang_user_id BIGINT;
  product_ssd_id BIGINT;
  product_laptop_id BIGINT;
BEGIN
  -- Get gudang user ID (Rifki)
  SELECT id INTO gudang_user_id FROM users WHERE role = 'gudang' LIMIT 1;
  
  -- Get product IDs with low stock
  SELECT id INTO product_ssd_id FROM products WHERE sku = 'SSD-SAM-001';
  SELECT id INTO product_laptop_id FROM products WHERE sku = 'LAP-HP-002';
  
  -- Insert restock requests
  IF gudang_user_id IS NOT NULL AND product_ssd_id IS NOT NULL THEN
    INSERT INTO restock_requests (product_id, qty_requested, alasan, status, requested_by)
    VALUES 
      (product_ssd_id, 20, 'Stok kritis, hanya tersisa 3 unit', 'Pending', gudang_user_id),
      (product_laptop_id, 10, 'Anticipasi permintaan tinggi bulan depan', 'Pending', gudang_user_id)
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- ============================================
-- 6. INSERT SAMPLE STOCK ADJUSTMENTS DATA
-- ============================================
DO $$
DECLARE
  gudang_user_id BIGINT;
  product_mon_id BIGINT;
  current_stock INTEGER;
BEGIN
  -- Get gudang user ID (Rifki)
  SELECT id INTO gudang_user_id FROM users WHERE role = 'gudang' LIMIT 1;
  
  -- Get product ID
  SELECT id, stok INTO product_mon_id, current_stock FROM products WHERE sku = 'MON-LG-001';
  
  -- Insert sample stock adjustment
  IF gudang_user_id IS NOT NULL AND product_mon_id IS NOT NULL THEN
    INSERT INTO stock_adjustments (product_id, jenis_penyesuaian, qty_sebelum, qty_penyesuaian, qty_sesudah, keterangan, user_id)
    VALUES 
      (product_mon_id, 'Stock Opname', current_stock, 0, current_stock, 'Stock opname bulanan - hasil sesuai', gudang_user_id);
  END IF;
END $$;

-- ============================================
-- 7. CREATE FUNCTION: Update stock automatically
-- ============================================
CREATE OR REPLACE FUNCTION update_product_stock()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Update product stock based on adjustment
    UPDATE products 
    SET stok = NEW.qty_sesudah 
    WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for stock_adjustments
DROP TRIGGER IF EXISTS trigger_update_stock ON stock_adjustments;
CREATE TRIGGER trigger_update_stock
  AFTER INSERT ON stock_adjustments
  FOR EACH ROW
  EXECUTE FUNCTION update_product_stock();

-- ============================================
-- 8. CREATE RPC FUNCTIONS for Stock Operations
-- ============================================

-- Increment stock function (for receiving goods)
CREATE OR REPLACE FUNCTION increment_stock(
  product_id_param BIGINT,
  qty_param INTEGER
) RETURNS VOID AS $$
BEGIN
  UPDATE products 
  SET stok = stok + qty_param 
  WHERE id = product_id_param;
END;
$$ LANGUAGE plpgsql;

-- Decrement stock function (for sales/packing)
CREATE OR REPLACE FUNCTION decrement_stock(
  product_id_param BIGINT,
  qty_param INTEGER
) RETURNS VOID AS $$
BEGIN
  UPDATE products 
  SET stok = stok - qty_param 
  WHERE id = product_id_param;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- SCHEMA UPDATE COMPLETED
-- ============================================
-- New features ready:
-- 1. User status (Active/Offline) for Admin's User Management
-- 2. Restock Requests table for Gudang → Admin flow
-- 3. Stock Adjustments table for Gudang stock opname
-- 4. Buy/Sell price tracking on Products
-- 5. Automatic stock update triggers
-- 6. RPC functions for atomic stock operations
