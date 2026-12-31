"use client";

import { useEffect, useState } from "react";
import { useAdminData, Event } from "../../context/AdminDataContext";
import { Star, Search } from "lucide-react";
import { thumb } from "../../lib/images";
import Pager from "../components/Pager";

const PER_PAGE = 20;

export default function FeaturedEventsPage() {
  const { updateEvent } = useAdminData();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");   // what the server is asked for: the query after a pause in typing
  const [page, setPage] = useState(1);
  // Events are paged on the server (/api/events/admin), featured first: only this page is downloaded.
  const [data, setData] = useState<{ events: Event[]; total: number; page: number; featuredCount: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => { if (query.trim() !== search) { setSearch(query.trim()); setPage(1); } }, 300);
    return () => clearTimeout(t);
  }, [query, search]);

  useEffect(() => {
    const ctrl = new AbortController();
    const params = new URLSearchParams({ featured: "first", page: String(page), limit: String(PER_PAGE) });
    if (search) params.set("q", search);
    fetch(`/api/events/admin?${params}`, { cache: "no-store", signal: ctrl.signal })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(d => { if (!ctrl.signal.aborted) { setData(d); setFailed(false); } })
      .catch(() => { if (!ctrl.signal.aborted) setFailed(true); });
    return () => ctrl.abort();
  }, [page, search, attempt]);

  const events = data?.events ?? [];

  // The card stays where it is when starred; the order is refreshed the next time a page loads.
  const mark = (id: number, featured: boolean) => setData(d => d && {
    ...d,
    featuredCount: d.featuredCount + (featured ? 1 : -1),
    events: d.events.map(e => (e.id === id ? { ...e, featured } : e)),
  });
  const toggle = async (ev: Event) => {
    const featured = !ev.featured;
    mark(ev.id, featured);
    if (!(await updateEvent({ ...ev, featured }))) mark(ev.id, !featured);   // not saved: put it back
  };

  return (
    <div style={{ padding: "32px 40px", maxWidth: 1200, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 8 }}>
        <p style={{ fontSize: 10, color: "#E8DCC0", fontWeight: 700, letterSpacing: "0.3em", textTransform: "uppercase", marginBottom: 6 }}>
          Homepage
        </p>
        <h1 style={{ fontSize: 26, fontWeight: 900, color: "#fff", letterSpacing: "-0.01em" }}>Featured Events</h1>
        <p style={{ fontSize: 13, color: "rgba(255,255,255,0.4)", marginTop: 6, maxWidth: 620 }}>
          Star the events you want highlighted in the <strong style={{ color: "rgba(255,255,255,0.65)" }}>Featured Events</strong> carousel
          on the homepage. If none are starred, the newest events are shown automatically.
        </p>
      </div>

      {/* Toolbar */}
      <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "24px 0 20px", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 220, maxWidth: 360 }}>
          <Search size={14} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.3)" }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events…"
            style={{
              width: "100%", padding: "10px 12px 10px 34px", borderRadius: 9,
              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)",
              color: "#fff", fontSize: 13, outline: "none", fontFamily: "inherit",
            }}
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "8px 14px", borderRadius: 999, background: "rgba(232,220,192,0.1)", border: "1px solid rgba(232,220,192,0.25)" }}>
          <Star size={13} style={{ color: "#E8DCC0", fill: "#E8DCC0" }} />
          <span style={{ fontSize: 12, fontWeight: 700, color: "#E8DCC0" }}>{data?.featuredCount ?? "–"} featured</span>
        </div>
      </div>

      {failed ? (
        <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>
          Couldn&apos;t load events. <button type="button" onClick={() => setAttempt(a => a + 1)} style={{ color: "#E8DCC0", background: "none", border: "none", cursor: "pointer", fontSize: 13 }}>Try again</button>
        </p>
      ) : !data ? (
        <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>Loading…</p>
      ) : events.length === 0 ? (
        <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>No events found.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16 }}>
          {events.map((ev) => {
            const isFeatured = !!ev.featured;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => toggle(ev)}
                style={{
                  textAlign: "left", cursor: "pointer", padding: 0, overflow: "hidden",
                  borderRadius: 12, background: "#0d0d0d",
                  border: isFeatured ? "1.5px solid #E8DCC0" : "1px solid rgba(255,255,255,0.08)",
                  boxShadow: isFeatured ? "0 0 0 3px rgba(232,220,192,0.12)" : "none",
                  transition: "all 0.15s", position: "relative", fontFamily: "inherit",
                }}
              >
                {/* Poster (4:5) */}
                <div style={{ position: "relative", width: "100%", aspectRatio: "4 / 5", overflow: "hidden", background: "#000" }}>
                  {ev.image ? (
                    <img src={thumb(ev.image, 600)} loading="lazy" decoding="async" alt={ev.title} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center", opacity: isFeatured ? 1 : 0.75 }} />
                  ) : (
                    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.2)", fontSize: 11 }}>No poster</div>
                  )}
                  {/* Star badge */}
                  <div style={{
                    position: "absolute", top: 10, right: 10, width: 32, height: 32, borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: isFeatured ? "#E8DCC0" : "rgba(0,0,0,0.55)",
                    border: isFeatured ? "none" : "1px solid rgba(255,255,255,0.25)",
                    backdropFilter: "blur(4px)",
                  }}>
                    <Star size={16} style={{ color: isFeatured ? "#000" : "#fff", fill: isFeatured ? "#000" : "none" }} />
                  </div>
                </div>
                {/* Meta */}
                <div style={{ padding: "12px 14px" }}>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "#fff", marginBottom: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {ev.title || "Untitled event"}
                  </p>
                  <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {ev.date}{ev.location ? ` · ${ev.location}` : ""}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {!failed && data && <Pager page={data.page} perPage={PER_PAGE} total={data.total} onPage={setPage} />}
    </div>
  );
}
