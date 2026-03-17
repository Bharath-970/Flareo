'use client';

import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { format } from 'date-fns';
import { Plus, CheckCircle, XCircle, Clock, Trash2, Cloud, AlertCircle } from 'lucide-react';
import Link from 'next/link';

interface CloudAccount {
  id: string;
  name: string;
  provider: string;
  accountId: string | null;
  status: string;
  lastSyncAt: string | null;
  _count: { costRecords: number };
}

const PROVIDER_META: Record<string, { label: string; color: string; dot: string }> = {
  AWS:           { label: 'Amazon AWS',       color: 'bg-orange-50 text-orange-700 border-orange-200',  dot: '#f97316' },
  GCP:           { label: 'Google Cloud',     color: 'bg-blue-50   text-blue-700   border-blue-200',    dot: '#3b82f6' },
  AZURE:         { label: 'Microsoft Azure',  color: 'bg-sky-50    text-sky-700    border-sky-200',     dot: '#0ea5e9' },
  DIGITALOCEAN:  { label: 'DigitalOcean',     color: 'bg-indigo-50 text-indigo-700 border-indigo-200',  dot: '#6366f1' },
};

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { icon: React.ReactNode; label: string; cls: string }> = {
    ACTIVE:               { icon: <CheckCircle className="h-3.5 w-3.5" />, label: 'Active',       cls: 'text-emerald-600 bg-emerald-50' },
    ERROR:                { icon: <XCircle     className="h-3.5 w-3.5" />, label: 'Error',        cls: 'text-red-600    bg-red-50'      },
    PENDING_VERIFICATION: { icon: <Clock       className="h-3.5 w-3.5" />, label: 'Verifying…',   cls: 'text-yellow-600 bg-yellow-50'  },
    INACTIVE:             { icon: <AlertCircle className="h-3.5 w-3.5" />, label: 'Inactive',     cls: 'text-stone-500  bg-stone-100'  },
  };
  const s = map[status] ?? map['INACTIVE'];
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${s.cls}`}>
      {s.icon}{s.label}
    </span>
  );
}

export default function SettingsCloudAccountsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['cloud-accounts'],
    queryFn: async () => {
      const res = await api.get<{ data: CloudAccount[] }>('/cloud-accounts');
      return res.data.data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/cloud-accounts/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['cloud-accounts'] }),
  });

  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Cloud Accounts</h2>
          <p className="text-sm text-stone-500 mt-1">Connect providers and manage your API credentials.</p>
        </div>
        <Link
          href="/cloud-accounts/new"
          className="flex items-center gap-2 px-4 py-2.5 bg-stone-900 text-white rounded-xl text-sm font-semibold hover:bg-stone-700 transition-all"
        >
          <Plus className="h-4 w-4" />
          Add account
        </Link>
      </div>

      {/* Provider guide */}
      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-5">
        <p className="text-sm font-semibold text-blue-800 mb-3">Supported providers</p>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(PROVIDER_META).map(([key, { label, dot }]) => (
            <div key={key} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: dot }} />
              <span className="text-sm text-blue-700">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Accounts list */}
      {isLoading ? (
        <div className="flex items-center justify-center h-40">
          <div className="animate-spin h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-stone-200 rounded-2xl p-12 text-center">
          <div className="h-12 w-12 rounded-2xl bg-stone-100 flex items-center justify-center mx-auto mb-4">
            <Cloud className="h-6 w-6 text-stone-400" />
          </div>
          <h3 className="font-semibold text-stone-800 mb-1">No accounts connected yet</h3>
          <p className="text-stone-400 text-sm mb-5">Connect your first cloud provider to start tracking costs.</p>
          <Link
            href="/cloud-accounts/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-stone-900 text-white rounded-xl text-sm font-semibold hover:bg-stone-700 transition-all"
          >
            <Plus className="h-4 w-4" /> Connect provider
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {data.map((account) => {
            const meta = PROVIDER_META[account.provider] ?? { label: account.provider, color: 'bg-stone-50 text-stone-700 border-stone-200', dot: '#888' };
            return (
              <div key={account.id} className="bg-white border border-stone-200 rounded-2xl p-5 flex items-center gap-4">
                <div className="h-10 w-10 rounded-xl bg-stone-100 flex items-center justify-center flex-shrink-0">
                  <span className="h-3 w-3 rounded-full" style={{ background: meta.dot }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-semibold text-stone-900 text-sm">{account.name}</p>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${meta.color}`}>
                      {meta.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-stone-400">
                    {account.accountId && <span className="font-mono">{account.accountId}</span>}
                    <span>{account._count.costRecords.toLocaleString()} records</span>
                    {account.lastSyncAt && <span>Synced {format(new Date(account.lastSyncAt), 'MMM d, HH:mm')}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <StatusBadge status={account.status} />
                  <button
                    onClick={() => {
                      if (window.confirm(`Remove "${account.name}"? This cannot be undone.`)) {
                        deleteMutation.mutate(account.id);
                      }
                    }}
                    className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
