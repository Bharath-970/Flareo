import React from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { AuthHydrator } from '@/components/AuthHydrator';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { TwinkleCanvas } from '@/components/ui/TwinkleCanvas';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { SocketListener } from '@/components/SocketListener';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen bg-[#FAFAF7] dark:bg-gray-950">
      <AuthHydrator />
      <SocketListener />
      <Sidebar />
      <main className="relative flex-1 overflow-auto">
        {/* Top bar with theme toggle + notification bell */}
        <div className="sticky top-0 z-30 flex justify-end items-center gap-1 px-8 py-3 bg-[#FAFAF7]/80 dark:bg-gray-950/80 backdrop-blur-sm border-b border-stone-100/60 dark:border-gray-800/60">
          <ThemeToggle />
          <NotificationBell />
        </div>
        <div className="max-w-7xl mx-auto px-8 py-6">
          {children}
        </div>
      </main>
      {/* Twinkling star grid — rendered last so it sits above the bg but below content */}
      <TwinkleCanvas />
    </div>
  );
}
