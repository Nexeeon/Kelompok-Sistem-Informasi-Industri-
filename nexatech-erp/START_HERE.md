# 🚀 NEXATECH ERP - START HERE

## ✅ Aplikasi Sudah Siap Digunakan!

**Development server sudah berjalan di:**  
🌐 **http://localhost:3000**

**Status:**
- ✅ Dependencies installed
- ✅ Database initialized dengan sample data
- ✅ Server running
- ✅ Siap untuk testing & demo

---

## 🎯 Yang Harus Dilakukan Sekarang

### 1️⃣ Buka Browser
Akses: **http://localhost:3000**

### 2️⃣ Login dengan Salah Satu Akun Demo

Semua akun menggunakan password: **`password123`**

| Klik Quick Login | Atau Ketik Manual |
|------------------|-------------------|
| **Winne (manajer)** | Email: `winne@nexatech.id` |
| **Imelda (admin)** | Email: `imelda@nexatech.id` |
| **Habibie (sales)** | Email: `habibie@nexatech.id` |
| **Rifki (gudang)** | Email: `rifki@nexatech.id` |

### 3️⃣ Eksplorasi Dashboard
Setiap role memiliki dashboard dan fitur yang berbeda!

---

## 🎬 Demo Flow (Recommended)

### **Alur 1: Sales Order Process** (5 menit)

1. **Login as Habibie (Sales)**
   - Lihat 2 pesanan dengan status "Menunggu Gudang"
   - Gunakan widget "Cek Cepat Ketersediaan Stok"
   - Ketik: "laptop" atau "monitor"
   - Lihat stok real-time

2. **Switch to Rifki (Gudang)**
   - Logout → Login rifki@nexatech.id
   - Lihat "Antrean Picking & Packing"
   - Klik **"Proses Packing & Update Stok"**
   - ✨ Stok berkurang otomatis, status pesanan berubah!

3. **Switch back to Habibie**
   - Lihat status pesanan sudah "Siap Dikirim"

---

### **Alur 2: Restock Process** (5 menit)

1. **Login as Rifki (Gudang)**
   - Scroll ke "Peringatan Stok Terbatas"
   - Samsung SSD hanya 3 unit (minimum 10)
   - Klik **"Ajukan Restock ke Admin"**

2. **Login as Imelda (Admin)**
   - Lihat "Permintaan Stok Terbatas dari Gudang"
   - Samsung SSD ditampilkan
   - Lihat "Monitoring Pengadaan ke Pemasok"
   - 2 PO menunggu approval Manajer

3. **Login as Winne (Manajer)**
   - Lihat "Antrean Verifikasi & Pembayaran Restock"
   - 2 PO menunggu (PO-2026-001: Rp 39.000.000)
   - Klik **"Verifikasi & Bayar"**
   - ✨ Status berubah "Lunas" dan "Dikirim"

4. **Back to Rifki (Gudang)**
   - Lihat "Verifikasi Kedatangan Barang"
   - PO-2026-002 (Laptop HP) sudah lunas & dikirim
   - Klik **"Verifikasi Kedatangan & Tambah Stok"**
   - ✨ Stok bertambah 10 unit otomatis!

5. **Verify Stock Update**
   - Login any role
   - Search "Laptop HP" di widget cek stok
   - Stok sudah bertambah dari 8 → 18 unit

---

## 📊 Fitur Utama yang Bisa Dicoba

### ✨ Working Features:
- ✅ Login & role-based redirect
- ✅ 4 Dashboard berbeda (Manajer, Admin, Sales, Gudang)
- ✅ KPI Cards real-time dari database
- ✅ Verifikasi & pembayaran PO (Manajer)
- ✅ Process packing dengan stock update (Gudang)
- ✅ Verifikasi barang masuk dengan stock update (Gudang)
- ✅ Search produk real-time (Sales)
- ✅ Monitoring status pesanan
- ✅ Stock critical warning
- ✅ Status tracking dengan badges

### 🔄 Placeholder (Coming Soon):
- Form lengkap create sales order
- Form lengkap create PO
- CRUD master data
- Export PDF/Excel
- Grafik visualisasi

---

## 📁 Dokumentasi Lengkap

| File | Isi |
|------|-----|
| **README.md** | Overview lengkap proyek |
| **QUICKSTART.md** | Panduan cepat penggunaan |
| **PROJECT_SUMMARY.md** | Ringkasan fitur & statistik |
| **TECHNICAL_NOTES.md** | Detail teknis & code patterns |
| **DEPLOYMENT.md** | Panduan deploy production |
| **START_HERE.md** | File ini - quick start |

