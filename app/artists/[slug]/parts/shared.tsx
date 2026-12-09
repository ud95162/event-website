import type { Artist } from "../../../data/artists";
import type { Event } from "../../../data/events";
import { talentCategory } from "../../../lib/talent";
import { dateParts, venueText } from "../../../events/[slug]/parts/format";

export const nameOf = (a: Artist) => a.stageName || a.name;

/** Everything that differs between a speaker's page and a performer's page. */
export function voice(artist: Artist) {
  const category = talentCategory(artist.role);
  const speaker = category === "Speakers & Experts";
  const dj = !speaker && (!!artist.isDJ || /\bdj\b|producer/i.test(artist.role));
  const music = category === "Music Artists";
  const full = nameOf(artist);
  // "Want Ravi at your event?" reads better than the full name; keep band and stage names whole.
  const short = artist.artistType === "band" || /^(the|dj|mc)\s/i.test(full) ? full : full.split(" ")[0];
  return {
    category, speaker, dj, short,
    next: speaker ? "Next talk" : "Next on stage",
    view: speaker ? "View talk" : "View event",
    upcoming: speaker ? "talks" : "appearances",
    booking: speaker ? "Speaking" : "Booking",
    enquiry: speaker ? "Speaking enquiry" : "Booking enquiry",
    wantAt: speaker ? `Want ${short} at` : `Want ${short} on`,
    wantWhere: speaker || !music ? "your event?" : "your lineup?",
    include: speaker ? "Include date, audience size and topic" : "Include date, city and venue",
    kit: speaker ? "Download speaker kit" : "Download press kit",
    tiles: speaker
      ? ["Formats", "Talk length", "Audience size", "Best for"]
      : ["Performs as", "Set length", "Availability", "Bookings via"],
  };
}
export type Voice = ReturnType<typeof voice>;

/** "Sat · 18:00 · Port City, Colombo" */
export function eventLine(ev: Event): string {
  return [dateParts(ev.date)?.dow, ev.startTime, venueText(ev).short].filter(Boolean).join(" · ");
}

/** Where an enquiry goes: the talent's own booking contact if there is one, else our contact form. */
export function enquiryLink(artist: Artist): { href: string; direct: boolean } {
  const legacy = artist.bookingContact ?? "";
  const email = artist.bookingEmail || (legacy.includes("@") ? legacy : "");
  const phone = artist.bookingPhone || (legacy && !legacy.includes("@") ? legacy : "");
  if (email) {
    const subject = `Booking enquiry: ${nameOf(artist)}`;
    const body = "Event date:\nCity:\nVenue:\nDetails:\n";
    return { href: `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, direct: true };
  }
  if (phone) return { href: `tel:${phone.replace(/[^\d+]/g, "")}`, direct: true };
  return { href: "/about#get-in-touch", direct: false };
}

export function socialsOf(artist: Artist): { platform: string; url: string }[] {
  const listed = artist.socialLinks?.length
    ? artist.socialLinks
    : [
        { platform: "Instagram", url: artist.instagramUrl ?? "" },
        { platform: "TikTok", url: artist.tiktokUrl ?? "" },
        { platform: "YouTube", url: artist.youtubeUrl ?? "" },
      ];
  return [
    ...listed,
    { platform: "Spotify", url: artist.spotifyUrl ?? "" },
    { platform: "SoundCloud", url: artist.soundcloudUrl ?? "" },
    { platform: "Beatport", url: artist.beatportUrl ?? "" },
  ].filter(s => s.url?.trim());
}
