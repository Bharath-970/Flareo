'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { Loader2, CheckCircle, User } from 'lucide-react';

const schema = z.object({
  firstName: z.string().min(1, 'Required').max(50),
  lastName:  z.string().min(1, 'Required').max(50),
});
type FormData = z.infer<typeof schema>;

export default function ProfilePage() {
  const { user, setAuth, organization, role } = useAuthStore();

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: user?.firstName ?? '', lastName: user?.lastName ?? '' },
  });

  const mutation = useMutation({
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

  const initials = user ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase() : '?';

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Profile</h2>
        <p className="text-sm text-stone-500 mt-1">Update your name and view your account details.</p>
      </div>

      {/* Avatar card */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 flex items-center gap-5">
        <div className="h-16 w-16 rounded-2xl bg-blue-600 flex items-center justify-center text-xl font-bold text-white flex-shrink-0">
          {initials}
        </div>
        <div>
          <p className="font-semibold text-stone-900 text-lg">{user?.firstName} {user?.lastName}</p>
          <p className="text-stone-400 text-sm">{user?.email}</p>
          <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
            <User className="h-2.5 w-2.5" />{role}
          </span>
        </div>
      </div>

      {/* Edit form */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6">
        <h3 className="font-semibold text-stone-800 mb-5">Personal information</h3>
        <form onSubmit={handleSubmit((data) => mutation.mutate(data))} className="space-y-5">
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
              disabled={mutation.isPending}
              className="flex items-center gap-2 bg-stone-900 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-stone-700 disabled:opacity-50 transition-all"
            >
              {mutation.isPending
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : mutation.isSuccess
                ? <CheckCircle className="h-4 w-4 text-emerald-400" />
                : null}
              Save changes
            </button>
            {mutation.isSuccess && (
              <p className="text-sm text-emerald-600 font-medium">Saved!</p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
