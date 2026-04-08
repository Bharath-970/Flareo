'use client';

import React from 'react';
import Image from 'next/image';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { ScrollText, ChevronDown } from 'lucide-react';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { format } from 'date-fns';
import { useAuthStore } from '@/store/auth.store';
import { PlanTier, Role } from '@flareo/shared';

interface AuditUser {
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

interface AuditLogEntry {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  createdAt: string;
  user: AuditUser | null;
}

interface AuditLogsResponse {
  data: {
    logs: AuditLogEntry[];
    total: number;
    page: number;
    limit: number;
  };
}

const ACTION_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  CREATE: { label: 'Create', color: 'text-emerald-700', bg: 'bg-emerald-100' },
  UPDATE: { label: 'Update', color: 'text-blue-700', bg: 'bg-blue-100' },
  DELETE: { label: 'Delete', color: 'text-red-700', bg: 'bg-red-100' },
  LOGIN: { label: 'Login', color: 'text-stone-700', bg: 'bg-stone-100' },
  LOGOUT: { label: 'Logout', color: 'text-stone-700', bg: 'bg-stone-100' },
  APPROVE: { label: 'Approve', color: 'text-violet-700', bg: 'bg-violet-100' },
  EXECUTE: { label: 'Execute', color: 'text-orange-700', bg: 'bg-orange-100' },
};

function ActionBadge({ action }: { action: string }) {
  const prefix = Object.keys(ACTION_STYLES).find((k) => action.toUpperCase().startsWith(k));
  const style = prefix ? ACTION_STYLES[prefix]! : { label: action, color: 'text-stone-600', bg: 'bg-stone-100' };
  return (
    <span className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-md ${style.bg} ${style.color}`}>
      {action}
    </span>
  );
}

export default function AuditLogPage() {
  const { role, organization } = useAuthStore();
  const organizationId = organization?.id;
  const tier = (organization?.subscription?.tier as PlanTier | undefined) ?? PlanTier.STARTER;
  const hasTierAccess = tier === PlanTier.PROFESSIONAL || tier === PlanTier.ENTERPRISE;

  const {
    data,
    isLoading,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['audit-logs', organizationId],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const res = await api.get<AuditLogsResponse>(`/audit-logs?page=${pageParam}&limit=50`);
      return res.data.data;
    },
    getNextPageParam: (lastPage, allPages) => {
      const loadedCount = allPages.reduce((sum, page) => sum + page.logs.length, 0);
      if (loadedCount >= lastPage.total) return undefined;
      return lastPage.page + 1;
    },
    enabled: !!organizationId && role === Role.ADMIN && hasTierAccess,
    staleTime: 60_000,
  });

  if (role !== Role.ADMIN) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <ScrollText className="h-10 w-10 text-stone-300 mb-3" />
        <p className="font-semibold text-stone-900">Admin access required</p>
        <p className="text-sm text-stone-400 mt-1">Only Admins can view the audit log.</p>
      </div>
    );
  }

  if (!hasTierAccess) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <ScrollText className="h-10 w-10 text-stone-300 mb-3" />
        <p className="font-semibold text-stone-900">Upgrade required</p>
        <p className="text-sm text-stone-400 mt-1">Audit Log is available on Professional and Enterprise plans.</p>
      </div>
    );
  }

  const allLogs = data?.pages.flatMap((page) => page.logs) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  const hasMore = hasNextPage ?? false;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Audit Log</h1>
        <p className="text-stone-500 mt-1">
          Complete record of actions taken in your organization
          {total > 0 ? ` · ${total.toLocaleString()} entries` : ''}
        </p>
      </div>

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : allLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <ScrollText className="h-10 w-10 text-stone-300 mb-3" />
          <p className="font-semibold text-stone-900">No audit entries yet</p>
          <p className="text-sm text-stone-400 mt-1">Actions taken in your org will appear here.</p>
        </div>
      ) : (
        <>
          <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 text-left">
                  <th className="px-5 py-3.5 text-xs font-semibold text-stone-400 uppercase tracking-wide">Time</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-stone-400 uppercase tracking-wide">User</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-stone-400 uppercase tracking-wide">Action</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-stone-400 uppercase tracking-wide">Resource</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-stone-400 uppercase tracking-wide hidden lg:table-cell">IP</th>
                </tr>
              </thead>
              <tbody>
                {allLogs.map((entry, i) => (
                  <tr
                    key={entry.id}
                    className={`border-b border-stone-50 last:border-0 ${i % 2 === 0 ? '' : 'bg-stone-50/40'}`}
                  >
                    <td className="px-5 py-3 text-stone-500 text-xs whitespace-nowrap">
                      {format(new Date(entry.createdAt), 'MMM d, HH:mm:ss')}
                    </td>
                    <td className="px-5 py-3">
                      {entry.user ? (
                        <div className="flex items-center gap-2">
                          {entry.user.avatarUrl ? (
                            <Image
                              src={entry.user.avatarUrl}
                              alt=""
                              width={24}
                              height={24}
                              className="rounded-lg object-cover flex-shrink-0"
                            />
                          ) : (
                            <div className="h-6 w-6 rounded-lg bg-blue-600 flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0">
                              {entry.user.firstName[0]}{entry.user.lastName[0]}
                            </div>
                          )}
                          <span className="text-stone-700 font-medium text-xs">
                            {entry.user.firstName} {entry.user.lastName}
                          </span>
                        </div>
                      ) : (
                        <span className="text-stone-400 text-xs">System</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <ActionBadge action={entry.action} />
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-stone-600 font-medium text-xs">{entry.resourceType}</span>
                      {entry.resourceId && (
                        <span className="text-stone-400 text-xs ml-1.5 font-mono">
                          {entry.resourceId.slice(0, 8)}…
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 hidden lg:table-cell">
                      <span className="text-stone-400 text-xs font-mono">{entry.ipAddress ?? '—'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hasMore && (
            <div className="flex justify-center">
              <button
                onClick={() => void fetchNextPage()}
                disabled={isFetchingNextPage || isFetching}
                className="flex items-center gap-2 text-sm font-medium text-stone-600 bg-white border border-stone-200 hover:bg-stone-50 px-5 py-2.5 rounded-xl transition-colors disabled:opacity-50"
              >
                {isFetchingNextPage ? (
                  <div className="h-4 w-4 rounded-full border-2 border-stone-300 border-t-stone-700 animate-spin" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
                Load more
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
