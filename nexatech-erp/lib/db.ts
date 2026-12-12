import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

const dbPath = path.join(process.cwd(), 'nexatech.db');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

export function initDatabase() {
  // Create users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama VARCHAR(100) NOT NULL,
      email VARCHAR(100) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role TEXT CHECK(role IN ('manajer', 'admin', 'sales', 'gudang')) NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create products table
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku VARCHAR(50) UNIQUE NOT NULL,
      nama_produk VARCHAR(150) NOT NULL,
      kategori VARCHAR(50) NOT NULL,
      harga DECIMAL(15,2) NOT NULL,
      stok INTEGER NOT NULL DEFAULT 0,
      stok_minimum INTEGER NOT NULL DEFAULT 10,
      lokasi_rak VARCHAR(50)
    )
  `);

  // Create customers table
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_pelanggan VARCHAR(150) NOT NULL,
      telepon VARCHAR(30),
      email VARCHAR(100),
      alamat TEXT
    )
  `);

  // Create suppliers table
  db.exec(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_supplier VARCHAR(150) NOT NULL,
      kontak VARCHAR(50),
      alamat TEXT
    )
  `);

  // Create sales_orders table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sales_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      no_pesanan VARCHAR(50) UNIQUE NOT NULL,
      customer_id INTEGER NOT NULL,
      sales_id INTEGER NOT NULL,
      tanggal DATETIME DEFAULT CURRENT_TIMESTAMP,
      total_harga DECIMAL(15,2) NOT NULL,
      status TEXT CHECK(status IN ('Draft', 'Menunggu Gudang', 'Diproses Gudang', 'Siap Dikirim', 'Selesai', 'Dibatalkan')) NOT NULL DEFAULT 'Draft',
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (sales_id) REFERENCES users(id)
    )
  `);

  // Create sales_order_items table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sales_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sales_order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      harga_satuan DECIMAL(15,2) NOT NULL,
      subtotal DECIMAL(15,2) NOT NULL,
      FOREIGN KEY (sales_order_id) REFERENCES sales_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  // Create restock_orders table
  db.exec(`
    CREATE TABLE IF NOT EXISTS restock_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      no_po VARCHAR(50) UNIQUE NOT NULL,
      product_id INTEGER NOT NULL,
      supplier_id INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      total_biaya DECIMAL(15,2) NOT NULL,
      status_pembayaran TEXT CHECK(status_pembayaran IN ('Menunggu', 'Lunas', 'Ditolak')) NOT NULL DEFAULT 'Menunggu',
      status_pengiriman TEXT CHECK(status_pengiriman IN ('Menunggu Pembayaran', 'Dikirim', 'Tiba di Gudang')) NOT NULL DEFAULT 'Menunggu Pembayaran',
      requested_by INTEGER NOT NULL,
      approved_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
      FOREIGN KEY (requested_by) REFERENCES users(id),
      FOREIGN KEY (approved_by) REFERENCES users(id)
    )
  `);

  // Create stock_logs table
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      jenis_transaksi TEXT CHECK(jenis_transaksi IN ('Masuk', 'Keluar', 'Penyesuaian')) NOT NULL,
      jumlah INTEGER NOT NULL,
      keterangan VARCHAR(255),
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Insert default users
  const hashedPassword = bcrypt.hashSync('password123', 10);
  
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (nama, email, password, role)
    VALUES (?, ?, ?, ?)
  `);

  insertUser.run('Winne', 'winne@nexatech.id', hashedPassword, 'manajer');
  insertUser.run('Imelda', 'imelda@nexatech.id', hashedPassword, 'admin');
  insertUser.run('Habibie', 'habibie@nexatech.id', hashedPassword, 'sales');
  insertUser.run('Rifki', 'rifki@nexatech.id', hashedPassword, 'gudang');

  // Insert sample products
  const insertProduct = db.prepare(`
    INSERT OR IGNORE INTO products (sku, nama_produk, kategori, harga, stok, stok_minimum, lokasi_rak)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertProduct.run('LAP-AS-001', 'Laptop ASUS VivoBook 14 i5-1135G7 8GB 512GB SSD', 'Laptop', 7500000, 15, 5, 'Rak A-01');
  insertProduct.run('LAP-HP-002', 'Laptop HP Pavilion 15 Ryzen 5 5500U 16GB 512GB', 'Laptop', 8200000, 8, 5, 'Rak A-02');
  insertProduct.run('MON-LG-001', 'Monitor LG 24" IPS Full HD 75Hz', 'Monitor', 1850000, 25, 10, 'Rak B-01');
  insertProduct.run('PRN-EPS-001', 'Printer Epson L3250 All-in-One Wi-Fi', 'Printer', 2450000, 12, 5, 'Rak C-01');
  insertProduct.run('NET-TP-001', 'TP-Link Router Wi-Fi 6 AX3000 Dual Band', 'Jaringan', 850000, 30, 15, 'Rak D-01');
  insertProduct.run('KEY-LOG-001', 'Logitech MX Keys Wireless Keyboard', 'Aksesori', 1650000, 20, 10, 'Rak E-01');
  insertProduct.run('SSD-SAM-001', 'Samsung 970 EVO Plus NVMe SSD 1TB', 'Komponen', 1950000, 3, 10, 'Rak F-01');
  insertProduct.run('RAM-COR-001', 'Corsair Vengeance DDR4 16GB 3200MHz', 'Komponen', 950000, 18, 10, 'Rak F-02');

  // Insert sample customers
  const insertCustomer = db.prepare(`
    INSERT OR IGNORE INTO customers (nama_pelanggan, telepon, email, alamat)
    VALUES (?, ?, ?, ?)
  `);

  insertCustomer.run('PT Maju Jaya Teknologi', '0812-3456-7890', 'purchasing@majujaya.co.id', 'Jl. Sudirman No. 123, Jakarta Pusat');
  insertCustomer.run('CV Digital Nusantara', '0813-5678-9012', 'admin@digitalnusantara.com', 'Jl. Gatot Subroto 45, Bandung');
  insertCustomer.run('Budi Santoso', '0821-9876-5432', 'budi.santoso@email.com', 'Jl. Ahmad Yani 78, Surabaya');
  insertCustomer.run('PT Cipta Komputer', '0856-1234-5678', 'procurement@ciptakomputer.id', 'Jl. HR Rasuna Said 90, Jakarta Selatan');

  // Insert sample suppliers
  const insertSupplier = db.prepare(`
    INSERT OR IGNORE INTO suppliers (nama_supplier, kontak, alamat)
    VALUES (?, ?, ?)
  `);

  insertSupplier.run('PT Distributor ASUS Indonesia', '021-5550-1234', 'Kawasan Industri Jakarta, Cakung');
  insertSupplier.run('PT HP Technology Indonesia', '021-5550-5678', 'BSD City, Tangerang Selatan');
  insertSupplier.run('PT LG Electronics Indonesia', '021-5550-9012', 'MM2100 Industrial Town, Bekasi');
  insertSupplier.run('PT Epson Indonesia', '021-5550-3456', 'Jl. Rasuna Said, Jakarta Selatan');

  // Insert sample sales orders
  const insertSalesOrder = db.prepare(`
    INSERT OR IGNORE INTO sales_orders (no_pesanan, customer_id, sales_id, total_harga, status)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertSalesOrderItem = db.prepare(`
    INSERT OR IGNORE INTO sales_order_items (sales_order_id, product_id, qty, harga_satuan, subtotal)
    VALUES (?, ?, ?, ?, ?)
  `);

  // Get Habibie's ID (sales)
  const salesUser = db.prepare("SELECT id FROM users WHERE role = 'sales'").get() as any;

  // Sample Order 1
  insertSalesOrder.run('SO-2026-001', 1, salesUser.id, 15000000, 'Menunggu Gudang');
  const orderId1 = db.prepare("SELECT id FROM sales_orders WHERE no_pesanan = 'SO-2026-001'").get() as any;
  if (orderId1) {
    insertSalesOrderItem.run(orderId1.id, 1, 2, 7500000, 15000000); // 2x Laptop ASUS
  }

  // Sample Order 2
  insertSalesOrder.run('SO-2026-002', 2, salesUser.id, 11250000, 'Menunggu Gudang');
  const orderId2 = db.prepare("SELECT id FROM sales_orders WHERE no_pesanan = 'SO-2026-002'").get() as any;
  if (orderId2) {
    insertSalesOrderItem.run(orderId2.id, 2, 1, 8200000, 8200000); // 1x Laptop HP
    insertSalesOrderItem.run(orderId2.id, 4, 1, 2450000, 2450000); // 1x Printer Epson
    insertSalesOrderItem.run(orderId2.id, 7, 3, 950000, 2850000); // 3x RAM
  }

  // Sample Order 3 - Completed
  insertSalesOrder.run('SO-2026-003', 3, salesUser.id, 5550000, 'Selesai');
  const orderId3 = db.prepare("SELECT id FROM sales_orders WHERE no_pesanan = 'SO-2026-003'").get() as any;
  if (orderId3) {
    insertSalesOrderItem.run(orderId3.id, 3, 3, 1850000, 5550000); // 3x Monitor LG
  }

  // Insert sample restock orders
  const insertRestockOrder = db.prepare(`
    INSERT OR IGNORE INTO restock_orders 
    (no_po, product_id, supplier_id, qty, total_biaya, status_pembayaran, status_pengiriman, requested_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Get Rifki's ID (gudang)
  const gudangUser = db.prepare("SELECT id FROM users WHERE role = 'gudang'").get() as any;

  // Sample Restock 1 - Waiting for manager approval
  insertRestockOrder.run('PO-2026-001', 7, 1, 20, 39000000, 'Menunggu', 'Menunggu Pembayaran', gudangUser.id);

  // Sample Restock 2 - Paid, in delivery
  insertRestockOrder.run('PO-2026-002', 2, 2, 10, 82000000, 'Lunas', 'Dikirim', gudangUser.id);

  // Sample Restock 3 - Waiting for approval
  insertRestockOrder.run('PO-2026-003', 4, 4, 5, 12250000, 'Menunggu', 'Menunggu Pembayaran', gudangUser.id);

  console.log('✅ Database initialized with sample data');
}

export default db;
