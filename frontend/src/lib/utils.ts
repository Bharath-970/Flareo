import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  amount: number,
  currency = 'INR',
  locale = 'en-IN',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(2);
}

export function formatPercent(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function getProviderColor(provider: string): string {
  const colors: Record<string, string> = {
    AWS: '#FF9900',
    GCP: '#4285F4',
    AZURE: '#008AD7',
    DIGITALOCEAN: '#0080FF',
  };
  return colors[provider] ?? '#6B7280';
}

export function getProviderLabel(provider: string): string {
  const labels: Record<string, string> = {
    AWS: 'Amazon Web Services',
    GCP: 'Google Cloud Platform',
    AZURE: 'Microsoft Azure',
    DIGITALOCEAN: 'DigitalOcean',
  };
  return labels[provider] ?? provider;
}
