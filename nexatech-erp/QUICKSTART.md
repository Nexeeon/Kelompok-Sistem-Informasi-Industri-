# NEXATECH ERP - Quick Start Guide

## 🚀 Memulai Aplikasi

Aplikasi sudah diinisialisasi dan siap digunakan!

### Status Saat Ini
✅ Dependencies terinstall  
✅ Database terinisialisasi dengan sample data  
✅ Development server berjalan di: **http://localhost:3000**

---

## 🔐 Login ke Sistem

Buka browser dan akses: **http://localhost:3000**

### Akun Demo yang Tersedia

Semua akun menggunakan password: **password123**

| Email | Role | Akses Dashboard |
|-------|------|-----------------|
| winne@nexatech.id | **Manajer** | Verifikasi & pembayaran PO, laporan penjualan & stok |
| imelda@nexatech.id | **Admin** | Kelola master data, buat PO ke pemasok |
| habibie@nexatech.id | **Staf Sales** | Buat pesanan penjualan, cek stok |
| rifki@nexatech.id | **Staf Gudang** | Proses packing, verifikasi barang masuk |

---

## 🎯 Alur Simulasi End-to-End

### **Skenario 1: Proses Pesanan Penjualan**

1. **Login sebagai Habibie (Sales)**
   - Email: `habibie@nexatech.id`
   - Password: `password123`
   
2. **Lihat Dashboard Sales**
   - Terdapat 2 pesanan dengan status "Menunggu Gudang"
   - Gunakan widget "Cek Cepat Ketersediaan Stok" untuk melihat stok real-time

3. **Logout, lalu Login sebagai Rifki (Gudang)**
   - Email: `rifki@nexatech.id`
   
4. **Proses Packing**
   - Lihat "Antrean Picking & Packing"
   - Klik tombol **"Proses Packing & Update Stok"**
   - Sistem akan otomatis:
     - Mengurangi stok produk
     - Mencatat log mutasi stok
     - Mengubah status pesanan menjadi "Siap Dikirim"

5. **Kembali Login sebagai Habibie**
   - Lihat status pesanan sudah berubah menjadi "Siap Dikirim"

---

### **Skenario 2: Pengadaan & Restock**

1. **Login sebagai Rifki (Gudang)**
   - Lihat panel "Peringatan Stok Terbatas"
   - Produk **Samsung SSD** memiliki stok kritis (3 unit, minimum 10)
   - Klik **"Ajukan Restock ke Admin"** (simulasi notifikasi)

2. **Login sebagai Imelda (Admin)**
   - Email: `imelda@nexatech.id`
   - Lihat "Permintaan Stok Terbatas dari Gudang"
   - Produk Samsung SSD ditampilkan dengan status "Stok Kritis"
   - Klik **"+ Buat Pesanan Pemasok"** (modal simulasi)
   - Lihat "Monitoring Pengadaan ke Pemasok" - terdapat 3 PO:
     - PO-2026-001: Menunggu pembayaran Manajer
     - PO-2026-002: Sudah lunas, dalam pengiriman
     - PO-2026-003: Menunggu pembayaran Manajer

3. **Login sebagai Winne (Manajer)**
   - Email: `winne@nexatech.id`
   - Lihat "Antrean Verifikasi & Pembayaran Restock"
   - 2 PO menunggu approval (PO-2026-001 dan PO-2026-003)
   - Klik **"Verifikasi & Bayar"** pada PO-2026-001
   - Status berubah menjadi "Lunas" dan "Dikirim"

4. **Login kembali sebagai Rifki (Gudang)**
   - Lihat "Verifikasi Kedatangan Barang (Restock)"
   - PO-2026-002 yang sudah lunas dan dikirim muncul
   - Klik **"Verifikasi Kedatangan & Tambah Stok"**
   - Sistem otomatis:
     - Menambah stok produk
     - Mencatat log mutasi stok masuk
     - Mengubah status pengiriman menjadi "Tiba di Gudang"

5. **Cek stok produk terkait**
   - Login sebagai Sales/Admin
   - Gunakan fitur cek stok
   - Stok produk sudah bertambah sesuai qty PO

---

## 📊 Fitur-Fitur Utama yang Bisa Dicoba

### Dashboard Manajer (Winne)
- ✅ KPI Cards: Total penjualan, pesanan selesai, menunggu verifikasi, stok kritis
- ✅ Verifikasi & pembayaran PO dengan tombol aksi
- ✅ Visualisasi data penjualan bulanan (placeholder)

### Dashboard Admin (Imelda)
- ✅ Monitoring pengadaan ke pemasok
- ✅ Tracking status pembayaran dan pengiriman
- ✅ Panel permintaan restock dari gudang
- ✅ Master data products, suppliers, customers (placeholder CRUD)

### Dashboard Sales (Habibie)
- ✅ Pemantauan status pesanan real-time
- ✅ Widget cek ketersediaan stok dengan search
- ✅ KPI tracking pesanan harian
- ✅ Tombol buat pesanan baru (formulir lengkap - fase berikutnya)

### Dashboard Gudang (Rifki)
- ✅ Antrean picking & packing dengan lokasi rak
- ✅ Verifikasi kedatangan barang restock
- ✅ Peringatan stok kritis dengan tombol ajukan restock
- ✅ Total unit barang di gudang

---

## 🎨 Desain UI

Aplikasi menggunakan desain monokrom minimalis:
- Background: Putih bersih (#FFFFFF)
- Border & garis: Abu-abu terang (#E5E7EB)
- Tombol primary: Hitam (#111827)
- Teks: Hierarki abu-abu untuk readability
- Badge status: Variasi monokrom dengan kontras tinggi

---

## 🛠️ Commands Berguna

### Stop Development Server
```bash
# Terminal baru atau gunakan Ctrl+C di terminal yang menjalankan dev server
```

### Restart Development Server
```bash
npm run dev
```

### Reset Database (hapus data lama & buat ulang)
```bash
# Hapus file database
rm nexatech.db

# Inisialisasi ulang
npm run db:init
```

### Build untuk Production
```bash
npm run build
npm start
```

---

## 📁 File Penting

| File | Deskripsi |
|------|-----------|
| `nexatech.db` | Database SQLite (di-ignore git) |
| `lib/db.ts` | Database schema & helper functions |
| `app/api/*/route.ts` | API endpoints untuk setiap role |
| `app/globals.css` | Design system & custom CSS |
| `components/` | Reusable UI components |

---

## 🔍 Troubleshooting

### Server tidak berjalan
```bash
# Cek apakah port 3000 sudah digunakan
netstat -ano | findstr :3000

# Kill process jika perlu, lalu restart
npm run dev
```

### Database error
```bash
# Hapus dan reinisialisasi database
rm nexatech.db
npm run db:init
```

### Dependencies error
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

---

## 📞 Support

Aplikasi ini adalah prototipe ERP untuk demonstrasi fitur-fitur utama:
- ✅ Role-based access control
- ✅ Alur bisnis terintegrasi
- ✅ Validasi stok otomatis
- ✅ Update stok real-time
- ✅ Approval workflow

Untuk pengembangan lanjutan, hubungi tim development atau lihat README.md untuk roadmap fitur.

---

**Selamat mencoba NEXATECH ERP System! 🚀**
