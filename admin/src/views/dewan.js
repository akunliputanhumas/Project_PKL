import { buildDewanPhotoPath, compressPhotoFile } from "../firebase.js";
import { downloadAttendancePdfReport } from "../pdf.js";
import { filterAndRankByQuery } from "../fuzzy.js";
import { pulseElement } from "../motion.js";
import {
  CATEGORY_PALETTE,
  STAGE_STYLES,
  ABSENSI_BADGE_STYLES,
  getCategoryStyle,
  icon,
  esc,
  safeUrl,
  DAYS_ID,
  MONTHS_ID,
  MONTHS_SHORT_ID,
  parseISODate,
  formatDateFull,
  formatDateShort,
  formatPublishedDate,
  formatWeekRange,
  formatMonthKey,
  formatCheckInTime,
  getAvailableMonths,
  renderCategoryBadge,
  renderStageBadge,
  renderInfoHint,
  ensureValidCategoryFilter,
  paginateRows,
  renderPaginationFooter,
  getInitials,
  computeInitials,
  normalizeIndoPhone,
  buildWhatsAppMessage,
  buildPublicArticleUrl,
  copyTextToClipboard,
  findScheduleConflicts
} from "../utils.js";
import {
  bindLiveErrorClear,
  clearFieldError,
  clearFormErrors,
  setFieldError,
  applyValidationErrors,
  sanitizePlainInput,
  validateMeaningfulText,
  validateOptionalText,
  validateDateISO,
  validateTime24h,
  validatePhotoFileDeep,
  validateOnlineForAction
} from "../validation.js";
import { CONSTANTS } from "../store.js";
import { renderParticipantScopeHtml, bindParticipantScopePicker } from "./participant-scope.js";

const { STAGES, toISODate, getMondayOfWeek, addDays } = CONSTANTS;

export const DEWAN_REF_CONFIG = [
  { type: "komisi", title: "Daftar Komisi / Pimpinan", label: "Komisi", placeholder: "Nama komisi / alat kelengkapan" },
  { type: "fraksi", title: "Daftar Fraksi", label: "Fraksi", placeholder: "Nama fraksi" },
  { type: "dapil", title: "Daftar Dapil", label: "Dapil", placeholder: "Nama daerah pemilihan" },
  { type: "jabatan", title: "Daftar Jabatan", label: "Jabatan", placeholder: "Nama jabatan kedewanan" }
];

