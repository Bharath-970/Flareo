'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from 'next-themes';
import { api } from '@/lib/api';
import { formatCurrency, formatPercent } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { Role } from '@flareo/shared';
import { useToast } from '@/components/ui/Toaster';
import {
  TrendingUp, TrendingDown, Cloud, AlertTriangle,
  Sun, Sunset, Moon, Sunrise, ShieldCheck, ArrowRight,
  Flame, Radio, RefreshCw,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { formatDistanceToNow, formatDistanceToNowStrict } from 'date-fns';
import { SpaceEmpty } from '@/components/ui/SpaceEmpty';

interface DashboardSummary {
  currentMonthCost: number;
  last30DaysCost: number;
  previous30DaysCost: number;
  changePercent: number;
  connectedAccounts: number;
  topServices: Array<{ service: string; amount: number }>;
}

interface ActionStats {
  pending: number;
  executed: number;
  criticalCount: number;
  criticalDailyWaste: number;
  totalSavingsRealized: number;
  scheduledCount: number;
}

interface TrendPoint {
  date: string;
  amount: number;
}

interface AlertStats {
  total: number;
  unread: number;
}
interface AlertItem {
  id: string;
  message: string;
  isRead: boolean;
  firedAt: string;
  alertRule: { budget: { name: string } };
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

interface CloudAccountListItem {
  id: string;
  name: string;
  provider: string;
  status?: string;
  lastSyncAt?: string | null;
}

function getGreeting(firstName: string) {
  const hour = new Date().getHours();
  if (hour < 12) return { text: `Good morning, ${firstName}`, Icon: Sunrise, color: 'text-amber-400' };
  if (hour < 17) return { text: `Good afternoon, ${firstName}`, Icon: Sun, color: 'text-orange-400' };
  if (hour < 21) return { text: `Good evening, ${firstName}`, Icon: Sunset, color: 'text-rose-400' };
  return { text: `Good night, ${firstName}`, Icon: Moon, color: 'text-indigo-400' };
}

// ── Sub-components ────────────────────────────────────────────────────────────

/** State A: No wins yet, leaks exist — dominates the top */
function FirstWinCard({ dailyWaste, pending }: { dailyWaste: number; pending: number }) {
  return (
    <Link href="/onboarding" className="block">
      <div className="flex items-center gap-4 px-5 py-4 rounded-2xl bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-950/30 dark:to-orange-950/20 border-2 border-red-200 dark:border-red-900/60 hover:border-red-300 dark:hover:border-red-800 transition-colors">
        <div className="h-10 w-10 rounded-xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center flex-shrink-0">
          <Flame className="h-5 w-5 text-red-500" />
        </div>
        <div className="flex-1">
          <p className="text-base font-bold text-red-800 dark:text-red-300">
            You haven&apos;t fixed your first leak yet
          </p>
          <p className="text-sm text-red-600 dark:text-red-400">
            Losing ₹{dailyWaste}/day right now · {pending} issue{pending > 1 ? 's' : ''} waiting for you
          </p>
        </div>
        <div className="flex items-center gap-1 text-sm font-bold text-red-700 dark:text-red-400 flex-shrink-0 whitespace-nowrap">
          Fix it now <ArrowRight className="h-4 w-4" />
        </div>
      </div>
    </Link>
  );
}

/** State B: Has wins, new critical leaks detected */
function ActiveLeaksBanner({ count, dailyWaste }: { count: number; dailyWaste: number }) {
  return (
    <Link href="/actions" className="block">
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 hover:border-red-300 dark:hover:border-red-800 transition-colors">
        <Flame className="h-4 w-4 text-red-500 flex-shrink-0" />
        <p className="text-sm font-semibold text-red-700 dark:text-red-400 flex-1">
          {count} active leak{count > 1 ? 's' : ''} — losing ₹{dailyWaste}/day right now
        </p>
        <span className="text-xs text-red-600 dark:text-red-400 font-semibold flex items-center gap-1">
          Fix now <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}

/** Progress strip — "Flareo is working for me" feeling */
function ProgressStrip({
  found, fixed, saved, currency,
}: { found: number; fixed: number; saved: number; currency: string }) {
  const items = [
    { label: 'Issues found', value: String(found), emoji: '🔍' },
    { label: 'Fixed', value: String(fixed), emoji: '✅' },
    { label: 'Saved', value: formatCurrency(saved, currency), emoji: '💰' },
  ];
  return (
    <div className="grid grid-cols-3 gap-3">
      {items.map(({ label, value, emoji }) => (
        <div
          key={label}
          className="flex flex-col items-center justify-center py-3 rounded-xl bg-stone-50 dark:bg-gray-800/50 border border-stone-100 dark:border-gray-800"
        >
          <span className="text-lg mb-1">{emoji}</span>
          <p className="text-lg font-bold text-stone-900 dark:text-gray-100">{value}</p>
          <p className="text-xs text-stone-400 dark:text-gray-500">{label}</p>
        </div>
      ))}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { organization, user, role } = useAuthStore();
  const { theme } = useTheme();
  const currency = organization?.currency ?? 'INR';
  const isDark = theme === 'dark';

  const { data: summary, isLoading: summaryLoading, isError: summaryError } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await api.get<{ data: DashboardSummary }>('/analytics/dashboard');
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: trend = [] } = useQuery({
    queryKey: ['cost-trend'],
    queryFn: async () => {
      const res = await api.get<{ data: TrendPoint[] }>('/analytics/trends');
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: alertStats } = useQuery({
    queryKey: ['alert-stats'],
    queryFn: async () => {
      const res = await api.get<{ data: AlertStats }>('/budgets/alerts/stats');
      return res.data.data;
    },
    staleTime: 60_000,
  });

  const { data: actionStats } = useQuery<ActionStats>({
    queryKey: ['cloud-actions-stats'],
    queryFn: () => api.get('/cloud-actions/stats').then((r) => r.data.data),
    staleTime: 60_000,
  });

  const { data: recentAlerts = [] } = useQuery({
    queryKey: ['alerts'],
    queryFn: async () => {
      const res = await api.get<{ data: AlertItem[] }>('/budgets/alerts');
      return res.data.data;
    },
    staleTime: 60_000,
  });

  // Fetch cloud accounts to enable manual sync
  const { data: cloudAccounts = [] } = useQuery({
    queryKey: ['cloud-accounts-list'],
    queryFn: async () => {
      const res = await api.get<{ data: CloudAccountListItem[] }>('/cloud-accounts');
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const queryClient = useQueryClient();
  const { error: toastError, success: toastSuccess, loading: toastLoading } = useToast();
  const canTriggerManualSync = role === Role.ADMIN || role === Role.FINANCE;
  const syncableAccounts = cloudAccounts.filter((account) => account.status === 'ACTIVE' || !account.status);
  const monitoredAccountsCount = syncableAccounts.length;

  const latestSyncDate = cloudAccounts
    .map((account) => account.lastSyncAt)
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(value))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

  const latestSyncExact = latestSyncDate
    ? latestSyncDate.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    })
    : 'Not synced yet';

  const latestSyncRelative = latestSyncDate
    ? formatDistanceToNowStrict(latestSyncDate, { addSuffix: true })
    : null;

  // Manual sync mutation
  const syncMutation = useMutation({
    mutationFn: async (accountId: string) => {
      await api.post(`/cost-sync/accounts/${accountId}/sync`);
    },
    onMutate: () => toastLoading('Syncing cost data...'),
    onSuccess: () => {
      toastSuccess('Sync queued! Data will appear in a few minutes.');
      // Refresh related views so sync status / last sync timestamps update immediately.
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cost-trend'] });
      queryClient.invalidateQueries({ queryKey: ['cloud-accounts-list'] });
      queryClient.invalidateQueries({ queryKey: ['cloud-accounts'] });
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { data?: { message?: string; error?: string }; status?: number } };
      const statusCode = axiosErr.response?.status;
      const msg = axiosErr.response?.data?.message ?? 'Sync failed. Please try again.';
      
      // Show more detailed error for debugging
      let errorMsg = msg;
      if (statusCode === 500) {
        errorMsg = 'Internal server error. Check backend logs for details.';
      } else if (statusCode === 404) {
        errorMsg = 'Cloud account not found.';
      } else if (statusCode === 429) {
        errorMsg = 'Too many sync requests. Please wait before trying again.';
      }
      
      toastError(errorMsg);
    },
  });

  const hasNoAccounts = !summaryLoading && summary && summary.connectedAccounts === 0;

  const greeting = getGreeting(user?.firstName ?? 'there');
  const isIncrease = (summary?.changePercent ?? 0) > 0;

  if (summaryLoading) {
    return <DashboardSkeleton />;
  }

  if (summaryError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 dark:bg-gray-950">
        <div className="text-center space-y-3">
          <p className="text-stone-500 dark:text-gray-400 text-sm">Failed to load dashboard. Please try again.</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 text-sm bg-stone-900 dark:bg-white text-white dark:text-stone-900 rounded-lg font-medium">Retry</button>
        </div>
      </div>
    );
  }

  // State flags
  const isFirstWin = actionStats !== undefined && actionStats.executed === 0 && actionStats.pending > 0;
  const hasNewLeaks = actionStats !== undefined && actionStats.criticalCount > 0 && actionStats.executed > 0;
  const showProgress = actionStats !== undefined && (actionStats.executed > 0 || actionStats.pending > 0);
  const totalFound = (actionStats?.pending ?? 0) + (actionStats?.executed ?? 0);

  const unreadAlerts = alertStats?.unread ?? 0;
  const top5Alerts = recentAlerts.slice(0, 5);
  const gridColor = isDark ? '#374151' : '#f0f0f0';
  const axisColor = isDark ? '#9ca3af' : '#666';

  return (
    <div className="space-y-6">

      {/* ── Priority alert blocks (shown BEFORE greeting) ── */}

      {/* State A: First win pending — dominates everything */}
      {isFirstWin && (
        <FirstWinCard
          dailyWaste={actionStats!.criticalDailyWaste}
          pending={actionStats!.pending}
        />
      )}

      {/* State B: Has wins + new critical leaks */}
      {hasNewLeaks && (
        <ActiveLeaksBanner
          count={actionStats!.criticalCount}
          dailyWaste={actionStats!.criticalDailyWaste}
        />
      )}

      {/* State: No cloud accounts connected */}
      {hasNoAccounts && (
        <Link href="/cloud-accounts/new" className="block">
          <div className="flex items-center gap-4 px-5 py-4 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/20 border-2 border-blue-200 dark:border-blue-900/60 hover:border-blue-300 dark:hover:border-blue-800 transition-colors">
            <div className="h-10 w-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
              <Cloud className="h-5 w-5 text-blue-500" />
            </div>
            <div className="flex-1">
              <p className="text-base font-bold text-blue-800 dark:text-blue-300">
                No cloud accounts connected
              </p>
              <p className="text-sm text-blue-600 dark:text-blue-400">
                Connect your first cloud account to start tracking costs and detecting waste
              </p>
            </div>
            <div className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold flex-shrink-0 hover:bg-blue-700 transition-colors">
              Connect Account <ArrowRight className="h-4 w-4" />
            </div>
          </div>
        </Link>
      )}

      {/* ── Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-medium text-stone-400 dark:text-gray-500 mb-0.5">
            <greeting.Icon className={`h-4 w-4 ${greeting.color}`} strokeWidth={1.5} />
            {greeting.text}
          </p>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Your cloud spending overview</p>
        </div>
        {/* Monitoring chip — system feels alive (death mode #19) */}
        {summary && summary.connectedAccounts > 0 && (
          <div className="flex items-center gap-3">
            <div className="flex flex-col gap-0.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/40">
              <div className="flex items-center gap-1.5">
              <Radio className="h-3 w-3 text-emerald-500 animate-pulse" />
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Monitoring {monitoredAccountsCount} active account{monitoredAccountsCount > 1 ? 's' : ''}
              </span>
              </div>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-300">
                Last sync: {latestSyncExact}{latestSyncRelative ? ` (${latestSyncRelative})` : ''}
              </span>
            </div>
            {/* Manual sync button */}
            <button
              onClick={() => {
                if (!canTriggerManualSync) {
                  toastError('Only admins and finance users can run a manual sync.');
                  return;
                }
                if (syncableAccounts.length === 0) {
                  toastError('No active cloud account is available to sync yet.');
                  return;
                }
                syncMutation.mutate(syncableAccounts[0]!.id);
              }}
              disabled={syncMutation.isPending || syncableAccounts.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 dark:bg-gray-800 border border-stone-200 dark:border-gray-700 text-xs font-medium text-stone-600 dark:text-gray-400 hover:bg-stone-200 dark:hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title={
                !canTriggerManualSync
                  ? 'Only admins and finance users can run a manual sync'
                  : syncableAccounts.length === 0
                    ? 'No active cloud accounts available to sync'
                    : 'Trigger an immediate cost sync'
              }
            >
              <RefreshCw className={`h-3 w-3 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
              {syncMutation.isPending ? 'Syncing...' : 'Sync now'}
            </button>
          </div>
        )}
      </div>

      {/* ── Progress strip — "Flareo is working for me" ── */}
      {showProgress && (
        <ProgressStrip
          found={totalFound}
          fixed={actionStats!.executed}
          saved={actionStats!.totalSavingsRealized}
          currency={currency}
        />
      )}

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="This Month"
          value={formatCurrency(summary?.currentMonthCost ?? 0, currency)}
          icon={<span className="h-5 w-5 text-blue-500 text-base font-semibold flex items-center justify-center">₹</span>}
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

      {/* ── Charts Row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-4">Cost Trend (Last 30 Days)</h2>
          {trend.length > 0 ? (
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
                <Line type="monotone" dataKey="amount" stroke="#3B82F6" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <SpaceEmpty label="No cost data yet" sublabel="Connect a cloud account to get started" />
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-4">Top Services</h2>
          {summary?.topServices && summary.topServices.length > 0 ? (
            <div className="space-y-3">
              {summary.topServices.map((s, i) => (
                <div key={s.service} className="flex items-center gap-3">
                  <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <p className="text-sm text-gray-700 dark:text-gray-300 truncate">{s.service}</p>
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100 ml-2">{formatCurrency(s.amount, currency)}</p>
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

      {/* ── Recent Alerts ── */}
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
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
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
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl ${alert.isRead
                  ? 'bg-stone-50 dark:bg-gray-800'
                  : 'bg-yellow-50 border border-yellow-100 dark:bg-yellow-950/30 dark:border-yellow-900/50'
                  }`}
              >
                <AlertTriangle className={`h-4 w-4 flex-shrink-0 ${alert.isRead ? 'text-stone-400 dark:text-gray-500' : 'text-yellow-500'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-900 dark:text-gray-100 truncate">{alert.alertRule.budget.name}</p>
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
    </div>
  );
}

// ── Orbit animation + StatCard ────────────────────────────────────────────────

const ORBIT_PERIODS = [14, 20, 17, 24];

function OrbitRing({ period }: { period: number }) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-lg">
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 120" preserveAspectRatio="none">
        <ellipse cx="100" cy="60" rx="96" ry="56" stroke="rgba(148,163,184,0.18)" strokeWidth="1" fill="none" strokeDasharray="3 4" />
        <circle r="3" fill="rgba(99,130,246,0.55)">
          <animateMotion dur={`${period}s`} repeatCount="indefinite">
            <mpath href={`#orbit-path-${period}`} />
          </animateMotion>
        </circle>
        <defs>
          <path id={`orbit-path-${period}`} d="M 4 60 A 96 56 0 1 1 196 60 A 96 56 0 1 1 4 60" />
        </defs>
      </svg>
    </div>
  );
}

function StatCard({
  title, value, icon, subtitle, subtitleColor = 'text-gray-500', orbitPeriod,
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
