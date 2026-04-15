'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency, formatPercent, getProviderColor } from '@/lib/utils';
import { format, startOfMonth, subMonths } from 'date-fns';
import { IndianRupee, TrendingUp, TrendingDown, Cloud, RefreshCw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface CloudAccount {
  id: string;
  name: string;
  provider: string;
  accountId: string;
  isActive: boolean;
}

interface AccountsResponse {
  data: CloudAccount[];
}

interface DashboardSummary {
  currentMonthCost: number;
  last30DaysCost: number;
  previous30DaysCost: number;
  changePercent: number;
  connectedAccounts: number;
  topServices: Array<{ service: string; amount: number }>;
}

interface SyncJob {
  id: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  cloudAccount: { name: string; provider: string };
}

interface SyncJobsResponse {
  data: SyncJob[];
}

const PROVIDER_LABEL: Record<string, string> = {
  AWS: 'Amazon Web Services',
  GCP: 'Google Cloud',
  AZURE: 'Microsoft Azure',
  DIGITALOCEAN: 'DigitalOcean',
};

const STATUS_STYLE: Record<string, string> = {
  SUCCESS: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  RUNNING: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  PENDING: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400',
  FAILED:  'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
};

export default function BillingPage() {
  const { organization } = useAuthStore();
  const currency = organization?.currency ?? 'INR';

  const thisMonthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd');
  const lastMonthStart = format(startOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd');
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await api.get<{ data: DashboardSummary }>('/analytics/summary');
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: accounts, isLoading: accountsLoading } = useQuery({
    queryKey: ['cloud-accounts'],
    queryFn: async () => {
      const res = await api.get<AccountsResponse>('/cloud-accounts');
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: breakdown } = useQuery({
    queryKey: ['breakdown-billing', thisMonthStart, today],
    queryFn: async () => {
      const res = await api.get<{ data: Array<{ service: string; amount: number }> }>(
        `/analytics/breakdown?startDate=${thisMonthStart}&endDate=${today}`,
      );
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: lastMonthBreakdown } = useQuery({
    queryKey: ['breakdown-billing-last', lastMonthStart, thisMonthStart],
    queryFn: async () => {
      const res = await api.get<{ data: Array<{ service: string; amount: number }> }>(
        `/analytics/breakdown?startDate=${lastMonthStart}&endDate=${thisMonthStart}`,
      );
      return res.data.data;
    },
    staleTime: 30 * 60_000,
  });

  const { data: syncJobs } = useQuery({
    queryKey: ['sync-jobs-billing'],
    queryFn: async () => {
      const res = await api.get<SyncJobsResponse>('/cost-sync/jobs');
      return res.data.data.slice(0, 5);
    },
    staleTime: 2 * 60_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const isLoading = summaryLoading || accountsLoading;

  const currentMonthCost = summary?.currentMonthCost ?? 0;
  const changePercent = summary?.changePercent ?? 0;
  const isIncrease = changePercent > 0;

  // Build per-provider totals from accounts × breakdown (approximate by distributing evenly if no per-account data)
  const activeAccounts = (accounts ?? []).filter((a) => a.isActive);
  const providerGroups = activeAccounts.reduce<Record<string, CloudAccount[]>>((acc, a) => {
    (acc[a.provider] ??= []).push(a);
    return acc;
  }, {});

  const topServices = breakdown?.slice(0, 8) ?? [];
  const lastMonthTotal = lastMonthBreakdown?.reduce((s, r) => s + r.amount, 0) ?? 0;

  if (isLoading) {
    return (
      <div className="p-6 space-y-4 animate-pulse">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-stone-100 dark:bg-gray-800" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-stone-900 dark:text-white">Cloud Bill</h1>
        <p className="text-sm text-stone-500 dark:text-gray-400 mt-0.5">
          {format(new Date(), 'MMMM yyyy')} · Amount owed to your cloud providers
        </p>
      </div>

      {/* Hero KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* This month */}
        <div className="sm:col-span-2 rounded-2xl border border-stone-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 flex items-center gap-5">
          <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
            <IndianRupee className="h-6 w-6 text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-stone-400 dark:text-gray-500 uppercase tracking-wider font-semibold mb-0.5">
              This Month (so far)
            </p>
            <p className="text-3xl font-bold text-stone-900 dark:text-white tracking-tight">
              {formatCurrency(currentMonthCost, currency)}
            </p>
            <p className="text-xs text-stone-400 dark:text-gray-500 mt-0.5">
              Billing period: {format(startOfMonth(new Date()), 'MMM d')} – {format(new Date(), 'MMM d, yyyy')}
            </p>
          </div>
          <div className={`flex items-center gap-1 text-sm font-semibold px-2.5 py-1 rounded-full ${
            isIncrease
              ? 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400'
              : 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400'
          }`}>
            {isIncrease
              ? <TrendingUp className="h-3.5 w-3.5" />
              : <TrendingDown className="h-3.5 w-3.5" />}
            {formatPercent(changePercent)}
          </div>
        </div>

        {/* Last month */}
        <div className="rounded-2xl border border-stone-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
          <p className="text-xs text-stone-400 dark:text-gray-500 uppercase tracking-wider font-semibold mb-1">
            Last Month
          </p>
          <p className="text-2xl font-bold text-stone-700 dark:text-gray-200">
            {formatCurrency(lastMonthTotal, currency)}
          </p>
          <p className="text-xs text-stone-400 dark:text-gray-500 mt-0.5">
            {format(startOfMonth(subMonths(new Date(), 1)), 'MMMM yyyy')}
          </p>
        </div>
      </div>

      {/* Connected providers */}
      {Object.keys(providerGroups).length > 0 && (
        <div className="rounded-2xl border border-stone-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
          <h2 className="text-sm font-semibold text-stone-700 dark:text-gray-200 mb-4 flex items-center gap-2">
            <Cloud className="h-4 w-4 text-stone-400" />
            Connected Providers
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.entries(providerGroups).map(([provider, accs]) => (
              <div
                key={provider}
                className="flex items-center gap-3 p-3 rounded-xl bg-stone-50 dark:bg-gray-800"
              >
                <div
                  className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: getProviderColor(provider) }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-800 dark:text-gray-100 truncate">
                    {PROVIDER_LABEL[provider] ?? provider}
                  </p>
                  <p className="text-xs text-stone-400 dark:text-gray-500">
                    {accs.length} account{accs.length > 1 ? 's' : ''} · {accs.map(a => a.name).join(', ')}
                  </p>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400">
                  Active
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top services chart */}
      {topServices.length > 0 && (
        <div className="rounded-2xl border border-stone-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
          <h2 className="text-sm font-semibold text-stone-700 dark:text-gray-200 mb-4">
            Top Services This Month
          </h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={topServices} layout="vertical" margin={{ left: 8, right: 24 }}>
              <XAxis
                type="number"
                tickFormatter={(v: number) => formatCurrency(v, currency)}
                tick={{ fontSize: 11, fill: '#9CA3AF' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="service"
                width={110}
                tick={{ fontSize: 11, fill: '#6B7280' }}
                tickFormatter={(v: string) => v.replace(/^Amazon |^AWS /, '').slice(0, 18)}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value: number) => [formatCurrency(value, currency), 'Spend']}
                contentStyle={{ borderRadius: 10, fontSize: 12, border: '1px solid #E5E7EB' }}
              />
              <Bar dataKey="amount" radius={[0, 6, 6, 0]} maxBarSize={24}>
                {topServices.map((_, i) => (
                  <Cell key={i} fill={['#3B82F6','#10B981','#F59E0B','#EF4444','#8B5CF6','#EC4899','#06B6D4','#84CC16'][i % 8]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          {/* Table below chart */}
          <div className="mt-3 divide-y divide-stone-100 dark:divide-gray-800">
            {topServices.map((s, i) => {
              const pct = currentMonthCost > 0 ? (s.amount / currentMonthCost) * 100 : 0;
              return (
                <div key={i} className="flex items-center gap-3 py-2.5">
                  <div
                    className="h-2 w-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: ['#3B82F6','#10B981','#F59E0B','#EF4444','#8B5CF6','#EC4899','#06B6D4','#84CC16'][i % 8] }}
                  />
                  <p className="flex-1 text-sm text-stone-700 dark:text-gray-200 truncate">
                    {s.service.replace(/^Amazon |^AWS /, '')}
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="w-20 h-1.5 rounded-full bg-stone-100 dark:bg-gray-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-stone-400 dark:text-gray-500 w-8 text-right">
                      {pct.toFixed(0)}%
                    </p>
                    <p className="text-sm font-semibold text-stone-800 dark:text-gray-100 w-24 text-right">
                      {formatCurrency(s.amount, currency)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent syncs */}
      {syncJobs && syncJobs.length > 0 && (
        <div className="rounded-2xl border border-stone-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
          <h2 className="text-sm font-semibold text-stone-700 dark:text-gray-200 mb-4 flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-stone-400" />
            Recent Sync Jobs
          </h2>
          <div className="divide-y divide-stone-100 dark:divide-gray-800">
            {syncJobs.map((job) => (
              <div key={job.id} className="flex items-center gap-3 py-2.5">
                <div
                  className="h-2 w-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: getProviderColor(job.cloudAccount.provider) }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-800 dark:text-gray-100 truncate">
                    {job.cloudAccount.name}
                  </p>
                  <p className="text-xs text-stone-400 dark:text-gray-500">
                    {format(new Date(job.startedAt), 'MMM d, h:mm a')}
                  </p>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[job.status] ?? 'bg-gray-100 text-gray-600'}`}>
                  {job.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
