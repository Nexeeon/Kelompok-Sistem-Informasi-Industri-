# Panduan Deployment NEXATECH ERP ke Vercel

## ✅ Prasyarat
- Akun Vercel (https://vercel.com)
- Akun Supabase dengan database sudah terisi (https://supabase.com)
- Repository Git (opsional tapi disarankan)

## 🚀 Langkah Deployment

### 1. Push ke Git Repository (Opsional)
```bash
cd "d:\NEXATECH SII\nexatech-erp"
git init
git add .
git commit -m "Initial commit - NEXATECH ERP with Supabase"
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
```

### 2. Deploy ke Vercel

#### Via Vercel CLI (Recommended)
```bash
# Install Vercel CLI (jika belum)
npm install -g vercel

# Login ke Vercel
vercel login

# Deploy
vercel
```

#### Via Vercel Dashboard
1. Buka https://vercel.com/new
2. Import repository Git Anda atau upload folder project
3. Pilih framework preset: **Next.js**
4. Tambahkan Environment Variables (lihat bagian 3)
5. Klik **Deploy**

### 3. Environment Variables yang Diperlukan

Tambahkan variabel berikut di Vercel Dashboard → Settings → Environment Variables:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xzctjwmdckjmuljfrfol.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
```

**Cara mendapatkan keys:**
1. Buka Supabase Dashboard: https://app.supabase.com
2. Pilih project Anda
3. Klik **Settings** → **API**
4. Salin `URL`, `anon public`, dan `service_role` keys

### 4. Build Settings (Otomatis)
Vercel akan otomatis mendeteksi:
- **Framework Preset:** Next.js
- **Build Command:** `npm run build`
- **Output Directory:** `.next`
- **Install Command:** `npm install`

## 📊 Database Setup (Sudah Selesai)

Database Supabase Anda sudah berisi:
- ✅ Tabel: users, products, customers, suppliers, dll
- ✅ Schema lengkap dengan foreign keys
- ✅ Data user dengan password ter-hash
- ✅ Sample data untuk testing

**Akun Login:**
- Manajer: `winne` / `password123`
- Admin: `imelda` / `password123`
- Sales: `habibie` / `password123`
- Gudang: `rifki` / `password123`

## 🔒 Keamanan

**PENTING:** Jangan commit file `.env.local` ke Git!

File `.gitignore` sudah dikonfigurasi untuk mengabaikan:
- `.env*.local`
- `node_modules/`
- `.next/`

## ✅ Verifikasi Deployment

Setelah deploy berhasil:
1. Buka URL Vercel Anda (contoh: `https://nexatech-erp.vercel.app`)
2. Test login dengan akun di atas
3. Periksa semua halaman dashboard
4. Test fungsionalitas CRUD

## 🐛 Troubleshooting

### Build Error di Vercel
```bash
# Test build lokal dulu
npm run build

# Jika error, cek:
# 1. Environment variables sudah benar
# 2. Tidak ada import dari '@/lib/db' (SQLite)
# 3. Semua API routes menggunakan Supabase
```

### Error 500 pada API Routes
- Cek Vercel Function Logs di Dashboard
- Pastikan Supabase keys sudah benar
- Pastikan RLS (Row Level Security) di Supabase diatur dengan benar

### Koneksi Supabase Gagal
```typescript
// Test di local dulu
// Buka browser console dan jalankan:
const { data } = await fetch('/api/products').then(r => r.json());
console.log(data);
```

## 📁 Struktur Project

```
nexatech-erp/
├── app/
│   ├── api/              # API Routes (semua menggunakan Supabase)
│   ├── admin/            # Halaman Admin (Imelda)
│   ├── manajer/          # Halaman Manajer (Winne)
│   ├── sales/            # Halaman Sales (Habibie)
│   ├── gudang/           # Halaman Gudang (Rifki)
│   └── page.tsx          # Login page
├── components/           # Reusable components
├── lib/
│   ├── supabase.ts      # ✅ Supabase client (DIGUNAKAN)
│   └── db.ts.backup     # ❌ SQLite (TIDAK DIGUNAKAN)
├── .env.local           # Local environment (TIDAK di-commit)
├── .env.example         # Template environment variables
└── package.json         # Dependencies (tanpa better-sqlite3)
```

## 🎯 Fitur yang Sudah Migrasi

✅ **Authentication** - Login dengan bcrypt hashing  
✅ **Dashboard** - Semua role (Manajer, Admin, Sales, Gudang)  
✅ **Products Management** - CRUD produk dengan Supabase  
✅ **Stock Management** - Update stok real-time  
✅ **Sales Orders** - Pesanan penjualan  
✅ **Restock Orders** - Purchase orders  
✅ **Search** - Pencarian produk dengan ilike  

## 📞 Support

Jika ada masalah saat deployment:
1. Cek Vercel Deployment Logs
2. Cek Supabase Logs (Logs Explorer)
3. Test API routes manual via Postman/Insomnia
4. Pastikan semua environment variables sudah diset

---

**Deployment Date:** 12 Desember 2024  
**Version:** 1.0.0  
**Database:** Supabase PostgreSQL  
**Hosting:** Vercel Serverless
