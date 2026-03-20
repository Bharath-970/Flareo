'use client';

import { useEffect, useRef } from 'react';

/** Animated starfield for the dark left panel on auth pages */
export function AuthStarfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    let W = 0, H = 0;
    type Star = { x: number; y: number; r: number; baseAlpha: number; phase: number; speed: number; vy: number };
    let stars: Star[] = [];
    let mx = 0.5, my = 0.5; // normalized mouse position

    function resize() {
      W = canvas!.width  = canvas!.offsetWidth;
      H = canvas!.height = canvas!.offsetHeight;
      stars = Array.from({ length: 130 }, () => ({
        x:         Math.random() * W,
        y:         Math.random() * H,
        r:         0.5 + Math.random() * 1.2,
        baseAlpha: 0.2 + Math.random() * 0.55,
        phase:     Math.random() * Math.PI * 2,
        speed:     0.3 + Math.random() * 0.7,
        vy:        0.04 + Math.random() * 0.10, // drift upward speed
      }));
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    function onMouse(e: MouseEvent) {
      const r = canvas!.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width;
      my = (e.clientY - r.top)  / r.height;
    }
    canvas.ownerDocument.addEventListener('mousemove', onMouse);

    let rafId: number;
    let lastT = performance.now();

    function frame(now: number) {
      const dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;
      ctx.clearRect(0, 0, W, H);

      for (const s of stars) {
        s.phase += dt * s.speed;
        // slow upward drift + subtle mouse parallax
        s.y -= s.vy * dt * 30;
        if (s.y < -2) s.y = H + 2;

        const parallaxX = (mx - 0.5) * s.r * 18;
        const parallaxY = (my - 0.5) * s.r * 12;
        const alpha = s.baseAlpha + Math.sin(s.phase) * 0.25;

        ctx.beginPath();
        ctx.arc(s.x + parallaxX, s.y + parallaxY, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(200,215,255,${Math.max(0, alpha).toFixed(3)})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(frame);
    }
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.ownerDocument.removeEventListener('mousemove', onMouse);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

/** Decorative planet SVG for bottom-right of auth dark panel */
export function AuthPlanet() {
  return (
    <div className="absolute bottom-0 right-0 w-52 h-52 pointer-events-none select-none translate-x-1/4 translate-y-1/4 opacity-25">
      <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
        {/* Planet body */}
        <circle cx="100" cy="110" r="58" fill="url(#planetGrad)" />
        {/* Surface bands */}
        <ellipse cx="100" cy="100" rx="58" ry="14" fill="rgba(255,255,255,0.05)" />
        <ellipse cx="100" cy="118" rx="50" ry="10" fill="rgba(255,255,255,0.04)" />
        {/* Ring — animated rotation via CSS */}
        <ellipse
          cx="100" cy="100" rx="88" ry="22"
          stroke="rgba(148,180,255,0.55)" strokeWidth="2.5" fill="none"
          style={{ transformOrigin: '100px 100px', animation: 'ringRotate 40s linear infinite' }}
        />
        {/* Ring shadow over planet */}
        <ellipse cx="100" cy="103" rx="60" ry="8" fill="rgba(10,10,30,0.22)" />
        {/* Stars */}
        {[[18,28],[162,42],[34,155],[170,130],[85,18],[148,165]].map(([x,y],i) => (
          <circle key={i} cx={x} cy={y} r="1.2" fill="rgba(200,215,255,0.7)" />
        ))}
        <defs>
          <radialGradient id="planetGrad" cx="38%" cy="35%">
            <stop offset="0%"   stopColor="#6b7db3" />
            <stop offset="60%"  stopColor="#3a4a7a" />
            <stop offset="100%" stopColor="#1e2540" />
          </radialGradient>
        </defs>
      </svg>
      <style>{`@keyframes ringRotate { from { transform: rotateX(72deg) rotate(0deg); } to { transform: rotateX(72deg) rotate(360deg); } }`}</style>
    </div>
  );
}
