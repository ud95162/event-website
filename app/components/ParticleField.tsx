"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  alpha: number;
  color: string;
  glow: string;
}

// Particle mix. White / pink / accent keep their original counts; the rose-gold ones are
// extra, so the whites no longer outnumber the coloured ones.
const MIX = [
  { n: 87, color: "#ffffff", glow: "rgba(255,255,255,0.8)" },    // white
  { n: 31, color: "#D8B567", glow: "rgba(216,181,103,0.9)" },    // warm gold (was green)
  { n: 22, color: "#e91e8c", glow: "rgba(233,30,140,0.9)" },     // pink
  { n: 24, color: "#E9A98F", glow: "rgba(233,169,143,0.9)" },    // rose gold (new)
];
const SPRITE = 48;   // sprite canvas size, room for the glow
const BASE_R = 3.5;  // dot radius inside the sprite
const MOUSE_RADIUS = 130;

export default function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouse     = useRef({ x: -9999, y: -9999 });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext("2d")!;
    let   raf: number;

    const resize = () => {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const particles: Particle[] = MIX.flatMap(({ n, color, glow }) =>
      Array.from({ length: n }, () => ({
        x:     Math.random() * window.innerWidth,
        y:     Math.random() * window.innerHeight,
        vx:    (Math.random() - 0.5) * 0.4,
        vy:    (Math.random() - 0.5) * 0.4,
        r:     Math.random() * 3.5 + 1.8,
        alpha: Math.random() * 0.45 + 0.2,
        color,
        glow,
      }))
    );

    // The glow is drawn once per colour into a small image; stamping that is far cheaper than a
    // canvas shadowBlur on every dot on every frame (which made scrolling stutter).
    const sprites = new Map(MIX.map(({ color, glow }) => {
      const s = document.createElement("canvas");
      s.width = s.height = SPRITE;
      const c = s.getContext("2d")!;
      c.shadowColor = glow;
      c.shadowBlur  = 18;
      c.fillStyle   = color;
      c.beginPath();
      c.arc(SPRITE / 2, SPRITE / 2, BASE_R, 0, Math.PI * 2);
      c.fill();
      return [color, s];
    }));

    const onMove  = (e: MouseEvent) => { mouse.current = { x: e.clientX, y: e.clientY }; };
    const onLeave = () => { mouse.current = { x: -9999, y: -9999 }; };
    // Cursor repel ("magnet") effect disabled for now — uncomment this block, the force block in draw(), and the
    // matching removeEventListener lines below to bring it back.
    // window.addEventListener("mousemove", onMove);
    // window.addEventListener("mouseleave", onLeave);

    const draw = () => {
      const W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      for (const p of particles) {
        // const dx   = p.x - mouse.current.x;
        // const dy   = p.y - mouse.current.y;
        // const dist = Math.sqrt(dx * dx + dy * dy);
        // if (dist < MOUSE_RADIUS && dist > 0) {
        //   const force = (MOUSE_RADIUS - dist) / MOUSE_RADIUS * 0.7;
        //   p.vx += (dx / dist) * force;
        //   p.vy += (dy / dist) * force;
        // }
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (speed > 1.4) { p.vx *= 1.4 / speed; p.vy *= 1.4 / speed; }
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0)  p.x = W; if (p.x > W) p.x = 0;
        if (p.y < 0)  p.y = H; if (p.y > H) p.y = 0;
      }

      /* dots */
      for (const p of particles) {
        ctx.globalAlpha = p.alpha;
        // Scaling the sprite sizes the dot; the glow scales with it, which matches closely enough.
        const size = SPRITE * (p.r / BASE_R);
        ctx.drawImage(sprites.get(p.color)!, p.x - size / 2, p.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      // window.removeEventListener("mousemove", onMove);
      // window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 0 }}
    />
  );
}
