import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../lib/db";
import { imgMarker } from "../../../lib/select";
import { ensureSchema } from "../../../lib/schema";
import { imgUrl, keepImg, keepImgParams } from "../../../lib/images";
import { requireAdmin } from "../../../lib/auth";
import { hashPassword } from "../../../lib/password";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  await ensureSchema();
  const { id } = await params;
  const pool = getPool();
  const { name, logo, description, banner, email, phone, username, password, verified } = await req.json();
  // Only overwrite the password when a new non-empty one is supplied.
  await pool.query(
    `UPDATE organizers SET name = ?, ${keepImg("logo")}, description = ?, ${keepImg("banner")}, email = ?, phone = ?, username = IF(?, username, ?),
       password = COALESCE(NULLIF(?, ''), password), verified = COALESCE(?, verified) WHERE id = ?`,
    [name, ...keepImgParams(logo), description ?? null, ...keepImgParams(banner), email ?? null, phone ?? null, username === undefined ? 1 : 0, username || null, password ? await hashPassword(String(password)) : null, verified === undefined ? null : verified ? 1 : 0, id]
  );
  const [rows] = await pool.query<any[]>(
    `SELECT id, name, ${imgMarker("logo")}, description, ${imgMarker("banner")}, email, phone, username, verified, created_at AS createdAt, updated_at AS updatedAt FROM organizers WHERE id = ?`,
    [id]
  );
  if (rows.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const r = rows[0];
  return NextResponse.json({ ...r, verified: !!r.verified, logo: imgUrl("organizers", r.id, "logo", r.logo), banner: imgUrl("organizers", r.id, "banner", r.banner) });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  await ensureSchema();
  const { id } = await params;
  const pool = getPool();
  await pool.query("DELETE FROM organizers WHERE id = ?", [id]);
  return NextResponse.json({ ok: true });
}
