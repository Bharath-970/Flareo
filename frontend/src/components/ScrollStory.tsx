'use client';

import { useRef, useEffect } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';

/* ─── hear.ai dipole field — treadmill cycling ────────────────────────────
   Ellipses cycle outer → inner driven by scroll phase.
   - NORM_OUTER: fixed anchor ellipse (widest, touches edges)
   - NORM_INNER: innermost ellipse (narrowest, converges at center dot)
   - CYCLING: number of ellipses in the treadmill
   Each ellipse: semi-minor b = H×0.42, semi-major a = W×(0.5 − normL)     */
const NORM_OUTER = 0.30;           // fixed anchor — inset ~10% from edges
const NORM_INNER = 736.5 / 1547;  // ~0.476 — innermost cycling position
const CYCLING    = 10;            // 10 left + 10 right cycling + 2 fixed = 22 total

const K = 0.5523; // cubic bezier circle-approximation constant

const STEPS = [
  {
    num: '01', tag: 'Setup', accent: '#60a5fa',
    title: 'Connect your clouds',
    body: 'Link AWS, GCP, Azure and DigitalOcean in minutes. AES-256 encrypted credentials, zero configuration.',
  },
  {
    num: '02', tag: 'Intelligence', accent: '#a78bfa',
    title: 'Detect anomalies instantly',
    body: 'Our ML engine watches every service, region, and hour. Cost spikes flagged before they blow your budget.',
  },
  {
    num: '03', tag: 'Action', accent: '#34d399',
    title: 'Act on savings',
    body: 'Idle resources, rightsizing, reserved instances — ranked by savings impact so you always know what to fix first.',
  },
];

