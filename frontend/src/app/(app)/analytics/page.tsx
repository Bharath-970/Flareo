'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency } from '@/lib/utils';
import { subDays, format } from 'date-fns';
import {
  ComposedChart, Line, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16', '#F97316'];

const SHORT_NAMES: Record<string, string> = {
  'Amazon EC2': 'EC2',
  'Amazon RDS': 'RDS',
  'Amazon S3': 'S3',
  'AWS Lambda': 'Lambda',
  'Amazon CloudFront': 'CloudFront',
  'Elastic Load Balancing': 'Load Balancer',
  'Amazon Route 53': 'Route 53',
  'Amazon CloudWatch': 'CloudWatch',
  'AWS Data Transfer': 'Data Transfer',
};

function shortName(service: string) {
  return SHORT_NAMES[service] ?? service.replace(/^Amazon |^AWS /, '');
}

export default function AnalyticsPage() {
  const { organization } = useAuthStore();
  const currency = organization?.currency ?? 'INR';
  const [days, setDays] = useState(30);
  const qc = useQueryClient();

  const acknowledgeMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/analytics/anomalies/${id}/acknowledge`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['anomalies'] }),
  });

  const endDate = format(new Date(), 'yyyy-MM-dd');
  const startDate = format(subDays(new Date(), days), 'yyyy-MM-dd');

  const { data: trend } = useQuery({
    queryKey: ['trends', days],
    queryFn: async () => {
      const res = await api.get<{ data: Array<{ date: string; amount: number }> }>(
        `/analytics/trends?startDate=${startDate}&endDate=${endDate}`,
      );
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: breakdown } = useQuery({
    queryKey: ['breakdown', days],
    queryFn: async () => {
      const res = await api.get<{ data: Array<{ service: string; amount: number }> }>(
        `/analytics/breakdown?startDate=${startDate}&endDate=${endDate}`,
      );
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const { data: forecast } = useQuery({
    queryKey: ['forecast'],
    queryFn: async () => {
      const res = await api.get<{
        data: {
          historical: Array<{ date: string; amount: number }>;
          forecast: Array<{ date: string; amount: number }>;
          projectedMonthlyTotal: number;
        };
      }>('/analytics/forecast');
      return res.data.data;
    },
    staleTime: 60 * 60_000, // forecasts rarely change, cache for 1 hour
  });

  const { data: anomalies } = useQuery({
    queryKey: ['anomalies'],
    queryFn: async () => {
      const res = await api.get<{
        data: Array<{ id: string; service: string; date: string; severity: string; deviation: number; actualAmount: number; expectedAmount: number; isAcknowledged: boolean }>;
      }>('/analytics/anomalies');
      return res.data.data;
    },
    staleTime: 5 * 60_000,
  });

  const severityColor: Record<string, string> = {
    CRITICAL: 'bg-red-100 text-red-700',
    HIGH: 'bg-orange-100 text-orange-700',
    MEDIUM: 'bg-yellow-100 text-yellow-700',
    LOW: 'bg-blue-100 text-blue-700',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-gray-500 mt-1">Deep dive into your cloud spending</p>
        </div>
        <div className="flex gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 text-sm rounded-md font-medium ${
                days === d ? 'bg-blue-600 text-white' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Cost Trend */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Cost Trend</h2>
        <ResponsiveContainer width="100%" height={250}>
          <ComposedChart data={trend ?? []}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d: string) => d.slice(5)} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v: number) => [formatCurrency(v, currency), 'Spend']} />
            <Area type="monotone" dataKey="amount" fill="#EFF6FF" stroke="#3B82F6" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Breakdown + Forecast row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Service Breakdown Pie */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Service Breakdown</h2>
          {breakdown && breakdown.length > 0 ? (
            <div className="flex gap-4 items-center">
              <div className="shrink-0" style={{ width: 160, height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={breakdown} dataKey="amount" nameKey="service" cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={2}>
                      {breakdown.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatCurrency(v, currency)} labelFormatter={(label: string) => shortName(label)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-1.5 min-w-0">
                {breakdown.slice(0, 7).map((item, i) => (
                  <div key={item.service} className="flex items-center gap-2">
                    <span className="shrink-0 w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="text-xs text-gray-600 truncate flex-1">{shortName(item.service)}</span>
                    <span className="text-xs font-medium text-gray-900 shrink-0">{formatCurrency(item.amount, currency)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-40 flex items-center justify-center text-gray-400 text-sm">No data yet</div>
          )}
        </div>

        {/* Forecast */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-1">30-Day Forecast</h2>
          {forecast?.projectedMonthlyTotal && (
            <p className="text-2xl font-bold text-blue-600 mb-3">
              {formatCurrency(forecast.projectedMonthlyTotal, currency)}
            </p>
          )}
          <p className="text-xs text-gray-400 mb-4">Based on EWMA trend projection</p>
          <ResponsiveContainer width="100%" height={170}>
            <ComposedChart data={[...(forecast?.historical?.slice(-14) ?? []), ...(forecast?.forecast?.slice(0, 14) ?? [])]}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d: string) => d.slice(5)} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v: number) => [formatCurrency(v, currency), 'Spend']} />
              <Line type="monotone" dataKey="amount" stroke="#3B82F6" strokeWidth={2} dot={false} strokeDasharray="5 5" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Anomalies */}
      {anomalies && anomalies.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-gray-900">Cost Anomalies</h2>
            <span className="text-xs text-gray-400">{anomalies.filter((a) => !a.isAcknowledged).length} unacknowledged</span>
          </div>
          <div className="space-y-2">
            {anomalies.slice(0, 5).map((a) => (
              <div key={a.id} className={`flex items-center gap-3 py-2 border-b border-gray-100 last:border-0 ${a.isAcknowledged ? 'opacity-50' : ''}`}>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${severityColor[a.severity] ?? 'bg-gray-100 text-gray-700'}`}>
                  {a.severity}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-900 truncate">{a.service}</p>
                  <p className="text-xs text-gray-500">{format(new Date(a.date), 'MMM d, yyyy')}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-red-600">{formatCurrency(a.actualAmount, currency)}</p>
                  <p className="text-xs text-gray-400">Expected: {formatCurrency(a.expectedAmount, currency)}</p>
                </div>
                {!a.isAcknowledged && (
                  <button
                    onClick={() => acknowledgeMutation.mutate(a.id)}
                    disabled={acknowledgeMutation.isPending}
                    className="text-xs font-medium text-gray-500 hover:text-gray-800 border border-gray-200 hover:border-gray-400 px-2 py-1 rounded-lg transition-colors flex-shrink-0 disabled:opacity-50"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
