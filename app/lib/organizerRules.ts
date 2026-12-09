import { NextResponse } from "next/server";
import { getPool } from "./db";
import { getAuth } from "./auth";

/** Unverified organizers can have this many events under their name; verified ones have no limit. */
export const FREE_EVENT_LIMIT = 5;

export const EVENT_LIMIT_MESSAGE =
  `Organizers who are not verified can publish up to ${FREE_EVENT_LIMIT} events. Contact the DiscoverEvents.lk team to get verified and publish more.`;

export const eventLimitReached = () =>
  NextResponse.json({ error: EVENT_LIMIT_MESSAGE, code: "event_limit" }, { status: 403 });

export type SignedInOrganizer = { id: number; name: string; verified: boolean };

/** The signed-in organizer as they are now (a rename or verification after sign-in counts), or null. */
export async function organizerFrom(req: Request): Promise<SignedInOrganizer | null> {
  const auth = getAuth(req);
  if (auth?.role !== "organizer") return null;
  const [rows] = await getPool().query<any[]>("SELECT id, name, verified FROM organizers WHERE id = ?", [auth.oid]);
  return rows[0] ? { id: rows[0].id, name: rows[0].name, verified: !!rows[0].verified } : null;
}

/** How many events are published under this organizer's name. */
export async function countEvents(organizerName: string): Promise<number> {
  const [rows] = await getPool().query<any[]>("SELECT COUNT(*) AS n FROM events WHERE organizer = ?", [organizerName]);
  return Number(rows[0]?.n ?? 0);
}

/**
 * Organizers may change only events listed under their own name, and never the admin-only
 * settings (featured, popup, sponsored, badge). Returns the existing row's values to keep,
 * or null when the event isn't theirs.
 */
export async function ownedEvent(id: string | number, organizerName: string) {
  const [rows] = await getPool().query<any[]>("SELECT organizer, featured, popup, sponsored, badge FROM events WHERE id = ?", [id]);
  const row = rows[0];
  return row && row.organizer === organizerName ? row : null;
}

// Runs one job at a time per organizer. The app runs as a single process, so this is enough to
// stop several simultaneous requests from each seeing room under the limit.
const queues = new Map<string, Promise<unknown>>();
export function withOrganizerLock<T>(organizerName: string, job: () => Promise<T>): Promise<T> {
  const run = (queues.get(organizerName) ?? Promise.resolve()).then(job, job);
  const tail = run.catch(() => {});
  queues.set(organizerName, tail);
  tail.then(() => { if (queues.get(organizerName) === tail) queues.delete(organizerName); });
  return run;
}
