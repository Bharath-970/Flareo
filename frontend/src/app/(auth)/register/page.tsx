'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Zap, ArrowRight, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { AuthStarfield } from '@/components/ui/AuthStarfield';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&^#\-_])[A-Za-z\d@$!%*?&^#\-_]{10,}$/;

const registerSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(50),
  lastName: z.string().min(1, 'Last name is required').max(50),
  email: z.string().email('Invalid email address'),
  password: z.string()
    .min(10, 'Password must be at least 10 characters')
    .regex(PASSWORD_REGEX, 'Must contain uppercase, lowercase, number, and special character'),
  organizationName: z.string().min(1, 'Company name is required').max(100),
});

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[@$!%*?&^#\-_]/.test(pw)) score++;
  const map = [
    { label: '', color: 'bg-stone-200' },
    { label: 'Very weak', color: 'bg-red-500' },
    { label: 'Weak', color: 'bg-orange-400' },
    { label: 'Fair', color: 'bg-yellow-400' },
    { label: 'Strong', color: 'bg-blue-500' },
    { label: 'Very strong', color: 'bg-emerald-500' },
  ];
  return { score, ...map[score]! };
}

type RegisterForm = z.infer<typeof registerSchema>;

interface MeResponse {
  data: {
    id: string; email: string; firstName: string; lastName: string; avatarUrl?: string;
    memberships: Array<{ role: string; organization: { id: string; name: string; slug: string; currency: string; timezone: string } }>;
  };
}

