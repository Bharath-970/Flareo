'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Role } from '@flareo/shared';
import { useAuthStore } from '@/store/auth.store';
import { Loader2, UserPlus, Trash2, Shield, Eye, Wrench, DollarSign, X, Mail, Link2, RefreshCw, Copy, Check } from 'lucide-react';

interface Member {
  id: string;
  role: Role;
  joinedAt: string;
  user: { id: string; email: string; firstName: string; lastName: string; avatarUrl?: string };
}

const ROLE_META: Record<string, { label: string; color: string; bg: string; border: string; icon: React.ReactNode; desc: string }> = {
  [Role.ADMIN]:    { label: 'Admin',    color: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200', icon: <Shield    className="h-3 w-3" />, desc: 'Full access' },
  [Role.FINANCE]:  { label: 'Finance',  color: 'text-blue-700',   bg: 'bg-blue-50',   border: 'border-blue-200',   icon: <DollarSign className="h-3 w-3" />, desc: 'View billing' },
  [Role.ENGINEER]: { label: 'Engineer', color: 'text-green-700',  bg: 'bg-green-50',  border: 'border-green-200',  icon: <Wrench    className="h-3 w-3" />, desc: 'Manage accounts' },
  [Role.VIEWER]:   { label: 'Viewer',   color: 'text-stone-600',  bg: 'bg-stone-50',  border: 'border-stone-200',  icon: <Eye       className="h-3 w-3" />, desc: 'Read only' },
};

const AVATAR_COLORS = ['bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-rose-500', 'bg-amber-500', 'bg-cyan-500'];

function InviteModal({ orgId, onClose }: { orgId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>(Role.VIEWER);

  const inviteMutation = useMutation({
    mutationFn: () => api.post(`/organizations/${orgId}/members`, { email, role }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members'] });
    },
  });

  if (inviteMutation.isSuccess) {
    const isEmailInvite = (inviteMutation.data as { data?: { message?: string } })?.data?.message === 'Invite email sent';
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-8 text-center">
          <div className="h-14 w-14 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
            <Mail className="h-6 w-6 text-emerald-600" />
          </div>
          <h3 className="text-lg font-bold text-stone-900 mb-2">
            {isEmailInvite ? 'Invite sent!' : 'Member added!'}
          </h3>
          <p className="text-sm text-stone-500 mb-6">
            {isEmailInvite
              ? `An invite email has been sent to ${email}. They'll get a link to join your workspace.`
              : `${email} has been added to your workspace.`}
          </p>
          <button
            onClick={onClose}
            className="w-full bg-stone-900 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-stone-700 transition-all"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-stone-100">
          <div>
            <h3 className="text-base font-bold text-stone-900">Invite team member</h3>
            <p className="text-xs text-stone-400 mt-0.5">They'll receive an email with a link to join.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-all">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">Email address</label>
            <input
              type="email"
              placeholder="colleague@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              autoFocus
            />
          </div>

          {/* Role */}
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-2">Role</label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(ROLE_META).map(([key, meta]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRole(key as Role)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all ${
                    role === key
                      ? `${meta.bg} ${meta.border} border-2`
                      : 'border-stone-200 hover:border-stone-300 bg-white'
                  }`}
                >
                  <span className={meta.color}>{meta.icon}</span>
                  <div>
                    <p className={`text-xs font-semibold ${role === key ? meta.color : 'text-stone-700'}`}>{meta.label}</p>
                    <p className="text-[10px] text-stone-400">{meta.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {inviteMutation.isError && (
            <p className="text-sm text-red-500">
              {(inviteMutation.error as { response?: { data?: { message?: string } } })?.response?.data?.message
                ?? 'Failed to send invite. They may already be a member.'}
            </p>
          )}
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-stone-200 rounded-xl text-sm font-semibold text-stone-700 hover:bg-stone-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={() => inviteMutation.mutate()}
            disabled={!email || inviteMutation.isPending}
            className="flex-1 flex items-center justify-center gap-2 bg-stone-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-stone-700 disabled:opacity-50 transition-all"
          >
            {inviteMutation.isPending
              ? <Loader2 className="h-4 w-4 animate-spin" />
              : <UserPlus className="h-4 w-4" />}
            Send invite
          </button>
        </div>
      </div>
    </div>
  );
}

function InviteLinkSection({ orgId }: { orgId: string }) {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);

  type InviteLinkPayload = { code: string; url: string };
  type ApiEnvelope<T> = { data: T };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['invite-link', orgId],
    queryFn: async () => {
      const res = await api.get<ApiEnvelope<InviteLinkPayload> | InviteLinkPayload>(`/organizations/${orgId}/invite-link`);
      const payload = res.data as ApiEnvelope<InviteLinkPayload> | InviteLinkPayload;
      return 'data' in payload ? payload.data : payload;
    },
  });

  const regenerateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<ApiEnvelope<InviteLinkPayload> | InviteLinkPayload>(`/organizations/${orgId}/invite-link/regenerate`);
      const payload = res.data as ApiEnvelope<InviteLinkPayload> | InviteLinkPayload;
      return 'data' in payload ? payload.data : payload;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invite-link', orgId] }),
  });

  function copyLink() {
    if (data?.url) {
      void navigator.clipboard.writeText(data.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-1">
        <Link2 className="h-4 w-4 text-stone-500" />
        <h3 className="font-semibold text-stone-900 text-sm">Invite link</h3>
      </div>
      <p className="text-xs text-stone-500 mb-4">Anyone with this link can join your workspace as a Viewer.</p>
      {isLoading ? (
        <div className="h-10 flex items-center"><Loader2 className="h-4 w-4 animate-spin text-stone-400" /></div>
      ) : isError || !data?.url ? (
        <div className="text-xs text-red-500">Failed to load invite link. Click regenerate to create a new one.</div>
      ) : (
        <div className="flex gap-2">
          <div className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5 text-xs font-mono text-stone-600 truncate">
            {data?.url}
          </div>
          <button
            onClick={copyLink}
            className="flex items-center gap-1.5 px-3 py-2.5 bg-stone-900 text-white rounded-xl text-xs font-semibold hover:bg-stone-700 transition-colors"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          <button
            onClick={() => regenerateMutation.mutate()}
            disabled={regenerateMutation.isPending}
            title="Regenerate link"
            className="p-2.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${regenerateMutation.isPending ? 'animate-spin' : ''}`} />
          </button>
        </div>
      )}
    </div>
  );
}

