"use client";

// From the client's design: a rounded outline ripples out from the ticket about once a second.
import { useEffect, useRef } from "react";

const BEAT = 1100;   // ms between waves
const REACH = 260;   // how far a wave travels from the ticket, in px
const SILVER = "192,192,192";

export default function Ripple() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !ctx.roundRect || matchMedia("(prefers-reduced-motion:reduce)").matches) return;

    let raf = 0, last = 0, waves: { r: number }[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = () => { canvas.width = window.innerWidth * dpr; canvas.height = window.innerHeight * dpr; };
    size();
    window.addEventListener("resize", size);

    const draw = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const ticket = canvas.closest(".evx")?.querySelector(".tx")?.getBoundingClientRect();
      if (ticket) {
        if (t - last > BEAT) { waves.push({ r: 0 }); last = t; }
        const max = REACH * dpr;
        waves = waves.filter(w => w.r < max);
        for (const w of waves) {
          w.r += 1.1 * dpr;
          const life = Math.max(0, 1 - w.r / max), o = w.r;
          ctx.beginPath();
          ctx.roundRect(ticket.left * dpr - o, ticket.top * dpr - o, ticket.width * dpr + o * 2, ticket.height * dpr + o * 2, 28 * dpr + o);
          ctx.lineWidth = 1.5 * dpr;
          ctx.strokeStyle = `rgba(${SILVER},${0.38 * life * life})`;
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); };
  }, []);

  return (
    <div className="bgfx" aria-hidden="true">
      <canvas ref={ref} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
