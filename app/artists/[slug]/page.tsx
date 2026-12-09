"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useEffect, useRef, useCallback } from "react";
import { useAdminData } from "../../context/AdminDataContext";
import type { BandMember } from "../../data/artists";
import { artistSlug } from "../../lib/slug";
import { isEventPast, eventStartMs } from "../../lib/eventTime";
import { talentCategory } from "../../lib/talent";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import ParticleField from "../../components/ParticleField";
import ProfileCard from "./parts/ProfileCard";
import { Appearances, Band, Booking, Promo, Suggested } from "./parts/Sections";
import { nameOf, voice } from "./parts/shared";
import "./profile.css";

export default function ArtistDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug   = String(params.slug);
  const { artists, events, loading } = useAdminData();
  const artist = artists.find(a => artistSlug(a) === slug) ?? null;
  const artistId = artist?.id;

  // "now" is read after mount so server and client render the same markup.
  const [nowMs, setNowMs] = useState(0);
  useEffect(() => { setNowMs(Date.now()); }, []);

  // `members` (base64 band photos) is left out of the shared list, so fetch the full record.
  const [members, setMembers] = useState<BandMember[]>([]);
  useEffect(() => {
    setMembers([]);
    if (artistId == null) return;
    let cancelled = false;
    fetch(`/api/artists/${artistId}`)
      .then(r => (r.ok ? r.json() : null))
      .then(full => { if (!cancelled && full?.members) setMembers(full.members); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [artistId]);

  /* Small confirmation message at the bottom of the screen. */
  const [toast, setToast] = useState({ text: "", on: false });
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showToast = useCallback((text: string) => {
    setToast({ text, on: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(t => ({ ...t, on: false })), 2000);
  }, []);

  /* Follow: remembered in this browser, counted on the server. */
  const [following, setFollowing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const followKey = `de_follow_artist_${artistId}`;
  useEffect(() => {
    setFollowers(0);
    if (artistId == null) return;
    try { setFollowing(localStorage.getItem(followKey) === "1"); } catch { /* storage blocked */ }
    let cancelled = false;
    fetch(`/api/artists/${artistId}/follow`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (!cancelled && d) setFollowers(d.count); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [artistId, followKey]);

  /* Fade sections in as they scroll into view; hide pictures that fail to load. */
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }, { threshold: 0.12 });
    root.querySelectorAll(".rv:not(.in)").forEach(el => io.observe(el));
    const broken = (e: globalThis.Event) => { if (e.target instanceof HTMLImageElement) e.target.style.visibility = "hidden"; };
    root.addEventListener("error", broken, true);
    return () => { io.disconnect(); root.removeEventListener("error", broken, true); };
  }, [artist, events, members, nowMs]);

  if (loading && !artist) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#0F1116]">
        <div className="w-8 h-8 rounded-full border-2 border-white/15 border-t-[#ffffff] animate-spin mb-4" />
        <p className="text-white/30 text-xs tracking-widest uppercase">Loading artist…</p>
      </main>
    );
  }

  if (!artist) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#0F1116]">
        <p className="text-white/40 text-sm mb-4">Artist not found.</p>
        <button onClick={() => router.push("/artists")} className="btn-outline text-xs px-8 py-3 rounded-full">
          GO BACK
        </button>
      </main>
    );
  }

  const name = nameOf(artist);
  const words = voice(artist);

  const mine = events.filter(ev => ev.lineup.includes(name) || ev.lineup.includes(artist.name));
  // Until "now" is known every event counts as upcoming.
  const upcoming = mine.filter(ev => !nowMs || !isEventPast(ev, nowMs)).sort((a, b) => eventStartMs(a) - eventStartMs(b));
  const past = nowMs ? mine.filter(ev => isEventPast(ev, nowMs)).sort((a, b) => eventStartMs(b) - eventStartMs(a)) : [];

  // Others in the same Talent section, those sharing a genre first.
  const wanted = new Set((artist.genres ?? []).map(g => g.toLowerCase()));
  const shared = (genres?: string[]) => (genres ?? []).filter(g => wanted.has(g.toLowerCase())).length;
  const talent = artists
    .filter(a => a.id !== artist.id)
    .map(a => ({ a, score: shared(a.genres) * 3 + (talentCategory(a.role) === words.category ? 2 : 0) + (a.level && a.level === artist.level ? 1 : 0) }))
    // A speaker's page only suggests other speakers & experts.
    .filter(x => x.score > 0 && (!words.speaker || talentCategory(x.a.role) === words.category))
    .sort((x, y) => y.score - x.score)
    .slice(0, 8)
    .map(x => x.a);

  // Upcoming events (they are not on) where the similar talent above performs: most of them first, then soonest.
  const similarNames = new Map(talent.flatMap(a => [[nameOf(a), a.id], [a.name, a.id]] as [string, number][]));
  const similarOn = (ev: (typeof events)[number]) => new Set(ev.lineup.map(n => similarNames.get(n)).filter(id => id != null)).size;
  const suggestions = nowMs
    ? events
        .filter(ev => !isEventPast(ev, nowMs) && !mine.includes(ev) && similarOn(ev) > 0)
        .sort((a, b) => similarOn(b) - similarOn(a) || eventStartMs(a) - eventStartMs(b))
        .slice(0, 6)
    : [];

  const toggleFollow = () => {
    const on = !following;
    setFollowing(on);
    setFollowers(c => Math.max(0, c + (on ? 1 : -1)));
    try { localStorage.setItem(followKey, on ? "1" : "0"); } catch { /* storage blocked */ }
    fetch(`/api/artists/${artist.id}/follow`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) }).catch(() => {});
    showToast(on ? `You’re following ${words.short}` : "Unfollowed");
  };

  const share = async () => {
    const url = window.location.href;
    const text = `${[name, artist.role].filter(Boolean).join(" · ")} — on DiscoverEvents.lk`;
    try {
      if (navigator.share) { await navigator.share({ title: name, text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      showToast("Profile link copied");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") showToast("Copy not available here");
    }
  };

  // Sections are numbered in the order they appear.
  const band = artist.artistType === "band" && members.length > 0;
  let count = 0;
  const next = () => String(++count).padStart(2, "0");

  return (
    <main className="bg-[#0F1116] relative" style={{ height: "100dvh", overflowY: "auto" }}>
      <ParticleField />
      <Navbar />
      <div style={{ paddingTop: "var(--nav-h, 64px)" }}>
        <div className="tlx" ref={rootRef} key={artist.id}>
          <div className="wrap">
            <section className="stage">
              <div className="crumbs"><Link href="/artists">← Back to talent</Link></div>
              <ProfileCard
                artist={artist} words={words} next={upcoming[0]}
                followers={followers} following={following} onFollow={toggleFollow} onShare={share}
              />
              <div className="cue"><a href="#stage2"><span>Upcoming {words.upcoming} &amp; more</span><i /></a></div>
            </section>

            <Appearances n={next()} artist={artist} words={words} upcoming={upcoming} past={past} artists={artists} following={following} onFollow={toggleFollow} />
            {band && <Band n={next()} members={members} />}
            <Booking n={next()} artist={artist} words={words} />
            {(talent.length > 0 || suggestions.length > 0) && <Suggested n={next()} words={words} talent={talent} events={suggestions} />}
            <Promo n={next()} />
          </div>
          <div className={`toast ${toast.on ? "on" : ""}`} role="status">{toast.text}</div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
