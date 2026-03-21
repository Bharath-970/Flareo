'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import {
  Bot, Zap, Shield, AlertTriangle, ShieldOff, CheckCircle,
  Trash2, Lock,
} from 'lucide-react';

interface AutopilotSettings {
  autoApproveMode: string;
  autopilotDailyLimit: number;
  autopilotFirstActionConfirmed: boolean;
  executedActionsCount: number;
  autopilotPausedAt: string | null;
}

interface ProtectedResource {
  id: string;
  resourceId: string;
  cloudProvider: string;
  label: string | null;
  protectedAt: string;
}

const MODES = [
  {
    key: 'DISABLED',
    label: 'Disabled',
    desc: 'No automation. All actions require manual approval.',
    icon: ShieldOff,
    color: 'border-stone-200 dark:border-gray-700',
    activeColor: 'border-stone-400 bg-stone-50 dark:border-gray-500 dark:bg-gray-800',
    iconColor: 'text-stone-400',
  },
  {
    key: 'SAFE',
    label: 'Safe Mode',
    desc: 'Only idle 14+ days, CPU < 0.5%, zero traffic, reversible only. 48h delay before execution.',
    icon: Shield,
    color: 'border-stone-200 dark:border-gray-700',
    activeColor: 'border-blue-400 bg-blue-50 dark:border-blue-600 dark:bg-blue-950/30',
    iconColor: 'text-blue-500',
  },
  {
    key: 'CONSERVATIVE',
    label: 'Conservative',
    desc: 'Idle 7+ days, reversible only, confidence ≥ 80. Executes on approval.',
    icon: CheckCircle,
    color: 'border-stone-200 dark:border-gray-700',
    activeColor: 'border-green-400 bg-green-50 dark:border-green-600 dark:bg-green-950/30',
    iconColor: 'text-green-500',
  },
  {
    key: 'AGGRESSIVE',
    label: 'Aggressive',
    desc: 'Confidence ≥ 60, includes irreversible actions. Executes immediately.',
    icon: Zap,
    color: 'border-stone-200 dark:border-gray-700',
    activeColor: 'border-orange-400 bg-orange-50 dark:border-orange-600 dark:bg-orange-950/30',
    iconColor: 'text-orange-500',
  },
] as const;

