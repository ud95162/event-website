import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../lib/db";
import { cols } from "../../../lib/select";
import { ensureSchema } from "../../../lib/schema";
import { mapEventRow } from "../../../lib/mappers";
import { keepImg, keepImgParams } from "../../../lib/images";
import { requireAdmin } from "../../../lib/auth";
import { organizerFrom, ownedEvent } from "../../../lib/organizerRules";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureSchema();
  const { id } = await params;
  const pool = getPool();
  const [rows] = await pool.query<any[]>(`SELECT ${await cols("events")} FROM events WHERE id = ?`, [id]);
  if (rows.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(mapEventRow(rows[0]), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureSchema();
  const org = await organizerFrom(req);
  if (!org) {
    const denied = requireAdmin(req);
    if (denied) return denied;
  }
  const { id } = await params;
  const pool = getPool();
  const e = await req.json();
  if (org) {
    const mine = await ownedEvent(id, org.name);
    if (!mine) return NextResponse.json({ error: "You can only change your own events." }, { status: 403 });
    // Keep the event under their name and the admin-only settings as they are.
    Object.assign(e, { organizer: org.name, featured: !!mine.featured, popup: !!mine.popup, sponsored: !!mine.sponsored, badge: mine.badge ?? null });
  }
  await pool.query(
    `UPDATE events SET
       tag=?, title=?, date=?, location=?, price=?, ${keepImg("image")}, badge=?, lat=?, lon=?,
       description=?, venue=?, organizer=?, lineup=?, genres=?, tickets=?, status=?,
       start_time=?, end_date=?, end_time=?, age_restriction=?, capacity=?, venue_type=?, co_organizers=?, video_trailer=?, external_link=?, links=?, featured=?, popup=?, sponsored=?, category=?, details=IF(?, details, ?)
     WHERE id=?`,
    [
      e.tag, e.title, e.date, e.location, e.price, ...keepImgParams(e.image), e.badge ?? null,
      e.lat, e.lon, e.description, e.venue, e.organizer,
      JSON.stringify(e.lineup ?? []), JSON.stringify(e.genres ?? []), JSON.stringify(e.tickets ?? []), e.status ?? null,
      e.startTime ?? null, e.endDate ?? null, e.endTime ?? null, e.ageRestriction ?? null,
      e.capacity ?? null, e.venueType ?? null, JSON.stringify(e.coOrganizers ?? []),
      e.videoTrailer ?? null, e.externalLink ?? null, JSON.stringify(e.links ?? {}), e.featured ? 1 : 0, e.popup ? 1 : 0, e.sponsored ? 1 : 0, e.category || null,
      e.details === undefined ? 1 : 0, JSON.stringify(e.details ?? {}), id,
    ]
  );
  const [rows] = await pool.query<any[]>(`SELECT ${await cols("events")} FROM events WHERE id = ?`, [id]);
  if (rows.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(mapEventRow(rows[0]));
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureSchema();
  const org = await organizerFrom(req);
  if (!org) {
    const denied = requireAdmin(req);
    if (denied) return denied;
  }
  const { id } = await params;
  const pool = getPool();
  if (org && !(await ownedEvent(id, org.name))) {
    return NextResponse.json({ error: "You can only delete your own events." }, { status: 403 });
  }
  await pool.query("DELETE FROM events WHERE id = ?", [id]);
  return NextResponse.json({ ok: true });
}
