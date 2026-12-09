import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../lib/db";
import { imgMarker } from "../../lib/select";
import { ensureSchema } from "../../lib/schema";
import { imgUrl, isInternalImg } from "../../lib/images";
import { requireAdmin, isAdminRequest } from "../../lib/auth";
import { hashPassword } from "../../lib/password";

// Swap stored base64 pictures for small /api/img/ URLs.
const mapOrg = (r: any) => ({
  ...r,
  logo: imgUrl("organizers", r.id, "logo", r.logo),
  banner: imgUrl("organizers", r.id, "banner", r.banner),
  verified: !!r.verified,
});

export async function GET(req: NextRequest) {
  await ensureSchema();
  const pool = getPool();
  // Note: `password` is deliberately never selected — credentials stay server-side.
  const [rows] = await pool.query<any[]>(
    `SELECT id, name, ${imgMarker("logo")}, description, ${imgMarker("banner")}, email, phone, username, verified, created_at AS createdAt, updated_at AS updatedAt FROM organizers ORDER BY id`
  );
  // The list is public, but login usernames are for admins only.
  const admin = isAdminRequest(req);
  const list = rows.map(mapOrg).map(({ username, ...org }) => (admin ? { ...org, username } : org));
  return NextResponse.json(list, {
    headers: { "Cache-Control": admin ? "no-store" : "public, max-age=30, stale-while-revalidate=300", Vary: "Authorization" },
  });
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  await ensureSchema();
  const pool = getPool();
  const { name, logo, description, banner, email, phone, username, password, verified } = await req.json();
  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });
  await pool.query(
    `INSERT INTO organizers (name, logo, description, banner, email, phone, username, password, verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       logo = IF(?, logo, VALUES(logo)), description = VALUES(description), banner = IF(?, banner, VALUES(banner)),
       email = VALUES(email), phone = VALUES(phone), username = IF(?, username, VALUES(username)),
       password = COALESCE(NULLIF(VALUES(password), ''), password),
       verified = IF(?, verified, VALUES(verified))`,
    [name, logo ?? null, description ?? null, banner ?? null, email ?? null, phone ?? null, username || null, password ? await hashPassword(String(password)) : null, verified ? 1 : 0,
      isInternalImg(logo) ? 1 : 0, isInternalImg(banner) ? 1 : 0, username === undefined ? 1 : 0, verified === undefined ? 1 : 0]
  );
  const [rows] = await pool.query<any[]>(
    `SELECT id, name, ${imgMarker("logo")}, description, ${imgMarker("banner")}, email, phone, username, verified, created_at AS createdAt, updated_at AS updatedAt FROM organizers WHERE name = ?`,
    [name]
  );
  return NextResponse.json(mapOrg(rows[0]), { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  await ensureSchema();
  const pool = getPool();
  const url = new URL(req.url);
  let name = url.searchParams.get("name");
  if (!name) {
    try { name = (await req.json()).name; } catch { /* ignore */ }
  }
  if (name) await pool.query("DELETE FROM organizers WHERE name = ?", [name]);
  return NextResponse.json({ ok: true });
}
