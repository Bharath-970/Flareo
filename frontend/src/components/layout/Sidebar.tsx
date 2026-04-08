'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, BarChart3, Cloud, Lightbulb,
  Target, FileText, Settings, LogOut, Zap,
  Shield, Eye, Wrench, DollarSign, Bell, ScrollText, Bot, IndianRupee,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { api } from '@/lib/api';
import { PlanTier, Role } from '@flareo/shared';

const ROLE_META: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  [Role.ADMIN]:    { label: 'Admin',    color: 'text-purple-700 dark:text-purple-400', bg: 'bg-purple-100 dark:bg-purple-900/40', icon: <Shield    className="h-2.5 w-2.5" /> },
  [Role.FINANCE]:  { label: 'Finance',  color: 'text-blue-700 dark:text-blue-400',     bg: 'bg-blue-100 dark:bg-blue-900/40',     icon: <DollarSign className="h-2.5 w-2.5" /> },
  [Role.ENGINEER]: { label: 'Engineer', color: 'text-green-700 dark:text-green-400',   bg: 'bg-green-100 dark:bg-green-900/40',   icon: <Wrench    className="h-2.5 w-2.5" /> },
  [Role.VIEWER]:   { label: 'Viewer',   color: 'text-stone-600 dark:text-gray-400',    bg: 'bg-stone-100 dark:bg-gray-800',       icon: <Eye       className="h-2.5 w-2.5" /> },
};

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/cloud-accounts', label: 'Cloud Accounts', icon: Cloud },
  { href: '/recommendations', label: 'Recommendations', icon: Lightbulb },
  { href: '/actions', label: 'Actions', icon: Zap },
  { href: '/alerts', label: 'Alerts', icon: Bell },
  { href: '/budgets', label: 'Budgets', icon: Target },
  { href: '/reports', label: 'Reports', icon: FileText },
  { href: '/autopilot', label: 'Autopilot', icon: Bot },
  { href: '/billing', label: 'Cloud Bill', icon: IndianRupee },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, organization, role, clearAuth } = useAuthStore();
  const tier = organization?.subscription?.tier as PlanTier | undefined;
  const canAccessAudit =
    role === Role.ADMIN &&
    (tier === PlanTier.PROFESSIONAL || tier === PlanTier.ENTERPRISE);

  return (
    <aside className="flex flex-col w-60 min-h-screen bg-white dark:bg-gray-900 border-r border-stone-100 dark:border-gray-800">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-stone-100 dark:border-gray-800">
        <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
          <Zap className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-lg font-bold tracking-tight text-stone-900 dark:text-white">Flareo</span>
      </div>

      {/* Org badge */}
      {organization && (
        <div className="px-5 py-3 border-b border-stone-100 dark:border-gray-800">
          <p className="text-[10px] text-stone-400 dark:text-gray-500 uppercase tracking-widest font-semibold mb-0.5">Workspace</p>
          <p className="text-sm font-semibold text-stone-800 dark:text-gray-200 truncate">{organization.name}</p>
          {organization.subscription && (
            <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide">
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
                  : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100',
              )}
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 pt-3 pb-2 border-t border-stone-100 dark:border-gray-800 space-y-1">
        {/* User profile card — above Settings */}
        {user && (
          <Link
            href="/settings/profile"
            className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-stone-50 dark:hover:bg-gray-800 transition-colors group mb-1"
          >
            {/* Avatar */}
            {user.avatarUrl ? (
              <Image
                src={user.avatarUrl}
                alt="Profile"
                width={36}
                height={36}
                className="rounded-xl object-cover flex-shrink-0"
              />
            ) : (
              <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                {user.firstName[0]}{user.lastName[0]}
              </div>
            )}

            {/* Info */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-stone-900 dark:text-gray-100 truncate leading-tight">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-[11px] text-stone-400 dark:text-gray-500 truncate leading-tight mt-0.5">
                {organization?.name ?? ''}
              </p>
              {role && ROLE_META[role] && (
                <span className={cn(
                  'inline-flex items-center gap-1 mt-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md',
                  ROLE_META[role]!.bg,
                  ROLE_META[role]!.color,
                )}>
                  {ROLE_META[role]!.icon}
                  {ROLE_META[role]!.label}
                </span>
              )}
            </div>
          </Link>
        )}

        {/* Divider */}
        <div className="h-px bg-stone-100 dark:bg-gray-800 mx-1 mb-1" />

        {canAccessAudit && (
          <Link
            href="/settings/audit"
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
              pathname === '/settings/audit'
                ? 'bg-blue-600 text-white'
                : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100',
            )}
          >
            <ScrollText className="h-4 w-4 flex-shrink-0" />
            Audit Log
          </Link>
        )}
        <Link
          href="/settings/billing"
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
            pathname.startsWith('/settings') && pathname !== '/settings/audit'
              ? 'bg-blue-600 text-white'
              : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100',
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
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-stone-500 hover:bg-stone-50 hover:text-stone-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100 transition-all duration-150 w-full text-left"
        >
          <LogOut className="h-4 w-4 flex-shrink-0" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
