"use client";

import { useState, useEffect } from "react";
import { TALENT_CATEGORIES, talentCategory } from "../../../lib/talent";
import { voice } from "../../../artists/[slug]/parts/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "../../../context/AuthContext";
import { useAdminData, Artist } from "../../../context/AdminDataContext";
import { ARTIST_LEVELS } from "../../../data/artists";
import { ChevronLeft, Check, Plus, Trash2 } from "lucide-react";
import ImageUpload from "../../components/ImageUpload";
import LineupSelector from "../../components/LineupSelector";

const SOCIAL_PLATFORMS = ["Facebook", "Instagram", "TikTok", "YouTube", "X (Twitter)", "Website"];

const EMPTY: Omit<Artist, "id"> = {
  name: "", stageName: "", realName: "", role: "", image: "", bannerImage: "", bio: "",
  genres: [], subGenres: [], isDJ: false, bpm: null,
  city: "", touringRegion: "",
  soundcloudUrl: "", spotifyUrl: "", beatportUrl: "",
  socialLinks: [], bookingEmail: "", bookingPhone: "", level: "", rating: 0,
  artistType: "solo", members: [], details: {},
};

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "10px 14px", borderRadius: 8,
  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)",
  color: "#fff", fontSize: 13, outline: "none", boxSizing: "border-box",
  fontFamily: "inherit",
};

const labelStyle: React.CSSProperties = {
  display: "block", fontSize: 10, fontWeight: 700,
  color: "rgba(255,255,255,0.4)", letterSpacing: "0.15em",
  textTransform: "uppercase", marginBottom: 6,
};

const sectionHeadStyle: React.CSSProperties = {
  fontSize: 10, fontWeight: 800, color: "#E8DCC0", letterSpacing: "0.3em",
  textTransform: "uppercase", paddingBottom: 8, marginBottom: 16,
  borderBottom: "1px solid rgba(232,220,192,0.2)",
};

