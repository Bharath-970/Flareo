'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

// ── Proper 3D gravitational-well projection ────────────────────────────────────
const θ     = 72 * Math.PI / 180;
const COS_θ = Math.cos(θ);   // ≈ 0.309
const SIN_θ = Math.sin(θ);   // ≈ 0.951
const R     = 248;
const H     = 92;
const LINE  = '#a8a29e';

const N_RINGS  = 13;
const N_SPOKES = 10;

const RINGS = Array.from({ length: N_RINGS }, (_, i) => {
  const r  = R * (i + 1) / N_RINGS;
  const t  = r / R;
  const rx = r;
  const ry = r * COS_θ;
  const cy = H * Math.pow(1 - t, 2) * SIN_θ;
  return { rx, ry, cy, t };
});

const NECK_T = [0.062, 0.042, 0.026, 0.014, 0.006];
const NECK_RINGS = NECK_T.map(t => {
  const r = R * t;
  return { rx: r, ry: r * COS_θ, cy: H * Math.pow(1 - t, 2) * SIN_θ, t };
});

const ANGLES = Array.from({ length: N_SPOKES }, (_, i) =>
  (Math.PI / 10) + (i * 2 * Math.PI) / N_SPOKES
);

const THROAT_CY = H * SIN_θ;
const THROAT_RX = 8;
const THROAT_RY = 2.4;

function meridianPath(alpha: number): string {
  const pts = [...RINGS].reverse().map(({ rx, ry, cy }, i) =>
    `${i === 0 ? 'M' : 'L'} ${(rx * Math.cos(alpha)).toFixed(2)} ${(cy + ry * Math.sin(alpha)).toFixed(2)}`
  );
  // Land on the throat ellipse perimeter at this spoke's angle
  const tx = THROAT_RX * Math.cos(alpha);
  const ty = THROAT_CY + THROAT_RY * Math.sin(alpha);
  pts.push(`L ${tx.toFixed(2)} ${ty.toFixed(2)}`);
  return pts.join(' ');
}

