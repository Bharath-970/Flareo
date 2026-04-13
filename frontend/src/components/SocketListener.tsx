'use client';

import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';

/**
 * Mounts a Socket.io connection for the authenticated session and invalidates
 * React Query caches when the backend pushes real-time events.
 * Renders nothing — purely a side-effect component.
 */
export function SocketListener() {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());

  useEffect(() => {
    if (!isAuthenticated) return;

    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
    const socket = io(`${apiUrl}/ws`, {
      path: '/socket.io',
      withCredentials: true,
      transports: ['polling', 'websocket'], // try polling first for better proxy compatibility
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socket.on('connect_error', (err) => {
      console.error('WebSocket connection error:', err.message);
    });

    // New waste detected — refresh actions list + stats
    socket.on('action:created', () => {
      queryClient.invalidateQueries({ queryKey: ['cloud-actions'] });
      queryClient.invalidateQueries({ queryKey: ['cloud-actions-stats'] });
    });

    // Autopilot or manual fix completed — refresh actions, stats, and dashboard
    socket.on('action:executed', () => {
      queryClient.invalidateQueries({ queryKey: ['cloud-actions'] });
      queryClient.invalidateQueries({ queryKey: ['cloud-actions-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    });

    // Action failed — refresh actions list so status badge updates
    socket.on('action:failed', () => {
      queryClient.invalidateQueries({ queryKey: ['cloud-actions'] });
      queryClient.invalidateQueries({ queryKey: ['cloud-actions-stats'] });
    });

    // Cost sync finished — refresh cost trend chart and dashboard KPIs
    socket.on('sync:completed', () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['cost-trend'] });
    });

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, queryClient]);

  return null;
}
