'use client';

import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Render a fixed-size placeholder while mounting to prevent layout shift
  if (!mounted) {
    return <div className={`h-8 w-8 ${className}`} />;
  }

  const isDark = theme === 'dark';

  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`flex items-center justify-center h-8 w-8 rounded-lg transition-colors
        text-stone-500 hover:text-stone-900 hover:bg-stone-100
        dark:text-gray-400 dark:hover:text-gray-100 dark:hover:bg-gray-800
        ${className}`}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
