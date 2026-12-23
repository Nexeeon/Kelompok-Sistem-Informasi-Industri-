'use client';

import { useRouter } from 'next/navigation';
import {
  getDefaultLandingRoute,
  hasAnyPermission,
  PermissionKey,
  SessionUser,
} from '@/lib/permissions';

interface PermissionGateProps {
  user: SessionUser;
  requiredAny: PermissionKey[];
  children: React.ReactNode;
}

export default function PermissionGate({
  user,
  requiredAny,
  children,
}: PermissionGateProps) {
  const router = useRouter();
  const allowed = hasAnyPermission(user, requiredAny);

  if (!allowed) {
    const landingRoute = getDefaultLandingRoute(user);

    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="card max-w-md w-full text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full border border-nexatech-border bg-nexatech-secondary-bg flex items-center justify-center">
            <svg
              className="w-6 h-6 text-nexatech-text-primary"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <p className="text-xs font-mono uppercase tracking-widest text-nexatech-text-muted mb-2">
            HTTP 403
          </p>
          <h1 className="text-2xl font-bold text-nexatech-text-primary mb-2">
            403 — Akses Dibatasi
          </h1>
          <p className="text-sm text-nexatech-text-secondary mb-6">
            Akun Anda ({user.job_title || user.nama}) tidak memiliki izin untuk membuka halaman atau fitur ini. Hubungi Admin jika memerlukan akses tambahan.
          </p>
          <button
            type="button"
            onClick={() => router.push(landingRoute)}
            className="btn-primary w-full text-sm"
          >
            Kembali ke Halaman Utama
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

