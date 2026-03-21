'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { User, Users, CreditCard, Cloud, Bot } from 'lucide-react';
import { cn } from '@/lib/utils';

const SETTINGS_NAV = [
  { label: 'Profile', href: '/settings/profile', icon: User, desc: 'Name, email, password' },
  { label: 'Cloud Accounts', href: '/settings/cloud-accounts', icon: Cloud, desc: 'API keys & providers' },
  { label: 'Autopilot', href: '/settings/autopilot', icon: Bot, desc: 'Automation & safety rails' },
  { label: 'Team Members', href: '/settings/members', icon: Users, desc: 'Invite & manage access' },
  { label: 'Billing & Plan', href: '/settings/billing', icon: CreditCard, desc: 'Subscription & usage' },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-stone-50/50">
      {/* Header */}
      <div className="bg-white border-b border-stone-200 px-8 py-6">
        <h1 className="text-2xl font-bold text-stone-900">Settings</h1>
        <p className="text-sm text-stone-500 mt-0.5">Manage your account, team, and integrations</p>
      </div>

      <div className="flex gap-0">
        {/* Sidebar nav */}
        <nav className="w-64 shrink-0 bg-white border-r border-stone-200 min-h-[calc(100vh-89px)]">
          <div className="p-3 space-y-0.5">
            {SETTINGS_NAV.map(({ label, href, icon: Icon, desc }) => {
              const active = pathname === href || pathname.startsWith(href + '/');
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all group',
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900',
                  )}
                >
                  <div className={cn(
                    'h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0',
                    active ? 'bg-blue-100' : 'bg-stone-100 group-hover:bg-stone-200',
                  )}>
                    <Icon className={cn('h-4 w-4', active ? 'text-blue-600' : 'text-stone-500')} />
                  </div>
                  <div>
                    <p className={cn('text-sm font-medium leading-none mb-0.5', active ? 'text-blue-700' : 'text-stone-800')}>{label}</p>
                    <p className="text-[11px] text-stone-400 leading-none">{desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Content */}
        <div className="flex-1 p-8 min-w-0">
          {children}
        </div>
      </div>
    </div>
  );
}
