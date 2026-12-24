import React, { useEffect, useState } from "react";
import {
  downloadPublicCalendarIcs,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  getPublicAgendaStatus,
  getTodayISO,
  isPresentStatus
} from "../utils.js";
import { downloadPublicAttendancePdf } from "../pdf.js";
import { ArrowLeft, Calendar, FileText, UserCheck } from "../components/Icons.jsx";
import { AgendaStatusPill, CategoryPill } from "../components/Badges.jsx";

export default function AgendaDetailPage({
  agendaId,
  agendas = [],
  loadedJadwal,
  syncStatus,
  showAgendaNav = true,
  buildMeetingAttendanceRows,
  onOpenAttendance,
  onOpenAgenda,
  onNavigate
}) {
  const [icsLabel, setIcsLabel] = useState("Simpan ke Kalender (.ics)");
  const [pdfLabel, setPdfLabel] = useState("Unduh Daftar Hadir (PDF)");

  const item = showAgendaNav ? agendas.find((a) => a.id === agendaId) || null : null;

  useEffect(() => {
    if (item) {
      document.title = `${item.judul} — Agenda DPRD Kabupaten Brebes`;
    }
  }, [item]);

  if (!item) {
    const stillLoading = !loadedJadwal && syncStatus === "syncing";
    return (
      <div className="panel-card p-10 text-center">
        <h1 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-50">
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
  const meeting = item.linkedMeeting;
  const hadirRows = meeting ? buildMeetingAttendanceRows(meeting).filter((r) => isPresentStatus(r.status)) : [];
  const otherAgendas = agendas.filter((a) => a.id !== item.id).slice(0, 5);

  const handleDownloadIcs = () => {
    if (downloadPublicCalendarIcs(item)) {
      setIcsLabel("Tersimpan (.ics)");
      setTimeout(() => setIcsLabel("Simpan ke Kalender (.ics)"), 1800);
    }
  };

  const handleDownloadPdf = () => {
    if (!meeting) return;
    const safeSlug = String(meeting.id || meeting.judulRapat || "rapat")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50);
    downloadPublicAttendancePdf(`daftar-hadir-${safeSlug || "dprd-brebes"}-${meeting.tanggal || getTodayISO()}.pdf`, {
      meetingTitle: meeting.judulRapat,
      meetingType: meeting.jenisRapat,
      meetingDateLabel: `${formatDateLong(meeting.tanggal)}${meeting.waktu ? `, ${formatTimeWib(meeting.waktu)}` : ""}`,
      meetingLocation: meeting.lokasi || "Gedung DPRD Kabupaten Brebes",
      exportDateLabel: formatDateLong(getTodayISO()),
      rows: hadirRows
    });
    setPdfLabel("PDF Terunduh");
    setTimeout(() => setPdfLabel("Unduh Daftar Hadir (PDF)"), 1800);
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#1E2E4A]">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <a href="#kehadiran" onClick={(e) => { e.preventDefault(); onNavigate("kehadiran"); }} className="hover:text-[#0F2942] dark:hover:text-[#F0CF7F] font-medium">
            Daftar Hadir
          </a>
          <span>/</span>
          <a href="#agenda" onClick={(e) => { e.preventDefault(); onNavigate("agenda"); }} className="hover:text-[#0F2942] dark:hover:text-[#F0CF7F] font-medium">
            Agenda
          </a>
          <span>/</span>
          <span className="font-semibold text-[#0F2942] dark:text-[#E5BE67]">{item.kategori}</span>
        </nav>
        <a
          href="#agenda"
          onClick={(e) => { e.preventDefault(); onNavigate("agenda"); }}
          className="btn-secondary text-xs py-1.5 px-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Agenda
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <article className="panel-card p-5 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryPill category={item.kategori} />
              <AgendaStatusPill status={agendaStatus} />
            </div>

            <h1 className="font-serif text-2xl sm:text-[30px] font-bold text-slate-900 dark:text-slate-50 leading-tight">{item.judul}</h1>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-slate-200 dark:border-[#22324F] bg-slate-50 dark:bg-[#132038] p-4 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400 font-medium">Hari &amp; Tanggal</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formatDateLong(item.tanggal)}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400 font-medium">Waktu</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formatTimeWib(item.waktu)}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400 font-medium">Lokasi</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{item.lokasi || "Gedung DPRD Kabupaten Brebes"}</dd>
              </div>
            </dl>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              {meeting && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAttendance(meeting.id)}
                    className="btn-primary text-xs"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Lihat Daftar Hadir ({hadirRows.length} Hadir)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="btn-secondary text-xs"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{pdfLabel}</span>
                  </button>
                </>
              )}
              <button type="button" onClick={handleDownloadIcs} className="btn-secondary text-xs">
                <Calendar className="w-3.5 h-3.5" />
                <span>{icsLabel}</span>
              </button>
            </div>
          </article>
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="panel-card p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#0F2942] dark:text-[#E5BE67]">Agenda Lainnya</h2>
            {otherAgendas.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-[#1E2E4A]">
                {otherAgendas.map((ag) => (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => onOpenAgenda(ag.id)}
                    className="w-full text-left py-2.5 first:pt-0 last:pb-0 group"
                  >
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDateShort(ag.tanggal)} · {formatTimeWib(ag.waktu)}
                    </div>
                    <div className="mt-0.5 text-[13px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#0F2942] dark:group-hover:text-[#F0CF7F] line-clamp-2 leading-snug">
                      {ag.judul}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">Belum ada agenda lainnya.</p>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
