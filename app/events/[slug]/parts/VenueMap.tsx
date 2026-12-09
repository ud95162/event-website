"use client";

// Dark venue map with a pulsing pin. Leaflet is loaded from the CDN at runtime; the standard
// OpenStreetMap tiles are darkened in event.css (no API key needed).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";

const BASE = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min";

function loadLeaflet(): Promise<any> {
  const w = window as any;
  if (w.L) return Promise.resolve(w.L);
  return new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${BASE}.css"]`)) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = `${BASE}.css`;
      document.head.appendChild(css);
    }
    const script = document.createElement("script");
    script.src = `${BASE}.js`;
    script.onload = () => resolve(w.L);
    script.onerror = () => { script.remove(); reject(new Error("Map failed to load")); };
    document.head.appendChild(script);
  });
}

export default function VenueMap({ lat, lon, label }: { lat: number; lon: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const pinned = !!(lat && lon);

  useEffect(() => {
    if (!pinned) return;
    let map: any;
    let cancelled = false;
    loadLeaflet()
      .then(L => {
        if (cancelled || !ref.current) return;
        map = L.map(ref.current, { center: [lat, lon], zoom: 14, zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
        L.control.zoom({ position: "topright" }).addTo(map);
        L.marker([lat, lon], {
          icon: L.divIcon({ className: "", html: '<div class="mpin"><span class="pr"></span><span class="pr"></span><span class="pr"></span><i></i></div>', iconSize: [0, 0] }),
        }).addTo(map);
        map.panBy([0, 70], { animate: false });
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; map?.remove(); };
  }, [lat, lon, pinned]);

  // The wrapper keeps Leaflet's own class names out of React's hands.
  return (
    <div className={`mapx ${!pinned || failed ? "nomap" : ""}`} aria-label={label}>
      {pinned && !failed && <div ref={ref} style={{ position: "absolute", inset: 0 }} />}
    </div>
  );
}
