import React from "react";
import { ID_MONTHS_SHORT } from "../constants.js";
import { compareDewanByJabatan, formatDateShort, formatTimeWib, parseISODate } from "../utils.js";
import DewanAvatar from "./DewanAvatar.jsx";

export default function SidebarWidgets({
  allNews,
  upcoming,
  dewan,
  excludeArticleId = "",
  showAgendaNav = true,
  onOpenArticle,
  onOpenAgenda,
  onOpenDewan,
  onNavigate
}) {
  const popularSource = allNews.filter((it) => it.id !== excludeArticleId);
  const popularFive = [...popularSource]
    .sort(
      (a, b) =>
        (Number(b.viewCount) || 0) - (Number(a.viewCount) || 0) ||
        String(b.publishedAt || b.tanggal || "").localeCompare(String(a.publishedAt || a.tanggal || ""))
    )
    .slice(0, 5);
  const nextThree = upcoming.slice(0, 3);
  const featuredDewan = [...dewan.filter((d) => d && d.aktif !== false)]
    .sort(compareDewanByJabatan)
    .slice(0, 4);

  return (
    <aside className="lg:col-span-4 lg:pl-7 lg:border-l lg:border-slate-200 space-y-8" aria-label="Informasi Lainnya">
      <section className="space-y-1">
        <div className="news-section-head">
          <h2 className="news-section-title">{excludeArticleId ? "Berita Lainnya" : "Terpopuler"}</h2>
        </div>
        {popularFive.length > 0 ? (
          <ol className="divide-y divide-slate-200/80">
            {popularFive.map((it, idx) => (
              <li key={it.id} className="py-3 first:pt-2.5">
                <a
                  href={`#berita/${encodeURIComponent(it.id)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenArticle(it.id);
                  }}
                  className="group flex items-start gap-3"
                >
                  <span
                    className={`font-serif text-[26px] font-bold leading-none tabular-nums w-7 shrink-0 pt-0.5 ${
                      idx < 3 ? "text-red-700" : "text-slate-300"
                    }`}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-serif text-[15.5px] font-bold text-slate-900 group-hover:text-red-700 transition-colors leading-[1.32] line-clamp-2">
                      {it.judul}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <span className="font-bold uppercase tracking-wide text-red-700">{it.kategori}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="font-mono tabular-nums">{formatDateShort(it.publishedAt || it.tanggal)}</span>
                    </div>
                  </div>
                </a>
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-3 text-xs text-slate-500">Belum ada berita lainnya.</p>
        )}
      </section>

      {showAgendaNav && (
        <section className="space-y-2">
          <div className="news-section-head">
            <h2 className="news-section-title">Agenda Mendatang</h2>
            {upcoming.length > 0 && (
              <button type="button" onClick={() => onNavigate("agenda")} className="text-xs font-semibold text-[#B91C1C] hover:underline">
                Semua &rarr;
              </button>
            )}
          </div>
          {nextThree.length > 0 ? (
            <div className="divide-y divide-slate-200/80">
              {nextThree.map((ag) => {
                const dt = parseISODate(ag.tanggal);
                const dayNum = dt ? String(dt.getDate()).padStart(2, "0") : "—";
                const monthShort = dt ? ID_MONTHS_SHORT[dt.getMonth()] : "";
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => onOpenAgenda(ag.id)}
                    className="group w-full text-left py-3 flex items-start gap-3"
                  >
                    <div className="w-11 shrink-0 rounded-lg bg-[#0F2942] border border-[#1B3F66] text-white py-1.5 text-center shadow-sm">
                      <div className="text-sm font-bold leading-none tabular-nums">{dayNum}</div>
                      <div className="mt-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#E5BE67]">{monthShort}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-slate-900 group-hover:text-[#B91C1C] transition-colors leading-snug line-clamp-2">
                        {ag.judul}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 truncate tabular-nums">
                        {formatTimeWib(ag.waktu)} &middot; {ag.lokasi || "Gedung DPRD"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-3 text-xs text-slate-500 leading-relaxed">Belum ada agenda mendatang.</p>
          )}
        </section>
      )}

      {featuredDewan.length > 0 && (
        <section className="space-y-2.5">
          <div className="news-section-head">
            <h2 className="news-section-title">Pimpinan DPRD</h2>
            <button type="button" onClick={() => onNavigate("kehadiran")} className="text-xs font-semibold text-red-700 hover:underline">
              Daftar Hadir &rarr;
            </button>
          </div>
          <div className="divide-y divide-slate-200/80">
            {featuredDewan.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onOpenDewan(m.id)}
                className="group w-full text-left py-2.5 flex items-center gap-3 hover:opacity-90 transition-opacity"
              >
                <DewanAvatar fotoUrl={m.fotoUrl} nama={m.nama} className="w-10 h-11 rounded-[2px]" textClass="font-bold text-xs" />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold text-slate-900 group-hover:text-red-700 transition-colors truncate">
                    {m.nama}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{m.jabatan || "Anggota DPRD"}</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}
