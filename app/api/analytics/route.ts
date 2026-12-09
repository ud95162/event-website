import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../lib/db";
import { ensureSchema } from "../../lib/schema";
import { getAuth } from "../../lib/auth";
import { allowHit, clientIp } from "../../lib/rateLimit";

// co_organizers arrives as JSON text or an array, depending on the database.
const names = (v: unknown): unknown[] => {
  if (Array.isArray(v)) return v;
  try { const p = JSON.parse(String(v ?? "[]")); return Array.isArray(p) ? p : []; } catch { return []; }
};

// Record a metric (increment). Body: { entityType, entityId, metric }
export async function POST(req: NextRequest) {
  await ensureSchema();
  const pool = getPool();
  // Only the page's own tracking calls are accepted: known kinds and metrics, for things that exist.
  if (!allowHit("analytics", clientIp(req), 120, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const { entityType, entityId, metric } = await req.json().catch(() => ({}));
  const id = Number(entityId);
  if (!["event", "organizer"].includes(entityType) || !["view", "link_click"].includes(metric) || !Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid fields" }, { status: 400 });
  }
  const [found] = await pool.query<any[]>(`SELECT 1 FROM ${entityType === "event" ? "events" : "organizers"} WHERE id = ? LIMIT 1`, [id]);
  if (!found.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await pool.query(
    `INSERT INTO analytics (entity_type, entity_id, metric, count)
       VALUES (?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE count = count + 1`,
    [entityType, id, metric]
  );
  return NextResponse.json({ ok: true });
}

// Return aggregated analytics joined with event / organizer names.
export async function GET(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureSchema();
  const pool = getPool();

  const [rows] = await pool.query<any[]>("SELECT entity_type, entity_id, metric, count FROM analytics");

  const [events]     = await pool.query<any[]>("SELECT id, title, organizer, co_organizers FROM events");
  const [organizers] = await pool.query<any[]>("SELECT id, name FROM organizers");
  const eventName = new Map(events.map(e => [e.id, e.title]));
  const orgName   = new Map(organizers.map(o => [o.id, o.name]));

  // Aggregate into { entityType, entityId, name, views, clicks }
  const byEntity = new Map<string, { entityType: string; entityId: number; name: string; views: number; clicks: number }>();
  let totalViews = 0, totalClicks = 0;
  for (const r of rows) {
    const key = `${r.entity_type}:${r.entity_id}`;
    const name = r.entity_type === "event" ? (eventName.get(r.entity_id) ?? `Event #${r.entity_id}`)
                                            : (orgName.get(r.entity_id) ?? `Organizer #${r.entity_id}`);
    const rec = byEntity.get(key) ?? { entityType: r.entity_type, entityId: r.entity_id, name, views: 0, clicks: 0 };
    if (r.metric === "view")       { rec.views  += r.count; totalViews  += r.count; }
    if (r.metric === "link_click") { rec.clicks += r.count; totalClicks += r.count; }
    byEntity.set(key, rec);
  }

  let list = [...byEntity.values()];
  if (auth.role === "organizer") {
    const me = orgName.get(auth.oid);
    const mine = new Set(events.filter(e => e.organizer === me || names(e.co_organizers).includes(me)).map(e => e.id));
    list = list.filter(e => (e.entityType === "event" ? mine.has(e.entityId) : e.entityType === "organizer" && e.entityId === auth.oid));
    totalViews = list.reduce((sum, e) => sum + e.views, 0);
    totalClicks = list.reduce((sum, e) => sum + e.clicks, 0);
  }
  return NextResponse.json({
    totals: { views: totalViews, clicks: totalClicks },
    events: list.filter(e => e.entityType === "event").sort((a, b) => b.views - a.views),
    organizers: list.filter(e => e.entityType === "organizer").sort((a, b) => b.views - a.views),
  });
}
