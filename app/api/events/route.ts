import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../lib/db";
import { cols } from "../../lib/select";
import { ensureSchema } from "../../lib/schema";
import { mapEventRow } from "../../lib/mappers";
import { requireAdmin } from "../../lib/auth";
import { FREE_EVENT_LIMIT, countEvents, eventLimitReached, organizerFrom, withOrganizerLock } from "../../lib/organizerRules";

export async function GET() {
  await ensureSchema();
  const pool = getPool();
  const [rows] = await pool.query<any[]>(`SELECT ${await cols("events")} FROM events ORDER BY id`);
  // Cache so repeat visits reuse the (image-heavy) response instantly; SWR keeps it fresh.
  return NextResponse.json(rows.map(mapEventRow), {
    headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=300" },
  });
}

// Admins add any event. A signed-in organizer adds events under their own name; without
// verification they are limited to FREE_EVENT_LIMIT.
export async function POST(req: NextRequest) {
  await ensureSchema();
  const org = await organizerFrom(req);
  if (!org) {
    const denied = requireAdmin(req);
    if (denied) return denied;
  }
  const pool = getPool();
  const e = await req.json();
  // One organizer's requests take turns, so the limit can't be passed by sending several at once.
  const save = async () => {
    if (org) {
      if (!org.verified && (await countEvents(org.name)) >= FREE_EVENT_LIMIT) return eventLimitReached();
      // Promotion settings stay with the admin.
      Object.assign(e, { organizer: org.name, featured: false, popup: false, sponsored: false, badge: null });
    }
    const [result] = await pool.query<any>(
      `INSERT INTO events
         (tag, title, date, location, price, image, badge, lat, lon, description, venue, organizer, lineup, genres, tickets, status,
          start_time, end_date, end_time, age_restriction, capacity, venue_type, co_organizers, video_trailer, external_link, links, featured, popup, sponsored, category, details)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        e.tag, e.title, e.date, e.location, e.price, e.image, e.badge ?? null,
        e.lat, e.lon, e.description, e.venue, e.organizer,
        JSON.stringify(e.lineup ?? []), JSON.stringify(e.genres ?? []), JSON.stringify(e.tickets ?? []), e.status ?? null,
        e.startTime ?? null, e.endDate ?? null, e.endTime ?? null, e.ageRestriction ?? null,
        e.capacity ?? null, e.venueType ?? null, JSON.stringify(e.coOrganizers ?? []),
        e.videoTrailer ?? null, e.externalLink ?? null, JSON.stringify(e.links ?? {}), e.featured ? 1 : 0, e.popup ? 1 : 0, e.sponsored ? 1 : 0, e.category || null, JSON.stringify(e.details ?? {}),
      ]
    );
    // Backstop if the app ever runs as several processes: count again once saved.
    if (org && !org.verified && (await countEvents(org.name)) > FREE_EVENT_LIMIT) {
      await pool.query("DELETE FROM events WHERE id = ?", [result.insertId]);
      return eventLimitReached();
    }
    const [rows] = await pool.query<any[]>(`SELECT ${await cols("events")} FROM events WHERE id = ?`, [result.insertId]);
    return NextResponse.json(mapEventRow(rows[0]), { status: 201 });
  };
  return org ? withOrganizerLock(org.name, save) : save();
}
