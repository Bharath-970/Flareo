'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import Link from 'next/link';
import {
  Zap, CheckCircle, XCircle, Clock, AlertTriangle, Play, ChevronDown,
  ChevronRight, RotateCcw, Shield, Flame,
} from 'lucide-react';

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
  // Trust Layer
  verdict: 'SAFE' | 'REVIEW' | 'INVESTIGATE' | 'UNKNOWN' | null;
  severity: 'CRITICAL' | 'HIGH' | 'LOW';
  reason: string | null;
  evidence: {
    idleDays?: number;
    avgCpuPercent?: number;
    lastActivityAt?: string;
    estimatedWasteMonthly?: number;
    dailyWasteRate?: number;
    hasTraffic?: boolean;
    recentDeployment?: boolean;
    resourceNameFlags?: string[];
  } | null;
  // Rollback
  rollbackAvailable: boolean;
  rollbackExpiresAt: string | null;
  rolledBackAt: string | null;
  cloudAccount: {
    name: string;
    provider: string;
    permissionLevel: 'READ_ONLY' | 'READ_WRITE';
  };
  recommendation: { title: string; description: string } | null;
}

const SEVERITY_CONFIG = {
  CRITICAL: { label: 'Active leak', emoji: '🔥', bg: 'bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900/40', badge: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
  HIGH:     { label: 'Slow leak',   emoji: '⚠️', bg: 'bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/40', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  LOW:      { label: 'Low impact',  emoji: '💤', bg: 'bg-white border-stone-100 dark:bg-gray-900 dark:border-gray-700', badge: 'bg-stone-100 text-stone-500 dark:bg-gray-800 dark:text-gray-400' },
};

const VERDICT_CONFIG = {
  SAFE:        { icon: '🟢', label: 'Safe to stop',          color: 'text-green-700 dark:text-green-400' },
  REVIEW:      { icon: '🟡', label: 'Review first',          color: 'text-amber-700 dark:text-amber-400' },
  INVESTIGATE: { icon: '🔴', label: 'Needs investigation',   color: 'text-red-700 dark:text-red-400' },
  UNKNOWN:     { icon: '⚪', label: 'Unknown criticality',   color: 'text-stone-500 dark:text-gray-400' },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  PENDING:   { label: 'Pending',   color: 'bg-yellow-100 text-yellow-700',  icon: Clock },
  APPROVED:  { label: 'Approved',  color: 'bg-blue-100 text-blue-700',      icon: Play },
  EXECUTING: { label: 'Running',   color: 'bg-blue-100 text-blue-700',      icon: Play },
  SNOOZED:   { label: 'Snoozed',   color: 'bg-stone-100 text-stone-500',    icon: Clock },
  EXECUTED:  { label: 'Done',      color: 'bg-green-100 text-green-700',    icon: CheckCircle },
  FAILED:    { label: 'Failed',    color: 'bg-red-100 text-red-700',        icon: XCircle },
  IGNORED:   { label: 'Ignored',   color: 'bg-stone-100 text-stone-400',    icon: XCircle },
};

const ACTION_LABEL: Record<string, string> = {
  STOP_EC2_INSTANCE:     'Stop EC2 Instance',
  RELEASE_ELASTIC_IP:    'Release Elastic IP',
  STOP_GCP_COMPUTE:      'Stop GCP Compute Instance',
  DELETE_EBS_VOLUME:     'Delete EBS Volume',
  DELETE_GCS_DISK:       'Delete GCS Persistent Disk',
  STOP_AZURE_VM:         'Stop Azure Virtual Machine',
  STOP_DO_DROPLET:       'Power Off DigitalOcean Droplet',
  RELEASE_GCP_STATIC_IP: 'Release GCP Static IP',
  DELETE_GCP_SNAPSHOT:   'Delete GCP Snapshot',
  DELETE_AZURE_DISK:     'Delete Azure Managed Disk',
  RESIZE_AZURE_VM:       'Resize Azure Virtual Machine',
  DELETE_DO_VOLUME:      'Delete DigitalOcean Volume',
  RESIZE_DO_DROPLET:     'Resize DigitalOcean Droplet',
  DELETE_S3_BUCKET:      'Delete S3 Bucket',
  DOWNSIZE_RDS_INSTANCE: 'Downsize RDS Instance',
};

function sortBySeverity(actions: CloudAction[]) {
  const order = { CRITICAL: 0, HIGH: 1, LOW: 2 };
  return [...actions].sort((a, b) => (order[a.severity] ?? 2) - (order[b.severity] ?? 2));
}

function EvidencePanel({ action }: { action: CloudAction }) {
  const e = action.evidence;
  if (!e) return null;
  const bullets: string[] = [];
  if (e.idleDays !== undefined)       bullets.push(`Last activity: ${e.idleDays} days ago`);
  if (e.avgCpuPercent !== undefined)  bullets.push(`Average CPU: ${e.avgCpuPercent.toFixed(1)}% over 30 days`);
  if (e.hasTraffic === false)         bullets.push('No load balancer traffic detected');
  if (!action.isIrreversible)         bullets.push('Reversible — can be restarted in ~30 seconds');
  if (action.isIrreversible)          bullets.push('⚠️ Irreversible — cannot be undone');
  if (e.recentDeployment)             bullets.push('⚠️ Deployment detected recently — verify this is not production');
  if (e.resourceNameFlags?.length)    bullets.push(`⚠️ Name suggests criticality (${e.resourceNameFlags.join(', ')}) — verify before acting`);
  if (bullets.length === 0) return null;
  return (
    <ul className="mt-2 space-y-0.5">
      {bullets.map((b, i) => (
        <li key={i} className="text-xs text-stone-500 dark:text-gray-400 flex items-start gap-1.5">
          <span className="mt-0.5 text-stone-300 dark:text-gray-600">·</span>{b}
        </li>
      ))}
    </ul>
  );
}

function ConfirmModal({ action, onConfirm, onClose, currency }: {
  action: CloudAction; onConfirm: () => void; onClose: () => void; currency: string;
}) {
  const [typed, setTyped] = useState('');
  const [showEvidence, setShowEvidence] = useState(false);
  const canConfirm = !action.isIrreversible || typed === action.resourceId;
  const verdict = action.verdict ? VERDICT_CONFIG[action.verdict] : null;
  const daily = action.evidence?.dailyWasteRate ?? (Number(action.estimatedSavings) / 30);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md p-6">
        <h2 className="text-base font-bold text-stone-900 dark:text-gray-100 mb-1">Confirm Action</h2>
        <p className="text-sm text-stone-500 dark:text-gray-400 mb-3">
          {ACTION_LABEL[action.type] ?? action.type} — <span className="font-mono">{action.resourceId}</span>
        </p>

        {/* Verdict */}
        {verdict && (
          <div className="flex items-center gap-2 mb-3 p-2.5 rounded-xl bg-stone-50 dark:bg-gray-800">
            <span className="text-base">{verdict.icon}</span>
            <div>
              <p className={`text-xs font-semibold ${verdict.color}`}>{verdict.label}</p>
              {action.reason && <p className="text-xs text-stone-500 dark:text-gray-400 mt-0.5">{action.reason}</p>}
            </div>
          </div>
        )}

        {/* Evidence toggle */}
        <button
          onClick={() => setShowEvidence((v) => !v)}
          className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 mb-3 hover:underline"
        >
          {showEvidence ? 'Hide' : 'See why →'}
          <ChevronRight className={`h-3 w-3 transition-transform ${showEvidence ? 'rotate-90' : ''}`} />
        </button>
        {showEvidence && <EvidencePanel action={action} />}

        {action.isIrreversible && (
          <div className="flex gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/50 mb-4">
            <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-red-700 dark:text-red-400 mb-1">Irreversible action</p>
              <p className="text-xs text-red-600 dark:text-red-400">Type the resource ID to confirm:</p>
              <p className="text-xs font-mono text-red-700 dark:text-red-400 mt-1">{action.resourceId}</p>
              <input
                className="mt-2 w-full border border-red-200 dark:border-red-800 rounded-lg px-3 py-1.5 text-xs font-mono bg-white dark:bg-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-red-300"
                placeholder="Paste resource ID here"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            </div>
          </div>
        )}

        <p className="text-sm text-stone-600 dark:text-gray-300 mb-5">
          Save <span className="font-bold text-green-600">₹{daily.toFixed(0)}/day</span>
          {' '}({formatCurrency(Number(action.estimatedSavings), currency)}/month)
          {!action.isIrreversible && <span className="text-xs text-stone-400 dark:text-gray-500"> · Undo available for 24h</span>}
        </p>

        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-stone-600 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-800 border border-stone-200 dark:border-gray-700">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={!canConfirm}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Fix it → Save ₹{daily.toFixed(0)}/day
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
        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-stone-600 dark:text-gray-400 hover:bg-stone-100 dark:hover:bg-gray-800 border border-stone-200 dark:border-gray-700"
      >
        Snooze <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <div className="absolute right-0 top-8 bg-white dark:bg-gray-900 border border-stone-100 dark:border-gray-700 rounded-xl shadow-lg z-10 overflow-hidden">
          {[1, 3, 7].map((d) => (
            <button
              key={d}
              onClick={() => { onSnooze(d); setOpen(false); }}
              className="block w-full text-left px-4 py-2 text-xs text-stone-700 dark:text-gray-300 hover:bg-stone-50 dark:hover:bg-gray-800"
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
  const { organization } = useAuthStore();
  const currency = organization?.currency ?? 'INR';
  const [confirmAction, setConfirmAction] = useState<CloudAction | null>(null);
  const [expandedEvidence, setExpandedEvidence] = useState<Set<string>>(new Set());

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
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const approveMutation  = useMutation({ mutationFn: (id: string) => api.post(`/cloud-actions/${id}/approve`), onSuccess: invalidate });
  const ignoreMutation   = useMutation({ mutationFn: (id: string) => api.post(`/cloud-actions/${id}/ignore`), onSuccess: invalidate });
  const snoozeMutation   = useMutation({ mutationFn: ({ id, days }: { id: string; days: number }) => api.post(`/cloud-actions/${id}/snooze`, { days }), onSuccess: invalidate });
  const rollbackMutation = useMutation({ mutationFn: (id: string) => api.post(`/cloud-actions/${id}/rollback`), onSuccess: invalidate });

  const toggleEvidence = (id: string) =>
    setExpandedEvidence((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const pending = sortBySeverity(actions.filter((a) => a.status === 'PENDING' || a.status === 'SNOOZED'));
  const history = actions.filter((a) => !['PENDING', 'SNOOZED', 'IGNORED'].includes(a.status));
  const executedCount = actions.filter((a) => a.status === 'EXECUTED').length;
  const totalSavings = actions.filter((a) => a.status === 'EXECUTED').reduce((s, a) => s + Number(a.estimatedSavings), 0);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-stone-900 dark:text-gray-100 flex items-center gap-2">
          <Zap className="h-5 w-5 text-blue-600" /> Actions
        </h1>
        <p className="text-sm text-stone-500 dark:text-gray-400 mt-0.5">We automatically stop cloud waste. Review and fix in one click.</p>
      </div>

      {/* Stats bar */}
      {stats && (
        <div className="flex gap-3 mb-6 flex-wrap">
          {stats.criticalCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/40">
              <Flame className="h-4 w-4 text-red-500" />
              <div>
                <p className="text-xs text-red-600 dark:text-red-400 font-semibold">
                  {stats.criticalCount} active leak{stats.criticalCount > 1 ? 's' : ''} · ₹{stats.criticalDailyWaste}/day
                </p>
              </div>
            </div>
          )}
          <div className="flex gap-4 px-3 py-2 rounded-xl bg-stone-50 dark:bg-gray-800 border border-stone-100 dark:border-gray-700">
            <div>
              <p className="text-xs text-stone-400 dark:text-gray-500">Pending</p>
              <p className="text-sm font-bold text-stone-900 dark:text-gray-100">{stats.pending}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400 dark:text-gray-500">Fixed</p>
              <p className="text-sm font-bold text-green-600">{stats.executed}</p>
            </div>
            <div>
              <p className="text-xs text-stone-400 dark:text-gray-500">Saved</p>
              <p className="text-sm font-bold text-green-600">{formatCurrency(stats.totalSavingsRealized, currency)}/mo</p>
            </div>
          </div>
        </div>
      )}

      {/* Autopilot upsell — shown after 3 executed actions */}
      {executedCount >= 3 && (
        <div className="mb-6 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 flex items-start gap-3">
          <Shield className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-blue-900 dark:text-blue-300">
              🛡️ {executedCount} safe actions. 0 mistakes.
            </p>
            <p className="text-xs text-blue-700 dark:text-blue-400 mt-0.5">
              You&apos;ve manually saved {formatCurrency(totalSavings, currency)}. Want Flareo to handle this automatically?
            </p>
          </div>
          <a href="/settings/billing" className="flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap">
            Enable Autopilot
          </a>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-28 bg-stone-100 dark:bg-gray-800 rounded-2xl animate-pulse" />)}
        </div>
      ) : (
        <>
          {/* Pending actions */}
          {pending.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xs font-semibold text-stone-400 dark:text-gray-500 uppercase tracking-wide mb-3">Awaiting your fix</h2>
              <div className="space-y-3">
                {pending.map((action) => {
                  const sev = SEVERITY_CONFIG[action.severity] ?? SEVERITY_CONFIG.LOW;
                  const verdict = action.verdict ? VERDICT_CONFIG[action.verdict] : null;
                  const status = STATUS_CONFIG[action.status] ?? STATUS_CONFIG['PENDING'];
                  const StatusIcon = status.icon;
                  const daily = action.evidence?.dailyWasteRate ?? (Number(action.estimatedSavings) / 30);
                  const evidenceOpen = expandedEvidence.has(action.id);
                  const isReadOnly = action.cloudAccount.permissionLevel === 'READ_ONLY';

                  return (
                    <div key={action.id} className={`rounded-2xl border p-4 shadow-sm ${sev.bg}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          {/* Severity badge — primary visual */}
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${sev.badge}`}>
                              {sev.emoji} {sev.label}
                            </span>
                            {verdict && (
                              <span className={`text-xs font-semibold ${verdict.color}`}>
                                {verdict.icon} {verdict.label}
                              </span>
                            )}
                            {action.status === 'SNOOZED' && (
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${status.color}`}>
                                <StatusIcon className="h-3 w-3" /> {status.label}
                              </span>
                            )}
                            <span className="text-xs text-stone-400 dark:text-gray-500">{action.cloudAccount.provider} · {action.cloudAccount.name}</span>
                          </div>

                          {/* Action label */}
                          <p className="text-sm font-semibold text-stone-900 dark:text-gray-100">{ACTION_LABEL[action.type] ?? action.type}</p>
                          <p className="text-xs text-stone-500 dark:text-gray-400 font-mono">{action.resourceId}{action.region ? ` · ${action.region}` : ''}</p>

                          {/* Evidence toggle */}
                          {action.evidence && (
                            <button
                              onClick={() => toggleEvidence(action.id)}
                              className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 mt-1.5 hover:underline"
                            >
                              {evidenceOpen ? 'Hide details' : 'See why →'}
                              <ChevronRight className={`h-3 w-3 transition-transform ${evidenceOpen ? 'rotate-90' : ''}`} />
                            </button>
                          )}
                          {evidenceOpen && <EvidencePanel action={action} />}
                        </div>

                        {/* Day-rate — primary number */}
                        <div className="flex-shrink-0 text-right">
                          <p className="text-base font-bold text-red-600 dark:text-red-400">₹{daily.toFixed(0)}/day</p>
                          <p className="text-xs text-stone-400 dark:text-gray-500">{formatCurrency(Number(action.estimatedSavings), currency)}/mo</p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-stone-100 dark:border-gray-700/50 flex-wrap">
                        {isReadOnly ? (
                          <Link
                            href="/settings/cloud-accounts"
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                          >
                            ⚠️ Needs write permissions
                          </Link>
                        ) : (
                          <button
                            onClick={() => setConfirmAction(action)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
                          >
                            Fix ₹{daily.toFixed(0)}/day now
                          </button>
                        )}
                        <button
                          onClick={() => ignoreMutation.mutate(action.id)}
                          className="px-3 py-1.5 rounded-lg text-xs text-stone-600 dark:text-gray-400 hover:bg-stone-100 dark:hover:bg-gray-800 border border-stone-200 dark:border-gray-700"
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
              <h2 className="text-xs font-semibold text-stone-400 dark:text-gray-500 uppercase tracking-wide mb-3">History</h2>
              <div className="space-y-2">
                {history.map((action) => {
                  const status = STATUS_CONFIG[action.status] ?? STATUS_CONFIG['PENDING'];
                  const StatusIcon = status.icon;
                  const canRollback = action.rollbackAvailable && !action.rolledBackAt;
                  const rollbackDeadline = action.rollbackExpiresAt ? new Date(action.rollbackExpiresAt) : null;
                  const hoursLeft = rollbackDeadline ? Math.max(0, Math.round((rollbackDeadline.getTime() - Date.now()) / 3600000)) : 0;

                  return (
                    <div key={action.id} className="flex items-center justify-between bg-white dark:bg-gray-900 border border-stone-100 dark:border-gray-700 rounded-xl px-4 py-3 gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold flex-shrink-0 ${status.color}`}>
                          <StatusIcon className="h-3 w-3" />
                          {status.label}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-stone-800 dark:text-gray-200 truncate">{ACTION_LABEL[action.type] ?? action.type}</p>
                          <p className="text-xs text-stone-400 dark:text-gray-500 font-mono truncate">{action.resourceId}</p>
                          {action.errorMessage && <p className="text-xs text-red-500 mt-0.5">{action.errorMessage}</p>}
                          {action.rolledBackAt && <p className="text-xs text-amber-600 mt-0.5">↩️ Rolled back</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {action.status === 'EXECUTED' && (
                          <p className="text-xs font-semibold text-green-600">
                            +{formatCurrency(Number(action.estimatedSavings), currency)}/mo
                          </p>
                        )}
                        {canRollback && (
                          <button
                            onClick={() => rollbackMutation.mutate(action.id)}
                            disabled={rollbackMutation.isPending}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/30"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Undo ({hoursLeft}h left)
                          </button>
                        )}
                        <p className="text-xs text-stone-400 dark:text-gray-500">{new Date(action.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {actions.length === 0 && (
            <div className="text-center py-16 text-stone-400 dark:text-gray-500">
              <Shield className="h-10 w-10 mx-auto mb-3 text-stone-200 dark:text-gray-700" />
              <p className="text-sm font-medium">No waste detected</p>
              <p className="text-xs mt-1">We&apos;re monitoring your resources. Actions appear here when idle waste is found.</p>
            </div>
          )}
        </>
      )}

      {confirmAction && (
        <ConfirmModal
          action={confirmAction}
          currency={currency}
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
