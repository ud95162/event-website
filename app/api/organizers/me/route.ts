import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../lib/db";
import { ensureSchema } from "../../../lib/schema";
import { getAuth } from "../../../lib/auth";
import { imgUrl, keepImg, keepImgParams } from "../../../lib/images";
import { imgMarker } from "../../../lib/select";
import { FREE_EVENT_LIMIT, countEvents } from "../../../lib/organizerRules";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SELECT = `SELECT id, name, ${imgMarker("logo")}, description, ${imgMarker("banner")}, email, phone, username, verified, created_at AS createdAt, updated_at AS updatedAt FROM organizers WHERE id = ?`;
// `eventLimit` is null when there is no limit.
const mapOrg = async (r: any) => ({
  ...r,
  verified: !!r.verified,
  eventCount: await countEvents(r.name),
  eventLimit: r.verified ? null : FREE_EVENT_LIMIT,
  logo: imgUrl("organizers", r.id, "logo", r.logo),
  banner: imgUrl("organizers", r.id, "banner", r.banner),
});

// The signed-in organizer's own record. Identity comes from the signed token (organizer id),
// not from a name sent by the browser, so a renamed organizer or a stale session can't mismatch.
async function currentOrganizer(req: NextRequest) {
  const auth = getAuth(req);
  if (!auth || auth.role !== "organizer" || !auth.oid) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const [rows] = await getPool().query<any[]>(SELECT, [auth.oid]);
  if (rows.length === 0) return { error: NextResponse.json({ error: "Organizer not found" }, { status: 404 }) };
  return { id: auth.oid, row: rows[0] };
}

export async function GET(req: NextRequest) {
  await ensureSchema();
  const cur = await currentOrganizer(req);
  if (cur.error) return cur.error;
  return NextResponse.json(await mapOrg(cur.row), { headers: { "Cache-Control": "no-store" } });
}

// Organizers may change their own logo, banner and description; email and phone only once they
// are verified. Name and username stay under the admin's control.
export async function PUT(req: NextRequest) {
  await ensureSchema();
  const cur = await currentOrganizer(req);
  if (cur.error) return cur.error;

  const b = await req.json().catch(() => ({}));
  const description = b.description ? String(b.description).slice(0, 4000) : null;
  let email = b.email ? String(b.email).trim() : null;
  let phone = b.phone ? String(b.phone).trim() : null;
  if (!cur.row.verified) {
    const same = (a: string | null, saved: unknown) => (a ?? "") === String(saved ?? "").trim();
    if (!same(email, cur.row.email) || !same(phone, cur.row.phone)) {
      return NextResponse.json({ error: "Only verified organizers can change their email and phone number." }, { status: 403 });
    }
    email = cur.row.email ?? null;
    phone = cur.row.phone ?? null;
  }
  if (email && (!EMAIL_RE.test(email) || email.length > 255)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (phone && phone.length > 50) return NextResponse.json({ error: "Phone number is too long." }, { status: 400 });

  await getPool().query(
    `UPDATE organizers SET ${keepImg("logo")}, ${keepImg("banner")}, description = ?, email = ?, phone = ? WHERE id = ?`,
    [...keepImgParams(b.logo), ...keepImgParams(b.banner), description, email, phone, cur.id]
  );
  const [rows] = await getPool().query<any[]>(SELECT, [cur.id]);
  return NextResponse.json(await mapOrg(rows[0]));
}
