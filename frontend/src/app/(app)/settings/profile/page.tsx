'use client';

import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { Loader2, CheckCircle, User, Camera, AlertTriangle } from 'lucide-react';
import { useRouter } from 'next/navigation';

const schema = z.object({
  firstName: z.string().min(1, 'Required').max(50),
  lastName: z.string().min(1, 'Required').max(50),
});
type FormData = z.infer<typeof schema>;

export default function ProfilePage() {
  const { user, setAuth, organization, role, clearAuth } = useAuthStore();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');

  const deleteMutation = useMutation({
    mutationFn: () => api.delete('/users/me'),
    onSuccess: () => {
      clearAuth();
      router.push('/');
    },
  });

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: user?.firstName ?? '', lastName: user?.lastName ?? '' },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const res = await api.patch<{ data: typeof user }>('/users/me', data);
      return res.data.data;
    },
    onSuccess: (updated) => {
      if (updated && user && organization && role) {
        setAuth({ user: { ...user, ...updated }, organization, role });
      }
    },
  });

  const avatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<{ data: typeof user }>('/users/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data.data;
    },
    onSuccess: (updated) => {
      if (updated && user && organization && role) {
        setAuth({ user: { ...user, ...updated }, organization, role });
      }
      setUploadError(null);
    },
    onError: () => {
      setUploadError('Upload failed. Use a JPEG, PNG or WebP under 5 MB.');
      setAvatarPreview(null);
    },
  });

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Client-side size check
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File too large. Max 5 MB.');
      return;
    }

    setUploadError(null);
    // Revoke previous preview URL to prevent memory leak
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    const objectUrl = URL.createObjectURL(file);
    setAvatarPreview(objectUrl);
    avatarMutation.mutate(file, {
      onSettled: () => {
        // Clean up preview URL after upload completes
        URL.revokeObjectURL(objectUrl);
      },
    });
  }

  const displayAvatar = avatarPreview ?? user?.avatarUrl ?? null;
  const initials = user ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase() : '?';

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Profile</h2>
        <p className="text-sm text-stone-500 mt-1">Update your name and profile picture.</p>
      </div>

      {/* Avatar card */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 flex items-center gap-5">
        {/* Clickable avatar */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="relative h-16 w-16 rounded-2xl flex-shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          title="Change profile picture"
        >
          {displayAvatar ? (
            <img
              src={displayAvatar}
              alt="Profile"
              className="h-16 w-16 rounded-2xl object-cover"
            />
          ) : (
            <div className="h-16 w-16 rounded-2xl bg-blue-600 flex items-center justify-center text-xl font-bold text-white">
              {initials}
            </div>
          )}
          {/* Overlay */}
          <div className="absolute inset-0 rounded-2xl bg-black/0 group-hover:bg-black/40 transition-all flex items-center justify-center">
            {avatarMutation.isPending ? (
              <Loader2 className="h-5 w-5 text-white animate-spin opacity-0 group-hover:opacity-100 transition-opacity" />
            ) : (
              <Camera className="h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            )}
          </div>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-stone-900 text-lg">{user?.firstName} {user?.lastName}</p>
          <p className="text-stone-400 text-sm">{user?.email}</p>
          <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
            <User className="h-2.5 w-2.5" />{role}
          </span>
        </div>

        <div className="text-right flex-shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            {displayAvatar ? 'Change photo' : 'Upload photo'}
          </button>
          {avatarMutation.isSuccess && (
            <p className="text-xs text-emerald-600 mt-1 font-medium">Saved!</p>
          )}
          {uploadError && (
            <p className="text-xs text-red-500 mt-1">{uploadError}</p>
          )}
        </div>
      </div>

      {/* Edit form */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6">
        <h3 className="font-semibold text-stone-800 mb-5">Personal information</h3>
        <form onSubmit={handleSubmit((data) => updateMutation.mutate(data))} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">First name</label>
              <input
                {...register('firstName')}
                className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              {errors.firstName && <p className="text-xs text-red-500 mt-1">{errors.firstName.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">Last name</label>
              <input
                {...register('lastName')}
                className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              {errors.lastName && <p className="text-xs text-red-500 mt-1">{errors.lastName.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">Email address</label>
            <input
              value={user?.email ?? ''}
              disabled
              className="w-full border border-stone-100 rounded-xl px-4 py-2.5 text-sm bg-stone-50 text-stone-400 cursor-not-allowed"
            />
            <p className="text-xs text-stone-400 mt-1">Email cannot be changed. Contact support if needed.</p>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="flex items-center gap-2 bg-stone-900 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-stone-700 disabled:opacity-50 transition-all"
            >
              {updateMutation.isPending
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : updateMutation.isSuccess
                  ? <CheckCircle className="h-4 w-4 text-emerald-400" />
                  : null}
              Save changes
            </button>
            {updateMutation.isSuccess && (
              <p className="text-sm text-emerald-600 font-medium">Saved!</p>
            )}
          </div>
        </form>
      </div>
      {/* Danger Zone */}
      <div className="bg-white border border-red-100 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <AlertTriangle className="h-4 w-4 text-red-500" />
          <h3 className="font-semibold text-red-700">Danger zone</h3>
        </div>
        <p className="text-sm text-stone-500 mb-5">
          Permanently delete your account. This action cannot be undone — all your data will be anonymised.
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">
              Type <span className="font-mono font-bold text-stone-800">delete my account</span> to confirm
            </label>
            <input
              type="text"
              value={deleteConfirm}
              onChange={e => setDeleteConfirm(e.target.value)}
              placeholder="delete my account"
              className="w-full border border-red-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
            />
          </div>
          <button
            onClick={() => deleteMutation.mutate()}
            disabled={deleteConfirm !== 'delete my account' || deleteMutation.isPending}
            className="flex items-center gap-2 bg-red-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-red-700 disabled:opacity-40 transition-all"
          >
            {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete my account
          </button>
        </div>
      </div>
    </div>
  );
}
