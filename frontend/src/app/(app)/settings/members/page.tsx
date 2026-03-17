'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Role } from '@flareo/shared';
import { useAuthStore } from '@/store/auth.store';
import { Loader2, UserPlus, Trash2, Shield, Eye, Wrench, DollarSign } from 'lucide-react';

interface Member {
  id: string;
  role: Role;
  user: { id: string; email: string; firstName: string; lastName: string };
}

const ROLE_META: Record<Role, { label: string; color: string; bg: string; icon: React.ReactNode; desc: string }> = {
  [Role.ADMIN]:    { label: 'Admin',    color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200', icon: <Shield   className="h-3 w-3" />, desc: 'Full access' },
  [Role.FINANCE]:  { label: 'Finance',  color: 'text-blue-700',   bg: 'bg-blue-50   border-blue-200',   icon: <DollarSign className="h-3 w-3" />, desc: 'View billing' },
  [Role.ENGINEER]: { label: 'Engineer', color: 'text-green-700',  bg: 'bg-green-50  border-green-200',  icon: <Wrench   className="h-3 w-3" />, desc: 'Manage accounts' },
  [Role.VIEWER]:   { label: 'Viewer',   color: 'text-stone-600',  bg: 'bg-stone-50  border-stone-200',  icon: <Eye      className="h-3 w-3" />, desc: 'Read only' },
};

const AVATAR_COLORS = ['bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-rose-500', 'bg-amber-500', 'bg-cyan-500'];

export default function MembersPage() {
  const { organization, role: myRole, user: me } = useAuthStore();
  const queryClient = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>(Role.VIEWER);
  const isAdmin = myRole === Role.ADMIN;

  const { data: members, isLoading } = useQuery({
    queryKey: ['members', organization?.id],
    queryFn: async () => {
      const res = await api.get<{ data: Member[] }>(`/organizations/${organization?.id}/members`);
      return res.data.data;
    },
    enabled: !!organization?.id,
  });

  const inviteMutation = useMutation({
    mutationFn: () => api.post(`/organizations/${organization?.id}/members`, { email: inviteEmail, role: inviteRole }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members'] });
      setInviteEmail('');
    },
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => api.delete(`/organizations/${organization?.id}/members/${memberId}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['members'] }),
  });

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Team Members</h2>
        <p className="text-sm text-stone-500 mt-1">Invite colleagues and manage their access level.</p>
      </div>

      {/* Role legend */}
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(ROLE_META).map(([key, meta]) => (
          <div key={key} className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${meta.bg}`}>
            <span className={meta.color}>{meta.icon}</span>
            <div>
              <p className={`text-xs font-semibold ${meta.color}`}>{meta.label}</p>
              <p className="text-[10px] text-stone-400">{meta.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Invite form — admins only */}
      {isAdmin && (
        <div className="bg-white border border-stone-200 rounded-2xl p-6">
          <h3 className="font-semibold text-stone-800 flex items-center gap-2 mb-4">
            <UserPlus className="h-4 w-4 text-blue-600" />
            Invite a team member
          </h3>
          <div className="flex gap-3">
            <input
              type="email"
              placeholder="colleague@company.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="flex-1 border border-stone-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as Role)}
              className="border border-stone-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              {Object.values(Role).map((r) => (
                <option key={r} value={r}>{ROLE_META[r].label}</option>
              ))}
            </select>
            <button
              onClick={() => inviteMutation.mutate()}
              disabled={!inviteEmail || inviteMutation.isPending}
              className="bg-stone-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-stone-700 disabled:opacity-50 flex items-center gap-2 transition-all"
            >
              {inviteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Invite
            </button>
          </div>
          {inviteMutation.isSuccess && (
            <p className="text-sm text-emerald-600 font-medium mt-3">Invite sent!</p>
          )}
          {inviteMutation.isError && (
            <p className="text-sm text-red-500 mt-3">Failed to invite. User may already be a member.</p>
          )}
        </div>
      )}

      {/* Members list */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-100 flex items-center justify-between">
          <p className="text-sm font-semibold text-stone-700">
            {members?.length ?? 0} member{members?.length !== 1 ? 's' : ''}
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 text-stone-400 animate-spin" />
          </div>
        ) : members?.map((member, i) => {
          const meta = ROLE_META[member.role];
          const isMe = member.user.id === me?.id;
          return (
            <div key={member.id} className="flex items-center gap-4 px-5 py-4 border-b border-stone-50 last:border-0 hover:bg-stone-50/50 transition-colors">
              <div className={`h-9 w-9 rounded-full ${AVATAR_COLORS[i % AVATAR_COLORS.length]} flex items-center justify-center text-xs font-bold text-white flex-shrink-0`}>
                {member.user.firstName[0]}{member.user.lastName[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-stone-900">
                    {member.user.firstName} {member.user.lastName}
                  </p>
                  {isMe && (
                    <span className="text-[10px] font-semibold text-stone-400 bg-stone-100 px-1.5 py-0.5 rounded-full">You</span>
                  )}
                </div>
                <p className="text-xs text-stone-400">{member.user.email}</p>
              </div>
              <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${meta.bg} ${meta.color}`}>
                {meta.icon}{meta.label}
              </span>
              {isAdmin && !isMe && (
                <button
                  onClick={() => removeMutation.mutate(member.id)}
                  disabled={removeMutation.isPending}
                  className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
