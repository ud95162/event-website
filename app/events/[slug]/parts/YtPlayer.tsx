"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Volume2, VolumeX, Maximize, Minimize, Play, Pause } from "lucide-react";

/* ── YouTube player with our own controls ──────────────────────────────
   YouTube's embedded UI (title bar, captions button, "More videos", small icons) can't be styled,
   so we run the player chromeless and draw our own: a big play/pause button in the middle, a
   progress bar, sound and fullscreen. Captions are switched off. Driven through YouTube's
   postMessage API. */
const fmtTime = (t: number) => {
  if (!isFinite(t) || t < 0) t = 0;
  const m = Math.floor(t / 60), sec = Math.floor(t % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
};

export default function YtPlayer({ videoId, vertical = false, muted, onToggleMute }: { videoId: string; vertical?: boolean; muted: boolean; onToggleMute: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const startMuted = useRef(muted);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const [state, setState] = useState(-1);      // YouTube playerState: -1 not started, 0 ended, 1 playing, 2 paused, 3 buffering
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFs, setIsFs] = useState(false);

  // Fill the box: scale the video up until it covers the whole box, trimming whatever sticks
  // out (the sides of a landscape video in the tall ticket column). Fullscreen shows all of it.
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const VIDEO_AR = vertical ? 9 / 16 : 16 / 9;
  const cover = !isFs && box.w > 0;
  const frameStyle: React.CSSProperties = cover
    ? { position: "absolute", left: "50%", top: "50%", width: Math.max(box.w, box.h * VIDEO_AR), height: Math.max(box.h, box.w / VIDEO_AR), transform: "translate(-50%, -50%)", border: 0, pointerEvents: "none" }
    : { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, pointerEvents: "none" };

  const src = useMemo(
    () => `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=${startMuted.current ? 1 : 0}&controls=0&rel=0&playsinline=1&enablejsapi=1&iv_load_policy=3&cc_load_policy=0&disablekb=1&fs=0&modestbranding=1&vq=hd1080&hd=1&origin=${encodeURIComponent(window.location.origin)}`,
    [videoId]
  );

  const cmd = useCallback((func: string, args: unknown[] = []) => {
    frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  }, []);

  // Subscribe to player events, then apply our preferences once it is up.
  useEffect(() => {
    const w = frameRef.current?.contentWindow;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow || typeof e.data !== "string") return;
      let d: { event?: string; info?: unknown };
      try { d = JSON.parse(e.data); } catch { return; }
      if (d.event === "onStateChange" && typeof d.info === "number") setState(d.info);
      if (d.event === "infoDelivery" && d.info && typeof d.info === "object") {
        const i = d.info as { playerState?: number; currentTime?: number; duration?: number };
        if (typeof i.playerState === "number") setState(i.playerState);
        if (typeof i.currentTime === "number") setTime(i.currentTime);
        if (typeof i.duration === "number" && i.duration > 0) setDuration(i.duration);
      }
    };
    window.addEventListener("message", onMessage);
    const listen = () => w?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
    const prefs = () => {
      cmd("setPlaybackQualityRange", ["hd1080", "hd1080"]);
      cmd("setPlaybackQuality", ["hd1080"]);
      cmd("unloadModule", ["captions"]);          // never show (auto-generated) subtitles
      cmd("unloadModule", ["cc"]);
      if (!mutedRef.current) { cmd("unMute"); cmd("setVolume", [100]); }
      cmd("playVideo");
    };
    const timers = [300, 1000, 2000, 3500].flatMap(ms => [window.setTimeout(listen, ms), window.setTimeout(prefs, ms + 100)]);
    return () => { window.removeEventListener("message", onMessage); timers.forEach(clearTimeout); };
  }, [cmd]);

  // When it finishes, go back to the start paused (YouTube would otherwise show its end-screen).
  useEffect(() => {
    if (state === 0) { cmd("seekTo", [0, true]); cmd("pauseVideo"); setTime(0); setState(2); }
  }, [state, cmd]);

  // Sound toggle (also driven by the pill at the top-right of the media panel).
  useEffect(() => {
    cmd(muted ? "mute" : "unMute");
    if (!muted) cmd("setVolume", [100]);
  }, [muted, cmd]);

  useEffect(() => {
    const onChange = () => setIsFs(document.fullscreenElement === wrapRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const playing = state === 1 || state === 3;
  const toggle = () => {
    if (playing) { cmd("pauseVideo"); setState(2); }
    else { cmd("playVideo"); setState(1); }
  };
  const seek = (t: number) => { setTime(t); cmd("seekTo", [t, true]); };
  const toggleFs = () => {
    if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
    wrapRef.current?.requestFullscreen?.().catch(() => {});
  };

  const btn: React.CSSProperties = { width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", color: "#fff", flexShrink: 0 };

  return (
    <div
      ref={wrapRef}
      className="group absolute inset-0 bg-black overflow-hidden"
    >
      <iframe
        ref={frameRef}
        src={src}
        title="Event trailer"
        // YouTube's own UI never gets clicks or hovers — ours sits on top.
        style={frameStyle}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
      />

      {/* Click anywhere on the picture to play / pause */}
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause" : "Play"}
        className="absolute inset-0 z-10 w-full h-full flex items-center justify-center cursor-pointer"
        style={{ background: "none", border: "none" }}
      >
        <span
          className={`flex items-center justify-center rounded-full transition-opacity duration-200 ${playing ? "opacity-0 group-hover:opacity-100" : "opacity-100"}`}
          style={{ width: 68, height: 68, background: "rgba(0,0,0,0.6)", border: "1px solid rgba(255,255,255,0.5)", backdropFilter: "blur(6px)", boxShadow: "0 4px 24px rgba(0,0,0,0.5)" }}
        >
          {playing
            ? <Pause size={28} className="text-white" fill="#fff" />
            : <Play size={28} className="text-white" fill="#fff" style={{ marginLeft: 3 }} />}
        </span>
      </button>

      {/* Control bar: visible while paused or when hovering */}
      <div
        className={`absolute bottom-0 left-0 right-0 z-20 flex items-center gap-2 px-3 pt-8 pb-2 transition-opacity duration-200 ${playing ? "opacity-0 group-hover:opacity-100 focus-within:opacity-100" : "opacity-100"}`}
        style={{ background: "linear-gradient(to top, rgba(0,0,0,0.75), transparent)" }}
      >
        <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} style={btn}>
          {playing ? <Pause size={18} fill="#fff" /> : <Play size={18} fill="#fff" />}
        </button>
        <span className="text-white/80 text-[11px] tabular-nums flex-shrink-0">{fmtTime(time)}</span>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration || 1)}
          onChange={e => seek(Number(e.target.value))}
          aria-label="Seek"
          className="flex-1 min-w-0 cursor-pointer"
          style={{ accentColor: "#ffffff", height: 4 }}
        />
        <span className="text-white/80 text-[11px] tabular-nums flex-shrink-0">{fmtTime(duration)}</span>
        <button type="button" onClick={onToggleMute} aria-label={muted ? "Unmute" : "Mute"} style={btn}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button type="button" onClick={toggleFs} aria-label={isFs ? "Exit fullscreen" : "Fullscreen"} title={isFs ? "Exit fullscreen" : "Fullscreen"} style={btn}>
          {isFs ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>
      </div>
    </div>
  );
}