function ArtistFormInner() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { artists, addArtist, updateArtist, genres: savedGenres } = useAdminData();
  // Options come from the saved genres (/api/genres); Title-Cased to match how artists store them.
  const genreOptions = savedGenres.map(g => g.replace(/\b\w/g, c => c.toUpperCase()));

  const editId = searchParams.get("id") ? Number(searchParams.get("id")) : null;
  const listEditing = editId ? artists.find(a => a.id === editId) ?? null : null;

  const [form, setForm] = useState<Omit<Artist, "id">>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // The list omits `members` (base64 photos) for payload size, so fetch the full record
  // when editing — otherwise saving a band would wipe its members.
  const [fullEditing, setFullEditing] = useState<Artist | null>(null);
  useEffect(() => {
    if (editId == null) { setFullEditing(null); return; }
    let cancelled = false;
    fetch(`/api/artists/${editId}`)
      .then(r => (r.ok ? r.json() : null))
      .then(full => { if (!cancelled && full?.id) setFullEditing(full as Artist); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [editId]);

  const editing = fullEditing ?? listEditing;

  useEffect(() => {
    if (user && user.role !== "admin") router.replace("/admin");
  }, [user, router]);

  useEffect(() => {
    if (editing) {
      setForm({
        name: editing.name,
        stageName: editing.stageName ?? "",
        realName: editing.realName ?? "",
        role: editing.role,
        image: editing.image,
        bannerImage: editing.bannerImage ?? "",
        bio: editing.bio,
        genres: editing.genres ?? [],
        subGenres: editing.subGenres ?? [],
        isDJ: editing.isDJ ?? false,
        bpm: editing.bpm ?? (editing.bpmMin ?? null),
        city: editing.city ?? "",
        touringRegion: editing.touringRegion ?? "",
        soundcloudUrl: editing.soundcloudUrl ?? "",
        spotifyUrl: editing.spotifyUrl ?? "",
        beatportUrl: editing.beatportUrl ?? "",
        // Migrate legacy fixed social fields into the dynamic list if needed
        socialLinks: (editing.socialLinks && editing.socialLinks.length > 0)
          ? editing.socialLinks
          : [
              ...(editing.instagramUrl ? [{ platform: "Instagram", url: editing.instagramUrl }] : []),
              ...(editing.tiktokUrl ? [{ platform: "TikTok", url: editing.tiktokUrl }] : []),
              ...(editing.youtubeUrl ? [{ platform: "YouTube", url: editing.youtubeUrl }] : []),
            ],
        bookingEmail: editing.bookingEmail ?? "",
        bookingPhone: editing.bookingPhone ?? "",
        level: editing.level ?? "",
        rating: editing.rating ?? 0,
        sponsored: !!editing.sponsored,
        artistType: editing.artistType ?? "solo",
        members: editing.members ?? [],
        details: editing.details ?? {},
      });
    }
  }, [editing]);

  const set = (key: keyof Omit<Artist, "id">, val: unknown) =>
    setForm(prev => ({ ...prev, [key]: val }));

  const isBand = (form.artistType ?? "solo") === "band";

  // Extra fields for the public profile page.
  const details = form.details ?? {};
  const setDetail = (key: keyof NonNullable<Artist["details"]>, val: unknown) =>
    setForm(prev => ({ ...prev, details: { ...prev.details, [key]: val } }));
  const speaker = talentCategory(form.role) === "Speakers & Experts";
  const tileLabels = voice({ ...form, id: 0 }).tiles;
  const setTile = (i: number, patch: Partial<{ value: string; note: string }>) =>
    setDetail("booking", tileLabels.map((_, n) => ({ value: "", note: "", ...details.booking?.[n], ...(n === i ? patch : {}) })));
  const members = form.members ?? [];
  const addMember = () => set("members", [...members, { name: "", image: "", instrument: "", bio: "" }]);
  const updateMember = (i: number, patch: Partial<{ name: string; image: string; instrument: string; bio: string }>) =>
    set("members", members.map((m, mi) => (mi === i ? { ...m, ...patch } : m)));
  const removeMember = (i: number) => set("members", members.filter((_, mi) => mi !== i));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const finalForm = { ...form, name: form.stageName || form.name };
    const ok = editing ? await updateArtist({ ...finalForm, id: editing.id }) : await addArtist(finalForm);
    if (ok) {
      router.push("/admin/artists");
    } else {
      setSaving(false);
      setError("Couldn't save — the server didn't respond. Your inputs are safe; please click again to retry.");
    }
  };

  if (user?.role !== "admin") return null;

  return (
    <div style={{ padding: 32 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 32 }}>
        <button
          onClick={() => router.push("/admin/artists")}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
        >
          <ChevronLeft size={14} /> Back to Artists
        </button>
        <div>
          <p style={{ fontSize: 10, color: "#E8DCC0", fontWeight: 700, letterSpacing: "0.3em", textTransform: "uppercase", marginBottom: 4 }}>
            {editing ? "Edit Artist" : "New Artist"}
          </p>
          <h1 style={{ fontSize: 22, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>
            {editing ? (editing.stageName || editing.name) : "Add Artist"}
          </h1>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>

          {/* BASIC INFO */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Basic Info</p>

            {/* Artist type toggle */}
            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>Artist Type</label>
              <div style={{ display: "inline-flex", gap: 4, padding: 4, borderRadius: 10, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}>
                {([["solo", "Solo Artist"], ["band", "Live Band"]] as const).map(([t, lbl]) => {
                  const active = (form.artistType ?? "solo") === t;
                  return (
                    <button key={t} type="button" onClick={() => set("artistType", t)}
                      style={{ padding: "8px 20px", borderRadius: 7, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", transition: "all 0.15s",
                        background: active ? "#2B2E36" : "transparent", color: active ? "#fff" : "rgba(255,255,255,0.55)" }}>
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              <div>
                <label style={labelStyle}>{isBand ? "Band Name *" : "Stage Name *"}</label>
                <input style={inputStyle} value={form.stageName ?? ""} onChange={e => set("stageName", e.target.value)} placeholder={isBand ? "e.g. The Beat Crew" : "e.g. DJ Nova"} required />
              </div>
              <div>
                <label style={{ ...labelStyle, color: "rgba(239,200,80,0.8)" }}>Real Name (Private — Internal Only)</label>
                <input style={{ ...inputStyle, border: "1px solid rgba(239,200,80,0.2)" }} value={form.realName ?? ""} onChange={e => set("realName", e.target.value)} placeholder="Not shown publicly" />
              </div>
              <div>
                <label style={labelStyle}>Role *</label>
                <select style={{ ...inputStyle, cursor: "pointer" }} value={form.role} onChange={e => set("role", e.target.value)} required>
                  <option value="" disabled>Choose a role…</option>
                  {/* A role typed before this list existed stays selectable until it's changed. */}
                  {form.role && !TALENT_CATEGORIES.some(c => c.roles.includes(form.role)) && <option value={form.role}>{form.role} (current)</option>}
                  {TALENT_CATEGORIES.map(c => (
                    <optgroup key={c.name} label={c.name}>
                      {c.roles.map(r => <option key={r} value={r}>{r}</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>City</label>
                <input style={inputStyle} value={form.city ?? ""} onChange={e => set("city", e.target.value)} placeholder="Colombo" />
              </div>
              <div>
                <label style={labelStyle}>Touring Region</label>
                <input style={inputStyle} value={form.touringRegion ?? ""} onChange={e => set("touringRegion", e.target.value)} placeholder="South Asia / International" />
              </div>
            </div>
          </section>

          {/* BAND MEMBERS — only for live bands */}
          {isBand && (
            <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: 8, marginBottom: 16, borderBottom: "1px solid rgba(232,220,192,0.2)" }}>
                <p style={{ ...sectionHeadStyle, borderBottom: "none", paddingBottom: 0, marginBottom: 0 }}>Band Members</p>
                <button type="button" onClick={addMember} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, background: "rgba(232,220,192,0.12)", border: "1px solid rgba(232,220,192,0.3)", color: "#E8DCC0", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                  <Plus size={13} /> Add Member
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {members.map((m, i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 16, padding: 16, borderRadius: 10, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <ImageUpload label="Photo" value={m.image} onChange={val => updateMember(i, { image: val })} aspectRatio="square" hint="Square 1:1 · PNG, JPG" />
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        <div>
                          <label style={labelStyle}>Name *</label>
                          <input style={inputStyle} value={m.name} onChange={e => updateMember(i, { name: e.target.value })} placeholder="Member name" />
                        </div>
                        <div>
                          <label style={labelStyle}>Instrument / Role</label>
                          <input style={inputStyle} value={m.instrument} onChange={e => updateMember(i, { instrument: e.target.value })} placeholder="Vocals / Guitar / Drums" />
                        </div>
                      </div>
                      <div>
                        <label style={labelStyle}>Bio</label>
                        <textarea style={{ ...inputStyle, height: 64, resize: "vertical" }} value={m.bio} onChange={e => updateMember(i, { bio: e.target.value })} placeholder="Short bio…" />
                      </div>
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button type="button" onClick={() => removeMember(i)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                          <Trash2 size={12} /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {members.length === 0 && (
                  <p style={{ fontSize: 12, color: "rgba(255,255,255,0.3)" }}>No members added yet. Click “Add Member” to add band members.</p>
                )}
              </div>
            </section>
          )}

          {/* MEDIA */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Media</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24 }}>
              <ImageUpload
                label="Profile Photo"
                value={form.image}
                onChange={val => set("image", val)}
                aspectRatio="square"
                hint="Square 1:1 · Recommended 600 × 600 px · PNG, JPG, WEBP · Max 5 MB"
              />
              <div style={{ gridColumn: "span 2" }}>
                <ImageUpload
                  label="Banner Image"
                  value={form.bannerImage ?? ""}
                  onChange={val => set("bannerImage", val)}
                  aspectRatio="wide"
                  hint="Wide banner 16:5 · Recommended 1600 × 500 px · PNG, JPG, WEBP · Max 5 MB"
                />
              </div>
            </div>
          </section>

          {/* BIO */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Bio</p>
            <label style={labelStyle}>Bio</label>
            <textarea style={{ ...inputStyle, height: 100, resize: "vertical" }} value={form.bio} onChange={e => set("bio", e.target.value)} placeholder="Short artist bio…" />
          </section>

          {/* MUSIC */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Music</p>
            <div style={{ marginBottom: 16 }}>
              <label style={labelStyle}>Genres</label>
              <LineupSelector
                value={form.genres ?? []}
                onChange={v => set("genres", v)}
                allArtists={genreOptions}
                placeholder="Search and select genres…"
              />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={labelStyle}>Sub-Genres (comma-separated)</label>
              <input style={inputStyle} value={(form.subGenres ?? []).join(", ")} onChange={e => set("subGenres", e.target.value.split(",").map(s => s.trim()).filter(Boolean))} placeholder="Progressive House, Big Room" />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <input type="checkbox" id="isDJ" checked={form.isDJ ?? false} onChange={e => set("isDJ", e.target.checked)} style={{ accentColor: "#E8DCC0", width: 16, height: 16, cursor: "pointer" }} />
              <label htmlFor="isDJ" style={{ ...labelStyle, marginBottom: 0, cursor: "pointer", color: "rgba(255,255,255,0.6)" }}>This artist is a DJ</label>
            </div>
            {form.isDJ && (
              <div style={{ maxWidth: 240 }}>
                <label style={labelStyle}>BPM (Beats Per Minute)</label>
                <input type="number" style={inputStyle} value={form.bpm ?? ""} onChange={e => set("bpm", e.target.value ? Number(e.target.value) : null)} placeholder="128" />
              </div>
            )}
          </section>

          {/* PROFILE PAGE */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Profile Page</p>
            <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 13, color: "rgba(255,255,255,0.8)", marginBottom: 16 }}>
              <input type="checkbox" checked={!!details.verified} onChange={e => setDetail("verified", e.target.checked)} style={{ width: 16, height: 16, accentColor: "#E8DCC0", cursor: "pointer" }} />
              Verified talent (shows the verified badge and note)
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
              <div>
                <label style={labelStyle}>Video URL (YouTube, Vimeo, Instagram or video file)</label>
                <input style={inputStyle} value={details.videoUrl ?? ""} onChange={e => setDetail("videoUrl", e.target.value)} placeholder="https://youtube.com/…" />
              </div>
              <div>
                <label style={labelStyle}>Line beside the role</label>
                <input style={inputStyle} value={details.headline ?? ""} onChange={e => setDetail("headline", e.target.value)} placeholder="e.g. Performance coach" />
              </div>
              <div>
                <label style={labelStyle}>Extra tag</label>
                <input style={inputStyle} value={details.originTag ?? ""} onChange={e => setDetail("originTag", e.target.value)} placeholder="e.g. International" />
              </div>
              <div>
                <label style={labelStyle}>Label on the photo</label>
                <input style={inputStyle} value={details.mediaBadge ?? ""} onChange={e => setDetail("mediaBadge", e.target.value)} placeholder="e.g. Keynote · 2,000+ audience" />
              </div>
              <div>
                <label style={labelStyle}>Active since (year)</label>
                <input style={inputStyle} value={details.activeSince ?? ""} onChange={e => setDetail("activeSince", e.target.value)} placeholder="e.g. 2012" />
              </div>
              <div>
                <label style={labelStyle}>Languages (comma-separated)</label>
                <input style={inputStyle} value={details.languages ?? ""} onChange={e => setDetail("languages", e.target.value)} placeholder="English, Sinhala" />
              </div>
              <div>
                <label style={labelStyle}>Press / speaker kit link</label>
                <input style={inputStyle} value={details.pressKitUrl ?? ""} onChange={e => setDetail("pressKitUrl", e.target.value)} placeholder="https://…" />
              </div>
            </div>
            <p style={{ ...labelStyle, marginTop: 20 }}>{speaker ? "Speaking" : "Booking"} at a glance (empty boxes are hidden)</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {tileLabels.map((label, i) => (
                <div key={label} style={{ display: "grid", gridTemplateColumns: "140px 1fr 1.5fr", gap: 10, alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.6)" }}>{label}</span>
                  <input style={inputStyle} value={details.booking?.[i]?.value ?? ""} onChange={e => setTile(i, { value: e.target.value })} placeholder="Short answer" />
                  <input style={inputStyle} value={details.booking?.[i]?.note ?? ""} onChange={e => setTile(i, { note: e.target.value })} placeholder="Extra detail" />
                </div>
              ))}
            </div>
          </section>

          {/* STREAMING */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Streaming Links</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              <div>
                <label style={labelStyle}>SoundCloud URL</label>
                <input style={inputStyle} value={form.soundcloudUrl ?? ""} onChange={e => set("soundcloudUrl", e.target.value)} placeholder="https://soundcloud.com/…" />
              </div>
              <div>
                <label style={labelStyle}>Spotify URL</label>
                <input style={inputStyle} value={form.spotifyUrl ?? ""} onChange={e => set("spotifyUrl", e.target.value)} placeholder="https://open.spotify.com/…" />
              </div>
              <div>
                <label style={labelStyle}>Beatport URL</label>
                <input style={inputStyle} value={form.beatportUrl ?? ""} onChange={e => set("beatportUrl", e.target.value)} placeholder="https://www.beatport.com/…" />
              </div>
            </div>
          </section>

          {/* SOCIAL — dynamic, any platform */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Social Links</p>
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginBottom: 14 }}>
              Add a link for any platform (Facebook, Instagram, TikTok, YouTube, X, website…).
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {(form.socialLinks ?? []).map((s, i) => (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "180px 1fr 40px", gap: 10, alignItems: "center" }}>
                  <input
                    style={inputStyle}
                    list="social-platforms"
                    value={s.platform}
                    onChange={e => set("socialLinks", (form.socialLinks ?? []).map((x, xi) => xi === i ? { ...x, platform: e.target.value } : x))}
                    placeholder="Platform (e.g. Facebook)"
                  />
                  <input
                    style={inputStyle}
                    value={s.url}
                    onChange={e => set("socialLinks", (form.socialLinks ?? []).map((x, xi) => xi === i ? { ...x, url: e.target.value } : x))}
                    placeholder="https://…"
                  />
                  <button
                    type="button"
                    onClick={() => set("socialLinks", (form.socialLinks ?? []).filter((_, xi) => xi !== i))}
                    style={{ width: 40, height: 40, borderRadius: 8, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#ef4444", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {(form.socialLinks ?? []).length === 0 && (
                <p style={{ fontSize: 12, color: "rgba(255,255,255,0.25)" }}>No social links added yet.</p>
              )}
            </div>
            <datalist id="social-platforms">
              {SOCIAL_PLATFORMS.map(p => <option key={p} value={p} />)}
            </datalist>
            <button
              type="button"
              onClick={() => set("socialLinks", [...(form.socialLinks ?? []), { platform: "", url: "" }])}
              style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 6, padding: "9px 16px", borderRadius: 8, background: "rgba(232,220,192,0.1)", border: "1px solid rgba(232,220,192,0.3)", color: "#E8DCC0", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              <Plus size={14} /> Add Social Link
            </button>
          </section>

          {/* BUSINESS */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Business</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginBottom: 16 }}>
              <div>
                <label style={labelStyle}>Booking Email</label>
                <input type="email" style={inputStyle} value={form.bookingEmail ?? ""} onChange={e => set("bookingEmail", e.target.value)} placeholder="booking@artist.com" />
              </div>
              <div>
                <label style={labelStyle}>Booking Phone</label>
                <input type="tel" style={inputStyle} value={form.bookingPhone ?? ""} onChange={e => set("bookingPhone", e.target.value)} placeholder="+94 77 123 4567" />
              </div>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={labelStyle}>Sponsored</label>
              <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 13, color: "rgba(255,255,255,0.8)" }}>
                  <input type="checkbox" checked={!!form.sponsored} onChange={e => set("sponsored", e.target.checked)} style={{ width: 16, height: 16, accentColor: "#E8DCC0", cursor: "pointer" }} />
                  Show a &ldquo;Sponsored&rdquo; tag
                </label>
            </div>
            <div>
              <label style={labelStyle}>Rating</label>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <input type="range" min={0} max={5} step={0.5} value={form.rating ?? 0} onChange={e => set("rating", Number(e.target.value))} style={{ flex: 1, accentColor: "#E8DCC0" }} />
                <span style={{ fontSize: 14, fontWeight: 800, color: "#f59e0b", minWidth: 30, textAlign: "right" }}>{(form.rating ?? 0).toFixed(1)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "rgba(255,255,255,0.3)", marginTop: 4 }}>
                <span>0 = Worst</span>
                <span>5 = Best</span>
              </div>
            </div>
          </section>

          {/* DISCOVERY / LEVEL */}
          <section style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: 24 }}>
            <p style={sectionHeadStyle}>Discovery</p>
            <div style={{ maxWidth: 280 }}>
              <label style={labelStyle}>Artist Level</label>
              <select style={{ ...inputStyle, cursor: "pointer" }} value={form.level ?? ""} onChange={e => set("level", e.target.value)}>
                <option value="">Not set</option>
                {ARTIST_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginTop: 10 }}>
              Recommended artists are generated automatically on the public profile, based on shared genres and level — no manual list needed.
            </p>
          </section>

        </div>

        {/* Error message */}
        {error && (
          <div style={{ marginTop: 20, padding: "12px 16px", borderRadius: 8, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", fontSize: 13 }}>
            {error}
          </div>
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: 12, marginTop: 24, justifyContent: "flex-end" }}>
          <button type="button" onClick={() => router.push("/admin/artists")} style={{ padding: "11px 24px", borderRadius: 8, background: "transparent", border: "1px solid rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.5)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            Cancel
          </button>
          <button type="submit" disabled={saving} style={{ display: "flex", alignItems: "center", gap: 8, padding: "11px 28px", borderRadius: 8, background: saving ? "rgba(43,46,54,0.5)" : "#2B2E36", border: "1px solid rgba(255,255,255,0.18)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: saving ? "not-allowed" : "pointer", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            <Check size={14} /> {saving ? "Saving…" : editing ? "Save Changes" : "Create Artist"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ArtistFormPage() {
  return (
    <Suspense fallback={<div style={{ padding: 32, color: "#fff" }}>Loading…</div>}>
      <ArtistFormInner />
    </Suspense>
  );
}
