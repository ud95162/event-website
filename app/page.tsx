"use client";

import { Suspense, useState, useEffect, useLayoutEffect } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import FeaturedEvents from "./components/FeaturedEvents";
import FeaturedArtists from "./components/FeaturedArtists";
import Footer from "./components/Footer";
import NewsletterSection from "./components/NewsletterSection";
import ParticleField from "./components/ParticleField";
import WaveBackground from "./components/WaveBackground";
import GradientOrbs from "./components/GradientOrbs";
// import FloatingMusicians from "./components/FloatingMusicians";
import Preloader from "./components/Preloader";
import StickySearchFilters from "./components/StickySearchFilters";
import ThisWeekPopup from "./components/ThisWeekPopup";
import StatsCounter from "./components/StatsCounter";
import ReviewsSection from "./components/ReviewsSection";
import HomeResults from "./components/HomeResults";
import { useAdminData } from "./context/AdminDataContext";
import { hasPreloaderShown, markPreloaderShown } from "./preloaderState";

// useLayoutEffect is skipped during SSR; useEffect is the server-safe fallback.
// On the client it runs synchronously before the browser paints — no flash.
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Searching or filtering from the home page shows the matches right here (see HomeResults),
// in place of the usual sections, instead of sending the visitor to another page.
// Reports the address's query string. Isolated in its own Suspense boundary so reading it doesn't
// push the whole home page to client-only rendering.
function ParamsWatcher({ onChange }: { onChange: (qs: string) => void }) {
  const sp = useSearchParams();
  const qs = sp.toString();
  useEffect(() => { onChange(qs); }, [qs, onChange]);
  return null;
}

export default function Home() {
  const [qs, setQs] = useState("");
  const sp = new URLSearchParams(qs);
  const filtered = !!(sp.get("q") || sp.get("genre") || sp.get("date") || sp.get("category"));
  // "checking" = haven't read localStorage yet (Preloader not rendered at all)
  // "idle"     = first visit confirmed, show preloader
  // "exit"     = preloader animating out
  // "gone"     = preloader done / returning visitor
  const [preloaderPhase, setPreloaderPhase] = useState<"checking" | "idle" | "exit" | "gone">("checking");

  // Warm the browser cache for the banner images in the background — but never block
  // the preloader on them (some uploads are large and slow). The site opens on its own
  // timing and the hero fills in with a placeholder until each image arrives.
  const { banners } = useAdminData();
  useEffect(() => {
    banners.forEach(b => { if (b.url) { const img = new window.Image(); img.src = b.url; } });
  }, [banners]);

  // Runs synchronously before the browser paints (skipped during SSR).
  // We only mount the Preloader AFTER we know this is a first-time visit,
  // which prevents its useEffect from ever touching body.overflow on repeat visits.
  useIsomorphicLayoutEffect(() => {
    if (hasPreloaderShown()) {
      setPreloaderPhase("gone");
      return;
    }
    setPreloaderPhase("idle");
    // Mark it shown a moment later, not at once: React's development re-run of this effect would
    // otherwise see the flag the first run just set and wrongly skip the loading screen. The timer
    // is cancelled by that re-run's cleanup; in production it fires right away, so a client-side
    // navigation away and back still skips the preloader.
    const id = setTimeout(markPreloaderShown, 0);
    return () => clearTimeout(id);
  }, []);

  return (
    <main className="relative" style={{ width: "100%", height: "100dvh", overflow: "hidden" }}>
      <Suspense fallback={null}><ParamsWatcher onChange={setQs} /></Suspense>
      {/* This week's events pop-up — only after the preloader has finished */}
      {preloaderPhase === "gone" && <ThisWeekPopup />}
      {/* Preloader — only mounted once we know it's a first-time visit */}
      {(preloaderPhase === "idle" || preloaderPhase === "exit") && (
        <Preloader phase={preloaderPhase === "idle" ? "idle" : "exit"} setPhase={setPreloaderPhase} />
      )}

      {/* Layer 0a – dark gradient wave animation */}
      <WaveBackground />

      {/* Layer 0b – subtle white orbs */}
      <GradientOrbs />

      {/* Layer 1 – white particle network */}
      <ParticleField />

      {/* Layer 2 – floating musician silhouettes removed */}

      {/* Layer 3 – page content with slow motion portal entrance reveal */}
      <div
        className={filtered ? "relative" : "snap-container relative"}
        style={{
          zIndex: 10,
          ...(filtered ? { overflowY: "auto" as const } : {}),
          marginTop: "var(--nav-h, 64px)",
          height: "calc(100dvh - var(--nav-h, 64px))",
          opacity: (preloaderPhase === "checking" || preloaderPhase === "idle") ? 0 : 1,
          transform: (preloaderPhase === "checking" || preloaderPhase === "idle")
            ? "translateY(80px) scale(0.98)"
            : preloaderPhase === "exit"
              ? "translateY(0) scale(1)"
              : undefined,
          filter: (preloaderPhase === "checking" || preloaderPhase === "idle")
            ? "blur(12px)"
            : preloaderPhase === "exit"
              ? "blur(0)"
              : undefined,
          transition: preloaderPhase === "gone"
            ? undefined
            : "opacity 1.8s cubic-bezier(0.16, 1, 0.3, 1), transform 1.8s cubic-bezier(0.16, 1, 0.3, 1), filter 1.8s cubic-bezier(0.16, 1, 0.3, 1)"
        }}
      >
        <Navbar />

        {filtered ? (
          <>
            <div style={{ position: "sticky", top: 0, zIndex: 290 }}><StickySearchFilters /></div>
            <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 24px", position: "relative", zIndex: 10 }}>
              <HomeResults params={qs} />
            </div>
            <Footer />
          </>
        ) : (
          <>
            {/* Hero + search bar */}
            <div className="snap-section flex flex-col">
              <StickySearchFilters />
              <Hero />
            </div>
            <FeaturedEvents />
            <FeaturedArtists />
            <ReviewsSection />
            <StatsCounter />

            <div className="snap-section flex flex-col">
              <NewsletterSection />
              <Footer />
            </div>
          </>
        )}
      </div>
    </main>
  );
}
