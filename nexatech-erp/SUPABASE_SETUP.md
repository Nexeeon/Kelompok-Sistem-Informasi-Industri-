# 🔗 NEXATECH ERP - Setup Supabase

Panduan lengkap menghubungkan NEXATECH ERP ke database Supabase.

---

## 📋 Prerequisites

✅ Akun Supabase sudah dibuat  
✅ Project Supabase sudah dibuat  
✅ Sudah punya keys:
  - **Project URL**
  - **Anon/Public Key**
  - **Service Role Key**

---

## 🚀 Langkah Setup

### **Step 1: Setup Environment Variables**

Buka file `.env.local` di root project:

```bash
d:\NEXATECH SII\nexatech-erp\.env.local
```

**Edit file tersebut dan ganti dengan keys dari Supabase Anda:**

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_public_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

**Cara mendapatkan keys:**

1. Buka **Supabase Dashboard**: https://supabase.com/dashboard
2. Pilih project Anda
3. Klik **Settings** (⚙️ icon) di sidebar kiri
4. Klik **API** di submenu
5. Copy keys:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** → `SUPABASE_SERVICE_ROLE_KEY`

**⚠️ PENTING:** 
- File `.env.local` sudah di-ignore oleh git (tidak akan ter-commit)
- **JANGAN share Service Role Key** ke publik!

---

### **Step 2: Jalankan SQL Schema**

Buka file SQL schema yang sudah disiapkan:

```bash
d:\NEXATECH SII\nexatech-erp\supabase\schema.sql
```

**Cara menjalankan:**

1. Buka **Supabase Dashboard**
2. Pilih project Anda
3. Klik **SQL Editor** di sidebar kiri
4. Klik **New Query**
5. **Copy semua isi file `schema.sql`** dan paste ke editor
6. Klik **Run** (atau tekan Ctrl+Enter)

**Tunggu proses selesai!**

Script ini akan:
- ✅ Membuat 8 tabel (users, products, suppliers, customers, sales_orders, sales_order_items, restock_orders, stock_logs)
- ✅ Membuat indexes untuk performa
- ✅ Insert sample data (4 users, 8 products, 4 suppliers, 4 customers, 3 sales orders, 3 restock orders)

---

### **Step 3: (Optional) Buat Database Function untuk Critical Stock**

Untuk performa lebih baik di dashboard Manajer, buat function ini:

**Di SQL Editor, run query berikut:**

```sql
CREATE OR REPLACE FUNCTION get_critical_stock_count()
RETURNS INTEGER AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::INTEGER
    FROM products
    WHERE stok <= stok_minimum
  );
END;
$$ LANGUAGE plpgsql;
```

Klik **Run**.

---

### **Step 4: Verifikasi Data**

Cek apakah data sudah ter-insert dengan benar:

**Di SQL Editor, run:**

```sql
-- Cek users
SELECT * FROM users;

-- Cek products
SELECT * FROM products;

-- Cek restock orders
SELECT * FROM restock_orders;
```

**Expected results:**
- ✅ 4 users (Winne, Imelda, Habibie, Rifki)
- ✅ 8 products (Laptop ASUS, Laptop HP, Monitor LG, dll.)
- ✅ 3 restock orders

---

### **Step 5: Restart Development Server**

Stop server yang sedang berjalan (Ctrl+C di terminal), lalu restart:

```bash
cd "d:\NEXATECH SII\nexatech-erp"
npm run dev
```

**Server akan berjalan di:** http://localhost:3000

---

## 🔐 Test Login dengan Supabase

**Buka aplikasi:** http://localhost:3000

**Login credentials** (sama seperti sebelumnya):

| Email | Password |
|-------|----------|
| winne@nexatech.id | password123 |
| imelda@nexatech.id | password123 |
| habibie@nexatech.id | password123 |
| rifki@nexatech.id | password123 |

**Jika login berhasil**, berarti koneksi Supabase sudah OK! ✅

---

## 🧪 Test Fitur yang Sudah Dimigrasi

### ✅ **Login** (Supabase)
- Buka http://localhost:3000
- Login dengan salah satu akun
- Harus berhasil redirect ke dashboard

### ✅ **Products API** (Supabase)
Test menggunakan browser atau Postman:

**GET all products:**
```
http://localhost:3000/api/products
```

**GET products dengan search:**
```
http://localhost:3000/api/products?search=laptop
```

**GET produk stok kritis:**
```
http://localhost:3000/api/products?kritis=true
```

### ✅ **Pengadaan API** (Supabase)

**GET all PO:**
```
http://localhost:3000/api/pengadaan
```

**GET PO menunggu approval:**
```
http://localhost:3000/api/pengadaan?status_pembayaran=Menunggu
```

**GET PO yang sudah lunas:**
```
http://localhost:3000/api/pengadaan?status_pembayaran=Lunas
```

### ✅ **Manajer Dashboard** (Supabase)
- Login sebagai Winne
- Lihat KPI Cards → harus tampil data
- Lihat tabel PO menunggu approval → harus ada data
- Klik "Verifikasi & Bayar" → status harus berubah

---

## 📊 Struktur Database Supabase

