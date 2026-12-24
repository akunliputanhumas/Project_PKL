import { downloadAttendancePdfReport } from "../../pdf.js";
import { filterAndRankByQuery } from "../../fuzzy.js";
import { pulseElement } from "../../motion.js";
import {
  ABSENSI_BADGE_STYLES,
  icon,
  esc,
  formatDateFull,
  formatDateShort,
  formatCheckInTime
} from "../../utils.js";
import {
  bindLiveErrorClear,
  clearFieldError,
  setFieldError,
  applyValidationErrors,
  sanitizePlainInput,
  validateMeaningfulText,
  validateOptionalText,
  validateDateISO,
  validateTime24h,
  validateOnlineForAction
} from "../../validation.js";
import { CONSTANTS } from "../../store.js";
import { renderParticipantScopeHtml, bindParticipantScopePicker } from "../participant-scope.js";
import { renderDewanAvatar } from "./helpers.js";

const { toISODate } = CONSTANTS;

export function createDewanAbsensiModule(ctx, deps) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const closeSearchSuggestions = (...a) => ctx.closeSearchSuggestions(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildDewanAbsensiSuggestions = (...a) => ctx.buildDewanAbsensiSuggestions(...a);

  const renderDewanView = (...a) => deps.renderDewanView(...a);
  const openDewanDetailPage = (...a) => deps.openDewanDetailPage(...a);

  function openRapatFormPage(editId = null) {
    state.rapatForm = {
      editId: editId || null,
      returnView: "dewan"
    };
    navigate("rapat-form");
  }

  function renderRapatFormPageView() {
    const existing = state.rapatForm.editId ? store.getRapatById(state.rapatForm.editId) : null;
    const isEdit = Boolean(existing);
    const todayISO = toISODate(new Date());
    const jenisOptions = store.getJenisRapatOptions();
    const currentJenis = existing?.jenisRapat || jenisOptions[0] || "Rapat Paripurna";
    const opts = jenisOptions.includes(currentJenis) ? jenisOptions : [currentJenis, ...jenisOptions];

    dom.main.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="rapat-form-back" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900 truncate">${isEdit ? "Ubah Agenda Rapat" : "Tambah Agenda Rapat"}</h1>
          </div>
        </div>

        <form id="rapat-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="p-5 sm:p-6 space-y-4">
            <div data-field-group>
              <label for="rapat-judul-input" class="field-label">Judul Agenda Rapat <span class="text-red-600">*</span></label>
              <input
                id="rapat-judul-input"
                name="judul"
                type="text"
                maxlength="300"
                value="${esc(existing?.judul || "")}"
                class="field-input"
                placeholder="Nama agenda rapat dewan"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div data-field-group>
                <label for="rapat-jenis-select" class="field-label">Jenis / Unsur Rapat <span class="text-red-600">*</span></label>
                <select id="rapat-jenis-select" name="jenisRapat" class="field-input">
                  ${opts.map((j) => `<option value="${esc(j)}" ${j === currentJenis ? "selected" : ""}>${esc(j)}</option>`).join("")}
                </select>
              </div>
              <div data-field-group>
                <label for="rapat-lokasi-input" class="field-label">Ruangan / Lokasi <span class="text-red-600">*</span></label>
                <input
                  id="rapat-lokasi-input"
                  name="lokasi"
                  type="text"
                  maxlength="300"
                  value="${esc(existing?.lokasi || "")}"
                  class="field-input"
                  placeholder="Ruang Sidang Paripurna / Ruang Komisi"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div data-field-group>
                <label for="rapat-tanggal-input" class="field-label">Tanggal Rapat <span class="text-red-600">*</span></label>
                <input
                  id="rapat-tanggal-input"
                  name="tanggal"
                  type="date"
                  value="${esc(existing?.tanggal || todayISO)}"
                  class="field-input tabular-nums"
                />
              </div>
              <div data-field-group>
                <label for="rapat-waktu-input" class="field-label">Jam Mulai (WIB) <span class="text-red-600">*</span></label>
                <input
                  id="rapat-waktu-input"
                  name="waktu"
                  type="time"
                  value="${esc(existing?.waktu || "09:00")}"
                  class="field-input tabular-nums"
                />
              </div>
            </div>

            ${!isEdit ? `
              <div class="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-3">
                <label class="flex items-start gap-2.5 cursor-pointer">
                  <input id="rapat-autopop-check" name="autoPopulate" type="checkbox" checked class="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F2942] focus:ring-[#0F2942]" />
                  <span class="text-xs text-slate-700 leading-relaxed">
                    <strong class="font-semibold text-slate-900 block">Muat peserta otomatis ke daftar hadir</strong>
                    Pilih lingkup anggota DPRD yang wajib hadir pada rapat ini.
                  </span>
                </label>
                <div id="rapat-scope-container">
                  ${renderParticipantScopeHtml({ prefix: "rapat", store, initialJenisRapat: currentJenis })}
                </div>
              </div>
            ` : ""}
          </div>

          <div class="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button type="button" id="rapat-form-cancel" class="btn-secondary">Batal</button>
            <button type="submit" class="btn-primary">
              ${icon("check", "w-4 h-4")}
              <span>${isEdit ? "Simpan Perubahan" : "Simpan Agenda Rapat"}</span>
            </button>
          </div>
        </form>
      </div>
    `;

    const goBack = (skipGuard = false) => {
      const leave = () => {
        state.dewan.tab = "absensi";
        navigate(state.rapatForm.returnView || "dewan");
      };
      if (skipGuard) {
        state.dirtyForm = false;
        leave();
      } else {
        requestLeaveForm(leave);
      }
    };
    dom.main.querySelector("#rapat-form-back")?.addEventListener("click", () => goBack(false));
    dom.main.querySelector("#rapat-form-cancel")?.addEventListener("click", () => goBack(false));

    const rapatForm = dom.main.querySelector("#rapat-form");
    const rapatJenisSelect = dom.main.querySelector("#rapat-jenis-select");
    const rapatAutoPopCheck = dom.main.querySelector("#rapat-autopop-check");
    const rapatScopeContainer = dom.main.querySelector("#rapat-scope-container");
    const rapatScopePicker = !isEdit
      ? bindParticipantScopePicker({ rootEl: rapatForm, prefix: "rapat", store, jenisSelectEl: rapatJenisSelect })
      : null;
    rapatAutoPopCheck?.addEventListener("change", () => {
      rapatScopeContainer?.classList.toggle("hidden", !rapatAutoPopCheck.checked);
    });
    bindLiveErrorClear(rapatForm);
    rapatForm?.addEventListener("input", () => { state.dirtyForm = true; });
    rapatForm?.addEventListener("change", () => { state.dirtyForm = true; });
    setTimeout(() => dom.main.querySelector("#rapat-judul-input")?.focus(), 40);

    let isSubmittingRapat = false;
    rapatForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSubmittingRapat) return;
      const offlineErr = validateOnlineForAction("menyimpan agenda rapat");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4500 });
        return;
      }
      const fd = new FormData(e.currentTarget);
      const judul = sanitizePlainInput(fd.get("judul"));
      const jenisRapat = sanitizePlainInput(fd.get("jenisRapat"));
      const lokasi = sanitizePlainInput(fd.get("lokasi"));
      const tanggal = sanitizePlainInput(fd.get("tanggal"));
      const waktu = sanitizePlainInput(fd.get("waktu"));

      const dupRapat = store.getRapat().find(
        (r) =>
          (!isEdit || r.id !== existing.id) &&
          String(r.judul || "").trim().toLowerCase() === judul.toLowerCase() &&
          r.tanggal === tanggal &&
          r.waktu === waktu
      );

      const ok = applyValidationErrors(rapatForm, {
        "#rapat-judul-input": validateMeaningfulText(judul, "Judul agenda rapat", { min: 3, max: 300 })
          || (dupRapat ? "Agenda rapat dengan judul, tanggal, dan jam yang sama sudah terdaftar." : ""),
        "#rapat-jenis-select": validateMeaningfulText(jenisRapat, "Jenis / unsur rapat", { min: 2, max: 120 }),
        "#rapat-lokasi-input": validateMeaningfulText(lokasi, "Ruangan / lokasi rapat", { min: 2, max: 300 }),
        "#rapat-tanggal-input": validateDateISO(tanggal, "Tanggal rapat"),
        "#rapat-waktu-input": validateTime24h(waktu, "Jam mulai rapat")
      });
      if (!ok) return;

      const submitBtn = rapatForm.querySelector('button[type="submit"]');
      isSubmittingRapat = true;
      if (submitBtn) submitBtn.disabled = true;

      try {
        if (isEdit) {
          store.updateRapat(existing.id, { judul, jenisRapat, lokasi, tanggal, waktu });
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;
          goBack(true);
        } else {
          const autoPopulate = Boolean(dom.main.querySelector("#rapat-autopop-check")?.checked);
          const created = store.addRapat({
            judul,
            jenisRapat,
            lokasi,
            tanggal,
            waktu,
            autoPopulate,
            participantScope: autoPopulate ? rapatScopePicker?.getSelectedScope() : undefined
          });
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;
          if (created) {
            state.dewan.selectedJadwalId = created.id;
            state.dewan.confirmDeleteRapat = false;
            state.dewan.confirmClearMeeting = false;
          }
          goBack(true);
        }
      } finally {
        isSubmittingRapat = false;
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  function renderDewanAbsensiTab() {
    const container = document.getElementById("dewan-tab-content");
    if (!container) return;

    const meetings = store.getRapat();
    if (!state.dewan.selectedJadwalId || !meetings.some((m) => m.id === state.dewan.selectedJadwalId)) {
      const preferred = meetings.find((m) => store.getAttendanceSummary(m.id).total > 0) || meetings[0];
      state.dewan.selectedJadwalId = preferred ? preferred.id : "";
    }

    const activeMeeting = meetings.find((m) => m.id === state.dewan.selectedJadwalId) || null;
    const summary = activeMeeting ? store.getAttendanceSummary(activeMeeting.id) : { total: 0, hadir: 0, izin: 0, sakit: 0, belumHadir: 0, quorumPct: 0 };
    const filterOpts = store.getDewanFilterOptions();
    const portalBase = String(store.getBranding().publicPortalUrl || "").trim().replace(/\/+$/g, "");
    const signageUrl = portalBase ? `${portalBase}/#signage` : "";

    container.innerHTML = `
      <div class="space-y-5">
        <section aria-label="Pengelolaan Agenda Rapat" class="bg-white border border-slate-300 rounded-lg shadow-panel p-4 sm:p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <h2 class="text-sm font-bold text-slate-900">Agenda Rapat Dewan</h2>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              ${signageUrl ? `
                <a href="${esc(signageUrl)}" target="_blank" rel="noopener noreferrer" id="btn-open-signage" class="btn-secondary text-xs py-1.5 px-3 text-zinc-900">
                  ${icon("tv", "w-3.5 h-3.5")}
                  <span>Layar TV</span>
                </a>
              ` : ""}
              <button type="button" id="dewan-export-pdf" class="btn-secondary text-xs py-1.5 px-3" ${!activeMeeting || summary.total === 0 ? "disabled" : ""}>
                ${icon("fileText", "w-4 h-4")}
                <span>Unduh PDF</span>
              </button>
              <button type="button" id="dewan-add-rapat-btn" class="btn-primary text-xs py-1.5 px-3.5">
                ${icon("plus", "w-4 h-4")}
                <span>Tambah Agenda Rapat</span>
              </button>
            </div>
          </div>

          ${meetings.length === 0 ? `
            <div class="py-6 text-center space-y-3">
              <p class="text-sm font-semibold text-slate-900">Belum ada agenda rapat tercatat.</p>
              <div>
                <button type="button" id="dewan-empty-add-rapat" class="btn-primary">
                  ${icon("plus", "w-4 h-4")}
                  <span>Buat Agenda Rapat</span>
                </button>
              </div>
            </div>
          ` : `
            <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
              <div class="flex-1 min-w-0">
                <label for="dewan-meeting-select" class="field-label">Pilih Agenda Rapat Aktif (${meetings.length})</label>
                <select id="dewan-meeting-select" class="field-input">
                  ${meetings.map((m) => {
                    const cleanTitle = String(m.judul || "").trim();
                    const shortTitle = cleanTitle.length > 52 ? `${cleanTitle.slice(0, 50).trimEnd()}…` : cleanTitle;
                    return `
                    <option value="${esc(m.id)}" ${m.id === state.dewan.selectedJadwalId ? "selected" : ""}>
                      ${esc(formatDateShort(m.tanggal))} · ${esc(shortTitle)}
                    </option>
                  `;
                  }).join("")}
                </select>
              </div>
              ${activeMeeting ? `
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                  ${state.dewan.confirmDeleteRapat ? `
                    <span class="text-xs font-semibold text-red-700 mr-1">Hapus agenda &amp; absensinya?</span>
                    <button type="button" id="dewan-rapat-del-confirm" class="btn-danger text-xs py-1.5 px-3">Ya, Hapus</button>
                    <button type="button" id="dewan-rapat-del-cancel" class="btn-secondary text-xs py-1.5 px-2.5 min-h-[32px]">Batal</button>
                  ` : `
                    <button type="button" id="dewan-edit-rapat-btn" class="btn-secondary text-xs py-1.5 px-3">
                      ${icon("pencil", "w-3.5 h-3.5")}
                      <span>Ubah Rapat</span>
                    </button>
                    <button type="button" id="dewan-ask-del-rapat-btn" class="btn-ghost text-xs text-red-700 hover:bg-red-50 py-1.5 px-2.5">
                      ${icon("trash", "w-3.5 h-3.5")}
                      <span>Hapus</span>
                    </button>
                  `}
                </div>
              ` : ""}
            </div>

            ${activeMeeting ? `
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <span class="px-2 py-0.5 rounded-md font-semibold bg-parliament-50 text-parliament-900 border border-parliament-900/20">${esc(activeMeeting.jenisRapat || "Rapat Paripurna")}</span>
                <span class="inline-flex items-center gap-1.5">${icon("calendar", "w-3.5 h-3.5 text-slate-500")} ${esc(formatDateFull(activeMeeting.tanggal))}</span>
                <span class="inline-flex items-center gap-1.5 tabular-nums">${icon("clock", "w-3.5 h-3.5 text-slate-500")} ${esc(activeMeeting.waktu)} WIB</span>
                <span class="inline-flex items-center gap-1.5">${icon("mapPin", "w-3.5 h-3.5 text-slate-500")} ${esc(activeMeeting.lokasi || "-")}</span>
              </div>
            ` : ""}
          `}
        </section>

        <section aria-label="Ringkasan Kehadiran" data-motion-stagger class="bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200">
          <div class="px-4 py-3.5">
            <p class="text-xs font-medium text-slate-500">Terdaftar</p>
            <p data-summary-total class="mt-1 text-2xl font-semibold text-slate-900 tabular-nums" data-motion-count="${summary.total}">${summary.total}</p>
          </div>
          <div class="px-4 py-3.5">
            <p class="text-xs font-medium text-emerald-700">Hadir</p>
            <p data-summary-hadir class="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">${summary.hadir} <span class="text-sm font-medium text-slate-500">(${summary.quorumPct}%)</span></p>
          </div>
          <div class="px-4 py-3.5">
            <p class="text-xs font-medium text-amber-800">Izin / Sakit</p>
            <p data-summary-izinsakit class="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">${summary.izin + summary.sakit} <span class="text-xs font-normal text-slate-500">(${summary.izin} izin · ${summary.sakit} sakit)</span></p>
          </div>
          <div class="px-4 py-3.5">
            <p class="text-xs font-medium text-slate-500">Belum Hadir</p>
            <p data-summary-belum class="mt-1 text-2xl font-semibold text-slate-700 tabular-nums" data-motion-count="${summary.belumHadir}">${summary.belumHadir}</p>
          </div>
        </section>

        <section aria-label="Daftar Hadir Anggota Dewan" class="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div class="p-4 border-b border-slate-200 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-sm font-semibold text-slate-900">Daftar Hadir Peserta</div>
              <div class="flex flex-wrap items-center gap-2">
                <span data-bulk-hadir-wrap class="${activeMeeting && summary.belumHadir > 0 ? "inline-flex items-center gap-2" : "hidden"}">
                  ${state.dewan.confirmBulkHadir ? `
                    <span class="text-xs font-medium text-emerald-800">Tandai <span data-bulk-belum-count>${summary.belumHadir}</span> belum hadir?</span>
                    <button type="button" id="dewan-bulk-hadir-confirm" class="btn-primary text-xs py-1.5 px-3 bg-emerald-700 hover:bg-emerald-800">Ya, Semua Hadir</button>
                    <button type="button" id="dewan-bulk-hadir-cancel" class="btn-ghost text-xs py-1.5 px-2">Batal</button>
                  ` : `
                    <button type="button" id="dewan-bulk-hadir-ask" class="btn-secondary text-xs py-1.5 px-3 text-emerald-800 border-emerald-200 hover:bg-emerald-50">
                      ${icon("checkCircle", "w-3.5 h-3.5")}
                      <span>Tandai Semua Hadir</span>
                    </button>
                  `}
                </span>
                <button type="button" id="dewan-toggle-populate" class="btn-secondary text-xs py-1.5 px-3" ${!activeMeeting ? "disabled" : ""}>
                  ${icon("userPlus", "w-3.5 h-3.5")}
                  <span>Muat Peserta</span>
                </button>
                ${summary.total > 0 ? (
                  state.dewan.confirmClearMeeting ? `
                    <button type="button" id="dewan-clear-cancel" class="btn-ghost text-xs py-1.5 px-2.5">Batal</button>
                    <button type="button" id="dewan-clear-confirm" class="btn-danger text-xs py-1.5 px-3">Ya, Kosongkan</button>
                  ` : `
                    <button type="button" id="dewan-clear-ask" class="btn-ghost text-xs text-red-700 hover:bg-red-50 py-1.5 px-2.5">
                      ${icon("trash", "w-3.5 h-3.5")}
                      <span>Kosongkan</span>
                    </button>
                  `
                ) : ""}
              </div>
            </div>

            <div id="dewan-populate-drawer" class="${state.dewan.showPopulatePanel || summary.total === 0 ? "" : "hidden "}rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <div>
                  <label for="dewan-pop-komisi" class="field-label">Komisi / Pimpinan</label>
                  <select id="dewan-pop-komisi" class="field-input bg-white">
                    <option value="Semua">Semua Anggota Aktif</option>
                    <option value="__PIMPINAN__" ${state.dewan.populateKomisi === "__PIMPINAN__" ? "selected" : ""}>Hanya Pimpinan DPRD</option>
                    ${filterOpts.komisi.map((k) => `<option value="${esc(k)}" ${state.dewan.populateKomisi === k ? "selected" : ""}>${esc(k)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label for="dewan-pop-fraksi" class="field-label">Fraksi</label>
                  <select id="dewan-pop-fraksi" class="field-input bg-white">
                    <option value="Semua">Semua Fraksi</option>
                    ${filterOpts.fraksi.map((f) => `<option value="${esc(f)}" ${state.dewan.populateFraksi === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label for="dewan-pop-dapil" class="field-label">Dapil</label>
                  <select id="dewan-pop-dapil" class="field-input bg-white">
                    <option value="Semua">Semua Dapil</option>
                    ${filterOpts.dapil.map((dp) => `<option value="${esc(dp)}" ${state.dewan.populateDapil === dp ? "selected" : ""}>${esc(dp)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <button type="button" id="dewan-populate-btn" class="btn-primary w-full min-h-[40px]" ${!activeMeeting ? "disabled" : ""}>
                    ${icon("userPlus", "w-4 h-4")}
                    <span>Muat ke Daftar</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="space-y-2.5">
              <div class="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div class="relative flex-1 min-w-0">
                  ${icon("search", "w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none")}
                  <input
                    id="dewan-absensi-search"
                    type="text"
                    value="${esc(state.dewan.search)}"
                    placeholder="Ketik nama anggota dewan untuk absen cepat..."
                    autocomplete="off"
                    class="field-input pl-10 pr-9 min-h-[44px] text-sm"
                  />
                  <button
                    type="button"
                    id="dewan-absensi-search-clear"
                    aria-label="Hapus pencarian"
                    class="${state.dewan.search ? "" : "hidden "}absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  >
                    ${icon("x", "w-4 h-4")}
                  </button>
                </div>
                <div id="dewan-absensi-count" class="text-xs font-medium text-slate-600 tabular-nums shrink-0 sm:px-1">
                  Menampilkan ${summary.total} peserta
                </div>
              </div>

              <div class="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Filter cepat per Komisi">
                ${["Semua", ...filterOpts.komisi].map((k) => {
                  const active = state.dewan.filterKomisi === k;
                  const shortLabel = k === "Semua" ? "Semua Komisi" : (k.includes("(") ? k.slice(0, k.indexOf("(")).trim() : k);
                  return `
                    <button
                      type="button"
                      data-quick-komisi="${esc(k)}"
                      aria-pressed="${active ? "true" : "false"}"
                      class="px-3 py-1.5 min-h-[34px] rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? "bg-[#0F2942] text-white border-[#0F2942]"
                          : "bg-white text-slate-700 border-slate-300 hover:border-[#0F2942]/50 hover:text-[#0F2942]"
                      }"
                    >
                      ${esc(shortLabel)}
                    </button>
                  `;
                }).join("")}
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select id="dewan-filter-fraksi" class="field-input min-h-[40px]" aria-label="Filter Fraksi">
                  <option value="Semua">Semua Fraksi</option>
                  ${filterOpts.fraksi.map((f) => `<option value="${esc(f)}" ${state.dewan.filterFraksi === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
                </select>
                <select id="dewan-filter-status" class="field-input min-h-[40px]" aria-label="Filter Status Kehadiran">
                  <option value="Semua">Semua Status</option>
                  <option value="Belum Hadir" ${state.dewan.filterStatus === "Belum Hadir" ? "selected" : ""}>Belum Hadir saja</option>
                  <option value="Hadir" ${state.dewan.filterStatus === "Hadir" ? "selected" : ""}>Hadir saja</option>
                  <option value="Izin" ${state.dewan.filterStatus === "Izin" ? "selected" : ""}>Izin saja</option>
                  <option value="Sakit" ${state.dewan.filterStatus === "Sakit" ? "selected" : ""}>Sakit saja</option>
                </select>
                <select id="dewan-group-by" class="field-input min-h-[40px]" aria-label="Kelompokkan daftar">
                  <option value="semua" ${state.dewan.groupBy === "semua" ? "selected" : ""}>Urut Berdasarkan Jabatan</option>
                  <option value="fraksi" ${state.dewan.groupBy === "fraksi" ? "selected" : ""}>Kelompokkan per Fraksi</option>
                  <option value="komisi" ${state.dewan.groupBy === "komisi" ? "selected" : ""}>Kelompokkan per Komisi</option>
                  <option value="dapil" ${state.dewan.groupBy === "dapil" ? "selected" : ""}>Kelompokkan per Dapil</option>
                </select>
              </div>
            </div>
          </div>

          <div id="dewan-absensi-body"></div>
        </section>
      </div>
    `;

    container.querySelector("#dewan-add-rapat-btn")?.addEventListener("click", () => openRapatFormPage(null));
    container.querySelector("#dewan-empty-add-rapat")?.addEventListener("click", () => openRapatFormPage(null));
    container.querySelector("#dewan-edit-rapat-btn")?.addEventListener("click", () => {
      if (activeMeeting) openRapatFormPage(activeMeeting.id);
    });
    container.querySelector("#dewan-ask-del-rapat-btn")?.addEventListener("click", () => {
      state.dewan.confirmDeleteRapat = true;
      renderDewanAbsensiTab();
    });
    container.querySelector("#dewan-rapat-del-cancel")?.addEventListener("click", () => {
      state.dewan.confirmDeleteRapat = false;
      renderDewanAbsensiTab();
    });
    container.querySelector("#dewan-rapat-del-confirm")?.addEventListener("click", () => {
      if (!activeMeeting) return;
      state.dewan.confirmDeleteRapat = false;
      state.dewan.selectedJadwalId = "";
      store.deleteRapat(activeMeeting.id);
      renderDewanView();
    });

    container.querySelector("#dewan-meeting-select")?.addEventListener("change", (e) => {
      state.dewan.selectedJadwalId = e.target.value;
      state.dewan.confirmDeleteRapat = false;
      state.dewan.confirmClearMeeting = false;
      renderDewanAbsensiTab();
    });

    container.querySelector("#dewan-export-pdf")?.addEventListener("click", (e) => {
      if (!activeMeeting || !downloadAttendancePdfReport) return;
      const btn = e.currentTarget;
      const rows = store.getAbsensiByJadwal(activeMeeting.id).map((r) => ({
        ...r,
        checkedInLabel: formatCheckInTime(r.checkedInAt) || "-"
      }));
      const slug = activeMeeting.judul.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
      const filename = `Daftar-Hadir-${slug || "rapat"}-${activeMeeting.tanggal}.pdf`;
      downloadAttendancePdfReport(filename, {
        orgName: store.getBranding().orgName || "DPRD Kabupaten Brebes",
        verifierName: store.getBranding().roleLabel || "Admin Sekretariat",
        meetingType: activeMeeting.jenisRapat || "Rapat Paripurna",
        meetingTitle: activeMeeting.judul,
        meetingDateLabel: `${formatDateFull(activeMeeting.tanggal)} (${activeMeeting.waktu} WIB)`,
        meetingLocation: activeMeeting.lokasi,
        rows,
        summary,
        exportDateLabel: formatDateFull(toISODate(new Date()))
      });
      flashButtonLabel(btn, "Terunduh");
    });

    container.querySelector("#dewan-toggle-populate")?.addEventListener("click", () => {
      state.dewan.showPopulatePanel = !state.dewan.showPopulatePanel;
      container.querySelector("#dewan-populate-drawer")?.classList.toggle("hidden", !state.dewan.showPopulatePanel);
    });

    container.querySelector("#dewan-pop-komisi")?.addEventListener("change", (e) => {
      state.dewan.populateKomisi = e.target.value;
    });
    container.querySelector("#dewan-pop-fraksi")?.addEventListener("change", (e) => {
      state.dewan.populateFraksi = e.target.value;
    });
    container.querySelector("#dewan-pop-dapil")?.addEventListener("change", (e) => {
      state.dewan.populateDapil = e.target.value;
    });

    container.querySelector("#dewan-populate-btn")?.addEventListener("click", () => {
      if (!activeMeeting) return;
      const isPimpinanOnly = state.dewan.populateKomisi === "__PIMPINAN__";
      const res = store.bulkPopulateDewanToMeeting(activeMeeting.id, {
        pimpinanOnly: isPimpinanOnly,
        komisi: isPimpinanOnly ? "Semua" : state.dewan.populateKomisi,
        fraksi: state.dewan.populateFraksi,
        dapil: state.dewan.populateDapil
      });
      if (res.matchedCount === 0) return;
      if (res.added > 0) {
        state.dewan.showPopulatePanel = false;
      }
      renderDewanAbsensiTab();
    });

    container.querySelector("#dewan-clear-ask")?.addEventListener("click", () => {
      state.dewan.confirmClearMeeting = true;
      state.dewan.confirmBulkHadir = false;
      preserveScroll(() => renderDewanAbsensiTab());
    });
    container.querySelector("#dewan-clear-cancel")?.addEventListener("click", () => {
      state.dewan.confirmClearMeeting = false;
      preserveScroll(() => renderDewanAbsensiTab());
    });
    container.querySelector("#dewan-clear-confirm")?.addEventListener("click", () => {
      if (!activeMeeting) return;
      state.dewan.confirmClearMeeting = false;
      store.clearMeetingAttendance(activeMeeting.id);
      preserveScroll(() => renderDewanAbsensiTab());
    });

    container.querySelector("#dewan-bulk-hadir-ask")?.addEventListener("click", () => {
      state.dewan.confirmBulkHadir = true;
      state.dewan.confirmClearMeeting = false;
      preserveScroll(() => renderDewanAbsensiTab());
    });
    container.querySelector("#dewan-bulk-hadir-cancel")?.addEventListener("click", () => {
      state.dewan.confirmBulkHadir = false;
      preserveScroll(() => renderDewanAbsensiTab());
    });
    container.querySelector("#dewan-bulk-hadir-confirm")?.addEventListener("click", () => {
      if (!activeMeeting) return;
      state.dewan.confirmBulkHadir = false;
      const targets = store.getAbsensiByJadwal(activeMeeting.id)
        .filter((r) => r.status === "Belum Hadir")
        .map((r) => r.dewanId);
      store.bulkSetMeetingAttendance(activeMeeting.id, targets, "Hadir", {
        verifiedBy: store.getBranding().roleLabel || "Admin Sekretariat"
      });
      preserveScroll(() => renderDewanAbsensiTab());
    });

    const absensiSearchEl = container.querySelector("#dewan-absensi-search");
    const absensiSearchClearBtn = container.querySelector("#dewan-absensi-search-clear");
    const syncSearchClear = () => {
      absensiSearchClearBtn?.classList.toggle("hidden", !String(state.dewan.search || "").length);
    };
    absensiSearchEl?.addEventListener("input", (e) => {
      state.dewan.search = e.target.value;
      syncSearchClear();
      renderDewanAbsensiRowsOnly();
    });
    absensiSearchClearBtn?.addEventListener("click", () => {
      state.dewan.search = "";
      if (absensiSearchEl) {
        absensiSearchEl.value = "";
        absensiSearchEl.focus({ preventScroll: true });
      }
      syncSearchClear();
      closeSearchSuggestions();
      renderDewanAbsensiRowsOnly();
    });
    if (absensiSearchEl) {
      attachSearchSuggestions(absensiSearchEl, {
        scopeLabel: "Saran Anggota Dewan (Rapat Ini)",
        getSuggestions: (q) => buildDewanAbsensiSuggestions(q, state.dewan.selectedJadwalId),
        onSelect: (item) => {
          state.dewan.search = item.value;
          syncSearchClear();
          renderDewanAbsensiRowsOnly();
        }
      });
    }
    container.querySelectorAll("[data-quick-komisi]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextKomisi = btn.getAttribute("data-quick-komisi") || "Semua";
        state.dewan.filterKomisi = nextKomisi;
        container.querySelectorAll("[data-quick-komisi]").forEach((chip) => {
          const active = (chip.getAttribute("data-quick-komisi") || "Semua") === nextKomisi;
          chip.setAttribute("aria-pressed", String(active));
          chip.className = `px-3 py-1.5 min-h-[34px] rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
            active
              ? "bg-[#0F2942] text-white border-[#0F2942]"
              : "bg-white text-slate-700 border-slate-300 hover:border-[#0F2942]/50 hover:text-[#0F2942]"
          }`;
        });
        renderDewanAbsensiRowsOnly();
      });
    });
    container.querySelector("#dewan-group-by")?.addEventListener("change", (e) => {
      state.dewan.groupBy = e.target.value;
      renderDewanAbsensiRowsOnly();
    });
    container.querySelector("#dewan-filter-fraksi")?.addEventListener("change", (e) => {
      state.dewan.filterFraksi = e.target.value;
      renderDewanAbsensiRowsOnly();
    });
    container.querySelector("#dewan-filter-status")?.addEventListener("change", (e) => {
      state.dewan.filterStatus = e.target.value;
      renderDewanAbsensiRowsOnly();
    });

    renderDewanAbsensiRowsOnly();
  }

  function getFilteredAbsensiRows(jadwalId) {
    const allRows = store.getAbsensiByJadwal(jadwalId);
    const byDropdown = allRows.filter((row) => {
      if (state.dewan.filterKomisi !== "Semua" && row.komisi !== state.dewan.filterKomisi) return false;
      if (state.dewan.filterFraksi !== "Semua" && row.fraksi !== state.dewan.filterFraksi) return false;
      if (state.dewan.filterDapil !== "Semua" && row.dapil !== state.dewan.filterDapil) return false;
      if (state.dewan.filterStatus !== "Semua" && row.status !== state.dewan.filterStatus) return false;
      return true;
    });
    const q = state.dewan.search.trim();
    const filtered = q
      ? filterAndRankByQuery(byDropdown, q, (row) => ({
          primary: row.nama,
          secondary: `${row.jabatan} ${row.komisi} ${row.fraksi} ${row.dapil}`
        }))
      : byDropdown;
    return { allRows, filtered };
  }

  function buildAbsensiGroups(filtered) {
    const groupKey = state.dewan.groupBy;
    const hasSearch = Boolean(state.dewan.search.trim());
    const groups = new Map();
    if (groupKey === "semua" || hasSearch) {
      groups.set(hasSearch ? `Hasil Pencarian (${filtered.length})` : `Daftar Hadir Urut Jabatan (${filtered.length})`, filtered);
      return Array.from(groups.entries());
    }
    filtered.forEach((row) => {
      const label = row[groupKey] || "Lainnya";
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(row);
    });
    const komisiOrder = (label) => {
      const s = String(label || "").toLowerCase();
      if (s.includes("pimpinan")) return 0;
      if (s.includes("komisi iv")) return 4;
      if (s.includes("komisi iii")) return 3;
      if (s.includes("komisi ii")) return 2;
      if (s.includes("komisi i")) return 1;
      return 9;
    };
    const dapilOrder = (label) => {
      const s = String(label || "").toLowerCase();
      if (s.includes("dapil vi") || s.includes("dapil 6")) return 6;
      if (s.includes("dapil v") || s.includes("dapil 5")) return 5;
      if (s.includes("dapil iv") || s.includes("dapil 4")) return 4;
      if (s.includes("dapil iii") || s.includes("dapil 3")) return 3;
      if (s.includes("dapil ii") || s.includes("dapil 2")) return 2;
      if (s.includes("dapil i") || s.includes("dapil 1")) return 1;
      return 9;
    };
    return Array.from(groups.entries()).sort((a, b) => {
      if (groupKey === "komisi") {
        const diff = komisiOrder(a[0]) - komisiOrder(b[0]);
        if (diff !== 0) return diff;
      } else if (groupKey === "dapil") {
        const diff = dapilOrder(a[0]) - dapilOrder(b[0]);
        if (diff !== 0) return diff;
      }
      return a[0].localeCompare(b[0], "id");
    });
  }

  function buildRowSignature(row) {
    return `${row.status}|${row.checkedInAt || ""}|${row.verifiedBy || ""}|${row.catatan || ""}`;
  }

  function renderNoteFormHtml(row) {
    const isIzin = row.status === "Izin";
    const isSakit = row.status === "Sakit";
    if (!isIzin && !isSakit) return "";
    return `
      <form data-absen-note-form="${esc(row.dewanId)}" data-absen-note-status="${esc(row.status)}" novalidate class="pl-0 lg:pl-14 flex flex-wrap sm:flex-nowrap items-center gap-2 inline-bar-enter">
        <input
          type="text"
          name="catatan"
          maxlength="200"
          value="${esc(row.catatan || "")}"
          placeholder="Alasan ${isIzin ? "izin (misal: Dinas Luar)" : "sakit (misal: Rawat Jalan)"}..."
          class="field-input flex-1 min-h-[32px] py-1 text-xs bg-white"
        />
        <button type="submit" class="btn-secondary text-xs py-1 px-2.5 min-h-[32px] shrink-0">Simpan Keterangan</button>
      </form>
    `;
  }

  function bindNoteFormListener(form, jadwalId) {
    if (!form) return;
    bindLiveErrorClear(form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const dewanId = form.getAttribute("data-absen-note-form");
      const status = form.getAttribute("data-absen-note-status");
      const inputEl = form.querySelector('input[name="catatan"]');
      const catatan = sanitizePlainInput(inputEl?.value);
      const noteErr = validateOptionalText(catatan, "Keterangan", { min: 2, max: 200 });
      if (noteErr) {
        setFieldError(inputEl, noteErr);
        inputEl?.focus();
        return;
      }
      clearFieldError(inputEl);
      store.setDewanAttendance(jadwalId, dewanId, status, {
        catatan,
        verifiedBy: store.getBranding().roleLabel || "Admin Sekretariat"
      });
      flashButtonLabel(form.querySelector('button[type="submit"]'), "Tersimpan");
    });
  }

  function updateAttendanceSummaryInPlace(jadwalId) {
    const container = document.getElementById("dewan-tab-content");
    if (!container || !jadwalId) return;
    const summary = store.getAttendanceSummary(jadwalId);
    const elTotal = container.querySelector("[data-summary-total]");
    const elHadir = container.querySelector("[data-summary-hadir]");
    const elIzinSakit = container.querySelector("[data-summary-izinsakit]");
    const elBelum = container.querySelector("[data-summary-belum]");
    if (elTotal) elTotal.textContent = String(summary.total);
    if (elHadir) elHadir.innerHTML = `${summary.hadir} <span class="text-sm font-medium text-slate-500">(${summary.quorumPct}%)</span>`;
    if (elIzinSakit) elIzinSakit.innerHTML = `${summary.izin + summary.sakit} <span class="text-xs font-normal text-slate-500">(${summary.izin} izin · ${summary.sakit} sakit)</span>`;
    if (elBelum) elBelum.textContent = String(summary.belumHadir);

    const pdfBtn = container.querySelector("#dewan-export-pdf");
    if (pdfBtn) pdfBtn.disabled = summary.total === 0;

    const bulkWrap = container.querySelector("[data-bulk-hadir-wrap]");
    if (bulkWrap) {
      bulkWrap.classList.toggle("hidden", summary.belumHadir <= 0);
      bulkWrap.classList.toggle("inline-flex", summary.belumHadir > 0);
      bulkWrap.classList.toggle("items-center", summary.belumHadir > 0);
      bulkWrap.classList.toggle("gap-2", summary.belumHadir > 0);
      const countSpan = bulkWrap.querySelector("[data-bulk-belum-count]");
      if (countSpan) countSpan.textContent = String(summary.belumHadir);
    }
  }

  function patchAttendanceRowInPlace(rowEl, row, jadwalId, { animate = false, focusNote = false } = {}) {
    if (!rowEl || !row) return;
    const badgeCls = ABSENSI_BADGE_STYLES[row.status] || ABSENSI_BADGE_STYLES["Belum Hadir"];
    const timeLabel = formatCheckInTime(row.checkedInAt);
    const isHadir = row.status === "Hadir";
    const isIzin = row.status === "Izin";
    const isSakit = row.status === "Sakit";

    rowEl.setAttribute("data-row-sig", buildRowSignature(row));

    const statusBadge = rowEl.querySelector("[data-row-status-badge]");
    if (statusBadge) {
      statusBadge.className = `px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-colors ${badgeCls}`;
      statusBadge.textContent = row.status;
    }

    const checkInWrap = rowEl.querySelector("[data-row-checkin-meta]");
    if (checkInWrap) {
      if (timeLabel) {
        checkInWrap.classList.remove("hidden");
        checkInWrap.classList.add("inline-flex", "items-center", "gap-2");
        checkInWrap.innerHTML = `<span>•</span><span class="font-semibold text-emerald-700 tabular-nums">Tercatat ${esc(timeLabel)}</span>`;
      } else {
        checkInWrap.classList.add("hidden");
        checkInWrap.classList.remove("inline-flex", "items-center", "gap-2");
        checkInWrap.innerHTML = "";
      }
    }

    rowEl.querySelectorAll("[data-absen-dewan]").forEach((btn) => {
      const st = btn.getAttribute("data-absen-status");
      if (st === "Hadir") {
        btn.className = `col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 sm:px-5 rounded-lg text-sm font-bold border-2 transition-all active:scale-[0.98] ${isHadir ? "bg-emerald-600 text-white border-emerald-600 shadow-sm" : "bg-emerald-50/70 text-emerald-900 border-emerald-500 hover:bg-emerald-600 hover:text-white"}`;
        btn.setAttribute("aria-pressed", String(isHadir));
      } else if (st === "Izin") {
        btn.className = `inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${isIzin ? "bg-amber-600 text-white border-amber-600" : "bg-white text-amber-800 border-amber-300 hover:bg-amber-50"}`;
        btn.setAttribute("aria-pressed", String(isIzin));
      } else if (st === "Sakit") {
        btn.className = `inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${isSakit ? "bg-sky-600 text-white border-sky-600" : "bg-white text-sky-800 border-sky-300 hover:bg-sky-50"}`;
        btn.setAttribute("aria-pressed", String(isSakit));
      } else if (st === "Belum Hadir") {
        btn.classList.toggle("hidden", row.status === "Belum Hadir");
      }
    });

    const noteWrap = rowEl.querySelector("[data-row-note-wrap]");
    if (noteWrap) {
      const existingForm = noteWrap.querySelector("[data-absen-note-form]");
      const existingInput = existingForm?.querySelector('input[name="catatan"]');
      const isUserTyping = existingInput && document.activeElement === existingInput;
      if (isIzin || isSakit) {
        if (!existingForm || existingForm.getAttribute("data-absen-note-status") !== row.status) {
          noteWrap.innerHTML = renderNoteFormHtml(row);
          const newForm = noteWrap.querySelector("[data-absen-note-form]");
          bindNoteFormListener(newForm, jadwalId);
        } else if (!isUserTyping && existingInput && existingInput.value !== (row.catatan || "")) {
          existingInput.value = row.catatan || "";
        }
        if (focusNote) {
          noteWrap.querySelector('input[name="catatan"]')?.focus({ preventScroll: true });
        }
      } else {
        noteWrap.innerHTML = "";
      }
    }

    if (animate) {
      pulseElement(rowEl);
      const savedChip = rowEl.querySelector("[data-row-saved-chip]");
      if (savedChip) {
        savedChip.textContent = row.status === "Belum Hadir" ? "Direset" : "Tersimpan";
        savedChip.classList.remove("opacity-0");
        savedChip.classList.add("opacity-100");
        clearTimeout(savedChip._hideTimer);
        savedChip._hideTimer = setTimeout(() => {
          if (savedChip.isConnected) {
            savedChip.classList.remove("opacity-100");
            savedChip.classList.add("opacity-0");
          }
        }, 1250);
      }
    }
  }

  function syncDewanAbsensiLive() {
    const body = document.getElementById("dewan-absensi-body");
    const jadwalId = state.dewan.selectedJadwalId;
    if (!body || !jadwalId || !store.getRapatById(jadwalId)) {
      renderDewanView();
      return;
    }

    updateAttendanceSummaryInPlace(jadwalId);
    const { allRows, filtered } = getFilteredAbsensiRows(jadwalId);
    const existingRowEls = Array.from(body.querySelectorAll("[data-absensi-row]"));
    const existingIds = existingRowEls.map((el) => el.getAttribute("data-absensi-row"));
    const nextIds = filtered.map((r) => r.dewanId);

    const sameSet = allRows.length > 0 &&
      existingIds.length === nextIds.length &&
      existingIds.every((id, idx) => id === nextIds[idx]);

    if (!sameSet) {
      const prevScrollY = window.scrollY;
      renderDewanAbsensiRowsOnly();
      requestAnimationFrame(() => window.scrollTo({ top: prevScrollY, behavior: "instant" }));
      return;
    }

    const rowMap = new Map(filtered.map((r) => [r.dewanId, r]));
    existingRowEls.forEach((el) => {
      const id = el.getAttribute("data-absensi-row");
      const nextRow = rowMap.get(id);
      if (!nextRow) return;
      const nextSig = buildRowSignature(nextRow);
      if (el.getAttribute("data-row-sig") !== nextSig) {
        patchAttendanceRowInPlace(el, nextRow, jadwalId, { animate: false });
      }
    });

    const sortedGroups = buildAbsensiGroups(filtered);
    sortedGroups.forEach(([groupTitle, rows]) => {
      const gBox = body.querySelector(`[data-group-box="${CSS.escape(groupTitle)}"]`);
      const countEl = gBox?.querySelector("[data-group-hadir-count]");
      if (countEl) {
        const hadirCount = rows.filter((r) => r.status === "Hadir").length;
        countEl.textContent = `Hadir ${hadirCount} / ${rows.length}`;
      }
    });
  }

  function renderDewanAbsensiRowsOnly() {
    const body = document.getElementById("dewan-absensi-body");
    if (!body) return;
    const jadwalId = state.dewan.selectedJadwalId;
    if (!jadwalId) {
      body.innerHTML = `<div class="p-8 text-center text-sm text-slate-600">Pilih agenda rapat terlebih dahulu untuk mencatat kehadiran anggota dewan.</div>`;
      return;
    }

    const { allRows, filtered } = getFilteredAbsensiRows(jadwalId);
    const countEl = document.getElementById("dewan-absensi-count");
    if (countEl) {
      countEl.textContent = filtered.length === allRows.length
        ? `Menampilkan ${allRows.length} peserta`
        : `Menampilkan ${filtered.length} dari ${allRows.length} peserta`;
    }

    if (allRows.length === 0) {
      body.innerHTML = `
        <div class="p-8 text-center">
          <p class="text-sm font-semibold text-parliament-900">Daftar hadir rapat ini masih kosong.</p>
          <p class="mt-1 text-xs text-slate-600">Gunakan panel "Muat Peserta" di atas untuk mengisi anggota berdasarkan Komisi, Fraksi, atau Dapil.</p>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      body.innerHTML = `<div class="p-8 text-center text-sm text-slate-600">Tidak ada anggota dewan yang sesuai filter pencarian.</div>`;
      return;
    }

    const sortedGroupEntries = buildAbsensiGroups(filtered);

    const renderMemberRow = (row) => {
      const badgeCls = ABSENSI_BADGE_STYLES[row.status] || ABSENSI_BADGE_STYLES["Belum Hadir"];
      const timeLabel = formatCheckInTime(row.checkedInAt);
      const isHadir = row.status === "Hadir";
      const isIzin = row.status === "Izin";
      const isSakit = row.status === "Sakit";

      return `
        <div data-absensi-row="${esc(row.dewanId)}" data-row-sig="${esc(buildRowSignature(row))}" class="p-4 space-y-2.5 hover:bg-slate-50/70 transition-colors">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <button type="button" data-dewan-detail="${esc(row.dewanId)}" class="flex items-start gap-3 min-w-0 text-left group flex-1">
              ${renderDewanAvatar(row.nama, row.fotoUrl, "w-11 h-11")}
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="text-sm font-semibold text-parliament-900 group-hover:underline">${esc(row.nama)}</p>
                  <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">${esc(row.jabatan)}</span>
                  <span data-row-status-badge class="px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-colors ${badgeCls}">${esc(row.status)}</span>
                  <span data-row-saved-chip class="text-[11px] font-medium text-emerald-700 opacity-0 transition-opacity duration-300 pointer-events-none" aria-live="polite"></span>
                </div>
                <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span class="font-medium text-parliament-800">${esc(row.komisi)}</span>
                  <span>•</span>
                  <span>${esc(row.fraksi)}</span>
                  <span>•</span>
                  <span>${esc(row.dapil)}</span>
                  <span data-row-checkin-meta class="${timeLabel ? "inline-flex items-center gap-2" : "hidden"}">
                    ${timeLabel ? `<span>•</span><span class="font-semibold text-emerald-700 tabular-nums">Tercatat ${esc(timeLabel)}</span>` : ""}
                  </span>
                </div>
              </div>
            </button>

            <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
              <button
                type="button"
                data-absen-dewan="${esc(row.dewanId)}"
                data-absen-status="Hadir"
                aria-pressed="${isHadir ? "true" : "false"}"
                class="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 sm:px-5 rounded-lg text-sm font-bold border-2 transition-all active:scale-[0.98] ${isHadir ? "bg-emerald-600 text-white border-emerald-600 shadow-sm" : "bg-emerald-50/70 text-emerald-900 border-emerald-500 hover:bg-emerald-600 hover:text-white"}"
              >
                ${icon("check", "w-4 h-4 shrink-0")}
                <span>Hadir</span>
              </button>
              <button
                type="button"
                data-absen-dewan="${esc(row.dewanId)}"
                data-absen-status="Izin"
                aria-pressed="${isIzin ? "true" : "false"}"
                class="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${isIzin ? "bg-amber-600 text-white border-amber-600" : "bg-white text-amber-800 border-amber-300 hover:bg-amber-50"}"
              >
                Izin
              </button>
              <button
                type="button"
                data-absen-dewan="${esc(row.dewanId)}"
                data-absen-status="Sakit"
                aria-pressed="${isSakit ? "true" : "false"}"
                class="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${isSakit ? "bg-sky-600 text-white border-sky-600" : "bg-white text-sky-800 border-sky-300 hover:bg-sky-50"}"
              >
                Sakit
              </button>
              <div class="col-span-2 sm:col-span-1 flex items-center justify-end gap-1">
                <button
                  type="button"
                  data-absen-dewan="${esc(row.dewanId)}"
                  data-absen-status="Belum Hadir"
                  class="${row.status === "Belum Hadir" ? "hidden " : ""}min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-parliament-900 hover:bg-slate-100"
                  title="Reset ke Belum Hadir"
                >
                  Reset
                </button>
                <button
                  type="button"
                  data-remove-participant="${esc(row.dewanId)}"
                  class="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                  title="Keluarkan dari daftar rapat ini"
                  aria-label="Keluarkan ${esc(row.nama)} dari daftar rapat"
                >
                  ${icon("x", "w-4 h-4")}
                </button>
              </div>
            </div>
          </div>

          <div data-row-note-wrap>${renderNoteFormHtml(row)}</div>
        </div>
      `;
    };

    body.innerHTML = sortedGroupEntries.map(([groupTitle, rows]) => {
      const hadirCount = rows.filter((r) => r.status === "Hadir").length;
      return `
        <div data-group-box="${esc(groupTitle)}" class="border-b border-slate-200 last:border-b-0">
          <div class="px-4 py-2.5 bg-slate-100 border-b border-slate-300 flex items-center justify-between gap-3">
            <h3 class="text-xs font-bold text-parliament-900">${esc(groupTitle)}</h3>
            <span data-group-hadir-count class="text-xs font-semibold text-slate-600 tabular-nums">Hadir ${hadirCount} / ${rows.length}</span>
          </div>
          <div class="divide-y divide-slate-200">
            ${rows.map(renderMemberRow).join("")}
          </div>
        </div>
      `;
    }).join("");

    body.querySelectorAll("[data-dewan-detail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openDewanDetailPage(btn.getAttribute("data-dewan-detail"), jadwalId);
      });
    });

    body.querySelectorAll("[data-absen-dewan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dewanId = btn.getAttribute("data-absen-dewan");
        const nextStatus = btn.getAttribute("data-absen-status");
        const rowEl = btn.closest("[data-absensi-row]");
        const existingRow = store.getAbsensiByJadwal(jadwalId).find((r) => r.dewanId === dewanId);
        if (existingRow && existingRow.status === nextStatus) {
          if (rowEl) pulseElement(rowEl);
          return;
        }
        const roleVerifier = store.getBranding().roleLabel || "Admin Sekretariat";
        store.setDewanAttendance(jadwalId, dewanId, nextStatus, {
          verifiedBy: roleVerifier
        });
        const updatedRow = store.getAbsensiByJadwal(jadwalId).find((r) => r.dewanId === dewanId);
        if (rowEl && updatedRow && rowEl.isConnected) {
          patchAttendanceRowInPlace(rowEl, updatedRow, jadwalId, {
            animate: true,
            focusNote: nextStatus === "Izin" || nextStatus === "Sakit"
          });
        }
      });
    });

    body.querySelectorAll("[data-absen-note-form]").forEach((form) => {
      bindNoteFormListener(form, jadwalId);
    });

    body.querySelectorAll("[data-remove-participant]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dewanId = btn.getAttribute("data-remove-participant");
        store.removeDewanFromMeeting(jadwalId, dewanId);
      });
    });
  }

  return {
    openRapatFormPage,
    renderRapatFormPageView,
    renderDewanAbsensiTab,
    syncDewanAbsensiLive,
    renderDewanAbsensiRowsOnly
  };
}
