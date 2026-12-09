import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../lib/db";
import { selectBanners } from "../../../lib/banners";
import { ensureSchema } from "../../../lib/schema";
import { keepImg, keepImgParams } from "../../../lib/images";
import { requireAdmin } from "../../../lib/auth";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  await ensureSchema();
  const { id } = await params;
  const pool = getPool();
  const { url, eventId, title, description, sponsored } = await req.json();
  await pool.query(
    `UPDATE banners SET ${keepImg("url")}, event_id = ?, title = ?, description = ?, sponsored = ? WHERE id = ?`,
    [...keepImgParams(url), eventId ?? null, title ?? null, description ?? null, sponsored ? 1 : 0, id]
  );
  const [banner] = await selectBanners(id);
  if (!banner) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(banner);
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
  await pool.query("DELETE FROM banners WHERE id = ?", [id]);
  return NextResponse.json({ ok: true });
}
