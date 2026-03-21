'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { motion, useInView } from 'framer-motion';
import { ArrowRight, CheckCircle2, Zap } from 'lucide-react';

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

const CASES = [
  {
    label: 'Startup CTO',
    pain: '"We\'re spending $12k/month on AWS. I have no idea where it goes."',
    description:
      "You're shipping fast. No one's watching the bill. By the time someone notices, there are 6 idle EC2s, 3 forgotten RDS instances, and a dozen S3 buckets nobody remembers creating. Flareo finds all of it in the first scan.",
    bullets: [
      'Idle resource detection across all accounts',
      'First recommendations in under an hour',
      'Autopilot handles routine cleanup so you don\'t have to',
    ],
    flip: false,
    badge: 'bg-blue-100 text-blue-700',
    accentBg: 'bg-blue-50',
    accentBorder: 'border-blue-200',
    quoteColor: 'text-blue-900',
    iconColor: 'text-blue-500',
  },
  {
    label: 'Engineering Team',
    pain: '"Someone left a GPU instance running for 6 weeks."',
    description:
      "Engineers move fast and forget to clean up. Development environments spin up and never come down. Test clusters idle at $800/month. Flareo flags it automatically and can shut it down — with your approval or on autopilot.",
    bullets: [
      'Idle detection with evidence (last CPU spike, last network packet)',
      'Protected resources so production is never touched',
      'Daily limit so automation never runs away',
    ],
    flip: true,
    badge: 'bg-green-100 text-green-700',
    accentBg: 'bg-green-50',
    accentBorder: 'border-green-200',
    quoteColor: 'text-green-900',
    iconColor: 'text-green-500',
  },
  {
    label: 'Finance / FinOps Team',
    pain: '"The cloud bill is different every month. I can\'t forecast it."',
    description:
      "Cloud costs are a black box. You see the total, not the why. Flareo gives you cost attribution by account, service, and team — plus anomaly detection that flags when something suddenly spikes.",
    bullets: [
      'Budget guardrails with real-time alerts',
      'Spend breakdown by provider, service, and account',
      'Anomaly detection that fires before month-end surprises',
    ],
    flip: false,
    badge: 'bg-violet-100 text-violet-700',
    accentBg: 'bg-violet-50',
    accentBorder: 'border-violet-200',
    quoteColor: 'text-violet-900',
    iconColor: 'text-violet-500',
  },
  {
    label: 'Scale-up / Platform Team',
    pain: '"We have 14 AWS accounts. Nobody has full visibility."',
    description:
      "At scale, cloud waste hides in the gaps — between teams, between accounts, between regions. Flareo connects all accounts into a single dashboard and runs recommendations across everything simultaneously.",
    bullets: [
      'Multi-account, multi-cloud in one dashboard',
      'Role-based access (engineers see their accounts, finance sees all)',
      'Audit log for every action across every account',
    ],
    flip: true,
    badge: 'bg-orange-100 text-orange-700',
    accentBg: 'bg-orange-50',
    accentBorder: 'border-orange-200',
    quoteColor: 'text-orange-900',
    iconColor: 'text-orange-500',
  },
];

export default function UseCasesPage() {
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
            Built for every team that touches cloud spend
          </span>
          <h1 className="text-5xl sm:text-6xl font-bold text-stone-900 tracking-tight leading-[1.08] mb-5">
            We've seen every version<br />
            <span className="text-blue-600">of this problem.</span>
          </h1>
          <p className="text-xl text-stone-500 leading-relaxed max-w-2xl mx-auto">
            Cloud waste looks different depending on who you are. Here's how Flareo helps each team.
          </p>
        </FadeUp>

        {/* Use case cards */}
        <div className="space-y-8 mb-24">
          {CASES.map((c, i) => (
            <FadeUp key={c.label} delay={i * 0.06}>
              <div className={`bg-white border ${c.accentBorder} rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-shadow`}>
                <div className={`flex flex-col ${c.flip ? 'lg:flex-row-reverse' : 'lg:flex-row'}`}>
                  {/* Accent panel */}
                  <div className={`${c.accentBg} lg:w-2/5 p-10 flex flex-col justify-center border-b lg:border-b-0 ${c.flip ? 'lg:border-l' : 'lg:border-r'} ${c.accentBorder}`}>
                    <span className={`inline-block self-start text-xs font-semibold px-3 py-1 rounded-full mb-6 ${c.badge}`}>
                      {c.label}
                    </span>
                    <blockquote className={`text-xl font-semibold leading-snug ${c.quoteColor}`}>
                      {c.pain}
                    </blockquote>
                  </div>

                  {/* Content panel */}
                  <div className="lg:w-3/5 p-10 flex flex-col justify-center">
                    <p className="text-stone-600 leading-relaxed mb-7">{c.description}</p>
                    <ul className="space-y-3">
                      {c.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-3">
                          <CheckCircle2 className={`h-[17px] w-[17px] shrink-0 mt-0.5 ${c.iconColor}`} />
                          <span className="text-stone-700 text-sm leading-relaxed">{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </FadeUp>
          ))}
        </div>

        {/* CTA */}
        <FadeUp>
          <div className="bg-stone-900 rounded-3xl p-12 shadow-lg text-center">
            <h2 className="text-3xl font-bold text-white mb-3">Which one are you?</h2>
            <p className="text-stone-400 mb-8">
              It doesn't matter. Flareo adapts to your team, your accounts, and your workflow.
            </p>
            <Link href="/register" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-7 py-3 rounded-xl transition-colors shadow-sm">
              Start for free <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </FadeUp>
      </main>
    </div>
  );
}
