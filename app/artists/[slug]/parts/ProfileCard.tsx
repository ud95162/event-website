"use client";

// The top of the profile: photo or video, who they are, and their next appearance.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Artist } from "../../../data/artists";
import type { Event } from "../../../data/events";
import { eventSlug } from "../../../lib/slug";
import { thumb } from "../../../lib/images";
import SponsoredTag from "../../../components/SponsoredTag";
import Media from "../../../events/[slug]/parts/Media";
import { dateParts, eventWindow, titleLines } from "../../../events/[slug]/parts/format";
import { ArrowIcon, CalendarIcon, PinIcon, ShareIcon, VerifiedIcon } from "../../../events/[slug]/parts/icons";
import { Brand } from "./brand";
import { DjFigure, SpeakerFigure } from "./figures";
import { enquiryLink, eventLine, nameOf, socialsOf, type Voice } from "./shared";

const delay = (s: number) => ({ "--d": `${s}s` }) as React.CSSProperties;

const Line = ({ size = 17, d }: { size?: number; d: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const PERSON = "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6";
const WAVE = "M3 12h2M7 8v8M11 5v14M15 8v8M19 11v2";
const MIC = "M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3M5 11a7 7 0 0 0 14 0M12 18v4";

function Countdown({ to }: { to: number }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const ms = now ? Math.max(0, to - now) : 0;
  const parts: [string, number][] = [
    ["DAYS", Math.floor(ms / 864e5)], ["HRS", Math.floor(ms / 36e5) % 24],
    ["MIN", Math.floor(ms / 6e4) % 60], ["SEC", Math.floor(ms / 1e3) % 60],
  ];
  return (
    <div className="cd t-in" style={delay(0.46)} aria-label="Countdown">
      {parts.map(([label, v]) => {
        const s = String(v).padStart(2, "0");
        return <div key={label}><b className="tick"><span key={s}>{s}</span></b><small>{label}</small></div>;
      })}
    </div>
  );
}

export default function ProfileCard({ artist, words, next, followers, following, onFollow, onShare }: {
  artist: Artist;
  words: Voice;
  next?: Event;
  followers: number;
  following: boolean;
  onFollow: () => void;
  onShare: () => void;
}) {
  const name = nameOf(artist);
  const d = artist.details ?? {};
  const lines = titleLines(name);
  const second = d.headline || artist.genres?.[0] || "";
  const socials = socialsOf(artist);
  const enquiry = enquiryLink(artist);
  const bpm = artist.isDJ ? artist.bpm ?? artist.bpmMin : null;
  const date = next ? dateParts(next.date) : null;
  const start = next ? eventWindow(next)?.start : undefined;

  const genres = [...(artist.genres ?? []), ...(artist.subGenres ?? [])];
  const languages = (d.languages ?? "").split(",").map(s => s.trim()).filter(Boolean);
  const years = Number(d.activeSince) ? new Date().getFullYear() - Number(d.activeSince) : 0;
  const facts: { icon: React.ReactNode; label: string; value: string; note: string }[] = [
    { icon: <Line size={12} d={PERSON} />, label: "Role", value: artist.role, note: "Main role" },
    { icon: <Line size={12} d={WAVE} />, label: words.speaker ? "Expertise" : "Genres", value: genres[0] ?? "", note: [...genres.slice(1, 3), bpm ? `${bpm} BPM` : ""].filter(Boolean).join(" · ") },
    { icon: <PinIcon size={12} sw={2.2} />, label: "Based in", value: artist.city ?? "", note: artist.touringRegion ?? "" },
    words.speaker && languages.length
      ? { icon: <Line size={12} d={MIC} />, label: "Languages", value: languages[0], note: languages.slice(1).join(" · ") }
      : { icon: <CalendarIcon size={12} sw={2.2} />, label: "Active", value: d.activeSince ? `Since ${d.activeSince}` : "", note: years > 1 ? `${years}+ years` : "" },
  ].filter(f => f.value.trim());

  /* On phones the stub sits below, so mark where the notches go. */
  const cardRef = useRef<HTMLElement>(null);
  const stubRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const card = cardRef.current, stub = stubRef.current;
    if (!card || !stub) return;
    const ro = new ResizeObserver(() => card.style.setProperty("--py", `${stub.offsetTop}px`));
    ro.observe(card);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="pc-wrap">
      <article className="pc" ref={cardRef} aria-label="Talent profile">
        <div className="media">
          <Media image={artist.image} title={name} trailer={(d.videoUrl ?? "").trim()} stillLabel="Photo" />
          {d.mediaBadge && <span className="mbadge"><i />{d.mediaBadge}</span>}
        </div>

        <div className="main">
          {artist.sponsored && <span className="spx" title="Paid placement: this profile is promoted on DiscoverEvents.lk"><SponsoredTag size="md" /></span>}
          <div className="chips t-in" style={delay(0.1)}>
            <span className="c3 on">{words.category}</span>
            {d.verified && <span className="c3 v"><VerifiedIcon size={14} /> Verified talent</span>}
            {d.originTag && <span className="c3">{d.originTag}</span>}
            {words.speaker ? <SpeakerFigure /> : words.dj ? <DjFigure /> : null}
          </div>

          <h1 className="name" style={{ "--word": Math.max(...name.split(/\s+/).map(w => w.length)) } as React.CSSProperties} aria-label={name}>
            {lines.map((line, i) => <span className="m" key={i}><span style={delay(0.2 + i * 0.1)}>{line}</span>{" "}</span>)}
          </h1>

          <div className="role t-in" style={delay(0.35)}>
            <span>{artist.role}</span>
            {second && second.toLowerCase() !== artist.role.toLowerCase() && <><i /><span>{second}</span></>}
          </div>

          {artist.bio && <p className="bio t-in" style={delay(0.42)}>{artist.bio}</p>}

          <dl className="facts t-in" style={delay(0.5)} data-cells={facts.length}>
            {facts.map(f => (
              <div key={f.label}>
                <dt>{f.icon} {f.label}</dt>
                <dd>{f.value}</dd>
                <span>{f.note}</span>
              </div>
            ))}
          </dl>

          <div className="acts t-in" style={delay(0.6)}>
            <button type="button" className="ab" aria-pressed={following} onClick={onFollow}>
              <Line d={following ? "M5 12l5 5 9-10" : "M12 5v14M5 12h14"} />
              <span>{following ? "Following" : "Follow"} {followers > 0 && <b>{followers.toLocaleString("en-US")}</b>}</span>
            </button>
            <a className="ab" href="#booking"><Line d={MIC} /><span>{words.enquiry}</span></a>
            <button type="button" className="ab" onClick={onShare}><ShareIcon size={17} /><span>Share</span></button>
          </div>
        </div>

        <aside className="stub" ref={stubRef}>
          <h2 className="t-in" style={delay(0.3)}>{words.next}</h2>
          {next ? (
            <>
              <Link className="nx t-in" style={delay(0.38)} href={`/events/${eventSlug(next)}`}>
                <div className="im">
                  {next.image && <img src={thumb(next.image, 640)} alt="" />}
                  {date && <span className="dt"><b>{date.d}</b><small>{date.mon.toUpperCase()}</small></span>}
                </div>
                <div className="bd"><h3>{next.title}</h3><p>{eventLine(next)}</p></div>
              </Link>
              {start != null && <Countdown to={start} />}
              <Link className="btn primary t-in" style={delay(0.52)} href={`/events/${eventSlug(next)}`}>{words.view} <ArrowIcon /></Link>
            </>
          ) : (
            <div className="none t-in" style={delay(0.38)}>
              <b>No dates announced yet</b>
              <p>Follow {words.short} and check back soon.</p>
              <button type="button" className="btn" onClick={onFollow}>{following ? "Following" : `Follow ${words.short}`}</button>
            </div>
          )}

          {socials.length > 0 && (
            <div className="t-in find" style={delay(0.58)}>
              <span className="k9">Find {words.short} on</span>
              <div className="socrow">
                {socials.map((s, i) => (
                  <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.platform || "Link"} title={s.platform}><Brand platform={s.platform || "link"} /></a>
                ))}
              </div>
            </div>
          )}
          {d.verified && (
            <p className="fine t-in" style={delay(0.62)}>
              <VerifiedIcon size={14} />
              <span>{words.speaker ? "Verified speaker: credentials checked against our talent criteria." : "Profile verified by DiscoverEvents.lk against our talent criteria."}</span>
            </p>
          )}
          {!enquiry.direct && !socials.length && <p className="fine"><span>Enquiries go through the DiscoverEvents.lk team.</span></p>}
        </aside>
      </article>
    </div>
  );
}
