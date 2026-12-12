'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

interface MenuItem {
  label: string;
  path: string;
}

interface SidebarProps {
  userName: string;
  userRole: string;
  menuItems: MenuItem[];
}

export default function Sidebar({ userName, userRole, menuItems }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = () => {
    localStorage.removeItem('user');
    router.push('/');
  };

  return (
    <div className="w-64 bg-nexatech-card-bg border-r border-nexatech-border h-screen fixed left-0 top-0 flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-nexatech-border">
        <h1 className="text-2xl font-bold text-nexatech-text-primary">
          NEXATECH
        </h1>
        <p className="text-sm text-nexatech-text-muted mt-1">ERP System</p>
      </div>

      {/* User Info */}
      <div className="p-4 border-b border-nexatech-border">
        <p className="text-sm font-semibold text-nexatech-text-primary">
          {userName}
        </p>
        <p className="text-xs text-nexatech-text-muted capitalize">{userRole}</p>
      </div>

      {/* Menu Items */}
      <nav className="flex-1 p-4 space-y-1">
        {menuItems.map((item) => {
          const isActive = pathname === item.path;
          return (
            <Link
              key={item.path}
              href={item.path}
              className={`block px-4 py-2.5 rounded-md text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-nexatech-button-primary text-white'
                  : 'text-nexatech-text-secondary hover:bg-nexatech-secondary-bg'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Logout Button */}
      <div className="p-4 border-t border-nexatech-border">
        <button
          onClick={handleLogout}
          className="w-full px-4 py-2.5 text-sm font-medium text-nexatech-text-secondary hover:bg-nexatech-secondary-bg rounded-md transition-colors"
        >
          Keluar
        </button>
      </div>
    </div>
  );
}
