"use client";

// The ticket's picture: the trailer (muted, looping) with a Video / Flyer switch, or just the flyer.
import { useEffect, useRef, useState } from "react";
import YtPlayer from "./YtPlayer";
import { PlayIcon, SoundIcon } from "./icons";

export default function Media({ image, title, trailer, stillLabel = "Flyer" }: { image: string; title: string; trailer: string; stillLabel?: string }) {
  const yt = trailer.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  const vimeo = trailer.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  const insta = trailer.match(/instagram\.com\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
  const file = trailer && !yt && !vimeo && !insta;

  const [view, setView] = useState<"video" | "flyer">("video");
  const [muted, setMuted] = useState(true);
  const [broken, setBroken] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const vimeoRef = useRef<HTMLIFrameElement>(null);

  const hasVideo = !!trailer && !broken;
  const playing = hasVideo && view === "video";

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
    if (playing) v.play().catch(() => {});
    else v.pause();
  }, [playing, muted]);

  useEffect(() => {
    vimeoRef.current?.contentWindow?.postMessage(JSON.stringify({ method: "setMuted", value: muted }), "*");
  }, [muted]);

  return (
    <div className={`poster ${playing ? "" : "flyer"}`}>
      {image && <img src={image} alt={`${title} ${stillLabel.toLowerCase()}`} />}

      {file && hasVideo && <video ref={videoRef} src={trailer} muted loop autoPlay playsInline preload="metadata" onError={() => setBroken(true)} />}

      {playing && yt && (
        <div className="embed">
          <YtPlayer videoId={yt[1]} vertical={/youtube\.com\/shorts\//i.test(trailer)} muted={muted} onToggleMute={() => setMuted(m => !m)} />
        </div>
      )}
      {playing && vimeo && (
        <div className="embed">
          <iframe ref={vimeoRef} src={`https://player.vimeo.com/video/${vimeo[1]}?autoplay=1&muted=1&loop=1&playsinline=1`} title="Event trailer" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen />
        </div>
      )}
      {playing && insta && (
        <div className="embed">
          <iframe src={`https://www.instagram.com/${insta[1] === "reels" ? "reel" : insta[1]}/${insta[2]}/embed`} title="Event trailer" scrolling="no" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        </div>
      )}

      {hasVideo && (
        <div className="mtog" role="group" aria-label="Media">
          <button type="button" aria-pressed={view === "video"} onClick={() => setView("video")}><PlayIcon />Video</button>
          <button type="button" aria-pressed={view === "flyer"} onClick={() => setView("flyer")}>{stillLabel}</button>
        </div>
      )}
      {hasVideo && !insta && (
        <button type="button" className="mute" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(m => !m)}>
          <SoundIcon muted={muted} />
        </button>
      )}
    </div>
  );
}
