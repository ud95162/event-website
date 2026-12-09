"use client";

// Everything below the ticket: lineup, venue, good to know, organizer, suggestions and the organizer promo.
import { useEffect, useRef } from "react";
import Link from "next/link";
import type { Event } from "../../../data/events";
import type { Artist } from "../../../data/artists";
import type { Organizer } from "../../../context/AdminDataContext";
import { artistSlug, eventSlug, organizerSlug } from "../../../lib/slug";
import { thumb } from "../../../lib/images";
import { track } from "../../../lib/track";
import VenueMap from "./VenueMap";
import { dateParts, venueText } from "./format";
import { ArrowIcon, CheckIcon, ExternalIcon, StarIcon, VerifiedIcon } from "./icons";

export type PastEvent = { id: number; title: string; date: string; location: string; tag: string; image: string };
export type RelatedEvent = { id: number; title: string; date: string; location: string; venue: string; image: string };

// Photos behind the "Good to know" cards and the organizer promo (as supplied in the design; Wikimedia Commons).
const photo = (file: string, w = 700) => `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=${w}`;
const PHOTOS = {
  doors: photo("Bob_Beaman_Nightclub_Munich_1.jpg"),
  age: photo("Beach-Please-2022-crowd-main-stage-indoor-night.jpg"),
  reentry: photo("DJ_Tiesto_in_808_Nightclub%2C_progressive_trance_music%2C_waves_of_euphoria%2C_Bangkok%2C_Thailand.jpg"),
  dress: photo("Ultra_Music_Festival_20110326.jpg"),
  promo: photo("Awakenings%2C_Gashouder_Amsterdam_%28Ank_Kumar%29_12.jpg", 1600),
};

const Head = ({ n, label, title, children }: { n: string; label: string; title?: React.ReactNode; children?: React.ReactNode }) => (
  <div className="shead">
    <div>
      <div className="idx rv"><b>{n}</b>{label}</div>
      {title && <h2 className="rv">{title}</h2>}
    </div>
    {children}
  </div>
);

/* ── Lineup ─────────────────────────────────────────────────────────── */
export function Lineup({ n, event, artists }: { n: string; event: Event; artists: Artist[] }) {
  const performers = event.lineup.map(name => ({ name, artist: artists.find(a => (a.stageName || a.name) === name || a.name === name) }));
  return (
    <section className="blk" id="lineup">
      <Head n={n} label="Lineup" title={<>{performers.length} artist{performers.length === 1 ? "" : "s"} <span className="ac">on the bill</span></>}>
        <Link className="btn link" href="/artists"><span>Follow artists</span> <ArrowIcon size={14} /></Link>
      </Head>
      <div className={`lgrid2 rv-group ${performers.length <= 3 ? "few" : ""}`}>
        {performers.map(({ name, artist }) => {
          const label = event.details?.lineupLabels?.[name]?.trim();
          const body = (
            <>
              {artist?.image ? <img src={thumb(artist.image, 480)} alt={name} loading="lazy" /> : <span className="initial">{name.charAt(0)}</span>}
              {label && <span className="tag">{label.toUpperCase()}</span>}
              <div className="meta">
                {artist?.role && <small>{artist.role.toUpperCase()}</small>}
                <b>{artist ? artist.stageName || artist.name : name}</b>
                {artist && <em>View profile →</em>}
              </div>
            </>
          );
          return artist
            ? <Link className="art" key={name} href={`/artists/${artistSlug(artist)}`}>{body}</Link>
            : <div className="art" key={name}>{body}</div>;
        })}
      </div>
    </section>
  );
}

/* ── Venue + Good to know ───────────────────────────────────────────── */
type Card = { key: string; label: string; value: string; note: string; photo: string; icon: React.ReactNode };

