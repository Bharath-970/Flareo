'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Zap, CheckCircle, XCircle, Clock, AlertTriangle, Play, ChevronDown } from 'lucide-react';

interface CloudAction {
  id: string;
  type: string;
  status: string;
  resourceId: string;
  resourceType: string;
  region: string | null;
  isIrreversible: boolean;
  estimatedSavings: number;
  errorMessage: string | null;
  createdAt: string;
  executedAt: string | null;
  cloudAccount: { name: string; provider: string };
  recommendation: { title: string; description: string } | null;
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  PENDING:   { label: 'Pending',   color: 'bg-yellow-100 text-yellow-700',  icon: Clock },
  APPROVED:  { label: 'Approved',  color: 'bg-blue-100 text-blue-700',      icon: Play },
  EXECUTING: { label: 'Running',   color: 'bg-blue-100 text-blue-700',      icon: Play },
  SNOOZED:   { label: 'Snoozed',   color: 'bg-stone-100 text-stone-500',    icon: Clock },
  EXECUTED:  { label: 'Done',      color: 'bg-green-100 text-green-700',    icon: CheckCircle },
  FAILED:    { label: 'Failed',    color: 'bg-red-100 text-red-700',        icon: XCircle },
  IGNORED:   { label: 'Ignored',   color: 'bg-stone-100 text-stone-400',    icon: XCircle },
};

const actionLabel: Record<string, string> = {
  STOP_EC2_INSTANCE:  'Stop EC2 Instance',
  RELEASE_ELASTIC_IP: 'Release Elastic IP',
  STOP_GCP_COMPUTE:   'Stop GCP Compute',
  DELETE_EBS_VOLUME:  'Delete EBS Volume',
  DELETE_GCS_DISK:    'Delete GCS Disk',
};

function ConfirmModal({
  action,
  onConfirm,
  onClose,
}: {
  action: CloudAction;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState('');
  const canConfirm = !action.isIrreversible || typed === action.resourceId;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <h2 className="text-base font-bold text-stone-900 mb-1">Confirm Action</h2>
        <p className="text-sm text-stone-500 mb-4">{actionLabel[action.type] ?? action.type} — {action.resourceId}</p>

        {action.isIrreversible && (
          <div className="flex gap-2 p-3 rounded-xl bg-red-50 border border-red-100 mb-4">
            <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-red-700 mb-1">This action is irreversible</p>
              <p className="text-xs text-red-600">Type the resource ID to confirm:</p>
              <p className="text-xs font-mono text-red-700 mt-1">{action.resourceId}</p>
              <input
                className="mt-2 w-full border border-red-200 rounded-lg px-3 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-red-300"
                placeholder="Paste resource ID here"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            </div>
          </div>
        )}

        <p className="text-sm text-stone-600 mb-5">
          Estimated savings: <span className="font-bold text-green-600">${Number(action.estimatedSavings).toFixed(2)}/month</span>
        </p>

        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-stone-600 hover:bg-stone-50 border border-stone-200">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={!canConfirm}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Approve & Execute
          </button>
        </div>
      </div>
    </div>
  );
}

