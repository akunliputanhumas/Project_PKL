import {
  esc,
  safeHttpUrl,
  safeHttpsUrl,
  getTodayISO,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  formatCheckedIn,
  getInitials,
  isPresentStatus,
  renderAttendanceBadge,
  formatWibClockNow,
  buildArticleExcerpt,
  compareDewanByJabatan,
  icon
} from "../utils.js";
import {
  renderAttendanceKomisiBoxes,
  renderAttendanceCylinder3D
} from "../attendance/display.js";

export function createSignageView(ctx) {
  const {
    state,
    getPublishedNews,
    getUpcomingAgendas,
    getSortedMeetings,
    buildMeetingAttendanceRows,
    updateDocumentMeta
  } = ctx;

function renderSignageView() {
  updateDocumentMeta(null);
  document.title = "Layar TV Informasi — DPRD Kabupaten Brebes";
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();
  const allActiveDewan = [...state.dewan]
    .filter((d) => d && d.aktif !== false)
    .sort(compareDewanByJabatan);

  if (!state.signage.userPicked && meetings.length > 0 && (state.signage.selectedMeetingId === "" || state.signage.selectedMeetingId === "__all_dewan__")) {
    state.signage.selectedMeetingId = meetings.some((m) => m.id === state.absensi.selectedMeetingId)
      ? state.absensi.selectedMeetingId
      : meetings[0].id;
  } else if (!state.signage.selectedMeetingId) {
    state.signage.selectedMeetingId = meetings.length > 0 ? meetings[0].id : "__all_dewan__";
  } else if (
    state.signage.selectedMeetingId !== "__all_dewan__" &&
    state.signage.selectedMeetingId !== "__berita__" &&
    !meetings.some((m) => m.id === state.signage.selectedMeetingId)
  ) {
    state.signage.selectedMeetingId = meetings.length > 0 ? meetings[0].id : "__all_dewan__";
  }

  const activeMeeting =
    state.signage.selectedMeetingId !== "__all_dewan__" && state.signage.selectedMeetingId !== "__berita__"
      ? meetings.find((m) => m.id === state.signage.selectedMeetingId) || null
      : null;
  const rows = activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : [];
  const todayLabel = formatDateLong(getTodayISO());
  const tickerItem = allNews[0] || upcoming[0] || null;
  const isFullscreen = typeof document !== "undefined" && Boolean(document.fullscreenElement);

  const selectorOptionsHtml = `
    ${meetings.length > 0 ? `
      <optgroup label="Agenda Rapat Dewan (${meetings.length})">
        ${meetings.map((m) => `
          <option value="${esc(m.id)}" ${m.id === state.signage.selectedMeetingId ? "selected" : ""}>
            ${esc(formatDateShort(m.tanggal))} — ${esc(m.judulRapat)} (${esc(m.jenisRapat)})
          </option>
        `).join("")}
      </optgroup>
    ` : ""}
    <optgroup label="Tampilan Lainnya">
      <option value="__all_dewan__" ${state.signage.selectedMeetingId === "__all_dewan__" ? "selected" : ""}>
        Daftar Seluruh Anggota DPRD (${allActiveDewan.length})
      </option>
      <option value="__berita__" ${state.signage.selectedMeetingId === "__berita__" ? "selected" : ""}>
        Berita &amp; Agenda Mendatang
      </option>
    </optgroup>
  `;

  const signageModeBarHtml = (showAutoPlay = true) => `
    <div class="flex flex-wrap items-center gap-1.5 max-w-full">
      <div class="inline-flex flex-wrap items-center rounded-md border border-zinc-800 bg-zinc-950 p-0.5 max-w-full" role="tablist" aria-label="Mode tampilan layar ruang sidang">
        <button type="button" data-signage-mode="komisi" class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors ${state.signage.displayMode === "komisi" ? "bg-white text-zinc-950" : "text-zinc-300 hover:text-white"}">
          ${icon("layers", "w-3.5 h-3.5")}
          <span>Per Komisi</span>
        </button>
        <button type="button" data-signage-mode="cylinder" class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors ${state.signage.displayMode === "cylinder" ? "bg-white text-zinc-950" : "text-zinc-300 hover:text-white"}">
          ${icon("orbit", "w-3.5 h-3.5")}
          <span>Silinder 3D</span>
        </button>
        <button type="button" data-signage-mode="grid" class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors ${state.signage.displayMode === "grid" ? "bg-white text-zinc-950" : "text-zinc-300 hover:text-white"}">
          ${icon("grid", "w-3.5 h-3.5")}
          <span>Grid</span>
        </button>
      </div>
      ${showAutoPlay && state.signage.displayMode === "komisi" ? `
        <button type="button" id="signage-toggle-autoplay" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] sm:text-xs font-medium text-zinc-200 transition-colors shrink-0">
          ${icon(state.signage.autoPlay ? "pause" : "play", "w-3 h-3")}
          <span>${state.signage.autoPlay ? "Auto-Jalan" : "Dijeda"}</span>
        </button>
      ` : ""}
    </div>
  `;

  let mainZoneHtml = "";
  if (activeMeeting) {
    const meetingBodyHtml = rows.length
      ? (state.signage.displayMode === "komisi"
        ? renderAttendanceKomisiBoxes(rows, {
            theme: "dark",
            mode: "columns",
            collapsedMap: state.signage.collapsedKomisi,
            clickable: false,
            showStatus: true
          })
        : state.signage.displayMode === "cylinder"
          ? renderAttendanceCylinder3D(rows, {
              theme: "dark",
              komisiFilter: state.signage.cylinderKomisi,
              batchIndex: state.signage.cylinderBatch,
              autoPlay: state.signage.autoPlay,
              clickable: false,
              showStatus: true
            })
          : `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-10 gap-2">
              ${rows.map((row) => {
                const present = isPresentStatus(row.status);
                const badgeStyle = present
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                  : "bg-slate-800/80 text-slate-300 border-slate-600/60";
                const dotStyle = present ? "bg-emerald-400" : "bg-slate-400";
                return `
                  <div class="rounded-md bg-zinc-900 border ${present ? "border-emerald-500/40" : "border-white/10"} p-2.5 flex flex-col justify-between gap-2 min-w-0">
                    <div class="flex items-start justify-between gap-1.5">
                      ${row.fotoUrl
                        ? `<img src="${esc(row.fotoUrl)}" alt="${esc(row.nama)}" loading="lazy" data-dewan-img="true" class="w-9 h-9 rounded object-cover object-top border border-white/15 shrink-0" />
                           <div class="hidden w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-zinc-700/30 items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(row.nama))}</div>`
                        : `<div class="w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-zinc-700/30 flex items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(row.nama))}</div>`}
                      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${badgeStyle} shrink-0">
                        <span class="w-1.5 h-1.5 rounded-full ${dotStyle}"></span>
                        ${present ? "Hadir" : "Tidak Hadir"}
                      </span>
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-white leading-snug line-clamp-2">${esc(row.nama)}</div>
                      <div class="mt-0.5 text-[10.5px] font-medium text-[#E8C97E] truncate">${esc(row.jabatan || "Anggota")}</div>
                      <div class="text-[10px] text-slate-400 truncate">${esc(row.fraksi || row.komisi || "")}</div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `)
      : `<div class="rounded-lg bg-zinc-900 border border-white/10 p-8 text-center text-sm text-slate-300">Menunggu pencatatan kehadiran anggota dewan pada agenda ini.</div>`;

    mainZoneHtml = `
      <section class="flex flex-col gap-4 min-w-0">
        <div class="rounded-lg bg-zinc-900 border border-zinc-700/40 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-0.5 rounded bg-red-700 text-white text-[11px] font-bold uppercase tracking-[0.12em]">
                ${esc(activeMeeting.jenisRapat || "Rapat DPRD")}
              </span>
              <span class="font-mono text-xs text-[#E8C97E] tabular-nums">
                ${esc(formatDateLong(activeMeeting.tanggal))} · ${esc(formatTimeWib(activeMeeting.waktu))}
              </span>
            </div>
            <h1 class="mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight">
              ${esc(activeMeeting.judulRapat)}
            </h1>
            <div class="mt-1.5 text-xs text-slate-300 inline-flex items-center gap-1.5">
              ${icon("pin", "w-3.5 h-3.5 text-[#DFB864] shrink-0")}
              <span>${esc(activeMeeting.lokasi || "Gedung DPRD Kabupaten Brebes")}</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            ${signageModeBarHtml(true)}
            ${meetings.length > 1 ? `
              <div class="flex items-center gap-1.5">
                <button type="button" id="signage-prev-meeting" class="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors" aria-label="Agenda sebelumnya">&larr;</button>
                <button type="button" id="signage-next-meeting" class="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors" aria-label="Agenda berikutnya">&rarr;</button>
              </div>
            ` : ""}
          </div>
        </div>

        ${meetingBodyHtml}
      </section>
    `;
  } else if (state.signage.selectedMeetingId === "__all_dewan__") {
    const allDewanRows = allActiveDewan.map((m) => ({
      dewanId: m.id,
      nama: m.nama,
      jabatan: m.jabatan,
      komisi: m.komisi,
      fraksi: m.fraksi,
      dapil: m.dapil,
      fotoUrl: m.fotoUrl || "",
      status: ""
    }));
    const allDewanBodyHtml = allDewanRows.length
      ? (state.signage.displayMode === "komisi"
        ? renderAttendanceKomisiBoxes(allDewanRows, {
            theme: "dark",
            mode: "columns",
            collapsedMap: state.signage.collapsedKomisi,
            clickable: false,
            showStatus: false
          })
        : state.signage.displayMode === "cylinder"
          ? renderAttendanceCylinder3D(allDewanRows, {
              theme: "dark",
              komisiFilter: state.signage.cylinderKomisi,
              batchIndex: state.signage.cylinderBatch,
              autoPlay: state.signage.autoPlay,
              clickable: false,
              showStatus: false
            })
          : `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-10 gap-2">
              ${allActiveDewan.map((m) => {
                const photo = safeHttpUrl(m.fotoUrl || "");
                return `
                  <div class="rounded-md bg-zinc-900 border border-white/10 p-2.5 flex flex-col justify-between gap-2 min-w-0">
                    <div class="flex items-center gap-2">
                      ${photo
                        ? `<img src="${esc(photo)}" alt="${esc(m.nama)}" loading="lazy" data-dewan-img="true" class="w-9 h-9 rounded object-cover object-top border border-white/15 shrink-0" />
                           <div class="hidden w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-zinc-700/30 items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(m.nama))}</div>`
                        : `<div class="w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-zinc-700/30 flex items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(m.nama))}</div>`}
                      <div class="min-w-0 flex-1">
                        <div class="text-[10.5px] font-semibold text-[#E8C97E] truncate">${esc(m.jabatan || "Anggota")}</div>
                        <div class="text-[10px] text-slate-400 truncate">${esc(m.fraksi || "")}</div>
                      </div>
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-white leading-snug line-clamp-2">${esc(m.nama)}</div>
                      <div class="mt-0.5 text-[10px] text-slate-400 truncate">${esc(m.komisi || "")}</div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `)
      : `<div class="rounded-lg bg-zinc-900 border border-white/10 p-8 text-center text-sm text-slate-300">Belum ada data anggota DPRD tercatat.</div>`;

    mainZoneHtml = `
      <section class="flex flex-col gap-4 min-w-0">
        <div class="rounded-lg bg-zinc-900 border border-zinc-700/40 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="px-2.5 py-0.5 rounded bg-red-700 text-white text-[11px] font-bold uppercase tracking-[0.12em]">
              Periode 2024–2029
            </span>
            <h1 class="mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight">
              Anggota DPRD Kabupaten Brebes
            </h1>
            <p class="mt-1 text-xs text-slate-300">
              ${meetings.length > 0 ? "Pilih agenda rapat di bagian atas untuk menampilkan status kehadiran rapat." : "Belum ada agenda rapat aktif tercatat — menampilkan seluruh anggota dewan urut jabatan."}
            </p>
          </div>
          ${signageModeBarHtml(true)}
        </div>

        ${allDewanBodyHtml}
      </section>
    `;
  } else {
    mainZoneHtml = `
      <section class="flex flex-col gap-4 min-w-0">
        ${allNews[0] ? `
          <article class="rounded-lg bg-zinc-900 border border-zinc-700/40 overflow-hidden flex flex-col lg:flex-row">
            ${safeHttpsUrl(allNews[0].thumbnailUrl) ? `
              <div class="lg:w-1/2 aspect-[16/10] lg:aspect-auto bg-zinc-950">
                <img src="${esc(safeHttpsUrl(allNews[0].thumbnailUrl))}" alt="${esc(allNews[0].judul)}" class="w-full h-full object-cover" />
              </div>
            ` : ""}
            <div class="p-6 flex-1 flex flex-col justify-center">
              <span class="inline-flex w-fit px-2.5 py-0.5 rounded bg-red-700 text-white text-[10.5px] font-bold uppercase tracking-[0.12em]">${esc(allNews[0].kategori)}</span>
              <h1 class="mt-3 font-serif text-2xl sm:text-3xl font-bold text-white leading-tight">${esc(allNews[0].judul)}</h1>
              <p class="mt-3 text-sm text-slate-300 leading-relaxed line-clamp-3">${esc(buildArticleExcerpt(allNews[0]))}</p>
              <div class="mt-4 font-mono text-xs text-[#E8C97E]">${esc(formatDateLong(allNews[0].publishedAt || allNews[0].tanggal))} · ${esc(allNews[0].lokasi || "DPRD Kabupaten Brebes")}</div>
            </div>
          </article>
        ` : `<div class="rounded-lg bg-zinc-900 border border-white/10 p-10 text-center text-slate-300">Menunggu publikasi berita atau agenda rapat DPRD Kabupaten Brebes.</div>`}
      </section>
    `;
  }

  return `
    <div class="min-h-[100dvh] bg-zinc-950 text-white flex flex-col">
      <header class="bg-zinc-900 border-b-2 border-zinc-700 px-3 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div class="flex items-center justify-between gap-2 min-w-0">
          <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img src="./favicon.svg" alt="Lambang DPRD" class="w-8 h-8 sm:w-10 sm:h-10 rounded-md shrink-0" />
            <div class="min-w-0">
              <div class="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-[#E8C97E] truncate">Layar Informasi Resmi</div>
              <div class="font-serif text-base sm:text-xl font-bold text-white leading-tight truncate">DPRD Kabupaten Brebes</div>
            </div>
          </div>
          <div class="flex lg:hidden items-center gap-1.5 shrink-0">
            <button type="button" data-signage-fullscreen class="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors">
              ${isFullscreen ? "Normal" : "Penuh"}
            </button>
            <button type="button" data-signage-exit class="px-2.5 py-1.5 rounded border border-white/20 hover:bg-white/10 text-[11px] font-semibold text-slate-200 transition-colors">
              Keluar
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:justify-end min-w-0 w-full lg:w-auto">
          <div class="w-full lg:w-[320px] max-w-full">
            <label for="signage-meeting-select" class="sr-only">Pilih Agenda Rapat atau Tampilan Layar TV</label>
            <select
              id="signage-meeting-select"
              class="w-full h-9 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-xs font-medium text-white focus:outline-none focus:border-zinc-400 cursor-pointer"
            >
              ${selectorOptionsHtml}
            </select>
          </div>

          <div class="hidden lg:block text-right shrink-0">
            <div id="signage-clock" class="font-mono text-lg sm:text-xl font-bold text-zinc-300 tabular-nums leading-none">${esc(formatWibClockNow())}</div>
            <div class="text-[10.5px] text-slate-300 mt-0.5">${esc(todayLabel)}</div>
          </div>
          <div class="hidden lg:flex items-center gap-1.5 pl-2 border-l border-white/15 shrink-0">
            <button type="button" id="signage-fullscreen-btn" data-signage-fullscreen class="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors">
              ${isFullscreen ? "Keluar Penuh" : "Layar Penuh"}
            </button>
            <button type="button" id="signage-exit-btn" data-signage-exit class="px-3 py-1.5 rounded border border-white/20 hover:bg-white/10 text-xs font-semibold text-slate-200 transition-colors">
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div class="flex-1 p-3 sm:p-5 space-y-4">
        ${mainZoneHtml}

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <section class="rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div class="px-4 py-2.5 bg-zinc-950/60 border-b border-zinc-800 flex items-center justify-between">
              <h2 class="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-200">Agenda Kedewanan Mendatang</h2>
              <span class="font-mono text-xs text-zinc-400">${upcoming.length}</span>
            </div>
            <div class="divide-y divide-zinc-800 max-h-[320px] overflow-y-auto overscroll-contain">
              ${upcoming.length
                ? upcoming.map((ag) => `
                  <div class="px-4 py-3">
                    <div class="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                      <span>${esc(formatDateShort(ag.tanggal))} · ${esc(formatTimeWib(ag.waktu))}</span>
                      <span class="text-zinc-300">${esc(ag.kategori)}</span>
                    </div>
                    <div class="mt-1 text-sm font-semibold text-white leading-snug line-clamp-2">${esc(ag.judul)}</div>
                    <div class="mt-0.5 text-xs text-zinc-400 truncate">${esc(ag.lokasi || "Gedung DPRD Kabupaten Brebes")}</div>
                  </div>
                `).join("")
                : `<div class="p-4 text-xs text-zinc-400">Belum ada agenda mendatang terjadwal.</div>`}
            </div>
          </section>

          <section class="rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div class="px-4 py-2.5 bg-zinc-950/60 border-b border-zinc-800 flex items-center justify-between">
              <h2 class="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-200">Publikasi Berita Terbaru</h2>
              <span class="font-mono text-xs text-zinc-400">${allNews.length}</span>
            </div>
            <div class="divide-y divide-zinc-800 max-h-[320px] overflow-y-auto overscroll-contain">
              ${allNews.length
                ? allNews.slice(0, 12).map((n) => `
                  <div class="px-4 py-3">
                    <div class="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-zinc-400">${esc(n.kategori)} · ${esc(formatDateShort(n.publishedAt || n.tanggal))}</div>
                    <div class="mt-1 font-serif text-sm font-bold text-white leading-snug line-clamp-2">${esc(n.judul)}</div>
                  </div>
                `).join("")
                : `<div class="p-4 text-xs text-zinc-400">Belum ada berita terbaru.</div>`}
            </div>
          </section>
        </div>
      </div>

      <footer class="bg-zinc-900 border-t border-zinc-700/40 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div class="flex items-center gap-2.5 min-w-0 flex-1">
          <span class="px-2 py-0.5 rounded bg-red-700 text-white text-[10px] font-extrabold uppercase tracking-[0.12em] shrink-0">Terkini</span>
          <span class="text-slate-200 font-medium truncate">${esc(tickerItem ? tickerItem.judul : "Sekretariat DPRD Kabupaten Brebes — Data tersinkron otomatis secara langsung")}</span>
        </div>
        <div class="font-mono text-[11px] text-slate-400 shrink-0">
          ${state.lastUpdated ? `Sinkron ${state.lastUpdated.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} WIB` : "Menyambung..."}
        </div>
      </footer>
    </div>
  `;
}


  return { renderSignageView };
}
