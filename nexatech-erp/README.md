# 🏢 NEXATECH ERP System

Sistem ERP berbasis Next.js 15 dengan Supabase PostgreSQL untuk manajemen Sales & Inventory.

## 🎯 Fitur Utama

### 👥 4 Role User
1. **Manajer (Winne)** - Verifikasi transaksi, laporan lengkap
2. **Admin (Imelda)** - Manajemen produk, supplier, pengadaan
3. **Sales (Habibie)** - Entry pesanan, cek stok, pelanggan
4. **Gudang (Rifki)** - Packing, terima barang, mutasi stok

### 📦 Modul
- ✅ Authentication & Authorization
- ✅ Product Management (CRUD)
- ✅ Sales Order Management
- ✅ Purchase Order (Restock)
- ✅ Inventory & Stock Tracking
- ✅ Warehouse Operations (Packing, Arrival)
- ✅ Customer & Supplier Management
- ✅ Reports & Analytics

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd "d:\NEXATECH SII\nexatech-erp"
npm install
```

### 2. Setup Environment Variables
Salin `.env.example` ke `.env.local` dan isi dengan credentials Supabase Anda:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xzctjwmdckjmuljfrfol.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```

### 3. Run Development Server
```bash
npm run dev
```

Buka http://localhost:3000

### 4. Login
Gunakan salah satu akun berikut (password semua: `password123`):

| Role    | Username | Password      |
|---------|----------|---------------|
| Manajer | winne    | password123   |
| Admin   | imelda   | password123   |
| Sales   | habibie  | password123   |
| Gudang  | rifki    | password123   |

---

## 🏗️ Tech Stack

- **Framework:** Next.js 15.5 (App Router)
- **Language:** TypeScript
- **Database:** Supabase (PostgreSQL)
- **UI:** Tailwind CSS
- **Charts:** Recharts
- **Icons:** Lucide React
- **Authentication:** bcrypt
- **Deployment:** Vercel

---

## 📁 Struktur Folder

```
nexatech-erp/
├── app/
│   ├── api/              # API Routes (REST endpoints)
│   │   ├── auth/         # Login
│   │   ├── admin/        # Admin endpoints
│   │   ├── manajer/      # Manager endpoints
│   │   ├── sales/        # Sales endpoints
│   │   ├── gudang/       # Warehouse endpoints
│   │   ├── products/     # Product CRUD
│   │   └── pengadaan/    # Purchase orders
│   ├── admin/            # Admin pages
│   ├── manajer/          # Manager pages
│   ├── sales/            # Sales pages
│   ├── gudang/           # Warehouse pages
│   ├── layout.tsx        # Root layout
│   └── page.tsx          # Login page
├── components/           # Reusable React components
│   ├── Sidebar.tsx
│   ├── KPICard.tsx
│   └── StatusBadge.tsx
├── lib/
│   └── supabase.ts       # Supabase client config
├── public/               # Static assets
├── .env.local            # Environment variables (not in git)
├── .env.example          # Example env file
├── package.json          # Dependencies
├── tailwind.config.ts    # Tailwind configuration
└── tsconfig.json         # TypeScript configuration
```

---

## 🗄️ Database Schema

### Tables
- `users` - User authentication & profiles
- `products` - Product master data
- `customers` - Customer information
- `suppliers` - Supplier information
- `sales_orders` - Sales order headers
- `sales_order_items` - Sales order details
- `restock_orders` - Purchase order headers
- `stock_logs` - Stock mutation history

**Schema SQL:** Lihat `supabase-schema.sql`

---

## 🔧 Development

### Build Production
```bash
npm run build
```

### Start Production Server
```bash
npm start
```

### Type Check
```bash
npx tsc --noEmit
```

### Lint
```bash
npm run lint
```

---

## 🚢 Deployment ke Vercel

### Via Vercel CLI
```bash
# Install Vercel CLI
npm install -g vercel

# Login
vercel login

# Deploy
vercel
```

### Via Vercel Dashboard
1. Buka https://vercel.com/new
2. Import Git repository
3. Set environment variables (lihat `.env.example`)
4. Deploy

**Detail:** Lihat `DEPLOYMENT.md`

---

## 📊 API Endpoints

### Authentication
- `POST /api/auth/login` - Login user

### Admin
- `GET /api/admin/dashboard` - Dashboard data
- `GET /api/products` - List products
- `POST /api/products` - Create product
- `PUT /api/products` - Update product
- `DELETE /api/products` - Delete product
- `GET /api/pengadaan` - List purchase orders
- `POST /api/pengadaan` - Create purchase order

### Manajer
- `GET /api/manajer/dashboard` - Dashboard data
- `GET /api/manajer/verifikasi` - Pending approvals
- `POST /api/manajer/verifikasi` - Approve/reject

### Sales
- `GET /api/sales/dashboard` - Dashboard data
- `GET /api/sales/search-product` - Search products

### Gudang
- `GET /api/gudang/dashboard` - Dashboard data
- `POST /api/gudang/process-packing` - Process packing
- `POST /api/gudang/verify-arrival` - Verify stock arrival

---

## 🔐 Security

- ✅ Password di-hash dengan bcrypt (cost factor: 10)
- ✅ Service role key hanya di server-side
- ✅ Row Level Security (RLS) di Supabase
- ✅ Environment variables tidak di-commit
- ✅ Input validation di semua endpoints
- ✅ Error messages tidak expose sensitive data

---

## 🐛 Troubleshooting

### Build Error
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install
npm run build
```

### Environment Variables Tidak Terbaca
- Pastikan file `.env.local` ada
- Restart dev server setelah edit `.env.local`
- Gunakan prefix `NEXT_PUBLIC_` untuk client-side variables

### Supabase Connection Error
- Cek URL dan keys di `.env.local`
- Pastikan Supabase project aktif
- Cek Row Level Security (RLS) policies

### TypeScript Errors
```bash
npx tsc --noEmit
```

---

## 📝 Migration Notes

Proyek ini **sudah dimigrasi** dari SQLite ke Supabase.

- ❌ `better-sqlite3` removed (tidak kompatibel Vercel)
- ✅ `@supabase/supabase-js` digunakan
- ✅ Semua API routes menggunakan Supabase
- ✅ Build berhasil tanpa error

**Detail:** Lihat `MIGRATION-SUMMARY.md`

---

## 📞 Support

Untuk pertanyaan atau issue:
1. Cek `DEPLOYMENT.md` untuk panduan deployment
2. Cek `MIGRATION-SUMMARY.md` untuk detail teknis
3. Review Vercel logs untuk production errors
4. Review Supabase logs untuk database errors

---

## 📄 License

Proyek internal NEXATECH - All Rights Reserved

---

## 🎯 Checklist Deployment

- [x] Dependencies installed
- [x] Environment variables configured
- [x] Database schema created
- [x] Sample data inserted
- [x] Build successful locally
- [x] All pages tested
- [ ] Deploy to Vercel
- [ ] Configure custom domain (optional)
- [ ] Setup monitoring (optional)

---

**Version:** 1.0.0  
**Last Updated:** 12 Desember 2024  
**Next.js:** 15.5.29  
**Database:** Supabase PostgreSQL  
**Status:** ✅ Production Ready
