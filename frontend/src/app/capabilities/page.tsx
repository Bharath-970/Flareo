'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, useInView } from 'framer-motion';
import {
  Server, Database, HardDrive, Cloud, Shield, Clock,
  CheckCircle, AlertTriangle, Zap, RotateCcw, FileText,
  ArrowRight,
} from 'lucide-react';

// ── Shared fade-up (local only, not imported from elsewhere) ──────────────────
function FadeUp({ children, delay = 0, className = '' }: {
  children: React.ReactNode; delay?: number; className?: string;
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-50px' });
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

// ── Animation 7: Typewriter ───────────────────────────────────────────────────
function Typewriter({ text, startWhen }: { text: string; startWhen: boolean }) {
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    if (!startWhen) return;
    setDisplayed('');
    let i = 0;
    const id = setInterval(() => {
      i++;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, 45);
    return () => clearInterval(id);
  }, [startWhen, text]);

  return (
    <span className="font-mono text-sm text-blue-700 dark:text-blue-300">
      {displayed}
      {displayed.length < text.length && startWhen && (
        <span className="opacity-60">|</span>
      )}
    </span>
  );
}

// ── Action card data ──────────────────────────────────────────────────────────
interface ActionCard {
  icon: React.ElementType;
  name: string;
  description: string;
  reversible: boolean;
  trigger: string;
}

interface ProviderSection {
  name: string;
  shortName: string;
  theme: {
    sectionBg: string;
    headerText: string;
    borderColor: string;
    badgeReversible: string;
    badgeIrreversible: string;
    iconBg: string;
    iconColor: string;
    lineColor: string;
  };
  actions: ActionCard[];
}

const PROVIDERS: ProviderSection[] = [
  {
    name: 'Amazon Web Services',
    shortName: 'AWS',
    theme: {
      sectionBg: 'bg-orange-50/60 dark:bg-orange-950/10',
      headerText: 'text-orange-700 dark:text-orange-400',
      borderColor: 'border-orange-200 dark:border-orange-900/40',
      badgeReversible: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      badgeIrreversible: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      iconBg: 'bg-orange-100 dark:bg-orange-900/30',
      iconColor: 'text-orange-600 dark:text-orange-400',
      lineColor: 'bg-orange-400',
    },
    actions: [
      {
        icon: Server,
        name: 'Stop EC2 Instance',
        description: 'Stops idle compute — billing pauses instantly. AWS keeps the volume; the instance restarts in seconds.',
        reversible: true,
        trigger: 'CPU < 1% for 14+ consecutive days',
      },
      {
        icon: Cloud,
        name: 'Release Elastic IP',
        description: 'Frees unattached IPs costing $0.005/hr each. Runs only when the IP has no association and no recent attachment history.',
        reversible: false,
        trigger: 'IP unattached with no recent history',
      },
      {
        icon: HardDrive,
        name: 'Delete EBS Volume',
        description: 'Removes detached volumes that were never reattached. Data is gone permanently — irreversible by design.',
        reversible: false,
        trigger: 'Detached and unused for 30+ days',
      },
      {
        icon: Database,
        name: 'Delete S3 Bucket',
        description: 'Purges all object versions and delete markers first, then removes the bucket. Requires zero GET/PUT requests for 90 days.',
        reversible: false,
        trigger: '0 requests logged for 90+ days',
      },
      {
        icon: Database,
        name: 'Downsize RDS Instance',
        description: 'Modifies the DB instance class (e.g. db.r5.2xlarge → db.r5.large) when the database is consistently under-utilised.',
        reversible: true,
        trigger: 'Avg connections < 5% of max for 21+ days',
      },
    ],
  },
  {
    name: 'Google Cloud Platform',
    shortName: 'GCP',
    theme: {
      sectionBg: 'bg-blue-50/60 dark:bg-blue-950/10',
      headerText: 'text-blue-700 dark:text-blue-400',
      borderColor: 'border-blue-200 dark:border-blue-900/40',
      badgeReversible: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      badgeIrreversible: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      iconBg: 'bg-blue-100 dark:bg-blue-900/30',
      iconColor: 'text-blue-600 dark:text-blue-400',
      lineColor: 'bg-blue-400',
    },
    actions: [
      {
        icon: Server,
        name: 'Stop Compute Instance',
        description: 'Stops the VM and pauses per-second billing. The disk and IP are preserved — start it back with one click.',
        reversible: true,
        trigger: 'CPU < 1% for 14+ consecutive days',
      },
      {
        icon: HardDrive,
        name: 'Delete Persistent Disk',
        description: 'Removes GCS persistent disks that are no longer attached to any instance and have had no snapshot activity.',
        reversible: false,
        trigger: 'Unattached and no snapshots for 30+ days',
      },
      {
        icon: Cloud,
        name: 'Release Static IP',
        description: 'Releases unused reserved external IP addresses so you stop paying for idle address reservations.',
        reversible: false,
        trigger: 'IP reserved but not attached',
      },
      {
        icon: HardDrive,
        name: 'Delete Snapshot',
        description: 'Deletes stale snapshots no longer tied to active restore plans, reducing snapshot storage spend.',
        reversible: false,
        trigger: 'Snapshot age and dependency checks pass',
      },
    ],
  },
  {
    name: 'Microsoft Azure',
    shortName: 'Azure',
    theme: {
      sectionBg: 'bg-sky-50/60 dark:bg-sky-950/10',
      headerText: 'text-sky-700 dark:text-sky-400',
      borderColor: 'border-sky-200 dark:border-sky-900/40',
      badgeReversible: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      badgeIrreversible: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      iconBg: 'bg-sky-100 dark:bg-sky-900/30',
      iconColor: 'text-sky-600 dark:text-sky-400',
      lineColor: 'bg-sky-400',
    },
    actions: [
      {
        icon: Server,
        name: 'Stop Virtual Machine',
        description: 'Deallocates the VM — Azure stops charging for compute immediately. The disk and public IP are preserved.',
        reversible: true,
        trigger: 'CPU < 1% for 14+ consecutive days',
      },
      {
        icon: HardDrive,
        name: 'Delete Managed Disk',
        description: 'Deletes unattached managed disks after a safety check confirms they are not mounted by any VM.',
        reversible: false,
        trigger: 'Unattached for 30+ days',
      },
      {
        icon: Server,
        name: 'Resize Virtual Machine',
        description: 'Moves oversized VMs to smaller SKUs based on sustained low usage. Original size is stored for rollback.',
        reversible: true,
        trigger: 'Low CPU and memory usage for 14+ days',
      },
    ],
  },
  {
    name: 'DigitalOcean',
    shortName: 'DigitalOcean',
    theme: {
      sectionBg: 'bg-teal-50/60 dark:bg-teal-950/10',
      headerText: 'text-teal-700 dark:text-teal-400',
      borderColor: 'border-teal-200 dark:border-teal-900/40',
      badgeReversible: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      badgeIrreversible: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      iconBg: 'bg-teal-100 dark:bg-teal-900/30',
      iconColor: 'text-teal-600 dark:text-teal-400',
      lineColor: 'bg-teal-400',
    },
    actions: [
      {
        icon: Server,
        name: 'Power Off Droplet',
        description: 'Powers off the droplet gracefully. DigitalOcean still bills for the reserved IP — but compute stops immediately.',
        reversible: true,
        trigger: 'CPU < 1% for 14+ consecutive days',
      },
      {
        icon: HardDrive,
        name: 'Delete Volume',
        description: 'Deletes orphaned block storage volumes not attached to any Droplet and not marked for retention.',
        reversible: false,
        trigger: 'Detached volume for 30+ days',
      },
      {
        icon: Server,
        name: 'Resize Droplet',
        description: 'Rightsizes over-provisioned Droplets to a smaller plan. Flareo stores the previous plan for rollback.',
        reversible: true,
        trigger: 'Persistent low utilization',
      },
    ],
  },
];

// ── Animation 5 + 1: Provider section with border draw + staggered cards ──────
function ProviderBlock({ provider }: { provider: ProviderSection }) {
  const sectionRef = useRef(null);
  const inView = useInView(sectionRef, { once: true, margin: '-60px' });
  const t = provider.theme;

  return (
    <div ref={sectionRef} className={`rounded-3xl border ${t.borderColor} ${t.sectionBg} p-6 md:p-8`}>
      {/* Animation 5: border line draws down, then header fades in */}
      <div className="flex items-center gap-4 mb-6">
        <div className="relative w-1 h-10 bg-stone-100 dark:bg-gray-800 rounded-full overflow-hidden flex-shrink-0">
          <motion.div
            className={`absolute inset-x-0 top-0 ${t.lineColor} rounded-full`}
            initial={{ scaleY: 0 }}
            animate={inView ? { scaleY: 1 } : {}}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            style={{ transformOrigin: 'top', height: '100%' }}
          />
        </div>
        <motion.div
          initial={{ opacity: 0, x: -12 }}
          animate={inView ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.4, delay: 0.3, ease: 'easeOut' }}
        >
          <p className={`text-xs font-bold uppercase tracking-widest ${t.headerText} mb-0.5`}>
            {provider.shortName}
          </p>
          <p className="text-sm text-stone-500 dark:text-gray-400">{provider.name}</p>
        </motion.div>
      </div>

      {/* Animation 1: staggered card reveal */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {provider.actions.map((action, i) => {
          const Icon = action.icon;
          return (
            <motion.div
              key={action.name}
              initial={{ opacity: 0, y: 28 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{
                duration: 0.5,
                delay: 0.5 + i * 0.06,
                ease: [0.25, 0.46, 0.45, 0.94],
              }}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-stone-100 dark:border-gray-700 p-5 shadow-sm flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className={`h-9 w-9 rounded-xl ${t.iconBg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`h-4 w-4 ${t.iconColor}`} />
                </div>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 flex-shrink-0 ${action.reversible ? t.badgeReversible : t.badgeIrreversible}`}>
                  {action.reversible
                    ? <><CheckCircle className="h-3 w-3" /> Reversible</>
                    : <><AlertTriangle className="h-3 w-3" /> Irreversible</>
                  }
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold text-stone-900 dark:text-gray-100 mb-1">{action.name}</p>
                <p className="text-xs text-stone-500 dark:text-gray-400 leading-relaxed">{action.description}</p>
              </div>
              <div className="mt-auto pt-2 border-t border-stone-50 dark:border-gray-800">
                <p className="text-[11px] text-stone-400 dark:text-gray-500">
                  <span className="font-semibold text-stone-500 dark:text-gray-400">Triggers when:</span> {action.trigger}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ── Animation 3: Autopilot section ────────────────────────────────────────────
const AUTOPILOT_MODES = [
  {
    name: 'Safe',
    description: '48-hour delay before execution. Reversible actions only. Your explicit approval required on each.',
    color: 'border-green-500/40 bg-green-950/20',
    badge: 'bg-green-900/40 text-green-300',
    slideFrom: { x: -40, opacity: 0 },
  },
  {
    name: 'Conservative',
    description: 'Your one-time approval, then instant execution. All action types. Daily limit enforced.',
    color: 'border-blue-500/40 bg-blue-950/20',
    badge: 'bg-blue-900/40 text-blue-300',
    slideFrom: { y: 28, opacity: 0 },
  },
  {
    name: 'Aggressive',
    description: 'Fully automatic within confidence threshold. No manual approval. Runs every 30 minutes.',
    color: 'border-violet-500/40 bg-violet-950/20',
    badge: 'bg-violet-900/40 text-violet-300',
    slideFrom: { x: 40, opacity: 0 },
  },
];

function AutopilotSection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <section ref={ref} className="rounded-3xl bg-stone-900 dark:bg-gray-950 border border-stone-700 dark:border-gray-800 px-6 md:px-10 py-10 md:py-12">
      <FadeUp className="text-center mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-3">Autopilot System</p>
        <h2 className="text-2xl md:text-3xl font-bold text-white mb-3">
          You choose how much Flareo does on its own.
        </h2>
        <p className="text-stone-400 max-w-lg mx-auto text-sm">
          Three modes. All reversible. Always within a daily limit you control.
        </p>
      </FadeUp>

      {/* Animation 3: horizontal slide-in */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {AUTOPILOT_MODES.map((mode, i) => (
          <motion.div
            key={mode.name}
            initial={mode.slideFrom}
            animate={inView ? { x: 0, y: 0, opacity: 1 } : {}}
            transition={{ duration: 0.55, delay: 0.2 + i * 0.15, ease: [0.25, 0.46, 0.45, 0.94] }}
            className={`rounded-2xl border ${mode.color} p-6`}
          >
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${mode.badge} mb-4 inline-block`}>
              {mode.name}
            </span>
            <p className="text-sm text-stone-300 leading-relaxed">{mode.description}</p>
          </motion.div>
        ))}
      </div>

      {/* Trust + limit pills */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5, delay: 0.75 }}
        className="flex flex-wrap justify-center gap-3"
      >
        {[
          { icon: Shield, text: 'Activates only after 3 manually-confirmed actions — trust earned first' },
          { icon: Zap, text: 'Configurable daily limit — blast radius is always capped' },
          { icon: RotateCcw, text: 'Kill switch pauses all automation instantly' },
        ].map(({ icon: Icon, text }) => (
          <div key={text} className="flex items-center gap-2 bg-stone-800 dark:bg-gray-900 border border-stone-700 rounded-full px-4 py-2">
            <Icon className="h-3.5 w-3.5 text-stone-400 flex-shrink-0" />
            <span className="text-xs text-stone-400">{text}</span>
          </div>
        ))}
      </motion.div>
    </section>
  );
}

// ── Animation 7: Scheduled Actions ───────────────────────────────────────────
function ScheduledSection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <section ref={ref}>
      <FadeUp className="text-center mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-3">Scheduled Actions</p>
        <h2 className="text-2xl md:text-3xl font-bold text-stone-900 dark:text-gray-100 mb-3">
          Set it. Walk away.
        </h2>
        <p className="text-stone-500 dark:text-gray-400 max-w-lg mx-auto text-sm">
          Approve an action to run at a specific date and time. Flareo dispatches it automatically — no cron job required.
        </p>
      </FadeUp>

      <FadeUp delay={0.1}>
        <div className="max-w-xl mx-auto bg-stone-900 dark:bg-gray-950 rounded-2xl border border-stone-700 dark:border-gray-800 p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-stone-500 mb-4">Example</p>
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-stone-800 dark:bg-gray-900 border border-stone-700">
              <Clock className="h-4 w-4 text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-stone-400 mb-1">Weekdays at 8:00 PM</p>
                <Typewriter
                  text="PATCH /cloud-actions/:id/schedule → power off dev EC2"
                  startWhen={inView}
                />
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-xl bg-stone-800 dark:bg-gray-900 border border-stone-700">
              <Clock className="h-4 w-4 text-green-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-stone-400 mb-1">Weekdays at 9:00 AM</p>
                <Typewriter
                  text="PATCH /cloud-actions/:id/schedule → power on dev EC2"
                  startWhen={inView}
                />
              </div>
            </div>
          </div>
          <p className="text-xs text-stone-500 mt-4">Dispatch runs every minute. Rollback available for 24h on reversible actions.</p>
        </div>
      </FadeUp>
    </section>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CapabilitiesPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF7] dark:bg-gray-950">
      {/* Dot grid */}
      <div className="fixed inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-40 dark:opacity-10 pointer-events-none z-0" />

      <div className="relative z-10 max-w-5xl mx-auto px-6 py-24 space-y-16">

        {/* Hero */}
        <FadeUp className="text-center">
          <div className="inline-flex items-center gap-2 bg-white dark:bg-gray-900 border border-stone-200 dark:border-gray-700 rounded-full px-4 py-1.5 text-xs font-semibold text-stone-500 dark:text-gray-400 mb-6">
            <Zap className="h-3.5 w-3.5 text-blue-500" />
            15 automated actions across 4 cloud providers
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-stone-900 dark:text-gray-100 leading-tight mb-4">
            Flareo doesn&apos;t just find waste.{' '}
            <span className="text-blue-600">It cleans it up.</span>
          </h1>
          <p className="text-stone-500 dark:text-gray-400 max-w-xl mx-auto text-base leading-relaxed">
            Here&apos;s every action the automation engine can take — what it does, when it triggers,
            and what happens if you want to undo it.
          </p>
        </FadeUp>

        {/* Provider sections */}
        <div className="space-y-6">
          <FadeUp>
            <p className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-1">Automated Actions</p>
          </FadeUp>
          {PROVIDERS.map((provider) => (
            <ProviderBlock key={provider.shortName} provider={provider} />
          ))}
        </div>

        {/* Autopilot */}
        <AutopilotSection />

        {/* Scheduled actions */}
        <ScheduledSection />

        {/* Safety rails */}
        <section>
          <FadeUp className="text-center mb-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-3">Safety Rails</p>
            <h2 className="text-2xl md:text-3xl font-bold text-stone-900 dark:text-gray-100 mb-3">
              Every action has a safety net.
            </h2>
            <p className="text-stone-500 dark:text-gray-400 max-w-lg mx-auto text-sm">
              Flareo is designed to act — but never to surprise you.
            </p>
          </FadeUp>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                icon: RotateCcw,
                title: 'One-click rollback',
                description: 'Every reversible action can be undone within 24 hours. One click, no scripts.',
                color: 'text-amber-600 dark:text-amber-400',
                bg: 'bg-amber-50 dark:bg-amber-900/20',
                delay: 0,
              },
              {
                icon: Shield,
                title: 'Protected resources',
                description: 'Mark any resource as protected. Flareo will never generate an action for it — ever.',
                color: 'text-blue-600 dark:text-blue-400',
                bg: 'bg-blue-50 dark:bg-blue-900/20',
                delay: 0.08,
              },
              {
                icon: FileText,
                title: 'Full audit log',
                description: 'Every action is timestamped, attributed to a user or "autopilot", and permanently logged.',
                color: 'text-emerald-600 dark:text-emerald-400',
                bg: 'bg-emerald-50 dark:bg-emerald-900/20',
                delay: 0.16,
              },
            ].map((item) => (
              <FadeUp key={item.title} delay={item.delay}>
                <div className="bg-white dark:bg-gray-900 border border-stone-100 dark:border-gray-700 rounded-2xl p-6 shadow-sm h-full">
                  <div className={`h-10 w-10 rounded-xl ${item.bg} flex items-center justify-center mb-4`}>
                    <item.icon className={`h-5 w-5 ${item.color}`} />
                  </div>
                  <p className="text-sm font-semibold text-stone-900 dark:text-gray-100 mb-1.5">{item.title}</p>
                  <p className="text-xs text-stone-500 dark:text-gray-400 leading-relaxed">{item.description}</p>
                </div>
              </FadeUp>
            ))}
          </div>
        </section>

        {/* CTA */}
        <FadeUp>
          <div className="rounded-3xl bg-blue-600 px-8 py-12 text-center">
            <h2 className="text-2xl md:text-3xl font-bold text-white mb-3">
              Ready to see what&apos;s wasting money in your account?
            </h2>
            <p className="text-blue-100 mb-6 text-sm">
              Connect your first cloud account in 2 minutes. Flareo starts scanning immediately.
            </p>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-white text-blue-600 font-semibold text-sm px-7 py-3 rounded-full hover:bg-blue-50 transition-colors shadow-lg"
            >
              Start for free <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="text-blue-200 text-xs mt-3">No credit card required</p>
          </div>
        </FadeUp>

      </div>
    </div>
  );
}
