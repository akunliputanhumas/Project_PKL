import React, { useEffect, useState } from "react";
import { AGENDA_SCHEDULE_BADGE } from "../constants.js";
import { downloadPublicCalendarIcs, formatDateLong, formatTimeWib, getPublicAgendaStatus } from "../utils.js";
import { ArrowLeft, Calendar } from "../components/Icons.jsx";
import { CategoryPill } from "../components/Badges.jsx";
import SidebarWidgets from "../components/SidebarWidgets.jsx";

export default function AgendaDetailPage({
  agendaId,
  jadwal,
  allNews,
  upcoming,
  dewan,
  loadedJadwal,
  syncStatus,
  showAgendaNav = true,
  onOpenArticle,
  onOpenAgenda,
  onOpenDewan,
  onNavigate
}) {
  const [icsLabel, setIcsLabel] = useState("Simpan ke Kalender (.ics)");
  const rawItem = jadwal.find((j) => j.id === agendaId);
  const item = showAgendaNav && rawItem && rawItem.status === "Terjadwal" && rawItem.tampilPublik !== false ? rawItem : null;

  useEffect(() => {
    if (item) {
      document.title = `${item.judul} — Agenda DPRD Kabupaten Brebes`;
    }
  }, [item]);

  if (!item) {
    const stillLoading = !loadedJadwal && syncStatus === "syncing";
    return (
      <div className="panel-card p-10 text-center">
        <h1 className="font-serif text-xl font-bold text-slate-900">
          {stillLoading ? "Memuat detail agenda..." : "Agenda tidak ditemukan"}
        </h1>
        <a
          href="#agenda"
          onClick={(e) => { e.preventDefault(); onNavigate("agenda"); }}
          className="btn-primary mt-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Jadwal Agenda
        </a>
      </div>
    );
  }

  const agendaStatus = getPublicAgendaStatus(item);
  const sb = AGENDA_SCHEDULE_BADGE[agendaStatus] || AGENDA_SCHEDULE_BADGE.Mendatang;

  const handleDownloadIcs = () => {
    if (downloadPublicCalendarIcs(item)) {
      setIcsLabel("Tersimpan (.ics)");
      setTimeout(() => setIcsLabel("Simpan ke Kalender (.ics)"), 1800);
    }
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <a href="#berita" onClick={(e) => { e.preventDefault(); onNavigate("berita"); }} className="hover:text-parliament-900 font-medium">
            Beranda
          </a>
          <span>/</span>
          <a href="#agenda" onClick={(e) => { e.preventDefault(); onNavigate("agenda"); }} className="hover:text-parliament-900 font-medium">
            Jadwal Agenda
          </a>
          <span>/</span>
          <span className="font-semibold text-parliament-900">{item.kategori}</span>
        </nav>
        <a
          href="#agenda"
          onClick={(e) => { e.preventDefault(); onNavigate("agenda"); }}
          className="btn-secondary text-xs py-1.5 px-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Jadwal Agenda
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <article className="panel-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryPill category={item.kategori} />
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border"
                style={{ background: sb.bg, color: sb.text, borderColor: sb.border }}
              >
                {sb.label}
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-[30px] font-bold text-slate-900 leading-tight">{item.judul}</h1>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div>
                <dt className="text-slate-500 font-medium">Hari &amp; Tanggal</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">{formatDateLong(item.tanggal)}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-medium">Waktu</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">{formatTimeWib(item.waktu)}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-medium">Lokasi</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{item.lokasi || "Gedung DPRD Kabupaten Brebes"}</dd>
              </div>
            </dl>

            <div className="pt-2 flex flex-wrap items-center gap-2">
              <button type="button" onClick={handleDownloadIcs} className="btn-secondary text-xs">
                <Calendar className="w-3.5 h-3.5" />
                <span>{icsLabel}</span>
              </button>
            </div>
          </article>
        </div>

        <SidebarWidgets
          allNews={allNews}
          upcoming={upcoming}
          dewan={dewan}
          showAgendaNav={showAgendaNav}
          onOpenArticle={onOpenArticle}
          onOpenAgenda={onOpenAgenda}
          onOpenDewan={onOpenDewan}
          onNavigate={onNavigate}
        />
      </div>
    </>
  );
}
