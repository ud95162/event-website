import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../../lib/db";
import { ensureSchema } from "../../../../lib/schema";
import { allowHit, castVote, clientIp } from "../../../../lib/rateLimit";

// The "Follow" counter on a talent profile, kept in the analytics table.
async function count(id: number): Promise<number> {
  const [rows] = await getPool().query<any[]>(
    "SELECT count FROM analytics WHERE entity_type = 'artist' AND entity_id = ? AND metric = 'follow'",
    [id]
  );
  return rows[0]?.count ?? 0;
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await ensureSchema();
  const id = Number((await params).id) || 0;
  return NextResponse.json({ count: await count(id) }, { headers: { "Cache-Control": "no-store" } });
}

// Body: { on: boolean } — add or take back one follower.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await ensureSchema();
  const id = Number((await params).id) || 0;
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const ip = clientIp(req);
  if (!allowHit("follow", ip, 30, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.on !== "boolean") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const on: boolean = body.on;
  const [found] = await getPool().query<any[]>("SELECT 1 FROM artists WHERE id = ? LIMIT 1", [id]);
  if (!found.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // One address counts once per artist: repeating the same choice changes nothing.
  if (castVote(`follow:${id}:${ip}`, on)) {
    await getPool().query(
      `INSERT INTO analytics (entity_type, entity_id, metric, count) VALUES ('artist', ?, 'follow', ?)
       ON DUPLICATE KEY UPDATE count = GREATEST(count + ?, 0)`,
      [id, on ? 1 : 0, on ? 1 : -1]
    );
  }
  return NextResponse.json({ count: await count(id) });
}