function cards(event: Event): Card[] {
  const d = event.details ?? {};
  const out: Card[] = [];
  if (d.doorsOpen) {
    const [h, m] = d.doorsOpen.split(":").map(Number);
    out.push({
      key: "doors", label: "Doors open", value: d.doorsOpen, note: d.lastEntry ? `Last entry ${d.lastEntry}` : "Arrive early to skip the queue", photo: PHOTOS.doors,
      icon: (
        <svg className="clock" width="44" height="44" viewBox="0 0 44 44" style={{ "--hh": `${360 + (h % 12) * 30 + m / 2}deg`, "--mh": `${360 + m * 6}deg` } as React.CSSProperties}>
          <circle cx="22" cy="22" r="19" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="2" />
          <g stroke="currentColor" strokeOpacity=".35"><path d="M22 5v3M22 36v3M5 22h3M36 22h3" /></g>
          <line className="hh" x1="22" y1="22" x2="22" y2="12" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <line className="mh" x1="22" y1="22" x2="22" y2="8" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="22" cy="22" r="2.5" fill="var(--accent)" />
        </svg>
      ),
    });
  }
  const age = (event.ageRestriction ?? "").trim();
  if (age) {
    const all = /all/i.test(age);
    out.push({
      key: "age", label: "Age limit", value: age, note: all ? "Everyone is welcome" : "Bring a valid NIC or passport", photo: PHOTOS.age,
      icon: (
        <svg className="gring" width="44" height="44" viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="19" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2" />
          <circle className="rp" cx="22" cy="22" r="19" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" transform="rotate(-90 22 22)" />
          <text x="22" y="26.5" textAnchor="middle" fontSize={all ? 10 : 12} fontWeight="900" fill="#fff">{all ? "ALL" : "ID"}</text>
        </svg>
      ),
    });
  }
  if (d.reEntry) {
    const yes = d.reEntry === "yes";
    out.push({
      key: "reentry", label: "Re-entry", value: yes ? "Yes" : "No", note: d.reEntryNote || (yes ? "Re-entry is allowed" : "Once you’re out, you’re out"), photo: PHOTOS.reentry,
      icon: (
        <svg className="noent" width="44" height="44" viewBox="0 0 44 44" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {!yes && <path d="M10 22h20M24 15l7 7-7 7" stroke="#fff" strokeWidth="2.4" />}
          <circle cx="22" cy="22" r="19" stroke="currentColor" strokeOpacity=".25" strokeWidth="2" />
          {yes
            ? <path d="M15 23l4 4 8-10" stroke="var(--accent)" strokeWidth="3" />
            : <path className="slash" d="M9 35 35 9" stroke="var(--accent)" strokeWidth="3" />}
        </svg>
      ),
    });
  }
  if (d.dressCode) {
    out.push({
      key: "dress", label: "Dress code", value: d.dressCode, note: d.dressNote || "", photo: PHOTOS.dress,
      icon: (
        <svg className="shirt" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3a4 4 0 0 1-8 0z" />
        </svg>
      ),
    });
  }
  return out;
}