export function createDewanViews(ctx) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const closeSearchSuggestions = (...a) => ctx.closeSearchSuggestions(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildDewanAbsensiSuggestions = (...a) => ctx.buildDewanAbsensiSuggestions(...a);
  const buildDewanMasterSuggestions = (...a) => ctx.buildDewanMasterSuggestions(...a);
  const buildDewanReferensiSuggestions = (...a) => ctx.buildDewanReferensiSuggestions(...a);

  function renderDewanView() {
    const dewanList = store.getDewan();
    const rapatCount = store.getRapat().length;
    const activeTab = ["absensi", "master", "referensi"].includes(state.dewan.tab)
      ? state.dewan.tab
      : "absensi";
    state.dewan.tab = activeTab;

    const totalRef =
      store.getDewanMeta("komisi").length +
      store.getDewanMeta("fraksi").length +
      store.getDewanMeta("dapil").length +
      store.getDewanMeta("jabatan").length;

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Kehadiran Dewan</h1>
            <p class="mt-0.5 text-xs text-slate-500">Kelola agenda rapat mandiri dan pencatatan daftar hadir anggota DPRD.</p>
          </div>
          <div class="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 border border-slate-300 self-start xl:self-auto" role="tablist" aria-label="Submenu Kehadiran Dewan">
            <button
              type="button"
              role="tab"
              aria-selected="${activeTab === "absensi" ? "true" : "false"}"
              data-dewan-tab="absensi"
              class="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${activeTab === "absensi" ? "bg-white text-parliament-900 shadow-sm" : "text-slate-600 hover:text-parliament-900"}"
            >
              Agenda &amp; Absensi Rapat (${rapatCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="${activeTab === "master" ? "true" : "false"}"
              data-dewan-tab="master"
              class="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${activeTab === "master" ? "bg-white text-parliament-900 shadow-sm" : "text-slate-600 hover:text-parliament-900"}"
            >
              Master Anggota Dewan (${dewanList.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="${activeTab === "referensi" ? "true" : "false"}"
              data-dewan-tab="referensi"
              class="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${activeTab === "referensi" ? "bg-white text-parliament-900 shadow-sm" : "text-slate-600 hover:text-parliament-900"}"
            >
              Komisi, Fraksi, Dapil &amp; Jabatan (${totalRef})
            </button>
          </div>
        </div>

        <div id="dewan-tab-content"></div>
      </div>
    `;

    dom.main.querySelectorAll("[data-dewan-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTab = btn.getAttribute("data-dewan-tab");
        if (nextTab === state.dewan.tab) return;
        state.dewan.tab = nextTab;
        state.dewan.confirmDeleteId = null;
        state.dewan.confirmDeleteRapat = false;
        state.dewan.confirmClearMeeting = false;
        state.dewan.refEditing = null;
        state.dewan.refConfirmDelete = null;
        closeSearchSuggestions();
        renderDewanView();
      });
    });

    if (activeTab === "absensi") {
      renderDewanAbsensiTab();
    } else if (activeTab === "master") {
      renderDewanMasterTab();
    } else {
      renderDewanReferensiTab();
    }
  }

  function renderDewanAvatar(nama, fotoUrl, sizeCls = "w-11 h-11") {
    const initials = esc(getInitials(nama));
    const url = String(fotoUrl || "").trim();
    const isValidPhoto = url && (/^https?:\/\//i.test(url) || /^data:image\//i.test(url));
    if (isValidPhoto) {
      return `
        <div class="${sizeCls} rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0 relative">
          <img
            src="${esc(url)}"
            alt="Foto ${esc(nama)}"
            loading="lazy"
            data-avatar-img="true"
            class="w-full h-full object-cover"
          />
          <div class="hidden w-full h-full bg-slate-100 text-slate-700 items-center justify-center text-xs font-semibold">${initials}</div>
        </div>
      `;
    }
    return `
      <div class="${sizeCls} rounded-md bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center text-xs font-semibold shrink-0" aria-hidden="true">
        ${initials}
      </div>
    `;
  }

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
        <!-- Pengelola Agenda Rapat Mandiri + Ekspor -->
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

        <!-- Ringkasan Kehadiran -->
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

        <!-- Daftar Hadir & Pencatatan Admin -->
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

  function renderDewanMasterTab() {
    const container = document.getElementById("dewan-tab-content");
    if (!container) return;

    const dewanList = store.getDewan();
    const editing = state.dewan.editingId ? dewanList.find((d) => d.id === state.dewan.editingId) : null;
    if (state.dewan.editingId && !editing) state.dewan.editingId = null;

    const filterOpts = store.getDewanFilterOptions();
    const withCurrentOption = (list, currentVal, fallbackVal) => {
      const opts = list.slice();
      if (currentVal && !opts.includes(currentVal)) opts.unshift(currentVal);
      if (opts.length === 0) opts.push(fallbackVal || "-");
      return opts;
    };
    const komisiOpts = withCurrentOption(filterOpts.komisi, editing?.komisi, "Komisi I");
    const fraksiOpts = withCurrentOption(filterOpts.fraksi, editing?.fraksi, "Fraksi PDI Perjuangan");
    const dapilOpts = withCurrentOption(filterOpts.dapil, editing?.dapil, "Dapil 1");
    const jabatanOpts = withCurrentOption(filterOpts.jabatan, editing?.jabatan, "Anggota");
    const selectedKomisi = editing?.komisi || komisiOpts[0] || "-";
    const selectedFraksi = editing?.fraksi || fraksiOpts[0] || "-";
    const selectedDapil = editing?.dapil || dapilOpts[0] || "-";
    const selectedJabatan = editing?.jabatan || (jabatanOpts.includes("Anggota") ? "Anggota" : jabatanOpts[0] || "Anggota");

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Form Tambah / Ubah Anggota Dewan -->
        <section id="dewan-master-form-section" aria-label="Formulir Data Anggota Dewan" class="scroll-mt-20 bg-white border border-slate-300 rounded-lg shadow-panel p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 class="text-base font-bold text-parliament-900">${editing ? `Ubah Data: ${esc(editing.nama)}` : "Tambah Anggota Dewan"}</h2>
            <div class="flex items-center gap-2">
              <button type="button" id="dewan-goto-referensi" class="btn-secondary text-xs py-1.5 px-3">Kelola Komisi, Fraksi, Dapil &amp; Jabatan</button>
              ${editing ? `<button type="button" id="dewan-cancel-edit" class="btn-ghost text-xs">Batal Ubah</button>` : ""}
            </div>
          </div>

          <form id="dewan-master-form" novalidate class="space-y-4">
            <!-- Panel Foto Anggota Dewan -->
            <div class="p-3.5 rounded-lg bg-slate-50 border border-slate-300 flex flex-col sm:flex-row sm:items-center gap-4">
              <div id="dw-foto-preview-wrap" class="shrink-0">
                ${renderDewanAvatar(editing?.nama || "AD", editing?.fotoUrl || "", "w-16 h-16")}
              </div>
              <div class="flex-1 min-w-0 space-y-2">
                <div class="text-xs font-semibold text-slate-900">Foto Profil (otomatis ke WebP)</div>
                <div class="flex flex-wrap items-center gap-2">
                  <input id="dw-foto-file" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" class="hidden" />
                  <button type="button" id="dw-foto-pick-btn" class="btn-secondary text-xs py-1.5 px-3">
                    ${icon("camera", "w-3.5 h-3.5")}
                    <span>${editing?.fotoUrl ? "Ganti Foto" : "Pilih Foto"}</span>
                  </button>
                  <button type="button" id="dw-foto-remove-btn" class="${editing?.fotoUrl ? "" : "hidden "}btn-ghost text-xs text-red-700 hover:bg-red-50 py-1.5 px-2.5">
                    Hapus Foto
                  </button>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
              <div class="sm:col-span-2 lg:col-span-6" data-field-group>
                <label for="dw-nama" class="field-label">Nama Lengkap &amp; Gelar <span class="text-red-600">*</span></label>
                <input id="dw-nama" name="nama" maxlength="160" class="field-input" value="${esc(editing?.nama || "")}" placeholder="Nama lengkap dan gelar anggota dewan" />
              </div>
              <div class="lg:col-span-3" data-field-group>
                <label for="dw-komisi" class="field-label">Komisi</label>
                <select id="dw-komisi" name="komisi" class="field-input">
                  ${komisiOpts.map((k) => `<option value="${esc(k)}" ${selectedKomisi === k ? "selected" : ""}>${esc(k)}</option>`).join("")}
                </select>
              </div>
              <div class="lg:col-span-3" data-field-group>
                <label for="dw-fraksi" class="field-label">Fraksi</label>
                <select id="dw-fraksi" name="fraksi" class="field-input">
                  ${fraksiOpts.map((f) => `<option value="${esc(f)}" ${selectedFraksi === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
                </select>
              </div>
              <div class="lg:col-span-3" data-field-group>
                <label for="dw-dapil" class="field-label">Dapil</label>
                <select id="dw-dapil" name="dapil" class="field-input">
                  ${dapilOpts.map((dp) => `<option value="${esc(dp)}" ${selectedDapil === dp ? "selected" : ""}>${esc(dp)}</option>`).join("")}
                </select>
              </div>
              <div class="lg:col-span-6" data-field-group>
                <label for="dw-jabatan" class="field-label">Jabatan</label>
                <select id="dw-jabatan" name="jabatan" class="field-input">
                  ${jabatanOpts.map((jb) => `<option value="${esc(jb)}" ${selectedJabatan === jb ? "selected" : ""}>${esc(jb)}</option>`).join("")}
                </select>
              </div>
              <div class="sm:col-span-2 lg:col-span-3">
                <button type="submit" id="dw-master-submit-btn" class="btn-primary w-full">
                  ${editing ? icon("check", "w-4 h-4") : icon("plus", "w-4 h-4")}
                  <span>${editing ? "Simpan" : "Tambah"}</span>
                </button>
              </div>
              <div class="sm:col-span-2 lg:col-span-12">
                <label class="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input id="dw-aktif" name="aktif" type="checkbox" ${editing?.aktif === false ? "" : "checked"} class="rounded border-slate-300 text-parliament-900 focus:ring-parliament-900" />
                  <span class="font-medium text-slate-800">Status Anggota Aktif</span>
                </label>
              </div>
            </div>
          </form>
        </section>

        <!-- Daftar Master Anggota Dewan -->
        <section aria-label="Daftar Master Anggota Dewan" class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="p-4 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div class="relative">
              ${icon("search", "w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
              <input
                id="dewan-master-search"
                type="text"
                value="${esc(state.dewan.masterSearch)}"
                placeholder="Cari nama atau jabatan..."
                class="field-input pl-9"
              />
            </div>
            <select id="dewan-master-komisi" class="field-input" aria-label="Filter Komisi Master">
              <option value="Semua">Semua Komisi</option>
              ${filterOpts.komisi.map((k) => `<option value="${esc(k)}" ${state.dewan.masterKomisi === k ? "selected" : ""}>${esc(k)}</option>`).join("")}
            </select>
            <select id="dewan-master-fraksi" class="field-input" aria-label="Filter Fraksi Master">
              <option value="Semua">Semua Fraksi</option>
              ${filterOpts.fraksi.map((f) => `<option value="${esc(f)}" ${state.dewan.masterFraksi === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
            </select>
            <select id="dewan-master-dapil" class="field-input" aria-label="Filter Dapil Master">
              <option value="Semua">Semua Dapil</option>
              ${filterOpts.dapil.map((dp) => `<option value="${esc(dp)}" ${state.dewan.masterDapil === dp ? "selected" : ""}>${esc(dp)}</option>`).join("")}
            </select>
          </div>

          <div id="dewan-master-list-body"></div>
        </section>
      </div>
    `;

    container.querySelector("#dewan-goto-referensi")?.addEventListener("click", () => {
      state.dewan.tab = "referensi";
      state.dewan.refEditing = null;
      state.dewan.refConfirmDelete = null;
      closeSearchSuggestions();
      renderDewanView();
    });

    container.querySelector("#dewan-cancel-edit")?.addEventListener("click", () => {
      state.dewan.editingId = null;
      renderDewanMasterTab();
    });

    let pendingPhotoFile = null;
    let photoCleared = false;
    let isSubmittingMaster = false;
    const fotoFileInput = container.querySelector("#dw-foto-file");
    const fotoPreviewWrap = container.querySelector("#dw-foto-preview-wrap");
    const fotoRemoveBtn = container.querySelector("#dw-foto-remove-btn");
    const fotoPickBtn = container.querySelector("#dw-foto-pick-btn");
    const fotoPathPreview = container.querySelector("#dw-foto-path-preview");

    const updatePhotoPathPreview = () => {
      if (!fotoPathPreview) return;
      const nm = container.querySelector("#dw-nama")?.value.trim() || "nama-anggota";
      const km = container.querySelector("#dw-komisi")?.value || selectedKomisi;
      const fr = container.querySelector("#dw-fraksi")?.value || selectedFraksi;
      fotoPathPreview.textContent = buildDewanPhotoPath({ komisi: km, fraksi: fr, nama: nm });
    };

    container.querySelector("#dw-nama")?.addEventListener("input", updatePhotoPathPreview);
    container.querySelector("#dw-komisi")?.addEventListener("change", updatePhotoPathPreview);
    container.querySelector("#dw-fraksi")?.addEventListener("change", updatePhotoPathPreview);

    fotoPickBtn?.addEventListener("click", () => fotoFileInput?.click());
    fotoFileInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const photoErr = await validatePhotoFileDeep(file);
      if (photoErr) {
        if (fotoFileInput) fotoFileInput.value = "";
        setFieldError(fotoPickBtn, photoErr);
        return;
      }
      clearFieldError(fotoPickBtn);
      const origPickHtml = fotoPickBtn ? fotoPickBtn.innerHTML : "";
      if (fotoPickBtn) {
        fotoPickBtn.disabled = true;
        fotoPickBtn.textContent = "Mengonversi...";
      }
      try {
        const converted = await compressPhotoFile(file, { maxSide: 600, quality: 0.84 });
        pendingPhotoFile = new File([converted.blob], "foto-dewan.webp", { type: "image/webp" });
        photoCleared = false;
        if (fotoPreviewWrap) {
          const nm = container.querySelector("#dw-nama")?.value.trim() || editing?.nama || "AD";
          fotoPreviewWrap.innerHTML = renderDewanAvatar(nm, converted.dataUrl, "w-16 h-16");
        }
        fotoRemoveBtn?.classList.remove("hidden");
      } catch (convErr) {
        pendingPhotoFile = null;
        if (fotoFileInput) fotoFileInput.value = "";
        setFieldError(fotoPickBtn, convErr?.message || "Gagal memproses foto ke WebP.");
      } finally {
        if (fotoPickBtn) {
          fotoPickBtn.disabled = false;
          fotoPickBtn.innerHTML = origPickHtml;
        }
      }
    });

    fotoRemoveBtn?.addEventListener("click", () => {
      pendingPhotoFile = null;
      photoCleared = true;
      clearFieldError(fotoPickBtn);
      if (fotoFileInput) fotoFileInput.value = "";
      if (fotoPreviewWrap) {
        const nm = container.querySelector("#dw-nama")?.value.trim() || editing?.nama || "AD";
        fotoPreviewWrap.innerHTML = renderDewanAvatar(nm, "", "w-16 h-16");
      }
      fotoRemoveBtn.classList.add("hidden");
    });

    const masterForm = container.querySelector("#dewan-master-form");
    bindLiveErrorClear(masterForm);
    masterForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSubmittingMaster) return;
      const offlineErr = validateOnlineForAction("menyimpan data anggota dewan");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4500 });
        return;
      }
      const fd = new FormData(e.currentTarget);
      const submitBtn = container.querySelector("#dw-master-submit-btn");
      const payload = {
        nama: sanitizePlainInput(fd.get("nama")),
        komisi: sanitizePlainInput(fd.get("komisi")),
        fraksi: sanitizePlainInput(fd.get("fraksi")),
        dapil: sanitizePlainInput(fd.get("dapil")),
        jabatan: sanitizePlainInput(fd.get("jabatan")),
        aktif: Boolean(container.querySelector("#dw-aktif")?.checked),
        fotoUrl: editing?.fotoUrl || "",
        fotoPath: editing?.fotoPath || ""
      };
      const dupDewan = store.getDewan().find(
        (d) => d.nama.toLowerCase() === payload.nama.toLowerCase() && (!editing || d.id !== editing.id)
      );
      if (pendingPhotoFile) {
        const photoErr = await validatePhotoFileDeep(pendingPhotoFile);
        if (photoErr) {
          setFieldError(fotoPickBtn, photoErr);
          return;
        }
      }
      const validateRefSelect = (val, label, maxLen, hasOptions) => {
        if (!val) return `${label} wajib dipilih.`;
        if (val.length > maxLen) return `${label} terlalu panjang (maksimal ${maxLen} karakter).`;
        if (val === "-" && hasOptions) return `Pilih ${label.toLowerCase()} yang valid terlebih dahulu.`;
        return "";
      };
      const ok = applyValidationErrors(masterForm, {
        "#dw-nama": validateMeaningfulText(payload.nama, "Nama anggota dewan", { min: 3, max: 160 })
          || (dupDewan ? `Anggota dewan "${payload.nama}" sudah terdaftar di data master.` : ""),
        "#dw-komisi": validateRefSelect(payload.komisi, "Komisi", 100, filterOpts.komisi.length > 0),
        "#dw-fraksi": validateRefSelect(payload.fraksi, "Fraksi", 120, filterOpts.fraksi.length > 0),
        "#dw-dapil": validateRefSelect(payload.dapil, "Dapil", 100, filterOpts.dapil.length > 0),
        "#dw-jabatan": validateRefSelect(payload.jabatan, "Jabatan", 120, filterOpts.jabatan.length > 0)
      });
      if (!ok) return;

      isSubmittingMaster = true;
      if (submitBtn) submitBtn.disabled = true;
      try {
        if (photoCleared) {
          if (editing?.fotoPath) {
            store.removeDewanPhoto(editing.fotoPath).catch(() => {});
          }
          payload.fotoUrl = "";
          payload.fotoPath = "";
        } else if (pendingPhotoFile) {
          const uploaded = await store.uploadDewanPhoto(
            pendingPhotoFile,
            { komisi: payload.komisi, fraksi: payload.fraksi, nama: payload.nama },
            editing?.fotoPath || ""
          );
          payload.fotoUrl = uploaded.fotoUrl;
          payload.fotoPath = uploaded.fotoPath;
        }
      } catch (err) {
        isSubmittingMaster = false;
        if (submitBtn) submitBtn.disabled = false;
        setFieldError(fotoPickBtn, err.message || "Gagal mengunggah foto anggota dewan.");
        return;
      }

      try {
        if (editing) {
          store.updateDewan(editing.id, payload);
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;
          state.dewan.editingId = null;
        } else {
          store.addDewan(payload);
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;
        }
        renderDewanView();
      } finally {
        isSubmittingMaster = false;
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    const masterSearchEl = container.querySelector("#dewan-master-search");
    masterSearchEl?.addEventListener("input", (e) => {
      state.dewan.masterSearch = e.target.value;
      state.dewan.confirmDeleteId = null;
      renderDewanMasterListOnly();
    });
    if (masterSearchEl) {
      attachSearchSuggestions(masterSearchEl, {
        scopeLabel: "Saran Master Anggota Dewan",
        getSuggestions: (q) => buildDewanMasterSuggestions(q),
        onSelect: (item) => {
          state.dewan.masterSearch = item.value;
          state.dewan.confirmDeleteId = null;
          renderDewanMasterListOnly();
        }
      });
    }
    container.querySelector("#dewan-master-komisi")?.addEventListener("change", (e) => {
      state.dewan.masterKomisi = e.target.value;
      state.dewan.confirmDeleteId = null;
      renderDewanMasterListOnly();
    });
    container.querySelector("#dewan-master-fraksi")?.addEventListener("change", (e) => {
      state.dewan.masterFraksi = e.target.value;
      state.dewan.confirmDeleteId = null;
      renderDewanMasterListOnly();
    });
    container.querySelector("#dewan-master-dapil")?.addEventListener("change", (e) => {
      state.dewan.masterDapil = e.target.value;
      state.dewan.confirmDeleteId = null;
      renderDewanMasterListOnly();
    });

    renderDewanMasterListOnly();
  }

  function renderDewanMasterListOnly() {
    const body = document.getElementById("dewan-master-list-body");
    if (!body) return;

    const q = state.dewan.masterSearch.trim();
    const byDropdown = store.getDewan().filter((d) => {
      if (state.dewan.masterKomisi !== "Semua" && d.komisi !== state.dewan.masterKomisi) return false;
      if (state.dewan.masterFraksi !== "Semua" && d.fraksi !== state.dewan.masterFraksi) return false;
      if (state.dewan.masterDapil !== "Semua" && d.dapil !== state.dewan.masterDapil) return false;
      return true;
    });
    const filtered = q
      ? filterAndRankByQuery(byDropdown, q, (d) => ({
          primary: d.nama,
          secondary: `${d.jabatan} ${d.komisi} ${d.fraksi} ${d.dapil}`
        }))
      : byDropdown;

    if (filtered.length === 0) {
      body.innerHTML = `<div class="p-8 text-center text-sm text-slate-600">Tidak ada anggota dewan yang sesuai filter.</div>`;
      return;
    }

    body.innerHTML = `
      <div class="divide-y divide-slate-200">
        ${filtered.map((d) => {
          const isConfirming = state.dewan.confirmDeleteId === d.id;
          return `
            <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
              <button type="button" data-dewan-detail="${esc(d.id)}" class="flex items-start gap-3 min-w-0 text-left group flex-1">
                ${renderDewanAvatar(d.nama, d.fotoUrl, "w-11 h-11")}
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="text-sm font-semibold text-slate-900 group-hover:text-parliament-900 group-hover:underline">${esc(d.nama)}</p>
                    <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-300">${esc(d.jabatan)}</span>
                    ${d.aktif === false ? `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">Non-Aktif / PAW</span>` : ""}
                  </div>
                  <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span class="font-semibold text-parliament-900">${esc(d.komisi)}</span>
                    <span>•</span>
                    <span>${esc(d.fraksi)}</span>
                    <span>•</span>
                    <span>${esc(d.dapil)}</span>
                  </div>
                </div>
              </button>
              <div class="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                ${isConfirming ? `
                  <span class="text-xs font-medium text-red-700 mr-1">Hapus anggota?</span>
                  <button type="button" data-dewan-confirm-del="${esc(d.id)}" class="btn-danger text-xs py-1.5 px-3">Ya, Hapus</button>
                  <button type="button" data-dewan-cancel-del="${esc(d.id)}" class="btn-ghost text-xs py-1.5 px-2.5">Batal</button>
                ` : `
                  <button type="button" data-dewan-detail="${esc(d.id)}" class="btn-ghost text-xs py-1.5 px-2.5">
                    <span>Detail</span>
                  </button>
                  <button type="button" data-dewan-edit="${esc(d.id)}" class="btn-ghost text-xs py-1.5 px-2.5">
                    ${icon("pencil", "w-3.5 h-3.5")}
                    <span>Ubah</span>
                  </button>
                  <button type="button" data-dewan-ask-del="${esc(d.id)}" class="btn-ghost text-xs text-red-700 hover:bg-red-50 py-1.5 px-2.5">
                    ${icon("trash", "w-3.5 h-3.5")}
                    <span>Hapus</span>
                  </button>
                `}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    body.querySelectorAll("[data-dewan-detail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openDewanDetailPage(btn.getAttribute("data-dewan-detail"), null);
      });
    });

    body.querySelectorAll("[data-dewan-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dewan.editingId = btn.getAttribute("data-dewan-edit");
        state.dewan.confirmDeleteId = null;
        renderDewanMasterTab();
        document.getElementById("dewan-master-form-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
        document.getElementById("dw-nama")?.focus({ preventScroll: true });
      });
    });
    body.querySelectorAll("[data-dewan-ask-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dewan.confirmDeleteId = btn.getAttribute("data-dewan-ask-del");
        renderDewanMasterListOnly();
      });
    });
    body.querySelectorAll("[data-dewan-cancel-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dewan.confirmDeleteId = null;
        renderDewanMasterListOnly();
      });
    });
    body.querySelectorAll("[data-dewan-confirm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-dewan-confirm-del");
        state.dewan.confirmDeleteId = null;
        if (state.dewan.editingId === id) state.dewan.editingId = null;
        store.deleteDewan(id);
        renderDewanView();
      });
    });
  }

  function renderDewanReferensiTab() {
    const container = document.getElementById("dewan-tab-content");
    if (!container) return;

    container.innerHTML = `
      <div class="space-y-5">
        <section aria-label="Pencarian Referensi Dewan" class="bg-white border border-slate-300 rounded-lg shadow-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="relative flex-1 max-w-lg">
            ${icon("search", "w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
            <input
              id="dewan-ref-search"
              type="text"
              autocomplete="off"
              value="${esc(state.dewan.refSearch)}"
              placeholder="Cari komisi, fraksi, dapil, atau jabatan..."
              class="field-input pl-9"
            />
          </div>
          <button type="button" id="btn-sync-brebes-refs" class="btn-secondary text-xs shrink-0">
            ${icon("rotateCcw", "w-3.5 h-3.5")}
            <span>Terapkan Data Resmi DPRD Brebes</span>
          </button>
        </section>

        <div id="dewan-ref-grid" class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start"></div>
      </div>
    `;

    const refSearchInput = container.querySelector("#dewan-ref-search");
    refSearchInput?.addEventListener("input", (e) => {
      state.dewan.refSearch = e.target.value;
      renderDewanReferensiCardsOnly();
    });

    container.querySelector("#btn-sync-brebes-refs")?.addEventListener("click", async (e) => {
      const offlineErr = validateOnlineForAction("menerapkan data referensi resmi DPRD Brebes");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4000 });
        return;
      }
      const btn = e.currentTarget;
      btn.disabled = true;
      const res = await store.syncOfficialBrebesReferences();
      btn.disabled = false;
      if (res.ok) {
        setInlineNotice(
          `Referensi resmi DPRD Kabupaten Brebes diterapkan (${res.counts.komisi} Komisi/AKD, ${res.counts.fraksi} Fraksi, ${res.counts.dapil} Dapil, ${res.counts.jabatan} Jabatan).`,
          { tone: "success", autoHideMs: 4500 }
        );
      } else {
        setInlineNotice("Sebagian referensi gagal disinkronkan ke server.", { tone: "warning", autoHideMs: 4500 });
      }
      renderDewanView();
    });

    if (refSearchInput) {
      attachSearchSuggestions(refSearchInput, {
        scopeLabel: "Saran Referensi Dewan",
        getSuggestions: (q) => buildDewanReferensiSuggestions(q),
        onSelect: (item) => {
          state.dewan.refSearch = item.value;
          renderDewanReferensiCardsOnly();
        }
      });
    }

    renderDewanReferensiCardsOnly();
  }

  function renderDewanReferensiCardsOnly() {
    const grid = document.getElementById("dewan-ref-grid");
    if (!grid) return;

    const q = state.dewan.refSearch.trim();

    grid.innerHTML = DEWAN_REF_CONFIG.map((cfg) => {
      const allEntries = store.getDewanMeta(cfg.type);
      const filteredEntries = q
        ? filterAndRankByQuery(allEntries, q, (item) => ({
            primary: item.nama,
            secondary: cfg.label
          }))
        : allEntries;

      return `
        <section aria-label="${esc(cfg.title)}" class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
            <h2 class="text-sm font-bold text-parliament-900">${esc(cfg.title)}</h2>
            <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-parliament-900 tabular-nums">${allEntries.length} data</span>
          </div>

          <form data-meta-add-form="${esc(cfg.type)}" novalidate class="p-3.5 border-b border-slate-200 space-y-1">
            <div class="flex items-center gap-2">
              <label for="meta-add-${esc(cfg.type)}" class="sr-only">Tambah ${esc(cfg.label)}</label>
              <input
                id="meta-add-${esc(cfg.type)}"
                name="nama"
                type="text"
                placeholder="${esc(cfg.placeholder)}"
                class="field-input flex-1 min-w-0"
              />
              <button type="submit" class="btn-primary shrink-0 px-3.5">
                ${icon("plus", "w-4 h-4")}
                <span>Tambah</span>
              </button>
            </div>
          </form>

          <div class="divide-y divide-slate-200 max-h-80 overflow-y-auto">
            ${filteredEntries.length === 0 ? `
              <div class="p-5 text-center text-xs text-slate-600">
                ${allEntries.length === 0 ? `Belum ada data ${esc(cfg.label.toLowerCase())}.` : `Tidak ada ${esc(cfg.label.toLowerCase())} yang cocok dengan pencarian.`}
              </div>
            ` : filteredEntries.map((entry) => {
              const isEditing = state.dewan.refEditing &&
                state.dewan.refEditing.type === cfg.type &&
                state.dewan.refEditing.id === entry.id;
              const isConfirmingDel = state.dewan.refConfirmDelete &&
                state.dewan.refConfirmDelete.type === cfg.type &&
                state.dewan.refConfirmDelete.id === entry.id;

              if (isEditing) {
                return `
                  <form data-meta-edit-form="${esc(cfg.type)}" data-meta-id="${esc(entry.id)}" novalidate class="p-3 bg-parliament-50/70 space-y-1">
                    <div class="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <input
                        type="text"
                        name="nama"
                        value="${esc(entry.nama)}"
                        aria-label="Ubah nama ${esc(cfg.label)}"
                        class="field-input flex-1 min-w-0 w-full sm:w-auto"
                      />
                      <div class="flex items-center gap-1.5 shrink-0">
                        <button type="submit" class="btn-primary text-xs py-1.5 px-3">
                          ${icon("check", "w-3.5 h-3.5")}
                          <span>Simpan</span>
                        </button>
                        <button type="button" data-meta-cancel-edit="true" class="btn-ghost text-xs py-1.5 px-2.5">Batal</button>
                      </div>
                    </div>
                  </form>
                `;
              }

              return `
                <div class="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors">
                  <div class="flex flex-wrap items-center gap-2 min-w-0">
                    <span class="text-sm font-medium text-parliament-900 break-words">${esc(entry.nama)}</span>
                    <span class="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 tabular-nums shrink-0">${entry.count} anggota</span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0 self-end sm:self-center">
                    ${isConfirmingDel ? `
                      <span class="text-xs font-medium text-red-700 mr-1">${entry.count > 0 ? `Dipakai ${entry.count} anggota. Hapus?` : "Hapus data?"}</span>
                      <button type="button" data-meta-confirm-del="${esc(cfg.type)}" data-meta-id="${esc(entry.id)}" class="btn-danger text-xs py-1 px-2.5">Ya, Hapus</button>
                      <button type="button" data-meta-cancel-del="true" class="btn-ghost text-xs py-1 px-2">Batal</button>
                    ` : `
                      <button type="button" data-meta-edit="${esc(cfg.type)}" data-meta-id="${esc(entry.id)}" class="btn-ghost text-xs py-1 px-2">
                        ${icon("pencil", "w-3.5 h-3.5")}
                        <span>Ubah</span>
                      </button>
                      <button type="button" data-meta-ask-del="${esc(cfg.type)}" data-meta-id="${esc(entry.id)}" class="btn-ghost text-xs text-red-700 hover:bg-red-50 py-1 px-2">
                        ${icon("trash", "w-3.5 h-3.5")}
                        <span>Hapus</span>
                      </button>
                    `}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </section>
      `;
    }).join("");

    grid.querySelectorAll("[data-meta-add-form]").forEach((form) => {
      bindLiveErrorClear(form);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const offlineErr = validateOnlineForAction("menambah referensi dewan");
        if (offlineErr) {
          setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4500 });
          return;
        }
        const type = form.getAttribute("data-meta-add-form");
        const cfg = DEWAN_REF_CONFIG.find((c) => c.type === type);
        const input = form.querySelector('input[name="nama"]');
        const val = sanitizePlainInput(input?.value);
        const err = validateMeaningfulText(val, cfg?.label || "Referensi", { min: 2, max: 120, forbidDash: true });
        if (err) {
          applyValidationErrors(form, { 'input[name="nama"]': err });
          return;
        }
        const res = store.addDewanMeta(type, val);
        if (!res.ok) {
          applyValidationErrors(form, { 'input[name="nama"]': res.error || "Data referensi tidak valid atau sudah ada." });
          return;
        }
        renderDewanView();
      });
    });

    // Bind Edit triggers
    grid.querySelectorAll("[data-meta-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dewan.refEditing = {
          type: btn.getAttribute("data-meta-edit"),
          id: btn.getAttribute("data-meta-id")
        };
        state.dewan.refConfirmDelete = null;
        renderDewanReferensiCardsOnly();
        const editInput = grid.querySelector('[data-meta-edit-form] input[name="nama"]');
        if (editInput) {
          editInput.focus();
          editInput.select();
        }
      });
    });

    grid.querySelectorAll("[data-meta-cancel-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dewan.refEditing = null;
        renderDewanReferensiCardsOnly();
      });
    });

    grid.querySelectorAll("[data-meta-edit-form]").forEach((form) => {
      bindLiveErrorClear(form);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const offlineErr = validateOnlineForAction("mengubah referensi dewan");
        if (offlineErr) {
          setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4500 });
          return;
        }
        const type = form.getAttribute("data-meta-edit-form");
        const id = form.getAttribute("data-meta-id");
        const cfg = DEWAN_REF_CONFIG.find((c) => c.type === type);
        const val = sanitizePlainInput(form.querySelector('input[name="nama"]')?.value);
        const err = validateMeaningfulText(val, cfg?.label || "Referensi", { min: 2, max: 120, forbidDash: true });
        if (err) {
          applyValidationErrors(form, { 'input[name="nama"]': err });
          return;
        }
        const prevEdit = state.dewan.refEditing;
        state.dewan.refEditing = null;
        const res = store.updateDewanMeta(type, id, val);
        if (!res.ok) {
          state.dewan.refEditing = prevEdit;
          applyValidationErrors(form, { 'input[name="nama"]': res.error || "Gagal mengubah data referensi." });
          return;
        }
      });
    });

    // Bind Delete triggers
    grid.querySelectorAll("[data-meta-ask-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dewan.refConfirmDelete = {
          type: btn.getAttribute("data-meta-ask-del"),
          id: btn.getAttribute("data-meta-id")
        };
        state.dewan.refEditing = null;
        renderDewanReferensiCardsOnly();
      });
    });

    grid.querySelectorAll("[data-meta-cancel-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dewan.refConfirmDelete = null;
        renderDewanReferensiCardsOnly();
      });
    });

    grid.querySelectorAll("[data-meta-confirm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const type = btn.getAttribute("data-meta-confirm-del");
        const id = btn.getAttribute("data-meta-id");
        state.dewan.refConfirmDelete = null;
        const res = store.deleteDewanMeta(type, id);
        if (!res.ok) {
          setInlineNotice(res.error || "Gagal menghapus data referensi.", { tone: "warning", autoHideMs: 4000 });
          return;
        }
      });
    });
  }

  

  function openDewanDetailPage(dewanId, activeMeetingId = null) {
    if (!dewanId) return;
    state.dewanDetail = {
      dewanId,
      activeMeetingId: activeMeetingId || null,
      returnView: state.view && state.view !== "dewan-detail" ? state.view : "dewan"
    };
    navigate("dewan-detail");
  }

  function renderDewanDetailPageView() {
    const { dewanId, activeMeetingId, returnView } = state.dewanDetail;
    const member = dewanId ? store.getDewan().find((d) => d.id === dewanId) : null;
    const activeMeeting = activeMeetingId ? store.getRapatById(activeMeetingId) : null;
    const activeRow = activeMeetingId && dewanId ? store.getAbsensiByJadwal(activeMeetingId).find((r) => r.dewanId === dewanId) : null;
    const info = member || activeRow;

    if (!info) {
      dom.main.innerHTML = `
        <div class="max-w-2xl mx-auto bg-white border border-slate-300 rounded-lg shadow-panel p-8 text-center space-y-3">
          <h1 class="text-lg font-bold text-slate-900">Data anggota dewan tidak ditemukan</h1>
          <div>
            <button type="button" id="dw-detail-missing-back" class="btn-primary">Kembali ke Kehadiran Dewan</button>
          </div>
        </div>
      `;
      dom.main.querySelector("#dw-detail-missing-back")?.addEventListener("click", () => navigate("dewan"));
      return;
    }

    const allMeetings = store.getRapat();
    const history = { total: 0, hadir: 0, izin: 0, sakit: 0, belum: 0 };
    const historyRows = [];
    allMeetings.forEach((m) => {
      const row = store.getAbsensiByJadwal(m.id).find((r) => r.dewanId === dewanId);
      if (!row) return;
      history.total += 1;
      if (row.status === "Hadir") history.hadir += 1;
      else if (row.status === "Izin") history.izin += 1;
      else if (row.status === "Sakit") history.sakit += 1;
      else history.belum += 1;
      historyRows.push({ meeting: m, row });
    });

    const fotoUrl = safeUrl(info.fotoUrl || "");
    const initials = esc(getInitials(info.nama));
    const statusCls = activeRow ? (ABSENSI_BADGE_STYLES[activeRow.status] || ABSENSI_BADGE_STYLES["Belum Hadir"]) : "";
    const checkInLabel = activeRow ? formatCheckInTime(activeRow.checkedInAt) : "";

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="dw-detail-back" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900 truncate">Detail Anggota Dewan</h1>
          </div>
          ${member ? `
            <button type="button" id="dw-detail-edit-btn" class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
              ${icon("pencil", "w-3.5 h-3.5")}
              <span>Ubah Data Anggota</span>
            </button>
          ` : ""}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div class="lg:col-span-8 space-y-5">
            <section class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 space-y-5">
              <div class="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                ${fotoUrl ? `
                  <a href="${esc(fotoUrl)}" target="_blank" rel="noopener noreferrer" class="group relative w-32 h-40 rounded-lg overflow-hidden border border-slate-300 bg-slate-100 shrink-0 block" title="Buka foto ukuran penuh di tab baru">
                    <img src="${esc(fotoUrl)}" alt="${esc(info.nama)}" class="w-full h-full object-contain" />
                    <span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 text-[10px] font-medium text-white">Foto Penuh</span>
                  </a>
                ` : `
                  <div class="w-32 h-40 rounded-lg bg-parliament-50 text-parliament-900 border border-[#C6D8EF] flex items-center justify-center text-3xl font-bold shrink-0">${initials}</div>
                `}
                <div class="min-w-0 flex-1 text-center sm:text-left">
                  <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span class="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-parliament-50 text-parliament-900 border border-[#C6D8EF]">${esc(info.jabatan || "Anggota DPRD")}</span>
                    ${activeRow ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusCls}">${esc(activeRow.status)}</span>` : ""}
                  </div>
                  <h2 class="mt-2.5 text-2xl font-bold text-slate-900 leading-snug">${esc(info.nama)}</h2>
                  <p class="mt-1 text-sm font-medium text-slate-600">${esc(info.fraksi || "—")}</p>
                  ${checkInLabel ? `<p class="mt-2 text-xs font-semibold text-emerald-700 tabular-nums">Check-in ${esc(checkInLabel)} (${esc(activeRow.verifiedBy || "Admin")})</p>` : ""}
                </div>
              </div>

              <dl class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
                <div>
                  <dt class="text-slate-500 font-medium">Jabatan</dt>
                  <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(info.jabatan || "Anggota DPRD")}</dd>
                </div>
                <div>
                  <dt class="text-slate-500 font-medium">Komisi / AKD</dt>
                  <dd class="mt-1 text-sm font-semibold text-parliament-900">${esc(info.komisi || "—")}</dd>
                </div>
                <div>
                  <dt class="text-slate-500 font-medium">Fraksi</dt>
                  <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(info.fraksi || "—")}</dd>
                </div>
                <div>
                  <dt class="text-slate-500 font-medium">Daerah Pemilihan (Dapil)</dt>
                  <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(info.dapil || "—")}</dd>
                </div>
              </dl>

              ${activeMeeting && activeRow ? `
                <div class="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold text-slate-900">Kehadiran Rapat Aktif</span>
                    <span class="text-xs text-slate-500 tabular-nums">${esc(formatDateFull(activeMeeting.tanggal))} · ${esc(activeMeeting.waktu)} WIB</span>
                  </div>
                  <div class="text-sm text-slate-800 font-semibold">${esc(activeMeeting.judul)}</div>
                  <div class="flex flex-wrap items-center gap-2 pt-1">
                    ${["Hadir", "Izin", "Sakit", "Belum Hadir"].map((st) => {
                      const isCur = activeRow.status === st;
                      const cls = st === "Hadir"
                        ? (isCur ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50")
                        : st === "Izin"
                          ? (isCur ? "bg-amber-600 text-white border-amber-600" : "bg-white text-amber-800 border-amber-200 hover:bg-amber-50")
                          : st === "Sakit"
                            ? (isCur ? "bg-sky-600 text-white border-sky-600" : "bg-white text-sky-800 border-sky-200 hover:bg-sky-50")
                            : (isCur ? "bg-slate-700 text-white border-slate-700" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100");
                      return `<button type="button" data-page-absen="${esc(st)}" class="px-3.5 py-2 rounded-md text-xs font-semibold border transition-colors ${cls}">${esc(st)}</button>`;
                    }).join("")}
                  </div>
                </div>
              ` : ""}
            </section>

            <section class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
              <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                <h3 class="text-sm font-bold text-slate-900">Riwayat Kehadiran Rapat</h3>
                <span class="text-xs text-slate-500 tabular-nums">${historyRows.length} agenda</span>
              </div>
              ${historyRows.length === 0 ? `
                <div class="p-6 text-center text-xs text-slate-500">Belum ada riwayat kehadiran rapat tercatat.</div>
              ` : `
                <div class="divide-y divide-slate-200">
                  ${historyRows.map(({ meeting, row }) => {
                    const rowCls = ABSENSI_BADGE_STYLES[row.status] || ABSENSI_BADGE_STYLES["Belum Hadir"];
                    const ci = formatCheckInTime(row.checkedInAt);
                    return `
                      <div class="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="text-sm font-semibold text-slate-900">${esc(meeting.judul)}</div>
                          <div class="text-xs text-slate-500 mt-0.5 tabular-nums">${esc(formatDateShort(meeting.tanggal))} · ${esc(meeting.waktu)} WIB · ${esc(meeting.lokasi || "Gedung DPRD")}</div>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                          ${ci ? `<span class="text-[11px] text-slate-500 tabular-nums">${esc(ci)}</span>` : ""}
                          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold border ${rowCls}">${esc(row.status)}</span>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              `}
            </section>
          </div>

          <aside class="lg:col-span-4 space-y-4">
            <div class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 space-y-3">
              <h3 class="text-sm font-bold text-slate-900">Rekap Kehadiran</h3>
              <div class="grid grid-cols-2 gap-2.5 text-center">
                <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <div class="text-xs text-slate-500">Total Rapat</div>
                  <div class="mt-1 text-xl font-bold text-slate-900 tabular-nums">${history.total}</div>
                </div>
                <div class="rounded-md border border-emerald-200 bg-emerald-50 p-3">
                  <div class="text-xs text-emerald-800">Hadir</div>
                  <div class="mt-1 text-xl font-bold text-emerald-800 tabular-nums">${history.hadir}</div>
                </div>
                <div class="rounded-md border border-amber-200 bg-amber-50 p-3">
                  <div class="text-xs text-amber-800">Izin / Sakit</div>
                  <div class="mt-1 text-xl font-bold text-amber-800 tabular-nums">${history.izin + history.sakit}</div>
                </div>
                <div class="rounded-md border border-slate-200 bg-white p-3">
                  <div class="text-xs text-slate-500">Belum Hadir</div>
                  <div class="mt-1 text-xl font-bold text-slate-700 tabular-nums">${history.belum}</div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;

    dom.main.querySelector("#dw-detail-back")?.addEventListener("click", () => {
      navigate(returnView || "dewan");
    });

    dom.main.querySelectorAll("[data-page-absen]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!activeMeetingId) return;
        const prevY = window.scrollY;
        const nextSt = btn.getAttribute("data-page-absen");
        store.setDewanAttendance(activeMeetingId, dewanId, nextSt, {
          verifiedBy: store.getBranding().roleLabel || "Admin Sekretariat"
        });
        renderDewanDetailPageView();
        requestAnimationFrame(() => window.scrollTo({ top: prevY, behavior: "instant" }));
      });
    });

    dom.main.querySelector("#dw-detail-edit-btn")?.addEventListener("click", () => {
      if (!member) return;
      state.dewan.tab = "master";
      state.dewan.editingId = member.id;
      state.dewan.confirmDeleteId = null;
      navigate("dewan");
      setTimeout(() => document.getElementById("dw-nama")?.focus(), 80);
    });
  }

  return {
    renderDewanView,
    renderDewanAvatar,
    openRapatFormPage,
    renderRapatFormPageView,
    renderDewanAbsensiTab,
    syncDewanAbsensiLive,
    renderDewanMasterTab,
    renderDewanMasterListOnly,
    renderDewanReferensiTab,
    renderDewanReferensiCardsOnly,
    openDewanDetailPage,
    renderDewanDetailPageView
  };
}
