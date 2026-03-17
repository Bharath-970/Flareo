import React from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { AuthHydrator } from '@/components/AuthHydrator';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen bg-[#FAFAF7]">
      <AuthHydrator />
      {/* Dot grid */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle,#c8c4bc_1px,transparent_1px)] bg-[size:36px_36px] opacity-30" />
      <Sidebar />
      <main className="relative flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto px-8 py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
