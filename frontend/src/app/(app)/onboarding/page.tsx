'use client';

import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { Shield, Flame, ArrowRight, CheckCircle } from 'lucide-react';

interface ActionItem {
  id: string;
  type: string;
  status: string;
  resourceId: string;
  resourceType: string;
  severity: 'CRITICAL' | 'HIGH' | 'LOW';
  estimatedSavings: number;
  evidence: { dailyWasteRate?: number; idleDays?: number } | null;
  cloudAccount: { name: string };
}

const ACTION_LABEL: Record<string, string> = {
  STOP_EC2_INSTANCE:  'Stop EC2 Instance',
  RELEASE_ELASTIC_IP: 'Release Elastic IP',
  STOP_GCP_COMPUTE:   'Stop GCP Compute',
  DELETE_EBS_VOLUME:  'Delete EBS Volume',
  DELETE_GCS_DISK:    'Delete GCS Disk',
};

const SEV_EMOJI = { CRITICAL: '🔥', HIGH: '⚠️', LOW: '💤' } as const;

export default function OnboardingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { organization } = useAuthStore();
  const currency = organization?.currency ?? 'INR';

  const { data: actions = [], isLoading } = useQuery<ActionItem[]>({
    queryKey: ['cloud-actions'],
    queryFn: () => api.get('/cloud-actions').then((r) => r.data.data),
    staleTime: 30_000,
  });

  const pendingActions = actions
    .filter((a) => a.status === 'PENDING')
    .sort((a, b) => {
      const order = { CRITICAL: 0, HIGH: 1, LOW: 2 };
      return (order[a.severity] ?? 2) - (order[b.severity] ?? 2);
    });

  const totalPotentialSavings = pendingActions.reduce((s, a) => s + Number(a.estimatedSavings), 0);
  const top3 = pendingActions.slice(0, 3);
  const biggestLeak = top3[0];
  const biggestDaily = biggestLeak?.evidence?.dailyWasteRate ?? (biggestLeak ? Number(biggestLeak.estimatedSavings) / 30 : 0);

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/cloud-actions/${id}/approve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cloud-actions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      router.push('/actions');
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFAF7] dark:bg-gray-950">
        <div className="text-center">
          <div className="h-10 w-10 rounded-full border-2 border-blue-500 border-t-transparent animate-spin mx-auto mb-4" />
          <p className="text-sm text-stone-500 dark:text-gray-400">Scanning your cloud for waste...</p>
          <p className="text-xs text-stone-400 dark:text-gray-500 mt-1">This takes about 30 seconds</p>
        </div>
      </div>
    );
  }

  if (pendingActions.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFAF7] dark:bg-gray-950 p-8">
        <div className="text-center max-w-sm">
          <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-stone-900 dark:text-gray-100 mb-2">Your cloud looks clean!</h1>
          <p className="text-sm text-stone-500 dark:text-gray-400 mb-6">
            No waste detected right now. We&apos;re monitoring your resources and will alert you the moment something changes.
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] dark:bg-gray-950 flex flex-col items-center justify-center p-6">
      {/* No nav, no distractions — one job: first fix */}
      <div className="w-full max-w-lg">

        {/* Wow moment headline */}
        <div className="text-center mb-8">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-3">We already found</p>
          <h1 className="text-4xl font-bold text-stone-900 dark:text-gray-100 mb-2">
            {formatCurrency(totalPotentialSavings, currency)}
            <span className="text-stone-400 dark:text-gray-500 text-2xl font-normal"> you can save</span>
          </h1>
          <p className="text-stone-500 dark:text-gray-400 text-sm">
            {pendingActions.length} issue{pendingActions.length > 1 ? 's' : ''} found across your cloud accounts
          </p>
        </div>

        {/* Top 3 leaks */}
        <div className="space-y-2 mb-6">
          {top3.map((action, i) => {
            const daily = action.evidence?.dailyWasteRate ?? (Number(action.estimatedSavings) / 30);
            const idleDays = action.evidence?.idleDays;
            return (
              <div
                key={action.id}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl bg-white dark:bg-gray-900 border ${
                  i === 0
                    ? 'border-red-200 dark:border-red-900/50'
                    : 'border-stone-100 dark:border-gray-800'
                }`}
              >
                <span className="text-lg flex-shrink-0">{SEV_EMOJI[action.severity]}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-gray-100 truncate">
                    {ACTION_LABEL[action.type] ?? action.type}
                  </p>
                  <p className="text-xs text-stone-400 dark:text-gray-500 font-mono truncate">
                    {action.resourceId}
                    {idleDays !== undefined && ` · Idle ${idleDays} days`}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-bold text-red-600 dark:text-red-400">₹{daily.toFixed(0)}/day</p>
                  <p className="text-xs text-stone-400 dark:text-gray-500">{formatCurrency(Number(action.estimatedSavings), currency)}/mo</p>
                </div>
              </div>
            );
          })}
          {pendingActions.length > 3 && (
            <p className="text-xs text-center text-stone-400 dark:text-gray-500 pt-1">
              +{pendingActions.length - 3} more issue{pendingActions.length - 3 > 1 ? 's' : ''}
            </p>
          )}
        </div>

        {/* Trust note */}
        <div className="flex items-center gap-2 mb-6 p-3 rounded-xl bg-stone-50 dark:bg-gray-800/50 border border-stone-100 dark:border-gray-800">
          <Shield className="h-4 w-4 text-stone-400 flex-shrink-0" />
          <p className="text-xs text-stone-500 dark:text-gray-400">
            <strong className="text-stone-700 dark:text-gray-300">Read-only scan.</strong>{' '}
            Nothing has been changed. You approve every action before it runs.
          </p>
        </div>

        {/* Primary CTA — biggest leak first, one click */}
        {biggestLeak && (
          <button
            onClick={() => approveMutation.mutate(biggestLeak.id)}
            disabled={approveMutation.isPending}
            className="w-full py-4 rounded-2xl text-base font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20 disabled:opacity-70 flex items-center justify-center gap-2"
          >
            {approveMutation.isPending ? (
              <span className="flex items-center gap-2">
                <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Fixing...
              </span>
            ) : (
              <>
                <Flame className="h-4 w-4" />
                Fix ₹{biggestDaily.toFixed(0)}/day leak now
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        )}

        {/* Secondary link */}
        <div className="text-center mt-4">
          <button
            onClick={() => router.push('/actions')}
            className="text-xs text-stone-400 dark:text-gray-500 hover:text-stone-600 dark:hover:text-gray-300"
          >
            or review all {pendingActions.length} issues →
          </button>
        </div>
      </div>
    </div>
  );
}
