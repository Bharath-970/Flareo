'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency, formatPercent } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import {
  TrendingUp,
  TrendingDown,
  Cloud,
  DollarSign,
  AlertTriangle,
  Lightbulb,
  Sun,
  Sunset,
  Moon,
  Sunrise,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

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

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

function useGreeting(firstName: string) {
  const hour = new Date().getHours();
  if (hour < 12) return { text: `Good morning, ${firstName}`, Icon: Sunrise,  color: 'text-amber-400' };
  if (hour < 17) return { text: `Good afternoon, ${firstName}`, Icon: Sun,     color: 'text-orange-400' };
  if (hour < 21) return { text: `Good evening, ${firstName}`, Icon: Sunset,   color: 'text-rose-400' };
  return           { text: `Good night, ${firstName}`,    Icon: Moon,    color: 'text-indigo-400' };
}

export default function DashboardPage() {
  const { organization, user } = useAuthStore();
  const currency = organization?.currency ?? 'INR';

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await api.get<DashboardSummary>('/analytics/dashboard');
      return res.data.data;
    },
  });

  const { data: trend } = useQuery({
    queryKey: ['cost-trend'],
    queryFn: async () => {
      const res = await api.get<TrendData>('/analytics/trends');
      return res.data.data;
    },
  });

  if (summaryLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const isIncrease = (summary?.changePercent ?? 0) > 0;
  const { text, Icon, color } = useGreeting(user?.firstName ?? 'there');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className={`flex items-center gap-1.5 text-sm font-medium text-stone-400 mb-0.5`}>
          <Icon className={`h-4 w-4 ${color}`} strokeWidth={1.5} />
          {text}
        </p>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">Your cloud spending overview</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="This Month"
          value={formatCurrency(summary?.currentMonthCost ?? 0, currency)}
          icon={<DollarSign className="h-5 w-5 text-blue-500" />}
          subtitle="Current billing period"
        />
        <StatCard
          title="Last 30 Days"
          value={formatCurrency(summary?.last30DaysCost ?? 0, currency)}
          icon={isIncrease ? <TrendingUp className="h-5 w-5 text-red-500" /> : <TrendingDown className="h-5 w-5 text-green-500" />}
          subtitle={formatPercent(summary?.changePercent ?? 0) + ' vs previous period'}
          subtitleColor={isIncrease ? 'text-red-500' : 'text-green-500'}
        />
        <StatCard
          title="Cloud Accounts"
          value={String(summary?.connectedAccounts ?? 0)}
          icon={<Cloud className="h-5 w-5 text-indigo-500" />}
          subtitle="Connected accounts"
        />
        <StatCard
          title="Active Alerts"
          value="—"
          icon={<AlertTriangle className="h-5 w-5 text-yellow-500" />}
          subtitle="Budget alerts"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cost Trend */}
        <div className="lg:col-span-2 bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Cost Trend (Last 30 Days)</h2>
          {trend && trend.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(d: string) => d.slice(5)}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickCount={5}
                  tickFormatter={(v: number) => {
                    if (v === 0) return '₹0';
                    const k = v / 1000;
                    return k % 1 === 0 ? `₹${k}k` : `₹${k.toFixed(1)}k`;
                  }}
                />
                <Tooltip
                  formatter={(value: number) => [formatCurrency(value, currency), 'Spend']}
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
            <div className="h-52 flex items-center justify-center text-gray-400 text-sm">
              No cost data yet. Connect a cloud account to get started.
            </div>
          )}
        </div>

        {/* Service Breakdown */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Top Services</h2>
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
                      <p className="text-sm text-gray-700 truncate">{s.service}</p>
                      <p className="text-sm font-medium text-gray-900 ml-2">
                        {formatCurrency(s.amount, currency)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-40 flex items-center justify-center text-gray-400 text-sm">
              No service data yet
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
        <Lightbulb className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-medium text-blue-900">Get started</p>
          <p className="text-sm text-blue-700 mt-0.5">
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

function StatCard({
  title,
  value,
  icon,
  subtitle,
  subtitleColor = 'text-gray-500',
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  subtitle: string;
  subtitleColor?: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        {icon}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className={`text-xs mt-1 ${subtitleColor}`}>{subtitle}</p>
    </div>
  );
}
