"use client";

// "The Ticket": every core detail of the event on one object.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { statusColor, type Event } from "../../../data/events";
import { useAdminData, type Organizer } from "../../../context/AdminDataContext";
import { genreColor, genreChipStyle } from "../../../lib/genres";
import SponsoredTag from "../../../components/SponsoredTag";
import { organizerSlug } from "../../../lib/slug";
import { thumb } from "../../../lib/images";
import { track } from "../../../lib/track";
import Media from "./Media";
import { calendarFile, dateParts, eventWindow, priceParts, ticketCode, timeCell, titleLines, venueText } from "./format";
import { Barcode, CalendarAddIcon, CalendarIcon, ClockIcon, ExternalIcon, HeartIcon, HouseIcon, PinIcon, ShareIcon, ShieldIcon, VerifiedIcon } from "./icons";

type Phase = "soon" | "live" | "ended";

/** The current time, ticking every second. 0 until mounted, so server and client render alike. */
function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Countdown({ ms, label }: { ms: number; label: string }) {
  const parts = [
    { l: "DAYS", v: Math.floor(ms / 864e5) },
    { l: "HRS", v: Math.floor(ms / 36e5) % 24 },
    { l: "MIN", v: Math.floor(ms / 6e4) % 60 },
    { l: "SEC", v: Math.floor(ms / 1e3) % 60 },
  ];
  return (
    <div className="cdx t-in" style={{ "--d": ".4s" } as React.CSSProperties}>
      <div className="lab"><i /><span>{label}</span></div>
      <div className="digits">
        {parts.map(p => {
          const s = String(p.v).padStart(2, "0");
          // The key restarts the roll animation each time the digits change.
          return <div className="dg" key={p.l}><div className="v tick"><span key={s}>{s}</span></div><small>{p.l}</small></div>;
        })}
      </div>
    </div>
  );
}

const delay = (s: number) => ({ "--d": `${s}s` }) as React.CSSProperties;

