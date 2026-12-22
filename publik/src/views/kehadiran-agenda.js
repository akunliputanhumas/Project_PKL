import {
  OFFICIAL_BREBES_KOMISI,
  OFFICIAL_BREBES_FRAKSI,
  OFFICIAL_BREBES_DAPIL,
  AGENDA_SCHEDULE_BADGE
} from "../constants.js";
import { filterAndRankByQuery, highlightSmartMatch } from "../fuzzy.js";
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
  getPublicPresenceLabel,
  renderAttendanceBadge,
  renderCategoryPill,
  mergeReferenceOptions,
  getPublicAgendaStatus,
  compareDewanByJabatan,
  icon
} from "../utils.js";
import {
  renderAttendanceKomisiBoxes,
  renderAttendanceCylinder3D
} from "../attendance/display.js";

export function createKehadiranAgendaViews(ctx) {
  const {
    state,
    getSortedMeetings,
    getUpcomingAgendas,
    buildMeetingAttendanceRows,
    renderErrorBanner,
    updateDocumentMeta
  } = ctx;

function renderKehadiranView() {
  updateDocumentMeta(null);
  const meetings = getSortedMeetings();
  const hasMeeting = meetings.length > 0;
  const activeDewanFallback = [...state.dewan]
    .filter((d) => d && d.aktif !== false)
    .sort(compareDewanByJabatan)
    .map((m) => ({
      dewanId: m.id,
      nama: m.nama,
      jabatan: m.jabatan || "Anggota",
      komisi: m.komisi || "",
      fraksi: m.fraksi || "",
      dapil: m.dapil || "",
      fotoUrl: safeHttpUrl(m.fotoUrl || ""),
      status: ""
    }));

  if (!hasMeeting && activeDewanFallback.length === 0) {
    return `
      ${renderErrorBanner()}
      <section class="mb-6 pb-4 border-b border-slate-200">
        <h1 class="font-serif text-[26px] sm:text-[30px] font-bold text-slate-900 tracking-tight leading-tight">
          Daftar Hadir Anggota DPRD Kabupaten Brebes
        </h1>
      </section>
      <div class="panel-card p-10 text-center">
        <div class="text-[15px] font-semibold text-slate-900">Belum ada agenda rapat dewan</div>
        <p class="mt-1 text-[13px] text-slate-500">Daftar kehadiran rapat akan muncul otomatis setelah dicatat oleh Sekretariat DPRD Kabupaten Brebes.</p>
      </div>
    `;
  }

  let activeMeeting = null;
  if (hasMeeting) {
    if (!state.absensi.selectedMeetingId || !meetings.some((m) => m.id === state.absensi.selectedMeetingId)) {
      state.absensi.selectedMeetingId = meetings[0].id;
    }
    activeMeeting = meetings.find((m) => m.id === state.absensi.selectedMeetingId) || meetings[0];
  }

  const allRows = activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : activeDewanFallback;
  const total = allRows.length;

  const komisiList = mergeReferenceOptions(
    state.referensi.komisi,
    OFFICIAL_BREBES_KOMISI,
    allRows.map((r) => r.komisi)
  );
  const fraksiList = mergeReferenceOptions(
    state.referensi.fraksi,
    OFFICIAL_BREBES_FRAKSI,
    allRows.map((r) => r.fraksi)
  );
  const dapilList = mergeReferenceOptions(
    state.referensi.dapil,
    OFFICIAL_BREBES_DAPIL,
    allRows.map((r) => r.dapil)
  );
  if (!komisiList.includes(state.absensi.komisi)) state.absensi.komisi = "Semua";
  if (!fraksiList.includes(state.absensi.fraksi)) state.absensi.fraksi = "Semua";
  if (!dapilList.includes(state.absensi.dapil)) state.absensi.dapil = "Semua";
  if (!hasMeeting || !["Semua", "Hadir", "Tidak Hadir"].includes(state.absensi.status)) state.absensi.status = "Semua";

  const q = state.absensi.search.trim();
  const byDropdown = allRows.filter((r) => {
    if (hasMeeting && state.absensi.status !== "Semua" && getPublicPresenceLabel(r.status) !== state.absensi.status) return false;
    if (state.absensi.komisi !== "Semua" && r.komisi !== state.absensi.komisi) return false;
    if (state.absensi.fraksi !== "Semua" && r.fraksi !== state.absensi.fraksi) return false;
    if (state.absensi.dapil !== "Semua" && r.dapil !== state.absensi.dapil) return false;
    return true;
  });
  const filteredRows = q
    ? filterAndRankByQuery(byDropdown, q, (r) => ({
        primary: r.nama,
        secondary: `${r.jabatan} ${r.komisi} ${r.fraksi} ${r.dapil}`
      }))
    : byDropdown;

  const statusTabs = [
    { key: "Semua", label: "Semua" },
    { key: "Hadir", label: "Hadir" },
    { key: "Tidak Hadir", label: "Tidak Hadir" }
  ];

  return `
    ${renderErrorBanner()}

    <section data-gsap-hero class="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200">
      <div>
        <h1 class="font-serif text-[26px] sm:text-[30px] font-bold text-zinc-950 tracking-tight leading-tight">
          Daftar Hadir Anggota DPRD Kabupaten Brebes
        </h1>
        ${!hasMeeting ? `<p class="mt-1 text-xs text-slate-500">Menunggu pencatatan agenda rapat aktif — menampilkan seluruh anggota DPRD berdasarkan komisi.</p>` : ""}
      </div>

      ${hasMeeting ? `
        <div class="w-full lg:w-[420px]">
          <label for="meeting-selector" class="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Pilih Agenda Rapat</label>
          <select id="meeting-selector" class="field-input font-medium">
            ${meetings
              .map(
                (m) => `
                  <option value="${esc(m.id)}" ${m.id === activeMeeting.id ? "selected" : ""}>
                    ${esc(formatDateShort(m.tanggal))} — ${esc(m.judulRapat)} (${esc(m.jenisRapat)})
                  </option>
                `
              )
              .join("")}
          </select>
        </div>
      ` : ""}
    </section>

    ${activeMeeting ? `
      <section data-gsap-hero class="panel-card p-5 mb-5">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2 mb-1.5">
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold bg-zinc-900 text-white">
              ${esc(activeMeeting.jenisRapat)}
            </span>
            <span class="font-mono text-xs text-slate-500 tabular-nums">${esc(formatDateLong(activeMeeting.tanggal))}</span>
          </div>
          <h2 class="font-serif text-[20px] sm:text-[22px] font-bold text-zinc-950 leading-snug">${esc(activeMeeting.judulRapat)}</h2>
          <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            <span class="inline-flex items-center gap-1.5 tabular-nums">${icon("clock", "w-3.5 h-3.5 text-red-700")}${esc(formatTimeWib(activeMeeting.waktu))}</span>
            <span class="inline-flex items-center gap-1.5">${icon("pin", "w-3.5 h-3.5 text-red-700")}${esc(activeMeeting.lokasi || "Ruang Rapat DPRD Kabupaten Brebes")}</span>
          </div>
        </div>
      </section>
    ` : ""}

    <section class="panel-card p-4 mb-5">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div class="md:col-span-3 relative">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon("search", "w-4 h-4")}</span>
          <input id="absensi-search" type="search" maxlength="120" value="${esc(state.absensi.search)}" placeholder="Cari nama atau jabatan..." class="field-input pl-9 pr-9" />
          <button type="button" id="absensi-search-clear" aria-label="Hapus pencarian anggota dewan" class="${state.absensi.search.trim() ? "" : "hidden "}absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors">
            ${icon("x", "w-3.5 h-3.5")}
          </button>
        </div>
        <div class="md:col-span-3">
          <select id="absensi-komisi" aria-label="Filter Komisi" class="field-input">
            ${komisiList.map((k) => `<option value="${esc(k)}" ${k === state.absensi.komisi ? "selected" : ""}>${esc(k === "Semua" ? "Semua Komisi" : k)}</option>`).join("")}
          </select>
        </div>
        <div class="md:col-span-3">
          <select id="absensi-fraksi" aria-label="Filter Fraksi" class="field-input">
            ${fraksiList.map((f) => `<option value="${esc(f)}" ${f === state.absensi.fraksi ? "selected" : ""}>${esc(f === "Semua" ? "Semua Fraksi" : f)}</option>`).join("")}
          </select>
        </div>
        <div class="md:col-span-3">
          <select id="absensi-dapil" aria-label="Filter Dapil" class="field-input">
            ${dapilList.map((dp) => `<option value="${esc(dp)}" ${dp === state.absensi.dapil ? "selected" : ""}>${esc(dp === "Semua" ? "Semua Dapil" : dp)}</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-2.5">
        ${hasMeeting ? `
          <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            ${statusTabs
              .map(
                (st) => `
                  <button type="button" data-absensi-status="${esc(st.key)}" class="pill-filter ${st.key === state.absensi.status ? "is-active" : ""}">
                    ${esc(st.label)}
                  </button>
                `
              )
              .join("")}
          </div>
        ` : `<div></div>`}

        <div class="flex flex-wrap items-center gap-1.5">
          <div class="inline-flex items-center rounded-[4px] border border-slate-300 bg-slate-50 p-0.5" role="tablist" aria-label="Mode tampilan daftar hadir">
            <button type="button" role="tab" aria-selected="${state.absensi.viewMode === "komisi"}" data-absensi-mode="komisi" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-semibold transition-colors ${state.absensi.viewMode === "komisi" ? "bg-zinc-900 text-white" : "text-slate-600 hover:text-slate-900"}">
              ${icon("layers", "w-3.5 h-3.5")}
              <span>Per Komisi</span>
            </button>
            <button type="button" role="tab" aria-selected="${state.absensi.viewMode === "cylinder"}" data-absensi-mode="cylinder" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-semibold transition-colors ${state.absensi.viewMode === "cylinder" ? "bg-zinc-900 text-white" : "text-slate-600 hover:text-slate-900"}">
              ${icon("orbit", "w-3.5 h-3.5")}
              <span>Silinder 3D</span>
            </button>
            <button type="button" role="tab" aria-selected="${state.absensi.viewMode === "grid"}" data-absensi-mode="grid" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-semibold transition-colors ${state.absensi.viewMode === "grid" ? "bg-zinc-900 text-white" : "text-slate-600 hover:text-slate-900"}">
              ${icon("grid", "w-3.5 h-3.5")}
              <span>Grid</span>
            </button>
          </div>
          ${state.absensi.viewMode === "komisi" ? `
            <button type="button" id="absensi-toggle-autoplay" class="pill-filter ${state.absensi.autoPlay ? "is-active" : ""}">
              ${icon(state.absensi.autoPlay ? "pause" : "play", "w-3 h-3")}
              <span>${state.absensi.autoPlay ? "Auto-Jalan" : "Dijeda"}</span>
            </button>
            <button type="button" id="absensi-toggle-all-komisi" class="pill-filter">
              ${Object.values(state.absensi.collapsedKomisi || {}).some(Boolean) ? "Buka Semua" : "Tutup Semua"}
            </button>
          ` : ""}
        </div>
      </div>
    </section>

    <div id="absensi-results-zone">
    ${
      filteredRows.length
        ? (
          state.absensi.viewMode === "komisi"
            ? renderAttendanceKomisiBoxes(filteredRows, {
                theme: "light",
                collapsedMap: state.absensi.collapsedKomisi,
                clickable: true,
                showStatus: hasMeeting
              })
            : state.absensi.viewMode === "cylinder"
              ? renderAttendanceCylinder3D(filteredRows, {
                  theme: "light",
                  komisiFilter: state.absensi.cylinderKomisi,
                  batchIndex: state.absensi.cylinderBatch,
                  autoPlay: state.absensi.autoPlay,
                  clickable: true,
                  showStatus: hasMeeting
                })
              : `
                <section aria-label="Daftar Kartu Kehadiran Anggota Dewan" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  ${filteredRows
                    .map((row) => {
                      const avatarHtml = row.fotoUrl
                        ? `<div class="w-11 h-11 rounded-lg overflow-hidden border border-slate-200 bg-parliament-100 shrink-0">
                            <img src="${esc(row.fotoUrl)}" alt="${esc(row.nama)}" loading="lazy" data-dewan-img="true" class="w-full h-full object-cover object-top" />
                            <div class="hidden w-full h-full bg-parliament-100 text-parliament-900 font-bold text-xs items-center justify-center">${esc(getInitials(row.nama))}</div>
                          </div>`
                        : `<div class="w-11 h-11 rounded-lg bg-parliament-100 text-parliament-900 border border-[#C6D8EF] font-bold text-xs flex items-center justify-center shrink-0">${esc(getInitials(row.nama))}</div>`;

                      const metaLine = [row.komisi, row.fraksi].filter(Boolean).join(" · ");
                      const footText = row.dapil || "—";

                      return `
                        <article role="button" tabindex="0" data-gsap-reveal data-motion-card data-dewan-detail="${esc(row.dewanId)}" class="panel-card p-2.5 sm:p-3.5 min-w-0 flex flex-col justify-between gap-2.5 sm:gap-3 cursor-pointer hover:border-parliament-900/50 hover:shadow-md transition-colors text-left">
                          <div class="min-w-0">
                            <div class="flex items-start justify-between gap-1.5 sm:gap-2">
                              ${avatarHtml}
                              ${hasMeeting ? renderAttendanceBadge(row.status) : ""}
                            </div>
                            <h3 class="mt-2.5 text-[13.5px] font-semibold text-slate-900 leading-snug line-clamp-2">
                              ${esc(row.nama)}
                            </h3>
                            <div class="mt-0.5 text-[11.5px] font-medium text-parliament-900 truncate">
                              ${esc(row.jabatan)}
                            </div>
                            ${
                              metaLine
                                ? `<div class="mt-1 text-[11px] text-slate-500 line-clamp-2">${esc(metaLine)}</div>`
                                : ""
                            }
                          </div>
                          <div class="pt-2 border-t border-slate-200 flex items-center justify-between gap-1 text-[11px] text-slate-500">
                            <span class="truncate">${esc(footText)}</span>
                            <span class="text-parliament-900 font-semibold shrink-0">Detail</span>
                          </div>
                        </article>
                      `;
                    })
                    .join("")}
                </section>
              `
        )
        : total === 0
          ? `
            <div class="panel-card p-10 text-center">
              <div class="text-[15px] font-semibold text-slate-900">Belum ada peserta terdaftar pada rapat ini</div>
              <p class="mt-1 text-[13px] text-slate-500">Daftar peserta kehadiran sedang disiapkan oleh Sekretariat DPRD Kabupaten Brebes.</p>
            </div>
          `
          : `
            <div class="panel-card p-10 text-center">
              <div class="text-[15px] font-semibold text-slate-900">Tidak ada anggota dewan yang sesuai</div>
              <p class="mt-1 text-[13px] text-slate-500">Ubah pencarian atau atur ulang filter status, komisi, dan fraksi.</p>
              <button type="button" id="absensi-reset-filter" class="btn-secondary mt-4">Atur Ulang Filter</button>
            </div>
          `
    }
    </div>
  `;
}

function renderAgendaView() {
  updateDocumentMeta(null);
  const allUpcoming = getUpcomingAgendas();
  const stageFilters = ["Semua", "Hari Ini", "Mendatang"];
  if (!stageFilters.includes(state.agenda.status)) state.agenda.status = "Semua";

  const q = state.agenda.search.trim();
  const byStatus = allUpcoming.filter((item) => {
    const agendaStatus = getPublicAgendaStatus(item);
    return state.agenda.status === "Semua" || agendaStatus === state.agenda.status;
  });
  const filtered = q
    ? filterAndRankByQuery(byStatus, q, (item) => ({
        primary: item.judul || "",
        secondary: `${item.kategori || ""} ${item.lokasi || ""}`
      }))
    : byStatus;

  return `
    ${renderErrorBanner()}

    <section class="mb-6 pb-4 border-b border-slate-200">
      <h1 class="font-serif text-[26px] sm:text-[30px] font-bold text-slate-900 tracking-tight leading-tight">
        Agenda Mendatang DPRD Kabupaten Brebes
      </h1>
    </section>

    <section class="panel-card p-4 mb-5">
      <div class="flex flex-col md:flex-row md:items-center gap-3">
        <div class="relative flex-1">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon("search", "w-4 h-4")}</span>
          <input id="agenda-search" type="search" maxlength="120" value="${esc(state.agenda.search)}" placeholder="Cari agenda kegiatan, rubrik, atau lokasi..." class="field-input pl-9 pr-9" />
          <button type="button" id="agenda-search-clear" aria-label="Hapus pencarian agenda" class="${state.agenda.search.trim() ? "" : "hidden "}absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors">
            ${icon("x", "w-3.5 h-3.5")}
          </button>
        </div>
        <div class="flex items-center gap-1.5 overflow-x-auto">
          ${stageFilters
            .map(
              (st) => `
                <button type="button" data-agenda-status="${esc(st)}" class="pill-filter ${st === state.agenda.status ? "is-active" : ""}">
                  ${esc(st === "Semua" ? "Semua Agenda" : st)}
                </button>
              `
            )
            .join("")}
        </div>
      </div>
    </section>

    <div id="agenda-results-zone">
    ${
      filtered.length
        ? `
          <div class="panel-card overflow-hidden">
            <div class="hidden md:block overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="bg-slate-100 border-b border-slate-200 text-[11.5px] font-semibold uppercase tracking-wide text-slate-600">
                    <th class="py-3 px-4 w-44">Tanggal &amp; Jam</th>
                    <th class="py-3 px-4">Kegiatan</th>
                    <th class="py-3 px-4 w-64">Lokasi</th>
                    <th class="py-3 px-4 w-36">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 text-[13px]">
                  ${filtered
                    .map((item) => {
                      const agendaStatus = getPublicAgendaStatus(item);
                      const sb = AGENDA_SCHEDULE_BADGE[agendaStatus] || AGENDA_SCHEDULE_BADGE.Mendatang;
                      return `
                        <tr data-open-agenda="${esc(item.id)}" tabindex="0" class="hover:bg-slate-50 transition-colors cursor-pointer">
                          <td class="py-3.5 px-4 align-top tabular-nums">
                            <div class="font-semibold text-slate-900">${esc(formatDateShort(item.tanggal))}</div>
                            <div class="text-xs text-slate-500 mt-0.5">${esc(formatTimeWib(item.waktu))}</div>
                          </td>
                          <td class="py-3.5 px-4 align-top">
                            <div class="mb-1">${renderCategoryPill(item.kategori)}</div>
                            <div class="font-semibold text-slate-900 hover:text-parliament-900 leading-snug">${esc(item.judul)}</div>
                          </td>
                          <td class="py-3.5 px-4 align-top text-slate-700">${esc(item.lokasi || "Gedung DPRD Kabupaten Brebes")}</td>
                          <td class="py-3.5 px-4 align-top">
                            <span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border" style="background:${sb.bg};color:${sb.text};border-color:${sb.border};">
                              ${esc(sb.label)}
                            </span>
                          </td>
                        </tr>
                      `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>
            <div class="md:hidden divide-y divide-slate-200">
              ${filtered
                .map((item) => {
                  const agendaStatus = getPublicAgendaStatus(item);
                  const sb = AGENDA_SCHEDULE_BADGE[agendaStatus] || AGENDA_SCHEDULE_BADGE.Mendatang;
                  return `
                    <article data-open-agenda="${esc(item.id)}" tabindex="0" class="p-4 space-y-2 hover:bg-slate-50 transition-colors cursor-pointer">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        ${renderCategoryPill(item.kategori)}
                        <span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border" style="background:${sb.bg};color:${sb.text};border-color:${sb.border};">
                          ${esc(sb.label)}
                        </span>
                      </div>
                      <h3 class="text-sm font-semibold text-slate-900 leading-snug">${esc(item.judul)}</h3>
                      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                        <span>${esc(formatDateShort(item.tanggal))} · ${esc(formatTimeWib(item.waktu))}</span>
                        <span>${esc(item.lokasi || "Gedung DPRD Kabupaten Brebes")}</span>
                      </div>
                    </article>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
        : `
          <div class="panel-card p-10 text-center">
            <div class="text-[15px] font-semibold text-slate-900">Belum ada agenda terjadwal</div>
            <p class="mt-1 text-[13px] text-slate-500">Agenda mendatang DPRD Kabupaten Brebes akan tampil di halaman ini.</p>
          </div>
        `
    }
    </div>
  `;
}


  return { renderKehadiranView, renderAgendaView };
}