export function ScrollStory() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef  = useRef<HTMLCanvasElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 50, damping: 15 });

  /* ── Canvas animation ──────────────────────────────────────────────── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    let animId: number;
    let W = 0, H = 0;
    let idleT = 0;
    let lastT = performance.now();

    function sizeCanvas() {
      W = canvas!.width  = canvas!.offsetWidth;
      H = canvas!.height = canvas!.offsetHeight;
    }
    const ro = new ResizeObserver(sizeCanvas);
    ro.observe(canvas);
    sizeCanvas();

    /* Append a closed bezier ellipse sub-path */
    function addEllipse(cx: number, cy: number, a: number, b: number) {
      const l = cx - a, r = cx + a, t = cy - b, bo = cy + b;
      ctx.moveTo(l, cy);
      ctx.bezierCurveTo(l,        cy - b * K,  cx - a * K, t,   cx, t);
      ctx.bezierCurveTo(cx + a*K, t,           r, cy - b * K,   r, cy);
      ctx.bezierCurveTo(r,        cy + b * K,  cx + a * K, bo,  cx, bo);
      ctx.bezierCurveTo(cx - a*K, bo,          l, cy + b * K,   l, cy);
      ctx.closePath();
    }

    function frame(now: number) {
      const dt = Math.min((now - lastT) / 1000, 0.05);
      lastT  = now;
      idleT += dt;

      const progress = smooth.get();
      const b  = H * 0.42;   // keep ellipses within viewport — was 0.5 (clipped)
      const cx = W / 2;
      const cy = H * 0.54;   // slightly below center for better visual balance

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#212121';
      ctx.fillRect(0, 0, W, H);

      /* ── Treadmill phase ──────────────────────────────────────────────
         Scroll (0→1) advances the phase, causing ellipses to slide
         from outer → inner. Each ellipse fades in at the outer edge
         and fades out as it approaches the innermost position.
         Idle adds a very slow drift so the field is never fully static. */
      const scrollPhase = progress * 5.0;        // fast when scrolling
      const idlePhase   = idleT * 0.03;          // 1 cycle per ~33 s — gentle idle drift
      const totalPhase  = scrollPhase + idlePhase;

      /* Fixed outermost anchor ellipses — never move */
      const aOuter = W * (0.5 - NORM_OUTER);
      ctx.strokeStyle = 'rgba(148,180,194,0.55)';
      ctx.lineWidth   = 1.8;
      ctx.beginPath();
      addEllipse(NORM_OUTER * W,       cy, aOuter, b);
      addEllipse((1 - NORM_OUTER) * W, cy, aOuter, b);
      ctx.stroke();


      /* ── 21 cycling ellipses — opposite phases per lobe ─────────────────
         Left lobe:  t_L progresses 0→1 (outer → inner, shrinks toward dot)
         Right lobe: t_R = 1 − t_L    (inner → outer, grows away from dot)
         This makes lines appear to flow THROUGH the center from side to side,
         not disappear — lines entering on the left re-emerge on the right.    */
      const FADE_IN  = 0.06;
      const FADE_OUT = 0.88;

      for (let i = 0; i < CYCLING; i++) {
        const tL = ((i / CYCLING) + totalPhase) % 1; // left lobe phase
        const tR = 1 - tL;                            // right lobe phase (mirror)

        const normL_L = NORM_OUTER + tL * (NORM_INNER - NORM_OUTER);
        const normL_R = NORM_OUTER + tR * (NORM_INNER - NORM_OUTER);
        const aL = W * (0.5 - normL_L);
        const aR = W * (0.5 - normL_R);

        const alphaL = tL < FADE_IN  ? tL / FADE_IN
                     : tL > FADE_OUT ? (1 - tL) / (1 - FADE_OUT) : 1;
        const alphaR = tR < FADE_IN  ? tR / FADE_IN
                     : tR > FADE_OUT ? (1 - tR) / (1 - FADE_OUT) : 1;

        const briL = 1 - tL * 0.60;
        const briR = 1 - tR * 0.60;

        if (aL > 1) {
          ctx.strokeStyle = `rgba(148,180,194,${(alphaL * (0.15 + briL * 0.42)).toFixed(3)})`;
          ctx.lineWidth   = 0.75 + briL * 1.05;
          ctx.beginPath();
          addEllipse(normL_L * W, cy, aL, b);
          ctx.stroke();
        }

        if (aR > 1) {
          ctx.strokeStyle = `rgba(148,180,194,${(alphaR * (0.15 + briR * 0.42)).toFixed(3)})`;
          ctx.lineWidth   = 0.75 + briR * 1.05;
          ctx.beginPath();
          addEllipse((1 - normL_R) * W, cy, aR, b);
          ctx.stroke();
        }
      }

      /* Background cap — just enough to cleanly occlude the converging tips */
      ctx.fillStyle = '#212121';
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();

      /* Center dot — solid, no glow */
      ctx.fillStyle = '#FF5A3C';
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();

      animId = requestAnimationFrame(frame);
    }

    animId = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(animId); ro.disconnect(); };
  }, [smooth]);

  /* ── Step text transitions ─────────────────────────────────────────── */
  // Each step fully fades out before the next one starts — no overlap
  const sOp = [
    useTransform(smooth, [0,    0.10, 0.22, 0.30], [1, 1, 0, 0]),
    useTransform(smooth, [0.35, 0.44, 0.56, 0.64], [0, 1, 1, 0]),
    useTransform(smooth, [0.69, 0.78, 1.0,  1.0 ], [0, 1, 1, 1]),
  ];
  const sY = [
    useTransform(smooth, [0,    0.10], [16, 0]),
    useTransform(smooth, [0.35, 0.44], [16, 0]),
    useTransform(smooth, [0.69, 0.78], [16, 0]),
  ];

  return (
    <section ref={sectionRef} className="relative h-[300vh]">
      <div className="sticky top-0 h-screen overflow-hidden bg-[#212121]">

        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

        {/* Gradient — keeps left-side text readable */}
        <div className="absolute inset-y-0 left-0 w-[55%] bg-gradient-to-r from-[#212121]/75 via-[#212121]/30 to-transparent pointer-events-none" />

        {/* Section label */}
        <div className="absolute top-7 left-1/2 -translate-x-1/2">
          <p className="text-[10px] font-semibold text-stone-600 uppercase tracking-widest">
            How it works
          </p>
        </div>

        {/* Step text */}
        <div className="absolute inset-y-0 left-0 flex items-center pl-16 md:pl-24">
          <div className="relative h-72 w-[340px]">
            {STEPS.map((step, i) => (
              <motion.div
                key={i}
                style={{ opacity: sOp[i], y: sY[i] }}
                className="absolute inset-0 flex flex-col justify-center"
              >
                <div
                  className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full mb-4 self-start"
                  style={{ color: step.accent, background: `${step.accent}1a` }}
                >
                  <span className="h-1 w-1 rounded-full" style={{ background: step.accent }} />
                  {step.tag}
                </div>
                <p className="font-serif text-[46px] font-bold leading-none mb-1 select-none"
                  style={{ color: `${step.accent}20` }}>
                  {step.num}
                </p>
                <h3 className="font-serif text-[28px] font-bold text-white leading-tight mb-3">
                  {step.title}
                </h3>
                <p className="text-stone-400 text-[13px] leading-relaxed">
                  {step.body}
                </p>
                <div className="flex gap-2 mt-7">
                  {STEPS.map((_, j) => (
                    <div key={j} className="h-[3px] rounded-full transition-all duration-500"
                      style={{ width: j === i ? 22 : 6, background: j === i ? step.accent : '#333' }} />
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Right-side preview cards */}
        <div className="absolute inset-y-0 right-0 w-[42%] flex items-center justify-center pr-12">

          {/* Step 1 — mini dashboard */}
          <motion.div style={{ opacity: sOp[0], y: sY[0] }} className="absolute w-full max-w-[340px]">
            <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-2xl">
              {/* Title bar */}
              <div className="flex items-center gap-1.5 px-3 py-2 border-b border-stone-100 bg-stone-50">
                <span className="h-2 w-2 rounded-full bg-red-400" />
                <span className="h-2 w-2 rounded-full bg-yellow-400" />
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <div className="flex-1 mx-3 h-4 bg-stone-100 rounded-md flex items-center px-2">
                  <span className="text-[8px] text-stone-400 font-medium">app.flareo.in/dashboard</span>
                </div>
                <span className="text-[9px] font-bold uppercase tracking-widest text-blue-500 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">Demo</span>
              </div>

              {/* Dashboard body */}
              <div className="flex" style={{ height: 210 }}>
                {/* Sidebar */}
                <div className="w-[88px] bg-stone-50 border-r border-stone-100 flex flex-col pt-2 px-2 gap-0.5 flex-shrink-0">
                  {[
                    { label: 'Dashboard', active: true },
                    { label: 'Analytics', active: false },
                    { label: 'Costs', active: false },
                    { label: 'Alerts', active: false },
                    { label: 'Settings', active: false },
                  ].map(item => (
                    <div
                      key={item.label}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg"
                      style={{ background: item.active ? '#eff6ff' : 'transparent' }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full flex-shrink-0"
                        style={{ background: item.active ? '#3b82f6' : '#d1d5db' }} />
                      <span className="text-[9px] font-semibold"
                        style={{ color: item.active ? '#2563eb' : '#9ca3af' }}>{item.label}</span>
                    </div>
                  ))}
                </div>

                {/* Main content */}
                <div className="flex-1 p-3 overflow-hidden">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[9px] text-stone-400 font-semibold uppercase tracking-widest">May 2025</p>
                    <span className="text-[8px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full font-medium">● 4 clouds live</span>
                  </div>

                  {/* KPI row */}
                  <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                    {[
                      { label: 'Monthly spend', value: '$24,830', sub: '↑ 12%', bg: '#eff6ff', subColor: '#f97316' },
                      { label: 'Savings found', value: '$4,200',  sub: '↓ act now', bg: '#f0fdf4', subColor: '#16a34a' },
                      { label: 'Anomalies',     value: '3',       sub: 'active',   bg: '#fff7ed', subColor: '#ef4444' },
                    ].map(k => (
                      <div key={k.label} className="rounded-lg p-2" style={{ background: k.bg }}>
                        <p className="text-[7.5px] text-stone-500 font-medium leading-none mb-1">{k.label}</p>
                        <p className="text-stone-800 text-[12px] font-bold leading-none">{k.value}</p>
                        <p className="text-[7.5px] mt-0.5 font-semibold" style={{ color: k.subColor }}>{k.sub}</p>
                      </div>
                    ))}
                  </div>

                  {/* Bar chart */}
                  <div className="bg-stone-50 rounded-lg p-2">
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-[8px] text-stone-600 font-semibold">Daily cost</p>
                      <p className="text-[8px] text-stone-400">last 14 days</p>
                    </div>
                    <div className="flex items-end gap-[3px] h-[58px]">
                      {[38,52,44,71,60,83,55,79,68,91,74,88,65,95].map((h, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-sm"
                          style={{
                            height: `${h}%`,
                            background: i === 13 ? '#3b82f6' : i >= 10 ? '#93c5fd' : '#bfdbfe',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Status bar */}
              <div className="flex items-center gap-3 px-3 py-1.5 border-t border-stone-100 bg-stone-50">
                {[
                  { dot: '#f97316', label: 'AWS' },
                  { dot: '#3b82f6', label: 'GCP' },
                  { dot: '#818cf8', label: 'Azure' },
                  { dot: '#34d399', label: 'DO' },
                ].map(p => (
                  <div key={p.label} className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.dot }} />
                    <span className="text-[9px] text-stone-500 font-medium">{p.label}</span>
                  </div>
                ))}
                <span className="ml-auto text-[9px] text-emerald-600 font-semibold">Synced now</span>
              </div>
            </div>
          </motion.div>

          {/* Step 2 — anomaly alert */}
          <motion.div style={{ opacity: sOp[1], y: sY[1] }} className="absolute w-full max-w-[300px] space-y-3">
            <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">Anomaly detected</p>
                <span className="text-[10px] font-bold text-red-400 bg-red-400/10 px-2 py-0.5 rounded-full">Critical</span>
              </div>
              <p className="text-white font-semibold text-sm mb-1">EC2 — ap-southeast-1</p>
              <p className="text-stone-400 text-[12px] mb-4">Spend spiked 340% above 30-day baseline</p>
              <div className="flex gap-3">
                <div className="flex-1 bg-white/5 rounded-xl p-3 text-center">
                  <p className="text-stone-500 text-[10px] mb-1">Expected</p>
                  <p className="text-white font-semibold text-sm">₹12,400</p>
                </div>
                <div className="flex-1 bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-center">
                  <p className="text-red-400 text-[10px] mb-1">Actual</p>
                  <p className="text-red-300 font-semibold text-sm">₹54,680</p>
                </div>
              </div>
            </div>
            <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-xl flex items-center gap-3">
              <span className="h-8 w-8 rounded-lg bg-amber-400/10 flex items-center justify-center flex-shrink-0 text-amber-400 text-sm">!</span>
              <div>
                <p className="text-white text-[12px] font-medium">RDS — us-east-1 idle 18 h</p>
                <p className="text-stone-500 text-[11px]">+₹8,200 vs. last week</p>
              </div>
              <span className="ml-auto text-[10px] text-amber-400 font-semibold bg-amber-400/10 px-2 py-0.5 rounded-full">High</span>
            </div>
          </motion.div>

          {/* Step 3 — savings recommendations */}
          <motion.div style={{ opacity: sOp[2], y: sY[2] }} className="absolute w-full max-w-[300px]">
            <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">Top savings</p>
                <p className="text-emerald-400 text-[11px] font-semibold">₹1.2L / mo potential</p>
              </div>
              {[
                { label: 'Right-size 6 EC2 instances', saving: '₹48,200', priority: 'High', color: '#f97316' },
                { label: 'Switch to Reserved — RDS', saving: '₹31,500', priority: 'High', color: '#f97316' },
                { label: 'Delete 14 unattached volumes', saving: '₹12,800', priority: 'Med', color: '#facc15' },
                { label: 'Move cold data to Glacier', saving: '₹8,600', priority: 'Low', color: '#34d399' },
              ].map((r, i) => (
                <div key={i} className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0 gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: r.color }} />
                    <p className="text-stone-300 text-[11px] truncate">{r.label}</p>
                  </div>
                  <p className="text-emerald-400 text-[11px] font-semibold flex-shrink-0">{r.saving}</p>
                </div>
              ))}
            </div>
          </motion.div>

        </div>

        {/* Progress bar */}
        <div className="absolute bottom-0 inset-x-0 h-px bg-stone-900">
          <motion.div className="h-full bg-stone-600 origin-left" style={{ scaleX: smooth }} />
        </div>

      </div>
    </section>
  );
}