---

## 🛑 Stop Server (Jika Perlu)

Jika ingin stop development server:

**Option 1: Di terminal yang menjalankan server**
```
Tekan Ctrl + C
```

**Option 2: Tutup terminal**

---

## 🔄 Restart Server

```bash
cd "d:\NEXATECH SII\nexatech-erp"
npm run dev
```

Server akan berjalan di **http://localhost:3000**

---

## 🗄️ Reset Database (Jika Perlu)

Jika ingin reset semua data ke kondisi awal:

```bash
# Hapus database lama
Remove-Item nexatech.db -Force

# Buat database baru dengan sample data
npm run db:init

# Restart server
npm run dev
```

---

## 📊 Sample Data yang Tersedia

### Users (4):
- Winne (Manajer)
- Imelda (Admin)
- Habibie (Sales)
- Rifki (Gudang)

### Products (8):
- Laptop ASUS (15 unit, Rak A-01)
- Laptop HP (8 unit, Rak A-02)
- Monitor LG (25 unit, Rak B-01)
- Printer Epson (12 unit, Rak C-01)
- Router TP-Link (30 unit, Rak D-01)
- Keyboard Logitech (20 unit, Rak E-01)
- **SSD Samsung (3 unit - KRITIS, Rak F-01)** ⚠️
- RAM Corsair (18 unit, Rak F-02)

### Customers (4):
- PT Maju Jaya Teknologi
- CV Digital Nusantara
- Budi Santoso
- PT Cipta Komputer

### Suppliers (4):
- PT Distributor ASUS Indonesia
- PT HP Technology Indonesia
- PT LG Electronics Indonesia
- PT Epson Indonesia

### Sales Orders (3):
- SO-2026-001: 2x Laptop ASUS → **Menunggu Gudang**
- SO-2026-002: Laptop HP, Printer, 3x RAM → **Menunggu Gudang**
- SO-2026-003: 3x Monitor LG → **Selesai**

### Restock Orders (3):
- PO-2026-001: 20x SSD Samsung → **Menunggu** approval
- PO-2026-002: 10x Laptop HP → **Lunas**, siap verifikasi
- PO-2026-003: 5x Printer Epson → **Menunggu** approval

---

## 🎨 Tips Navigasi

1. **Sidebar** untuk navigasi antar menu (hanya tersedia setelah login)
2. **Logout** button di bagian bawah sidebar
3. **Status badges** menggunakan warna monokrom untuk membedakan status
4. **KPI Cards** di atas menampilkan ringkasan data penting
5. **Tombol aksi** langsung di tabel untuk proses cepat

---

## ⚡ Quick Actions

### Test Stock Update Flow:
```
1. Login Rifki → Process Packing (SO-2026-001)
2. Login Habibie → See order status changed
3. Login Habibie → Search "Laptop ASUS"
4. See stock decreased: 15 → 13 unit
```

### Test Restock Flow:
```
1. Login Winne → Approve PO-2026-001
2. Login Rifki → Verify arrival PO-2026-002
3. Login Habibie → Search "Laptop HP"
4. See stock increased: 8 → 18 unit
```

---

## 🆘 Troubleshooting

### Server tidak bisa diakses?
- Pastikan server masih running
- Cek terminal ada error atau tidak
- Restart: `npm run dev`

### Login tidak bisa?
- Password: `password123` (semua akun)
- Clear browser cache/cookies
- Coba incognito mode

### Data tidak muncul?
- Cek console browser (F12) ada error?
- Restart server
- Reset database: `npm run db:init`

---

## 📞 Next Steps

1. ✅ **Testing**: Coba semua fitur dengan 4 role berbeda
2. 📸 **Screenshot**: Ambil screenshot setiap dashboard untuk dokumentasi
3. 📝 **Notes**: Catat fitur yang perlu ditambahkan
4. 🚀 **Present**: Siap untuk demo ke stakeholder!

---

## 🎉 Selamat!

Aplikasi **NEXATECH ERP** sudah siap digunakan!

**Teknologi yang digunakan:**
- ⚛️ Next.js 15 + TypeScript
- 🎨 Tailwind CSS (Monochrome Design)
- 🗄️ SQLite Database
- 🔐 bcrypt Authentication
- 📊 Real-time Data Processing

**Status: FULLY FUNCTIONAL** ✅

Nikmati eksplorasi aplikasi!

---

**Need help?** Check other documentation files or restart fresh:
```bash
npm run db:init  # Reset data
npm run dev      # Start server
```

**🌐 Access: http://localhost:3000**