export default function NotFound() {
  const scrollRef  = useRef(0);
  const smoothRef  = useRef(0);
  const rafRef     = useRef(0);
  const svgRef     = useRef<SVGSVGElement>(null);
  const btnRef     = useRef<HTMLAnchorElement>(null);
  const firedRef   = useRef(false);

  const [smooth, setSmooth]     = useState(0);
  const [dropping, setDropping] = useState(false);
  const [btnFlash, setBtnFlash] = useState(false);
  const [dropFrom, setDropFrom] = useState({ x: 0, y: 0 });
  const [dropTo,   setDropTo]   = useState({ x: 0, y: 0 });

  const router = useRouter();

  // If user arrives via browser back-button after the animation already fired,
  // prevent the drop from re-triggering (which would cause an instant redirect loop).
  useEffect(() => {
    if (sessionStorage.getItem('nf_fired')) {
      sessionStorage.removeItem('nf_fired');
      firedRef.current = true;
    }
  }, []);

  // Scroll lerp loop
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      scrollRef.current = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    function tick() {
      const target = scrollRef.current;
      const prev   = smoothRef.current;
      const sp     = prev + (target - prev) * 0.07;
      if (Math.abs(sp - prev) > 0.0001) {
        smoothRef.current = sp;
        setSmooth(sp);
      }
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Trigger drop when ball slots into hole
  useEffect(() => {
    if (smooth < 0.997 || firedRef.current) return;
    if (!svgRef.current || !btnRef.current) return;

    firedRef.current = true;

    // Convert throat SVG coords → screen coords
    const pt  = svgRef.current.createSVGPoint();
    pt.x = 0;
    pt.y = THROAT_CY;
    const ctm    = svgRef.current.getScreenCTM();
    const screen = ctm ? pt.matrixTransform(ctm) : { x: window.innerWidth / 2, y: window.innerHeight * 0.55 };

    const btn = btnRef.current.getBoundingClientRect();
    setDropFrom({ x: screen.x, y: screen.y });
    setDropTo({ x: btn.left + btn.width / 2, y: btn.top + btn.height / 2 });
    setDropping(true);

    // Flash button when ball arrives (~640ms into 1.1s animation)
    setTimeout(() => setBtnFlash(true), 640);
    // Navigate after bounce settles — set flag first so back-button doesn't re-trigger
    setTimeout(() => {
      sessionStorage.setItem('nf_fired', '1');
      router.push('/');
    }, 1300);
  }, [smooth, router]);

  // Ball position on funnel
  const rBall     = R * (1 - smooth);
  const tBall     = rBall / R;
  const ballRY    = rBall * COS_θ;
  const ballCY    = H * Math.pow(smooth, 2) * SIN_θ;
  const ballAngle = Math.PI / 5 + smooth * Math.PI * 4;
  const bx        = rBall * Math.cos(ballAngle);
  const by        = ballCY + ballRY * Math.sin(ballAngle);
  const ballSize  = 9 + tBall * 4;

  const dx = dropTo.x - dropFrom.x;
  const dy = dropTo.y - dropFrom.y;

  return (
    <div className="min-h-[400vh]">
      <div className="fixed inset-0 bg-stone-900 flex flex-col items-center justify-center overflow-hidden">

        {/* Dot grid */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle, #3a3733 1px, transparent 1px)',
            backgroundSize: '32px 32px',
            opacity: 0.65,
          }}
        />

        {/* Wormhole SVG */}
        <div className="relative w-full" style={{ maxWidth: 'min(95%, 90vh)', maxHeight: '52vh' }}>
          <svg ref={svgRef} viewBox="-260 -88 520 188" className="w-full" aria-hidden="true">
            <defs>
              <filter id="glow" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Meridians */}
            {ANGLES.map((alpha, i) => (
              <path
                key={i}
                d={meridianPath(alpha)}
                stroke={LINE} strokeOpacity={0.3} strokeWidth={0.62}
                fill="none" strokeLinecap="round"
              />
            ))}

            {/* Rings */}
            {RINGS.map(({ rx, ry, cy, t }, i) => (
              <ellipse
                key={i}
                cx={0} cy={cy} rx={rx} ry={ry}
                fill="none"
                stroke={LINE}
                strokeOpacity={0.12 + t * 0.68}
                strokeWidth={0.28 + t * 1.1}
              />
            ))}

            {/* Neck rings */}
            {NECK_RINGS.map(({ rx, ry, cy }, i) => (
              <ellipse
                key={i}
                cx={0} cy={cy} rx={rx} ry={ry}
                fill="none"
                stroke={LINE}
                strokeOpacity={0.35 + i * 0.08}
                strokeWidth={0.55}
              />
            ))}

            {/* Throat */}
            <ellipse
              cx={0} cy={THROAT_CY} rx={8} ry={2.4}
              fill="#050302"
              stroke={LINE} strokeOpacity={0.7} strokeWidth={0.8}
            />

            {/* Ball — hidden once drop fires */}
            {!dropping && (
              <>
                <circle cx={bx} cy={by} r={ballSize + 5} fill="#1d4ed8" opacity={0.18} filter="url(#glow)" />
                <circle cx={bx} cy={by} r={ballSize + 2} fill="#1d4ed8" opacity={0.35} />
                <circle cx={bx} cy={by} r={ballSize}     fill="#3b82f6" filter="url(#glow)" />
              </>
            )}
          </svg>
        </div>

        {/* Text */}
        <div className="relative text-center px-6 mt-5">
          <p className="text-[10px] font-semibold text-blue-500 uppercase tracking-[0.28em] mb-3">
            Error 404
          </p>
          <h1 className="font-serif text-6xl md:text-7xl font-bold text-white mb-2 leading-none">
            Lost in space.
          </h1>
          <p className="text-stone-500 text-sm mb-6">
            Scroll to fall in · or find your way back
          </p>
          <Link
            ref={btnRef}
            href="/"
            className={`inline-flex items-center gap-2 font-semibold text-sm px-6 py-3 rounded-full transition-all duration-150
              ${btnFlash
                ? 'bg-blue-500 text-white scale-105 shadow-[0_0_24px_6px_#3b82f680]'
                : 'bg-white text-stone-900 hover:bg-stone-100'
              }`}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Flareo
          </Link>
        </div>
      </div>

      {/* Flying ball — fixed overlay during drop animation */}
      {dropping && (
        <div
          style={{
            position: 'fixed',
            left: dropFrom.x,
            top:  dropFrom.y,
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: '#3b82f6',
            boxShadow: '0 0 10px 3px #3b82f6, 0 0 28px 10px #3b82f650',
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 100,
            animation: 'ballDrop 1.1s ease-in forwards',
            // CSS custom properties for the translation delta
            ['--dx' as string]: `${dx}px`,
            ['--dy' as string]: `${dy}px`,
          }}
        />
      )}

      <style>{`
        @keyframes ballDrop {
          0%   { transform: translate(-50%, -50%) translate(0px, 0px);                          opacity: 1; }
          55%  { transform: translate(-50%, -50%) translate(var(--dx), var(--dy));               opacity: 1; }
          65%  { transform: translate(-50%, -50%) translate(var(--dx), calc(var(--dy) - 22px)); opacity: 1; }
          78%  { transform: translate(-50%, -50%) translate(var(--dx), var(--dy));               opacity: 1; }
          86%  { transform: translate(-50%, -50%) translate(var(--dx), calc(var(--dy) - 9px));  opacity: 1; }
          95%  { transform: translate(-50%, -50%) translate(var(--dx), var(--dy));               opacity: 1; }
          100% { transform: translate(-50%, -50%) translate(var(--dx), var(--dy));               opacity: 0; }
        }
      `}</style>
    </div>
  );
}
