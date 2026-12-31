import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../lib/db";
import { ensureSchema } from "../../lib/schema";
import { allowHit, clientIp } from "../../lib/rateLimit";

// Record a metric (increment). The reports are read from /api/analytics/summary, /events, /organizers and /talent.
// Body: { entityType, entityId, metric }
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