interface InviteInfo { email: string; role: string; organizationName: string }

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get('invite');
  const { setAuth } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null);

  // Use watch() instead of manual onChange to avoid double-registration bug
  const pwValue = watch('password', '');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  useEffect(() => {
    if (!inviteToken) return;
    api.get<{ data: InviteInfo }>(`/auth/invite/${inviteToken}`)
      .then(res => {
        const info = res.data.data;
        setInviteInfo(info);
        setValue('email', info.email);
      })
      .catch(() => {/* invalid token — ignore, user can still register */ });
  }, [inviteToken, setValue]);

  const onSubmit = async (data: RegisterForm) => {
    setError(null);
    try {
      await api.post('/auth/register', data);

      if (inviteToken) {
        try { await api.post(`/auth/accept-invite/${inviteToken}`); } catch { /* non-fatal */ }
      }

      const meRes = await api.get<MeResponse>('/auth/me');
      const user = meRes.data.data;
      const membership = user.memberships[0]!;

      setAuth({
        user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName, avatarUrl: user.avatarUrl },
        organization: membership.organization,
        role: membership.role,
      });

      router.push('/verify-email');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string | string[] } } };
      const msg = axiosErr.response?.data?.message;
      setError(Array.isArray(msg) ? msg[0] : msg ?? 'Registration failed.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="w-full max-w-sm"
    >
      {/* Mobile logo */}
      <Link href="/" className="lg:hidden flex items-center gap-2 mb-8">
        <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center">
          <Zap className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-lg font-bold text-stone-900">Flareo</span>
      </Link>

      <h1 className="font-serif text-3xl font-bold text-stone-900 mb-2">Create your account</h1>
      {inviteInfo ? (
        <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 mb-6">
          <Users className="h-4 w-4 text-blue-600 flex-shrink-0" />
          <p className="text-sm text-blue-700">
            You've been invited to join <strong>{inviteInfo.organizationName}</strong> as a{' '}
            <strong>{inviteInfo.role.charAt(0) + inviteInfo.role.slice(1).toLowerCase()}</strong>.
          </p>
        </div>
      ) : (
        <p className="text-stone-500 text-sm mb-6">14-day free trial. No credit card required.</p>
      )}

      {/* Google OAuth */}
      <a
        href={`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'}/api/v1/auth/google`}
        className="w-full flex items-center justify-center gap-3 bg-white border border-stone-200 text-stone-800 font-semibold py-3 rounded-xl hover:bg-stone-50 transition-all duration-200 shadow-sm mb-4"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M47.532 24.5528C47.532 22.9214 47.3997 21.2811 47.1175 19.6761H24.48V28.9181H37.4434C36.9055 31.8988 35.177 34.5356 32.6461 36.2111V42.2078H40.3801C44.9217 38.0278 47.532 31.8547 47.532 24.5528Z" fill="#4285F4" />
          <path d="M24.48 48.0016C30.9529 48.0016 36.4116 45.8764 40.3888 42.2078L32.6549 36.2111C30.5031 37.675 27.7252 38.5039 24.4888 38.5039C18.2275 38.5039 12.9187 34.2798 11.0139 28.6006H3.03296V34.7825C7.10718 42.8868 15.4056 48.0016 24.48 48.0016Z" fill="#34A853" />
          <path d="M11.0051 28.6006C9.99973 25.6199 9.99973 22.3922 11.0051 19.4115V13.2296H3.03298C-0.371021 20.0112 -0.371021 28.0009 3.03298 34.7825L11.0051 28.6006Z" fill="#FBBC04" />
          <path d="M24.48 9.49932C27.9016 9.44641 31.2086 10.7339 33.6866 13.0973L40.5387 6.24523C36.2173 2.17101 30.4663 -0.068932 24.48 0.00161733C15.4055 0.00161733 7.10718 5.11644 3.03296 13.2296L11.005 19.4115C12.901 13.7235 18.2187 9.49932 24.48 9.49932Z" fill="#EA4335" />
        </svg>
        Continue with Google
      </a>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-stone-200" /></div>
        <div className="relative flex justify-center"><span className="bg-[#FAFAF7] px-3 text-xs text-stone-400">or create account with email</span></div>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm mb-6"
        >
          {error}
        </motion.div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">First name</label>
            <input
              {...register('firstName')}
              placeholder="Jane"
              className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-stone-900 text-sm placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
            {errors.firstName && <p className="text-red-500 text-xs mt-1">{errors.firstName.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1.5">Last name</label>
            <input
              {...register('lastName')}
              placeholder="Doe"
              className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-stone-900 text-sm placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
            {errors.lastName && <p className="text-red-500 text-xs mt-1">{errors.lastName.message}</p>}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">Company name</label>
          <input
            {...register('organizationName')}
            placeholder="Acme Inc."
            className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-stone-900 text-sm placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          />
          {errors.organizationName && <p className="text-red-500 text-xs mt-1">{errors.organizationName.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">Email</label>
          <input
            {...register('email')}
            type="email"
            placeholder="you@company.com"
            autoComplete="off"
            className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-stone-900 text-sm placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          />
          {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">Password</label>
          <input
            {...register('password')}
            type="password"
            placeholder="Min. 10 chars with upper, number, symbol"
            autoComplete="off"
            onChange={e => { /* useWatch handles this automatically */ }}
            className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white text-stone-900 text-sm placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          />
          {pwValue && (() => {
            const s = passwordStrength(pwValue);
            return (
              <div className="mt-2">
                <div className="flex gap-1 mb-1">
                  {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i <= s.score ? s.color : 'bg-stone-200'}`} />
                  ))}
                </div>
                {s.label && <p className="text-xs text-stone-500">{s.label}</p>}
              </div>
            );
          })()}
          {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex items-center justify-center gap-2 bg-stone-900 text-white font-semibold py-3 rounded-xl hover:bg-stone-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
        >
          {isSubmitting ? (
            <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <>Create free account <ArrowRight className="h-4 w-4" /></>
          )}
        </button>
      </form>

      <p className="text-center text-sm text-stone-500 mt-6">
        Already have an account?{' '}
        <Link href="/login" className="text-blue-600 font-semibold hover:text-blue-700">
          Sign in
        </Link>
      </p>
    </motion.div>
  );
}

export default function RegisterPage() {
  return (
    <div className="relative min-h-screen bg-[#FAFAF7] flex">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70" />
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-stone-900 flex-col justify-between p-12 relative overflow-hidden">
        <AuthStarfield />
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center">
            <Zap className="h-4 w-4 text-white" />
          </div>
          <span className="text-xl font-bold text-white">Flareo</span>
        </Link>

        <div>
          <h2 className="font-serif text-3xl font-bold text-white leading-snug mb-2">
            Your cloud bill,<br />finally under control.
          </h2>
          <p className="text-stone-400 text-sm mb-8">Connect in minutes. Spot waste, cut costs, and never get surprised by a bill again.</p>
          <div className="space-y-3">
            {[
              { label: 'One-click sync with AWS, GCP, Azure & DigitalOcean', color: '#60a5fa' },
              { label: 'AI-powered anomaly detection before budgets blow', color: '#a78bfa' },
              { label: 'Rightsizing & reserved instance recommendations', color: '#34d399' },
              { label: 'AES-256-GCM encryption · httpOnly sessions · Zero-trust', color: '#f97316' },
            ].map(f => (
              <div key={f.label} className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: f.color }} />
                <p className="text-stone-300 text-sm">{f.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-8">
          {[['$0', 'to start — free trial'], ['23%', 'avg savings found'], ['5 min', 'to first insight']].map(([v, l]) => (
            <div key={l}>
              <div className="font-serif text-2xl font-bold text-white">{v}</div>
              <div className="text-stone-400 text-xs">{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="relative flex-1 flex items-center justify-center p-8">
        <Suspense fallback={<div className="w-full max-w-sm animate-pulse space-y-4"><div className="h-8 bg-stone-200 rounded-xl" /><div className="h-48 bg-stone-200 rounded-xl" /></div>}>
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}
