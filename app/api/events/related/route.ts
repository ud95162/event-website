import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../lib/db";
import { ensureSchema } from "../../../lib/schema";
import { imgMarker } from "../../../lib/select";
import { imgUrl } from "../../../lib/images";
import { eventCategory } from "../../../lib/eventCategories";
import { isEventPast, eventStartMs } from "../../../lib/eventTime";

const list = (v: unknown): string[] => {
  if (Array.isArray(v)) return v;
  try { return JSON.parse(String(v ?? "[]")) ?? []; } catch { return []; }
};

// "More events like this": all events (past ones included), closest match (shared genres, then category) first.
export async function GET(req: NextRequest) {
  const id = parseInt(req.nextUrl.searchParams.get("id") ?? "", 10) || 0;
  await ensureSchema();
  const [rows] = await getPool().query<any[]>(
    `SELECT id, title, date, start_time, end_date, end_time, location, venue, tag, category, genres, ${imgMarker("image")} FROM events`
  );
  const self = rows.find((r) => r.id === id);
  const genres = new Set(list(self?.genres).map((g) => g.toLowerCase()));
  const category = self ? eventCategory(self.category, self.tag) : null;
  const now = Date.now();

  const events = rows
    .filter((r) => r.id !== id)
    .map((r) => ({ r, t: { date: r.date, startTime: r.start_time ?? "", endDate: r.end_date ?? "", endTime: r.end_time ?? "" } }))
    .map((x) => ({
      ...x,
      score: list(x.r.genres).filter((g) => genres.has(g.toLowerCase())).length * 2 +
        (eventCategory(x.r.category, x.r.tag) === category ? 1 : 0),
    }))
    .sort((a, b) => {
      // Closest match first; on a tie, upcoming events (soonest first) come before past ones (most recent first).
      const pa = isEventPast(a.t, now), pb = isEventPast(b.t, now);
      if (a.score !== b.score) return b.score - a.score;
      if (pa !== pb) return pa ? 1 : -1;
      return pa ? eventStartMs(b.t) - eventStartMs(a.t) : eventStartMs(a.t) - eventStartMs(b.t);
    })
    .slice(0, 6)
    .map(({ r }) => ({ id: r.id, title: r.title, date: r.date, location: r.location, venue: r.venue, image: imgUrl("events", r.id, "image", r.image) }));

  return NextResponse.json(events, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
}
