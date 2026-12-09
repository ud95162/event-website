// Platform icons in their own colours for the "Find … on" row.
const ICONS: Record<string, { color: string; node: React.ReactNode }> = {
  instagram: { color: "#e1306c", node: <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></g> },
  spotify: { color: "#1DB954", node: <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.5 14.4a.62.62 0 0 1-.86.21c-2.35-1.44-5.3-1.76-8.79-.96a.62.62 0 1 1-.28-1.22c3.81-.87 7.08-.5 9.72 1.11.3.18.39.57.21.86Zm1.2-2.67a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.17a.78.78 0 1 1-.45-1.5c3.63-1.09 8.15-.56 11.24 1.34.37.22.48.7.25 1.07Zm.1-2.78c-3.23-1.92-8.55-2.1-11.63-1.16a.94.94 0 1 1-.54-1.8c3.54-1.07 9.42-.86 13.13 1.34a.94.94 0 0 1-.96 1.62Z" /> },
  soundcloud: { color: "#ff5500", node: <g><rect x="2" y="13" width="1.4" height="4" rx=".7" /><rect x="4.4" y="11.5" width="1.4" height="5.5" rx=".7" /><rect x="6.8" y="10.5" width="1.4" height="6.5" rx=".7" /><rect x="9.2" y="9.5" width="1.4" height="7.5" rx=".7" /><path d="M11.6 8.4a5.3 5.3 0 0 1 5.6 3.4 3 3 0 1 1 .8 5.2h-6.4z" /></g> },
  beatport: { color: "#00c4a3", node: <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1 14.5a3.5 3.5 0 0 1 0-7c.7 0 1.36.21 1.9.56l2.3-3.56 1.4.9-2.3 3.57c.44.6.7 1.34.7 2.03a3.5 3.5 0 0 1-4 3.5Zm1-2a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" /> },
  youtube: { color: "#ff0000", node: <path d="M23 7.5a3 3 0 0 0-2.1-2.1C19 5 12 5 12 5s-7 0-8.9.4A3 3 0 0 0 1 7.5 31 31 0 0 0 .6 12 31 31 0 0 0 1 16.5a3 3 0 0 0 2.1 2.1C5 19 12 19 12 19s7 0 8.9-.4a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .4-4.5 31 31 0 0 0-.4-4.5ZM9.8 15.3V8.7l5.7 3.3-5.7 3.3Z" /> },
  tiktok: { color: "#69c9d0", node: <path d="M16.5 2h-3v13.2a2.7 2.7 0 1 1-2-2.6V9.5a5.7 5.7 0 1 0 5 5.65V8.6a6.8 6.8 0 0 0 3.5.96V6.5a3.8 3.8 0 0 1-3.5-3.7V2Z" /> },
  facebook: { color: "#1877f2", node: <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z" /> },
  linkedin: { color: "#0a66c2", node: <path d="M4 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM2.3 8.8h3.4V21H2.3zM8.5 8.8h3.2v1.7c.5-.9 1.7-2 3.6-2 3.5 0 4.3 2.2 4.3 5.2V21h-3.4v-6.4c0-1.5 0-3-1.9-3s-2.2 1.4-2.2 2.9V21H8.5z" /> },
  x: { color: "#ffffff", node: <path d="M18.9 2H22l-7.5 8.6L23 22h-6.6l-5.2-6.8L5.3 22H2l8-9.2L1.5 2h6.8l4.7 6.2L18.9 2Zm-1.2 18h1.8L7.4 3.9H5.5L17.7 20Z" /> },
  link: { color: "#ffffff", node: <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z" /></g> },
};

const key = (platform: string) => {
  const p = platform.trim().toLowerCase();
  if (/^x\b|twitter/.test(p)) return "x";
  return ["instagram", "spotify", "soundcloud", "beatport", "youtube", "tiktok", "facebook", "linkedin"]
    .find(k => p.replace(/\s/g, "").includes(k)) ?? "link";
};

export function Brand({ platform }: { platform: string }) {
  const icon = ICONS[key(platform)];
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" style={{ color: icon.color }}>{icon.node}</svg>;
}
