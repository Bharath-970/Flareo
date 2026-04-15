'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { format } from 'date-fns';
import { Plus, CheckCircle, XCircle, Clock, Trash2, Cloud, AlertCircle, RefreshCw, X, Loader2, Copy } from 'lucide-react';
import Link from 'next/link';

interface CloudAccount {
  id: string;
  name: string;
  provider: string;
  accountId: string | null;
  connectionType: 'keys' | 'role' | 'oauth';
  permissionLevel: 'READ_ONLY' | 'READ_WRITE';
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

const PROVIDER_FIELDS: Record<string, { label: string; key: string; type?: string }[]> = {
  AWS: [
    { label: 'Access Key ID', key: 'accessKeyId' },
    { label: 'Secret Access Key', key: 'secretAccessKey', type: 'password' },
    { label: 'Region', key: 'region' },
  ],
  GCP: [
    { label: 'Project ID', key: 'projectId' },
    { label: 'Service Account JSON', key: 'serviceAccountJson', type: 'password' },
  ],
  AZURE: [
    { label: 'Tenant ID', key: 'tenantId' },
    { label: 'Client ID', key: 'clientId' },
    { label: 'Client Secret', key: 'clientSecret', type: 'password' },
    { label: 'Subscription ID', key: 'subscriptionId' },
  ],
  DIGITALOCEAN: [
    { label: 'API Token', key: 'apiToken', type: 'password' },
  ],
};

const IAM_POLICY_JSON = `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ec2:StopInstances",
        "ec2:StartInstances",
        "ec2:TerminateInstances",
        "ec2:DeleteVolume",
        "ec2:ReleaseAddress",
        "ec2:ModifyInstanceAttribute",
        "s3:DeleteObject",
        "s3:DeleteBucket",
        "s3:ListBucket",
        "s3:GetBucketVersioning",
        "s3:PutBucketVersioning",
        "rds:StopDBInstance",
        "rds:StartDBInstance",
        "rds:ModifyDBInstance"
      ],
      "Resource": "*"
    }
  ]
}`;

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

function PermissionLevelBadge({ level }: { level: CloudAccount['permissionLevel'] }) {
  if (level === 'READ_WRITE') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full text-emerald-700 bg-emerald-50 border border-emerald-200">
        Read & write
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full text-amber-700 bg-amber-50 border border-amber-200">
      Read-only
    </span>
  );
}

