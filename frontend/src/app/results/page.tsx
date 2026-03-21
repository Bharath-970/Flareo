'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { motion, useInView } from 'framer-motion';
import { ArrowRight, ShieldCheck, RotateCcw, ScrollText, Lock, DatabaseZap, Zap } from 'lucide-react';

function FadeUp({ children, delay = 0, className = '' }: {
  children: React.ReactNode; delay?: number; className?: string;
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 28 }} animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, delay, ease: [0.25, 0.46, 0.45, 0.94] }} className={className}>
      {children}
    </motion.div>
  );
}

function ConfidenceBar({ pct, color, delay }: { pct: number; color: string; delay: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-20px' });
  return (
    <div ref={ref} className="h-1.5 bg-stone-200 rounded-full overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={inView ? { width: `${pct}%` } : { width: 0 }}
        transition={{ duration: 0.7, delay, ease: 'easeOut' }}
        className={`h-full rounded-full ${color}`}
      />
    </div>
  );
}

const STATS = [
  {
    value: '32%',
    label: 'Average reduction in cloud spend in the first 90 days',
    color: 'text-blue-600',
    border: 'border-blue-100',
    bg: 'bg-blue-50',
  },
  {
    value: '4.2h',
    label: 'Average time from connect to first recommendation',
    color: 'text-violet-600',
    border: 'border-violet-100',
    bg: 'bg-violet-50',
  },
  {
    value: '$0',
    label: 'Cost of mistakes — every automated action is reversible by default',
    color: 'text-green-600',
    border: 'border-green-100',
    bg: 'bg-green-50',
  },
];

const WHY_MISSED = [
  {
    num: '1',
    title: 'Your cloud provider profits from your waste',
    body: 'AWS, GCP, and Azure have no incentive to tell you that EC2 instance is idle. Flareo has the opposite incentive — it only wins when you save.',
  },
  {
    num: '2',
    title: 'The data exists. You just can\'t see it easily.',
    body: 'Cloud providers surface raw spend. Flareo correlates spend with utilization, idleness, and reservation gaps to find the actual cause.',
  },
  {
    num: '3',
    title: 'Manual reviews don\'t scale.',
    body: 'One person reviewing one account takes 2 hours. Flareo does it continuously, across every account, in the background.',
  },
];

const WASTE_CATEGORIES = [
  { title: 'Idle EC2 instances', description: 'Stopped or near-zero CPU for 7+ days', cls: 'border-blue-100 bg-blue-50', badge: 'bg-blue-100 text-blue-700' },
  { title: 'Forgotten RDS databases', description: 'Running but never queried', cls: 'border-red-100 bg-red-50', badge: 'bg-red-100 text-red-700' },
  { title: 'Over-provisioned instances', description: 'M5.4xlarge doing M5.large work', cls: 'border-amber-100 bg-amber-50', badge: 'bg-amber-100 text-amber-700' },
  { title: 'Reserved instance gaps', description: 'On-demand pricing where Reserved would cost 40% less', cls: 'border-violet-100 bg-violet-50', badge: 'bg-violet-100 text-violet-700' },
  { title: 'Orphaned storage', description: 'EBS volumes and S3 buckets with zero access in 30 days', cls: 'border-orange-100 bg-orange-50', badge: 'bg-orange-100 text-orange-700' },
  { title: 'Dev environments left on', description: 'The Friday afternoon mistake', cls: 'border-green-100 bg-green-50', badge: 'bg-green-100 text-green-700' },
];

const CONFIDENCE_BANDS = [
  { range: '90–100', label: 'Multiple strong signals', detail: 'Idle 14+ days, zero CPU, zero traffic', pct: 100, barColor: 'bg-green-500', bg: 'bg-green-50 border-green-200', textColor: 'text-green-700' },
  { range: '70–89',  label: 'Strong signal',           detail: 'Idle 7+ days, CPU < 2%',              pct: 80,  barColor: 'bg-blue-500',  bg: 'bg-blue-50 border-blue-200',  textColor: 'text-blue-700'  },
  { range: '60–69',  label: 'Moderate signal',          detail: 'Idle 3+ days, usage spike-free',       pct: 60,  barColor: 'bg-amber-500', bg: 'bg-amber-50 border-amber-200', textColor: 'text-amber-700' },
  { range: 'Below 60', label: 'Filtered out',           detail: 'Never shown to you',                  pct: 40,  barColor: 'bg-stone-300', bg: 'bg-stone-50 border-stone-200', textColor: 'text-stone-500' },
];

const TRUST_SIGNALS = [
  { icon: ShieldCheck, label: 'Read-only access by default' },
  { icon: RotateCcw, label: 'Every action reversible' },
  { icon: ScrollText, label: 'Full audit log' },
  { icon: Lock, label: 'AES-256 encrypted credentials' },
  { icon: DatabaseZap, label: 'No application data leaves your account' },
];

export default function ResultsPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF7] relative">
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] opacity-70" />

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
          <Link href="/register" className="inline-flex items-center gap-1.5 bg-stone-900 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-stone-700 transition-colors">
            Get started <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </nav>

      <main className="relative z-10 max-w-5xl mx-auto px-6 pb-32">
        {/* Hero */}
        <FadeUp className="text-center pt-16 pb-16">
          <span className="inline-block text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full mb-6 tracking-wide uppercase">
            Why Flareo actually works
          </span>
          <h1 className="text-5xl sm:text-6xl font-bold text-stone-900 tracking-tight leading-[1.08] mb-5">
            Cloud waste is real.<br />
            <span className="text-blue-600">The math doesn't lie.</span>
          </h1>
          <p className="text-xl text-stone-500 leading-relaxed max-w-2xl mx-auto">
            Here's why Flareo consistently finds savings that billing dashboards miss.
          </p>
        </FadeUp>

        {/* Stats */}
        <div className="grid sm:grid-cols-3 gap-5 mb-24">
          {STATS.map((s, i) => (
            <FadeUp key={s.value} delay={i * 0.07}>
              <div className={`border rounded-2xl p-8 shadow-sm text-center h-full ${s.bg} ${s.border}`}>
                <div className={`text-6xl font-black mb-3 ${s.color}`}>{s.value}</div>
                <p className="text-stone-600 text-sm leading-relaxed">{s.label}</p>
              </div>
            </FadeUp>
          ))}
        </div>

        {/* Why billing dashboards miss it */}
        <FadeUp className="text-center mb-10">
          <h2 className="text-3xl font-bold text-stone-900 mb-2">Why billing dashboards miss it</h2>
          <p className="text-stone-500 max-w-xl mx-auto">
            The tools your cloud provider gives you were not built to help you spend less.
          </p>
        </FadeUp>
        <div className="grid sm:grid-cols-3 gap-5 mb-24">
          {WHY_MISSED.map((w, i) => (
            <FadeUp key={w.title} delay={i * 0.07}>
              <div className="bg-white border border-stone-200 rounded-2xl p-7 shadow-sm h-full">
                <div className="w-8 h-8 rounded-lg bg-stone-100 flex items-center justify-center mb-5">
                  <span className="text-stone-500 font-bold text-xs">{w.num}</span>
                </div>
                <h3 className="font-semibold text-stone-900 mb-3 leading-snug">{w.title}</h3>
                <p className="text-stone-500 text-sm leading-relaxed">{w.body}</p>
              </div>
            </FadeUp>
          ))}
        </div>

        {/* Waste categories */}
        <FadeUp className="text-center mb-10">
          <h2 className="text-3xl font-bold text-stone-900 mb-2">What Flareo actually catches</h2>
          <p className="text-stone-500 max-w-xl mx-auto">
            Six categories of waste that show up in nearly every cloud account we analyze.
          </p>
        </FadeUp>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-24">
          {WASTE_CATEGORIES.map((w, i) => (
            <FadeUp key={w.title} delay={i * 0.05}>
              <div className={`border rounded-2xl p-6 shadow-sm h-full bg-white ${w.cls.split(' ')[0]}`}>
                <span className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full mb-3 ${w.badge}`}>
                  {w.title}
                </span>
                <p className="text-stone-600 text-sm leading-relaxed">{w.description}</p>
              </div>
            </FadeUp>
          ))}
        </div>

        {/* Confidence score */}
        <FadeUp className="mb-24">
          <div className="bg-white border border-stone-200 rounded-3xl p-10 shadow-sm max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-stone-900 mb-3">How the confidence score works</h2>
            <p className="text-stone-500 text-sm leading-relaxed mb-8 max-w-xl">
              Every recommendation comes with a confidence score (0–100). Higher confidence = stronger evidence.
              Flareo filters out anything below 60 — you only see actions worth taking.
            </p>
            <div className="space-y-4">
              {CONFIDENCE_BANDS.map((band, i) => (
                <div key={band.range} className={`border rounded-xl p-5 ${band.bg}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`font-semibold text-sm ${band.textColor}`}>{band.range}</span>
                    <span className="text-xs text-stone-500">{band.label}</span>
                  </div>
                  <ConfidenceBar pct={band.pct} color={band.barColor} delay={i * 0.1} />
                  <p className="text-xs text-stone-500 mt-2">{band.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </FadeUp>

        {/* Trust signals */}
        <FadeUp className="text-center mb-10">
          <h2 className="text-2xl font-bold text-stone-900">Built to be trusted</h2>
        </FadeUp>
        <FadeUp delay={0.06} className="flex flex-wrap justify-center gap-3 mb-24">
          {TRUST_SIGNALS.map((t) => {
            const Icon = t.icon;
            return (
              <div key={t.label} className="flex items-center gap-2.5 bg-white border border-stone-200 rounded-full px-5 py-2.5 shadow-sm text-sm text-stone-700">
                <Icon className="h-[15px] w-[15px] text-blue-500 shrink-0" />
                {t.label}
              </div>
            );
          })}
        </FadeUp>

        {/* CTA */}
        <FadeUp>
          <div className="bg-blue-600 rounded-3xl p-12 shadow-lg text-center">
            <h2 className="text-3xl font-bold text-white mb-3">See it on your own infrastructure.</h2>
            <p className="text-blue-200 mb-8">Connect your first account in 2 minutes. Your first recommendations in under an hour.</p>
            <Link href="/register" className="inline-flex items-center gap-2 bg-white text-blue-600 hover:bg-blue-50 font-semibold px-7 py-3 rounded-xl transition-colors shadow-sm">
              Get started free <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </FadeUp>
      </main>
    </div>
  );
}
