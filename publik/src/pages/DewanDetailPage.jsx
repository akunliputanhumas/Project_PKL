import React, { useEffect, useState } from "react";
import { ATTENDANCE_BADGE } from "../constants.js";
import { downloadOriginalImage } from "../share.js";
import { formatDateLong, formatDateShort, formatTimeWib, safeHttpUrl } from "../utils.js";
import { ArrowLeft, Download } from "../components/Icons.jsx";
import DewanAvatar from "../components/DewanAvatar.jsx";
import { AttendanceBadge } from "../components/Badges.jsx";
import PhotoLightbox from "../components/PhotoLightbox.jsx";

export default function DewanDetailPage({
  dewanId,
  meetings,
  dewan,
  selectedMeetingId,
  loadedDewan,
  syncStatus,
  buildMeetingAttendanceRows,
  onNavigate
}) {
  const [dlLabel, setDlLabel] = useState("Unduh Foto");
  const [downloading, setDownloading] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const activeMeeting = meetings.find((m) => m.id === selectedMeetingId) || meetings[0] || null;
  const activeRows = activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : [];
  let row = activeRows.find((r) => r.dewanId === dewanId) || null;

  if (!row) {
    const member = dewan.find((m) => m.id === dewanId);
    if (member) {
      row = {
        dewanId: member.id,
        nama: String(member.nama || "Anggota Dewan").trim(),
        jabatan: String(member.jabatan || "Anggota DPRD").trim(),
        komisi: String(member.komisi || "").trim(),
        fraksi: String(member.fraksi || "").trim(),
        dapil: String(member.dapil || "").trim(),
        fotoUrl: safeHttpUrl(member.fotoUrl || ""),
        status: "Belum Hadir"
      };
    }
  }

  const fotoUrl = safeHttpUrl(row?.fotoUrl || "");
  useEffect(() => {
    setPhotoFailed(false);
  }, [fotoUrl]);

  useEffect(() => {
    if (row) {
      document.title = `${row.nama} — Daftar Hadir DPRD Kabupaten Brebes`;
    }
  }, [row]);

  if (!row) {
    const stillLoading = !loadedDewan && syncStatus === "syncing";
    return (
      <div className="panel-card p-10 text-center">
        <h1 className="font-serif text-xl font-bold text-slate-900">
          {stillLoading ? "Memuat profil anggota DPRD..." : "Data anggota DPRD tidak ditemukan"}
        </h1>
        <a
          href="#kehadiran"
          onClick={(e) => { e.preventDefault(); onNavigate("kehadiran"); }}
          className="btn-primary mt-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Daftar Hadir
        </a>
      </div>
    );
  }

  const hasWorkingPhoto = Boolean(fotoUrl) && !photoFailed;
  const meetingRecords = [];
  meetings.forEach((m) => {
    const rec = m?.peserta && typeof m.peserta === "object" ? m.peserta[row.dewanId] : null;
    if (!rec) return;
    const st = ATTENDANCE_BADGE[rec.status] ? rec.status : "Belum Hadir";
    if (st === "Hadir") {
      meetingRecords.push({ meeting: m, status: st });
    }
  });

  const handleDownload = async () => {
    if (!fotoUrl || downloading) return;
    setDownloading(true);
    setDlLabel("Mengunduh...");
    try {
      await downloadOriginalImage(fotoUrl, `foto-${row.dewanId || row.nama}`);
      setDlLabel("Terunduh");
      setTimeout(() => setDlLabel("Unduh Foto"), 1600);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <a href="#kehadiran" onClick={(e) => { e.preventDefault(); onNavigate("kehadiran"); }} className="hover:text-parliament-900 font-medium">
            Daftar Hadir Dewan
          </a>
          <span>/</span>
          <span className="font-semibold text-parliament-900">{row.nama}</span>
        </nav>
        <a
          href="#kehadiran"
          onClick={(e) => { e.preventDefault(); onNavigate("kehadiran"); }}
          className="btn-secondary text-xs py-1.5 px-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Daftar Hadir
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          <section className="panel-card p-6 space-y-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
              {hasWorkingPhoto ? (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="w-40 h-52 rounded-xl overflow-hidden border border-[#DCE2EC] bg-[#EEF3F9] shrink-0 flex items-center justify-center cursor-zoom-in group shadow-sm"
                  title="Klik untuk memperbesar foto"
                >
                  <img
                    src={fotoUrl}
                    alt={row.nama}
                    onError={() => setPhotoFailed(true)}
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>
              ) : (
                <DewanAvatar fotoUrl="" nama={row.nama} largeFallback className="w-40 h-52 rounded-xl" textClass="font-serif text-3xl font-bold" />
              )}
              <div className="min-w-0 flex-1 text-center sm:text-left space-y-2">
                {activeMeeting && row.status === "Hadir" && (
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <AttendanceBadge status={row.status} />
                  </div>
                )}
                <h1 className="font-serif text-2xl sm:text-[28px] font-bold text-[#0F1E33] leading-tight">{row.nama}</h1>
                <p className="text-sm font-semibold text-[#B91C1C]">{row.jabatan || "Anggota DPRD"}</p>
                {row.fraksi && <p className="text-xs text-slate-600">{row.fraksi}</p>}
                {hasWorkingPhoto && (
                  <div className="pt-1.5 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2942] hover:bg-[#16385A] text-white text-xs font-semibold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{dlLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DFEE] bg-white hover:border-[#0F2942] text-xs font-semibold text-[#0F2942] transition-colors"
                    >
                      <span>Lihat Foto Penuh</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div>
                <dt className="text-slate-500 font-medium">Jabatan</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{row.jabatan || "Anggota DPRD"}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-medium">Komisi / AKD</dt>
                <dd className="mt-1 text-sm font-semibold text-parliament-900">{row.komisi || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-medium">Fraksi</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{row.fraksi || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500 font-medium">Daerah Pemilihan (Dapil)</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{row.dapil || "—"}</dd>
              </div>
            </dl>

            {activeMeeting && (
              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">Agenda Rapat Aktif</span>
                  <span className="text-slate-500 tabular-nums">
                    {formatDateLong(activeMeeting.tanggal)} · {formatTimeWib(activeMeeting.waktu)}
                  </span>
                </div>
                <div className="text-sm font-semibold text-parliament-900">{activeMeeting.judulRapat}</div>
                <div className="text-slate-600">{activeMeeting.lokasi || "Ruang Rapat DPRD Kabupaten Brebes"}</div>
              </div>
            )}
          </section>

          <section className="panel-card overflow-hidden" data-gsap-reveal>
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Kehadiran pada Agenda Rapat</h2>
            </div>
            {meetingRecords.length > 0 ? (
              <div className="divide-y divide-slate-200">
                {meetingRecords.map((rec) => (
                  <div key={rec.meeting.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 leading-snug">{rec.meeting.judulRapat}</div>
                      <div className="mt-0.5 text-slate-500 tabular-nums">
                        {formatDateShort(rec.meeting.tanggal)} · {formatTimeWib(rec.meeting.waktu)} · {rec.meeting.jenisRapat}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <AttendanceBadge status={rec.status} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500">Belum ada agenda rapat tercatat untuk anggota ini.</div>
            )}
          </section>
        </div>

        <aside className="lg:col-span-4 space-y-5">
          <div className="panel-card p-5 space-y-4" data-gsap-reveal>
            <h2 className="text-sm font-semibold text-slate-900 pb-2.5 border-b border-slate-200">Keanggotaan DPRD Brebes</h2>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-slate-500">Komisi / AKD</dt>
                <dd className="mt-0.5 font-semibold text-zinc-950">{row.komisi || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Fraksi</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">{row.fraksi || "—"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Daerah Pemilihan</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">{row.dapil || "—"}</dd>
              </div>
            </dl>
            <a
              href="#kehadiran"
              onClick={(e) => { e.preventDefault(); onNavigate("kehadiran"); }}
              className="btn-secondary w-full text-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Daftar Hadir Dewan
            </a>
          </div>
        </aside>
      </div>

      <PhotoLightbox
        isOpen={lightboxOpen}
        src={fotoUrl}
        alt={row.nama}
        caption={`${row.nama} — ${row.jabatan || "Anggota DPRD"}${row.fraksi ? ` · ${row.fraksi}` : ""}`}
        downloadName={`foto-${row.dewanId || row.nama}`}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  );
}
