import { filterAndRankByQuery } from "../fuzzy.js";
import {
  getCategoryStyle,
  icon,
  esc,
  formatDateFull,
  formatDateShort,
  formatMonthKey,
  getAvailableMonths,
  ensureValidCategoryFilter
} from "../utils.js";
import { downloadSchedulePdfReport } from "../pdf.js";
import { CONSTANTS } from "../store.js";

const { toISODate } = CONSTANTS;

export function createArsipLaporanViews(ctx) {
  const { store, state, dom } = ctx;
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const openDewanAttendance = (...a) => ctx.openDewanAttendance?.(...a);
  const downloadMeetingPdfById = (...a) => ctx.downloadMeetingPdfById?.(...a);

  const AUDIT_ACTION_BADGE = {
    create: { label: "Tambah", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    update: { label: "Ubah", cls: "bg-sky-50 text-sky-800 border-sky-200" },
    delete: { label: "Hapus", cls: "bg-red-50 text-red-800 border-red-200" },
    gowa_send: { label: "WA", cls: "bg-teal-50 text-teal-800 border-teal-200" },
    peliput_reply: { label: "Balasan", cls: "bg-amber-50 text-amber-800 border-amber-200" }
  };

  function formatAuditTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  function renderLaporanMeetingsOnly() {
    const container = document.getElementById("laporan-meetings-list");
    if (!container) return;
    const allMeetings = store.getRapat();
    const q = String(state.laporan.meetingSearch || "").trim();
    const filtered = q
      ? filterAndRankByQuery(allMeetings, q, (m) => ({
          primary: m.judul || "",
          secondary: `${m.jenisRapat || ""} ${m.lokasi || ""} ${m.tanggal || ""}`
        }))
      : allMeetings;

    if (filtered.length === 0) {
      container.innerHTML = `<div class="p-8 text-center text-xs text-slate-500">${q ? "Tidak ada agenda rapat yang cocok dengan pencarian." : "Belum ada agenda rapat tercatat."}</div>`;
      return;
    }

    container.innerHTML = `
      <div class="divide-y divide-slate-200">
        ${filtered.map((m) => {
          const sum = store.getAttendanceSummary(m.id);
          return `
            <div class="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="px-2 py-0.5 rounded-md font-semibold bg-parliament-50 text-parliament-900 border border-parliament-900/20">${esc(m.jenisRapat || "Rapat")}</span>
                  <span class="text-slate-500 tabular-nums">${esc(formatDateShort(m.tanggal))} · ${esc(m.waktu || "09:00")} WIB</span>
                  <span class="text-slate-500 truncate">${esc(m.lokasi || "Gedung DPRD Kabupaten Brebes")}</span>
                </div>
                <div class="mt-1 text-sm font-semibold text-slate-900 leading-snug">${esc(m.judul)}</div>
                <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                  <span class="font-semibold text-emerald-700">Hadir: ${sum.hadir}/${sum.total} (${sum.quorumPct}%)</span>
                  <span class="text-amber-700">Izin: ${sum.izin}</span>
                  <span class="text-amber-700">Sakit: ${sum.sakit}</span>
                  <span class="text-slate-500">Belum Hadir: ${sum.belumHadir}</span>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" data-lap-open-meeting="${esc(m.id)}" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px]">
                  ${icon("userCheck", "w-3.5 h-3.5")}
                  <span>Kelola</span>
                </button>
                <button type="button" data-lap-pdf-meeting="${esc(m.id)}" class="btn-primary text-xs py-1.5 px-3 min-h-[34px]" ${sum.total === 0 ? "disabled" : ""}>
                  ${icon("fileText", "w-3.5 h-3.5")}
                  <span>Unduh PDF</span>
                </button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    container.querySelectorAll("[data-lap-open-meeting]").forEach((btn) => {
      btn.addEventListener("click", () => openDewanAttendance(btn.getAttribute("data-lap-open-meeting")));
    });
    container.querySelectorAll("[data-lap-pdf-meeting]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          if (await downloadMeetingPdfById(btn.getAttribute("data-lap-pdf-meeting"))) {
            flashButtonLabel(btn, "Terunduh");
          }
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function renderLaporan() {
    const allItems = store.getItems();
    const months = getAvailableMonths(allItems);
    if (state.laporan.month !== "Semua" && !months.includes(state.laporan.month)) {
      state.laporan.month = "Semua";
    }
    const categories = store.getCategories();
    state.laporan.category = ensureValidCategoryFilter(state.laporan.category, categories);

    const scopedAll = allItems.filter(
      (i) => state.laporan.month === "Semua" || (i.tanggal || "").startsWith(state.laporan.month)
    );
    const filteredSchedule = scopedAll
      .filter((i) => state.laporan.category === "Semua" || i.kategori.toLowerCase() === state.laporan.category.toLowerCase())
      .sort((a, b) => `${b.tanggal || ""} ${b.waktu || ""}`.localeCompare(`${a.tanggal || ""} ${a.waktu || ""}`));

    const catMap = new Map();
    scopedAll.forEach((it) => {
      const key = String(it.kategori || "Umum").trim() || "Umum";
      catMap.set(key, (catMap.get(key) || 0) + 1);
    });
    const breakdown = Array.from(catMap.entries())
      .map(([kategori, count]) => ({ kategori, count }))
      .sort((a, b) => b.count - a.count || a.kategori.localeCompare(b.kategori, "id"));

    const todayISO = toISODate(new Date());
    const periodLabel = state.laporan.month === "Semua" ? "Semua Periode" : formatMonthKey(state.laporan.month);
    const meetings = store.getRapat();
    const auditLogs = store.getActivityLogs();
    const auditFilter = state.laporan.auditFilter || "Semua";
    const filteredAuditLogs = auditLogs
      .filter((l) => auditFilter === "Semua" || l.aksi === auditFilter)
      .slice(0, 25);

    dom.main.innerHTML = `
      <div class="space-y-6">
        <div class="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Laporan &amp; Unduh PDF</h1>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" id="btn-export-schedule-pdf" class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
              ${icon("fileText", "w-4 h-4")}
              <span>Unduh PDF Jadwal Liputan</span>
            </button>
          </div>
        </div>

        <section class="no-print bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden" aria-label="Unduh Daftar Hadir per Agenda">
          <div class="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-sm font-bold text-slate-900">Daftar Hadir per Agenda (${meetings.length})</h2>
              <p class="text-xs text-slate-500 mt-0.5">Unduh berita acara daftar hadir lengkap (Hadir, Izin, Sakit, Belum Hadir) per rapat.</p>
            </div>
            <div class="relative w-full sm:w-64">
              ${icon("search", "w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
              <input
                id="laporan-meeting-search"
                type="text"
                value="${esc(state.laporan.meetingSearch || "")}"
                placeholder="Cari agenda rapat..."
                class="field-input pl-9 text-xs"
              />
            </div>
          </div>
          <div id="laporan-meetings-list"></div>
        </section>

        <div class="no-print py-3 border-y border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="text-xs text-slate-600">
            <strong class="tabular-nums text-slate-900">${filteredSchedule.length}</strong> jadwal liputan · <span class="text-slate-900 font-medium">${esc(periodLabel)}</span>
          </div>
          <div class="flex flex-wrap items-center gap-2.5 shrink-0">
            <select id="laporan-month-filter" class="field-input w-full sm:w-auto sm:min-w-[155px] py-1.5 min-h-[34px] text-xs">
              <option value="Semua" ${state.laporan.month === "Semua" ? "selected" : ""}>Semua Bulan</option>
              ${months.map((m) => `<option value="${esc(m)}" ${state.laporan.month === m ? "selected" : ""}>${esc(formatMonthKey(m))}</option>`).join("")}
            </select>
            <select id="laporan-category-filter" class="field-input w-full sm:w-auto sm:min-w-[180px] py-1.5 min-h-[34px] text-xs">
              <option value="Semua" ${state.laporan.category === "Semua" ? "selected" : ""}>Semua Kategori (${scopedAll.length})</option>
              ${categories.map((cat) => {
                const cnt = scopedAll.filter((i) => i.kategori.toLowerCase() === cat.toLowerCase()).length;
                return `<option value="${esc(cat)}" ${state.laporan.category === cat ? "selected" : ""}>${esc(cat)} (${cnt})</option>`;
              }).join("")}
            </select>
          </div>
        </div>

        <article id="printable-report" class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-8 space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 class="text-base sm:text-lg font-bold text-slate-900 uppercase">
                Rekapitulasi Jadwal Liputan Kegiatan DPRD
              </h2>
              <p class="mt-1 text-xs text-slate-600">
                Periode: <strong class="text-slate-900">${esc(periodLabel)}</strong> · Kategori: <strong class="text-slate-900">${esc(state.laporan.category)}</strong>
              </p>
            </div>
            <div class="text-xs text-slate-600 sm:text-right tabular-nums">
              <div>Tanggal Cetak: <strong class="text-slate-900">${esc(formatDateFull(todayISO))}</strong></div>
              <div class="mt-0.5">Jumlah Kegiatan: <strong class="text-slate-900">${filteredSchedule.length} agenda</strong></div>
            </div>
          </div>

          <div class="print-avoid-break">
            <h3 class="text-sm font-bold text-slate-900 mb-2.5">I. Ringkasan Jadwal per Kategori</h3>
            <div class="overflow-x-auto">
              <table class="print-table w-full text-left border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr class="bg-slate-100 text-slate-900">
                    <th class="border border-slate-300 px-3 py-2 w-10 text-center">No</th>
                    <th class="border border-slate-300 px-3 py-2">Kategori Kegiatan</th>
                    <th class="border border-slate-300 px-3 py-2 w-32 text-right">Jumlah Agenda</th>
                    <th class="border border-slate-300 px-3 py-2 w-24 text-right">Proporsi</th>
                  </tr>
                </thead>
                <tbody>
                  ${breakdown.map((row, idx) => {
                    const pct = scopedAll.length > 0 ? Math.round((row.count / scopedAll.length) * 100) : 0;
                    const cStyle = getCategoryStyle(row.kategori);
                    return `
                      <tr>
                        <td class="border border-slate-300 px-3 py-2 text-center tabular-nums">${idx + 1}</td>
                        <td class="border border-slate-300 px-3 py-2 font-medium text-slate-900">
                          <span class="inline-flex items-center gap-2">
                            <span class="w-2 h-2 rounded-full" style="background-color:${cStyle.dot}" aria-hidden="true"></span>
                            ${esc(row.kategori)}
                          </span>
                        </td>
                        <td class="border border-slate-300 px-3 py-2 text-right font-semibold tabular-nums">${row.count}</td>
                        <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">${pct}%</td>
                      </tr>
                    `;
                  }).join("")}
                  <tr class="bg-slate-100 font-bold text-slate-900">
                    <td colspan="2" class="border border-slate-300 px-3 py-2">Total Keseluruhan</td>
                    <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">${scopedAll.length}</td>
                    <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">100%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 class="text-sm font-bold text-slate-900 mb-2.5">II. Daftar Jadwal Liputan Kegiatan</h3>
            ${filteredSchedule.length === 0 ? `
              <div class="border border-slate-300 rounded-lg p-6 text-center text-xs text-slate-600">
                Belum ada jadwal kegiatan pada filter periode dan kategori yang dipilih.
              </div>
            ` : `
              <div class="overflow-x-auto">
                <table class="print-table w-full text-left border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr class="bg-slate-100 text-slate-900">
                      <th class="border border-slate-300 px-2.5 py-2 w-10 text-center">No</th>
                      <th class="border border-slate-300 px-2.5 py-2 whitespace-nowrap">Tanggal &amp; Jam</th>
                      <th class="border border-slate-300 px-2.5 py-2">Judul Kegiatan &amp; Lokasi</th>
                      <th class="border border-slate-300 px-2.5 py-2 whitespace-nowrap">Kategori</th>
                      <th class="border border-slate-300 px-2.5 py-2">Tim Peliput</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filteredSchedule.map((item, idx) => `
                      <tr>
                        <td class="border border-slate-300 px-2.5 py-2 text-center align-top tabular-nums">${idx + 1}</td>
                        <td class="border border-slate-300 px-2.5 py-2 align-top whitespace-nowrap tabular-nums">${esc(formatDateShort(item.tanggal))}, ${esc(item.waktu)} WIB</td>
                        <td class="border border-slate-300 px-2.5 py-2 align-top">
                          <div class="font-semibold text-slate-900">${esc(item.judul)}</div>
                          <div class="text-xs text-slate-600 mt-0.5">${esc(item.lokasi)}</div>
                        </td>
                        <td class="border border-slate-300 px-2.5 py-2 align-top whitespace-nowrap">${esc(item.kategori)}</td>
                        <td class="border border-slate-300 px-2.5 py-2 align-top">${esc(item.pic || "—")}</td>
                      </tr>
                    `).join("")}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        </article>

        <section class="no-print bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden" aria-label="Log Aktivitas Operator">
          <div class="px-5 py-3.5 border-b border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-sm font-semibold text-zinc-950">Log Aktivitas Operator</h2>
            <select id="laporan-audit-filter" aria-label="Filter jenis aktivitas" class="field-input w-full sm:w-auto sm:min-w-[170px] py-1.5 min-h-[34px] text-xs bg-white">
              <option value="Semua" ${auditFilter === "Semua" ? "selected" : ""}>Semua Aktivitas (${auditLogs.length})</option>
              ${Object.entries(AUDIT_ACTION_BADGE).map(([k, meta]) => `<option value="${esc(k)}" ${auditFilter === k ? "selected" : ""}>${esc(meta.label)}</option>`).join("")}
            </select>
          </div>
          ${filteredAuditLogs.length === 0 ? `
            <div class="p-8 text-center text-xs text-slate-500">Belum ada aktivitas operator tercatat pada filter ini.</div>
          ` : `
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse text-xs">
                <thead>
                  <tr class="bg-slate-100 border-b border-slate-200 text-slate-600 font-semibold">
                    <th class="py-2.5 px-4 whitespace-nowrap">Waktu</th>
                    <th class="py-2.5 px-4 whitespace-nowrap">Aksi</th>
                    <th class="py-2.5 px-4 whitespace-nowrap">Modul</th>
                    <th class="py-2.5 px-4">Keterangan</th>
                    <th class="py-2.5 px-4 whitespace-nowrap">Operator</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${filteredAuditLogs.map((l) => {
                    const badge = AUDIT_ACTION_BADGE[l.aksi] || { label: l.aksi || "Info", cls: "bg-slate-100 text-slate-700 border-slate-200" };
                    return `
                      <tr class="hover:bg-slate-50">
                        <td class="py-2.5 px-4 whitespace-nowrap tabular-nums text-slate-500">${esc(formatAuditTime(l.waktu))}</td>
                        <td class="py-2.5 px-4 whitespace-nowrap">
                          <span class="inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badge.cls}">${esc(badge.label)}</span>
                        </td>
                        <td class="py-2.5 px-4 whitespace-nowrap font-medium text-slate-800">${esc(l.modul || "—")}</td>
                        <td class="py-2.5 px-4 text-slate-700">
                          <div class="font-medium text-slate-900">${esc(l.targetLabel || "")}</div>
                          <div class="text-slate-500">${esc(l.detail || "")}</div>
                        </td>
                        <td class="py-2.5 px-4 whitespace-nowrap text-slate-500">${esc(l.operator || "—")}</td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          `}
        </section>
      </div>
    `;

    renderLaporanMeetingsOnly();

    dom.main.querySelector("#laporan-meeting-search")?.addEventListener("input", (e) => {
      state.laporan.meetingSearch = e.target.value.slice(0, 120);
      renderLaporanMeetingsOnly();
    });

    dom.main.querySelector("#laporan-month-filter")?.addEventListener("change", (e) => {
      state.laporan.month = e.target.value;
      renderLaporan();
    });
    dom.main.querySelector("#laporan-category-filter")?.addEventListener("change", (e) => {
      state.laporan.category = e.target.value;
      renderLaporan();
    });
    dom.main.querySelector("#laporan-audit-filter")?.addEventListener("change", (e) => {
      state.laporan.auditFilter = e.target.value;
      renderLaporan();
    });

    dom.main.querySelector("#btn-export-schedule-pdf")?.addEventListener("click", (ev) => {
      const btn = ev.currentTarget;
      const branding = store.getBranding();
      const periodSlug = state.laporan.month === "Semua" ? "semua-periode" : state.laporan.month;
      downloadSchedulePdfReport(`rekap-jadwal-liputan-dprd-brebes-${periodSlug}.pdf`, {
        orgName: branding.orgName || "DPRD Kabupaten Brebes",
        roleLabel: branding.roleLabel || "Divisi Humas",
        periodLabel,
        categoryLabel: state.laporan.category,
        exportDateLabel: formatDateFull(todayISO),
        rows: filteredSchedule.map((item) => ({
          tanggalLabel: `${formatDateShort(item.tanggal)}, ${item.waktu || "09:00"} WIB`,
          judul: item.judul,
          lokasi: item.lokasi,
          kategori: item.kategori,
          pic: item.pic
        })),
        breakdown,
        totalAll: scopedAll.length
      });
      flashButtonLabel(btn, "PDF Terunduh");
    });
  }

  return {
    renderLaporan,
    renderLaporanMeetingsOnly
  };
}
