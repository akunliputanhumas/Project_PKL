import React from "react";
import DewanAvatar from "../DewanAvatar.jsx";
import { AttendanceBadge } from "../Badges.jsx";
import { isPresentStatus, parseKomisiParts } from "../../utils.js";

export default function AttendanceGrid({
  rows,
  theme = "light",
  showStatus = true,
  isSignage = false,
  onCardOpen
}) {
  const isDark = theme === "dark";
  const clickable = typeof onCardOpen === "function";

  const gridCols = isSignage
    ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3"
    : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4";

  return (
    <section aria-label="Daftar Kartu Kehadiran Anggota Dewan" className={gridCols}>
      {rows.map((row) => {
        const present = isPresentStatus(row.status);
        const komisiTitle = parseKomisiParts(row.komisi).title;
        const metaLine = [komisiTitle, row.fraksi].filter(Boolean).join(" · ");

        const cardCls = isDark
          ? `group rounded-2xl overflow-hidden border bg-[#111B2E] flex flex-col min-w-0 transition-[transform,border-color,box-shadow] duration-200 ${
              showStatus && present
                ? "border-emerald-500/45 shadow-[0_8px_24px_-12px_rgba(16,185,129,0.28)]"
                : "border-[#22324F] shadow-[0_8px_22px_-14px_rgba(0,0,0,0.65)]"
            } ${clickable ? "cursor-pointer hover:-translate-y-0.5 hover:border-[#E5BE67]/70" : ""}`
          : `group rounded-2xl overflow-hidden border bg-white flex flex-col min-w-0 transition-[transform,border-color,box-shadow] duration-200 ${
              showStatus && present
                ? "border-emerald-300 shadow-[0_6px_18px_-10px_rgba(16,185,129,0.22)]"
                : "border-[#DCE2EC] shadow-[0_4px_14px_-8px_rgba(15,41,66,0.12)]"
            } ${clickable ? "cursor-pointer hover:-translate-y-0.5 hover:border-[#0F2942]/45 hover:shadow-[0_12px_26px_-12px_rgba(15,41,66,0.2)]" : ""}`;

        return (
          <article
            key={row.dewanId || row.nama}
            role={clickable && row.dewanId ? "button" : undefined}
            tabIndex={clickable && row.dewanId ? 0 : undefined}
            data-gsap-reveal={!isSignage ? "" : undefined}
            data-dewan-detail={clickable && row.dewanId ? row.dewanId : undefined}
            onClick={() => clickable && row.dewanId && onCardOpen(row.dewanId)}
            onKeyDown={(e) => {
              if (clickable && row.dewanId && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                onCardOpen(row.dewanId);
              }
            }}
            className={cardCls}
          >
            <div className={`relative w-full aspect-[4/4.6] overflow-hidden ${isDark ? "bg-[#0B1324]" : "bg-[#EAF0F7]"}`}>
              <DewanAvatar
                fotoUrl={row.fotoUrl}
                nama={row.nama}
                dark={isDark}
                className="w-full h-full border-0 rounded-none transition-transform duration-300 group-hover:scale-[1.03]"
                textClass="font-serif text-3xl font-bold"
              />
              {showStatus && (
                <div className="absolute top-2.5 right-2.5 shadow-sm">
                  <AttendanceBadge status={row.status} dark={isDark} />
                </div>
              )}
            </div>

            <div className={`flex-1 flex flex-col justify-between p-3 sm:p-3.5 text-center border-t ${
              isDark ? "border-[#22324F]" : "border-[#E6ECF4]"
            }`}>
              <div className="min-w-0">
                <h3 className={`text-[13.5px] sm:text-sm font-bold leading-snug line-clamp-2 ${
                  isDark ? "text-slate-50" : "text-[#0F1E33]"
                }`}>
                  {row.nama}
                </h3>
                <div className={`mt-1 text-[11.5px] font-semibold truncate ${
                  isDark ? "text-[#E5BE67]" : "text-[#B91C1C]"
                }`}>
                  {row.jabatan || "Anggota DPRD"}
                </div>
                {metaLine && (
                  <div className={`mt-1 text-[11px] line-clamp-2 leading-snug ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}>
                    {metaLine}
                  </div>
                )}
              </div>

              {!isSignage && (
                <div className={`mt-2.5 pt-2 border-t flex items-center justify-between gap-1.5 text-[11px] ${
                  isDark ? "border-[#1D2B44] text-slate-400" : "border-[#EDF1F7] text-slate-500"
                }`}>
                  <span className="truncate">{row.dapil || "—"}</span>
                  <span className={`font-semibold shrink-0 ${isDark ? "text-[#E5BE67]" : "text-[#0F2942]"}`}>
                    Detail &rarr;
                  </span>
                </div>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
