// Date, time and text helpers for the event page.
import type { Event } from "../../../data/events";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n: number) => String(n).padStart(2, "0");

export function dateParts(value?: string) {
  const d = new Date(value ?? "");
  if (isNaN(d.getTime())) return null;
  return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate(), dd: pad(d.getDate()), mon: MON[d.getMonth()], dow: DOW[d.getDay()] };
}

const minutes = (t?: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** The instant (ms) of a wall-clock time in Sri Lanka (UTC+5:30), whatever the visitor's zone is. */
function lkTime(date: string | undefined, mins: number, addDays = 0): number | null {
  const p = dateParts(date);
  return p ? Date.UTC(p.y, p.m, p.d + addDays, 0, mins - 330) : null;
}

/** When the doors open, the show starts and it ends. An end time earlier than the start runs overnight. */
export function eventWindow(ev: Event) {
  const startMin = minutes(ev.startTime);
  const endMin = minutes(ev.endTime);
  const start = lkTime(ev.date, startMin ?? 0);
  if (start == null) return null;
  let end = lkTime(ev.endDate || ev.date, endMin ?? 23 * 60 + 59)!;
  if (end <= start) end = lkTime(ev.endDate || ev.date, endMin ?? 23 * 60 + 59, 1)!;
  const doorsMin = minutes(ev.details?.doorsOpen);
  const doors = doorsMin == null ? start : Math.min(start, lkTime(ev.date, doorsMin)!);
  return { start, end, doors };
}

export function timeCell(ev: Event): { main: string; sub: string } {
  if (!ev.startTime) return { main: "TBA", sub: "Time to be announced" };
  const w = eventWindow(ev);
  if (ev.endDate && ev.endDate !== ev.date) {
    const e = dateParts(ev.endDate);
    const overnight = w && w.end - w.start < 86400000;
    if (!overnight && e) return { main: `${ev.startTime} onwards`, sub: `Until ${e.dd} ${e.mon}` };
  }
  if (!ev.endTime || !w) return { main: `${ev.startTime} onwards`, sub: "Till late" };
  const hours = Math.round(((w.end - w.start) / 3600000) * 10) / 10;
  const sameDay = (minutes(ev.endTime) ?? 0) > (minutes(ev.startTime) ?? 0);
  return { main: `${ev.startTime} ${sameDay ? "–" : "→"} ${ev.endTime}`, sub: `${hours} hour${hours === 1 ? "" : "s"}` };
}

/** `location` may be just the city ("Colombo") or already "Place, City"; `venue` is the full address. */
export function venueText(ev: { venue?: string; location?: string }) {
  const location = (ev.location ?? "").trim();
  const venue = (ev.venue ?? "").trim();
  if (!venue) return { name: location || "Venue to be announced", short: location, address: "Sri Lanka" };
  const first = venue.split(",")[0].trim();
  if (location.includes(",")) return { name: location, short: location.split(",")[0].trim(), address: venue };
  const name = !location || first.toLowerCase().includes(location.toLowerCase()) ? first : `${first}, ${location}`;
  return { name, short: first, address: venue };
}

/** Splits the title into the two balanced lines of the headline. */
export function titleLines(title: string): string[] {
  const words = title.trim().split(/\s+/);
  if (words.length < 2 || title.length <= 12) return [title.trim()];
  let best: string[] = [title];
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (Math.max(pair[0].length, pair[1].length) < Math.max(...best.map(l => l.length))) best = pair;
  }
  return best;
}

export function priceParts(price: string): { currency: string; amount: string } {
  const p = (price ?? "").trim();
  const m = /^(?:LKR|Rs\.?)?\s*([\d,]+(?:\.\d+)?)(?:\s*\/[-=])?$/i.exec(p);
  return m ? { currency: "LKR", amount: m[1] } : { currency: "", amount: p };
}

/** The code printed under the barcode, e.g. "DE · 2026 · 1031 · YAGA". */
export function ticketCode(ev: Event) {
  const p = dateParts(ev.date);
  const word = (ev.title.match(/[A-Za-z0-9]{3,}/g) ?? []).find(w => w.toLowerCase() !== "the") ?? "EVENT";
  return ["DE", p?.y, p && `${pad(p.m + 1)}${pad(p.d)}`, word.slice(0, 8).toUpperCase()].filter(Boolean).join(" · ");
}

/** A calendar file (.ics) that any calendar app can open. */
export function calendarFile(ev: Event): string {
  const w = eventWindow(ev);
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
  const times: string[] = [];
  const p = dateParts(ev.date);
  if (w && ev.startTime) times.push(`DTSTART:${stamp(w.start)}`, `DTEND:${stamp(w.end)}`);
  else if (p) times.push(`DTSTART;VALUE=DATE:${p.y}${pad(p.m + 1)}${pad(p.d)}`);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DiscoverEvents.lk//EN", "BEGIN:VEVENT",
    `UID:event-${ev.id}@discoverevents.lk`, `DTSTAMP:${stamp(Date.now())}`, ...times,
    `SUMMARY:${esc(ev.title)}`, `LOCATION:${esc(venueText(ev).name)}`, "DESCRIPTION:Found on DiscoverEvents.lk",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}
