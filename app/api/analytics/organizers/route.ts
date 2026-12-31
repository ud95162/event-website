import { NextRequest, NextResponse } from "next/server";
import { hit, loadOrganizers, paginate, readFilter, report, reportAuth, rollup } from "../../../lib/analyticsReport";

// One page of the per-organizer reach summary (admin only). Query: page, limit, q, type, item.
export async function GET(req: NextRequest) {
  const auth = reportAuth(req, true);
  if (auth instanceof NextResponse) return auth;
  const { q, type, item } = readFilter(req);
  const list = (await rollup(await loadOrganizers(), (ev) => ev.hosts))
    .filter((p) => (!q || hit(p.name, q)) && (type !== "organizers" || !item || p.name === item));
  return report(paginate(req, list));
}