/** Lets the soft glow on a card follow the pointer. */
function glow(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget, r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - r.left}px`);
  el.style.setProperty("--my", `${e.clientY - r.top}px`);
}

export function VenueInfo({ venueNo, infoNo, event, distance }: { venueNo: string; infoNo: string; event: Event; distance: string }) {
  const venue = venueText(event);
  const info = cards(event);
  const pinned = !!(event.lat && event.lon);
  const target = pinned ? `${event.lat},${event.lon}` : venue.address === "Sri Lanka" ? venue.name : `${venue.name}, ${venue.address}`;
  const click = () => track("event", event.id, "link_click");
  return (
    <section className={`blk duo vg ${info.length ? "" : "solo"}`} id="venue">
      <div>
        <Head n={venueNo} label="Venue" />
        <div className="mapc rv">
          <VenueMap lat={event.lat} lon={event.lon} label={`Map showing ${venue.name}`} />
          <div className="mapov">
            <div className="vnm">
              <span className="k9">Venue</span>
              <b>{venue.name}</b>
              <small>{[venue.address, distance].filter(Boolean).join(" · ")}</small>
            </div>
            <div className="ma">
              <a className="pill pri" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}`} target="_blank" rel="noopener noreferrer" onClick={click}>
                Directions <ExternalIcon size={14} />
              </a>
              {pinned && (
                <a className="pill" href={`https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff%5Blatitude%5D=${event.lat}&dropoff%5Blongitude%5D=${event.lon}`} target="_blank" rel="noopener noreferrer" onClick={click}>
                  Get a ride
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
      {info.length > 0 && (
        <div>
          <Head n={infoNo} label="Good to know" />
          <div className="gtk2">
            {info.map((c, i) => (
              <div className="gk rv" key={c.key} data-n={`0${i + 1}`} onPointerMove={glow}>
                <img
                  className="gkbg" src={c.photo} alt="" loading="lazy" referrerPolicy="no-referrer"
                  // The photo fades in once it has loaded (it may already be loaded by the time this runs).
                  ref={el => { if (el?.complete && el.naturalWidth) el.classList.add("ok"); }}
                  onLoad={e => e.currentTarget.classList.add("ok")}
                  onError={e => { e.currentTarget.style.visibility = "hidden"; }}
                />
                <div className="gt"><small>{c.label}</small>{c.icon}</div>
                <b>{c.value}</b>
                {c.note && <em>{c.note}</em>}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* ── From the organizer ─────────────────────────────────────────────── */
export function PastEvents({ n, event, organizer, past, total, since }: {
  n: string; event: Event; organizer: Organizer; past: PastEvent[]; total: number; since: number | null;
}) {
  const L = event.links ?? {};
  const links = [
    ["Website", L.website], ["Instagram", L.instagram], ["Facebook", L.facebook], ["TikTok", L.tiktok], ["More info", event.externalLink],
  ].filter(([, url]) => url?.trim()) as [string, string][];
  const href = `/organizers/${organizerSlug(organizer)}`;
  return (
    <section className="blk" id="past">
      <Head n={n} label="From the organizer" title={<>{past.length ? "Past events by" : "Presented by"} <span className="ac">{organizer.name}</span></>}>
        <div className="pe-cred rv">
          {total > 0 && <span><b>{total}</b> event{total === 1 ? "" : "s"} listed</span>}
          {organizer.verified && <span><VerifiedIcon size={14} /> Verified organizer</span>}
          {since && <span>On DiscoverEvents.lk since {since}</span>}
          {links.map(([label, url]) => (
            <a key={label} href={url} target="_blank" rel="noopener noreferrer" onClick={() => track("event", event.id, "link_click")}>
              {label} <ExternalIcon size={12} />
            </a>
          ))}
        </div>
      </Head>
      <div className="pe-grid">
        {past.map((p, i) => {
          const d = dateParts(p.date);
          return (
            <Link className="pe rv" key={p.id} href={`/events/${eventSlug(p)}`} style={{ transitionDelay: `${i * 0.08}s` }}>
              <div className="im">
                <img src={thumb(p.image, 640) || undefined} alt={`${p.title} poster`} loading="lazy" />
                <span className="pst">Past event</span>
                {d && <span className="dt"><b>{d.dd}</b><small>{d.mon.toUpperCase()} {d.y}</small></span>}
              </div>
              <div className="pb"><h4>{p.title}</h4><p>{[p.tag, p.location].filter(Boolean).join(" · ")}</p></div>
            </Link>
          );
        })}
        <Link className="pe-more rv" href={href} style={{ transitionDelay: ".24s" }}>
          <span className="pp">{organizer.logo ? <img src={thumb(organizer.logo, 96)} alt="" /> : <em>{organizer.name.charAt(0)}</em>}</span>
          <b>View all events</b>
          <small>by {organizer.name}</small>
          <span className="go"><ArrowIcon size={18} /></span>
        </Link>
      </div>
    </section>
  );
}

/* ── You might also like ────────────────────────────────────────────── */
export function Suggested({ n, events, talent }: { n: string; events: RelatedEvent[]; talent: Artist[] }) {
  return (
    <section className="blk">
      {events.length > 0 && (
        <>
          <Head n={n} label="You might also like" title="More events like this">
            <Link className="btn link" href="/events"><span>All events</span> <ArrowIcon /></Link>
          </Head>
          <div className="rail">
            {events.map(e => {
              const d = dateParts(e.date);
              return (
                <Link className="sev rv" key={e.id} href={`/events/${eventSlug(e)}`}>
                  <div className="im">
                    <img src={thumb(e.image, 480) || undefined} alt={e.title} loading="lazy" />
                    {d && <span className="dt"><b>{d.d}</b><small>{d.mon.toUpperCase()}</small></span>}
                  </div>
                  <h4>{e.title}</h4>
                  <p>{[d?.dow, venueText(e).short].filter(Boolean).join(" · ")}</p>
                </Link>
              );
            })}
          </div>
        </>
      )}
      {talent.length > 0 && (
        <>
          <div className="shead sub">
            <div>
              {events.length === 0 && <div className="idx rv"><b>{n}</b>You might also like</div>}
              <h2 className="rv">Talent to discover</h2>
            </div>
            <Link className="btn link" href="/artists"><span>All talent</span> <ArrowIcon /></Link>
          </div>
          <div className="trail">
            {talent.map(t => (
              <Link className="stl rv" key={t.id} href={`/artists/${artistSlug(t)}`}>
                <div className="av"><img src={thumb(t.image, 240)} alt={t.name} loading="lazy" /></div>
                <b>{t.stageName || t.name}</b>
                <small>{t.role}</small>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/* ── For organizers ─────────────────────────────────────────────────── */
export function Promo({ n }: { n: string }) {
  const bg = useRef<HTMLImageElement>(null);
  useEffect(() => { const i = bg.current; if (i?.complete && !i.naturalWidth) i.style.visibility = "hidden"; }, []);
  return (
    <section className="blk">
      <div className="promo rv">
        <div className="pbg"><img ref={bg} src={PHOTOS.promo} alt="" loading="lazy" referrerPolicy="no-referrer" /></div>
        <div className="phead">
          <div className="idx"><b>{n}</b>For organizers</div>
          <h2>Your event deserves <span className="ac">a full house.</span></h2>
        </div>
        <div className="pcards">
          <div className="pc" onPointerMove={glow}>
            <span className="k9">List your event</span>
            <h3>Want to list your event?</h3>
            <p>Get in front of people across Sri Lanka looking for their next night out. Create your free organizer profile and list your first 2 events at no cost.</p>
            <ul className="ticks">
              <li><CheckIcon size={14} />Free organizer profile</li>
              <li><CheckIcon size={14} />First 2 events free</li>
              <li><CheckIcon size={14} />Listed in search, calendar &amp; roundups</li>
            </ul>
            <Link className="btn primary" href="/about#get-in-touch">List your event <ArrowIcon /></Link>
          </div>
          <div className="pc prem" onPointerMove={glow}>
            <span className="badge"><StarIcon />Premium boost</span>
            <h3>Want more prominence?</h3>
            <p>Give your event the extra push. We amplify it across search, WhatsApp, email and social so it reaches the right crowd, faster.</p>
            <div className="bchips">
              {["Featured placement", "SEO", "WhatsApp community", "Email newsletter", "Social ads", "Google Ads"].map(c => <span key={c}>{c}</span>)}
            </div>
            <Link className="btn ghost" href="/about#get-in-touch">See boost options <ArrowIcon /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
