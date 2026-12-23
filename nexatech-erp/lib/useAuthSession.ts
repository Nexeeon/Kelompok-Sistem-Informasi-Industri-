'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isUserActive, SessionUser } from '@/lib/permissions';

export function useAuthSession() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const syncWithServer = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem('user');
        setUser(null);
        router.push('/');
        return null;
      }
      if (res.ok) {
        const data = await res.json();
        if (data?.user) {
          localStorage.setItem('user', JSON.stringify(data.user));
          setUser(data.user);
          return data.user as SessionUser;
        }
      }
    } catch {
      // Keep local state if network hiccup occurs
    } finally {
      setAuthReady(true);
    }
    return null;
  }, [router]);

  useEffect(() => {
    const raw = localStorage.getItem('user');
    if (!raw) {
      setAuthReady(true);
      router.push('/');
      return;
    }

    try {
      const parsed = JSON.parse(raw) as SessionUser;
      if (!isUserActive(parsed)) {
        localStorage.removeItem('user');
        setAuthReady(true);
        router.push('/');
        return;
      }
      setUser(parsed);
    } catch {
      localStorage.removeItem('user');
      setAuthReady(true);
      router.push('/');
      return;
    }

    void syncWithServer();
  }, [router, syncWithServer]);

  return { user, authReady, refreshSession: syncWithServer };
}

