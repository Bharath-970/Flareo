import React from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { AuthHydrator } from '@/components/AuthHydrator';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { TwinkleCanvas } from '@/components/ui/TwinkleCanvas';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen bg-[#FAFAF7]">
      <AuthHydrator />
      <Sidebar />
      <main className="relative flex-1 overflow-auto">
        {/* Top bar with notification bell */}
        <div className="sticky top-0 z-30 flex justify-end px-8 py-3 bg-[#FAFAF7]/80 backdrop-blur-sm border-b border-stone-100/60">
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