export default function TicketHero({ event, organizer, coHosts, onToast }: {
  event: Event;
  organizer?: Organizer;
  coHosts: Organizer[];
  onToast: (message: string) => void;
}) {
  const now = useNow();
  const { genreColors } = useAdminData();
  const win = eventWindow(event);
  const phase: Phase = !win || !now ? "soon" : now >= win.end ? "ended" : now >= win.start ? "live" : "soon";
  const status = (event.status ?? "").trim();
  const off = /cancel|postpone/i.test(status);

  const date = dateParts(event.date);
  const time = timeCell(event);
  const venue = venueText(event);
  const lines = titleLines(event.title);
  const size = event.title.length > 44 ? "xlong" : event.title.length > 28 ? "long" : "";

  const tickets = (event.tickets ?? []).filter(t => t.name || t.price);
  const ticketsUrl = (event.links?.tickets ?? "").trim();
  const phone = (event.links?.phone ?? "").trim();
  // Events without ticket types carry one free-text price, e.g. "Starting from LKR 4,500".
  const from = /^(starting\s+)?from\s+/i.test((event.price ?? "").trim());
  const price = priceParts((event.price ?? "").trim().replace(/^(starting\s+)?from\s+/i, ""));

  /* Summary: three lines, with "Read more" only when there is more to read. */
  const sumRef = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = sumRef.current;
    if (!el || open) return;
    const ro = new ResizeObserver(() => setClipped(el.scrollHeight > el.clientHeight + 2));
    ro.observe(el);
    return () => ro.disconnect();
  }, [event.description, open]);

  /* Interested counter: one per browser. */
  const [interested, setInterested] = useState(false);
  const [count, setCount] = useState(0);
  const key = `de-interested-${event.id}`;
  useEffect(() => {
    try { setInterested(localStorage.getItem(key) === "1"); } catch { /* storage blocked */ }
    let cancelled = false;
    fetch(`/api/events/${event.id}/interested`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (!cancelled && d) setCount(d.count); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [event.id, key]);
  const toggleInterested = () => {
    const on = !interested;
    setInterested(on);
    setCount(c => Math.max(0, c + (on ? 1 : -1)));
    try { localStorage.setItem(key, on ? "1" : "0"); } catch { /* storage blocked */ }
    fetch(`/api/events/${event.id}/interested`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) }).catch(() => {});
    onToast(on ? "Marked as interested" : "Removed from your interested list");
  };

  const addToCalendar = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([calendarFile(event)], { type: "text/calendar" }));
    a.download = `${event.title.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event"}.ics`;
    a.click();
    URL.revokeObjectURL(a.href);
    track("event", event.id, "link_click");
    onToast("Calendar file downloaded");
  };

  const share = async () => {
    const url = window.location.href;
    const text = [event.title, date && `${date.dd} ${date.mon}`, venue.name].filter(Boolean).join(" · ") + " — on DiscoverEvents.lk";
    try {
      if (navigator.share) { await navigator.share({ title: event.title, text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      onToast("Event details copied");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") onToast("Copy not available here");
    }
  };

  /* Gentle tilt towards the pointer, and the notches at the tear line when the ticket is stacked. */
  const wrapRef = useRef<HTMLDivElement>(null);
  const txRef = useRef<HTMLElement>(null);
  const stubRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const wrap = wrapRef.current, tx = txRef.current, stub = stubRef.current;
    if (!wrap || !tx || !stub) return;
    const ro = new ResizeObserver(() => tx.style.setProperty("--py", `${stub.offsetTop}px`));
    ro.observe(tx);
    const still = matchMedia("(hover:none)").matches || matchMedia("(prefers-reduced-motion:reduce)").matches;
    const move = (e: PointerEvent) => {
      const r = tx.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      tx.style.transform = `rotateY(${x * 4}deg) rotateX(${-y * 4}deg)`;
    };
    const leave = () => { tx.style.transform = ""; };
    if (!still) { wrap.addEventListener("pointermove", move); wrap.addEventListener("pointerleave", leave); }
    return () => { ro.disconnect(); wrap.removeEventListener("pointermove", move); wrap.removeEventListener("pointerleave", leave); };
  }, []);

  const badge = phase === "ended" ? "Event ended" : phase === "live" && !off ? "● Live now" : event.badge || "Coming soon";
  const type = event.genres[0] || event.tag;

  return (
    <div className="tx-wrap" ref={wrapRef}>
      <article className="tx" ref={txRef} data-reading={open || undefined} aria-label="Event details">
        <div className="tx-media">
          <Media image={event.image} title={event.title} trailer={(event.videoTrailer ?? "").trim()} />
        </div>

        <div className="tx-main">
          <div className="tx-top t-in" style={delay(0.15)}>
            <span className="c3 hot">{badge}</span>
            {status && (
              <span className="c3" style={genreChipStyle(statusColor(status))}>
                <i className="dot" style={{ background: statusColor(status) }} />{status}
              </span>
            )}
            {type && <span className="c3" style={event.genres[0] ? genreChipStyle(genreColor(genreColors, type)) : undefined}>{type}</span>}
            {event.ageRestriction && <span className="c3">{event.ageRestriction}</span>}
            {event.sponsored && (
              <span className="spx" title="Paid placement: this event is promoted on DiscoverEvents.lk"><SponsoredTag size="md" /></span>
            )}
          </div>

          <h1 className={`tx-h1 ${size}`} aria-label={event.title}>
            {lines.map((line, i) => (
              <span className="m" key={i}><span style={delay(0.25 + i * 0.1)} className={i ? "lt" : undefined}>{line}</span>{" "}</span>
            ))}
          </h1>

          {(organizer || event.organizer) && (
            <div className="tx-by2 t-in" style={delay(0.38)}>
              <small>Organized by</small>
              {[organizer, ...coHosts].filter(Boolean).map((org, i) => (
                <Link className="orglink" key={org!.id} href={`/organizers/${organizerSlug(org!)}`}>
                  {i > 0 && <small>&amp;</small>}
                  <span className="pp">{org!.logo ? <img src={thumb(org!.logo, 96)} alt="" /> : <em>{org!.name.charAt(0)}</em>}</span>
                  <b>{org!.name}</b>
                  {org!.verified && <span className="vf" title="Verified organizer"><VerifiedIcon /></span>}
                </Link>
              ))}
              {!organizer && <b>{event.organizer}</b>}
            </div>
          )}

          {win && phase !== "ended" && !off && (
            <Countdown
              ms={now ? Math.max(0, (phase === "live" ? win.end : win.doors > now ? win.doors : win.start) - now) : 0}
              label={phase === "live" ? "On now · ends in" : !event.startTime ? "Event day in" : !now || win.doors > now ? "Doors open in" : "Starts in"}
            />
          )}

          {event.description && (
            <div className="t-in" style={delay(0.45)}>
              <p className="tx-sum" ref={sumRef}>{event.description}</p>
              {(clipped || open) && <button type="button" className="more" onClick={() => setOpen(o => !o)}>{open ? "Show less" : "Read more"}</button>}
            </div>
          )}

          <div className="pass t-in" style={delay(0.5)} data-cells={event.venueType ? 4 : 3}>
            <div className="cell">
              <div className="k"><CalendarIcon size={12} sw={2.2} />Date</div>
              <b>{date ? `${date.dow} ${date.dd} ${date.mon}` : event.date}</b>
              <span className="s">{date?.y}</span>
            </div>
            <div className="cell">
              <div className="k"><ClockIcon size={12} sw={2.2} />Time</div>
              <b>{time.main}</b>
              <span className="s">{time.sub}</span>
            </div>
            <div className="cell">
              <div className="k"><PinIcon size={12} sw={2.2} />Venue</div>
              <a
                className="vlink"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.lat && event.lon ? `${event.lat},${event.lon}` : venue.name)}`}
                target="_blank" rel="noopener noreferrer"
                onClick={() => track("event", event.id, "link_click")}
              >
                <b>{venue.name}</b>
                <span className="s">Open in Maps <ExternalIcon size={12} sw={2.4} /></span>
              </a>
            </div>
            {event.venueType && (
              <div className="cell">
                <div className="k"><HouseIcon size={12} sw={2.2} />Setting</div>
                <b>{event.venueType}</b>
                <span className="s">
                  {event.capacity ? `Capacity ${event.capacity.toLocaleString("en-US")}` : /out/i.test(event.venueType) ? "Open-air venue" : "Indoor venue"}
                </span>
              </div>
            )}
          </div>

          <div className="tx-acts t-in" style={delay(0.6)}>
            <button type="button" className="txb" onClick={addToCalendar}><CalendarAddIcon size={20} sw={2.1} /><span>Add to calendar</span></button>
            <button type="button" className="txb" aria-pressed={interested} onClick={toggleInterested}>
              <HeartIcon size={18} /><span>Interested {count > 0 && <b>{count.toLocaleString("en-US")}</b>}</span>
            </button>
            <button type="button" className="txb" onClick={share}><ShareIcon size={17} /><span>Share</span></button>
          </div>
        </div>

        <aside className="tx-stub" ref={stubRef}>
          <h2 className="tx-tp">Ticket prices</h2>
          <div className="tx-tbox">
            {tickets.map((t, i) => {
              const p = priceParts(t.price);
              const state = t.status ?? "";
              return (
                <div className="tb" key={i}>
                  <h3>{t.name || "Ticket"}</h3>
                  <div>
                    <b>{p.currency && <small>{p.currency}</small>}{p.amount}</b>
                    {phase !== "ended" && (
                      <em className={`st ${state === "limited" ? "lim" : state}`}>
                        {state === "limited" ? "Limited" : state === "few" ? "Few left" : state === "sold" ? "Sold out" : "Available"}
                      </em>
                    )}
                  </div>
                  {t.desc && <p>{t.desc}</p>}
                </div>
              );
            })}
            {tickets.length === 0 && (
              <div className="tb">
                <h3>{from ? "Starting from" : "Entry"}</h3>
                <div><b>{price.currency && <small>{price.currency}</small>}{price.amount || "TBA"}</b></div>
                {!price.amount && <p>Ticket prices have not been announced yet.</p>}
              </div>
            )}
          </div>

          {phase !== "ended" && !off && ticketsUrl && (
            <>
              <a className="btn primary tx-buy" href={ticketsUrl} target="_blank" rel="noopener noreferrer" onClick={() => track("event", event.id, "link_click")}>
                Get tickets <ExternalIcon size={15} />
              </a>
              <p className="tx-note"><ShieldIcon size={13} /><span>This is the organizer’s authorised ticketing platform for this event.</span></p>
            </>
          )}
          {phase !== "ended" && !off && !ticketsUrl && phone && (
            <>
              <a className="btn primary tx-buy" href={`tel:${phone.replace(/[^\d+]/g, "")}`} onClick={() => track("event", event.id, "link_click")}>Call to book</a>
              <p className="tx-note"><ShieldIcon size={13} /><span>Book by phone on {phone}.</span></p>
            </>
          )}

          <div className="tx-code" aria-hidden="true"><Barcode /><span>{ticketCode(event)}</span></div>
        </aside>
      </article>
    </div>
  );
}
