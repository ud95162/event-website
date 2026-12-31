"use client";

import { useState, useEffect, useRef, Fragment, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { useAdminData } from "../context/AdminDataContext";
import { eventSlug } from "../lib/slug";
import SponsoredTag from "./SponsoredTag";

// Split an event title into up to two balanced lines for the hero headline.
// Letter-by-letter animation, but letters are grouped per word so a line only ever wraps BETWEEN words.
const renderWords = (text: string, letterStyle: (k: number) => CSSProperties) => {
  let k = 0;
  return text.split(" ").map((word, w, arr) => (
    <Fragment key={w}>
      <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>
        {word.split("").map((ch) => (
          <span key={k} style={{ display: "inline-block", ...letterStyle(k++) }}>{ch}</span>
        ))}
      </span>
      {w < arr.length - 1 && (k++, " ")}
    </Fragment>
  ));
};

const splitTitle = (t: string): string[] => {
  // An admin-entered line break wins over the automatic half-and-half split.
  const manual = t.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (manual.length > 1) return manual;
  const words = t.trim().split(/\s+/);
  if (words.length <= 1) return [t];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
};

// Only banners in the recommended 2:1 shape are enlarged to fill the frame: they are made with a 10% margin
// for the edges this trims (at most 10% per side, as the frame stays between 5:2 and 8:5). Any other shape
// is shown in full over a blurred backdrop, so its text is never cut.
const MAX_TRIM = 0.205;
const fillsFrame = (image?: number, frame?: number) =>
  !!image && !!frame && Math.abs(image - 2) <= 0.05 && 1 - Math.min(image / frame, frame / image) <= MAX_TRIM;

const SLIDE_INTERVAL = 6000;
const ANIM_MS        = 1000;

/* ── Category tags ──────────────────────────────────────────────────────── */
const GREEN  = "green";
const BLUE   = "blue";
const PURPLE = "purple";
const RED    = "red";

const GROUP_COLOR: Record<string, string> = {
  green:  "#E8DCC0",
  blue:   "#60a5fa",
  purple: "#a855f7",
  red:    "#f43f5e",
};

const categories = [
  { label: "Music",            group: GREEN  },
  { label: "Concerts",         group: GREEN  },
  { label: "DJ Night",         group: GREEN  },
  { label: "Festivals",        group: GREEN  },
  { label: "Business",         group: BLUE   },
  { label: "Workshops",        group: BLUE   },
  { label: "Tech Events",      group: PURPLE },
  { label: "Sports",           group: PURPLE },
  { label: "Food & Drinks",    group: PURPLE },
  { label: "Networking",       group: RED    },
  { label: "Family Events",    group: RED    },
  { label: "Community Events", group: RED    },
];

export default function Hero() {
  const { banners, loading } = useAdminData();
  const router = useRouter();
  // Slides come ONLY from admin-added banners (no public-folder fallback flashing
  // while data loads), and only text the banner or its linked event really has is shown:
  // a banner that is just an image appears as just the image.
  const panels: {
    image: string; tag: string; date: string; title: string[]; desc: string; slug: string | null; eventId: number | null; sponsored: boolean;
  }[] = banners.map((b) => {
    // The linked event's metadata is joined into the banner by the API (no events list needed).
    const hasEvent = b.eventId != null && !!b.eventTitle;
    // Title & description come from the banner's own fields (falling back to the linked event).
    const title = b.title ? splitTitle(b.title) : hasEvent ? splitTitle(b.eventTitle!) : [];
    const rawDesc = b.description || b.eventDescription || "";
    const desc = rawDesc.slice(0, 120) + (rawDesc.length > 120 ? "…" : "");
    // Date & venue come from the linked event.
    const venue = b.eventVenue || b.eventLocation || "";
    const date = hasEvent ? [b.eventDate, venue.toUpperCase()].filter(Boolean).join(" • ") : "";
    const tag = b.eventTag ? b.eventTag.toUpperCase() : "";
    return { image: b.url, tag, date, title, desc, slug: hasEvent ? eventSlug({ title: b.eventTitle! }) : null, eventId: b.eventId ?? null, sponsored: !!b.sponsored };
  });
  const hasPanels = panels.length > 0;
  const hasText = (p: (typeof panels)[number]) => !!p.date || p.title.length > 0 || !!p.desc || p.eventId != null;
  const imagesOnly = hasPanels && !panels.some(hasText);

  // Open the slide's event. If the banner is linked to an event but its details didn't come with
  // the banner (e.g. stale cached data), look the event up by id instead of falling back to /events.
  const openPanel = async (p: { slug: string | null; eventId: number | null }) => {
    if (p.slug) { router.push(`/events/${p.slug}`); return; }
    if (p.eventId != null) {
      try {
        const res = await fetch(`/api/events/${p.eventId}`);
        const ev = res.ok ? await res.json() : null;
        if (ev?.title) { router.push(`/events/${eventSlug(ev)}`); return; }
      } catch { /* fall through */ }
    }
    router.push("/events");
  };

  const [current,       setCurrent]       = useState(0);
  const [prevIdx,       setPrevIdx]       = useState<number | null>(null);
  const [direction,     setDirection]     = useState<"left" | "right">("left");
  // "ready" = new slide sits offscreen (no transition), "animating" = slides move
  const [phase,         setPhase]         = useState<"ready" | "animating">("animating");
  const [activeByGroup, setActiveByGroup] = useState<Record<string, string>>({ green: "Music" });

  // Width / height of the frame and of each loaded banner, to decide how a banner is fitted.
  const frameRef = useRef<HTMLDivElement>(null);
  const [frameRatio, setFrameRatio] = useState<number>();
  const [imageRatios, setImageRatios] = useState<Record<string, number>>({});
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { if (el.offsetHeight) setFrameRatio(el.offsetWidth / el.offsetHeight); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const timerRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentRef = useRef(0);
  const ease = `${ANIM_MS}ms cubic-bezier(0.87, 0, 0.13, 1)`;

  const goTo = (dir: "left" | "right") => {
    if (panels.length <= 1) return;
    const next = dir === "left"
      ? (currentRef.current + 1) % panels.length
      : (currentRef.current - 1 + panels.length) % panels.length;

    // Step 1: place new slide offscreen instantly (no transition)
    setDirection(dir);
    setPrevIdx(currentRef.current);
    setPhase("ready");
    setCurrent(next);
    currentRef.current = next;

    // Step 2: next frame — trigger the slide transition
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setPhase("animating");
      });
    });

    // Step 3: cleanup prev after animation
    setTimeout(() => setPrevIdx(null), ANIM_MS + 100);
  };

  const resetTimer = (dir: "left" | "right" = "left") => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => goTo("left"), SLIDE_INTERVAL);
  };

  const goNext = () => { goTo("left");  resetTimer(); };
  const goPrev = () => { goTo("right"); resetTimer(); };

  // Restarted when the banners arrive (or their number changes): a timer started before that would
  // keep seeing an empty list and never move.
  useEffect(() => {
    resetTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panels.length]);

  const bigIdx  = current;

  return (
    <section className="flex flex-col flex-1 min-h-0 relative" style={{ padding: "clamp(8px, 1.6vh, 16px) 0 clamp(20px, 3.4vh, 32px)" }}>

      {/* Background overlay */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0" style={{
          background: "radial-gradient(ellipse 80% 60% at 50% 50%, rgba(232,220,192,0.015) 0%, transparent 70%)",
        }} />
        <div className="absolute inset-0" style={{
          backgroundImage: `repeating-linear-gradient(0deg, rgba(255,255,255,0.003) 0px, rgba(255,255,255,0.003) 1px, transparent 1px, transparent 60px),
                            repeating-linear-gradient(90deg, rgba(255,255,255,0.003) 0px, rgba(255,255,255,0.003) 1px, transparent 1px, transparent 60px)`,
        }} />
        <div className="absolute top-0 left-0 right-0 h-32" style={{ background: "linear-gradient(to bottom, #0F1116, transparent)" }} />
        <div className="absolute bottom-0 left-0 right-0 h-32" style={{ background: "linear-gradient(to top, #0F1116, transparent)" }} />
      </div>

      {/* ── Hero — all 3 panels absolutely positioned, slots animate ──── */}
      <div className="flex-1 w-full min-h-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          ref={frameRef}
          className={`hero-frame ${imagesOnly ? "hero-frame-images" : ""} rounded-2xl`}
          style={{ position: "relative", overflow: "hidden", background: "#0d0d12" }}
        >
          {/* Placeholder while banners load — avoids showing stale/public images */}
          {!hasPanels && (
            <div
              className="absolute inset-0"
              style={{
                background: "linear-gradient(110deg, #0d0d12 30%, #141420 50%, #0d0d12 70%)",
                backgroundSize: "200% 100%",
                animation: loading ? "hero-shimmer 1.4s ease-in-out infinite" : undefined,
              }}
            />
          )}
          <style>{`@keyframes hero-shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }`}</style>

          {panels.map((p, i) => {
            const isCurrent = i === current;
            const isPrev    = i === prevIdx;
            const isBig     = isCurrent;

            if (!isCurrent && !isPrev) return null;

            // Current slide: enters from offscreen, then animates to 0
            // Prev slide: exits to offscreen with transition
            let translateX = "0%";
            let transition = `transform ${ease}`;

            if (isCurrent) {
              if (phase === "ready") {
                // Place offscreen instantly — no transition yet
                translateX = direction === "left" ? "100%" : "-100%";
                transition = "none";
              } else {
                translateX = "0%";
              }
            } else if (isPrev) {
              translateX = direction === "left" ? "-100%" : "100%";
            }

            return (
              <div
                key={i}
                style={{
                  position:  "absolute",
                  top:       0,
                  height:    "100%",
                  left:      0,
                  width:     "100%",
                  overflow:  "hidden",
                  transform: `translateX(${translateX})`,
                  transition,
                  zIndex:    isCurrent ? 2 : 1,
                  cursor:    isBig ? "pointer" : "default",
                }}
                onClick={() => { if (isBig) openPanel(p); }}
              >
                {/* Blurred backdrop fills the frame behind the full (uncropped) banner */}
                <img
                  src={p.image}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{ filter: "blur(28px) brightness(0.55)", transform: "scale(1.15)" }}
                />
                {/* The actual banner */}
                <img
                  src={p.image}
                  alt={p.title.join(" ") || p.tag || "Banner"}
                  onLoad={(e) => {
                    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                    if (w && h) setImageRatios((prev) => (prev[p.image] ? prev : { ...prev, [p.image]: w / h }));
                  }}
                  className={`relative w-full h-full object-center ${fillsFrame(imageRatios[p.image], frameRatio) ? "object-cover" : "object-contain"}`}
                />

                {/* Gradient — only there to keep the text readable */}
                {hasText(p) && <>
                  <div
                    className="absolute inset-0"
                    style={{
                      background: "linear-gradient(to top,rgba(0,0,0,.92) 0%,rgba(0,0,0,.45) 50%,rgba(0,0,0,.10) 100%)",
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/40 to-transparent" />
                </>}

                {/* Badge */}
                {p.tag && <div className="absolute top-4 left-4" style={{ zIndex: 2 }}>
                  <span
                    className="text-white text-[9px] font-black px-3 py-1 rounded-full tracking-[0.2em] uppercase whitespace-nowrap"
                    style={{ background: "#E9184F" }}
                  >
                    {p.tag}
                  </span>
                </div>}
                {p.sponsored && <div className="absolute top-4 right-4" style={{ zIndex: 2 }}><SponsoredTag size="md" /></div>}

                {/* Text — only when big, each element animates in with stagger */}
                <div
                  className="absolute bottom-0 left-0 p-7 lg:p-10"
                  style={{
                    opacity:       isBig ? 1 : 0,
                    transition:    `opacity ${ANIM_MS * 0.3}ms ease`,
                    pointerEvents: isBig ? "auto" : "none",
                    zIndex:        2,
                  }}
                >
                  {/* Date — letter-by-letter bold reveal */}
                  {p.date && <p
                    key={`date-${i}-${bigIdx}`}
                    className="text-[12px] tracking-[0.35em] uppercase mb-3"
                  >
                    {p.date.split("").map((char, k) => (
                      <span
                        key={k}
                        style={{
                          display: "inline-block",
                          whiteSpace: char === " " ? "pre" : "normal",
                          color: "rgba(255,255,255,0.55)",
                          opacity: 0.3,
                          animation: isBig
                            ? `letter-bold 0.6s cubic-bezier(0.22,1,0.36,1) ${ANIM_MS / 1000 + 0.05 + k * 0.03}s forwards`
                            : "none",
                        }}
                      >
                        {char === " " ? " " : char}
                      </span>
                    ))}
                  </p>}

                  {/* Title lines — each rises with stagger */}
                  {p.title.length > 0 && <h1 className="text-white font-black text-4xl lg:text-[3.1rem] leading-none uppercase mb-4 max-w-lg tracking-tight">
                    {p.title.map((line, j) => (
                      <span key={`${i}-${j}-${bigIdx}`} className="block overflow-hidden">
                        {renderWords(line, (k) => ({
                          animation: isBig
                            ? `letter-up 0.5s cubic-bezier(0.22,1,0.36,1) ${ANIM_MS / 1000 * 0.5 + 0.1 + j * 0.18 + k * 0.04}s both`
                            : "none",
                        }))}
                      </span>
                    ))}
                  </h1>}

                  {/* Description — letter-by-letter bold reveal after title */}
                  {p.desc && <p
                    key={`desc-${i}-${bigIdx}`}
                    className="text-base font-semibold mb-7 max-w-sm leading-relaxed"
                  >
                    {p.desc.split(/\r?\n/).map((line, li) => (
                      <span key={li} className="block">
                        {renderWords(line, (k) => ({
                          color: "rgba(255,255,255,0.55)",
                          opacity: 0.3,
                          animation: isBig
                            ? `letter-bold 0.6s cubic-bezier(0.22,1,0.36,1) ${ANIM_MS / 1000 * 0.5 + 0.2 + p.title.length * 0.18 + (k + li * 40) * 0.02}s forwards`
                            : "none",
                        }))}
                      </span>
                    ))}
                  </p>}

                  {/* CTA */}
                  {p.eventId != null && <button
                    key={`cta-${i}-${bigIdx}`}
                    onClick={(e) => { e.stopPropagation(); openPanel(p); }}
                    className="flex items-center gap-3 group/btn cursor-pointer"
                    style={{
                      opacity: isBig ? 1 : 0,
                      transition: "opacity 0.4s ease",
                    }}
                  >
                    <span className="text-white text-sm font-bold tracking-[0.25em] uppercase border-b border-white/30 pb-0.5 group-hover/btn:border-white transition-colors">
                      EXPLORE EVENT
                    </span>
                    <div className="w-8 h-8 rounded-full border border-white/30 flex items-center justify-center group-hover/btn:bg-white group-hover/btn:border-white transition-all">
                      <ArrowRight size={13} className="text-white group-hover/btn:text-black transition-colors" />
                    </div>
                  </button>}
                </div>
              </div>
            );
          })}

          {/* ── Dots ──────────────────────────────────────────────────── */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5" style={{ zIndex: 20 }}>
            {panels.map((_, i) => (
              <button
                key={i}
                onClick={goNext}
                className="rounded-full"
                style={{
                  width:      i === bigIdx ? 20 : 6,
                  height:     6,
                  background: i === bigIdx ? "#E9184F" : "rgba(255,255,255,0.4)",
                  transition: "width 0.4s ease, background 0.4s ease",
                }}
              />
            ))}
          </div>

          {/* ── Arrows: left / right edges, vertically centred ─────────── */}
          {panels.length > 1 && (
            <>
              <button
                onClick={goPrev}
                aria-label="Previous slide"
                className="absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full border border-white/25 bg-black/50 flex items-center justify-center hover:bg-white hover:border-white transition-all group/a"
                style={{ left: 14, zIndex: 20, backdropFilter: "blur(6px)" }}
              >
                <ArrowRight size={16} className="text-white group-hover/a:text-black transition-colors rotate-180" />
              </button>
              <button
                onClick={goNext}
                aria-label="Next slide"
                className="absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full border border-white/25 bg-black/50 flex items-center justify-center hover:bg-white hover:border-white transition-all group/b"
                style={{ right: 14, zIndex: 20, backdropFilter: "blur(6px)" }}
              >
                <ArrowRight size={16} className="text-white group-hover/b:text-black transition-colors" />
              </button>
            </>
          )}

        </div>
      </div>
    </section>
  );
}