```
users (4 records)
├── id (bigserial)
├── nama
├── email (unique)
├── password (hashed)
├── role (manajer/admin/sales/gudang)
└── created_at

products (8 records)
├── id (bigserial)
├── sku (unique)
├── nama_produk
├── kategori
├── harga
├── stok
├── stok_minimum
└── lokasi_rak

suppliers (4 records)
├── id (bigserial)
├── nama_supplier
├── kontak
└── alamat

customers (4 records)
├── id (bigserial)
├── nama_pelanggan
├── telepon
├── email
└── alamat

sales_orders (3 records)
├── id (bigserial)
├── no_pesanan (unique)
├── customer_id (FK)
├── sales_id (FK)
├── tanggal
├── total_harga
└── status

sales_order_items
├── id (bigserial)
├── sales_order_id (FK)
├── product_id (FK)
├── qty
├── harga_satuan
└── subtotal

restock_orders (3 records)
├── id (bigserial)
├── no_po (unique)
├── product_id (FK)
├── supplier_id (FK)
├── qty
├── total_biaya
├── status_pembayaran
├── status_pengiriman
├── requested_by (FK)
├── approved_by (FK)
└── created_at

stock_logs
├── id (bigserial)
├── product_id (FK)
├── jenis_transaksi
├── jumlah
├── keterangan
├── user_id (FK)
└── created_at
```

---

## 🔧 API Endpoints yang Sudah Migrasi

### ✅ Authentication
- `POST /api/auth/login` - Login dengan Supabase

### ✅ Products (NEW!)
- `GET /api/products` - Get all products
- `GET /api/products?search=keyword` - Search products
- `GET /api/products?kritis=true` - Get critical stock only
- `POST /api/products` - Create new product
- `PUT /api/products` - Update product
- `DELETE /api/products?id={id}` - Delete product

### ✅ Pengadaan (NEW!)
- `GET /api/pengadaan` - Get all restock orders
- `GET /api/pengadaan?status_pembayaran=Menunggu` - Filter by payment status
- `GET /api/pengadaan?status_pengiriman=Dikirim` - Filter by delivery status
- `POST /api/pengadaan` - Create new PO
- `PUT /api/pengadaan` - Update PO status
- `DELETE /api/pengadaan?id={id}` - Delete PO

### ✅ Manajer
- `GET /api/manajer/dashboard` - Dashboard data (Supabase)
- `POST /api/manajer/verifikasi` - Approve/reject PO (Supabase)

---

## 🎯 Yang Masih Perlu Dimigrasi

Dashboard API endpoints yang masih menggunakan SQLite:

- ❌ `/api/admin/dashboard`
- ❌ `/api/sales/dashboard`
- ❌ `/api/sales/search-product`
- ❌ `/api/gudang/dashboard`
- ❌ `/api/gudang/process-packing`
- ❌ `/api/gudang/verify-arrival`

**Saya bisa migrasi semua jika Anda inginkan, atau fokus ke 3 endpoint utama dulu?**

---

## 🐛 Troubleshooting

### Error: "Missing environment variables"
**Solusi:**
- Pastikan file `.env.local` sudah dibuat
- Pastikan keys sudah di-paste dengan benar
- Restart server: `npm run dev`

### Error: "relation does not exist"
**Solusi:**
- Pastikan SQL schema sudah dijalankan di Supabase SQL Editor
- Cek di **Database** → **Tables** apakah tabel sudah dibuat

### Error: "Invalid API key"
**Solusi:**
- Cek lagi keys di Supabase Dashboard → Settings → API
- Pastikan tidak ada spasi di awal/akhir key
- Gunakan **service_role** key untuk `SUPABASE_SERVICE_ROLE_KEY`

### Login gagal
**Solusi:**
- Pastikan tabel `users` sudah ada data
- Run query: `SELECT * FROM users;` di SQL Editor
- Jika kosong, run ulang bagian INSERT dari `schema.sql`

### Data tidak muncul di dashboard
**Solusi:**
- Cek browser console (F12) untuk error
- Cek Network tab untuk melihat API response
- Pastikan server sudah restart setelah edit `.env.local`

---

## 📚 Resources

- **Supabase Docs**: https://supabase.com/docs
- **Supabase JS Client**: https://supabase.com/docs/reference/javascript
- **PostgreSQL Docs**: https://www.postgresql.org/docs/

---

## ✅ Checklist Setup

- [ ] Keys Supabase sudah di-paste ke `.env.local`
- [ ] SQL schema sudah dijalankan di Supabase SQL Editor
- [ ] Tabel sudah dibuat (cek di Database → Tables)
- [ ] Sample data sudah ter-insert (4 users, 8 products, dll)
- [ ] Server sudah restart
- [ ] Login berhasil
- [ ] Dashboard Manajer menampilkan data
- [ ] API Products berfungsi
- [ ] API Pengadaan berfungsi

---

**🎉 Setup Supabase Selesai!**

Aplikasi NEXATECH ERP sekarang terhubung dengan database Supabase di cloud!

**Next steps:**
1. Test semua fitur Login, Products, Pengadaan
2. Migrasi endpoint lainnya (Admin, Sales, Gudang) jika diperlukan
3. Deploy aplikasi ke production (Vercel/Netlify)

---

**Need help?** Check error di browser console atau Supabase logs di Dashboard → Logs.
