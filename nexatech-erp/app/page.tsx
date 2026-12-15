'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const defaultUsers = [
  { email: 'winne@nexatech.id', role: 'manajer', nama: 'Winne' },
  { email: 'imelda@nexatech.id', role: 'admin', nama: 'Imelda' },
  { email: 'habibie@nexatech.id', role: 'sales', nama: 'Habibie' },
  { email: 'rifki@nexatech.id', role: 'gudang', nama: 'Rifki' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Email atau password salah');
        setLoading(false);
        return;
      }

      // Store user data
      localStorage.setItem('user', JSON.stringify(data.user));

      // Redirect based on role
      const roleRedirects: Record<string, string> = {
        manajer: '/manajer/dashboard',
        admin: '/admin/dashboard',
        sales: '/sales/dashboard',
        gudang: '/gudang/dashboard',
      };

      router.push(roleRedirects[data.user.role]);
    } catch (err) {
      setError('Terjadi kesalahan. Silakan coba lagi.');
      setLoading(false);
    }
  };

  const handleQuickLogin = (userEmail: string) => {
    setEmail(userEmail);
    setPassword('password123');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-nexatech-secondary-bg px-4">
      <div className="w-full max-w-md">
        {/* Logo & Header */}
        <div className="text-center mb-8">
          <img
            src="/img/logo.png"
            alt="NEXATECH Logo"
            className="w-28 h-28 mx-auto mb-3 object-contain"
          />
          <h1 className="text-4xl font-bold text-nexatech-text-primary mb-2">
            NEXATECH
          </h1>
          <p className="text-nexatech-text-secondary">
            Sistem Informasi ERP Perusahaan Elektronik
          </p>
        </div>

        {/* Login Card */}
        <div className="card">
          <h2 className="text-2xl font-semibold text-nexatech-text-primary mb-6">
            Masuk ke Sistem
          </h2>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-nexatech-text-primary mb-2"
              >
                Email / Username
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="nama@nexatech.id"
                required
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-nexatech-text-primary mb-2"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pr-12"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-nexatech-text-muted hover:text-nexatech-text-primary text-sm"
                >
                  {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full"
            >
              {loading ? 'Memproses...' : 'Masuk ke Sistem'}
            </button>
          </form>

          {/* Quick Login Shortcuts */}
          <div className="mt-6 pt-6 border-t border-nexatech-border">
            <p className="text-xs text-nexatech-text-muted mb-3 text-center">
              Akses Cepat Demo (Password: password123)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {defaultUsers.map((user) => (
                <button
                  key={user.email}
                  onClick={() => handleQuickLogin(user.email)}
                  className="text-xs px-3 py-2 border border-nexatech-border rounded-md hover:bg-gray-50 transition-colors"
                >
                  {user.nama} ({user.role})
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-nexatech-text-muted mt-6">
          © 2026 NEXATECH. All rights reserved.
        </p>
      </div>
    </div>
  );
}
