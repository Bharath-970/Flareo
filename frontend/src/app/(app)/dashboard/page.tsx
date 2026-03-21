'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from 'next-themes';
import { api } from '@/lib/api';
import { formatCurrency, formatPercent } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import {
  TrendingUp, TrendingDown, Cloud, DollarSign, AlertTriangle,
  Lightbulb, Sun, Sunset, Moon, Sunrise, ShieldCheck, ArrowRight,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { formatDistanceToNow } from 'date-fns';
import { SpaceEmpty } from '@/components/ui/SpaceEmpty';

interface DashboardSummary {
  data: {
    currentMonthCost: number;
    last30DaysCost: number;
    previous30DaysCost: number;
    changePercent: number;
    connectedAccounts: number;
    topServices: Array<{ service: string; amount: number }>;
  };
}

interface TrendData {
  data: Array<{ date: string; amount: number }>;
}

interface AlertStats {
  data: { total: number; unread: number };
}

interface AlertItem {
  id: string;
  message: string;
  isRead: boolean;
  firedAt: string;
  alertRule: { budget: { name: string } };
}

interface AlertsResponse {
  data: AlertItem[];
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

function getGreeting(firstName: string) {
  const hour = new Date().getHours();
  if (hour < 12) return { text: `Good morning, ${firstName}`, Icon: Sunrise, color: 'text-amber-400' };
  if (hour < 17) return { text: `Good afternoon, ${firstName}`, Icon: Sun, color: 'text-orange-400' };
  if (hour < 21) return { text: `Good evening, ${firstName}`, Icon: Sunset, color: 'text-rose-400' };
  return { text: `Good night, ${firstName}`, Icon: Moon, color: 'text-indigo-400' };
}

export default function DashboardPage() {
  const { organization, user } = useAuthStore();
  const { theme } = useTheme();
  const currency = organization?.currency ?? 'INR';
  const isDark = theme === 'dark';

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await api.get<DashboardSummary>('/analytics/dashboard');
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: trend } = useQuery({
    queryKey: ['cost-trend'],
    queryFn: async () => {
      const res = await api.get<TrendData>('/analytics/trends');
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: alertStats } = useQuery({
    queryKey: ['alert-stats'],
    queryFn: async () => {
      const res = await api.get<AlertStats>('/budgets/alerts/stats');
      return res.data.data;
    },
    staleTime: 60_000,
  });

  const { data: recentAlerts = [] } = useQuery({
    queryKey: ['alerts'],
    queryFn: async () => {
      const res = await api.get<AlertsResponse>('/budgets/alerts');
      return res.data.data;
    },
    staleTime: 60_000,
  });

  const greeting = getGreeting(user?.firstName ?? 'there');
  const isIncrease = (summary?.changePercent ?? 0) > 0;

  if (summaryLoading) {
    return <DashboardSkeleton />;
  }
  const unreadAlerts = alertStats?.unread ?? 0;
  const top5Alerts = recentAlerts.slice(0, 5);

  const gridColor = isDark ? '#374151' : '#f0f0f0';
  const axisColor = isDark ? '#9ca3af' : '#666';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className={`flex items-center gap-1.5 text-sm font-medium text-stone-400 dark:text-gray-500 mb-0.5`}>
          <greeting.Icon className={`h-4 w-4 ${greeting.color}`} strokeWidth={1.5} />
          {greeting.text}
        </p>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Your cloud spending overview</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="This Month"
          value={formatCurrency(summary?.currentMonthCost ?? 0, currency)}
          icon={<DollarSign className="h-5 w-5 text-blue-500" />}
          subtitle="Current billing period"
          orbitPeriod={ORBIT_PERIODS[0]}
        />
        <StatCard
          title="Last 30 Days"
          value={formatCurrency(summary?.last30DaysCost ?? 0, currency)}
          icon={isIncrease ? <TrendingUp className="h-5 w-5 text-red-500" /> : <TrendingDown className="h-5 w-5 text-green-500" />}
          subtitle={formatPercent(summary?.changePercent ?? 0) + ' vs previous period'}
          subtitleColor={isIncrease ? 'text-red-500' : 'text-green-500'}
          orbitPeriod={ORBIT_PERIODS[1]}
        />
        <StatCard
          title="Cloud Accounts"
          value={String(summary?.connectedAccounts ?? 0)}
          icon={<Cloud className="h-5 w-5 text-indigo-500" />}
          subtitle="Connected accounts"
          orbitPeriod={ORBIT_PERIODS[2]}
        />
        <Link href="/alerts" className="block">
          <StatCard
            title="Active Alerts"
            value={unreadAlerts > 0 ? String(unreadAlerts) : '0'}
            icon={<AlertTriangle className={`h-5 w-5 ${unreadAlerts > 0 ? 'text-yellow-500' : 'text-stone-400'}`} />}
            subtitle={unreadAlerts > 0 ? 'Unread budget alerts' : 'All clear'}
            subtitleColor={unreadAlerts > 0 ? 'text-yellow-600' : 'text-green-500'}
            orbitPeriod={ORBIT_PERIODS[3]}
          />
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cost Trend */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-4">Cost Trend (Last 30 Days)</h2>
          {trend && trend.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: axisColor }}
                  tickFormatter={(d: string) => d.slice(5)}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: axisColor }}
                  tickCount={5}
                  tickFormatter={(v: number) => {
                    if (v === 0) return '₹0';
                    const k = v / 1000;
                    return k % 1 === 0 ? `₹${k}k` : `₹${k.toFixed(1)}k`;
                  }}
                />
                <Tooltip
                  formatter={(value: number) => [formatCurrency(value, currency), 'Spend']}
                  contentStyle={{
                    backgroundColor: isDark ? '#1f2937' : '#fff',
                    borderColor: isDark ? '#374151' : '#e5e7eb',
                    color: isDark ? '#f9fafb' : '#111827',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="amount"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <SpaceEmpty label="No cost data yet" sublabel="Connect a cloud account to get started" />
          )}
        </div>

        {/* Service Breakdown */}
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-4">Top Services</h2>
          {summary?.topServices && summary.topServices.length > 0 ? (
            <div className="space-y-3">
              {summary.topServices.map((s, i) => (
                <div key={s.service} className="flex items-center gap-3">
                  <div
                    className="h-3 w-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: COLORS[i % COLORS.length] }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <p className="text-sm text-gray-700 dark:text-gray-300 truncate">{s.service}</p>
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100 ml-2">
                        {formatCurrency(s.amount, currency)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <SpaceEmpty label="No service data yet" />
          )}
        </div>
      </div>

      {/* Recent Alerts */}
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Recent Alerts</h2>
          <Link href="/alerts" className="text-sm font-medium text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 flex items-center gap-1">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {top5Alerts.length === 0 ? (
          <div className="flex items-center gap-3 py-4">
            <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
              <ShieldCheck className="h-4.5 w-4.5 text-emerald-500" />
            </div>
            <div>
              <p className="text-sm font-medium text-stone-900 dark:text-gray-100">No active alerts</p>
              <p className="text-xs text-stone-400 dark:text-gray-500">All budgets are within their thresholds.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {top5Alerts.map((alert) => (
              <div
                key={alert.id}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl ${
                  alert.isRead
                    ? 'bg-stone-50 dark:bg-gray-800'
                    : 'bg-yellow-50 border border-yellow-100 dark:bg-yellow-950/30 dark:border-yellow-900/50'
                }`}
              >
                <AlertTriangle
                  className={`h-4 w-4 flex-shrink-0 ${alert.isRead ? 'text-stone-400 dark:text-gray-500' : 'text-yellow-500'}`}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-900 dark:text-gray-100 truncate">
                    {alert.alertRule.budget.name}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-gray-400 truncate">{alert.message}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {!alert.isRead && <span className="h-1.5 w-1.5 rounded-full bg-yellow-500" />}
                  <span className="text-xs text-stone-400 dark:text-gray-500">
                    {formatDistanceToNow(new Date(alert.firedAt), { addSuffix: true })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-lg p-4 flex items-start gap-3">
        <Lightbulb className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-medium text-blue-900 dark:text-blue-300">Get started</p>
          <p className="text-sm text-blue-700 dark:text-blue-400 mt-0.5">
            Connect your cloud accounts to start tracking costs.{' '}
            <a href="/cloud-accounts/new" className="underline font-medium">
              Add cloud account →
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

const ORBIT_PERIODS = [14, 20, 17, 24]; // seconds per card

function OrbitRing({ period }: { period: number }) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-lg">
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 120" preserveAspectRatio="none">
        <ellipse cx="100" cy="60" rx="96" ry="56"
          stroke="rgba(148,163,184,0.18)" strokeWidth="1" fill="none" strokeDasharray="3 4" />
        <circle r="3" fill="rgba(99,130,246,0.55)">
          <animateMotion dur={`${period}s`} repeatCount="indefinite">
            <mpath href={`#orbit-path-${period}`} />
          </animateMotion>
        </circle>
        <defs>
          <path id={`orbit-path-${period}`}
            d="M 4 60 A 96 56 0 1 1 196 60 A 96 56 0 1 1 4 60" />
        </defs>
      </svg>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  subtitle,
  subtitleColor = 'text-gray-500',
  orbitPeriod,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  subtitle: string;
  subtitleColor?: string;
  orbitPeriod?: number;
}) {
  return (
    <div className="relative bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-5 hover:border-stone-300 dark:hover:border-gray-600 transition-colors overflow-hidden">
      {orbitPeriod && <OrbitRing period={orbitPeriod} />}
      <div className="relative flex items-center justify-between mb-3">
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
        {icon}
      </div>
      <p className="relative text-2xl font-bold text-gray-900 dark:text-gray-100">{value}</p>
      <p className={`relative text-xs mt-1 ${subtitleColor}`}>{subtitle}</p>
    </div>
  );
}
