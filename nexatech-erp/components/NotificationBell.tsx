'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, AppNotification } from '@/lib/supabase';
import { SessionUser } from '@/lib/permissions';

interface NotificationBellProps {
  user: SessionUser;
}

export default function NotificationBell({ user }: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    fetchNotifications();

    // Polling fallback setiap 20 detik
    const interval = setInterval(fetchNotifications, 20000);

    // Supabase Realtime subscription untuk pembaruan instan
    const channel = supabase
      .channel(`app_notifications_${user.role}_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'app_notifications',
        },
        (payload) => {
          const record = payload.new as AppNotification | undefined;
          if (
            record &&
            (record.target_role === user.role || record.target_account_id === user.id)
          ) {
            void fetchNotifications();
          }
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [fetchNotifications, user.id, user.role]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleMarkAllRead = async () => {
    setLoading(true);
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAll: true }),
      });
      await fetchNotifications();
    } finally {
      setLoading(false);
    }
  };

  const handleClickNotification = async (notif: AppNotification) => {
    if (!notif.is_read) {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: notif.id }),
      });
      await fetchNotifications();
    }
    setOpen(false);

    if (notif.reference_type === 'sales_order') {
      if (user.role === 'sales') router.push('/sales/pesanan');
      else if (user.role === 'admin') router.push('/admin/pesanan');
      else if (user.role === 'gudang') router.push('/gudang/packing');
    } else if (notif.reference_type === 'invoice') {
      if (user.role === 'admin') router.push('/admin/invoice');
      else if (user.role === 'manajer') router.push('/manajer/invoice');
    } else if (notif.reference_type === 'restock_request' || notif.reference_type === 'restock_order') {
      if (user.role === 'gudang') router.push('/gudang/barang-masuk');
      else if (user.role === 'admin') router.push('/admin/pengadaan');
      else if (user.role === 'manajer') router.push('/manajer/verifikasi');
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) void fetchNotifications();
        }}
        className="relative p-2 rounded-md border border-nexatech-border bg-white hover:bg-neutral-50 transition-colors text-nexatech-text-primary"
        aria-label="Notifikasi"
      >
        <svg
          className="w-5 h-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1.5 rounded-full bg-neutral-900 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-neutral-300 rounded-lg shadow-lg z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-nexatech-border bg-neutral-50 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-nexatech-text-primary">
                Notifikasi Sistem
              </p>
              <p className="text-[11px] text-nexatech-text-muted">
                {unreadCount} belum dibaca
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={loading}
                onClick={handleMarkAllRead}
                className="text-xs font-medium text-neutral-900 hover:underline disabled:opacity-50"
              >
                Tandai Semua Dibaca
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-nexatech-border">
            {notifications.length === 0 ? (
              <p className="text-xs text-nexatech-text-muted text-center py-8 px-4">
                Belum ada notifikasi untuk akun Anda.
              </p>
            ) : (
              notifications.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleClickNotification(notif)}
                  className={`w-full text-left px-4 py-3 hover:bg-neutral-50 transition-colors ${
                    notif.is_read ? 'bg-white' : 'bg-neutral-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-nexatech-text-primary">
                      {notif.title}
                    </p>
                    {!notif.is_read && (
                      <span className="w-2 h-2 rounded-full bg-neutral-900 shrink-0 mt-1" />
                    )}
                  </div>
                  <p className="text-xs text-nexatech-text-secondary mt-1 leading-relaxed">
                    {notif.message}
                  </p>
                  <p className="text-[10px] text-nexatech-text-muted mt-1.5">
                    {new Date(notif.created_at).toLocaleString('id-ID')}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

