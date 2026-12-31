import { NextRequest, NextResponse } from "next/server";
import { eventsInScope, paginate, readFilter, report, reportAuth, rowsOf } from "../../../lib/analyticsReport";
import { imgMarker } from "../../../lib/select";
import { imgUrl } from "../../../lib/images";

// One page of events by performance. Query: page, limit, q, type, item.
export async function GET(req: NextRequest) {
  const auth = reportAuth(req);
  if (auth instanceof NextResponse) return auth;
  const { rows, ...paging } = paginate(req, await eventsInScope(auth, readFilter(req)));

  // Pictures are looked up for this page's events only.
  const pics = rows.length ? await rowsOf(`SELECT id, ${imgMarker("image")} FROM events WHERE id IN (?)`, [rows.map((e) => e.id)]) : [];
  const picOf = new Map(pics.map((p) => [p.id, imgUrl("events", p.id, "image", p.image)]));
  return report({
    ...paging,
    rows: rows.map(({ id, title, organizer, views, clicks }) => ({ id, title, organizer, views, clicks, image: picOf.get(id) ?? null })),
  });
}
