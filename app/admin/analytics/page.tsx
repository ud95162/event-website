"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, MousePointerClick, TrendingUp, CalendarDays, Percent, Building2, Info, Music2, X, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { adminFetch } from "../../lib/adminFetch";
import { thumb } from "../../lib/images";

type Summary = {
  views: number; clicks: number; events: number;
  profileViews: number | null;   // set when the filter points at one organizer
  site: { events: number; artists: number; organizers: number } | null;   // admin only
};
type Paged<T> = { rows: T[]; total: number; page: number; totalPages: number };
type EventRow = { id: number; title: string; organizer: string; image: string | null; views: number; clicks: number };
type ReachRow = { id: number; name: string; events: number; views: number; clicks: number };
type Option = { value: string; label: string };

const EVENTS_PER_PAGE = 25;
const REACH_PER_PAGE = 10;

const card: React.CSSProperties = {
  background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12,
};

const ctr = (clicks: number, views: number) => (views > 0 ? (clicks / views) * 100 : 0);

function StatCard({ icon, label, value, accent, suffix }: { icon: React.ReactNode; label: string; value: string; accent: string; suffix?: string }) {
  return (
    <div style={{ ...card, padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.25em", textTransform: "uppercase", color: "rgba(255,255,255,0.4)" }}>{label}</span>
        <div style={{ width: 34, height: 34, borderRadius: 9, background: `${accent}18`, border: `1px solid ${accent}33`, display: "flex", alignItems: "center", justifyContent: "center", color: accent }}>
          {icon}
        </div>
      </div>
      <span style={{ fontSize: 32, fontWeight: 900, color: "#fff", lineHeight: 1 }}>
        {value}
        {suffix && <span style={{ fontSize: 15, color: "rgba(255,255,255,0.4)", fontWeight: 700, marginLeft: 4 }}>{suffix}</span>}
      </span>
    </div>
  );
}

/** Loads one report endpoint (null = not needed now). The previous rows stay up while the next ones load. */
function useReport<T>(url: string | null) {
  const [state, setState] = useState<{ url: string; data: T | null; failed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!url) return;
    // Leaving the page or changing the filter drops the request, so it never holds up the next one.
    const ctrl = new AbortController();
    adminFetch(url, { signal: ctrl.signal })
      .then(async r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<T>; })
      .then(data => { if (!ctrl.signal.aborted) setState({ url, data, failed: false }); })
      .catch(() => { if (!ctrl.signal.aborted) setState(prev => ({ url, data: prev?.data ?? null, failed: true })); });
    return () => ctrl.abort();
  }, [url, attempt]);
  const retry = useCallback(() => { setState(prev => prev && { ...prev, url: "", failed: false }); setAttempt(a => a + 1); }, []);
  const current = !!url && state?.url === url;
  return { data: state?.data ?? null, loading: !!url && !current, failed: current && !!state?.failed, retry };
}

/** Page number that goes back to 1 whenever the filter changes. */
function usePage(filterKey: string) {
  const [state, setState] = useState({ key: filterKey, page: 1 });
  return [state.key === filterKey ? state.page : 1, (page: number) => setState({ key: filterKey, page })] as const;
}

function Pager({ data, onPage }: { data: Paged<unknown> | null; onPage: (page: number) => void }) {
  if (!data || data.totalPages <= 1) return null;
  const btn = (off: boolean): React.CSSProperties => ({
    width: 30, height: 30, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center",
    background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)",
    color: off ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.7)", cursor: off ? "default" : "pointer",
  });
  const first = data.page <= 1, last = data.page >= data.totalPages;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10, padding: "12px 20px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
      <span style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginRight: "auto" }}>{data.total.toLocaleString()} total</span>
      <button aria-label="Previous page" disabled={first} onClick={() => onPage(data.page - 1)} style={btn(first)}><ChevronLeft size={14} /></button>
      <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", fontVariantNumeric: "tabular-nums" }}>Page {data.page} of {data.totalPages}</span>
      <button aria-label="Next page" disabled={last} onClick={() => onPage(data.page + 1)} style={btn(last)}><ChevronRight size={14} /></button>
    </div>
  );
}

