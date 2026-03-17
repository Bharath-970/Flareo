'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, BarChart3, Cloud, Lightbulb,
  Target, FileText, Settings, LogOut, Zap,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { api } from '@/lib/api';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/cloud-accounts', label: 'Cloud Accounts', icon: Cloud },
  { href: '/recommendations', label: 'Recommendations', icon: Lightbulb },
  { href: '/budgets', label: 'Budgets', icon: Target },
  { href: '/reports', label: 'Reports', icon: FileText },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, organization, clearAuth } = useAuthStore();

  return (
    <aside className="flex flex-col w-60 min-h-screen bg-white border-r border-stone-100">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-stone-100">
        <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
          <Zap className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-lg font-bold tracking-tight text-stone-900">Flareo</span>
      </div>

      {/* Org badge */}
      {organization && (
        <div className="px-5 py-3 border-b border-stone-100">
          <p className="text-[10px] text-stone-400 uppercase tracking-widest font-semibold mb-0.5">Workspace</p>
          <p className="text-sm font-semibold text-stone-800 truncate">{organization.name}</p>
          {organization.subscription && (
            <span className="text-[10px] font-semibold text-blue-600 uppercase tracking-wide">
              {organization.subscription.tier} plan
            </span>
          )}
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                  : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900',
              )}
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 py-4 border-t border-stone-100 space-y-0.5">
        <Link
          href="/settings/billing"
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
            pathname.startsWith('/settings')
              ? 'bg-blue-600 text-white'
              : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900',
          )}
        >
          <Settings className="h-4 w-4 flex-shrink-0" />
          Settings
        </Link>
        <button
          onClick={async () => {
            try { await api.post('/auth/logout'); } catch { /* ignore */ }
            clearAuth();
            window.location.href = '/login';
          }}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-stone-500 hover:bg-stone-50 hover:text-stone-900 transition-all duration-150 w-full text-left"
        >
          <LogOut className="h-4 w-4 flex-shrink-0" />
          Sign out
        </button>
      </div>

      {/* User — click to open account settings */}
      {user && (
        <Link
          href="/settings/profile"
          className="px-4 py-3 border-t border-stone-100 flex items-center gap-3 hover:bg-stone-50 transition-colors group"
        >
          <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
            {user.firstName[0]}{user.lastName[0]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-stone-900 truncate">
              {user.firstName} {user.lastName}
            </p>
            <p className="text-xs text-stone-400 truncate">{user.email}</p>
          </div>
          <Settings className="h-3.5 w-3.5 text-stone-300 group-hover:text-stone-500 flex-shrink-0 transition-colors" />
        </Link>
      )}
    </aside>
  );
}