export default function AutopilotSettingsPage() {
  const { organization } = useAuthStore();
  const orgId = organization?.id;
  const queryClient = useQueryClient();
  const [killConfirm, setKillConfirm] = useState(false);

  const { data: settings, isLoading } = useQuery<AutopilotSettings>({
    queryKey: ['autopilot-settings', orgId],
    queryFn: () => api.get(`/organizations/${orgId}/autopilot`).then((r) => r.data.data),
    enabled: !!orgId,
  });

  const { data: protectedResources = [] } = useQuery<ProtectedResource[]>({
    queryKey: ['protected-resources'],
    queryFn: () => api.get('/cloud-actions/protected-resources').then((r) => r.data.data),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Pick<AutopilotSettings, 'autoApproveMode' | 'autopilotDailyLimit'>>) =>
      api.patch(`/organizations/${orgId}/autopilot`, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['autopilot-settings'] });
    },
  });

  const killMutation = useMutation({
    mutationFn: () => api.post(`/organizations/${orgId}/autopilot/kill`),
    onSuccess: () => {
      setKillConfirm(false);
      void queryClient.invalidateQueries({ queryKey: ['autopilot-settings'] });
      void queryClient.invalidateQueries({ queryKey: ['cloud-actions'] });
    },
  });

  const removeProtectedMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/cloud-actions/protected-resources/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['protected-resources'] }),
  });

  if (isLoading || !settings) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="animate-spin h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  const currentMode = settings.autoApproveMode;
  const isPaused = !!settings.autopilotPausedAt;

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h2 className="text-xl font-bold text-stone-900 dark:text-gray-100 flex items-center gap-2">
          <Bot className="h-5 w-5 text-blue-500" />
          Autopilot
        </h2>
        <p className="text-sm text-stone-500 dark:text-gray-400 mt-1">
          Let Flareo automatically fix waste on your behalf — with full control.
        </p>
      </div>

      {/* Trust track record */}
      {settings.executedActionsCount > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/40">
          <Shield className="h-4 w-4 text-emerald-500 flex-shrink-0" />
          <p className="text-sm text-emerald-700 dark:text-emerald-400">
            <span className="font-bold">🛡️ {settings.executedActionsCount} safe action{settings.executedActionsCount > 1 ? 's' : ''}. 0 mistakes.</span>
            {' '}Flareo has a clean track record on your infrastructure.
          </p>
        </div>
      )}

      {/* Kill switch active notice */}
      {isPaused && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800">
          <AlertTriangle className="h-4 w-4 text-yellow-600 flex-shrink-0" />
          <p className="text-sm text-yellow-700 dark:text-yellow-400">
            <span className="font-bold">Autopilot was paused</span> — all pending automated actions were returned to manual review.
            Enable a mode below to resume.
          </p>
        </div>
      )}

      {/* Mode selector */}
      <div>
        <h3 className="text-sm font-semibold text-stone-700 dark:text-gray-300 mb-3">Automation Mode</h3>
        <div className="grid grid-cols-1 gap-2">
          {MODES.map(({ key, label, desc, icon: Icon, color, activeColor, iconColor }) => {
            const isActive = currentMode === key;
            return (
              <button
                key={key}
                onClick={() => updateMutation.mutate({ autoApproveMode: key })}
                disabled={updateMutation.isPending}
                className={`flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-all ${
                  isActive ? activeColor : `${color} hover:border-stone-300 dark:hover:border-gray-600`
                }`}
              >
                <div className={`mt-0.5 flex-shrink-0 ${iconColor}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-stone-900 dark:text-gray-100">{label}</p>
                    {isActive && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-stone-800 text-white dark:bg-gray-600">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-gray-400 mt-0.5">{desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily limit slider */}
      {currentMode !== 'DISABLED' && (
        <div>
          <h3 className="text-sm font-semibold text-stone-700 dark:text-gray-300 mb-1">
            Max automated actions per day
          </h3>
          <p className="text-xs text-stone-400 dark:text-gray-500 mb-3">
            Blast radius limiter — Flareo won&apos;t take more than this many automated actions in 24 hours.
          </p>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={settings.autopilotDailyLimit}
              onChange={(e) => updateMutation.mutate({ autopilotDailyLimit: parseInt(e.target.value) })}
              className="flex-1 accent-blue-600"
            />
            <span className="text-sm font-bold text-stone-900 dark:text-gray-100 w-20 text-right">
              {settings.autopilotDailyLimit} / day
            </span>
          </div>
          <p className="text-xs text-stone-400 dark:text-gray-500 mt-1">
            Recommended: 1–3 for Safe/Conservative, up to 10 for Aggressive.
          </p>
        </div>
      )}

      {/* First action gate status */}
      {currentMode !== 'DISABLED' && !settings.autopilotFirstActionConfirmed && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-800">
          <Lock className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-300">First action requires your approval</p>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">
              The first automated action will pause for your review — even in Conservative mode. After you confirm it, autopilot runs freely within your limits.
            </p>
          </div>
        </div>
      )}

      {/* Protected resources */}
      <div>
        <h3 className="text-sm font-semibold text-stone-700 dark:text-gray-300 mb-1">Protected Resources</h3>
        <p className="text-xs text-stone-400 dark:text-gray-500 mb-3">
          Flareo will never create actions against these resources. Use this for production fallbacks, DR instances, and critical batch jobs.
        </p>

        {/* Over-protection warning — shown at 3+ protected resources */}
        {protectedResources.length >= 3 && (
          <div className="flex items-start gap-2 px-3 py-2.5 mb-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                Protecting too many resources may reduce savings
              </p>
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                Flareo can only flag waste on resources it can see. Review your protected list to ensure critical-only resources are shielded.
              </p>
            </div>
          </div>
        )}

        {protectedResources.length === 0 ? (
          <div className="px-4 py-6 rounded-xl border-2 border-dashed border-stone-200 dark:border-gray-700 text-center">
            <Shield className="h-6 w-6 text-stone-300 dark:text-gray-600 mx-auto mb-2" />
            <p className="text-sm text-stone-400 dark:text-gray-500">No protected resources.</p>
            <p className="text-xs text-stone-300 dark:text-gray-600 mt-0.5">
              Shield resources from the Actions page to add them here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {protectedResources.map((r) => (
              <div
                key={r.id}
                className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white dark:bg-gray-900 border border-stone-100 dark:border-gray-800"
              >
                <Shield className="h-4 w-4 text-blue-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-mono text-stone-900 dark:text-gray-100 truncate">{r.resourceId}</p>
                  <p className="text-xs text-stone-400 dark:text-gray-500">
                    {r.cloudProvider}{r.label ? ` · ${r.label}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => removeProtectedMutation.mutate(r.id)}
                  disabled={removeProtectedMutation.isPending}
                  title="Remove protection (Admin only)"
                  className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-all"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Kill switch */}
      <div className="pt-4 border-t border-stone-100 dark:border-gray-800">
        <h3 className="text-sm font-semibold text-red-600 dark:text-red-400 mb-1">Emergency Stop</h3>
        <p className="text-xs text-stone-500 dark:text-gray-400 mb-3">
          Instantly pause all automation and return every approved/executing action to manual review. Use this if you suspect a bad recommendation batch.
        </p>

        {!killConfirm ? (
          <button
            onClick={() => setKillConfirm(true)}
            disabled={currentMode === 'DISABLED'}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <AlertTriangle className="h-4 w-4" />
            Emergency Stop — Pause All Automation
          </button>
        ) : (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border-2 border-red-200 dark:border-red-800">
            <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-700 dark:text-red-400 flex-1 font-medium">
              This will stop all automation immediately. Confirm?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => killMutation.mutate()}
                disabled={killMutation.isPending}
                className="px-3 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {killMutation.isPending ? 'Stopping...' : 'Yes, stop it'}
              </button>
              <button
                onClick={() => setKillConfirm(false)}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 dark:text-gray-400 bg-white dark:bg-gray-800 border border-stone-200 dark:border-gray-700 rounded-lg hover:bg-stone-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
