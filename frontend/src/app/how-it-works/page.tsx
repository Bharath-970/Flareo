'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { motion, useInView } from 'framer-motion';
import { Cloud, Search, FileText, CheckCircle, TrendingDown, ArrowRight, Zap } from 'lucide-react';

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

const STEPS = [
  {
    number: '01',
    title: 'Connect your cloud account',
    description: '2 minutes. Read-only IAM role. Flareo never touches your infrastructure without explicit approval. We request the minimum permissions needed — nothing more.',
    icon: Cloud,
    numberColor: 'text-blue-100',
    iconBg: 'bg-blue-50 border-blue-100',
    iconColor: 'text-blue-600',
  },
  {
    number: '02',
    title: 'Flareo scans for waste',
    description: 'Our engine analyzes idle EC2 instances, Azure VMs, GCP Compute, Droplets, unused S3 buckets, orphaned EBS/GCS disks, over-provisioned RDS instances, and reserved instance gaps — across every account, continuously.',
    icon: Search,
    numberColor: 'text-violet-100',
    iconBg: 'bg-violet-50 border-violet-100',
    iconColor: 'text-violet-600',
  },
  {
    number: '03',
    title: 'You see exactly what\'s wrong',
    description: 'Every recommendation comes with evidence — resource ID, last-seen activity, daily waste amount, and a confidence score. No guesses. No vague suggestions.',
    icon: FileText,
    numberColor: 'text-amber-100',
    iconBg: 'bg-amber-50 border-amber-100',
    iconColor: 'text-amber-600',
  },
  {
    number: '04',
    title: 'Approve once. Flareo executes.',
    description: 'Click approve on a recommendation and Flareo runs the action immediately. Or set Autopilot to handle routine cleanup automatically — with a daily limit so it never runs away.',
    icon: CheckCircle,
    numberColor: 'text-green-100',
    iconBg: 'bg-green-50 border-green-100',
    iconColor: 'text-green-600',
  },
  {
    number: '05',
    title: 'Watch savings compound',
    description: 'Your dashboard tracks every dollar recovered. Every action is logged, audited, and reversible where possible (irreversible actions are clearly marked). The longer Flareo runs, the smarter it gets.',
    icon: TrendingDown,
    numberColor: 'text-rose-100',
    iconBg: 'bg-rose-50 border-rose-100',
    iconColor: 'text-rose-600',
  },
];

const FAQS = [
  {
    q: 'Is it safe?',
    a: 'Flareo never acts without evidence. Read-only by default. Actions are reversible wherever possible and fully auditable. You\'re always in control.',
  },
  {
    q: 'How long does setup take?',
    a: 'Under 10 minutes. Connect an AWS account, and your first recommendations appear within the hour.',
  },
  {
    q: 'What if something goes wrong?',
    a: 'Many actions can be rolled back with one click. Irreversible actions (like storage deletion) are clearly marked and require explicit confirmation.',
  },
];

export default function HowItWorksPage() {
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

      <main className="relative z-10 max-w-4xl mx-auto px-6 pb-32">
        {/* Hero */}
        <FadeUp className="text-center pt-16 pb-16">
          <span className="inline-block text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full mb-6 tracking-wide uppercase">
            From connected to saving in under 10 minutes
          </span>
          <h1 className="text-5xl sm:text-6xl font-bold text-stone-900 tracking-tight leading-[1.08] mb-5">
            Stop guessing.<br />
            <span className="text-blue-600">Start saving.</span>
          </h1>
          <p className="text-xl text-stone-500 leading-relaxed max-w-2xl mx-auto">
            Flareo finds what your cloud provider doesn't tell you — then fixes it automatically.
          </p>
        </FadeUp>

        {/* Steps */}
        <div className="space-y-5 mb-24">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <FadeUp key={step.number} delay={i * 0.07}>
                <div className="bg-white border border-stone-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow flex gap-8 items-start">
                  <span className={`text-8xl font-black leading-none select-none hidden sm:block shrink-0 ${step.numberColor}`}>
                    {step.number}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-3">
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${step.iconBg}`}>
                        <Icon className={`h-[18px] w-[18px] ${step.iconColor}`} />
                      </div>
                      <h3 className="text-xl font-semibold text-stone-900">{step.title}</h3>
                    </div>
                    <p className="text-stone-500 leading-relaxed">{step.description}</p>
                  </div>
                </div>
              </FadeUp>
            );
          })}
        </div>

        {/* FAQ */}
        <FadeUp>
          <h2 className="text-2xl font-bold text-stone-900 text-center mb-8">Common questions</h2>
        </FadeUp>
        <div className="grid sm:grid-cols-3 gap-5 mb-24">
          {FAQS.map((faq, i) => (
            <FadeUp key={faq.q} delay={i * 0.08}>
              <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm h-full">
                <p className="font-semibold text-stone-900 mb-3">{faq.q}</p>
                <p className="text-stone-500 text-sm leading-relaxed">{faq.a}</p>
              </div>
            </FadeUp>
          ))}
        </div>

        {/* CTA */}
        <FadeUp>
          <div className="bg-blue-600 rounded-3xl p-12 shadow-lg text-center">
            <h2 className="text-3xl font-bold text-white mb-3">Ready to see your waste?</h2>
            <p className="text-blue-200 mb-8">Connect your first cloud account in 2 minutes. No credit card required.</p>
            <Link href="/register" className="inline-flex items-center gap-2 bg-white text-blue-600 hover:bg-blue-50 font-semibold px-7 py-3 rounded-xl transition-colors shadow-sm">
              Get started free <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </FadeUp>
      </main>
    </div>
  );
}