export default function MembersPage() {
  const { organization, user: me } = useAuthStore();
  const queryClient = useQueryClient();
  const [showInvite, setShowInvite] = useState(false);

  const { data: members, isLoading } = useQuery({
    queryKey: ['members', organization?.id],
    queryFn: async () => {
      const res = await api.get<{ data: Member[] }>(`/organizations/${organization?.id}/members`);
      return res.data.data;
    },
    enabled: !!organization?.id,
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => api.delete(`/organizations/${organization?.id}/members/${userId}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['members'] }),
  });

  return (
    <div className="max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Team Members</h2>
          <p className="text-sm text-stone-500 mt-1">Manage who has access to your workspace.</p>
        </div>
        <button
          onClick={() => setShowInvite(true)}
          className="flex items-center gap-2 bg-stone-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-stone-700 transition-all"
        >
          <UserPlus className="h-4 w-4" />
          Invite member
        </button>
      </div>

      {/* Role legend */}
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(ROLE_META).map(([key, meta]) => (
          <div key={key} className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${meta.bg} ${meta.border}`}>
            <span className={meta.color}>{meta.icon}</span>
            <div>
              <p className={`text-xs font-semibold ${meta.color}`}>{meta.label}</p>
              <p className="text-[10px] text-stone-400">{meta.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Invite link */}
      {organization?.id && <InviteLinkSection orgId={organization.id} />}

      {/* Members list */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-100">
          <p className="text-sm font-semibold text-stone-700">
            {isLoading ? '...' : `${members?.length ?? 0} member${members?.length !== 1 ? 's' : ''}`}
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 text-stone-400 animate-spin" />
          </div>
        ) : !members?.length ? (
          <div className="text-center py-12">
            <div className="h-10 w-10 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-3">
              <UserPlus className="h-5 w-5 text-stone-400" />
            </div>
            <p className="text-sm font-medium text-stone-700">No members yet</p>
            <p className="text-xs text-stone-400 mt-1">Invite your first team member to collaborate.</p>
            <button
              onClick={() => setShowInvite(true)}
              className="mt-4 text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              Send an invite →
            </button>
          </div>
        ) : members.map((member, i) => {
          const meta = ROLE_META[member.role];
          const isMe = member.user.id === me?.id;
          return (
            <div key={member.id} className="flex items-center gap-4 px-5 py-4 border-b border-stone-50 last:border-0 hover:bg-stone-50/50 transition-colors">
              {member.user.avatarUrl ? (
                <img src={member.user.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover flex-shrink-0" />
              ) : (
                <div className={`h-9 w-9 rounded-full ${AVATAR_COLORS[i % AVATAR_COLORS.length]} flex items-center justify-center text-xs font-bold text-white flex-shrink-0`}>
                  {member.user.firstName[0]}{member.user.lastName[0]}
                </div>
              )}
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
              {meta && (
                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${meta.bg} ${meta.border} ${meta.color}`}>
                  {meta.icon}{meta.label}
                </span>
              )}
              {!isMe && (
                <button
                  onClick={() => removeMutation.mutate(member.user.id)}
                  disabled={removeMutation.isPending}
                  className="p-1.5 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                  title="Remove member"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Invite modal */}
      {showInvite && organization?.id && (
        <InviteModal orgId={organization.id} onClose={() => setShowInvite(false)} />
      )}
    </div>
  );
}
