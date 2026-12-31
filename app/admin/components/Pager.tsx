"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

const stepStyle = (off: boolean): React.CSSProperties => ({
  display: "flex", alignItems: "center", gap: 4, padding: "8px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700,
  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)",
  color: off ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.6)", cursor: off ? "default" : "pointer",
});

/** "Showing 1–20 of 515" with Prev / page numbers / Next. Hidden when everything fits on one page. */
export default function Pager({ page, perPage, total, onPage }: {
  page: number; perPage: number; total: number; onPage: (page: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  if (totalPages <= 1) return null;
  const go = (e: React.MouseEvent<HTMLButtonElement>, p: number) => {
    onPage(p);
    e.currentTarget.closest("main")?.scrollTo({ top: 0 });   // a new page is read from its top
  };
  const shown = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1);

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 18, gap: 12, flexWrap: "wrap" }}>
      <span style={{ fontSize: 12, color: "rgba(255,255,255,0.35)" }}>
        Showing {(page - 1) * perPage + 1}–{Math.min(page * perPage, total)} of {total}
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <button type="button" disabled={page === 1} onClick={e => go(e, page - 1)} style={stepStyle(page === 1)}>
          <ChevronLeft size={13} /> Prev
        </button>
        {shown.map((p, i) => (
          <span key={p} style={{ display: "flex", alignItems: "center" }}>
            {i > 0 && shown[i - 1] !== p - 1 && <span style={{ color: "rgba(255,255,255,0.25)", padding: "0 4px" }}>…</span>}
            <button
              type="button"
              aria-current={p === page ? "page" : undefined}
              onClick={e => go(e, p)}
              style={{
                minWidth: 32, height: 32, borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 700,
                background: p === page ? "rgba(232,220,192,0.15)" : "rgba(255,255,255,0.04)",
                border: `1px solid ${p === page ? "rgba(232,220,192,0.4)" : "rgba(255,255,255,0.1)"}`,
                color: p === page ? "#E8DCC0" : "rgba(255,255,255,0.5)",
              }}
            >
              {p}
            </button>
          </span>
        ))}
        <button type="button" disabled={page === totalPages} onClick={e => go(e, page + 1)} style={stepStyle(page === totalPages)}>
          Next <ChevronRight size={13} />
        </button>
      </div>
    </div>
  );
}
