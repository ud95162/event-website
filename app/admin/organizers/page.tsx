"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { useAdminData, Organizer } from "../../context/AdminDataContext";
import { Search, Plus, Pencil, Trash2, X, Check } from "lucide-react";
import ImageUpload from "../components/ImageUpload";
import PasswordInput from "../components/PasswordInput";
import { fmtStamp } from "../../lib/stamps";
import { thumb } from "../../lib/images";
import Pager from "../components/Pager";

const PER_PAGE = 12;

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

type FormState = { name: string; logo: string; description: string; banner: string; email: string; phone: string; username: string; password: string; verified: boolean };
const EMPTY: FormState = { name: "", logo: "", description: "", banner: "", email: "", phone: "", username: "", password: "", verified: false };

export default function OrganizersAdminPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { organizers: allOrganizers, addOrganizer, updateOrganizer, deleteOrganizer } = useAdminData();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user && user.role !== "admin") router.replace("/admin");
  }, [user, router]);

  if (user?.role !== "admin") return null;

  const q = search.trim().toLowerCase();
  const organizers = q
    ? allOrganizers.filter(o =>
        [o.name, o.email, o.phone, o.username, o.description]
          .some(v => (v ?? "").toLowerCase().includes(q)))
    : allOrganizers;
  // Clamped, so deleting the last organizer on a page steps back to the one before.
  const currentPage = Math.min(page, Math.max(1, Math.ceil(organizers.length / PER_PAGE)));
  const paged = organizers.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  const set = (key: keyof FormState, val: string | boolean) =>
    setForm(prev => ({ ...prev, [key]: val }));

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY);
    setError("");
    setShowForm(true);
  };

  const openEdit = (o: Organizer) => {
    setEditingId(o.id);
    setError("");
    setForm({
      name: o.name,
      logo: o.logo ?? "",
      description: o.description ?? "",
      banner: o.banner ?? "",
      email: o.email ?? "",
      phone: o.phone ?? "",
      username: o.username ?? "",
      password: "",
      verified: !!o.verified,
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    if (!name) return;
    setSaving(true);
    setError("");
    const payload = {
      name,
      logo: form.logo || undefined,
      description: form.description || undefined,
      banner: form.banner || undefined,
      email: form.email || undefined,
      phone: form.phone || undefined,
      // "" removes a login; leaving it out keeps what is saved.
      username: form.username.trim() || (allOrganizers.find(o => o.id === editingId)?.username ? "" : undefined),
      password: form.password || undefined,
      verified: form.verified,
    };
    const ok = editingId != null
      ? await updateOrganizer({ id: editingId, ...payload })
      : await addOrganizer(payload);
    setSaving(false);
    if (ok) {
      closeForm();
    } else {
      setError("Couldn't save — the server didn't respond. Your inputs are safe; please click again to retry.");
    }
  };

  return (
    <div style={{ padding: 32 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
        <div>
          <p style={{ fontSize: 10, color: "#E8DCC0", fontWeight: 700, letterSpacing: "0.3em", textTransform: "uppercase", marginBottom: 6 }}>Manage</p>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: "#fff", textTransform: "uppercase" }}>Organizers</h1>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", justifyContent: "flex-end" }}>
        <div style={{ position: "relative", width: 280, maxWidth: "100%" }}>
          <Search size={14} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.3)", pointerEvents: "none" }} />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search organizers by name, email or phone…"
            style={{ width: "100%", padding: "9px 12px 9px 34px", borderRadius: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "inherit" }}
          />
        </div>
        <button
          onClick={openAdd}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 8, background: "#2B2E36", border: "1px solid rgba(255,255,255,0.18)", color: "#fff", fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", cursor: "pointer" }}
        >
          <Plus size={14} /> Add Organizer
        </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} style={{ marginBottom: 28, padding: 24, background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <p style={{ fontSize: 10, fontWeight: 800, color: "#E8DCC0", letterSpacing: "0.3em", textTransform: "uppercase" }}>
              {editingId != null ? "Edit Organizer" : "New Organizer"}
            </p>
            <button type="button" onClick={closeForm} style={{ width: 32, height: 32, borderRadius: 7, background: "transparent", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <X size={14} />
            </button>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Name *</label>
            <input style={inputStyle} value={form.name} onChange={e => set("name", e.target.value)} placeholder="Organizer name" required autoFocus />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 24, marginBottom: 20 }}>
            <ImageUpload
              label="Logo"
              value={form.logo}
              onChange={val => set("logo", val)}
              aspectRatio="square"
              hint="Square 1:1 · Recommended 400 × 400 px · PNG, JPG, WEBP · Max 5 MB"
            />
            <ImageUpload
              label="Banner Image"
              value={form.banner}
              onChange={val => set("banner", val)}
              aspectRatio="wide"
              hint="Wide banner 16:5 · Recommended 1600 × 500 px · PNG, JPG, WEBP · Max 5 MB"
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Description</label>
            <textarea style={{ ...inputStyle, height: 90, resize: "vertical" }} value={form.description} onChange={e => set("description", e.target.value)} placeholder="Short description of the organizer…" />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
            <div>
              <label style={labelStyle}>Contact Email</label>
              <input type="email" style={inputStyle} value={form.email} onChange={e => set("email", e.target.value)} placeholder="bookings@organizer.com" />
            </div>
            <div>
              <label style={labelStyle}>Phone Number</label>
              <input type="tel" style={inputStyle} value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+94 77 123 4567" />
            </div>
          </div>

          {/* Login credentials — organizer signs in with these to see only their events' analytics */}
          <div style={{ padding: 16, marginBottom: 20, borderRadius: 10, background: "rgba(232,220,192,0.04)", border: "1px solid rgba(232,220,192,0.15)" }}>
            <p style={{ fontSize: 10, fontWeight: 800, color: "#E8DCC0", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 4 }}>
              Login Access
            </p>
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 14 }}>
              The organizer signs in with these to view analytics for their own events only.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={labelStyle}>Username</label>
                <input
                  style={inputStyle}
                  value={form.username}
                  onChange={e => set("username", e.target.value)}
                  placeholder="e.g. rhythmnation"
                  autoComplete="off"
                />
              </div>
              <div>
                <label style={labelStyle}>Password</label>
                <PasswordInput
                  style={inputStyle}
                  value={form.password}
                  onChange={e => set("password", e.target.value)}
                  placeholder={editingId != null ? "Leave blank to keep current" : "Set a password"}
                  autoComplete="new-password"
                />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 13, color: "rgba(255,255,255,0.8)", alignSelf: "center" }}>
                <input type="checkbox" checked={form.verified} onChange={e => set("verified", e.target.checked)} style={{ width: 16, height: 16, accentColor: "#E8DCC0", cursor: "pointer" }} />
                Verified organizer (blue tick on event pages)
              </label>
            </div>
          </div>

          {error && (
            <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 8, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", fontSize: 13 }}>
              {error}
            </div>
          )}

          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
            <button type="button" onClick={closeForm} style={{ padding: "10px 22px", borderRadius: 8, background: "transparent", border: "1px solid rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.5)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              Cancel
            </button>
            <button type="submit" disabled={saving} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 26px", borderRadius: 8, background: saving ? "rgba(43,46,54,0.5)" : "#2B2E36", border: "1px solid rgba(255,255,255,0.18)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: saving ? "not-allowed" : "pointer", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              <Check size={14} /> {saving ? "Saving…" : editingId != null ? "Save Changes" : "Create"}
            </button>
          </div>
        </form>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
        {paged.map(org => (
          <div key={org.id} style={{ background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, overflow: "hidden" }}>
            {org.banner ? (
              <img src={thumb(org.banner, 600)} loading="lazy" decoding="async" alt="" style={{ width: "100%", height: 90, objectFit: "cover", display: "block" }} />
            ) : (
              <div style={{ height: 90, background: "rgba(255,255,255,0.02)", borderBottom: "1px solid rgba(255,255,255,0.05)" }} />
            )}
            <div style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
                {org.logo ? (
                  <img src={thumb(org.logo, 100)} loading="lazy" decoding="async" alt={org.name} style={{ width: 40, height: 40, borderRadius: 8, objectFit: "cover", border: "1px solid rgba(255,255,255,0.1)" }} />
                ) : (
                  <div style={{ width: 40, height: 40, borderRadius: 8, background: "rgba(232,220,192,0.1)", border: "1px solid rgba(232,220,192,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ fontSize: 15, fontWeight: 900, color: "#E8DCC0" }}>{org.name[0]}</span>
                  </div>
                )}
                <span style={{ fontSize: 14, fontWeight: 700, color: "#fff", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{org.name}</span>
              </div>
              {org.description && (
                <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", lineHeight: 1.5, marginBottom: 12, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {org.description}
                </p>
              )}
              <p style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginBottom: 12 }}>
                Added {fmtStamp(org.createdAt)} · Modified {fmtStamp(org.updatedAt)}
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button
                  onClick={() => openEdit(org)}
                  style={{ width: 30, height: 30, borderRadius: 6, background: "rgba(96,165,250,0.1)", border: "1px solid rgba(96,165,250,0.2)", color: "#60a5fa", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                >
                  <Pencil size={12} />
                </button>
                {confirmDelete === org.id ? (
                  <>
                    <button onClick={() => { deleteOrganizer(org.id); setConfirmDelete(null); }} style={{ width: 30, height: 30, borderRadius: 6, background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Check size={12} /></button>
                    <button onClick={() => setConfirmDelete(null)} style={{ width: 30, height: 30, borderRadius: 6, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={12} /></button>
                  </>
                ) : (
                  <button onClick={() => setConfirmDelete(org.id)} style={{ width: 30, height: 30, borderRadius: 6, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#ef4444", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <Pager page={currentPage} perPage={PER_PAGE} total={organizers.length} onPage={setPage} />

      {organizers.length === 0 && (
        <div style={{ padding: "40px 20px", textAlign: "center", color: "rgba(255,255,255,0.25)", fontSize: 13, background: "#0d0d0d", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12 }}>
          {allOrganizers.length > 0 ? "No organizers match your search." : "No organizers yet."}
        </div>
      )}
    </div>
  );
}
