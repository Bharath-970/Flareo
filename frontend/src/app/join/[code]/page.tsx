'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import Link from 'next/link';

export default function JoinPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!code) return;

    // Not logged in — redirect to register with invite code
    if (!user) {
      router.replace(`/register?invite=${code}`);
      return;
    }

    // Logged in — auto-join
    setStatus('loading');
    api.post<{ alreadyMember: boolean; organizationName?: string }>(`/organizations/join/${code}`)
      .then(res => {
        const data = res.data;
        if (data.alreadyMember) {
          setMessage("You're already a member of this workspace.");
        } else {
          setMessage(`You've joined ${data.organizationName ?? 'the workspace'}!`);
        }
        setStatus('success');
        setTimeout(() => router.push('/dashboard'), 2000);
      })
      .catch(() => {
        setMessage('This invite link is invalid or has expired.');
        setStatus('error');
      });
  }, [code, user, router]);

  return (
    <div className="min-h-screen bg-[#FAFAF7] flex items-center justify-center px-4">
      <div className="bg-white border border-stone-200 rounded-2xl shadow-lg p-10 w-full max-w-sm text-center">
        {status === 'idle' || status === 'loading' ? (
          <>
            <Loader2 className="h-10 w-10 text-blue-600 animate-spin mx-auto mb-4" />
            <p className="text-stone-600 font-medium">Joining workspace…</p>
          </>
        ) : status === 'success' ? (
          <>
            <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto mb-4" />
            <h2 className="text-lg font-bold text-stone-900 mb-1">You're in!</h2>
            <p className="text-stone-500 text-sm">{message}</p>
            <p className="text-stone-400 text-xs mt-3">Redirecting to dashboard…</p>
          </>
        ) : (
          <>
            <XCircle className="h-10 w-10 text-red-500 mx-auto mb-4" />
            <h2 className="text-lg font-bold text-stone-900 mb-1">Invalid link</h2>
            <p className="text-stone-500 text-sm mb-5">{message}</p>
            <Link href="/" className="text-sm font-semibold text-blue-600 hover:underline">
              Back to Flareo
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
