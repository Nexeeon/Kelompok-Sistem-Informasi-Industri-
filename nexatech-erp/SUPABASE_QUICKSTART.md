# ⚡ NEXATECH - Supabase Quick Start

## 🎯 3 Langkah Setup Cepat

### **1️⃣ Paste Keys ke `.env.local`**

```bash
File: d:\NEXATECH SII\nexatech-erp\.env.local
```

Ganti dengan keys Anda dari **Supabase Dashboard → Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...
```

---

### **2️⃣ Run SQL Schema**

**Copy seluruh isi file ini:**
```
d:\NEXATECH SII\nexatech-erp\supabase\schema.sql
```

**Paste & Run di:**
```
Supabase Dashboard → SQL Editor → New Query → Run
```

✅ Ini akan membuat semua tabel + sample data

---

### **3️⃣ Restart Server**

```bash
cd "d:\NEXATECH SII\nexatech-erp"
npm run dev
```

---

## ✅ Test

**Login:** http://localhost:3000

```
Email: winne@nexatech.id
Password: password123
```

**Jika berhasil login → Setup SUCCESS!** 🎉

---

## 🔧 API yang Sudah Supabase

✅ **Login** - `/api/auth/login`  
✅ **Products** - `/api/products` (GET, POST, PUT, DELETE)  
✅ **Pengadaan** - `/api/pengadaan` (GET, POST, PUT, DELETE)  
✅ **Manajer Dashboard** - `/api/manajer/dashboard`  
✅ **Verifikasi PO** - `/api/manajer/verifikasi`

---

## 📖 Dokumentasi Lengkap

Lihat: `SUPABASE_SETUP.md`

---

## 🆘 Error?

**Check:**
1. Keys sudah benar di `.env.local`?
2. SQL schema sudah dijalankan?
3. Server sudah restart?

**Still error?** Check browser console (F12)

---

**🚀 Selamat! Database Supabase Connected!**
