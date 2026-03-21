'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';

export function TwinkleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    const GRID = 48;
    const BASE_ALPHA = 0.12;
    const TWINKLE_DURATION = 2400;
    // Light mode: warm gray dots. Dark mode: lighter silver dots.
    const dotColor = resolvedTheme === 'dark' ? '180,175,165' : '90,85,75';

    let W = 0, H = 0;
    type Dot = { x: number; y: number; phase: number; speed: number; twinkling: boolean };
    let dots: Dot[] = [];

    function resize() {
      W = canvas!.width  = window.innerWidth;
      H = canvas!.height = window.innerHeight;
      dots = [];
      for (let x = GRID / 2; x < W; x += GRID)
        for (let y = GRID / 2; y < H; y += GRID)
          dots.push({ x, y, phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random() * 0.5, twinkling: false });
      pickTwinklers();
    }

    function pickTwinklers() {
      dots.forEach(d => { d.twinkling = false; });
      const count = 16 + Math.floor(Math.random() * 10);
      for (let i = 0; i < count; i++) {
        const idx = Math.floor(Math.random() * dots.length);
        if (dots[idx]) { dots[idx].twinkling = true; dots[idx].phase = 0; }
      }
    }

    resize();
    window.addEventListener('resize', resize);
    const interval = setInterval(pickTwinklers, TWINKLE_DURATION);

    let rafId: number;
    let lastT = performance.now();

    function frame(now: number) {
      const dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;
      ctx.clearRect(0, 0, W, H);

      for (const d of dots) {
        if (d.twinkling) d.phase = (d.phase + dt * d.speed * 2.5) % (Math.PI * 2);
        const alpha = d.twinkling
          ? BASE_ALPHA + Math.sin(d.phase) * 0.1
          : BASE_ALPHA;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${dotColor},${Math.max(0.05, alpha).toFixed(3)})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(frame);
    }
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(interval);
      window.removeEventListener('resize', resize);
    };
  }, [resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0"
      style={{ zIndex: 0 }}
    />
  );
}