/** The row shown in place of results: loading, failed (with a retry) or nothing to show. */
function StatusRow({ span, report, empty }: { span: number; report: { data: Paged<unknown> | null; loading: boolean; failed: boolean; retry: () => void }; empty: string }) {
  if (!report.failed && report.data?.rows.length) return null;
  return (
    <tr><td colSpan={span} style={{ padding: "28px 20px", textAlign: "center", color: "rgba(255,255,255,0.25)" }}>
      {report.failed
        ? <>Couldn&apos;t load this report. <button onClick={report.retry} style={{ color: "#E8DCC0", background: "none", border: "none", cursor: "pointer", fontSize: 13 }}>Try again</button></>
        : report.loading ? "Loading…" : empty}
    </td></tr>
  );
}

const dim = (loading: boolean): React.CSSProperties => ({ opacity: loading ? 0.5 : 1, transition: "opacity 0.15s" });

export default function AdminAnalytics() {
  const { user } = useAuth();
  // One search box + one type filter (Events / Organizers / Talent). They work independently:
  // search alone looks across all three; the type alone shows that kind of report; together the search is limited to that type.
  const [typeFilter, setTypeFilter] = useState<"all" | "events" | "organizers" | "talent">("all");
  const [search, setSearch] = useState("");
  const [item, setItem] = useState("all");   // a specific event id / organizer / talent picked from the second dropdown
  const changeType = (t: typeof typeFilter) => { setTypeFilter(t); setItem("all"); };

  // The server does the searching, so wait for a pause in typing.
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const isOrganizer = user?.role === "organizer";

  // Each part of the page has its own endpoint and loads (or fails) on its own.
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (typeFilter !== "all") params.set("type", typeFilter);
  if (item !== "all") params.set("item", item);
  const filterKey = params.toString();
  const pageUrl = (name: string, page: number, limit: number) => `/api/analytics/${name}?${filterKey ? `${filterKey}&` : ""}page=${page}&limit=${limit}`;

  const wantsOrgs = !isOrganizer && (typeFilter === "organizers" || typeFilter === "all");
  const showTalentTable = !isOrganizer && typeFilter === "talent";
  const [eventsPage, setEventsPage] = usePage(filterKey);
  const [orgsPage, setOrgsPage] = usePage(filterKey);
  const [talentPage, setTalentPage] = usePage(filterKey);

  const summary = useReport<Summary>(`/api/analytics/summary?${filterKey}`);
  const events = useReport<Paged<EventRow>>(pageUrl("events", eventsPage, EVENTS_PER_PAGE));
  const orgs = useReport<Paged<ReachRow>>(wantsOrgs ? pageUrl("organizers", orgsPage, REACH_PER_PAGE) : null);
  const talent = useReport<Paged<ReachRow>>(showTalentTable ? pageUrl("talent", talentPage, REACH_PER_PAGE) : null);
  const options = useReport<Option[]>(!isOrganizer && typeFilter !== "all" ? `/api/analytics/options?type=${typeFilter}` : null);

  const orgRows = orgs.data?.rows ?? [];
  const talentRows = talent.data?.rows ?? [];
  const eventRows = events.data?.rows ?? [];
  const showOrgTable = wantsOrgs && (typeFilter === "organizers" || !q || orgRows.length > 0 || orgs.failed);

  // Until the first numbers arrive (or if they can't be loaded) the cards show a dash, not a misleading 0.
  const totals = summary.data;
  const num = (n: number | undefined) => (n === undefined ? "–" : n.toLocaleString());

  const anyFilter = typeFilter !== "all" || !!search.trim();
  const clearFilters = () => { setTypeFilter("all"); setItem("all"); setSearch(""); setQ(""); };

  return (
    <div style={{ padding: 32 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 20, flexWrap: "wrap", marginBottom: 28 }}>
        <div>
          <p style={{ fontSize: 10, color: "#E8DCC0", fontWeight: 700, letterSpacing: "0.3em", textTransform: "uppercase", marginBottom: 6 }}>
            {isOrganizer ? "Your Performance" : "Overview"}
          </p>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>Analytics</h1>
          <p style={{ fontSize: 13, color: "rgba(255,255,255,0.35)", marginTop: 8, maxWidth: 620 }}>
            {isOrganizer
              ? <>Page views and ticket-link clicks for events by <strong style={{ color: "#E8DCC0" }}>{user?.orgName}</strong> — measure how well your promotion is converting.</>
              : "Page views and ticket-link clicks per event — search by event, organizer or talent to measure promotion effectiveness."}
          </p>
        </div>

        {/* Admin-only: one search bar + one type filter (Events / Organizers / Talent) */}
        {!isOrganizer && (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(255,255,255,0.35)" }}>Search</label>
              <div style={{ position: "relative", width: 300, maxWidth: "100%" }}>
                <Search size={14} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.3)" }} />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder={typeFilter === "events" ? "Search events…" : typeFilter === "organizers" ? "Search organizers…" : typeFilter === "talent" ? "Search talent…" : "Search events, organizers or talent…"}
                  style={{
                    width: "100%", padding: "9px 14px 9px 34px", borderRadius: 9,
                    background: "#0d0d12", border: `1px solid ${search.trim() ? "rgba(232,220,192,0.5)" : "rgba(255,255,255,0.12)"}`,
                    color: "#fff", fontSize: 13, outline: "none", fontFamily: "inherit",
                  }}
                />
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(255,255,255,0.35)" }}>Filter</label>
              <select
                value={typeFilter}
                onChange={e => changeType(e.target.value as typeof typeFilter)}
                style={{
                  padding: "9px 14px", borderRadius: 9, width: 180, maxWidth: "100%",
                  background: "#0d0d12", border: `1px solid ${typeFilter !== "all" ? "rgba(232,220,192,0.5)" : "rgba(255,255,255,0.12)"}`,
                  color: "#fff", fontSize: 13, outline: "none", fontFamily: "inherit", cursor: "pointer",
                }}
              >
                <option value="all">All</option>
                <option value="events">Events</option>
                <option value="organizers">Organizers</option>
                <option value="talent">Talent</option>
              </select>
            </div>
            {typeFilter !== "all" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(255,255,255,0.35)" }}>
                  {typeFilter === "events" ? "Event" : typeFilter === "organizers" ? "Organizer" : "Talent"}
                </label>
                <select
                  value={item}
                  onChange={e => setItem(e.target.value)}
                  style={{
                    padding: "9px 14px", borderRadius: 9, width: 240, maxWidth: "100%",
                    background: "#0d0d12", border: `1px solid ${item !== "all" ? "rgba(232,220,192,0.5)" : "rgba(255,255,255,0.12)"}`,
                    color: "#fff", fontSize: 13, outline: "none", fontFamily: "inherit", cursor: "pointer",
                  }}
                >
                  {options.loading && item !== "all" && <option value={item}>{item}</option>}
                  <option value="all">{typeFilter === "events" ? "All events" : typeFilter === "organizers" ? "All organizers" : "All talent"}</option>
                  {(options.loading ? [] : options.data ?? []).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            )}
            {anyFilter && (
              <button
                onClick={clearFilters}
                style={{ display: "flex", alignItems: "center", gap: 5, height: 38, padding: "0 14px", borderRadius: 9, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.55)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>
        )}
      </div>

      {/* Stat cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 16, marginBottom: 16 }}>
        <StatCard icon={<Eye size={16} />} label="Page Views" value={num(totals?.views)} accent="#E8DCC0" />
        <StatCard icon={<MousePointerClick size={16} />} label="Ticket / Link Clicks" value={num(totals?.clicks)} accent="#60a5fa" />
        <StatCard icon={<Percent size={16} />} label="Click-through Rate" value={totals ? ctr(totals.clicks, totals.views).toFixed(1) : "–"} suffix="%" accent="#e879f9" />
        {totals && totals.profileViews !== null
          ? <StatCard icon={<Building2 size={16} />} label="Profile Views" value={num(totals.profileViews)} accent="#f59e0b" />
          : <StatCard icon={<CalendarDays size={16} />} label="Events Tracked" value={num(totals?.events)} accent="#f59e0b" />}
        {/* Admin: how much has been added to the site overall (not affected by the filters) */}
        {!isOrganizer && (
          <>
            <StatCard icon={<CalendarDays size={16} />} label="Total Events" value={num(totals?.site?.events)} accent="#38bdf8" />
            <StatCard icon={<Music2 size={16} />} label="Total Artists" value={num(totals?.site?.artists)} accent="#f472b6" />
            <StatCard icon={<Building2 size={16} />} label="Total Organizers" value={num(totals?.site?.organizers)} accent="#a78bfa" />
          </>
        )}
      </div>
      {summary.failed && (
        <p style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", marginBottom: 16 }}>
          Couldn&apos;t load the latest totals. <button onClick={summary.retry} style={{ color: "#E8DCC0", background: "none", border: "none", cursor: "pointer", fontSize: 12 }}>Try again</button>
        </p>
      )}

      {/* Ticket-sales note (no checkout integration yet) */}
      <div style={{ ...card, padding: "12px 16px", display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 24, background: "rgba(96,165,250,0.05)", borderColor: "rgba(96,165,250,0.2)" }}>
        <Info size={15} style={{ color: "#60a5fa", flexShrink: 0, marginTop: 1 }} />
        <p style={{ fontSize: 12, color: "rgba(255,255,255,0.55)", lineHeight: 1.5 }}>
          <strong style={{ color: "#fff" }}>Ticket / Link Clicks</strong> counts every tap on an event&apos;s ticket / external-link button — your best live proxy for buying intent.
          Exact <strong style={{ color: "#fff" }}>ticket-sales</strong> figures become available once a checkout / payment provider is connected.
        </p>
      </div>

      {/* Per-organizer rollup (admin overview) — the report to hand each organizer */}
      {showOrgTable && (
        <div style={{ ...card, overflow: "hidden", marginBottom: 16 }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.07)", display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ color: "#E8DCC0" }}><Building2 size={14} /></span>
            <h2 style={{ fontSize: 13, fontWeight: 800, color: "#fff", textTransform: "uppercase", letterSpacing: "0.05em" }}>Organizers — Reach Summary</h2>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginLeft: "auto" }}>Click a row to see that organizer&apos;s events</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 560 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  {["Organizer", "Events", "Page Views", "Ticket Clicks", "CTR"].map((h, i) => (
                    <th key={h} style={{ padding: "10px 20px", textAlign: i === 0 ? "left" : "right", fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.35)", letterSpacing: "0.15em", textTransform: "uppercase" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody style={dim(orgs.loading)}>
                {orgRows.map((o, i) => {
                  const active = typeFilter === "organizers" && item === o.name;
                  return (
                    <tr
                      key={o.id}
                      onClick={() => { if (active) setItem("all"); else { setTypeFilter("organizers"); setItem(o.name); } }}
                      style={{
                        borderBottom: i < orgRows.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                        cursor: "pointer",
                        background: active ? "rgba(232,220,192,0.08)" : "transparent",
                      }}
                    >
                      <td style={{ padding: "12px 20px", color: "#fff", fontWeight: 600 }}>
                        <span style={{ color: active ? "#E8DCC0" : "#fff" }}>{o.name}</span>
                      </td>
                      <td style={{ padding: "12px 20px", textAlign: "right", color: "rgba(255,255,255,0.55)", fontVariantNumeric: "tabular-nums" }}>{o.events}</td>
                      <td style={{ padding: "12px 20px", textAlign: "right", color: "rgba(255,255,255,0.85)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{o.views.toLocaleString()}</td>
                      <td style={{ padding: "12px 20px", textAlign: "right", color: "#60a5fa", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{o.clicks.toLocaleString()}</td>
                      <td style={{ padding: "12px 20px", textAlign: "right", color: "#E8DCC0", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{ctr(o.clicks, o.views).toFixed(1)}%</td>
                    </tr>
                  );
                })}
                <StatusRow span={5} report={orgs} empty={q ? "No organizers match this search." : "No organizers yet."} />
              </tbody>
            </table>
          </div>
          <Pager data={orgs.data} onPage={setOrgsPage} />
        </div>
      )}

      {/* Per-talent rollup — totals across every event the artist performs in */}
      {showTalentTable && (
        <div style={{ ...card, overflow: "hidden", marginBottom: 16 }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.07)", display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ color: "#E8DCC0" }}><Music2 size={14} /></span>
            <h2 style={{ fontSize: 13, fontWeight: 800, color: "#fff", textTransform: "uppercase", letterSpacing: "0.05em" }}>Talent — Reach Summary</h2>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginLeft: "auto" }}>Click a row to see that talent&apos;s events</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 560 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  {["Talent", "Events", "Page Views", "Ticket Clicks", "CTR"].map((h, i) => (
                    <th key={h} style={{ padding: "10px 20px", textAlign: i === 0 ? "left" : "right", fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.35)", letterSpacing: "0.15em", textTransform: "uppercase" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody style={dim(talent.loading)}>
                {talentRows.map((t, i) => {
                  const active = item === t.name;
                  return (
                    <tr
                      key={t.id}
                      onClick={() => setItem(active ? "all" : t.name)}
                      style={{ borderBottom: i < talentRows.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none", cursor: "pointer", background: active ? "rgba(232,220,192,0.08)" : "transparent" }}
                    >
                      <td style={{ padding: "12px 20px", color: active ? "#E8DCC0" : "#fff", fontWeight: 600 }}>{t.name}</td>
                      <td style={{ padding: "12px 20px", textAlign: "right", color: "rgba(255,255,255,0.55)", fontVariantNumeric: "tabular-nums" }}>{t.events}</td>
                      <td style={{ padding: "12px 20px", textAlign: "right", color: "rgba(255,255,255,0.85)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{t.views.toLocaleString()}</td>
                      <td style={{ padding: "12px 20px", textAlign: "right", color: "#60a5fa", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{t.clicks.toLocaleString()}</td>
                      <td style={{ padding: "12px 20px", textAlign: "right", color: "#E8DCC0", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{ctr(t.clicks, t.views).toFixed(1)}%</td>
                    </tr>
                  );
                })}
                <StatusRow span={5} report={talent} empty={q ? "No talent match this search." : "No talent yet."} />
              </tbody>
            </table>
          </div>
          <Pager data={talent.data} onPage={setTalentPage} />
        </div>
      )}

      {/* Per-event table */}
      <div style={{ ...card, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.07)", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ color: "#E8DCC0" }}><TrendingUp size={14} /></span>
          <h2 style={{ fontSize: 13, fontWeight: 800, color: "#fff", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {isOrganizer ? "Your Events" : "Events by Performance"}
          </h2>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 560 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                {["Event", ...(isOrganizer ? [] : ["Organizer"]), "Views", "Clicks", "CTR"].map((h, i) => (
                  <th key={h} style={{ padding: "10px 20px", textAlign: i === 0 || (h === "Organizer") ? "left" : "right", fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.35)", letterSpacing: "0.15em", textTransform: "uppercase" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody style={dim(events.loading)}>
              {eventRows.map((ev, i) => (
                <tr key={ev.id} style={{ borderBottom: i < eventRows.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
                  <td style={{ padding: "11px 20px", color: "#fff", fontWeight: 600 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {ev.image
                        ? <img src={thumb(ev.image, 80)} alt="" loading="lazy" decoding="async" style={{ width: 30, height: 38, borderRadius: 5, objectFit: "cover", flexShrink: 0, background: "#000" }} />
                        : <div style={{ width: 30, height: 38, borderRadius: 5, background: "rgba(255,255,255,0.05)", flexShrink: 0 }} />}
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 260 }}>{ev.title || "Untitled"}</span>
                    </div>
                  </td>
                  {!isOrganizer && (
                    <td style={{ padding: "11px 20px", color: "rgba(255,255,255,0.4)", whiteSpace: "nowrap" }}>{ev.organizer || "—"}</td>
                  )}
                  <td style={{ padding: "11px 20px", textAlign: "right", color: "rgba(255,255,255,0.75)", fontVariantNumeric: "tabular-nums" }}>{ev.views.toLocaleString()}</td>
                  <td style={{ padding: "11px 20px", textAlign: "right", color: "#60a5fa", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{ev.clicks.toLocaleString()}</td>
                  <td style={{ padding: "11px 20px", textAlign: "right", color: "#E8DCC0", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{ctr(ev.clicks, ev.views).toFixed(1)}%</td>
                </tr>
              ))}
              <StatusRow span={isOrganizer ? 4 : 5} report={events} empty={isOrganizer ? "No events assigned to your organizer account yet." : "No events match this search."} />
            </tbody>
          </table>
        </div>
        <Pager data={events.data} onPage={setEventsPage} />
      </div>
    </div>
  );
}
