# 🔐 Vercel Environment Variables Setup

## ⚡ Quick Reference

Sebelum deploy atau setelah deploy gagal, **WAJIB** tambahkan 3 environment variables ini di Vercel.

---

## 📍 Lokasi Setting di Vercel

### Via Vercel Dashboard:
1. Login ke https://vercel.com
2. Pilih project **nexatech-erp** (atau nama project Anda)
3. Klik tab **Settings**
4. Klik **Environment Variables** di sidebar kiri
5. Klik tombol **Add New** untuk setiap variable

### Via Vercel CLI (Alternative):
```bash
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY
```

---

## 🔑 Variables yang Diperlukan (3 Total)

### 1. NEXT_PUBLIC_SUPABASE_URL

**Name (di Vercel):**
```
NEXT_PUBLIC_SUPABASE_URL
```

**Value:**
```
https://your-project-id.supabase.co
```

**Environment:** 
- ✅ Production
- ✅ Preview
- ✅ Development

**Contoh:**
```
https://xzctjwmdckjmuljfrfol.supabase.co
```

---

### 2. NEXT_PUBLIC_SUPABASE_ANON_KEY

**Name (di Vercel):**
```
NEXT_PUBLIC_SUPABASE_ANON_KEY
```

**Value:**
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZi...
```
(Paste seluruh anon key dari Supabase)

**Environment:**
- ✅ Production
- ✅ Preview
- ✅ Development

**Length:** ~300+ karakter (JWT token)

---

### 3. SUPABASE_SERVICE_ROLE_KEY

**Name (di Vercel):**
```
SUPABASE_SERVICE_ROLE_KEY
```

**Value:**
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZi...
```
(Paste seluruh service_role key dari Supabase)

**Environment:**
- ✅ Production
- ⚠️ Preview (optional)
- ⚠️ Development (optional)

**⚠️ PENTING:** Ini adalah **SECRET KEY** dengan full database access!

**Length:** ~400+ karakter (JWT token)

---

## 📝 Cara Mendapatkan Keys dari Supabase

### Step-by-Step:

1. **Login ke Supabase**
   - Buka: https://supabase.com/dashboard
   - Login dengan akun Anda

2. **Pilih Project**
   - Klik project NEXATECH ERP Anda

3. **Buka Settings**
   - Klik icon **Settings** (⚙️ gear) di sidebar kiri bawah

4. **Buka API Settings**
   - Di menu Settings, klik **API**

5. **Copy Keys**
   
   Anda akan melihat panel "Project API keys":
   
   **a. Project URL** → Copy untuk `NEXT_PUBLIC_SUPABASE_URL`
   ```
   URL: https://xzctjwmdckjmuljfrfol.supabase.co
   ```
   
   **b. anon public** → Copy untuk `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   ```
   Key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```
   
   **c. service_role** → Copy untuk `SUPABASE_SERVICE_ROLE_KEY`
   ```
   🔴 RAHASIA! Jangan share atau commit ke Git!
   Key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```

---

## 🎯 Input di Vercel (Step-by-Step)

### For Each Variable:

1. **Click "Add New"** di Vercel Environment Variables page

2. **Fill Form:**
   ```
   Name: NEXT_PUBLIC_SUPABASE_URL
   Value: (paste dari Supabase)
   
   Environment:
   [✓] Production
   [✓] Preview  
   [✓] Development
   ```

3. **Click "Save"**

4. **Repeat** untuk 2 variables lainnya

5. **Redeploy** setelah semua variables ditambahkan:
   - Klik **Deployments** tab
   - Klik **...** (menu) pada deployment terakhir
   - Klik **Redeploy**

---

## ✅ Verification

### Setelah menambahkan semua variables:

1. **Check di Vercel Dashboard:**
   - Settings → Environment Variables
   - Harus ada **3 variables** listed
   - Value akan ter-censor (hidden)

2. **Redeploy:**
   ```bash
   vercel --prod
   ```
   atau via dashboard: Deployments → Redeploy

3. **Test Build:**
   - Build harus sukses
   - Check build logs, tidak ada "undefined" errors

4. **Test Runtime:**
   - Buka aplikasi: `https://your-app.vercel.app`
   - Test login dengan akun: `winne` / `password123`
   - Jika login berhasil → Environment variables CORRECT ✅

---

## 🐛 Troubleshooting

### Error: "NEXT_PUBLIC_SUPABASE_URL is undefined"

**Cause:** Variable tidak terset atau typo di nama variable

**Solution:**
1. Check spelling: harus **exact match** (case-sensitive)
2. Variable harus di-set untuk **Production** environment
3. Redeploy setelah add variables

---

### Error: "Failed to fetch" atau "Network Error"

**Cause:** URL salah atau keys tidak valid

**Solution:**
1. Verify Supabase URL format: `https://xxx.supabase.co` (no trailing `/`)
2. Test URL di browser - harus bisa dibuka
3. Regenerate keys di Supabase jika perlu

---

### Error: 401 Unauthorized di API calls

**Cause:** Anon key atau service role key salah

**Solution:**
1. Copy ulang keys dari Supabase (pastikan full text)
2. No extra spaces atau newlines
3. Keys adalah JWT format (mulai dengan `eyJ...`)

---

### Build Success tapi Runtime Error 500

**Cause:** Service role key tidak terset atau salah

**Solution:**
1. Check Vercel Function Logs (Deployments → Functions tab)
2. Verify `SUPABASE_SERVICE_ROLE_KEY` di environment variables
3. Service role key harus untuk **server-side** operations

---

## 📋 Checklist

Before deployment:
- [ ] 3 environment variables added to Vercel
- [ ] All variables set for Production environment
- [ ] Values copied correctly from Supabase (no typos)
- [ ] Redeploy triggered after adding variables

After deployment:
- [ ] Build successful (green checkmark)
- [ ] No "undefined" errors in logs
- [ ] Can access application URL
- [ ] Login page loads
- [ ] Login works with test account

---

## 🔒 Security Best Practices

### DO ✅
- ✅ Store keys only in Vercel Environment Variables
- ✅ Use `.env.local` untuk local development
- ✅ Add `.env.local` to `.gitignore`
- ✅ Rotate keys jika ter-exposed

### DON'T ❌
- ❌ Commit `.env.local` to Git
- ❌ Hardcode keys di source code
- ❌ Share service_role key via chat/email
- ❌ Expose keys di client-side JavaScript

---

## 📞 Need Help?

**Vercel Docs:**
- Environment Variables: https://vercel.com/docs/projects/environment-variables

**Supabase Docs:**
- API Settings: https://supabase.com/docs/guides/api

**Common Issues:**
- Check `.vercel-build-checklist.md` untuk troubleshooting lengkap
- Review `AUDIT-REPORT.md` untuk deployment requirements

---

**Last Updated:** 12 Desember 2024  
**Version:** 1.0  
**Status:** ✅ Deployment Ready
