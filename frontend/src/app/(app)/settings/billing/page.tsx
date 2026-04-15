'use client';

import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatCurrency } from '@/lib/utils';
import { PLAN_CONFIGS } from '@flareo/shared';
import { PlanTier } from '@flareo/shared';
import { CheckCircle, Zap } from 'lucide-react';

interface SubscriptionResponse {
  data: {
    tier: string;
    status: string;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cloudAccountLimit: number;
    seats: number;
  } | null;
}

interface CheckoutResponse {
  data: {
    subscriptionId: string;
    keyId: string;
    tier: string;
  };
}

const RAZORPAY_CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpayCheckout(): Promise<void> {
  if (typeof window !== 'undefined' && 'Razorpay' in window) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');

    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay checkout script')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_CHECKOUT_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Razorpay checkout script'));
    document.head.appendChild(script);
  });
}

export default function BillingPage() {
  const { organization } = useAuthStore();
  const [loading, setLoading] = useState<PlanTier | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tierRank: Record<PlanTier, number> = {
    [PlanTier.STARTER]: 1,
    [PlanTier.PROFESSIONAL]: 2,
    [PlanTier.ENTERPRISE]: 3,
  };

  const { data: sub } = useQuery({
    queryKey: ['subscription'],
    queryFn: async () => {
      const res = await api.get<SubscriptionResponse>('/billing/subscription');
      return res.data.data;
    },
  });

  const subscribeMutation = useMutation({
    mutationFn: async (tier: PlanTier) => {
      setLoading(tier);
      const res = await api.post<CheckoutResponse>('/billing/subscribe', { tier });
      return res.data.data;
    },
    onSuccess: async (data) => {
      try {
        await loadRazorpayCheckout();

        if (!('Razorpay' in window)) {
          throw new Error('Razorpay SDK unavailable');
        }

        const options = {
          key: data.keyId,
          subscription_id: data.subscriptionId,
          name: 'Flareo',
          description: `${data.tier} Plan`,
          handler: () => {
            window.location.reload();
          },
        };

        // @ts-expect-error Razorpay global loaded from CDN
        const rzp = new window.Razorpay(options);
        rzp.open();
      } catch {
        setError('Failed to load secure checkout. Please try again.');
      } finally {
        setLoading(null);
      }
    },
    onError: (err: unknown) => {
      setLoading(null);
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to start checkout. Please try again.';
      setError(msg);
    },
  });

  const currency = organization?.currency ?? 'INR';
  const paymentActivated = Boolean(sub?.currentPeriodStart && sub?.currentPeriodEnd);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Billing & Plan</h1>
        <p className="text-gray-500 mt-1">Manage your Flareo subscription</p>
      </div>

      {error && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium bg-red-50 border border-red-200 text-red-800">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-4 opacity-60 hover:opacity-100">✕</button>
        </div>
      )}

      {/* Current plan */}
      {sub && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-blue-500" />
            <p className="font-semibold text-blue-900">
              Current Plan: {sub.tier} ({sub.status})
            </p>
          </div>
          <p className="text-sm text-blue-700 mt-1">
            {sub.cloudAccountLimit === -1 ? 'Unlimited' : sub.cloudAccountLimit} cloud accounts ·{' '}
            {sub.seats === 9999 ? 'Unlimited' : sub.seats} seats
            {sub.currentPeriodEnd && ` · Renews ${new Date(sub.currentPeriodEnd).toLocaleDateString()}`}
          </p>
        </div>
      )}

      {/* Plan cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Object.values(PlanTier).map((tier) => {
          const plan = PLAN_CONFIGS[tier];
          const isCurrent = sub?.tier === tier;
          const currentTier = (sub?.tier as PlanTier | undefined) ?? undefined;
          const isUpgrade = currentTier ? tierRank[tier] > tierRank[currentTier] : false;
          const isDowngrade = currentTier ? tierRank[tier] < tierRank[currentTier] : false;
          const isLateralSwitch = Boolean(currentTier) && !isUpgrade && !isDowngrade && !isCurrent;
          const canChangePendingSubscription = Boolean(currentTier) && !paymentActivated;
          const isSelfServeAllowed = !currentTier || isUpgrade || canChangePendingSubscription;
          const actionLabel = !currentTier
            ? `Subscribe to ${plan.name}`
            : isUpgrade
              ? `Upgrade to ${plan.name}`
              : isDowngrade
                ? canChangePendingSubscription
                  ? `Downgrade to ${plan.name}`
                  : 'Contact support to downgrade'
                : canChangePendingSubscription
                  ? `Switch to ${plan.name}`
                  : 'Contact support to switch';

          return (
            <div
              key={tier}
              className={`bg-white border-2 rounded-lg p-6 ${isCurrent ? 'border-blue-500' : 'border-gray-200'}`}
            >
              {isCurrent && (
                <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full mb-3 inline-block">
                  Current Plan
                </span>
              )}
              <h3 className="text-lg font-bold text-gray-900">{plan.name}</h3>
              <p className="text-3xl font-bold text-gray-900 mt-2">
                {formatCurrency(plan.priceInr, 'INR')}
                <span className="text-base font-normal text-gray-500">/mo</span>
              </p>

              <ul className="mt-4 space-y-2">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gray-600">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>

              <button
                onClick={() => {
                  if (!isSelfServeAllowed) {
                    setError('Downgrades and plan switches are handled by support after billing activation. Contact sales@flareo.in.');
                    return;
                  }
                  subscribeMutation.mutate(tier);
                }}
                disabled={isCurrent || loading === tier || !isSelfServeAllowed}
                className={`mt-6 w-full py-2 rounded-md text-sm font-medium transition-colors ${
                  isCurrent || !isSelfServeAllowed
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50'
                }`}
              >
                {loading === tier
                  ? 'Processing...'
                  : isCurrent
                    ? 'Current Plan'
                    : isLateralSwitch
                      ? 'Contact support to switch'
                      : actionLabel}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
