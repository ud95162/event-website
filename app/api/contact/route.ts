import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../lib/db";
import { ensureSchema } from "../../lib/schema";
import { isAdminRequest } from "../../lib/auth";
import { allowHit, clientIp } from "../../lib/rateLimit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\(?[0-9][0-9\s\-()]{5,24}$/;   // digits with optional +, spaces, dashes, brackets

// Public: the About page "Get in touch" form.
export async function POST(req: NextRequest) {
  await ensureSchema();
  const body = await req.json().catch(() => ({}));

  // Hidden "company" field — real visitors never fill it, bots do. Pretend success.
  if (typeof body.company === "string" && body.company.trim()) return NextResponse.json({ ok: true }, { status: 201 });

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const subject = String(body.subject ?? "").trim();
  const message = String(body.message ?? "").trim();

  if (!name || !subject || !message) return NextResponse.json({ error: "Please fill in all the fields." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (!PHONE_RE.test(phone)) return NextResponse.json({ error: "Please enter a valid contact number." }, { status: 400 });
  if (name.length > 120 || email.length > 255 || subject.length > 200 || message.length > 5000) {
    return NextResponse.json({ error: "Your message is too long." }, { status: 400 });
  }

  // At most 5 messages per address per 10 minutes (the address comes from nginx; a faked header is ignored).
  if (!allowHit("contact", clientIp(req), 5, 10 * 60 * 1000)) return NextResponse.json({ error: "Too many messages — please try again in a few minutes." }, { status: 429 });

  await getPool().query(
    "INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)",
    [name, email, phone, subject, message]
  );
  return NextResponse.json({ ok: true }, { status: 201 });
}

// Admin: list messages, newest first.
export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureSchema();
  const [rows] = await getPool().query<any[]>(
    "SELECT id, name, email, phone, subject, message, is_read AS isRead, created_at AS createdAt FROM contact_messages ORDER BY id DESC LIMIT 500"
  );
  return NextResponse.json(rows.map((r) => ({ ...r, isRead: !!r.isRead })), { headers: { "Cache-Control": "no-store" } });
}
