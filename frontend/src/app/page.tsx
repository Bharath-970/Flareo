'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useInView, useScroll, useTransform, AnimatePresence, useMotionValue, useAnimationFrame, useSpring } from 'framer-motion';
import {
  ArrowRight, BarChart3, Cloud, Zap, TrendingDown,
  Bell, FileText, ChevronDown, Check, Menu, X, ShieldCheck,
  Lock, Cookie, Key, CheckCircle2,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const ScrollStory = dynamic(() => import('@/components/ScrollStory').then(m => m.ScrollStory), {
  ssr: false,
  loading: () => <div className="h-[600px] bg-stone-50 rounded-3xl animate-pulse" />,
});

/* ─── Scroll-triggered helpers ──────────────────────────────────────── */
function FadeUp({ children, delay = 0, className = '' }: {
  children: React.ReactNode; delay?: number; className?: string;
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 36 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.65, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function FadeIn({ children, delay = 0, className = '' }: {
  children: React.ReactNode; delay?: number; className?: string;
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0 }}
      animate={inView ? { opacity: 1 } : {}}
      transition={{ duration: 0.7, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ─── Navbar ─────────────────────────────────────────────────────────── */
function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled ? 'px-6 pt-3' : ''}`}>
      <nav
        className={`transition-all duration-300 ${
          scrolled
            ? 'max-w-5xl mx-auto bg-white/90 dark:bg-gray-900/90 backdrop-blur-md shadow-lg border border-stone-200/80 dark:border-gray-700/80 rounded-2xl'
            : 'bg-transparent'
        }`}
      >
      <div className="relative px-8 h-16 flex items-center">
        {/* Logo — left */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center">
            <Zap className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight text-stone-900 dark:text-white">Flareo</span>
        </Link>

        {/* Nav links — pinned to viewport center */}
        <div className="hidden md:flex items-center gap-7 absolute left-1/2 -translate-x-1/2">
          {[['How It Works', '#how-it-works'], ['Use Cases', '#use-cases'], ['What We Automate', '/capabilities'], ['Pricing', '#pricing']].map(([label, href]) => (
            href.startsWith('#')
              ? <a key={label} href={href} className="text-sm font-medium text-stone-500 hover:text-stone-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors whitespace-nowrap">{label}</a>
              : <Link key={label} href={href} className="text-sm font-medium text-stone-500 hover:text-stone-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors whitespace-nowrap">{label}</Link>
          ))}
        </div>

        {/* Buttons — right */}
        <div className="hidden md:flex items-center gap-3 ml-auto shrink-0">
          <ThemeToggle />
          <Link href="/login"
            className="text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-full transition-all whitespace-nowrap shadow-[0_0_16px_rgba(37,99,235,0.5)] hover:shadow-[0_0_24px_rgba(37,99,235,0.7)]">
            Sign in
          </Link>
          <Link href="/register"
            className="text-sm font-semibold bg-stone-900 text-white px-5 py-2 rounded-full hover:bg-stone-700 transition-all whitespace-nowrap shadow-[0_0_16px_rgba(0,0,0,0.35)] hover:shadow-[0_0_24px_rgba(0,0,0,0.5)]">
            Get started
          </Link>
        </div>

        <button className="md:hidden ml-auto p-2 -mr-2 text-stone-600" onClick={() => setMenuOpen(v => !v)}>
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden bg-white dark:bg-gray-900 border-t border-stone-100 dark:border-gray-800 px-6 pb-5 space-y-1"
          >
            {[['How It Works', '#how-it-works'], ['Use Cases', '#use-cases'], ['What We Automate', '/capabilities'], ['Pricing', '#pricing']].map(([label, href]) => (
              href.startsWith('#')
                ? <a key={label} href={href} onClick={() => setMenuOpen(false)}
                    className="block py-2.5 text-sm font-medium text-stone-700 dark:text-gray-300">{label}</a>
                : <Link key={label} href={href} onClick={() => setMenuOpen(false)}
                    className="block py-2.5 text-sm font-medium text-stone-700 dark:text-gray-300">{label}</Link>
            ))}
            <div className="py-1"><ThemeToggle /></div>
            <div className="pt-3 flex flex-col gap-2">
              <Link href="/login" onClick={() => setMenuOpen(false)}
                className="text-sm font-semibold text-white bg-blue-600 px-5 py-2.5 rounded-full text-center shadow-[0_0_16px_rgba(37,99,235,0.5)]">Sign in</Link>
              <Link href="/register" onClick={() => setMenuOpen(false)}
                className="text-sm font-semibold bg-stone-900 text-white px-5 py-2.5 rounded-full text-center shadow-[0_0_16px_rgba(0,0,0,0.35)]">
                Get started
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </nav>
    </div>
  );
}

/* ─── Feature Carousel ───────────────────────────────────────────────── */
const CAROUSEL_ITEMS = [
  { icon: BarChart3,   label: 'Real-time cost analytics',                        color: 'bg-blue-50 text-blue-600 border-blue-100' },
  { icon: TrendingDown,label: 'AI-powered 30-day forecasting',                   color: 'bg-violet-50 text-violet-600 border-violet-100' },
  { icon: Bell,        label: 'Anomaly detection & alerts',                      color: 'bg-orange-50 text-orange-600 border-orange-100' },
  { icon: Zap,         label: 'Autopilot — Safe · Conservative · Aggressive',   color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { icon: CheckCircle2,label: 'Approve once, Flareo executes',                   color: 'bg-green-50 text-green-600 border-green-100' },
  { icon: Cloud,       label: 'Stop EC2 · Azure VMs · GCP Compute · Droplets',   color: 'bg-sky-50 text-sky-600 border-sky-100' },
  { icon: FileText,    label: 'Delete S3 buckets · EBS · GCS disks',             color: 'bg-amber-50 text-amber-600 border-amber-100' },
  { icon: TrendingDown,label: 'Downsize over-provisioned RDS instances',         color: 'bg-pink-50 text-pink-600 border-pink-100' },
  { icon: FileText,    label: 'Budget guardrails',                               color: 'bg-red-50 text-red-600 border-red-100' },
  { icon: ShieldCheck, label: 'Bank-grade AES-256 encryption',                   color: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
  { icon: BarChart3,   label: 'Multi-cloud unified dashboard',                   color: 'bg-sky-50 text-sky-600 border-sky-100' },
  { icon: TrendingDown,label: 'Reserved instance savings',                       color: 'bg-pink-50 text-pink-600 border-pink-100' },
  { icon: Bell,        label: 'Slack & email notifications',                     color: 'bg-amber-50 text-amber-600 border-amber-100' },
  { icon: FileText,    label: 'CSV · XLSX · PDF cost reports',                   color: 'bg-indigo-50 text-indigo-600 border-indigo-100' },
  { icon: ShieldCheck, label: 'Full audit log & compliance',                     color: 'bg-teal-50 text-teal-600 border-teal-100' },
  { icon: Cloud,       label: 'Evidence-based confidence scores',                color: 'bg-lime-50 text-lime-600 border-lime-100' },
  { icon: Key,         label: 'Role-based access — Admin · Finance · Engineer',  color: 'bg-purple-50 text-purple-600 border-purple-100' },
  { icon: ArrowRight,  label: 'One-click rollback on every action',              color: 'bg-rose-50 text-rose-600 border-rose-100' },
  { icon: Lock,        label: 'Protected resource shield — never touch prod',    color: 'bg-stone-50 text-stone-600 border-stone-200' },
  { icon: CheckCircle2,label: 'Scheduled actions — set it & forget it',          color: 'bg-green-50 text-green-600 border-green-100' },
];

function FeatureCarousel() {
  const repeated = [...CAROUSEL_ITEMS, ...CAROUSEL_ITEMS, ...CAROUSEL_ITEMS];
  const trackRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const isDragging = useRef(false);
  const lastPointerX = useRef(0);
  const velocity = useRef(0);       // px/ms — updated every pointer move
  const isCoasting = useRef(false); // true while inertia is decelerating
  const singleSetWidth = useRef(0);

  useEffect(() => {
    if (trackRef.current) {
      singleSetWidth.current = trackRef.current.scrollWidth / 3;
    }
  }, []);

  const wrap = (val: number) => {
    if (singleSetWidth.current === 0) return val;
    let v = val;
    while (v > 0) v -= singleSetWidth.current;
    while (v <= -singleSetWidth.current) v += singleSetWidth.current;
    return v;
  };

  useAnimationFrame((_, delta) => {
    if (singleSetWidth.current === 0) return;

    if (isDragging.current) return; // pointer events own x during drag

    if (isCoasting.current) {
      // Decay velocity exponentially (~0.94 per 16ms frame)
      velocity.current *= Math.pow(0.94, delta / 16);
      const next = wrap(x.get() + velocity.current * delta);
      x.set(next);
      // Hand back to auto-scroll once inertia is negligible
      if (Math.abs(velocity.current) < 0.01) {
        velocity.current = 0;
        isCoasting.current = false;
      }
      return;
    }

    // Auto-scroll
    const next = wrap(x.get() - delta * 0.045);
    x.set(next);
  });

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDragging.current = true;
    isCoasting.current = false;
    velocity.current = 0;
    lastPointerX.current = e.clientX;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current) return;
    const dx = e.clientX - lastPointerX.current;
    lastPointerX.current = e.clientX;
    // Running average velocity in px/ms (16ms assumed frame)
    velocity.current = velocity.current * 0.6 + (dx / 16) * 0.4;
    x.set(wrap(x.get() + dx));
  };

  const onPointerUp = () => {
    if (!isDragging.current) return;
    isDragging.current = false;
    // Only coast if there's meaningful velocity
    if (Math.abs(velocity.current) > 0.05) {
      isCoasting.current = true;
    } else {
      velocity.current = 0;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.9 }}
      className="w-full overflow-hidden mt-8 mb-1"
      style={{
        WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
        maskImage: 'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
      }}
    >
      <motion.div
        ref={trackRef}
        style={{ x }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="flex items-center gap-3 w-max cursor-grab active:cursor-grabbing select-none py-1"
      >
        {repeated.map((item, i) => (
          <div
            key={i}
            className={`flex items-center gap-2 px-4 py-2 rounded-full border whitespace-nowrap text-xs font-semibold ${item.color}`}
          >
            <item.icon className="h-3.5 w-3.5 flex-shrink-0" />
            <span>{item.label}</span>
          </div>
        ))}
      </motion.div>
    </motion.div>
  );
}

/* ─── Cloud Blob (soft atmospheric CSS cloud) ────────────────────────── */
function CloudBlob({ width, height }: { width: number; height: number }) {
  return (
    <div style={{ width, height, position: 'relative' }}>
      {/* Wide flat base */}
      <div style={{
        position: 'absolute',
        left: '4%', right: '4%', bottom: 0, height: '48%',
        borderRadius: '50%',
        background: 'radial-gradient(ellipse 100% 100% at 50% 85%, rgba(255,255,255,0.82) 0%, rgba(245,248,255,0.45) 55%, transparent 82%)',
        filter: 'blur(22px)',
      }} />
      {/* Left puff */}
      <div style={{
        position: 'absolute',
        left: '4%', right: '58%', top: '8%', bottom: '22%',
        borderRadius: '50%',
        background: 'radial-gradient(ellipse, rgba(255,255,255,0.88) 0%, rgba(242,246,255,0.52) 52%, transparent 80%)',
        filter: 'blur(16px)',
      }} />
      {/* Center tallest puff */}
      <div style={{
        position: 'absolute',
        left: '26%', right: '26%', top: 0, bottom: '18%',
        borderRadius: '50%',
        background: 'radial-gradient(ellipse, rgba(255,255,255,0.94) 0%, rgba(245,249,255,0.65) 48%, transparent 78%)',
        filter: 'blur(14px)',
      }} />
      {/* Right puff */}
      <div style={{
        position: 'absolute',
        left: '55%', right: '5%', top: '12%', bottom: '20%',
        borderRadius: '50%',
        background: 'radial-gradient(ellipse, rgba(255,255,255,0.86) 0%, rgba(240,246,255,0.50) 52%, transparent 80%)',
        filter: 'blur(18px)',
      }} />
      {/* Outer halo */}
      <div style={{
        position: 'absolute',
        inset: '-8%',
        borderRadius: '40%',
        background: 'radial-gradient(ellipse 85% 70% at 50% 60%, rgba(255,255,255,0.18) 0%, transparent 72%)',
        filter: 'blur(32px)',
      }} />
    </div>
  );
}

/* ─── Cloud Layer (background drifting cloud) ────────────────────────── */
function CloudLayer({ springX, springY, parallax, opacity, width, height, top, left, right, driftDuration, driftDelay, driftDir }: {
  springX: ReturnType<typeof useSpring>;
  springY: ReturnType<typeof useSpring>;
  parallax: number; opacity: number; width: number; height: number;
  top: string; left?: string; right?: string;
  driftDuration: number; driftDelay: number; driftDir: 'r' | 'l';
}) {
  const px = useTransform(springX, (v: number) => v * parallax * 120);
  const py = useTransform(springY, (v: number) => v * parallax * 50);
  return (
    <motion.div className="absolute pointer-events-none" style={{ top, left, right, opacity, x: px, y: py }}>
      <div style={{
        animation: `${driftDir === 'r' ? 'cloudPanR' : 'cloudPanL'} ${driftDuration}s linear infinite`,
        animationDelay: `${driftDelay}s`,
      }}>
        <CloudBlob width={width} height={height} />
      </div>
    </motion.div>
  );
}

/* ─── Typewriter headline ────────────────────────────────────────────── */
const PHRASES = ['for the cloud.', 'on idle EC2.', 'on forgotten S3.', 'on orphaned RDS.', 'on unused storage.'];

function TypewriterText() {
  const [idx, setIdx]           = useState(0);
  const [displayed, setDisplayed] = useState('');
  const [phase, setPhase]       = useState<'typing' | 'hold' | 'erasing'>('typing');

  useEffect(() => {
    const target = PHRASES[idx];
    if (phase === 'typing') {
      if (displayed.length < target.length) {
        const t = setTimeout(() => setDisplayed(target.slice(0, displayed.length + 1)), 55);
        return () => clearTimeout(t);
      }
      const t = setTimeout(() => setPhase('hold'), 2000);
      return () => clearTimeout(t);
    }
    if (phase === 'hold') {
      const t = setTimeout(() => setPhase('erasing'), 300);
      return () => clearTimeout(t);
    }
    if (phase === 'erasing') {
      if (displayed.length > 0) {
        const t = setTimeout(() => setDisplayed(d => d.slice(0, -1)), 30);
        return () => clearTimeout(t);
      }
      setIdx(i => (i + 1) % PHRASES.length);
      setPhase('typing');
    }
  }, [displayed, phase, idx]);

  return (
    <span className="italic text-blue-600">
      {displayed}
      <span className="opacity-70">|</span>
    </span>
  );
}

/* ─── Savings counter ────────────────────────────────────────────────── */
const BASE = 4200;
const TICK_EVERY_MS  = 1800;  // add $1 every 1.8s after initial count
const LIVE_CAP       = 4800;  // reset back to BASE once it reaches this

function SavingsCounter() {
  const [value, setValue] = useState(0);

  // Phase 1: count up 0 → BASE in 2s
  useEffect(() => {
    const duration = 2000;
    const start    = Date.now();
    let raf: number;
    const tick = () => {
      const progress = Math.min((Date.now() - start) / duration, 1);
      const eased    = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * BASE));
      if (progress < 1) { raf = requestAnimationFrame(tick); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Phase 2: keep ticking +$1 every TICK_EVERY_MS to feel live
  useEffect(() => {
    const id = setInterval(() => {
      setValue(v => v >= LIVE_CAP ? BASE : v + 1);
    }, TICK_EVERY_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.65 }}
      className="flex items-center justify-center mb-7"
    >
      <div className="flex items-center gap-2 bg-green-50 border border-green-100 px-4 py-1.5 rounded-full">
        <TrendingDown className="h-3.5 w-3.5 text-green-600 flex-shrink-0" />
        <span className="text-sm font-semibold text-green-700 tabular-nums">
          ${value.toLocaleString()} avg. saved per customer / month
        </span>
        <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
      </div>
    </motion.div>
  );
}

/* ─── Shooting stars (canvas-based) ─────────────────────────────────── */
function ShootingStars() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    type Star = { x: number; y: number; len: number; speed: number; alpha: number; born: number; life: number; angle: number };
    const stars: Star[] = [];

    function resize() {
      canvas!.width  = canvas!.offsetWidth;
      canvas!.height = canvas!.offsetHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    function spawn() {
      const W = canvas!.width, H = canvas!.height;
      stars.push({
        x:     W * Math.random(),
        y:     H * Math.random(),
        len:   160 + Math.random() * 120,
        speed: 420 + Math.random() * 280,
        alpha: 0,
        born:  performance.now(),
        life:  700 + Math.random() * 500,
        angle: 150 + Math.random() * 120,
      });
    }

    // First star quickly, then every 3-8s
    let nextSpawn = performance.now() + 600 + Math.random() * 1200;

    let rafId: number;
    function frame(now: number) {
      const W = canvas!.width, H = canvas!.height;
      ctx.clearRect(0, 0, W, H);

      if (now >= nextSpawn) {
        spawn();
        nextSpawn = now + 1200 + Math.random() * 800;
      }

      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        const age = now - s.born;
        if (age > s.life) { stars.splice(i, 1); continue; }

        const progress = age / s.life;
        // fade in first 15%, hold, fade out last 25%
        s.alpha = progress < 0.15 ? progress / 0.15
                : progress > 0.75 ? (1 - progress) / 0.25
                : 1;

        const dist = s.speed * (age / 1000);
        const rad = (s.angle * Math.PI) / 180;
        const dx = dist * Math.cos(rad);
        const dy = dist * Math.sin(rad);
        const tailRad = ((s.angle - 180) * Math.PI) / 180;
        const tailDx = s.len * Math.cos(tailRad);
        const tailDy = s.len * Math.sin(tailRad);

        const grd = ctx.createLinearGradient(
          s.x + dx + tailDx, s.y + dy + tailDy,
          s.x + dx,          s.y + dy,
        );
        grd.addColorStop(0, `rgba(99,102,241,0)`);
        grd.addColorStop(0.4, `rgba(99,102,241,${(s.alpha * 0.7).toFixed(2)})`);
        grd.addColorStop(1, `rgba(180,185,255,${(s.alpha * 0.95).toFixed(2)})`);

        ctx.beginPath();
        ctx.moveTo(s.x + dx + tailDx, s.y + dy + tailDy);
        ctx.lineTo(s.x + dx, s.y + dy);
        ctx.strokeStyle = grd;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();

        // bright head dot
        ctx.beginPath();
        ctx.arc(s.x + dx, s.y + dy, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(210,215,255,${(s.alpha * 0.9).toFixed(2)})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(frame);
    }
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-[6]" />;
}



/* ─── Hero ───────────────────────────────────────────────────────────── */
function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const { scrollY } = useScroll();
  const heroY       = useTransform(scrollY, [0, 600], [0, -60]);
  const heroOpacity = useTransform(scrollY, [0, 500], [1, 0]);

  // Mouse tracking for parallax + spotlight
  const mouseX  = useMotionValue(0);
  const mouseY  = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 28, damping: 22 });
  const springY = useSpring(mouseY, { stiffness: 28, damping: 22 });
  // E: storm tint fades as user scrolls
  const stormOpacity = useTransform(scrollY, [0, 380], [1, 0]);

  const onMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const r = heroRef.current?.getBoundingClientRect();
    if (!r) return;
    mouseX.set((e.clientX - r.left - r.width  / 2) / r.width);
    mouseY.set((e.clientY - r.top  - r.height / 2) / r.height);
  };

  return (
    <section
      ref={heroRef}
      onMouseMove={onMouseMove}
      className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-[#FAFAF7] dark:bg-gray-950 pt-16"
    >
      {/* E: Storm tint — blue-grey overlay that fades on scroll */}
      <motion.div
        style={{ opacity: stormOpacity }}
        className="absolute inset-0 pointer-events-none z-[1]"
        // background set via style below to avoid Tailwind purge
        // rgba values: soft blue-grey storm tint, noticeable but not heavy
      >
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(160deg, rgba(100,130,190,0.35) 0%, rgba(140,160,210,0.22) 45%, rgba(180,200,230,0.10) 75%, transparent 100%)',
        }} />
      </motion.div>

      {/* A: Drifting parallax cloud layers */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-[2]">
        <CloudLayer springX={springX} springY={springY} parallax={0.02}  opacity={0.55} width={640} height={240} top="2%"  left="-12%"  driftDuration={28} driftDelay={0}   driftDir="r" />
        <CloudLayer springX={springX} springY={springY} parallax={0.015} opacity={0.45} width={520} height={200} top="8%"  right="-14%" driftDuration={36} driftDelay={-12} driftDir="l" />
        <CloudLayer springX={springX} springY={springY} parallax={0.03}  opacity={0.50} width={440} height={170} top="58%" left="-12%"  driftDuration={22} driftDelay={-8}  driftDir="r" />
        <CloudLayer springX={springX} springY={springY} parallax={0.025} opacity={0.42} width={360} height={140} top="64%" right="-8%"  driftDuration={30} driftDelay={-18} driftDir="l" />
      </div>

      {/* Dot grid */}
      <div className="absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20 pointer-events-none z-[4]" />
      {/* Fade to bg at bottom */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#FAFAF7] dark:from-gray-950 to-transparent pointer-events-none z-[4]" />

      {/* Shooting stars */}
      <ShootingStars />

      <motion.div
        style={{ y: heroY, opacity: heroOpacity }}
        className="relative z-10 w-full max-w-4xl mx-auto px-6 text-center"
      >
        {/* Headline with typewriter */}
        <motion.h1
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="font-serif text-5xl sm:text-6xl md:text-7xl font-bold text-stone-900 dark:text-gray-100 leading-[1.08] tracking-tight mb-5"
        >
          Stop overpaying<br />
          <TypewriterText />
        </motion.h1>

        {/* Subtext */}
        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.42 }}
          className="text-base sm:text-lg text-stone-500 dark:text-gray-400 max-w-xl mx-auto leading-relaxed mb-5"
        >
          Flareo is your cloud cost autopilot — it scans every account for waste,
          proves it with evidence, and fixes it automatically. You stay in control.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.55 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-3"
        >
          <Link href="/register"
            className="group inline-flex items-center gap-2 bg-stone-900 text-white font-semibold text-sm px-7 py-3.5 rounded-full hover:bg-stone-700 transition-colors shadow-lg shadow-stone-900/10 w-full sm:w-auto justify-center">
            Start for free
            <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
          <Link href="/demo"
            className="inline-flex items-center justify-center gap-2 text-stone-700 dark:text-gray-300 font-semibold text-sm px-7 py-3.5 rounded-full border border-stone-200 dark:border-gray-700 hover:border-stone-400 dark:hover:border-gray-500 bg-white/80 dark:bg-gray-800/80 transition-colors w-full sm:w-auto">
            View demo
          </Link>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.85 }}
          className="mt-5 text-xs text-stone-400"
        >
          No credit card required · Setup in 5 minutes
        </motion.p>

        <FeatureCarousel />

        {/* Dashboard mockup — with cloud curtain reveal (D) */}
        <motion.div
          initial={{ opacity: 0, y: 56 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.7, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="mt-14 relative mx-auto max-w-3xl"
        >
          <div className="absolute -inset-6 bg-blue-400/10 rounded-3xl blur-3xl" />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl border border-stone-200 dark:border-gray-700 shadow-2xl shadow-stone-900/10 overflow-hidden">
            {/* Window chrome */}
            <div className="flex items-center gap-1.5 px-4 py-3 bg-stone-50 dark:bg-gray-800 border-b border-stone-100 dark:border-gray-700">
              <div className="h-2.5 w-2.5 rounded-full bg-red-400" />
              <div className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              <div className="h-2.5 w-2.5 rounded-full bg-green-400" />
              <div className="ml-4 flex items-center gap-1.5 bg-stone-100 rounded px-3 h-5 w-48">
                <div className="h-1.5 w-1.5 rounded-full bg-stone-400" />
                <span className="text-[9px] text-stone-400 font-medium tracking-wide">app.flareo.in/dashboard</span>
              </div>
            </div>
            <div className="flex">
              {/* Sidebar */}
              <div className="w-40 bg-stone-50 border-r border-stone-100 p-2.5 space-y-1 flex-shrink-0">
                {[
                  { label: 'Dashboard',  active: true },
                  { label: 'Analytics',  active: false },
                  { label: 'Actions',    active: false },
                  { label: 'Autopilot',  active: false },
                  { label: 'Budgets',    active: false },
                ].map(item => (
                  <div key={item.label} className={`h-7 rounded-lg flex items-center px-2.5 ${item.active ? 'bg-blue-600' : ''}`}>
                    <span className={`text-[10px] font-semibold ${item.active ? 'text-white' : 'text-stone-400'}`}>{item.label}</span>
                  </div>
                ))}
              </div>
              {/* Content */}
              <div className="flex-1 p-4 min-w-0">
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {[
                    { label: 'Total Spend', v: '$24,830', accent: 'border-blue-100 bg-blue-50',     labelColor: 'text-blue-400' },
                    { label: 'Saved',       v: '$4,200',  accent: 'border-green-100 bg-green-50',   labelColor: 'text-green-400' },
                    { label: 'Anomalies',   v: '3',       accent: 'border-orange-100 bg-orange-50', labelColor: 'text-orange-400' },
                  ].map(c => (
                    <div key={c.label} className={`${c.accent} border rounded-xl p-3`}>
                      <p className={`text-[9px] font-semibold uppercase tracking-wide mb-1.5 ${c.labelColor}`}>{c.label}</p>
                      <div className="text-sm font-bold text-stone-800">{c.v}</div>
                    </div>
                  ))}
                </div>
                <div className="bg-stone-50 rounded-xl p-3 h-24 flex items-end gap-1">
                  {[35, 58, 42, 75, 52, 88, 68, 82, 56, 72, 91, 70].map((h, i) => (
                    <div key={i} className="flex-1 bg-blue-500 rounded-t opacity-75" style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
            </div>

          </div>
        </motion.div>
      </motion.div>

      {/* Scroll cue */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6 }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-stone-400 z-10"
      >
        <span className="text-[11px] font-medium tracking-wide">Scroll to explore</span>
        <motion.div animate={{ y: [0, 5, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>
          <ChevronDown className="h-4 w-4" />
        </motion.div>
      </motion.div>
    </section>
  );
}

/* ─── Providers ──────────────────────────────────────────────────────── */
function ProvidersStrip() {
  return (
    <FadeIn className="relative py-12 border-y border-stone-100 dark:border-gray-800 bg-white dark:bg-gray-900">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20" />
      <div className="relative max-w-3xl mx-auto px-6 text-center">
        <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-widest mb-7">
          Works with your cloud providers
        </p>
        <div className="flex flex-wrap items-center justify-center gap-10 md:gap-16">

          {/* Amazon AWS */}
          <div className="flex items-center gap-2.5 text-stone-400 hover:text-stone-600 dark:text-gray-500 dark:hover:text-gray-300 transition-colors group">
            <svg className="h-6 w-6" viewBox="0 0 80 48" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.9 20.6c0 .8.1 1.4.2 1.9.2.4.4.9.8 1.4.1.2.2.4.2.5 0 .2-.1.4-.4.6l-1.4 1c-.2.1-.4.2-.5.2-.2 0-.4-.1-.6-.3-.3-.3-.5-.6-.7-1-.2-.4-.4-.8-.6-1.3-1.5 1.8-3.4 2.7-5.6 2.7-1.6 0-2.9-.5-3.8-1.4-.9-.9-1.4-2.1-1.4-3.6 0-1.6.6-2.9 1.7-3.8 1.1-.9 2.6-1.4 4.5-1.4.6 0 1.3.1 2 .2.7.1 1.4.3 2.2.5v-1.4c0-1.4-.3-2.4-.9-3-.6-.6-1.6-.9-3-.9-.7 0-1.3.1-2 .3-.7.2-1.3.4-2 .7-.3.1-.5.2-.6.2-.2 0-.3-.1-.3-.4v-1.1c0-.3 0-.4.2-.5.2-.1.4-.3.8-.4.7-.3 1.4-.5 2.3-.7.9-.2 1.8-.3 2.8-.3 2.1 0 3.6.5 4.6 1.4 1 .9 1.5 2.4 1.5 4.3v5.6zm-7.7 2.9c.6 0 1.3-.1 2-.4.7-.3 1.3-.7 1.8-1.4.3-.4.5-.8.6-1.3.1-.5.2-1.1.2-1.8v-.9c-.5-.1-1.1-.2-1.7-.3-.6-.1-1.2-.1-1.8-.1-1.2 0-2.1.2-2.7.7-.6.5-.9 1.2-.9 2.1 0 .8.2 1.5.7 1.9.4.4 1 .5 1.8.5zm14.7 2c-.3 0-.5-.1-.6-.2-.1-.1-.3-.4-.4-.7l-4.5-14.9c-.1-.4-.2-.6-.2-.8 0-.3.1-.4.4-.4h1.8c.3 0 .5.1.7.2.1.1.2.4.3.7l3.2 12.7 3-12.7c.1-.4.2-.6.3-.7.1-.1.4-.2.7-.2h1.4c.3 0 .5.1.7.2.1.1.2.4.3.7l3 12.8 3.3-12.8c.1-.4.2-.6.3-.7.1-.1.4-.2.7-.2h1.7c.3 0 .4.1.4.4 0 .1 0 .2-.1.3 0 .1-.1.3-.2.6l-4.6 14.9c-.1.4-.3.6-.4.7-.1.1-.3.2-.6.2h-1.5c-.3 0-.5-.1-.7-.2-.1-.1-.2-.4-.3-.7l-3-12.3-3 12.3c-.1.4-.2.6-.3.7-.1.1-.4.2-.7.2h-1.5zm24.6.5c-.9 0-1.8-.1-2.7-.3-.9-.2-1.5-.4-2-.7-.3-.2-.5-.4-.5-.6v-1.1c0-.3.1-.4.4-.4.1 0 .2 0 .4.1l.6.3c.8.4 1.7.7 2.6.9.9.2 1.8.3 2.8.3 1.4 0 2.5-.3 3.3-.8.8-.5 1.2-1.2 1.2-2.2 0-.6-.2-1.1-.6-1.5-.4-.4-1.2-.8-2.2-1.1l-3.2-1c-1.6-.5-2.8-1.2-3.5-2.2-.7-1-1.1-2.1-1.1-3.3 0-1 .2-1.8.6-2.6.4-.7 1-1.3 1.7-1.8.7-.5 1.5-.8 2.4-1.1.9-.2 1.9-.3 2.9-.3.5 0 1 0 1.6.1.5.1 1 .2 1.5.3.4.1.8.2 1.2.4.4.1.7.3.8.4.2.1.3.2.4.3.1.1.1.3.1.5v1c0 .3-.1.5-.4.5-.1 0-.4-.1-.7-.3-.9-.4-2-.6-3.3-.6-1.3 0-2.2.2-2.9.7-.7.5-1 1.1-1 2 0 .6.2 1.1.7 1.5.4.4 1.3.8 2.5 1.2l3.1 1c1.6.5 2.7 1.2 3.4 2.1.7.9 1 1.9 1 3.1 0 1-.2 1.9-.7 2.7-.4.8-1 1.4-1.8 2-.7.5-1.6.9-2.6 1.2-1.1.2-2.1.4-3.2.4z" fill="currentColor"/>
              <path d="M68.5 35.5c-7.7 5.7-18.9 8.7-28.5 8.7-13.5 0-25.6-5-34.8-13.3-.7-.6-.1-1.5.8-1 9.9 5.8 22.2 9.2 34.8 9.2 8.5 0 17.9-1.8 26.5-5.4 1.3-.6 2.4.8 1.2 1.8z" fill="#F90" />
              <path d="M71.6 31.9c-1-.3-6.5-.3-9.9.4-.3.1-.4-.3-.1-.5 2.1-1.4 5.5-2 9.4-1.6.5.1.6.7.6 1.7z" fill="#F90" />
            </svg>
            <span className="text-sm font-semibold">Amazon AWS</span>
          </div>

          {/* Google Cloud */}
          <div className="flex items-center gap-2.5 text-stone-400 hover:text-stone-600 dark:text-gray-500 dark:hover:text-gray-300 transition-colors group">
            <svg className="h-5 w-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M12.19 2.38a9.344 9.344 0 0 0-9.234 6.893C.9 9.703-.055 11.865.005 14.29A7.66 7.66 0 0 0 7.625 22h12.481a6.944 6.944 0 0 0 6.946-6.175 7.04 7.04 0 0 0-3.12-6.535c.027-.242.046-.484.046-.73a7.2 7.2 0 0 0-11.788-5.562z" fill="#4285F4"/>
              <path d="M12.19 2.38c3.98 0 7.2 3.22 7.2 7.2 0 .246-.019.488-.046.73a7.04 7.04 0 0 1 3.12 6.535A6.944 6.944 0 0 1 15.52 23H12v-1h3.52a5.944 5.944 0 0 0 5.95-5.292 6.04 6.04 0 0 0-2.814-5.66l-.43-.263.07-.503c.034-.244.054-.489.054-.732 0-3.425-2.775-6.2-6.2-6.2a6.2 6.2 0 0 0-5.992 4.614l-.179.672-.688-.079a5.34 5.34 0 0 0-.594-.033 5.66 5.66 0 0 0-5.655 5.339A6.66 6.66 0 0 0 7.625 21H12v1H7.625A7.66 7.66 0 0 1 0 14.29C-.055 11.865.9 9.703 2.956 9.273A9.344 9.344 0 0 1 12.19 2.38z" fill="#34A853"/>
            </svg>
            <span className="text-sm font-semibold">Google Cloud</span>
          </div>

          {/* Microsoft Azure */}
          <div className="flex items-center gap-2.5 text-stone-400 hover:text-stone-600 dark:text-gray-500 dark:hover:text-gray-300 transition-colors group">
            <svg className="h-5 w-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M13.05 4.24L6.56 19.05l11.59.01-2.82-3.49a328.54 328.54 0 0 1-3.28-4.11c1.16-.83 4.97-5.55 5.79-6.63L13.05 4.24zm-2.33.21L4.35 7.87 1 18.4l4.8.01c-.02-.57 3.02-7.67 4.92-13.96zM11.72 4.45l.3 1.03-.3-1.03z" fill="#0078D4"/>
            </svg>
            <span className="text-sm font-semibold">Microsoft Azure</span>
          </div>

          {/* DigitalOcean */}
          <div className="flex items-center gap-2.5 text-stone-400 hover:text-stone-600 dark:text-gray-500 dark:hover:text-gray-300 transition-colors group">
            <svg className="h-5 w-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M12.04 0C5.408 0 .04 5.367.04 12c0 6.628 5.368 12 11.998 12 6.632 0 12-5.372 12-12 0-6.633-5.368-12-12-12zm0 21.588v-3.744c3.217 0 5.756-3.264 4.484-6.628-.46-1.208-1.44-2.19-2.65-2.65-3.36-1.272-6.626 1.267-6.626 4.483H3.508C3.508 7.38 8.303 2.924 14.004 3.42c4.18.364 7.61 3.796 7.974 7.975.496 5.7-3.96 10.494-9.938 10.194z" fill="#0080FF"/>
            </svg>
            <span className="text-sm font-semibold">DigitalOcean</span>
          </div>

        </div>
      </div>
    </FadeIn>
  );
}

/* ─── Features ───────────────────────────────────────────────────────── */
interface Feature {
  icon: React.ElementType;
  title: string;
  description: string;
  color: string;
  detail: {
    problem: string;
    how: string[];
    outcome: string;
  };
}

const features: Feature[] = [
  {
    icon: BarChart3,
    title: 'Real-time analytics',
    description: 'Drill into spend by service, region, or tag across all cloud accounts in one view.',
    color: 'bg-blue-50 text-blue-600',
    detail: {
      problem: 'Most teams only see their cloud bill after it arrives — by then the damage is done. Spend is siloed across AWS, GCP, Azure, and DigitalOcean with no unified view.',
      how: [
        'Syncs cost data hourly from all connected cloud accounts via native billing APIs',
        'Break down spend by service, region, resource tag, or custom group',
        'Compare any two time periods side by side to spot trends instantly',
        'Pre-aggregated daily summaries mean dashboards load in milliseconds',
      ],
      outcome: 'Your team gets a single source of truth for cloud spend — no more spreadsheet reconciliation at month end.',
    },
  },
  {
    icon: TrendingDown,
    title: 'AI forecasting',
    description: 'EWMA-based 30-day projections with confidence intervals — always know what\'s coming.',
    color: 'bg-violet-50 text-violet-600',
    detail: {
      problem: 'Cloud costs are unpredictable. Teams regularly overshoot quarterly budgets because they have no forward visibility — they\'re always looking at last month\'s numbers.',
      how: [
        'Exponentially Weighted Moving Average (EWMA) model trained on your last 90 days of spend',
        'Weights recent data more heavily — picks up seasonal trends and growth curves',
        'Produces ±1.5σ confidence intervals so you see best and worst case scenarios',
        'Forecast refreshes every 24 hours as new actuals come in',
      ],
      outcome: 'Finance teams get a reliable number to put in the budget. Engineering teams get an early warning before they blow past it.',
    },
  },
  {
    icon: Bell,
    title: 'Anomaly detection',
    description: 'Z-score detection flags cost spikes before they become budget disasters.',
    color: 'bg-orange-50 text-orange-600',
    detail: {
      problem: 'A misconfigured Lambda that runs in a loop. An engineer who forgot to turn off a GPU cluster. A data transfer spike from a misconfigured S3 bucket. These happen silently and only surface on the bill.',
      how: [
        'Z-score algorithm computes the statistical deviation of each day\'s spend vs. your rolling baseline',
        'Anomalies flagged when spend deviates by more than 2σ from the expected range',
        'Severity levels (low / medium / high / critical) based on deviation magnitude and absolute spend',
        'Instant email and Slack alerts the moment a spike is detected — not at billing time',
      ],
      outcome: 'Catch runaway costs within hours, not weeks. Average time from spike to detection: under 2 hours.',
    },
  },
  {
    icon: Zap,
    title: 'Autopilot',
    description: 'Set Safe, Conservative, or Aggressive mode. Flareo acts within your limits — automatically.',
    color: 'bg-blue-50 text-blue-600',
    detail: {
      problem: 'Finding waste is the easy part. Acting on it is where teams stall — every recommendation requires someone to review, approve, and execute manually. That never happens consistently.',
      how: [
        'Three modes: Safe (48h delay, reversible only), Conservative (your approval, instant execution), Aggressive (fully automatic within confidence threshold)',
        'Covers all major resource types: EC2, Azure VMs, GCP Compute, DigitalOcean Droplets, EBS volumes, GCS disks, S3 buckets, and RDS downsizing',
        'Scheduled execution — approve an action to run at a specific time (e.g. shut down dev servers every night at 8pm)',
        'Daily action limit — a blast radius cap so autopilot never runs away',
        'Trust plateau: autopilot only activates after 3 manually-confirmed actions — Flareo earns the right to act',
        'Protected resources list — shield production instances from ever being touched',
        'Kill switch: one click pauses all automation and returns every pending action to manual review',
        'Every action is logged, reversible, and one-click rollback away',
      ],
      outcome: 'Teams using Autopilot in Conservative mode recover an average of 32% of cloud spend within 90 days — without writing a single script.',
    },
  },
  {
    icon: FileText,
    title: 'Budget guardrails',
    description: 'Set limits per account or service. Get alerted at 80%, 90%, and 100%.',
    color: 'bg-red-50 text-red-600',
    detail: {
      problem: 'Without hard guardrails, cloud budgets are just suggestions. Teams get surprised at month end when a project ran 40% over because nobody was watching.',
      how: [
        'Create budgets scoped to a single cloud account, a set of services, or your entire org',
        'Choose monthly, quarterly, or annual budget periods',
        'Automatic threshold alerts at 80%, 90%, and 100% of budget — via email and Slack',
        'Budget utilization is recalculated after every sync so your alert is always current',
      ],
      outcome: 'Engineering leads set it and forget it. Finance knows they\'ll hear about it before a budget is blown, not after.',
    },
  },
  {
    icon: ShieldCheck,
    title: 'Bank-grade security',
    description: 'AES-256-GCM encryption, httpOnly cookies, rate-limited auth, input sanitization, and RBAC — security built into every layer.',
    color: 'bg-emerald-50 text-emerald-600',
    detail: {
      problem: 'Your cloud credentials are the keys to your infrastructure. A leaked AWS access key can rack up hundreds of thousands in compute charges in hours. Most SaaS tools store credentials with weak encryption or expose session tokens to JavaScript.',
      how: [
        'AES-256-GCM authenticated encryption — every credential is encrypted at rest with a unique IV; the auth tag detects any tampering before decryption',
        'Session tokens live exclusively in httpOnly, SameSite=strict cookies — JavaScript can never read them, blocking XSS-based session theft',
        'AWS credentials verified via STS GetCallerIdentity before storage — invalid keys are rejected instantly, never written to disk',
        'GCP service account keys validated against google-auth-library — no placeholder tokens, no silent failures',
        'All auth endpoints rate-limited: 5 logins/min, 3 registrations/hr, 30 /me checks/min, 60 webhook calls/min',
        'Account lockout after 10 failed logins with automatic 15-minute unlock',
        'Input sanitization on every endpoint strips HTML, blocks SQL injection and XSS payloads before they reach the database',
        'Role-based access control (Admin / Finance / Engineer / Viewer) scopes every action',
        'Full audit log of every credential access, member change, and billing event',
      ],
      outcome: 'Your cloud credentials are safer with Flareo than in a .env file on a developer\'s laptop — and safer than most tools charging 10× the price.',
    },
  },
];

function FeatureModal({ feature, onClose }: { feature: Feature; onClose: () => void }) {
  // Close on Escape key
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-sm" />

      {/* Panel */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl shadow-stone-900/20 w-full max-w-lg max-h-[85vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-6 pb-0">
          <div className="flex items-center gap-3">
            <div className={`inline-flex p-2.5 rounded-xl ${feature.color}`}>
              <feature.icon className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-stone-900 dark:text-gray-100 text-lg">{feature.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 hover:bg-stone-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Problem */}
          <div>
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-widest mb-2">The problem</p>
            <p className="text-stone-600 dark:text-gray-300 text-sm leading-relaxed">{feature.detail.problem}</p>
          </div>

          {/* How it works */}
          <div>
            <p className="text-[11px] font-semibold text-stone-400 uppercase tracking-widest mb-3">How Flareo solves it</p>
            <ul className="space-y-2.5">
              {feature.detail.how.map((point, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                  <span className="text-stone-600 dark:text-gray-300 text-sm leading-relaxed">{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Outcome */}
          <div className="bg-stone-50 dark:bg-gray-800 rounded-xl px-4 py-3.5 border border-stone-100 dark:border-gray-700">
            <p className="text-[11px] font-semibold text-stone-400 dark:text-gray-500 uppercase tracking-widest mb-1.5">The outcome</p>
            <p className="text-stone-700 dark:text-gray-200 text-sm leading-relaxed font-medium">{feature.detail.outcome}</p>
          </div>

          <Link
            href="/register"
            className="flex items-center justify-center gap-2 w-full bg-stone-900 text-white text-sm font-semibold py-3 rounded-xl hover:bg-stone-700 transition-colors"
          >
            Get started free <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Features() {
  const [activeFeature, setActiveFeature] = useState<Feature | null>(null);

  return (
    <section id="features" className="relative py-28 bg-[#FAFAF7] dark:bg-gray-950">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20" />
      <div className="relative max-w-6xl mx-auto px-6">
        <FadeUp className="text-center mb-16 max-w-2xl mx-auto">
          <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-widest mb-3">Features</p>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 dark:text-gray-100 leading-tight">
            Not just visibility.<br />
            <span className="italic">Automation.</span>
          </h2>
        </FadeUp>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <FadeUp key={f.title} delay={i * 0.07}>
              <div className="group bg-white dark:bg-gray-900 rounded-2xl p-7 border border-stone-100 dark:border-gray-800 hover:border-stone-200 dark:hover:border-gray-700 hover:shadow-lg hover:shadow-stone-900/5 transition-all duration-300 h-full flex flex-col">
                <div className={`inline-flex p-2.5 rounded-xl ${f.color} mb-5 self-start`}>
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-stone-900 dark:text-gray-100 text-[15px] mb-2">{f.title}</h3>
                <p className="text-stone-500 dark:text-gray-400 text-sm leading-relaxed flex-1">{f.description}</p>
                <button
                  onClick={() => setActiveFeature(f)}
                  className="mt-5 flex items-center gap-1 text-sm font-semibold text-stone-900 dark:text-gray-100 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  Learn more <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {activeFeature && (
          <FeatureModal feature={activeFeature} onClose={() => setActiveFeature(null)} />
        )}
      </AnimatePresence>
    </section>
  );
}

/* ─── How It Works ───────────────────────────────────────────────────── */
const HOW_STEPS = [
  { num: '01', title: 'Connect your cloud account', desc: '2 minutes. Read-only IAM role. We never touch your infra without approval.', color: 'text-blue-200', icon: Cloud, iconCls: 'bg-blue-50 text-blue-600', hoverBorder: 'hover:border-blue-300 dark:hover:border-blue-600', shadow: '0 16px 40px rgba(96,165,250,0.22)' },
  { num: '02', title: 'Flareo scans for waste',      desc: 'Our engine analyzes idle resources, reserved instance gaps, and rightsizing across every account.', color: 'text-violet-200', icon: TrendingDown, iconCls: 'bg-violet-50 text-violet-600', hoverBorder: 'hover:border-violet-300 dark:hover:border-violet-600', shadow: '0 16px 40px rgba(167,139,250,0.22)' },
  { num: '03', title: 'See exactly what\'s wrong',   desc: 'Every recommendation includes evidence — resource ID, last activity, daily waste, and a confidence score.', color: 'text-amber-200', icon: BarChart3, iconCls: 'bg-amber-50 text-amber-600', hoverBorder: 'hover:border-amber-300 dark:hover:border-amber-600', shadow: '0 16px 40px rgba(251,191,36,0.22)' },
  { num: '04', title: 'Approve once. Done.',         desc: 'Click approve and Flareo executes. Or set Autopilot — it handles routine cleanup automatically.', color: 'text-green-200', icon: ShieldCheck, iconCls: 'bg-green-50 text-green-600', hoverBorder: 'hover:border-green-300 dark:hover:border-green-600', shadow: '0 16px 40px rgba(52,211,153,0.22)' },
  { num: '05', title: 'Watch savings compound',      desc: 'Every dollar recovered is tracked on your dashboard. Every action is logged, reversible, and audited.', color: 'text-rose-200', icon: FileText, iconCls: 'bg-rose-50 text-rose-600', hoverBorder: 'hover:border-rose-300 dark:hover:border-rose-600', shadow: '0 16px 40px rgba(251,113,133,0.22)' },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="relative py-28 bg-white dark:bg-gray-900 border-t border-stone-100 dark:border-gray-800">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20" />
      <div className="relative max-w-6xl mx-auto px-6">
        <FadeUp className="text-center mb-14 max-w-2xl mx-auto">
          <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-widest mb-3">How It Works</p>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 dark:text-gray-100 leading-tight">
            From connected to saving<br />
            <span className="italic">in under 10 minutes.</span>
          </h2>
        </FadeUp>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-10">
          {HOW_STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <FadeUp key={s.num} delay={i * 0.07} className="h-full">
                <motion.div
                  className={`bg-[#FAFAF7] dark:bg-gray-800 rounded-2xl p-6 border border-stone-100 dark:border-gray-700 ${s.hoverBorder} h-full flex flex-col gap-3 transition-colors duration-200 cursor-default`}
                  whileHover={{ y: -8, boxShadow: s.shadow }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                >
                  <span className={`text-5xl font-black leading-none select-none ${s.color}`}>{s.num}</span>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${s.iconCls}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="font-semibold text-stone-900 dark:text-gray-100 text-sm leading-snug">{s.title}</p>
                  <p className="text-stone-500 dark:text-gray-400 text-xs leading-relaxed">{s.desc}</p>
                </motion.div>
              </FadeUp>
            );
          })}
        </div>
        <FadeUp className="text-center">
          <Link href="/how-it-works" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
            See the full walkthrough <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </FadeUp>
      </div>
    </section>
  );
}