function SnoozeMenu({ onSnooze }: { onSnooze: (days: number) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-stone-600 hover:bg-stone-100 border border-stone-200"
      >
        Snooze <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <div className="absolute right-0 top-8 bg-white border border-stone-100 rounded-xl shadow-lg z-10 overflow-hidden">
          {[1, 3, 7].map((d) => (
            <button
              key={d}
              onClick={() => { onSnooze(d); setOpen(false); }}
              className="block w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-stone-50"
            >
              {d} day{d > 1 ? 's' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ActionsPage() {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<CloudAction | null>(null);

  const { data: actions = [], isLoading } = useQuery<CloudAction[]>({
    queryKey: ['cloud-actions'],
    queryFn: () => api.get('/cloud-actions').then((r) => r.data.data),
    staleTime: 30_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['cloud-actions-stats'],
    queryFn: () => api.get('/cloud-actions/stats').then((r) => r.data.data),
    staleTime: 60_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['cloud-actions'] });
    queryClient.invalidateQueries({ queryKey: ['cloud-actions-stats'] });
    queryClient.invalidateQueries({ queryKey: ['notification-unread-count'] });
  };

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/cloud-actions/${id}/approve`),
    onSuccess: invalidate,
  });

  const ignoreMutation = useMutation({
    mutationFn: (id: string) => api.post(`/cloud-actions/${id}/ignore`),
    onSuccess: invalidate,
  });

  const snoozeMutation = useMutation({
    mutationFn: ({ id, days }: { id: string; days: number }) =>
      api.post(`/cloud-actions/${id}/snooze`, { days }),
    onSuccess: invalidate,
  });

  const pending = actions.filter((a) => a.status === 'PENDING' || a.status === 'SNOOZED');
  const history = actions.filter((a) => !['PENDING', 'SNOOZED', 'IGNORED'].includes(a.status));

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            <Zap className="h-5 w-5 text-blue-600" /> Autonomous Actions
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">Approve suggested cost-saving actions or let them execute automatically.</p>
        </div>
        {stats && (
          <div className="flex gap-4 text-right">
            <div>
              <p className="text-xs text-stone-400">Pending</p>
              <p className="text-lg font-bold text-stone-900">{stats.pending}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400">Executed</p>
              <p className="text-lg font-bold text-green-600">{stats.executed}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400">Savings Realized</p>
              <p className="text-lg font-bold text-green-600">${Number(stats.totalSavingsRealized).toFixed(0)}/mo</p>
            </div>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 bg-stone-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* Pending actions */}
          {pending.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-3">Awaiting Approval</h2>
              <div className="space-y-3">
                {pending.map((action) => {
                  const status = statusConfig[action.status] ?? statusConfig['PENDING'];
                  const StatusIcon = status.icon;
                  return (
                    <div key={action.id} className="bg-white border border-stone-100 rounded-2xl p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${status.color}`}>
                              <StatusIcon className="h-3 w-3" />
                              {status.label}
                            </span>
                            <span className="text-xs text-stone-400">{action.cloudAccount.provider} · {action.cloudAccount.name}</span>
                            {action.isIrreversible && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-600">
                                <AlertTriangle className="h-3 w-3" /> Irreversible
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-stone-900">{actionLabel[action.type] ?? action.type}</p>
                          <p className="text-xs text-stone-500 font-mono">{action.resourceId}{action.region ? ` · ${action.region}` : ''}</p>
                          {action.recommendation && (
                            <p className="text-xs text-stone-400 mt-1">{action.recommendation.description}</p>
                          )}
                        </div>
                        <div className="flex-shrink-0 text-right">
                          <p className="text-sm font-bold text-green-600">${Number(action.estimatedSavings).toFixed(2)}<span className="text-xs font-normal text-stone-400">/mo</span></p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-stone-50">
                        <button
                          onClick={() => setConfirmAction(action)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => ignoreMutation.mutate(action.id)}
                          className="px-3 py-1.5 rounded-lg text-xs text-stone-600 hover:bg-stone-100 border border-stone-200"
                        >
                          Ignore
                        </button>
                        <SnoozeMenu onSnooze={(days) => snoozeMutation.mutate({ id: action.id, days })} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* History */}
          {history.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-3">History</h2>
              <div className="space-y-2">
                {history.map((action) => {
                  const status = statusConfig[action.status] ?? statusConfig['PENDING'];
                  const StatusIcon = status.icon;
                  return (
                    <div key={action.id} className="flex items-center justify-between bg-white border border-stone-100 rounded-xl px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${status.color}`}>
                          <StatusIcon className="h-3 w-3" />
                          {status.label}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-stone-800">{actionLabel[action.type] ?? action.type}</p>
                          <p className="text-xs text-stone-400 font-mono">{action.resourceId}</p>
                          {action.errorMessage && <p className="text-xs text-red-500 mt-0.5">{action.errorMessage}</p>}
                        </div>
                      </div>
                      <p className="text-xs text-stone-400">{new Date(action.createdAt).toLocaleDateString()}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {actions.length === 0 && (
            <div className="text-center py-16 text-stone-400">
              <Zap className="h-10 w-10 mx-auto mb-3 text-stone-200" />
              <p className="text-sm font-medium">No actions yet</p>
              <p className="text-xs mt-1">Actions will appear here when idle resources are detected during cost sync.</p>
            </div>
          )}
        </>
      )}

      {confirmAction && (
        <ConfirmModal
          action={confirmAction}
          onConfirm={() => {
            approveMutation.mutate(confirmAction.id);
            setConfirmAction(null);
          }}
          onClose={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}
