import React from 'react';
import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '../providers';

export const metadata: Metadata = {
  title: 'Flareo - Cloud Cost Intelligence',
  description: 'Unify, analyze, and optimize your cloud spending across AWS, GCP, Azure, and DigitalOcean with AI-powered insights.',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
