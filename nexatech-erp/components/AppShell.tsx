'use client';

import Sidebar from '@/components/Sidebar';
import PermissionGate from '@/components/PermissionGate';
import NotificationBell from '@/components/NotificationBell';
import {
  getMenuItemsForUser,
  PermissionKey,
  ROLE_LABELS,
  SessionUser,
  normalizeRole,
} from '@/lib/permissions';

interface AppShellProps {
  user: SessionUser;
  requiredAny?: PermissionKey[];
  children: React.ReactNode;
}

export default function AppShell({ user, requiredAny, children }: AppShellProps) {
  const menuItems = getMenuItemsForUser(user);
  const roleLabel = user.job_title || ROLE_LABELS[normalizeRole(user.role)] || user.role;

  return (
    <div className="flex min-h-screen bg-nexatech-secondary-bg print:bg-white">
      <Sidebar
        userName={user.nama}
        userRole={user.role}
        jobTitle={user.job_title}
        menuItems={menuItems}
      />

      <div className="ml-64 flex-1 flex flex-col min-w-0 print:ml-0">
        {/* Topbar */}
        <header className="h-14 bg-white border-b border-nexatech-border px-8 flex items-center justify-between sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2 text-xs text-nexatech-text-muted">
            <span className="font-semibold text-nexatech-text-primary">NEXATECH ERP</span>
            <span>/</span>
            <span>{roleLabel}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-nexatech-text-primary">{user.nama}</p>
              <p className="text-[11px] text-nexatech-text-muted">{roleLabel}</p>
            </div>
            <NotificationBell user={user} />
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-8 print:p-0">
          {requiredAny && requiredAny.length > 0 ? (
            <PermissionGate user={user} requiredAny={requiredAny}>
              {children}
            </PermissionGate>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}

