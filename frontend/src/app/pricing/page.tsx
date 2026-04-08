'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { motion, useInView } from 'framer-motion';
import { Zap, Check, ArrowRight, X } from 'lucide-react';
import { PLAN_CONFIGS, PlanTier } from '@flareo/shared';

function FadeUp({ children, delay = 0, className = '' }: {
  children: React.ReactNode; delay?: number; className?: string;
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const PLAN_ORDER = [PlanTier.STARTER, PlanTier.PROFESSIONAL, PlanTier.ENTERPRISE];

const ALL_FEATURES = [
  { label: 'Cloud accounts', starter: '3', professional: '10', enterprise: 'Unlimited' },
  { label: 'Team seats', starter: '5', professional: '20', enterprise: 'Unlimited' },
  { label: 'Cost sync frequency', starter: 'Daily', professional: 'Hourly', enterprise: 'Real-time' },
  { label: 'Analytics & dashboard', starter: 'Basic', professional: 'Advanced', enterprise: 'Full suite' },
  { label: 'Anomaly detection', starter: true, professional: true, enterprise: true },
  { label: 'AI cost recommendations', starter: 'Basic', professional: 'Full', enterprise: 'Full' },
  { label: 'Autonomous actions', starter: false, professional: true, enterprise: true },
  { label: 'Budget management', starter: true, professional: true, enterprise: true },
  { label: 'Cost forecasting', starter: false, professional: true, enterprise: true },
  { label: 'Email alerts', starter: true, professional: true, enterprise: true },
  { label: 'Slack alerts', starter: false, professional: true, enterprise: true },
  { label: 'Custom alert rules', starter: false, professional: false, enterprise: true },
  { label: 'CSV export', starter: true, professional: true, enterprise: true },
  { label: 'PDF & XLSX reports', starter: false, professional: true, enterprise: true },
  { label: 'Audit logs', starter: '7 days · 300 rows', professional: '90 days + filters', enterprise: 'Unlimited + export/compliance' },
  { label: 'Cost allocation / chargeback', starter: true, professional: true, enterprise: true },
  { label: 'Custom integrations', starter: false, professional: false, enterprise: true },
  { label: 'Priority support', starter: false, professional: false, enterprise: true },
];

type FeatureValue = string | boolean;

function Cell({ value }: { value: FeatureValue }) {
  if (value === true) return <Check className="h-4 w-4 text-blue-600 mx-auto" />;
  if (value === false) return <X className="h-3.5 w-3.5 text-stone-300 mx-auto" />;
  return <span className="text-stone-700 text-sm">{value}</span>;
}

function formatPrice(paise: number) {
  return `₹${(paise).toLocaleString('en-IN')}`;
}

export default function PricingPage() {
  const professional = PLAN_CONFIGS[PlanTier.PROFESSIONAL];

  return (
    <div className="relative min-h-screen bg-[#FAFAF7]">
      {/* Dot grid background */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70" />

      {/* Navbar */}
      <nav className="relative z-10 max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center">
            <Zap className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight text-stone-900">Flareo</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/login" className="text-sm font-medium text-stone-600 hover:text-stone-900 transition-colors">
            Sign in
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 bg-stone-900 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-stone-700 transition-colors"
          >
            Get started <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </nav>

      <main className="relative z-10 max-w-6xl mx-auto px-6 pb-32">

        {/* Hero */}
        <FadeUp className="text-center pt-16 pb-12">
          <span className="inline-block text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full mb-5 tracking-wide uppercase">
            Simple pricing
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight leading-tight">
            Pay for what you use.<br />
            <span className="text-blue-600">Save 10× more.</span>
          </h1>
          <p className="mt-4 text-lg text-stone-500 max-w-xl mx-auto">
            One flat monthly fee. No per-seat surprises. Cancel anytime.
          </p>
        </FadeUp>

        {/* Plan cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-20">
          {PLAN_ORDER.map((tier, i) => {
            const plan = PLAN_CONFIGS[tier];
            const isPro = tier === PlanTier.PROFESSIONAL;
            return (
              <FadeUp key={tier} delay={i * 0.08}>
                <div
                  className={`relative flex flex-col rounded-2xl p-7 h-full ${
                    isPro
                      ? 'bg-blue-600 text-white shadow-2xl shadow-blue-600/25 ring-0'
                      : 'bg-white border border-stone-200/80 shadow-sm'
                  }`}
                >
                  {tier === PlanTier.STARTER && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-green-600 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider whitespace-nowrap">
                      2 months free
                    </span>
                  )}
                  {isPro && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-stone-900 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider whitespace-nowrap">
                      Most popular · 1 month free
                    </span>
                  )}

                  <div className="mb-6">
                    <h3 className={`text-sm font-semibold uppercase tracking-widest mb-3 ${isPro ? 'text-blue-200' : 'text-stone-400'}`}>
                      {plan.name}
                    </h3>
                    <div className="flex items-end gap-1">
                      <span className={`text-4xl font-bold ${isPro ? 'text-white' : 'text-stone-900'}`}>
                        {formatPrice(plan.priceInr)}
                      </span>
                      <span className={`text-sm mb-1.5 ${isPro ? 'text-blue-200' : 'text-stone-400'}`}>/mo</span>
                    </div>
                    <p className={`text-xs mt-1 ${isPro ? 'text-blue-200' : 'text-stone-400'}`}>
                      Billed monthly · GST extra
                    </p>
                  </div>

                  <ul className="space-y-2.5 flex-1 mb-8">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check className={`h-4 w-4 mt-0.5 shrink-0 ${isPro ? 'text-blue-200' : 'text-blue-600'}`} />
                        <span className={`text-sm ${isPro ? 'text-blue-50' : 'text-stone-600'}`}>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/register"
                    className={`block text-center text-sm font-semibold py-3 rounded-xl transition-colors ${
                      isPro
                        ? 'bg-white text-blue-600 hover:bg-blue-50'
                        : 'bg-stone-900 text-white hover:bg-stone-700'
                    }`}
                  >
                    {tier === PlanTier.ENTERPRISE ? 'Contact sales' : 'Get started'}
                  </Link>
                </div>
              </FadeUp>
            );
          })}
        </div>

        {/* Comparison table */}
        <FadeUp>
          <h2 className="text-2xl font-bold text-stone-900 text-center mb-8">Compare plans</h2>
          <div className="bg-white border border-stone-200/80 rounded-2xl overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100">
                  <th className="text-left px-6 py-4 text-stone-500 font-medium w-2/5">Feature</th>
                  {PLAN_ORDER.map((tier) => (
                    <th
                      key={tier}
                      className={`text-center px-4 py-4 font-semibold w-1/5 ${
                        tier === PlanTier.PROFESSIONAL ? 'text-blue-600 bg-blue-50/60' : 'text-stone-800'
                      }`}
                    >
                      {PLAN_CONFIGS[tier].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ALL_FEATURES.map((row, i) => (
                  <tr key={row.label} className={i % 2 === 0 ? 'bg-stone-50/40' : ''}>
                    <td className="px-6 py-3 text-stone-600">{row.label}</td>
                    <td className="px-4 py-3 text-center"><Cell value={row.starter} /></td>
                    <td className={`px-4 py-3 text-center ${PlanTier.PROFESSIONAL ? 'bg-blue-50/40' : ''}`}>
                      <Cell value={row.professional} />
                    </td>
                    <td className="px-4 py-3 text-center"><Cell value={row.enterprise} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FadeUp>

        {/* FAQ */}
        <FadeUp className="mt-20">
          <h2 className="text-2xl font-bold text-stone-900 text-center mb-10">Common questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {[
              {
                q: 'Can I change plans later?',
                a: 'Yes — upgrade or downgrade any time. Upgrades take effect immediately; downgrades apply at the next billing cycle.',
              },
              {
                q: 'What payment methods are accepted?',
                a: 'All major Indian payment methods via Razorpay: UPI, credit/debit cards, net banking, and wallets.',
              },
              {
                q: 'Are my cloud credentials safe?',
                a: 'Yes. Credentials are encrypted at rest with AES-256-GCM. Read-only IAM permissions are all we need — we never execute anything without your approval.',
              },
              {
                q: 'What cloud providers are supported?',
                a: 'AWS, Google Cloud, Azure, and DigitalOcean — with more on the way.',
              },
              {
                q: 'Is there a free trial?',
                a: 'We offer a 14-day free trial on the Professional plan — no credit card required.',
              },
              {
                q: 'What is the Enterprise plan?',
                a: 'Enterprise is for teams with 10+ cloud accounts, custom alert rules, unlimited audit retention with export/compliance, dedicated support, and custom integrations. Contact sales@flareo.in for a custom quote.',
              },
            ].map(({ q, a }) => (
              <div key={q} className="bg-white border border-stone-200/80 rounded-xl p-6 shadow-sm">
                <p className="font-semibold text-stone-900 mb-2">{q}</p>
                <p className="text-stone-500 text-sm leading-relaxed">{a}</p>
              </div>
            ))}
          </div>
        </FadeUp>

        {/* CTA */}
        <FadeUp className="mt-20 text-center">
          <div className="bg-stone-900 rounded-3xl px-8 py-14 max-w-3xl mx-auto">
            <h2 className="text-3xl font-bold text-white mb-3">
              Start saving today
            </h2>
            <p className="text-stone-400 mb-8 max-w-md mx-auto">
              Connect your first cloud account in under 2 minutes.
              The average Flareo customer cuts 23% of their cloud bill in the first month.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 bg-blue-600 text-white font-semibold px-7 py-3 rounded-xl hover:bg-blue-500 transition-colors"
              >
                Get started free <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="mailto:sales@flareo.in"
                className="inline-flex items-center gap-2 bg-white/10 text-white font-semibold px-7 py-3 rounded-xl hover:bg-white/20 transition-colors"
              >
                Talk to sales
              </Link>
            </div>
            <p className="mt-5 text-stone-500 text-xs">
              Starter: 1 month free, then {formatPrice(PLAN_CONFIGS[PlanTier.STARTER].priceInr)}/mo · Cancel anytime
            </p>
          </div>
        </FadeUp>

      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-stone-200 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-stone-400">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded bg-blue-600 flex items-center justify-center">
              <Zap className="h-2.5 w-2.5 text-white" />
            </div>
            <span className="font-semibold text-stone-600">Flareo</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-stone-600 transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-stone-600 transition-colors">Terms</Link>
            <Link href="/contact" className="hover:text-stone-600 transition-colors">Contact</Link>
          </div>
          <p>© {new Date().getFullYear()} Flareo. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
