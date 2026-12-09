import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../lib/db";
import { ensureSchema } from "../../../lib/schema";
import { getAuth } from "../../../lib/auth";
import { hashPassword, verifyPassword } from "../../../lib/password";
import { allowAttempt, forgiveAttempt, TOO_MANY } from "../../../lib/rateLimit";

const MIN_LENGTH = 6;

// POST { currentPassword, newPassword } — lets the signed-in organizer change their own
// password. The current password is verified server-side before anything is written.
export async function POST(req: NextRequest) {
  const auth = getAuth(req);
  if (auth?.role !== "organizer") return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  await ensureSchema();
  const { currentPassword, newPassword } = await req.json().catch(() => ({}));

  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: "All fields are required." }, { status: 400 });
  }
  if (typeof newPassword !== "string" || newPassword.length < MIN_LENGTH) {
    return NextResponse.json({ error: `New password must be at least ${MIN_LENGTH} characters.` }, { status: 400 });
  }
  if (newPassword === currentPassword) {
    return NextResponse.json({ error: "New password must be different from the current one." }, { status: 400 });
  }

  const attempt = `password:${auth.oid}`;
  if (!allowAttempt(attempt)) return NextResponse.json({ error: TOO_MANY }, { status: 429 });

  const pool = getPool();
  const [rows] = await pool.query<any[]>("SELECT password FROM organizers WHERE id = ?", [auth.oid]);
  if (!(await verifyPassword(String(currentPassword), rows[0]?.password ?? null))) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
  }
  forgiveAttempt(attempt);

  await pool.query("UPDATE organizers SET password = ? WHERE id = ?", [await hashPassword(newPassword), auth.oid]);
  return NextResponse.json({ ok: true });
}
