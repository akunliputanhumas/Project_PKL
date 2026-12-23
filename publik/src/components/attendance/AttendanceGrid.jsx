import React from "react";
import DewanAvatar from "../DewanAvatar.jsx";
import { AttendanceBadge } from "../Badges.jsx";
import { isPresentStatus } from "../../utils.js";

export default function AttendanceGrid({ rows, theme = "light", showStatus = true, onCardOpen }) {
  if (theme === "dark") {
    const clickable = typeof onCardOpen === "function";
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-10 gap-2">
        {rows.map((row) => {
          const present = isPresentStatus(row.status);
          return (
            <div
              key={row.dewanId || row.nama}
              role={clickable && row.dewanId ? "button" : undefined}
              tabIndex={clickable && row.dewanId ? 0 : undefined}
              data-dewan-detail={clickable && row.dewanId ? row.dewanId : undefined}
              onClick={() => clickable && row.dewanId && onCardOpen(row.dewanId)}
              onKeyDown={(e) => {
                if (clickable && row.dewanId && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onCardOpen(row.dewanId);
                }
              }}
              className={`rounded-md bg-zinc-900 border ${
                showStatus && present ? "border-emerald-500/40" : "border-zinc-800"
              } ${clickable ? "cursor-pointer hover:border-zinc-600 transition-colors" : ""} p-2.5 flex flex-col justify-between gap-2 min-w-0`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <DewanAvatar fotoUrl={row.fotoUrl} nama={row.nama} dark className="w-9 h-9 rounded" />
                {showStatus && <AttendanceBadge status={row.status} dark />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white leading-snug line-clamp-2">{row.nama}</div>
                <div className="mt-0.5 text-[10.5px] font-medium text-[#E8C97E] truncate">{row.jabatan || "Anggota"}</div>
                <div className="text-[10px] text-slate-400 truncate">{row.fraksi || row.komisi || ""}</div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <section aria-label="Daftar Kartu Kehadiran Anggota Dewan" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {rows.map((row) => {
        const metaLine = [row.komisi, row.fraksi].filter(Boolean).join(" · ");
        return (
          <article
            key={row.dewanId || row.nama}
            role="button"
            tabIndex={0}
            data-gsap-reveal
            data-motion-card
            data-dewan-detail={row.dewanId}
            onClick={() => row.dewanId && onCardOpen?.(row.dewanId)}
            onKeyDown={(e) => {
              if (row.dewanId && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                onCardOpen?.(row.dewanId);
              }
            }}
            className="panel-card p-2.5 sm:p-3.5 min-w-0 flex flex-col justify-between gap-2.5 cursor-pointer hover:border-zinc-400 hover:shadow-sm transition-colors text-left"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <DewanAvatar fotoUrl={row.fotoUrl} nama={row.nama} className="w-11 h-11 rounded-lg" textClass="font-bold text-xs" />
                {showStatus && <AttendanceBadge status={row.status} />}
              </div>
              <h3 className="mt-2.5 text-[13.5px] font-semibold text-slate-900 leading-snug line-clamp-2">{row.nama}</h3>
              <div className="mt-0.5 text-[11.5px] font-medium text-parliament-900 truncate">{row.jabatan}</div>
              {metaLine && <div className="mt-1 text-[11px] text-slate-500 line-clamp-2">{metaLine}</div>}
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-1 text-[11px] text-slate-500">
              <span className="truncate">{row.dapil || "—"}</span>
              <span className="text-parliament-900 font-semibold shrink-0">Detail</span>
            </div>
          </article>
        );
      })}
    </section>
  );
}
