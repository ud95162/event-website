// Limits repeated wrong passwords: 10 per 15 minutes for each key (kept in this server process).
const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRIES = 10;
const tries = new Map<string, number[]>();

export const TOO_MANY = "Too many attempts. Please try again in 15 minutes.";

/** The visitor's address. nginx sets x-real-ip; the first x-forwarded-for entry can be faked. */
export const clientIp = (req: Request) =>
  req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";

/** Counts an attempt before it is checked, so parallel guesses can't slip through. False = blocked. */
export function allowAttempt(key: string): boolean {
  const now = Date.now();
  if (tries.size > 5000) {
    for (const [k, times] of tries) if (now - (times.at(-1) ?? 0) >= WINDOW_MS) tries.delete(k);
  }
  const recent = (tries.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  const allowed = recent.length < MAX_TRIES;
  if (allowed) recent.push(now);
  tries.set(key, recent);
  return allowed;
}

/** The password was right, so that attempt doesn't count. Earlier wrong ones still do. */
export const forgiveAttempt = (key: string) => { tries.get(key)?.pop(); };

/** A general per-visitor limit for public endpoints: at most `max` hits per `windowMs` for each bucket + key. False = blocked. */
const buckets = new Map<string, Map<string, number[]>>();
export function allowHit(bucket: string, key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  let hits = buckets.get(bucket);
  if (!hits) buckets.set(bucket, (hits = new Map()));
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (now - (times.at(-1) ?? 0) >= windowMs) hits.delete(k);
    if (hits.size > 5000) hits.clear();
  }
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const allowed = recent.length < max;
  if (allowed) recent.push(now);
  hits.set(key, recent);
  return allowed;
}

/** Remembers each visitor's own follow / interested choice, so one address can't add the same vote twice or remove votes it never cast. */
const votes = new Map<string, boolean>();
export function castVote(key: string, on: boolean): boolean {
  if (votes.size > 20000) votes.clear();
  if ((votes.get(key) ?? false) === on) return false;
  if (on) votes.set(key, true); else votes.delete(key);
  return true;
}
