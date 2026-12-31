import { NextRequest, NextResponse } from "next/server";
import { loadOrganizers, loadTalent, readFilter, report, reportAuth, rowsOf } from "../../../lib/analyticsReport";

// Names for the page's second dropdown (admin only). Query: type = events | organizers | talent.
export async function GET(req: NextRequest) {
  const auth = reportAuth(req, true);
  if (auth instanceof NextResponse) return auth;
  const { type } = readFilter(req);

  let options: { value: string; label: string }[] = [];
  if (type === "events") {
    options = (await rowsOf("SELECT id, title FROM events")).map((e) => ({ value: String(e.id), label: e.title || "Untitled" }));
  } else if (type !== "all") {
    const people = type === "organizers" ? await loadOrganizers() : await loadTalent();
    options = [...new Set(people.map((p) => p.name).filter(Boolean))].map((n) => ({ value: n, label: n }));
  }
  return report(options.sort((a, b) => a.label.localeCompare(b.label)));
}
