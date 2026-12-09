"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useEffect, useRef, useCallback } from "react";
import { useAdminData } from "../../context/AdminDataContext";
import { useUserLocation, haversineKm, formatDistance } from "../../context/LocationContext";
import { track } from "../../lib/track";
import type { Event } from "../../data/events";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import ParticleField from "../../components/ParticleField";
import TicketHero from "./parts/TicketHero";
import Ripple from "./parts/Ripple";
import { Lineup, VenueInfo, PastEvents, Suggested, Promo, type PastEvent, type RelatedEvent } from "./parts/Sections";
import "./event.css";

export default function EventDetailPage() {
  const params   = useParams();
  const router   = useRouter();
  const slug     = String(params.slug);
  // Lineup artists and organizers still come from context; the event itself is fetched
  // by slug so this page never loads the whole events table just to find one.
  const { artists, organizers } = useAdminData();
  const { userLocation } = useUserLocation();

  const [event,   setEvent]   = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/events/by-slug/${encodeURIComponent(slug)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (!cancelled) setEvent(d && d.id ? (d as Event) : null); })
      .catch(() => { if (!cancelled) setEvent(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [slug]);

  // The organizer's past events, and upcoming events like this one.
  const [history, setHistory] = useState<{ events: PastEvent[]; total: number; since: number | null }>({ events: [], total: 0, since: null });
  const [related, setRelated] = useState<RelatedEvent[]>([]);
  useEffect(() => {
    setHistory({ events: [], total: 0, since: null });
    setRelated([]);
    if (!event?.id) return;
    let cancelled = false;
    const get = (url: string) => fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null);
    if (event.organizer) {
      get(`/api/events/by-organizer?organizer=${encodeURIComponent(event.organizer)}&exclude=${event.id}&limit=3`)
        .then(d => { if (!cancelled && Array.isArray(d?.events)) setHistory(d); });
    }
    get(`/api/events/related?id=${event.id}`).then(d => { if (!cancelled && Array.isArray(d)) setRelated(d); });
    return () => { cancelled = true; };
  }, [event?.id, event?.organizer]);

  // Track a page view once per event load.
  useEffect(() => {
    if (event?.id) track("event", event.id, "view");
  }, [event?.id]);

  /* Small confirmation message at the bottom of the screen. */
  const [toast, setToast] = useState({ text: "", on: false });
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showToast = useCallback((text: string) => {
    setToast({ text, on: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(t => ({ ...t, on: false })), 2000);
  }, []);

  /* Fade sections in as they scroll into view; hide pictures that fail to load. */
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        if (e.target.classList.contains("rv-group")) {
          e.target.querySelectorAll<HTMLElement>(".art").forEach((a, i) => { a.style.transitionDelay = `${i * 0.06}s`; a.classList.add("in"); });
        } else e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }, { threshold: 0.12 });
    root.querySelectorAll(".rv:not(.in), .rv-group").forEach(el => io.observe(el));
    const broken = (e: globalThis.Event) => { if (e.target instanceof HTMLImageElement) e.target.style.visibility = "hidden"; };
    root.addEventListener("error", broken, true);
    return () => { io.disconnect(); root.removeEventListener("error", broken, true); };
  }, [event, history, related, artists, organizers]);

  if (loading && !event) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#0F1116]">
        <div className="w-8 h-8 rounded-full border-2 border-white/15 border-t-[#ffffff] animate-spin mb-4" />
        <p className="text-white/30 text-xs tracking-widest uppercase">Loading event…</p>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#0F1116]">
        <p className="text-white/40 text-sm mb-4">Event not found.</p>
        <button onClick={() => router.push("/")} className="btn-outline text-xs px-8 py-3 rounded-full">
          GO HOME
        </button>
      </main>
    );
  }

  const organizer = organizers.find(o => o.name === event.organizer);
  const coHosts = (event.coOrganizers ?? [])
    .map(name => organizers.find(o => o.name === name))
    .filter(Boolean) as typeof organizers;

  const distance = userLocation && event.lat && event.lon
    ? formatDistance(haversineKm(userLocation.lat, userLocation.lon, event.lat, event.lon))
    : "";

  // Artists not on this bill, those sharing a genre first.
  const wanted = new Set(event.genres.map(g => g.toLowerCase()));
  const score = (a: (typeof artists)[number]) => (a.genres ?? []).filter(g => wanted.has(g.toLowerCase())).length * 2 + (a.featured ? 1 : 0);
  const talent = artists
    .filter(a => a.image && !event.lineup.includes(a.stageName || a.name) && !event.lineup.includes(a.name))
    .sort((a, b) => score(b) - score(a))
    .slice(0, 8);

  // Sections are numbered in the order they actually appear.
  const hasPast = !!organizer && (history.events.length > 0 || !!event.externalLink || ["website", "instagram", "facebook", "tiktok"].some(k => !!event.links?.[k as "website"]));
  const hasInfo = !!(event.details?.doorsOpen || event.ageRestriction || event.details?.reEntry || event.details?.dressCode);
  let count = 0;
  const next = () => String(++count).padStart(2, "0");

  return (
    <main className="bg-[#0F1116] relative" style={{ height: "100dvh", overflowY: "auto" }}>
      <ParticleField />
      <Navbar />
      <div style={{ paddingTop: "var(--nav-h, 64px)" }}>
        <div className="evx" ref={rootRef} key={event.id}>
          <Ripple />
          <div className="wrap">
            <div className="tx-stage">
              <div className="crumbs tx-crumbs"><Link href="/events">← Back to events</Link></div>
              <TicketHero event={event} organizer={organizer} coHosts={coHosts} onToast={showToast} />
            </div>

            {event.lineup.length > 0 && <Lineup n={next()} event={event} artists={artists} />}
            <VenueInfo venueNo={next()} infoNo={hasInfo ? next() : ""} event={event} distance={distance} />
            {hasPast && <PastEvents n={next()} event={event} organizer={organizer!} past={history.events} total={history.total} since={history.since} />}
            {(related.length > 0 || talent.length > 0) && <Suggested n={next()} events={related} talent={talent} />}
            <Promo n={next()} />
          </div>
          <div className={`toast ${toast.on ? "on" : ""}`} role="status">{toast.text}</div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
