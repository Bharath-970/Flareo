'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Bell, CheckCheck, AlertTriangle, ShieldCheck, Filter } from 'lucide-react';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { formatDistanceToNow } from 'date-fns';

interface AlertItem {
  id: string;
  message: string;
  currentValue: number;
  thresholdValue: number;
  isRead: boolean;
  firedAt: string;
  alertRule: {
    thresholdType: string;
    thresholdValue: number;
    budget: { id: string; name: string };
  };
}

interface AlertStats {
  data: { total: number; unread: number };
}

interface AlertsResponse {
  data: AlertItem[];
}

type FilterTab = 'all' | 'unread';

export default function AlertsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<FilterTab>('all');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const { data: stats } = useQuery({
    queryKey: ['alert-stats'],
    queryFn: async () => {
      const res = await api.get<AlertStats>('/budgets/alerts/stats');
      return res.data.data;
    },
    staleTime: 30_000,
  });

  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['alerts'],
    queryFn: async () => {
      const res = await api.get<AlertsResponse>('/budgets/alerts');
      return res.data.data;
    },
    staleTime: 30_000,
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['alerts'] });
    void qc.invalidateQueries({ queryKey: ['alert-stats'] });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => {
      setLoadingId(id);
      return api.post(`/budgets/alerts/${id}/read`);
    },
    onSuccess: () => { setLoadingId(null); invalidate(); },
    onError:   () => setLoadingId(null),
  });

  const markAllRead = useMutation({
    mutationFn: () => api.post('/budgets/alerts/read-all'),
    onSuccess: invalidate,
  });

  const visible = filter === 'unread' ? alerts.filter((a) => !a.isRead) : alerts;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Budget Alerts</h1>
          <p className="text-stone-500 mt-1">Notifications raised when budgets exceed thresholds</p>
        </div>
        {(stats?.unread ?? 0) > 0 && (
          <button
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            className="flex items-center gap-2 text-sm font-medium text-stone-600 bg-white border border-stone-200 hover:bg-stone-50 px-3 py-2 rounded-xl transition-colors disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </button>
        )}
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-xs text-stone-400 uppercase tracking-wide font-semibold mb-1">Total alerts</p>
          <p className="text-2xl font-bold text-stone-900">{stats?.total ?? 0}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-xs text-stone-400 uppercase tracking-wide font-semibold mb-1">Unread</p>
          <p className="text-2xl font-bold text-yellow-600">{stats?.unread ?? 0}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-xs text-stone-400 uppercase tracking-wide font-semibold mb-1">Resolved</p>
          <p className="text-2xl font-bold text-emerald-600">{(stats?.total ?? 0) - (stats?.unread ?? 0)}</p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl w-fit">
        {(['all', 'unread'] as FilterTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
              filter === tab
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-500 hover:text-stone-700'
            }`}
          >
            {tab === 'unread' ? `Unread (${stats?.unread ?? 0})` : 'All'}
          </button>
        ))}
      </div>

      {/* Alert list */}
      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="h-14 w-14 rounded-2xl bg-emerald-50 flex items-center justify-center mb-4">
            <ShieldCheck className="h-7 w-7 text-emerald-500" />
          </div>
          <p className="font-semibold text-stone-900 mb-1">
            {filter === 'unread' ? 'All caught up!' : 'No alerts yet'}
          </p>
          <p className="text-sm text-stone-400">
            {filter === 'unread'
              ? 'No unread alerts.'
              : 'Alerts appear here when a budget threshold is exceeded.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((alert) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onMarkRead={() => markRead.mutate(alert.id)}
              loading={loadingId === alert.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AlertCard({
  alert,
  onMarkRead,
  loading,
}: {
  alert: AlertItem;
  onMarkRead: () => void;
  loading: boolean;
}) {
  const currentVal = parseFloat(String(alert.currentValue));
  const thresholdVal = parseFloat(String(alert.thresholdValue));
  const isPercent = alert.alertRule.thresholdType === 'PERCENTAGE';

  return (
    <div
      className={`bg-white border rounded-xl p-4 flex items-start gap-4 transition-all ${
        alert.isRead ? 'border-stone-200 opacity-70' : 'border-yellow-200 bg-yellow-50/30'
      }`}
    >
      <div
        className={`h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
          alert.isRead ? 'bg-stone-100' : 'bg-yellow-100'
        }`}
      >
        <AlertTriangle className={`h-4.5 w-4.5 ${alert.isRead ? 'text-stone-400' : 'text-yellow-600'}`} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={`text-sm font-semibold ${alert.isRead ? 'text-stone-600' : 'text-stone-900'}`}>
            {alert.alertRule.budget.name}
          </p>
          <div className="flex items-center gap-2 flex-shrink-0">
            {!alert.isRead && (
              <span className="h-2 w-2 rounded-full bg-yellow-500 flex-shrink-0" />
            )}
            <span className="text-xs text-stone-400">
              {formatDistanceToNow(new Date(alert.firedAt), { addSuffix: true })}
            </span>
          </div>
        </div>
        <p className="text-sm text-stone-500 mt-0.5">{alert.message}</p>
        <p className="text-xs text-stone-400 mt-1.5">
          Current:{' '}
          <span className="font-medium text-stone-600">
            {isPercent ? `${currentVal.toFixed(1)}%` : `₹${currentVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`}
          </span>
          {' · '}Threshold:{' '}
          <span className="font-medium text-stone-600">
            {isPercent ? `${thresholdVal.toFixed(1)}%` : `₹${thresholdVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`}
          </span>
        </p>
      </div>

      {!alert.isRead && (
        <button
          onClick={onMarkRead}
          disabled={loading}
          className="text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors flex-shrink-0 disabled:opacity-50"
        >
          Mark read
        </button>
      )}
    </div>
  );
}
