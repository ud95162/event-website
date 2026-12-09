"use client";

// Everything below the profile card: appearances, booking, suggestions and the talent promo.
import Link from "next/link";
import type { Artist, BandMember } from "../../../data/artists";
import type { Event } from "../../../data/events";
import { artistSlug, eventSlug } from "../../../lib/slug";
import { thumb } from "../../../lib/images";
import { dateParts, venueText } from "../../../events/[slug]/parts/format";
import { ArrowIcon, CalendarIcon, CheckIcon, ClockIcon, PinIcon, StarIcon } from "../../../events/[slug]/parts/icons";
import { enquiryLink, eventLine, nameOf, type Voice } from "./shared";

const Head = ({ n, label, title, children }: { n: string; label: string; title: React.ReactNode; children?: React.ReactNode }) => (
  <div className="shead">
    <div>
      <div className="idx rv"><b>{n}</b>{label}</div>
      <h2 className="h2 rv">{title}</h2>
    </div>
    {children}
  </div>
);

const More = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link className="btn link rv" href={href}><span>{children}</span> <ArrowIcon size={14} /></Link>
);

const initials = (name: string) => name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

/** A small event row: picture, date, title. */
function EventRow({ ev }: { ev: Event }) {
  const d = dateParts(ev.date);
  return (
    <Link className="ev3 rv" href={`/events/${eventSlug(ev)}`}>
      <span className="th">{ev.image && <img src={thumb(ev.image, 160)} alt="" loading="lazy" />}</span>
      <span className="dt">{d && <><b>{d.d}</b><small>{d.mon.toUpperCase()}</small></>}</span>
      <span className="tx"><b>{ev.title}</b><small>{[d?.dow, venueText(ev).short].filter(Boolean).join(" · ")}</small></span>
    </Link>
  );
}