/* ─── Use Cases ──────────────────────────────────────────────────────── */
const USE_CASE_PAINS = [
  { role: 'Startup CTO',           pain: '"We\'re spending $12k/month on AWS. I have no idea where it goes."',   badge: 'bg-blue-100 text-blue-700' },
  { role: 'Engineering Team',      pain: '"Someone left a GPU instance running for 6 weeks."',                    badge: 'bg-green-100 text-green-700' },
  { role: 'Finance / FinOps',      pain: '"The cloud bill is different every month. I can\'t forecast it."',      badge: 'bg-violet-100 text-violet-700' },
  { role: 'Scale-up / Platform',   pain: '"We have 14 AWS accounts. Nobody has full visibility."',                badge: 'bg-orange-100 text-orange-700' },
];

function UseCases() {
  return (
    <section id="use-cases" className="relative py-28 bg-[#FAFAF7] dark:bg-gray-950">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20" />
      <div className="relative max-w-6xl mx-auto px-6">
        <FadeUp className="text-center mb-14 max-w-2xl mx-auto">
          <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-widest mb-3">Use Cases</p>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 dark:text-gray-100 leading-tight">
            We've seen every version<br />
            <span className="italic">of this problem.</span>
          </h2>
        </FadeUp>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-10">
          {USE_CASE_PAINS.map((c, i) => (
            <FadeUp key={c.role} delay={i * 0.07}>
              <div className="bg-white dark:bg-gray-900 rounded-2xl p-7 border border-stone-100 dark:border-gray-800 h-full">
                <span className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full mb-4 ${c.badge}`}>{c.role}</span>
                <blockquote className="text-stone-800 dark:text-gray-100 font-semibold text-base leading-snug">{c.pain}</blockquote>
              </div>
            </FadeUp>
          ))}
        </div>
        <FadeUp className="text-center">
          <Link href="/use-cases" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
            See how Flareo solves each one <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </FadeUp>
      </div>
    </section>
  );
}

/* ─── Results ────────────────────────────────────────────────────────── */
const RESULT_STATS = [
  { value: '32%', label: 'Average cloud spend reduction in first 90 days', color: 'text-blue-600' },
  { value: '4.2h', label: 'From connect to first recommendation', color: 'text-violet-600' },
  { value: '$0', label: 'Cost of mistakes — every action is reversible', color: 'text-green-600' },
];

function Results() {
  return (
    <section id="results" className="relative py-28 bg-white dark:bg-gray-900 border-t border-stone-100 dark:border-gray-800">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20" />
      <div className="relative max-w-6xl mx-auto px-6">
        <FadeUp className="text-center mb-14 max-w-2xl mx-auto">
          <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-widest mb-3">Results</p>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 dark:text-gray-100 leading-tight">
            Cloud waste is real.<br />
            <span className="italic">The math doesn't lie.</span>
          </h2>
          <p className="mt-4 text-stone-500 dark:text-gray-400 text-base">
            Here's why Flareo consistently finds savings that billing dashboards miss.
          </p>
        </FadeUp>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
          {RESULT_STATS.map((s, i) => (
            <FadeUp key={s.value} delay={i * 0.07}>
              <div className="bg-[#FAFAF7] dark:bg-gray-800 rounded-2xl p-8 border border-stone-100 dark:border-gray-700 text-center h-full">
                <div className={`text-6xl font-black mb-3 ${s.color}`}>{s.value}</div>
                <p className="text-stone-500 dark:text-gray-400 text-sm leading-relaxed">{s.label}</p>
              </div>
            </FadeUp>
          ))}
        </div>
        <FadeUp className="text-center">
          <Link href="/results" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
            See the full proof <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </FadeUp>
      </div>
    </section>
  );
}

/* ─── Stats ──────────────────────────────────────────────────────────── */
const stats = [
  { value: '32%', label: 'Average cloud spend reduction', sub: 'In the first 90 days' },
  { value: '4.2h', label: 'From connect to first recommendation', sub: 'No manual setup required' },
  { value: '$0', label: 'Cost of mistakes', sub: 'Every action is reversible by default' },
  { value: '4 clouds', label: 'Supported providers', sub: 'AWS · GCP · Azure · DO' },
];

function Stats() {
  return (
    <section className="py-20 bg-gray-950">
      <div className="max-w-5xl mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-10 divide-x divide-gray-800">
          {stats.map((stat, i) => (
            <FadeUp key={stat.label} delay={i * 0.08} className="text-center px-6 first:pl-0 last:pr-0">
              <div className="font-serif text-4xl md:text-5xl font-bold text-white mb-2 whitespace-nowrap">{stat.value}</div>
              <div className="text-gray-300 text-sm font-medium mb-1">{stat.label}</div>
              <div className="text-gray-500 text-xs">{stat.sub}</div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Pricing ────────────────────────────────────────────────────────── */
const plans = [
  {
    name: 'Starter',
    price: '₹2,099',
    usd: '~$25/mo',
    description: 'Perfect for small teams getting started with cost visibility.',
    features: ['3 cloud accounts', '5 team seats', 'Anomaly detection', 'Budget alerts & guardrails', 'Basic AI recommendations', 'Cost allocation & chargeback', 'CSV exports', '30-day history', 'Audit logs (7 days, up to 300 rows, no export)'],
    cta: 'Start free trial',
    highlighted: false,
  },
  {
    name: 'Professional',
    price: '₹5,999',
    usd: '~$72/mo',
    description: 'For growing teams that need automation and deeper analytics.',
    features: ['10 cloud accounts', '20 seats', 'Everything in Starter', 'Full AI recommendations', 'AI forecasting', 'CSV · XLSX · PDF reports', 'Autonomous cost actions', 'Slack & email alerts', '12-month history', 'Audit logs (90 days + filters)'],
    cta: 'Start free trial',
    highlighted: true,
  },
  {
    name: 'Enterprise',
    price: '₹12,999',
    usd: '~$156/mo',
    description: 'For large orgs with complex multi-cloud environments.',
    features: ['Unlimited accounts', 'Unlimited seats', 'Everything in Pro', 'Audit logs (unlimited + export/compliance)', 'Custom integrations', 'SSO & SAML', 'Dedicated CSM'],
    cta: 'Contact sales',
    highlighted: false,
  },
];

function Pricing() {
  return (
    <section id="pricing" className="relative py-28 bg-[#FAFAF7] dark:bg-gray-950">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20" />
      <div className="relative max-w-6xl mx-auto px-6">
        <FadeUp className="text-center mb-14 max-w-lg mx-auto">
          <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-widest mb-3">Pricing</p>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 dark:text-gray-100 leading-tight">
            Simple, <span className="italic">transparent</span> pricing.
          </h2>
          <p className="mt-4 text-stone-500 text-sm">
            Start free. No credit card required.
          </p>
        </FadeUp>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          {plans.map((plan, i) => (
            <FadeUp key={plan.name} delay={i * 0.1}>
              <div className={`relative rounded-2xl p-8 h-full flex flex-col ${
                plan.highlighted
                  ? 'bg-stone-900 text-white ring-2 ring-stone-900 shadow-2xl shadow-stone-900/25'
                  : 'bg-white dark:bg-gray-900 border border-stone-200 dark:border-gray-700'
              }`}>
                {plan.highlighted && (
                  <div className="absolute -top-3.5 inset-x-0 flex justify-center">
                    <span className="bg-blue-600 text-white text-[11px] font-bold px-4 py-1 rounded-full">Most popular</span>
                  </div>
                )}

                <div className="mb-6">
                  <p className={`text-xs font-semibold uppercase tracking-widest mb-1 ${plan.highlighted ? 'text-blue-400' : 'text-blue-600'}`}>
                    {plan.name}
                  </p>
                  <div className="flex items-baseline gap-1.5 mb-2">
                    <span className={`font-serif text-4xl font-bold ${plan.highlighted ? 'text-white' : 'text-stone-900 dark:text-gray-100'}`}>
                      {plan.price}
                    </span>
                  </div>
                  <p className={`text-xs mb-3 ${plan.highlighted ? 'text-stone-400' : 'text-stone-400'}`}>{plan.usd}</p>
                  <p className={`text-sm leading-relaxed ${plan.highlighted ? 'text-stone-400' : 'text-stone-500'}`}>
                    {plan.description}
                  </p>
                </div>

                <ul className="space-y-2.5 flex-1 mb-7">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-center gap-2.5">
                      <Check className={`h-4 w-4 flex-shrink-0 ${plan.highlighted ? 'text-blue-400' : 'text-blue-600'}`} />
                      <span className={`text-sm ${plan.highlighted ? 'text-stone-300' : 'text-stone-600 dark:text-gray-400'}`}>{f}</span>
                    </li>
                  ))}
                </ul>

                <Link href="/register"
                  className={`block text-center text-sm font-semibold py-3 rounded-full transition-colors ${
                    plan.highlighted
                      ? 'bg-blue-600 text-white hover:bg-blue-500'
                      : 'bg-stone-900 text-white hover:bg-stone-700'
                  }`}>
                  {plan.cta}
                </Link>
              </div>
            </FadeUp>
          ))}
        </div>

        <FadeUp className="mt-8 text-center">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors"
          >
            See full plan comparison
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </FadeUp>
      </div>
    </section>
  );
}

/* ─── About ──────────────────────────────────────────────────────────── */
function About() {
  const pillars = [
    { title: 'Built for engineers', body: 'We know you have better things to do than stare at billing dashboards. Flareo surfaces what matters — anomalies, savings, forecasts — so you can get back to building.' },
    { title: 'Privacy first', body: 'Cloud credentials are encrypted with AES-256-GCM before touching the database — every record gets a unique IV, the auth tag detects tampering. Session tokens live only in httpOnly, SameSite=strict cookies. AWS and GCP credentials are verified against real cloud APIs before storage. Rate limiting, input sanitization, and account lockout are on by default for every account.' },
    { title: 'No vendor lock-in', body: 'Works across AWS, GCP, Azure, and DigitalOcean simultaneously. Export everything as CSV or PDF any time — your data is always yours.' },
  ];

  return (
    <section id="about" className="relative py-28 bg-white dark:bg-gray-900 border-t border-stone-100 dark:border-gray-800">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20" />
      <div className="relative max-w-6xl mx-auto px-6">
        <FadeUp className="text-center mb-16 max-w-2xl mx-auto">
          <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-widest mb-3">About</p>
          <h2 className="font-serif text-4xl md:text-5xl font-bold text-stone-900 dark:text-gray-100 leading-tight">
            Why we built <span className="italic">Flareo.</span>
          </h2>
          <p className="mt-5 text-stone-500 dark:text-gray-400 text-base leading-relaxed">
            Cloud waste is a solved problem — the data exists, the actions are known.
            What's missing is automation. We built Flareo to be the autopilot that
            finds waste, proves it, and fixes it — so your team never has to.
          </p>
        </FadeUp>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {pillars.map((p, i) => (
            <FadeUp key={p.title} delay={i * 0.1}>
              <div className="flex flex-col gap-3">
                <div className="h-px w-10 bg-blue-600" />
                <h3 className="font-semibold text-stone-900 dark:text-gray-100 text-lg">{p.title}</h3>
                <p className="text-stone-500 dark:text-gray-400 text-sm leading-relaxed">{p.body}</p>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Final CTA ──────────────────────────────────────────────────────── */
function FinalCTA() {
  return (
    <section className="relative py-28 bg-white dark:bg-gray-900">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#b8b4aa_1px,transparent_1px)] bg-[size:32px_32px] bg-center opacity-70 dark:opacity-20" />
      <div className="relative max-w-2xl mx-auto px-6 text-center">
        <FadeUp>
          <h2 className="font-serif text-5xl md:text-6xl font-bold text-stone-900 dark:text-gray-100 leading-[1.1] mb-5">
            Ready to cut your<br />
            <span className="italic text-blue-600">cloud bill?</span>
          </h2>
          <p className="text-stone-500 dark:text-gray-400 text-base mb-9">
            Join teams already saving thousands every month with Flareo.
          </p>
          <Link href="/register"
            className="group inline-flex items-center gap-2 bg-stone-900 text-white font-semibold text-sm px-8 py-4 rounded-full hover:bg-stone-700 transition-colors shadow-xl shadow-stone-900/15">
            Get started for free
            <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
          <p className="mt-4 text-xs text-stone-400">No credit card · 14-day free trial · Cancel anytime</p>
          <div className="mt-6 flex items-center justify-center gap-6 flex-wrap">
            {[
              { Icon: Lock, label: 'AES-256-GCM encrypted' },
              { Icon: Cookie, label: 'httpOnly · SameSite=strict' },
              { Icon: ShieldCheck, label: 'Rate-limited auth' },
              { Icon: Key, label: 'Credential verified at connect' },
            ].map(b => (
              <span key={b.label} className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-gray-400">
                <b.Icon className="h-3 w-3 text-stone-400" strokeWidth={2} />
                {b.label}
              </span>
            ))}
          </div>
        </FadeUp>
      </div>
    </section>
  );
}

/* ─── Footer ─────────────────────────────────────────────────────────── */
function Footer() {
  return (
    <footer className="bg-stone-900 py-10">
      <div className="max-w-6xl mx-auto px-6 grid grid-cols-3 items-center gap-5">
        {/* Left — logo */}
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-md bg-blue-600 flex items-center justify-center">
            <Zap className="h-3 w-3 text-white" />
          </div>
          <span className="text-white font-bold text-sm">Flareo</span>
        </div>
        {/* Center — links (always true-centered) */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-6">
            {[['Privacy', '/privacy'], ['Terms', '/terms'], ['Contact', '/contact']].map(([l, href]) => (
              <Link key={l} href={href} className="text-stone-400 hover:text-white text-sm transition-colors">{l}</Link>
            ))}
          </div>
          <Link href="/404" className="text-stone-400 hover:text-white text-sm transition-colors">404</Link>
        </div>
        {/* Right — copyright */}
        <p className="text-stone-500 text-xs text-right">© 2026 Flareo. All rights reserved.</p>
      </div>
    </footer>
  );
}

/* ─── Capabilities Teaser ────────────────────────────────────────────── */
const PROVIDERS = [
  {
    name: 'AWS', dot: 'bg-orange-400',
    pillColor: 'bg-orange-50 border-orange-200 text-orange-700 dark:bg-orange-900/20 dark:border-orange-800 dark:text-orange-300',
    pills: [
      { label: 'Stop EC2', reversible: true, trigger: 'CPU < 1% for 14+ days', desc: 'Stops idle EC2 instances that haven\'t done meaningful work in two weeks. The instance is preserved — start it back in one click from the Actions page.' },
      { label: 'Release Elastic IP', reversible: false, trigger: 'IP unattached to any resource', desc: 'Frees reserved Elastic IPs sitting idle at $0.005/hr each. Once released the IP returns to AWS\'s pool — this action cannot be undone.' },
      { label: 'Delete EBS', reversible: false, trigger: 'Detached for 30+ days', desc: 'Removes EBS volumes that have been detached from all instances for over a month. A final snapshot is logged before deletion for audit purposes.' },
      { label: 'Delete S3', reversible: false, trigger: '0 requests for 90 days', desc: 'Purges all object versions and delete markers, then deletes the bucket. Triggered only when the bucket has received zero API requests in 90 days.' },
      { label: 'Downsize RDS', reversible: true, trigger: 'Avg connections < 5% of max', desc: 'Modifies the DB instance class (e.g. db.r5.2xlarge → db.r5.large) during a low-traffic window. Flareo stores the original class so it can be scaled back up instantly.' },
    ],
  },
  {
    name: 'GCP', dot: 'bg-blue-400',
    pillColor: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-300',
    pills: [
      { label: 'Stop Compute VM', reversible: true, trigger: 'CPU < 1% for 14+ days', desc: 'Stops a GCE instance that has been idle for two weeks. Compute stops billing for vCPUs and memory while the VM is stopped — disk charges still apply.' },
      { label: 'Delete Persistent Disk', reversible: false, trigger: 'Unattached for 30+ days', desc: 'Deletes a GCS persistent disk that has been detached from all VMs for over 30 days. Action is irreversible; a snapshot reference is saved to the audit log.' },
      { label: 'Release Static IP', reversible: false, trigger: 'Unattached static IP', desc: 'Releases reserved static external IPs that are no longer attached to workloads. Once released, the address may not be recoverable.' },
      { label: 'Delete Snapshot', reversible: false, trigger: 'Old snapshot with no active dependency', desc: 'Deletes stale compute snapshots that are no longer part of a restore strategy, reducing long-tail storage costs.' },
    ],
  },
  {
    name: 'Azure', dot: 'bg-sky-400',
    pillColor: 'bg-sky-50 border-sky-200 text-sky-700 dark:bg-sky-900/20 dark:border-sky-800 dark:text-sky-300',
    pills: [
      { label: 'Stop Virtual Machine', reversible: true, trigger: 'CPU < 1% for 14+ days', desc: 'Deallocates the Azure VM so compute billing stops entirely. Unlike a guest-OS shutdown, deallocation releases the underlying hardware — you pay only for the disk.' },
      { label: 'Delete Managed Disk', reversible: false, trigger: 'Unattached for 30+ days', desc: 'Deletes unattached managed disks after attachment checks, preventing orphaned storage spend from accumulating.' },
      { label: 'Resize Virtual Machine', reversible: true, trigger: 'CPU and memory under target for 14+ days', desc: 'Resizes over-provisioned VMs to a smaller SKU. Original size is recorded so teams can roll back if workload demand changes.' },
    ],
  },
  {
    name: 'DigitalOcean', dot: 'bg-teal-400',
    pillColor: 'bg-teal-50 border-teal-200 text-teal-700 dark:bg-teal-900/20 dark:border-teal-800 dark:text-teal-300',
    pills: [
      { label: 'Power Off Droplet', reversible: true, trigger: 'CPU < 1% for 14+ days', desc: 'Powers off the Droplet via the DO API. Note: DigitalOcean still bills for powered-off Droplets (you\'re reserving the slot). Use this as a signal to evaluate deletion.' },
      { label: 'Delete Volume', reversible: false, trigger: 'Detached for 30+ days', desc: 'Deletes orphaned block volumes that are not attached to any Droplet and are not part of an active backup policy.' },
      { label: 'Resize Droplet', reversible: true, trigger: 'Persistent low utilization', desc: 'Resizes over-provisioned Droplets down to smaller plans and stores the original size for potential rollback.' },
    ],
  },
];

function CapabilitiesTeaser() {
  const [active, setActive] = React.useState<{ providerName: string; pill: string } | null>(null);

  const activePill = React.useMemo(() => {
    if (!active) return null;
    const p = PROVIDERS.find(pr => pr.name === active.providerName);
    return p?.pills.find(pi => pi.label === active.pill) ?? null;
  }, [active]);

  return (
    <section className="py-20 bg-[#FAFAF7] dark:bg-gray-950 relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-[0.45] dark:opacity-[0.15]"
        style={{ backgroundImage: 'radial-gradient(circle, #b8b4aa 1px, transparent 1px)', backgroundSize: '32px 32px' }}
      />
      <div className="relative max-w-4xl mx-auto px-6">
        <div className="text-center mb-12">
          <p className="text-xs font-semibold uppercase tracking-widest text-stone-400 mb-3">What We Automate</p>
          <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 dark:text-white tracking-tight">15 automated actions. 4 cloud providers.</h2>
          <p className="mt-3 text-stone-500 dark:text-stone-400 text-base">Flareo doesn&apos;t just surface waste — it eliminates it.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {PROVIDERS.map((p) => (
            <div key={p.name} className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-gray-900 p-5 shadow-sm flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${p.dot}`} />
                <span className="text-sm font-semibold text-stone-800 dark:text-stone-100">{p.name}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.pills.map((pill) => (
                  <button
                    key={pill.label}
                    onClick={() => setActive(a => a?.pill === pill.label && a.providerName === p.name ? null : { providerName: p.name, pill: pill.label })}
                    className={`text-xs font-medium px-3 py-1 rounded-full border cursor-pointer transition-all hover:scale-105 active:scale-95 ${p.pillColor} ${active?.pill === pill.label && active.providerName === p.name ? 'ring-2 ring-offset-1 ring-current' : ''}`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {/* Inline popover — expands inside the card when a pill from this provider is active */}
              {active?.providerName === p.name && activePill && (
                <div className="mt-1 rounded-xl bg-stone-50 dark:bg-gray-800 border border-stone-200 dark:border-stone-700 p-4 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">{activePill.label}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${activePill.reversible ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' : 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'}`}>
                      {activePill.reversible ? '✓ Reversible' : '⚠ Irreversible'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">{activePill.desc}</p>
                  <p className="text-[10px] text-stone-400 dark:text-stone-500 font-medium">Triggers when: {activePill.trigger}</p>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-10 text-center">
          <Link href="/capabilities" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline underline-offset-4">
            See the full breakdown <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ─── Page ───────────────────────────────────────────────────────────── */
export default function LandingPage() {
  return (
    <>
      <Navbar />
      <Hero />
      <ProvidersStrip />
      <Features />
      <ScrollStory />
      <HowItWorks />
      <UseCases />
      <CapabilitiesTeaser />
      <Results />
      <Stats />
      <Pricing />
      <About />
      <FinalCTA />
      <Footer />
    </>
  );
}