function UpgradePermissionsModal({ account, onClose }: { account: CloudAccount; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);

  const upgradeMutation = useMutation({
    mutationFn: () => api.post(`/cloud-accounts/${account.id}/upgrade-permissions`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['cloud-accounts'] });
      onClose();
    },
  });

  const copyPolicy = async () => {
    await navigator.clipboard.writeText(IAM_POLICY_JSON);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm" />
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold text-stone-900">Enable write permissions</h3>
            <p className="text-xs text-stone-500 mt-0.5">{account.name} · Amazon AWS IAM Role</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 hover:bg-stone-100 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-sm font-medium text-amber-800">Your account is currently read-only.</p>
            <p className="text-xs text-amber-700 mt-1">
              To let Flareo execute actions, attach this inline policy to the IAM role you connected.
            </p>
          </div>

          <ol className="space-y-2 text-sm text-stone-700 list-decimal pl-5">
            <li>Open AWS Console and go to IAM.</li>
            <li>Open Roles and select the role used for this cloud account.</li>
            <li>Go to Add permissions → Create inline policy.</li>
            <li>Paste the JSON below and save the policy.</li>
            <li>Return here and click Verify & enable.</li>
          </ol>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">IAM Policy JSON</p>
              <button
                onClick={copyPolicy}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="bg-stone-900 text-green-400 text-xs rounded-xl p-4 overflow-x-auto whitespace-pre-wrap break-all">
              {IAM_POLICY_JSON}
            </pre>
          </div>

          {upgradeMutation.isError && (
            <p className="text-xs text-red-600">
              Verification failed. Confirm the inline policy is attached, then retry.
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => upgradeMutation.mutate()}
              disabled={upgradeMutation.isPending}
              className="px-4 py-2.5 text-sm font-semibold bg-stone-900 text-white rounded-xl hover:bg-stone-700 transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              {upgradeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify & enable
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RotateModal({ account, onClose }: { account: CloudAccount; onClose: () => void }) {
  const queryClient = useQueryClient();
  const fields = PROVIDER_FIELDS[account.provider] ?? [];
  const [creds, setCreds] = useState<Record<string, string>>(
    Object.fromEntries(fields.map(f => [f.key, '']))
  );

  const rotateMutation = useMutation({
    mutationFn: () => api.patch(`/cloud-accounts/${account.id}/credentials`, { credentials: creds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cloud-accounts'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm" />
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-semibold text-stone-900">Rotate credentials</h3>
            <p className="text-xs text-stone-500 mt-0.5">{account.name} · {PROVIDER_META[account.provider]?.label}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 hover:bg-stone-100 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 mb-5">
          {fields.map(f => (
            <div key={f.key}>
              <label className="block text-xs font-medium text-stone-700 mb-1">{f.label}</label>
              <input
                type={f.type ?? 'text'}
                value={creds[f.key]}
                onChange={e => setCreds({ ...creds, [f.key]: e.target.value })}
                placeholder={`Enter new ${f.label.toLowerCase()}`}
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          ))}
        </div>

        {rotateMutation.isError && (
          <p className="text-xs text-red-600 mb-3">Failed to verify credentials. Please check and try again.</p>
        )}

        <div className="flex gap-2">
          <button
            onClick={() => rotateMutation.mutate()}
            disabled={rotateMutation.isPending || fields.some(f => !creds[f.key])}
            className="flex-1 flex items-center justify-center gap-2 bg-stone-900 text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-stone-700 transition-colors disabled:opacity-50"
          >
            {rotateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Verify & rotate
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SettingsCloudAccountsPage() {
  const queryClient = useQueryClient();
  const [rotatingAccount, setRotatingAccount] = useState<CloudAccount | null>(null);
  const [upgradingAccount, setUpgradingAccount] = useState<CloudAccount | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['cloud-accounts'],
    queryFn: async () => {
      const res = await api.get<{ data: CloudAccount[] }>('/cloud-accounts');
      return res.data.data;
    },
    staleTime: 0,
    refetchOnMount: 'always',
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
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center">
          <h3 className="font-semibold text-red-800 mb-1">Couldn&apos;t load cloud accounts</h3>
          <p className="text-red-700 text-sm mb-4">Please refresh this section to sync latest account data.</p>
          <button
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-xl text-sm font-semibold hover:bg-red-700 transition-all"
          >
            <RefreshCw className="h-4 w-4" /> Retry
          </button>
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
            const isAwsRole = account.provider === 'AWS' && account.connectionType === 'role';
            const needsUpgrade = isAwsRole && account.permissionLevel === 'READ_ONLY';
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
                    {isAwsRole && <PermissionLevelBadge level={account.permissionLevel} />}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-stone-400">
                    {account.accountId && <span className="font-mono">{account.accountId}</span>}
                    <span>{account._count.costRecords.toLocaleString()} records</span>
                    {account.lastSyncAt && <span>Synced {format(new Date(account.lastSyncAt), 'MMM d, HH:mm')}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {needsUpgrade && (
                    <button
                      onClick={() => setUpgradingAccount(account)}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors"
                    >
                      Enable actions
                    </button>
                  )}
                  <StatusBadge status={account.status} />
                  <button
                    onClick={() => setRotatingAccount(account)}
                    title="Rotate credentials"
                    className="p-1.5 text-stone-300 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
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

      {rotatingAccount && (
        <RotateModal account={rotatingAccount} onClose={() => setRotatingAccount(null)} />
      )}
      {upgradingAccount && (
        <UpgradePermissionsModal account={upgradingAccount} onClose={() => setUpgradingAccount(null)} />
      )}
    </div>
  );
}