/* ── Band members (bands only) ──────────────────────────────────────── */
export function Band({ n, members }: { n: string; members: BandMember[] }) {
  return (
    <section className="sec">
      <Head n={n} label="The band" title={<>{members.length} member{members.length === 1 ? "" : "s"} <span className="soft">on stage</span></>} />
      <div className="tgrid">
        {members.map((m, i) => (
          <div className="tc3 rv" key={i} title={m.bio || undefined}>
            <span className={`pic ${m.image ? "" : "mono"}`}>{m.image ? <img src={m.image} alt={m.name} loading="lazy" /> : <span>{initials(m.name || "?")}</span>}</span>
            <b>{m.name}</b>
            <small>{m.instrument}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Upcoming appearances ───────────────────────────────────────────── */
export function Appearances({ n, artist, words, upcoming, past, artists, following, onFollow }: {
  n: string; artist: Artist; words: Voice; upcoming: Event[]; past: Event[]; artists: Artist[]; following: boolean; onFollow: () => void;
}) {
  const mine = [artist.stageName, artist.name].filter(Boolean) as string[];
  const card = (ev: Event) => {
    const d = dateParts(ev.date);
    const tag = mine.map(name => ev.details?.lineupLabels?.[name]?.trim()).find(Boolean) || ev.tag;
    const others = ev.lineup.filter(name => !mine.includes(name));
    const faces = others.slice(0, 3).map(name => ({ name, image: artists.find(a => nameOf(a) === name)?.image }));
    return (
      <Link className="gcard rv" key={ev.id} href={`/events/${eventSlug(ev)}`}>
        <div className="im">{ev.image && <img src={thumb(ev.image, 640)} alt="" loading="lazy" />}</div>
        <div className="bd">
          {tag && <span className="tag">{tag}</span>}
          <h3>{ev.title}</h3>
          <div className="gmeta">
            <span><CalendarIcon size={13} />{d ? `${d.dow} ${d.d} ${d.mon} ${d.y}` : ev.date}</span>
            {ev.startTime && <span><ClockIcon size={13} />{ev.startTime}{ev.endTime ? ` → ${ev.endTime}` : ""}</span>}
            <span><PinIcon size={13} />{venueText(ev).short}</span>
          </div>
          {others.length > 0 && (
            <div className="with">
              <span className="av">{faces.map(f => <span key={f.name}>{f.image ? <img src={thumb(f.image, 96)} alt="" /> : <em>{initials(f.name)}</em>}</span>)}</span>
              With {others.slice(0, 3).join(", ")}{others.length > 3 ? ` +${others.length - 3} more` : ""}
            </div>
          )}
          <span className="btn link"><span>{words.view} &amp; tickets</span> <ArrowIcon size={14} /></span>
        </div>
      </Link>
    );
  };

  return (
    <section className="sec" id="stage2">
      <Head n={n} label="On stage" title={<>Upcoming <span className="soft">{words.upcoming}</span></>}>
        <More href="/events">All events</More>
      </Head>
      <div className={`gig ${upcoming.length > 1 ? "gig4" : ""} ${upcoming.length ? "" : "solo"}`}>
        {upcoming.map(card)}
        {upcoming.length < 2 && (
          <div className="notify rv">
            <span className="k9">{upcoming.length ? "More dates" : "No dates yet"}</span>
            <b>Be first to know when {words.short} announces new {words.speaker ? "talks and workshops" : "shows"}.</b>
            <p>Follow, and check back here for the next date.</p>
            <button type="button" className="btn" onClick={onFollow}>{following ? `Following ${words.short}` : `Follow ${words.short}`}</button>
          </div>
        )}
      </div>
      {past.length > 0 && (
        <div className="pasts">
          <span className="k9">Past appearances</span>
          <div className="evg">{past.slice(0, 6).map(ev => <EventRow key={ev.id} ev={ev} />)}</div>
        </div>
      )}
    </section>
  );
}

/* ── Booking at a glance ────────────────────────────────────────────── */
const TILE_ICONS = [
  "M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3M5 11a7 7 0 0 0 14 0M12 18v4",
  "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2",
  "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c2.5 2.5 2.5 15.5 0 18M12 3c-2.5 2.5-2.5 15.5 0 18",
  "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6",
];

export function Booking({ n, artist, words }: { n: string; artist: Artist; words: Voice }) {
  const tiles = words.tiles
    .map((label, i) => ({ label, i, ...(artist.details?.booking?.[i] ?? { value: "", note: "" }) }))
    .filter(t => t.value?.trim());
  const enquiry = enquiryLink(artist);
  const kit = artist.details?.pressKitUrl?.trim();
  return (
    <section className="sec" id="booking">
      <Head n={n} label="For organizers" title={<>{words.booking} <span className="soft">at a glance.</span></>} />
      <div className={`bk ${tiles.length ? "" : "solo"}`}>
        {tiles.length > 0 && (
          <div className="bgrid">
            {tiles.map(t => (
              <div className="bt rv" key={t.label}>
                <small>{t.label}</small>
                <svg className="ic" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d={TILE_ICONS[t.i]} /></svg>
                <div><b>{t.value}</b>{t.note && <em>{t.note}</em>}</div>
              </div>
            ))}
          </div>
        )}
        <div className="enq rv">
          <div>
            <span className="k9">{words.enquiry}</span>
            <h3>{words.wantAt} <span className="soft">{words.wantWhere}</span></h3>
            <p>Send an enquiry and {enquiry.direct ? "it goes straight to the right team." : "we’ll pass it on to the right team."}</p>
          </div>
          <ul>
            <li><CheckIcon size={14} />{enquiry.direct ? "Goes directly to their booking contact" : "Our team passes it on to them"}</li>
            <li><CheckIcon size={14} />{words.include}</li>
            <li><CheckIcon size={14} />No fees from DiscoverEvents.lk</li>
          </ul>
          <div className="btns">
            <a className="btn primary" href={enquiry.href}>Send enquiry <ArrowIcon /></a>
            {kit && <a className="btn" href={kit} target="_blank" rel="noopener noreferrer">{words.kit}</a>}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Suggestions: a different arrangement for speakers ──────────────── */
function Face({ a, className }: { a: Artist; className: string }) {
  return (
    <Link className={`${className} rv`} href={`/artists/${artistSlug(a)}`}>
      <span className={`pic ${a.image ? "" : "mono"}`}>{a.image ? <img src={thumb(a.image, 240)} alt={nameOf(a)} loading="lazy" /> : <span>{initials(nameOf(a))}</span>}</span>
      <b>{nameOf(a)}</b>
      <small>{a.role}</small>
    </Link>
  );
}

export function Suggested({ n, words, talent, events }: { n: string; words: Voice; talent: Artist[]; events: Event[] }) {
  if (words.speaker) {
    return (
      <section className="sec" id="similar">
        <Head n={n} label="You might also like" title={<>Fans of {words.short} <span className="soft">may also like</span></>} />
        <div className="ml">
          {talent.length > 0 && (
            <div className="mlb">
              <div className="mlh"><span className="k9">Similar speakers &amp; experts</span><More href="/artists">All talent</More></div>
              <div className="avs">{talent.map(a => <Face key={a.id} a={a} className="av2" />)}</div>
            </div>
          )}
          {events.length > 0 && (
            <div className="mlb">
              <div className="mlh"><span className="k9">Upcoming events</span><More href="/events">All events</More></div>
              <div className="evg">{events.map(ev => <EventRow key={ev.id} ev={ev} />)}</div>
            </div>
          )}
        </div>
      </section>
    );
  }
  return (
    <section className="sec" id="similar">
      <div className="disc">
        {talent.length > 0 && (
          <>
            <Head n={n} label="You might also like" title="Talent to discover"><More href="/artists">All talent</More></Head>
            <div className="tgrid">{talent.map(a => <Face key={a.id} a={a} className="tc3" />)}</div>
          </>
        )}
        {events.length > 0 && (
          <>
            {talent.length > 0
              ? <div className="shead2"><h2 className="rv">Events with similar talent</h2><More href="/events">All events</More></div>
              : <Head n={n} label="You might also like" title="Events with similar talent"><More href="/events">All events</More></Head>}
            <div className="egrid">
              {events.map(ev => {
                const d = dateParts(ev.date);
                return (
                  <Link className="ec4 rv" key={ev.id} href={`/events/${eventSlug(ev)}`}>
                    <span className="im">{ev.image && <img src={thumb(ev.image, 480)} alt="" loading="lazy" />}{d && <span className="dt"><b>{d.d}</b><small>{d.mon.toUpperCase()}</small></span>}</span>
                    <b>{ev.title}</b>
                    <small>{eventLine(ev)}</small>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/* ── For talent ─────────────────────────────────────────────────────── */
export function Promo({ n }: { n: string }) {
  return (
    <section className="sec" id="join">
      <div className="promo rv">
        <div className="ph2">
          <div className="idx"><b>{n}</b>For talent</div>
          <h2>Your talent deserves <span className="soft">to be found.</span></h2>
        </div>
        <div className="pcx">
          <span className="k9">Get your profile</span>
          <h3>Are you a performer, creator or expert?</h3>
          <p>Get a dedicated home where audiences and organizers can find, follow and book you. Your basic profile is free.</p>
          <ul className="ticks">
            <li><CheckIcon size={14} />Free basic profile</li>
            <li><CheckIcon size={14} />Listed in every event you appear at</li>
            <li><CheckIcon size={14} />Discoverable by organizers</li>
          </ul>
          <Link className="btn primary" href="/about#get-in-touch">Apply for a profile <ArrowIcon /></Link>
        </div>
        <div className="pcx">
          <span className="badge"><StarIcon />Premium boost</span>
          <h3>Want more prominence?</h3>
          <p>Stand out with a featured spot and promotion across our channels, so more fans and organizers see your work.</p>
          <div className="chipx">
            {["Featured talent", "SEO", "WhatsApp community", "Email newsletter", "Instagram", "Facebook", "TikTok", "LinkedIn"].map(c => <span key={c}>{c}</span>)}
          </div>
          <Link className="btn" href="/about#get-in-touch">See boost options <ArrowIcon /></Link>
        </div>
      </div>
    </section>
  );
}
