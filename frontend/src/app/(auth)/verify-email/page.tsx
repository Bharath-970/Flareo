'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Zap, ArrowRight, RotateCcw, CheckCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { AuthStarfield } from '@/components/ui/AuthStarfield';

export default function VerifyEmailPage() {
  const router = useRouter();
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resent, setResent] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Auto-submit when all 6 digits filled
  useEffect(() => {
    if (digits.every(d => d !== '')) {
      void handleVerify(digits.join(''));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits]);

  const handleVerify = async (otp: string) => {
    setError(null);
    setLoading(true);
    try {
      await api.post('/auth/verify-email', { otp });
      setVerified(true);
      setTimeout(() => router.push('/dashboard'), 1500);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message ?? 'Invalid code. Please try again.');
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (i: number, val: string) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...digits];
    next[i] = val;
    setDigits(next);
    if (val && i < 5) inputRefs.current[i + 1]?.focus();
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      inputRefs.current[i - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const paste = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (paste.length === 6) {
      setDigits(paste.split(''));
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError(null);
    try {
      await api.post('/auth/resend-verification');
      setResent(true);
      setTimeout(() => setResent(false), 5000);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message ?? 'Could not resend. Try again later.');
    } finally {
      setResending(false);
    }
  };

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
            One last step.
          </h2>
          <p className="text-stone-400 text-sm mb-8">We sent a 6-digit code to your email. Enter it to activate your account — it expires in 15 minutes.</p>
          <div className="space-y-3">
            {[
              { label: 'Prevents unauthorized account creation', color: '#60a5fa' },
              { label: 'Ensures alerts reach the right inbox', color: '#a78bfa' },
              { label: 'Required before connecting cloud accounts', color: '#34d399' },
            ].map(f => (
              <div key={f.label} className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: f.color }} />
                <p className="text-stone-300 text-sm">{f.label}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-8">
          {[['15 min', 'code expiry'], ['6 digit', 'OTP'], ['SHA-256', 'hash stored']].map(([v, l]) => (
            <div key={l}>
              <div className="font-serif text-2xl font-bold text-white">{v}</div>
              <div className="text-stone-400 text-xs">{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="relative flex-1 flex items-center justify-center p-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-sm"
        >
          <Link href="/" className="lg:hidden flex items-center gap-2 mb-8">
            <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center">
              <Zap className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="text-lg font-bold text-stone-900">Flareo</span>
          </Link>

          {verified ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center"
            >
              <div className="h-16 w-16 rounded-2xl bg-emerald-100 flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="h-8 w-8 text-emerald-600" />
              </div>
              <h1 className="font-serif text-2xl font-bold text-stone-900 mb-2">Email verified!</h1>
              <p className="text-stone-400 text-sm">Taking you to your dashboard…</p>
            </motion.div>
          ) : (
            <>
              <h1 className="font-serif text-3xl font-bold text-stone-900 mb-2">Check your email</h1>
              <p className="text-stone-500 text-sm mb-8">
                We sent a 6-digit code to your email address. Enter it below to verify your account.
              </p>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm mb-6"
                >
                  {error}
                </motion.div>
              )}

              {resent && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm mb-6"
                >
                  New code sent — check your inbox.
                </motion.div>
              )}

              {/* OTP input boxes */}
              <div className="flex gap-2 mb-6" onPaste={handlePaste}>
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={el => { inputRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={e => handleChange(i, e.target.value)}
                    onKeyDown={e => handleKeyDown(i, e)}
                    disabled={loading}
                    className="w-11 h-11 rounded-xl border border-stone-200 bg-white text-stone-900 text-center text-lg font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all disabled:opacity-50 shrink-0"
                  />
                ))}
              </div>

              <button
                onClick={() => handleVerify(digits.join(''))}
                disabled={loading || digits.some(d => !d)}
                className="w-full flex items-center justify-center gap-2 bg-stone-900 text-white font-semibold py-3 rounded-xl hover:bg-stone-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading
                  ? <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : <>Verify email <ArrowRight className="h-4 w-4" /></>}
              </button>

              <button
                onClick={handleResend}
                disabled={resending}
                className="mt-4 w-full flex items-center justify-center gap-2 text-sm text-stone-500 hover:text-stone-700 transition-colors"
              >
                <RotateCcw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                {resending ? 'Sending…' : 'Resend code'}
              </button>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
