# NEXATECH ERP System

**Sistem Informasi ERP Perusahaan Elektronik** - PT/CV NEXATECH

## 📋 Deskripsi

NEXATECH adalah aplikasi ERP berbasis web yang dirancang khusus untuk mengelola operasional penjualan dan gudang perusahaan elektronik. Sistem ini mengintegrasikan proses Sales & Order Management dengan Inventory & Warehouse Management dalam satu platform terpadu.

## 🎨 Fitur Utama

### 1. **Role-Based Access Control (4 Peran)**
- **Manajer (Winne)** - Verifikasi & pembayaran pengadaan, laporan penjualan & stok
- **Admin (Imelda)** - Pengelolaan master data, pembuatan PO ke pemasok
- **Staf Sales (Habibie)** - Pembuatan pesanan penjualan dengan validasi stok otomatis
- **Staf Gudang (Rifki)** - Picking & packing, verifikasi barang masuk, pelaporan stok kritis

### 2. **Alur Bisnis Terintegrasi**
- ✅ Pengecekan stok otomatis saat pembuatan pesanan penjualan
- ✅ Pengurangan stok otomatis setelah proses packing
- ✅ Alur approval pengadaan: Gudang → Admin → Manajer → Gudang
- ✅ Penambahan stok otomatis setelah verifikasi kedatangan barang
- ✅ Tracking status pesanan real-time
- ✅ Peringatan stok kritis otomatis

### 3. **Desain Monokrom Minimalis**
- Tema hitam-putih dengan dominan putih (#FFFFFF)
- Antarmuka bersih dan mudah dibaca
- Fokus pada konten dan fungsionalitas

## 🛠️ Teknologi

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS
- **Database:** SQLite + better-sqlite3
- **Authentication:** bcryptjs
- **UI Components:** Custom monochrome design system

## 📦 Instalasi

### Prerequisites
- Node.js 18+ dan npm

### Langkah Instalasi

1. **Clone/Navigate ke direktori proyek**
   ```bash
   cd "d:\NEXATECH SII\nexatech-erp"
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Initialize database dengan sample data**
   ```bash
   npm run db:init
   ```

4. **Jalankan development server**
   ```bash
   npm run dev
   ```

5. **Buka browser**
   ```
   http://localhost:3000
   ```

## 🔐 Akun Default

Semua akun menggunakan password: `password123`

| Email | Role | Nama |
|-------|------|------|
| winne@nexatech.id | Manajer | Winne |
| imelda@nexatech.id | Admin | Imelda |
| habibie@nexatech.id | Sales | Habibie |
| rifki@nexatech.id | Gudang | Rifki |

## 📊 Struktur Database

### Tabel Utama:
- **users** - Data pengguna dan role
- **products** - Master data produk elektronik (SKU, stok, lokasi rak)
- **customers** - Data pelanggan
- **suppliers** - Data pemasok
- **sales_orders** & **sales_order_items** - Pesanan penjualan
- **restock_orders** - Pengadaan/restock ke pemasok
- **stock_logs** - Riwayat mutasi stok (kartu stok)

## 🎯 Alur Kerja Sistem

### A. Sales & Order Management
1. Sales membuat pesanan → Sistem cek stok
2. Jika stok cukup → Status "Menunggu Gudang"
3. Gudang proses packing → Stok berkurang otomatis
4. Status berubah "Siap Dikirim" → "Selesai"

### B. Inventory & Warehouse
1. Gudang deteksi stok kritis → Laporkan ke Admin
2. Admin buat PO ke pemasok → Kirim ke Manajer
3. Manajer verifikasi & bayar → Status "Lunas"
4. Barang tiba → Gudang verifikasi → Stok bertambah otomatis

## 📁 Struktur Proyek

```
nexatech-erp/
├── app/
│   ├── api/              # API routes
│   │   ├── auth/         # Authentication
│   │   ├── manajer/      # Manager endpoints
│   │   ├── admin/        # Admin endpoints
│   │   ├── sales/        # Sales endpoints
│   │   └── gudang/       # Warehouse endpoints
│   ├── manajer/          # Manager pages
│   ├── admin/            # Admin pages
│   ├── sales/            # Sales pages
│   ├── gudang/           # Warehouse pages
│   ├── globals.css       # Global styles + design system
│   ├── layout.tsx        # Root layout
│   └── page.tsx          # Login page
├── components/           # Reusable components
│   ├── Sidebar.tsx
│   ├── KPICard.tsx
│   └── StatusBadge.tsx
├── lib/
│   └── db.ts            # Database configuration & initialization
├── scripts/
│   └── init-db.js       # Database initialization script
└── package.json
```

## 🎨 Palet Warna Monokrom

| Variabel | Warna | Penggunaan |
|----------|-------|------------|
| `nexatech-bg` | #FFFFFF | Background utama |
| `nexatech-secondary-bg` | #F9FAFB | Background area konten |
| `nexatech-border` | #E5E7EB | Garis pembatas |
| `nexatech-text-primary` | #111827 | Teks utama |
| `nexatech-text-secondary` | #4B5563 | Teks sekunder |
| `nexatech-button-primary` | #111827 | Tombol utama |

## 🚀 Development

### Build untuk production
```bash
npm run build
npm start
```

### Lint
```bash
npm run lint
```

## 📝 Catatan Implementasi

### Status Implementasi
✅ **Selesai:**
- Autentikasi & role-based routing
- Dashboard 4 peran dengan data real-time
- KPI cards dinamis
- Tabel monitoring dengan aksi
- API endpoints untuk CRUD operations
- Database schema lengkap dengan sample data
- Validasi stok otomatis
- Proses packing dengan pengurangan stok
- Verifikasi kedatangan barang dengan penambahan stok
- Approval flow restock orders

🔄 **Untuk Pengembangan Lanjutan:**
- Formulir lengkap pembuatan pesanan penjualan
- Formulir lengkap pembuatan PO
- CRUD lengkap untuk master data (produk, pemasok, pelanggan)
- Export laporan ke PDF/Excel
- Grafik visualisasi data (Recharts)
- Filter & search advanced
- Pagination untuk tabel besar
- Upload foto produk
- Email notification
- Audit trail lengkap

## 📄 License

© 2026 NEXATECH. Proyek ini dibuat untuk keperluan akademik/demonstrasi.

---

**Developed with ❤️ for NEXATECH ERP System**
