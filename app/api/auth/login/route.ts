import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../lib/db";
import { ensureSchema } from "../../../lib/schema";
import { signAdminToken, signOrganizerToken } from "../../../lib/auth";
import { hashPassword, isPlainText, verifyPassword } from "../../../lib/password";
import { allowAttempt, clientIp, forgiveAttempt, TOO_MANY } from "../../../lib/rateLimit";

// The admin account comes from ADMIN_USERNAME / ADMIN_PASSWORD (organizers authenticate against
// the DB below). With no ADMIN_PASSWORD set, admin sign-in is switched off.

// POST { username, password } -> { username, role, orgName? } or 401.
export async function POST(req: NextRequest) {
  await ensureSchema();
  const { username, password } = await req.json().catch(() => ({}));
  if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
    return NextResponse.json({ error: "Missing credentials" }, { status: 400 });
  }

  const attempt = `login:${clientIp(req)}`;
  if (!allowAttempt(attempt)) return NextResponse.json({ error: TOO_MANY }, { status: 429 });

  const adminName = process.env.ADMIN_USERNAME || "admin";
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminPassword && username === adminName && password === adminPassword) {
    forgiveAttempt(attempt);
    return NextResponse.json({ username: adminName, role: "admin", token: signAdminToken(adminName) });
  }

  const pool = getPool();
  const [rows] = await pool.query<any[]>("SELECT id, name, password FROM organizers WHERE username = ?", [username]);
  for (const org of rows) {
    if (!(await verifyPassword(password, org.password))) continue;
    // Saved before hashing: replace it now that we know it.
    if (isPlainText(org.password)) {
      await pool.query("UPDATE organizers SET password = ? WHERE id = ?", [await hashPassword(password), org.id]);
    }
    forgiveAttempt(attempt);
    return NextResponse.json({ username, role: "organizer", orgName: org.name, token: signOrganizerToken(username, org.id) });
  }

  return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
}
