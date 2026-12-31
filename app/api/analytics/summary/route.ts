import { NextRequest, NextResponse } from "next/server";
import { eventsInScope, hit, loadOrganizers, ownName, readFilter, report, reportAuth, rowsOf } from "../../../lib/analyticsReport";

// The numbers on the stat cards. Query: q, type, item (see readFilter).
export async function GET(req: NextRequest) {
  const auth = reportAuth(req);
  if (auth instanceof NextResponse) return auth;
  const filter = readFilter(req);
  const admin = auth.role === "admin";

  // Profile views are shown when the filter points at exactly one organizer.
  const organizerId = async (): Promise<number | null> => {
    if (!admin) return (await ownName(auth)) ? auth.oid ?? null : null;
    const { q, type, item } = filter;
    if (type === "organizers" && item) return (await loadOrganizers()).find((o) => o.name === item)?.id ?? null;
    if (!q || (type !== "all" && type !== "organizers")) return null;
    const hits = (await loadOrganizers()).filter((o) => hit(o.name, q));
    return hits.length === 1 ? hits[0].id : null;
  };
  const profileViews = async () => {
    const id = await organizerId();
    if (id === null) return null;
    const [r] = await rowsOf("SELECT count FROM analytics WHERE entity_type = 'organizer' AND entity_id = ? AND metric = 'view'", [id]);
    return Number(r?.count ?? 0);
  };
  // Everything on the site, whatever the filters say (admin only).
  const siteTotals = async () => {
    if (!admin) return null;
    const [r] = await rowsOf("SELECT (SELECT COUNT(*) FROM events) AS events, (SELECT COUNT(*) FROM artists) AS artists, (SELECT COUNT(*) FROM organizers) AS organizers");
    return { events: Number(r.events), artists: Number(r.artists), organizers: Number(r.organizers) };
  };

  const [events, profile, site] = await Promise.all([eventsInScope(auth, filter), profileViews(), siteTotals()]);
  return report({
    views: events.reduce((sum, e) => sum + e.views, 0),
    clicks: events.reduce((sum, e) => sum + e.clicks, 0),
    events: events.length,
    profileViews: profile,
    site,
  });
}
