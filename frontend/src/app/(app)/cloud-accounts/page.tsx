'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { format } from 'date-fns';
import { Plus, Cloud, CheckCircle, XCircle, Clock, Trash2 } from 'lucide-react';
import { TableSkeleton } from '@/components/ui/Skeleton';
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

interface AccountsResponse {
  data: CloudAccount[];
}

const providerColors: Record<string, string> = {
  AWS: 'bg-orange-100 text-orange-700',
  GCP: 'bg-blue-100 text-blue-700',
  AZURE: 'bg-sky-100 text-sky-700',
  DIGITALOCEAN: 'bg-indigo-100 text-indigo-700',
};

const statusIcon: Record<string, React.ReactNode> = {
  ACTIVE: <CheckCircle className="h-4 w-4 text-green-500" />,
  ERROR: <XCircle className="h-4 w-4 text-red-500" />,
  PENDING_VERIFICATION: <Clock className="h-4 w-4 text-yellow-500" />,
  INACTIVE: <XCircle className="h-4 w-4 text-gray-400" />,
};

export default function CloudAccountsPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={4} />}>
      <CloudAccountsContent />
    </Suspense>
  );
}

function CloudAccountsContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (searchParams.get('connected') === 'true') {
      setBanner({ type: 'success', message: 'Cloud account connected successfully!' });
      void queryClient.invalidateQueries({ queryKey: ['cloud-accounts'] });
      // Clean URL
      window.history.replaceState({}, '', '/cloud-accounts');
    } else if (searchParams.get('error')) {
      const msg = decodeURIComponent(searchParams.get('error') ?? 'Connection failed.');
      setBanner({ type: 'error', message: msg });
      window.history.replaceState({}, '', '/cloud-accounts');
    }
  }, [searchParams, queryClient]);

  const { data, isLoading } = useQuery({
    queryKey: ['cloud-accounts'],
    queryFn: async () => {
      const res = await api.get<AccountsResponse>('/cloud-accounts');
      return res.data.data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/cloud-accounts/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['cloud-accounts'] });
      setBanner({ type: 'success', message: 'Cloud account removed.' });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to remove account.';
      setBanner({ type: 'error', message: msg });
    },
  });

  if (isLoading) return <TableSkeleton rows={4} />;

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium ${
            banner.type === 'success'
              ? 'bg-green-50 border border-green-200 text-green-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          <span>{banner.message}</span>
          <button onClick={() => setBanner(null)} className="ml-4 text-current opacity-60 hover:opacity-100">✕</button>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Cloud Accounts</h1>
          <p className="text-gray-500 mt-1">Connect and manage your cloud provider accounts</p>
        </div>
        <Link
          href="/cloud-accounts/new"
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
        >
          <Plus className="h-4 w-4" />
          Add Account
        </Link>
      </div>

      {!data || data.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-lg p-12 text-center">
          <Cloud className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No cloud accounts connected</h3>
          <p className="text-gray-500 text-sm mb-6">Connect your first cloud account to start tracking costs.</p>
          <Link href="/cloud-accounts/new" className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700">
            Connect Account
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.map((account) => (
            <div key={account.id} className="bg-white border border-gray-200 rounded-lg p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <span className={`text-xs font-medium px-2 py-1 rounded-full ${providerColors[account.provider] ?? 'bg-gray-100 text-gray-700'}`}>
                    {account.provider}
                  </span>
                </div>
                <button
                  onClick={() => {
                    if (window.confirm(`Remove "${account.name}"?`)) {
                      deleteMutation.mutate(account.id);
                    }
                  }}
                  className="text-gray-400 hover:text-red-500 p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <h3 className="font-semibold text-gray-900 mt-2">{account.name}</h3>
              {account.accountId && (
                <p className="text-xs text-gray-500 mt-0.5 font-mono">{account.accountId}</p>
              )}

              <div className="flex items-center gap-1.5 mt-3">
                {statusIcon[account.status]}
                <span className="text-sm text-gray-600 capitalize">{account.status.replace(/_/g, ' ').toLowerCase()}</span>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100 flex justify-between text-xs text-gray-500">
                <span>{account._count.costRecords.toLocaleString()} records</span>
                {account.lastSyncAt && (
                  <span>Synced {format(new Date(account.lastSyncAt), 'MMM d, HH:mm')}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
