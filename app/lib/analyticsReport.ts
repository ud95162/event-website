import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getPool } from "./db";
import { ensureSchema } from "./schema";
import { getAuth, type AuthInfo } from "./auth";

// Shared by the /api/analytics/* report endpoints. Each endpoint reads only the text columns it
// needs (never the pictures) and returns one page of rows, so the admin page stays light however
// many events there are.

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

export type ReportType = "all" | "events" | "organizers" | "talent";
export type Counts = { views: number; clicks: number };
export type EventMeta = Counts & { id: number; title: string; organizer: string; hosts: Set<string>; lineup: Set<string> };
export type Named = { id: number; name: string };

/** The signed-in user, or the refusal to send. Reports about everyone are for admins only. */
export function reportAuth(req: NextRequest, adminOnly = false): AuthInfo | NextResponse {
  const auth = getAuth(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (adminOnly && auth.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return auth;
}

/** Reports must always show the latest numbers. */
export const report = (body: unknown) => NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });

export async function rowsOf(sql: string, params: unknown[] = []): Promise<RowDataPacket[]> {
  await ensureSchema();
  const [rows] = await getPool().query<RowDataPacket[]>(sql, params);
  return rows;
}

// JSON columns arrive as text or as an array, depending on the database.
function names(v: unknown): string[] {
  try {
    const list = typeof v === "string" ? JSON.parse(v) : v;
    return Array.isArray(list) ? list.filter((n) => typeof n === "string") : [];
  } catch { return []; }
}

export const hit = (value: string | null | undefined, q: string) => !!value && value.toLowerCase().includes(q);

/** Search box (q), type filter (type) and the picked item, as sent by the analytics page. */
export function readFilter(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") ?? "";
  return {
    q: (sp.get("q") ?? "").trim().toLowerCase(),
    type: (["events", "organizers", "talent"].includes(type) ? type : "all") as ReportType,
    item: sp.get("item") ?? "",   // event id, or organizer / talent name; empty = all
  };
}
export type Filter = ReturnType<typeof readFilter>;

const byReach = (a: Counts, b: Counts) => b.views - a.views || b.clicks - a.clicks;

/** Every event with its counts, most viewed first. */
export async function loadEvents(): Promise<EventMeta[]> {
  const [events, counts] = await Promise.all([
    rowsOf("SELECT id, title, organizer, co_organizers, lineup FROM events ORDER BY id"),
    rowsOf("SELECT entity_id, metric, count FROM analytics WHERE entity_type = 'event'"),
  ]);
  const byId = new Map<number, EventMeta>();
  for (const r of events) {
    byId.set(r.id, {
      id: r.id, title: r.title ?? "", organizer: r.organizer ?? "",
      hosts: new Set([r.organizer, ...names(r.co_organizers)].filter(Boolean)),
      lineup: new Set(names(r.lineup)),
      views: 0, clicks: 0,
    });
  }
  for (const c of counts) {
    const ev = byId.get(c.entity_id);
    if (!ev) continue;   // counts of a deleted event
    if (c.metric === "view") ev.views += c.count;
    if (c.metric === "link_click") ev.clicks += c.count;
  }
  return [...byId.values()].sort(byReach);
}

/** The signed-in organizer's current name (a rename after sign-in counts), or null. */
export async function ownName(auth: AuthInfo): Promise<string | null> {
  if (auth.role !== "organizer") return null;
  const [org] = await rowsOf("SELECT name FROM organizers WHERE id = ?", [auth.oid]);
  return org?.name ?? null;
}

/** Events the caller may see, narrowed by the filter. Organizers always get exactly their own. */
export async function eventsInScope(auth: AuthInfo, { q, type, item }: Filter): Promise<EventMeta[]> {
  if (auth.role === "organizer") {
    const me = await ownName(auth);
    return me ? (await loadEvents()).filter((ev) => ev.hosts.has(me)) : [];
  }
  const some = (set: Set<string>) => [...set].some((n) => hit(n, q));
  return (await loadEvents()).filter((ev) => {
    if (item) {
      if (type === "events" && String(ev.id) !== item) return false;
      if (type === "organizers" && !ev.hosts.has(item)) return false;
      if (type === "talent" && !ev.lineup.has(item)) return false;
    }
    if (!q) return true;
    return ((type === "all" || type === "events") && hit(ev.title, q))
      || ((type === "all" || type === "organizers") && some(ev.hosts))
      || ((type === "all" || type === "talent") && some(ev.lineup));
  });
}

/** Totals per organizer / talent across the events they appear in, most viewed first. */
export async function rollup(people: Named[], namesOf: (ev: EventMeta) => Set<string>) {
  const totals = new Map<string, Counts & { events: number }>();
  for (const ev of await loadEvents()) {
    for (const name of namesOf(ev)) {
      const t = totals.get(name) ?? { events: 0, views: 0, clicks: 0 };
      t.events += 1; t.views += ev.views; t.clicks += ev.clicks;
      totals.set(name, t);
    }
  }
  return people
    .map((p) => ({ ...p, ...(totals.get(p.name) ?? { events: 0, views: 0, clicks: 0 }) }))
    .sort((a, b) => byReach(a, b) || b.events - a.events);
}

export const loadOrganizers = () => rowsOf("SELECT id, name FROM organizers ORDER BY id") as Promise<Named[]>;

/** Artists under the name used in event line-ups. */
export const loadTalent = async (): Promise<Named[]> =>
  (await rowsOf("SELECT id, name, stage_name FROM artists ORDER BY id"))
    .map((a) => ({ id: a.id, name: a.stage_name || a.name }))
    .filter((a) => a.name);

/** One page of a list; an out-of-range page is moved to the nearest real one. */
export function paginate<T>(req: NextRequest, list: T[]) {
  const sp = req.nextUrl.searchParams;
  const limit = Math.min(Math.max(parseInt(sp.get("limit") ?? "", 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const totalPages = Math.max(1, Math.ceil(list.length / limit));
  const page = Math.min(Math.max(parseInt(sp.get("page") ?? "", 10) || 1, 1), totalPages);
  return { rows: list.slice((page - 1) * limit, page * limit), total: list.length, page, limit, totalPages };
}
