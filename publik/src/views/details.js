import { AGENDA_SCHEDULE_BADGE, ATTENDANCE_BADGE } from "../constants.js";
import {
  esc,
  safeHttpUrl,
  safeHttpsUrl,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  formatCheckedIn,
  getInitials,
  isPresentStatus,
  renderAttendanceBadge,
  renderCategoryPill,
  getPublicAgendaStatus,
  icon
} from "../utils.js";

export function createDetailViews(ctx) {
  const {
    state,
    getPublishedNews,
    getUpcomingAgendas,
    getSortedMeetings,
    buildMeetingAttendanceRows,
    renderSidebarWidgets,
    renderErrorBanner,
    updateDocumentMeta
  } = ctx;

function renderDewanDetailPageView() {
  updateDocumentMeta(null);
  const meetings = getSortedMeetings();
  const activeMeeting = meetings.find((m) => m.id === state.absensi.selectedMeetingId) || meetings[0] || null;
  const activeRows = activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : [];
  let row = activeRows.find((r) => r.dewanId === state.dewanDetailId) || null;

  if (!row) {
    const member = state.dewan.find((m) => m.id === state.dewanDetailId);
    if (member) {
      row = {
        dewanId: member.id,
        nama: String(member.nama || "Anggota Dewan").trim(),
        jabatan: String(member.jabatan || "Anggota DPRD").trim(),
        komisi: String(member.komisi || "").trim(),
        fraksi: String(member.fraksi || "").trim(),
        dapil: String(member.dapil || "").trim(),
        fotoUrl: safeHttpUrl(member.fotoUrl || ""),
        status: "Belum Hadir",
        checkedInAt: ""
      };
    }
  }

  if (!row) {
    const stillLoading = !state.loaded.dewan && state.syncStatus === "syncing";
    return `
      ${renderErrorBanner()}
      <div class="panel-card p-10 text-center">
        <h1 class="font-serif text-xl font-bold text-slate-900">
          ${stillLoading ? "Memuat profil anggota DPRD..." : "Data anggota DPRD tidak ditemukan"}
        </h1>
        <a href="#kehadiran" data-nav-jump="kehadiran" class="btn-primary mt-5">
          ${icon("arrowLeft", "w-4 h-4")}
          Kembali ke Daftar Hadir
        </a>
      </div>
    `;
  }

  document.title = `${row.nama} — Daftar Hadir DPRD Kabupaten Brebes`;
  const fotoUrl = safeHttpUrl(row.fotoUrl);
  const checkIn = row.status === "Hadir" && row.checkedInAt ? formatCheckedIn(row.checkedInAt) : "";

  const meetingRecords = [];
  const summary = { total: 0, hadir: 0, izinSakit: 0, belum: 0 };
  meetings.forEach((m) => {
    const rec = m?.peserta && typeof m.peserta === "object" ? m.peserta[row.dewanId] : null;
    if (!rec) return;
    const st = ATTENDANCE_BADGE[rec.status] ? rec.status : "Belum Hadir";
    summary.total += 1;
    if (st === "Hadir") summary.hadir += 1;
    else if (st === "Izin" || st === "Sakit") summary.izinSakit += 1;
    else summary.belum += 1;
    meetingRecords.push({
      meeting: m,
      status: st,
      checkedInAt: formatCheckedIn(rec.checkedInAt || "")
    });
  });

  return `
    ${renderErrorBanner()}

    <div class="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
      <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <a href="#berita" data-nav-jump="berita" class="hover:text-parliament-900 font-medium">Beranda</a>
        <span>/</span>
        <a href="#kehadiran" data-nav-jump="kehadiran" class="hover:text-parliament-900 font-medium">Daftar Hadir Dewan</a>
        <span>/</span>
        <span class="font-semibold text-parliament-900">${esc(row.nama)}</span>
      </nav>
      <a href="#kehadiran" data-nav-jump="kehadiran" class="btn-secondary text-xs py-1.5 px-3">
        ${icon("arrowLeft", "w-3.5 h-3.5")}
        Kembali ke Daftar Hadir
      </a>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="lg:col-span-8 space-y-5">
        <section class="panel-card p-6 space-y-6">
          <div class="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            ${
              fotoUrl
                ? `<a href="${esc(fotoUrl)}" target="_blank" rel="noopener noreferrer" class="w-36 h-44 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 flex items-center justify-center" title="Buka foto penuh di tab baru">
                    <img src="${esc(fotoUrl)}" alt="${esc(row.nama)}" class="w-full h-full object-contain" />
                  </a>`
                : `<div class="w-36 h-44 rounded-lg bg-parliament-100 text-parliament-900 border border-[#C6D8EF] flex items-center justify-center text-3xl font-bold shrink-0">${esc(getInitials(row.nama))}</div>`
            }
            <div class="min-w-0 flex-1 text-center sm:text-left space-y-2">
              <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                ${activeMeeting ? renderAttendanceBadge(row.status) : ""}
              </div>
              <h1 class="font-serif text-2xl sm:text-[28px] font-bold text-slate-900 leading-tight">${esc(row.nama)}</h1>
              <p class="text-sm font-semibold text-parliament-900">${esc(row.jabatan || "Anggota DPRD")}</p>
              ${row.fraksi ? `<p class="text-xs text-slate-600">${esc(row.fraksi)}</p>` : ""}
              ${fotoUrl ? `
                <div class="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                  <button type="button" id="dewan-download-photo" data-photo-url="${esc(fotoUrl)}" data-photo-slug="${esc(row.dewanId || row.nama)}" class="inline-flex items-center gap-1 text-xs font-semibold text-parliament-900 hover:underline">
                    ${icon("download", "w-3.5 h-3.5")}
                    <span>Unduh Foto</span>
                  </button>
                  <a href="${esc(fotoUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-parliament-900 hover:underline">
                    Lihat Foto Penuh
                    ${icon("external", "w-3.5 h-3.5")}
                  </a>
                </div>
              ` : ""}
            </div>
          </div>

          <dl class="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <dt class="text-slate-500 font-medium">Jabatan</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(row.jabatan || "Anggota DPRD")}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Komisi / AKD</dt>
              <dd class="mt-1 text-sm font-semibold text-parliament-900">${esc(row.komisi || "—")}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Fraksi</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(row.fraksi || "—")}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Daerah Pemilihan (Dapil)</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(row.dapil || "—")}</dd>
            </div>
          </dl>

          ${
            activeMeeting
              ? `<div class="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-semibold text-slate-900">Agenda Rapat Aktif</span>
                    <span class="text-slate-500 tabular-nums">${esc(formatDateLong(activeMeeting.tanggal))} · ${esc(formatTimeWib(activeMeeting.waktu))}</span>
                  </div>
                  <div class="text-sm font-semibold text-parliament-900">${esc(activeMeeting.judulRapat)}</div>
                  <div class="text-slate-600">${esc(activeMeeting.lokasi || "Ruang Rapat DPRD Kabupaten Brebes")}</div>
                </div>`
              : ""
          }
        </section>

        <section class="panel-card overflow-hidden" data-gsap-reveal>
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-slate-900">Kehadiran pada Agenda Rapat</h2>
          </div>
          ${
            meetingRecords.length
              ? `<div class="divide-y divide-slate-200">
                  ${meetingRecords
                    .map(
                      (rec) => `
                        <div class="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div class="min-w-0">
                            <div class="font-semibold text-slate-900 leading-snug">${esc(rec.meeting.judulRapat)}</div>
                            <div class="mt-0.5 text-slate-500 tabular-nums">
                              ${esc(formatDateShort(rec.meeting.tanggal))} · ${esc(formatTimeWib(rec.meeting.waktu))} · ${esc(rec.meeting.jenisRapat)}
                            </div>
                          </div>
                          <div class="flex items-center gap-2 shrink-0">
                            ${renderAttendanceBadge(rec.status)}
                          </div>
                        </div>
                      `
                    )
                    .join("")}
                </div>`
              : `<div class="p-6 text-center text-xs text-slate-500">Belum ada agenda rapat tercatat untuk anggota ini.</div>`
          }
        </section>
      </div>

      <aside class="lg:col-span-4 space-y-5">
        <div class="panel-card p-5 space-y-4" data-gsap-reveal>
          <h2 class="text-sm font-semibold text-slate-900 pb-2.5 border-b border-slate-200">Keanggotaan DPRD Brebes</h2>
          <dl class="space-y-2.5 text-xs">
            <div>
              <dt class="text-slate-500">Komisi / AKD</dt>
              <dd class="mt-0.5 font-semibold text-zinc-950">${esc(row.komisi || "—")}</dd>
            </div>
            <div>
              <dt class="text-slate-500">Fraksi</dt>
              <dd class="mt-0.5 font-semibold text-slate-900">${esc(row.fraksi || "—")}</dd>
            </div>
            <div>
              <dt class="text-slate-500">Daerah Pemilihan</dt>
              <dd class="mt-0.5 font-semibold text-slate-900">${esc(row.dapil || "—")}</dd>
            </div>
          </dl>
          <a href="#kehadiran" data-nav-jump="kehadiran" class="btn-secondary w-full text-xs">
            ${icon("arrowLeft", "w-3.5 h-3.5")}
            Daftar Hadir Dewan
          </a>
        </div>
      </aside>
    </div>
  `;
}


function renderAgendaDetailPageView() {
  updateDocumentMeta(null);
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();
  const rawItem = state.jadwal.find((j) => j.id === state.agendaDetailId);
  const item = rawItem && rawItem.status === "Terjadwal" ? rawItem : null;

  if (!item) {
    const stillLoading = !state.loaded.jadwal && state.syncStatus === "syncing";
    return `
      ${renderErrorBanner()}
      <div class="panel-card p-10 text-center">
        <h1 class="font-serif text-xl font-bold text-slate-900">
          ${stillLoading ? "Memuat detail agenda..." : "Agenda tidak ditemukan"}
        </h1>
        <a href="#agenda" data-nav-jump="agenda" class="btn-primary mt-5">
          ${icon("arrowLeft", "w-4 h-4")}
          Kembali ke Jadwal Agenda
        </a>
      </div>
    `;
  }

  document.title = `${item.judul} — Agenda DPRD Kabupaten Brebes`;
  const agendaStatus = getPublicAgendaStatus(item);
  const sb = AGENDA_SCHEDULE_BADGE[agendaStatus] || AGENDA_SCHEDULE_BADGE.Mendatang;

  return `
    ${renderErrorBanner()}

    <div class="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
      <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <a href="#berita" data-nav-jump="berita" class="hover:text-parliament-900 font-medium">Beranda</a>
        <span>/</span>
        <a href="#agenda" data-nav-jump="agenda" class="hover:text-parliament-900 font-medium">Jadwal Agenda</a>
        <span>/</span>
        <span class="font-semibold text-parliament-900">${esc(item.kategori)}</span>
      </nav>
      <a href="#agenda" data-nav-jump="agenda" class="btn-secondary text-xs py-1.5 px-3">
        ${icon("arrowLeft", "w-3.5 h-3.5")}
        Kembali ke Jadwal Agenda
      </a>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="lg:col-span-8">
        <article class="panel-card p-6 sm:p-8 space-y-6">
          <div class="flex flex-wrap items-center gap-2">
            ${renderCategoryPill(item.kategori)}
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border" style="background:${sb.bg};color:${sb.text};border-color:${sb.border};">
              ${esc(sb.label)}
            </span>
          </div>

          <h1 class="font-serif text-2xl sm:text-[30px] font-bold text-slate-900 leading-tight">${esc(item.judul)}</h1>

          <dl class="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <dt class="text-slate-500 font-medium">Hari &amp; Tanggal</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900 tabular-nums">${esc(formatDateLong(item.tanggal))}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Waktu</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900 tabular-nums">${esc(formatTimeWib(item.waktu))}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Lokasi</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(item.lokasi || "Gedung DPRD Kabupaten Brebes")}</dd>
            </div>
          </dl>

          <div class="pt-2 flex flex-wrap items-center gap-2">
            <button type="button" id="agenda-download-ics" class="btn-secondary text-xs">
              ${icon("calendar", "w-3.5 h-3.5")}
              <span>Simpan ke Kalender (.ics)</span>
            </button>
          </div>
        </article>
      </div>

      ${renderSidebarWidgets(allNews, upcoming, meetings)}
    </div>
  `;
}


  return { renderDewanDetailPageView, renderAgendaDetailPageView };
}
