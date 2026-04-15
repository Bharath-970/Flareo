'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Bell, Zap, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  cloudActionId: string | null;
}

const typeIcon: Record<string, React.ElementType> = {
  CLOUD_ACTION_PENDING:  Zap,
  CLOUD_ACTION_EXECUTED: CheckCircle,
  CLOUD_ACTION_FAILED:   XCircle,
  ANOMALY_DETECTED:      AlertTriangle,
  BUDGET_BREACHED:       AlertTriangle,
};

const typeColor: Record<string, string> = {
  CLOUD_ACTION_PENDING:  'text-blue-500',
  CLOUD_ACTION_EXECUTED: 'text-green-500',
  CLOUD_ACTION_FAILED:   'text-red-500',
  ANOMALY_DETECTED:      'text-orange-500',
  BUDGET_BREACHED:       'text-red-500',
};

const typeRoute: Record<string, string> = {
  CLOUD_ACTION_PENDING: '/actions',
  CLOUD_ACTION_EXECUTED: '/actions',
  CLOUD_ACTION_FAILED: '/actions',
  ANOMALY_DETECTED: '/analytics',
  BUDGET_BREACHED: '/alerts',
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const { data: count = 0 } = useQuery<number>({
    queryKey: ['notification-unread-count'],
    queryFn: () => api.get('/notifications/unread-count').then((r) => r.data.data.count),
    refetchInterval: 60_000,
  });

  const { data: notifications = [] } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications').then((r) => r.data.data),
    enabled: open,
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => api.post(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleNotificationClick = (n: Notification) => {
    if (!n.isRead) {
      markOneMutation.mutate(n.id);
    }

    const destination = n.cloudActionId
      ? '/actions'
      : (typeRoute[n.type] ?? '/alerts');
    router.push(destination);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-xl hover:bg-stone-100 text-stone-500 hover:text-stone-700 transition-colors"
        aria-label="Notifications"
      >
        <Bell className="h-4.5 w-4.5" />
        {count > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-10 w-80 bg-white border border-stone-100 rounded-2xl shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-stone-50">
            <h3 className="text-sm font-semibold text-stone-900">Notifications</h3>
            {count > 0 && (
              <button
                onClick={() => markAllMutation.mutate()}
                className="text-xs text-blue-600 hover:text-blue-700 font-medium"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-stone-400">
                <Bell className="h-6 w-6 mx-auto mb-2 opacity-30" />
                <p className="text-xs">No notifications</p>
              </div>
            ) : (
              notifications.map((n) => {
                const Icon = typeIcon[n.type] ?? Bell;
                const iconColor = typeColor[n.type] ?? 'text-stone-400';
                return (
                  <button
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={`w-full text-left flex gap-3 px-4 py-3 hover:bg-stone-50 border-b border-stone-50 last:border-0 transition-colors ${!n.isRead ? 'bg-blue-50/40' : ''}`}
                  >
                    <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${iconColor}`} />
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold ${n.isRead ? 'text-stone-600' : 'text-stone-900'}`}>{n.title}</p>
                      <p className="text-xs text-stone-400 mt-0.5 line-clamp-2">{n.body}</p>
                      <p className="text-[10px] text-stone-300 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                    {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0 mt-1.5" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
