import { buildDewanPhotoPath } from "../firebase.js";
import { downloadAttendancePdfReport } from "../pdf.js";
import {
  buildDewanQrPayload,
  parseDewanQrPayload,
  generateQrSvg,
  generateQrDataUrl,
  downloadPrintableDewanQrHtml,
  decodeQrFromImageFile,
  isCameraQrSupported,
  startCameraQrScanner
} from "../qr.js";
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

const { STAGES, toISODate, getMondayOfWeek, addDays } = CONSTANTS;

export const DEWAN_REF_CONFIG = [
  { type: "komisi", title: "Daftar Komisi / Pimpinan", label: "Komisi", placeholder: "Nama komisi / alat kelengkapan" },
  { type: "fraksi", title: "Daftar Fraksi", label: "Fraksi", placeholder: "Nama fraksi" },
  { type: "dapil", title: "Daftar Dapil", label: "Dapil", placeholder: "Nama daerah pemilihan" },
  { type: "jabatan", title: "Daftar Jabatan", label: "Jabatan", placeholder: "Nama jabatan kedewanan" }
];

export function createDewanViews(ctx) {
  const { store, state, dom } = ctx;
  let stopQrCameraFn = null;
  const stopQrCamera = () => {
    if (typeof stopQrCameraFn === "function") {
      try { stopQrCameraFn(); } catch {}
      stopQrCameraFn = null;
    }
  };
  const navigate = (...a) => ctx.navigate(...a);
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const closeSearchSuggestions = (...a) => ctx.closeSearchSuggestions(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildDewanAbsensiSuggestions = (...a) => ctx.buildDewanAbsensiSuggestions(...a);
  const buildDewanMasterSuggestions = (...a) => ctx.buildDewanMasterSuggestions(...a);
  const buildDewanReferensiSuggestions = (...a) => ctx.buildDewanReferensiSuggestions(...a);

  function renderDewanView() {
    stopQrCamera();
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
          <h1 class="text-xl font-semibold tracking-tight text-slate-900">Kehadiran Dewan</h1>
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
              <label class="flex items-start gap-2.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                <input id="rapat-autopop-check" name="autoPopulate" type="checkbox" checked class="mt-0.5 rounded border-slate-300 text-parliament-900 focus:ring-parliament-900" />
                <span class="text-xs text-slate-700 leading-relaxed">
                  <strong class="font-semibold text-slate-900 block">Muat peserta otomatis ke daftar hadir</strong>
                  Mengisi anggota dewan aktif sesuai Komisi atau seluruh anggota untuk rapat paripurna/gabungan.
                </span>
              </label>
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
          const created = store.addRapat({ judul, jenisRapat, lokasi, tanggal, waktu, autoPopulate });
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
    stopQrCamera();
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
    const allDewanMembers = store.getDewan();
    const portalBase = (store.getBranding().publicPortalUrl || "http://127.0.0.1:4174").replace(/\/+$/g, "");
    const signageUrl = `${portalBase}/#signage`;

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Pengelola Agenda Rapat Mandiri + Ekspor -->
        <section aria-label="Pengelolaan Agenda Rapat" class="bg-white border border-slate-300 rounded-lg shadow-panel p-4 sm:p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <h2 class="text-sm font-bold text-slate-900">Agenda Rapat Dewan</h2>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" id="btn-toggle-qr-checkin" class="btn-secondary text-xs py-1.5 px-3 ${state.dewan.showQrPanel ? "bg-parliament-50 border-parliament-900 text-parliament-900" : ""}" ${!activeMeeting ? "disabled" : ""}>
                ${icon("qrCode", "w-3.5 h-3.5")}
                <span>QR Check-in</span>
              </button>
              <button type="button" id="btn-print-qr-cards" class="btn-secondary text-xs py-1.5 px-3" ${allDewanMembers.length === 0 ? "disabled" : ""}>
                ${icon("printer", "w-3.5 h-3.5")}
                <span>Kartu QR Dewan</span>
              </button>
              <a href="${esc(signageUrl)}" target="_blank" rel="noopener noreferrer" id="btn-open-signage" class="btn-secondary text-xs py-1.5 px-3 text-[#0B1F3A]">
                ${icon("tv", "w-3.5 h-3.5")}
                <span>Layar TV</span>
              </a>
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
              <p class="text-xs text-slate-500 max-w-md mx-auto">Tambahkan agenda rapat baru untuk mulai mengisi dan memverifikasi daftar hadir anggota DPRD.</p>
              <div>
                <button type="button" id="dewan-empty-add-rapat" class="btn-primary">
                  ${icon("plus", "w-4 h-4")}
                  <span>Buat Agenda Rapat Pertama</span>
                </button>
              </div>
            </div>
          ` : `
            <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
              <div class="flex-1 min-w-0">
                <label for="dewan-meeting-select" class="field-label">Pilih Agenda Rapat Aktif (${meetings.length})</label>
                <select id="dewan-meeting-select" class="field-input">
                  ${meetings.map((m) => `
                    <option value="${esc(m.id)}" ${m.id === state.dewan.selectedJadwalId ? "selected" : ""}>
                      [${esc(m.jenisRapat || "Rapat")}] ${esc(m.judul)} — ${esc(formatDateShort(m.tanggal))} (${esc(m.waktu)} WIB)
                    </option>
                  `).join("")}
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

        ${state.dewan.showQrPanel && activeMeeting ? `
          <section id="qr-checkin-panel" aria-label="Stasiun QR Check-in Kehadiran Dewan" class="bg-white border border-[#0B1F3A]/30 rounded-lg shadow-panel overflow-hidden inline-bar-enter">
            <div class="px-4 py-3 bg-[#0B1F3A] text-white border-b-2 border-[#C99D44] flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                ${icon("qrCode", "w-4 h-4 text-[#DFB864]")}
                <div>
                  <div class="text-xs font-bold tracking-wide uppercase">Stasiun QR Check-in Kehadiran</div>
                  <div class="text-[11px] text-slate-300">Rapat aktif: ${esc(activeMeeting.judul)}</div>
                </div>
              </div>
              <button type="button" id="qr-checkin-close" class="text-xs font-semibold text-slate-200 hover:text-white px-2 py-1 rounded hover:bg-white/10">Tutup</button>
            </div>
            <div class="p-4 space-y-3 bg-[#FAF8F4]">
              <form id="qr-checkin-form" novalidate class="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <input
                  id="qr-checkin-input"
                  type="text"
                  list="qr-dewan-datalist"
                  autocomplete="off"
                  placeholder="Scan QR (USB/Kamera) atau pilih kode DPRD-DEWAN:... lalu tekan Enter"
                  class="field-input flex-1 font-mono text-xs bg-white"
                />
                <datalist id="qr-dewan-datalist">
                  ${allDewanMembers.filter((m) => m.aktif !== false).map((m) => `<option value="${esc(buildDewanQrPayload(m.id))}">${esc(m.nama)} — ${esc(m.fraksi || m.komisi || "")}</option>`).join("")}
                </datalist>
                <button type="submit" id="qr-checkin-submit" class="btn-primary text-xs py-2 px-3.5 shrink-0">
                  ${icon("checkCircle", "w-3.5 h-3.5")}
                  <span>Check-in Hadir</span>
                </button>
                <button type="button" id="qr-camera-toggle" class="btn-secondary text-xs py-2 px-3 shrink-0">
                  ${icon("camera", "w-3.5 h-3.5")}
                  <span>Kamera QR</span>
                </button>
                <button type="button" id="qr-file-scan-btn" class="btn-secondary text-xs py-2 px-3 shrink-0" title="Pindai file gambar QR (.png / .jpg)">
                  ${icon("upload", "w-3.5 h-3.5")}
                  <span>Pindai Gambar QR</span>
                </button>
                <input id="qr-file-scan-input" type="file" accept="image/*" class="hidden" />
              </form>
              <div id="qr-checkin-status" class="hidden rounded-md border px-3 py-2 text-xs font-medium" role="status"></div>
              <div id="qr-video-wrap" class="hidden relative rounded-md overflow-hidden border-2 border-[#0B1F3A] bg-slate-950 max-w-md">
                <video id="qr-camera-video" playsinline muted class="w-full aspect-video object-cover block"></video>
                <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div class="w-44 h-44 border-2 border-[#DFB864]/90 rounded-lg shadow-[0_0_0_9999px_rgba(7,20,38,0.35)]"></div>
                </div>
                <div class="bg-[#0B1F3A] text-[#E8C97E] text-[11px] font-medium px-3 py-1.5 text-center">
                  Arahkan Kartu QR Dewan ke kotak di tengah kamera...
                </div>
              </div>
            </div>
          </section>
        ` : ""}

        <!-- Ringkasan Kehadiran -->
        <section aria-label="Ringkasan Kehadiran" class="bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200">
          <div class="px-4 py-3.5">
            <p class="text-xs font-medium text-slate-500">Terdaftar</p>
            <p class="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">${summary.total}</p>
          </div>
          <div class="px-4 py-3.5">
            <p class="text-xs font-medium text-emerald-700">Hadir</p>
            <p class="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">${summary.hadir} <span class="text-sm font-medium text-slate-500">(${summary.quorumPct}%)</span></p>
          </div>
          <div class="px-4 py-3.5">
            <p class="text-xs font-medium text-amber-800">Izin / Sakit</p>
            <p class="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">${summary.izin + summary.sakit} <span class="text-xs font-normal text-slate-500">(${summary.izin} izin · ${summary.sakit} sakit)</span></p>
          </div>
          <div class="px-4 py-3.5">
            <p class="text-xs font-medium text-slate-500">Belum Hadir</p>
            <p class="mt-1 text-2xl font-semibold text-slate-700 tabular-nums">${summary.belumHadir}</p>
          </div>
        </section>

        <!-- Daftar Hadir & Pencatatan Admin -->
        <section aria-label="Daftar Hadir Anggota Dewan" class="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div class="p-4 border-b border-slate-200 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-sm font-semibold text-slate-900">Daftar Hadir Peserta</div>
              <div class="flex flex-wrap items-center gap-2">
                ${activeMeeting && summary.belumHadir > 0 ? (
                  state.dewan.confirmBulkHadir ? `
                    <span class="text-xs font-medium text-emerald-800">Tandai ${summary.belumHadir} belum hadir?</span>
                    <button type="button" id="dewan-bulk-hadir-confirm" class="btn-primary text-xs py-1.5 px-3 bg-emerald-700 hover:bg-emerald-800">Ya, Semua Hadir</button>
                    <button type="button" id="dewan-bulk-hadir-cancel" class="btn-ghost text-xs py-1.5 px-2">Batal</button>
                  ` : `
                    <button type="button" id="dewan-bulk-hadir-ask" class="btn-secondary text-xs py-1.5 px-3 text-emerald-800 border-emerald-200 hover:bg-emerald-50">
                      ${icon("checkCircle", "w-3.5 h-3.5")}
                      <span>Tandai Semua Hadir</span>
                    </button>
                  `
                ) : ""}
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

            <div id="dewan-populate-drawer" class="${state.dewan.showPopulatePanel || summary.total === 0 ? "" : "hidden "}rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <div>
                  <label for="dewan-pop-komisi" class="field-label">Komisi / Pimpinan</label>
                  <select id="dewan-pop-komisi" class="field-input">
                    <option value="Semua">Semua Komisi</option>
                    ${filterOpts.komisi.map((k) => `<option value="${esc(k)}" ${state.dewan.populateKomisi === k ? "selected" : ""}>${esc(k)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label for="dewan-pop-fraksi" class="field-label">Fraksi</label>
                  <select id="dewan-pop-fraksi" class="field-input">
                    <option value="Semua">Semua Fraksi</option>
                    ${filterOpts.fraksi.map((f) => `<option value="${esc(f)}" ${state.dewan.populateFraksi === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label for="dewan-pop-dapil" class="field-label">Dapil</label>
                  <select id="dewan-pop-dapil" class="field-input">
                    <option value="Semua">Semua Dapil</option>
                    ${filterOpts.dapil.map((dp) => `<option value="${esc(dp)}" ${state.dewan.populateDapil === dp ? "selected" : ""}>${esc(dp)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <button type="button" id="dewan-populate-btn" class="btn-primary w-full" ${!activeMeeting ? "disabled" : ""}>
                    ${icon("userPlus", "w-4 h-4")}
                    <span>Muat ke Daftar</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div class="relative lg:col-span-2">
                ${icon("search", "w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
                <input
                  id="dewan-absensi-search"
                  type="text"
                  value="${esc(state.dewan.search)}"
                  placeholder="Cari nama dewan atau jabatan..."
                  class="field-input pl-9"
                />
              </div>
              <select id="dewan-group-by" class="field-input" aria-label="Kelompokkan daftar">
                <option value="fraksi" ${state.dewan.groupBy === "fraksi" ? "selected" : ""}>Pisahkan per Fraksi</option>
                <option value="komisi" ${state.dewan.groupBy === "komisi" ? "selected" : ""}>Pisahkan per Komisi</option>
                <option value="dapil" ${state.dewan.groupBy === "dapil" ? "selected" : ""}>Pisahkan per Dapil</option>
                <option value="semua" ${state.dewan.groupBy === "semua" ? "selected" : ""}>Tampilkan Gabungan</option>
              </select>
              <select id="dewan-filter-komisi" class="field-input" aria-label="Filter Komisi">
                <option value="Semua">Filter: Semua Komisi</option>
                ${filterOpts.komisi.map((k) => `<option value="${esc(k)}" ${state.dewan.filterKomisi === k ? "selected" : ""}>${esc(k)}</option>`).join("")}
              </select>
              <select id="dewan-filter-fraksi" class="field-input" aria-label="Filter Fraksi">
                <option value="Semua">Filter: Semua Fraksi</option>
                ${filterOpts.fraksi.map((f) => `<option value="${esc(f)}" ${state.dewan.filterFraksi === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
              </select>
              <select id="dewan-filter-status" class="field-input" aria-label="Filter Status Kehadiran">
                <option value="Semua">Status: Semua</option>
                <option value="Hadir" ${state.dewan.filterStatus === "Hadir" ? "selected" : ""}>Hadir</option>
                <option value="Belum Hadir" ${state.dewan.filterStatus === "Belum Hadir" ? "selected" : ""}>Belum Hadir</option>
                <option value="Izin" ${state.dewan.filterStatus === "Izin" ? "selected" : ""}>Izin</option>
                <option value="Sakit" ${state.dewan.filterStatus === "Sakit" ? "selected" : ""}>Sakit</option>
              </select>
            </div>
          </div>

          <div id="dewan-absensi-body"></div>
        </section>
      </div>
    `;

    container.querySelector("#dewan-add-rapat-btn")?.addEventListener("click", () => openRapatFormPage(null));
    container.querySelector("#dewan-empty-add-rapat")?.addEventListener("click", () => openRapatFormPage(null));
    container.querySelector("#btn-toggle-qr-checkin")?.addEventListener("click", () => {
      if (!activeMeeting) return;
      state.dewan.showQrPanel = !state.dewan.showQrPanel;
      renderDewanAbsensiTab();
    });
    container.querySelector("#btn-print-qr-cards")?.addEventListener("click", () => {
      if (store.getDewan().length === 0) {
        setInlineNotice("Belum ada anggota dewan aktif untuk dibuatkan Kartu QR.", { tone: "warning", autoHideMs: 4000 });
        return;
      }
      navigate("dewan-qr");
    });

    if (state.dewan.showQrPanel && activeMeeting) {
      const qrInput = container.querySelector("#qr-checkin-input");
      const qrForm = container.querySelector("#qr-checkin-form");
      const qrStatusEl = container.querySelector("#qr-checkin-status");
      const qrCamBtn = container.querySelector("#qr-camera-toggle");
      const qrFileBtn = container.querySelector("#qr-file-scan-btn");
      const qrFileInput = container.querySelector("#qr-file-scan-input");
      const qrVideoWrap = container.querySelector("#qr-video-wrap");
      const qrVideoEl = container.querySelector("#qr-camera-video");

      const setQrStatus = (msg, tone = "success") => {
        if (!qrStatusEl) return;
        const cls = tone === "error"
          ? "bg-red-50 border-red-300 text-red-900"
          : tone === "warning"
            ? "bg-amber-50 border-amber-300 text-amber-900"
            : "bg-emerald-50 border-emerald-200 text-emerald-900";
        qrStatusEl.className = `rounded-md border px-3 py-2 text-xs font-medium ${cls}`;
        qrStatusEl.textContent = msg;
      };

      const processQrCheckin = (rawCode) => {
        const cleanRaw = String(rawCode || "").trim();
        if (!cleanRaw) {
          setQrStatus("Pindai kode QR atau masukkan kode DPRD-DEWAN terlebih dahulu.", "warning");
          return;
        }
        const parsedId = parseDewanQrPayload(cleanRaw);
        const members = store.getDewan();
        const found = members.find((m) => m.id.toLowerCase() === parsedId)
          || members.find((m) => m.nama.toLowerCase() === cleanRaw.toLowerCase());
        if (!found) {
          setQrStatus(`Kode "${cleanRaw}" tidak cocok dengan anggota dewan terdaftar.`, "error");
          return;
        }
        const rec = store.setDewanAttendance(activeMeeting.id, found.id, "Hadir", {
          verifiedBy: "QR Check-in"
        });
        if (!rec) return;
        store.logActivity({
          aksi: "qr_checkin",
          modul: "Kehadiran Dewan",
          targetId: found.id,
          targetLabel: found.nama,
          detail: `QR Check-in Hadir pada ${activeMeeting.judul}`
        });
        if (qrInput) {
          qrInput.value = "";
          qrInput.focus();
        }
        setQrStatus(`${found.nama} (${found.fraksi || found.komisi || "Anggota DPRD"}) tercatat HADIR · ${formatCheckInTime(rec.checkedInAt)}`, "success");
        const nextSummary = store.getAttendanceSummary(activeMeeting.id);
        const summaryCards = container.querySelectorAll('section[aria-label="Ringkasan Kehadiran"] p.text-2xl');
        if (summaryCards.length >= 4) {
          summaryCards[0].textContent = String(nextSummary.total);
          summaryCards[1].innerHTML = `${nextSummary.hadir} <span class="text-sm font-medium text-slate-500">(${nextSummary.quorumPct}%)</span>`;
          summaryCards[2].innerHTML = `${nextSummary.izin + nextSummary.sakit} <span class="text-xs font-normal text-slate-500">(${nextSummary.izin} izin · ${nextSummary.sakit} sakit)</span>`;
          summaryCards[3].textContent = String(nextSummary.belumHadir);
        }
        renderDewanAbsensiRowsOnly();
      };

      container.querySelector("#qr-checkin-close")?.addEventListener("click", () => {
        stopQrCamera();
        state.dewan.showQrPanel = false;
        renderDewanAbsensiTab();
      });

      qrForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        processQrCheckin(qrInput?.value);
      });

      qrCamBtn?.addEventListener("click", async () => {
        if (stopQrCameraFn) {
          stopQrCamera();
          qrVideoWrap?.classList.add("hidden");
          const span = qrCamBtn.querySelector("span");
          if (span) span.textContent = "Kamera QR";
          return;
        }
        if (!isCameraQrSupported()) {
          setQrStatus("Browser ini tidak mendukung akses kamera. Gunakan tombol 'Pindai Gambar QR' atau scanner USB.", "warning");
          return;
        }
        qrCamBtn.disabled = true;
        qrVideoWrap?.classList.remove("hidden");
        const span = qrCamBtn.querySelector("span");
        if (span) span.textContent = "Membuka Kamera...";
        setQrStatus("Meminta izin kamera perangkat...", "warning");
        try {
          const stopFn = await startCameraQrScanner(qrVideoEl, {
            onReady: () => {
              if (span) span.textContent = "Hentikan Kamera";
              setQrStatus("Kamera QR aktif. Arahkan Kartu QR Anggota Dewan ke kamera.", "success");
            },
            onCode: (code) => processQrCheckin(code),
            onError: (errMsg) => {
              stopQrCamera();
              qrVideoWrap?.classList.add("hidden");
              if (span) span.textContent = "Kamera QR";
              setQrStatus(errMsg, "error");
            }
          });
          if (stopFn) {
            stopQrCameraFn = stopFn;
          } else {
            qrVideoWrap?.classList.add("hidden");
            if (span) span.textContent = "Kamera QR";
          }
        } finally {
          qrCamBtn.disabled = false;
        }
      });

      qrFileBtn?.addEventListener("click", () => {
        if (qrFileInput) {
          qrFileInput.value = "";
          qrFileInput.click();
        }
      });

      qrFileInput?.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const decoded = await decodeQrFromImageFile(file);
          if (!decoded) {
            setQrStatus("Kode QR tidak terbaca pada gambar tersebut. Pastikan gambar QR jelas dan tidak terpotong.", "error");
            return;
          }
          processQrCheckin(decoded);
        } catch {
          setQrStatus("Gagal membaca file gambar QR.", "error");
        }
      });

      setTimeout(() => qrInput?.focus(), 40);
    }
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
      flashButtonLabel(e.currentTarget, "Terunduh");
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
      const res = store.bulkPopulateDewanToMeeting(activeMeeting.id, {
        komisi: state.dewan.populateKomisi,
        fraksi: state.dewan.populateFraksi,
        dapil: state.dewan.populateDapil
      });
      if (res.matchedCount === 0) {
        setInlineNotice("Tidak ada anggota dewan aktif yang cocok dengan kombinasi Komisi, Fraksi, atau Dapil tersebut.", { tone: "warning", autoHideMs: 4000 });
        return;
      }
      if (res.capReached) {
        setInlineNotice("Batas maksimal 500 peserta per agenda rapat telah tercapai. Sebagian anggota tidak ditambahkan.", { tone: "warning", autoHideMs: 5000 });
      }
      if (res.added > 0) {
        state.dewan.showPopulatePanel = false;
      }
      renderDewanAbsensiTab();
    });

    container.querySelector("#dewan-clear-ask")?.addEventListener("click", () => {
      state.dewan.confirmClearMeeting = true;
      state.dewan.confirmBulkHadir = false;
      renderDewanAbsensiTab();
    });
    container.querySelector("#dewan-clear-cancel")?.addEventListener("click", () => {
      state.dewan.confirmClearMeeting = false;
      renderDewanAbsensiTab();
    });
    container.querySelector("#dewan-clear-confirm")?.addEventListener("click", () => {
      if (!activeMeeting) return;
      state.dewan.confirmClearMeeting = false;
      store.clearMeetingAttendance(activeMeeting.id);
      renderDewanAbsensiTab();
    });

    container.querySelector("#dewan-bulk-hadir-ask")?.addEventListener("click", () => {
      state.dewan.confirmBulkHadir = true;
      state.dewan.confirmClearMeeting = false;
      renderDewanAbsensiTab();
    });
    container.querySelector("#dewan-bulk-hadir-cancel")?.addEventListener("click", () => {
      state.dewan.confirmBulkHadir = false;
      renderDewanAbsensiTab();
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
      renderDewanAbsensiTab();
    });

    const absensiSearchEl = container.querySelector("#dewan-absensi-search");
    absensiSearchEl?.addEventListener("input", (e) => {
      state.dewan.search = e.target.value;
      renderDewanAbsensiRowsOnly();
    });
    if (absensiSearchEl) {
      attachSearchSuggestions(absensiSearchEl, {
        scopeLabel: "Saran Anggota Dewan (Rapat Ini)",
        getSuggestions: (q) => buildDewanAbsensiSuggestions(q, state.dewan.selectedJadwalId),
        onSelect: (item) => {
          state.dewan.search = item.value;
          renderDewanAbsensiRowsOnly();
        }
      });
    }
    container.querySelector("#dewan-group-by")?.addEventListener("change", (e) => {
      state.dewan.groupBy = e.target.value;
      renderDewanAbsensiRowsOnly();
    });
    container.querySelector("#dewan-filter-komisi")?.addEventListener("change", (e) => {
      state.dewan.filterKomisi = e.target.value;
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

  function renderDewanAbsensiRowsOnly() {
    const body = document.getElementById("dewan-absensi-body");
    if (!body) return;
    const jadwalId = state.dewan.selectedJadwalId;
    if (!jadwalId) {
      body.innerHTML = `<div class="p-8 text-center text-sm text-slate-600">Pilih agenda rapat terlebih dahulu untuk mencatat kehadiran anggota dewan.</div>`;
      return;
    }

    const q = state.dewan.search.trim().toLowerCase();
    const allRows = store.getAbsensiByJadwal(jadwalId);
    const filtered = allRows.filter((row) => {
      if (state.dewan.filterKomisi !== "Semua" && row.komisi !== state.dewan.filterKomisi) return false;
      if (state.dewan.filterFraksi !== "Semua" && row.fraksi !== state.dewan.filterFraksi) return false;
      if (state.dewan.filterDapil !== "Semua" && row.dapil !== state.dewan.filterDapil) return false;
      if (state.dewan.filterStatus !== "Semua" && row.status !== state.dewan.filterStatus) return false;
      if (q) {
        const hay = `${row.nama} ${row.jabatan} ${row.komisi} ${row.fraksi} ${row.dapil}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (allRows.length === 0) {
      body.innerHTML = `
        <div class="p-8 text-center">
          <p class="text-sm font-semibold text-parliament-900">Daftar hadir rapat ini masih kosong.</p>
          <p class="mt-1 text-xs text-slate-600">Gunakan panel "Muat Nama Anggota Dewan Otomatis" di atas untuk mengisi anggota berdasarkan Komisi, Fraksi, atau Dapil.</p>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      body.innerHTML = `<div class="p-8 text-center text-sm text-slate-600">Tidak ada anggota dewan yang sesuai filter pencarian.</div>`;
      return;
    }

    const groupKey = state.dewan.groupBy;
    const groups = new Map();
    if (groupKey === "semua") {
      groups.set("Seluruh Anggota Terdaftar", filtered);
    } else {
      filtered.forEach((row) => {
        const label = row[groupKey] || "Lainnya";
        if (!groups.has(label)) groups.set(label, []);
        groups.get(label).push(row);
      });
    }

    const renderMemberRow = (row) => {
      const badgeCls = ABSENSI_BADGE_STYLES[row.status] || ABSENSI_BADGE_STYLES["Belum Hadir"];
      const timeLabel = formatCheckInTime(row.checkedInAt);
      const isHadir = row.status === "Hadir";
      const isIzin = row.status === "Izin";
      const isSakit = row.status === "Sakit";

      return `
        <div class="p-4 space-y-2.5 hover:bg-slate-50/70 transition-colors">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <button type="button" data-dewan-detail="${esc(row.dewanId)}" class="flex items-start gap-3 min-w-0 text-left group flex-1">
              ${renderDewanAvatar(row.nama, row.fotoUrl, "w-11 h-11")}
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="text-sm font-semibold text-parliament-900 group-hover:underline">${esc(row.nama)}</p>
                  <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">${esc(row.jabatan)}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeCls}">${esc(row.status)}</span>
                </div>
                <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span class="font-medium text-parliament-800">${esc(row.komisi)}</span>
                  <span>•</span>
                  <span>${esc(row.fraksi)}</span>
                  <span>•</span>
                  <span>${esc(row.dapil)}</span>
                  ${timeLabel ? `<span>•</span><span class="font-semibold text-emerald-700 tabular-nums">Check-in ${esc(timeLabel)} (${esc(row.verifiedBy || "Admin")})</span>` : ""}
                </div>
              </div>
            </button>

            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-absen-dewan="${esc(row.dewanId)}"
                data-absen-status="Hadir"
                class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${isHadir ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50"}"
              >
                ${icon("check", "w-3.5 h-3.5 inline-block mr-1 -mt-0.5")}Hadir
              </button>
              <button
                type="button"
                data-absen-dewan="${esc(row.dewanId)}"
                data-absen-status="Izin"
                class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${isIzin ? "bg-amber-600 text-white border-amber-600" : "bg-white text-amber-800 border-amber-200 hover:bg-amber-50"}"
              >
                Izin
              </button>
              <button
                type="button"
                data-absen-dewan="${esc(row.dewanId)}"
                data-absen-status="Sakit"
                class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${isSakit ? "bg-sky-600 text-white border-sky-600" : "bg-white text-sky-800 border-sky-200 hover:bg-sky-50"}"
              >
                Sakit
              </button>
              ${row.status !== "Belum Hadir" ? `
                <button
                  type="button"
                  data-absen-dewan="${esc(row.dewanId)}"
                  data-absen-status="Belum Hadir"
                  class="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-parliament-900 hover:bg-slate-100"
                  title="Reset ke Belum Hadir"
                >
                  Reset
                </button>
              ` : ""}
              <button
                type="button"
                data-remove-participant="${esc(row.dewanId)}"
                class="p-1.5 rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                title="Keluarkan dari daftar rapat ini"
                aria-label="Keluarkan ${esc(row.nama)} dari daftar rapat"
              >
                ${icon("x", "w-3.5 h-3.5")}
              </button>
            </div>
          </div>

          ${isIzin || isSakit ? `
            <form data-absen-note-form="${esc(row.dewanId)}" data-absen-note-status="${esc(row.status)}" novalidate class="pl-0 lg:pl-14 flex flex-wrap sm:flex-nowrap items-center gap-2">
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
          ` : ""}
        </div>
      `;
    };

    const sortedGroupEntries = Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0], "id"));

    body.innerHTML = sortedGroupEntries.map(([groupTitle, rows]) => {
      const hadirCount = rows.filter((r) => r.status === "Hadir").length;
      return `
        <div class="border-b border-slate-200 last:border-b-0">
          <div class="px-4 py-2.5 bg-slate-100 border-b border-slate-300 flex items-center justify-between gap-3">
            <h3 class="text-xs font-bold text-parliament-900">${esc(groupTitle)}</h3>
            <span class="text-xs font-semibold text-slate-600 tabular-nums">Hadir ${hadirCount} / ${rows.length}</span>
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
        const prevScrollY = window.scrollY;
        const dewanId = btn.getAttribute("data-absen-dewan");
        const nextStatus = btn.getAttribute("data-absen-status");
        const roleVerifier = store.getBranding().roleLabel || "Admin Sekretariat";
        store.setDewanAttendance(jadwalId, dewanId, nextStatus, {
          verifiedBy: roleVerifier
        });
        requestAnimationFrame(() => window.scrollTo({ top: prevScrollY, behavior: "instant" }));
      });
    });

    body.querySelectorAll("[data-absen-note-form]").forEach((form) => {
      bindLiveErrorClear(form);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const prevScrollY = window.scrollY;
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
        requestAnimationFrame(() => window.scrollTo({ top: prevScrollY, behavior: "instant" }));
      });
    });

    body.querySelectorAll("[data-remove-participant]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prevScrollY = window.scrollY;
        const dewanId = btn.getAttribute("data-remove-participant");
        if (store.removeDewanFromMeeting(jadwalId, dewanId)) {
          requestAnimationFrame(() => window.scrollTo({ top: prevScrollY, behavior: "instant" }));
        }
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
        <section aria-label="Formulir Data Anggota Dewan" class="bg-white border border-slate-300 rounded-lg shadow-panel p-5">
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
                <div class="text-xs font-semibold text-slate-900">Foto Profil Anggota Dewan</div>
                <div class="flex flex-wrap items-center gap-2">
                  <input id="dw-foto-file" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" />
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
                  <span class="text-slate-500">(nonaktifkan jika PAW / tidak lagi menjabat agar riwayat rapat lama tetap tersimpan)</span>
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
      pendingPhotoFile = file;
      photoCleared = false;
      const reader = new FileReader();
      reader.onerror = () => {
        pendingPhotoFile = null;
        setFieldError(fotoPickBtn, "Gagal membaca berkas foto. Pilih ulang gambar lain.");
      };
      reader.onload = () => {
        if (fotoPreviewWrap) {
          const nm = container.querySelector("#dw-nama")?.value.trim() || editing?.nama || "AD";
          fotoPreviewWrap.innerHTML = renderDewanAvatar(nm, String(reader.result || ""), "w-16 h-16");
        }
        fotoRemoveBtn?.classList.remove("hidden");
      };
      reader.readAsDataURL(file);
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

    const q = state.dewan.masterSearch.trim().toLowerCase();
    const filtered = store.getDewan().filter((d) => {
      if (state.dewan.masterKomisi !== "Semua" && d.komisi !== state.dewan.masterKomisi) return false;
      if (state.dewan.masterFraksi !== "Semua" && d.fraksi !== state.dewan.masterFraksi) return false;
      if (state.dewan.masterDapil !== "Semua" && d.dapil !== state.dewan.masterDapil) return false;
      if (q) {
        const hay = `${d.nama} ${d.jabatan} ${d.komisi} ${d.fraksi} ${d.dapil}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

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
        document.getElementById("dw-nama")?.focus();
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

    const q = state.dewan.refSearch.trim().toLowerCase();

    grid.innerHTML = DEWAN_REF_CONFIG.map((cfg) => {
      const allEntries = store.getDewanMeta(cfg.type);
      const filteredEntries = q
        ? allEntries.filter((item) => item.nama.toLowerCase().includes(q) || cfg.label.toLowerCase().includes(q))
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
                        class="field-input flex-1 min-w-[160px]"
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
        const nextSt = btn.getAttribute("data-page-absen");
        store.setDewanAttendance(activeMeetingId, dewanId, nextSt, {
          verifiedBy: store.getBranding().roleLabel || "Admin Sekretariat"
        });
        renderDewanDetailPageView();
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


  let qrCardsRenderSeq = 0;

  function renderDewanQrCardsPageView() {
    stopQrCamera();
    const orgName = store.getBranding().orgName || "DPRD Kabupaten Brebes";
    const filterOpts = store.getDewanFilterOptions();
    const allActive = store.getDewan().filter((m) => m.aktif !== false);
    const qrFilter = state.dewan.qrFilter || { search: "", komisi: "Semua", fraksi: "Semua" };
    state.dewan.qrFilter = qrFilter;

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="qr-cards-back" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <div class="min-w-0">
              <h1 class="text-xl font-semibold tracking-tight text-slate-900 truncate">Kartu QR Check-in Anggota Dewan</h1>
              <p class="text-xs text-slate-500">Siap dicetak (A4) atau diunduh per anggota untuk pemindaian QR Check-in rapat.</p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" id="qr-cards-download-html" class="btn-secondary text-xs py-2 px-3" ${allActive.length === 0 ? "disabled" : ""}>
              ${icon("download", "w-3.5 h-3.5")}
              <span>Unduh Lembar Cetak</span>
            </button>
            <button type="button" id="qr-cards-print-btn" class="btn-primary text-xs py-2 px-3.5" ${allActive.length === 0 ? "disabled" : ""}>
              ${icon("printer", "w-3.5 h-3.5")}
              <span>Cetak / Simpan PDF</span>
            </button>
          </div>
        </div>

        <section class="no-print bg-white border border-slate-300 rounded-lg shadow-panel p-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-center">
            <div class="relative">
              ${icon("search", "w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
              <input id="qr-cards-search" type="text" value="${esc(qrFilter.search)}" placeholder="Cari nama anggota dewan..." class="field-input pl-9" />
            </div>
            <select id="qr-cards-komisi" class="field-input" aria-label="Filter Komisi">
              <option value="Semua">Semua Komisi</option>
              ${filterOpts.komisi.map((k) => `<option value="${esc(k)}" ${qrFilter.komisi === k ? "selected" : ""}>${esc(k)}</option>`).join("")}
            </select>
            <select id="qr-cards-fraksi" class="field-input" aria-label="Filter Fraksi">
              <option value="Semua">Semua Fraksi</option>
              ${filterOpts.fraksi.map((f) => `<option value="${esc(f)}" ${qrFilter.fraksi === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
            </select>
            <div id="qr-cards-count" class="text-xs text-slate-600 lg:text-right tabular-nums"></div>
          </div>
        </section>

        <div id="printable-qr-grid" class="grid grid-cols-1 md:grid-cols-2 gap-4"></div>
      </div>
    `;

    const getFilteredMembers = () => {
      const q = String(qrFilter.search || "").trim().toLowerCase();
      return allActive.filter((m) => {
        if (qrFilter.komisi !== "Semua" && m.komisi !== qrFilter.komisi) return false;
        if (qrFilter.fraksi !== "Semua" && m.fraksi !== qrFilter.fraksi) return false;
        if (q) {
          const hay = `${m.nama} ${m.jabatan} ${m.komisi} ${m.fraksi} ${m.dapil}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    };

    const renderCards = async () => {
      const seq = ++qrCardsRenderSeq;
      const grid = document.getElementById("printable-qr-grid");
      const countEl = document.getElementById("qr-cards-count");
      if (!grid) return;

      const list = getFilteredMembers();
      if (countEl) {
        countEl.innerHTML = `<strong class="text-slate-900">${list.length}</strong> dari ${allActive.length} kartu aktif`;
      }

      if (list.length === 0) {
        grid.innerHTML = `
          <div class="md:col-span-2 bg-white border border-slate-300 rounded-lg p-10 text-center text-sm text-slate-600">
            ${allActive.length === 0 ? "Belum ada anggota dewan aktif terdaftar." : "Tidak ada anggota dewan yang cocok dengan filter pencarian."}
          </div>
        `;
        return;
      }

      grid.innerHTML = `<div class="md:col-span-2 py-8 text-center text-xs text-slate-500">Menyiapkan kode QR untuk ${list.length} anggota...</div>`;

      const rendered = await Promise.all(
        list.map(async (m) => {
          const code = buildDewanQrPayload(m.id);
          const svg = await generateQrSvg(code, 128);
          return `
            <article class="print-avoid-break bg-white border border-slate-300 rounded-lg overflow-hidden shadow-panel flex flex-col justify-between">
              <div>
                <div class="qr-card-header bg-[#0B1F3A] text-white px-3.5 py-2 border-b-2 border-[#C99D44] flex items-center justify-between gap-2">
                  <span class="text-[10px] font-bold uppercase tracking-[0.09em] truncate">${esc(orgName)}</span>
                  <span class="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#E8C97E] shrink-0">QR Check-in Rapat</span>
                </div>
                <div class="p-3.5 flex items-center gap-3.5">
                  <div class="w-28 h-28 shrink-0 rounded border border-slate-200 bg-white p-1 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full">
                    ${svg}
                  </div>
                  <div class="min-w-0 flex-1 space-y-0.5">
                    <h2 class="text-sm font-bold text-[#0B1F3A] leading-snug">${esc(m.nama)}</h2>
                    <div class="text-xs font-semibold text-[#8C1D24]">${esc(m.jabatan || "Anggota DPRD")}</div>
                    ${m.komisi ? `<div class="text-[11px] text-slate-600 truncate">${esc(m.komisi)}</div>` : ""}
                    ${m.fraksi ? `<div class="text-[11px] text-slate-600 truncate">${esc(m.fraksi)}</div>` : ""}
                    ${m.dapil ? `<div class="text-[11px] text-slate-500 truncate">${esc(m.dapil)}</div>` : ""}
                    <div class="pt-1.5 font-mono text-[10px] text-slate-500 break-all">${esc(code)}</div>
                  </div>
                </div>
              </div>
              <div class="no-print px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button type="button" data-copy-qr-code="${esc(code)}" class="btn-ghost text-[11.5px] py-1 px-2">
                  ${icon("copy", "w-3.5 h-3.5")}
                  <span>Salin Kode</span>
                </button>
                <button type="button" data-download-qr-png="${esc(code)}" data-download-qr-name="${esc(m.nama)}" class="btn-secondary text-[11.5px] py-1 px-2.5 min-h-[30px]">
                  ${icon("download", "w-3.5 h-3.5")}
                  <span>Unduh QR (.png)</span>
                </button>
              </div>
            </article>
          `;
        })
      );

      if (seq !== qrCardsRenderSeq || !grid.isConnected) return;
      grid.innerHTML = rendered.join("");

      grid.querySelectorAll("[data-copy-qr-code]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const code = btn.getAttribute("data-copy-qr-code") || "";
          if (await copyTextToClipboard(code)) {
            flashButtonLabel(btn, "Tersalin");
          }
        });
      });

      grid.querySelectorAll("[data-download-qr-png]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const code = btn.getAttribute("data-download-qr-png") || "";
          const name = btn.getAttribute("data-download-qr-name") || "dewan";
          btn.disabled = true;
          try {
            const dataUrl = await generateQrDataUrl(code, 360);
            const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "dewan";
            const a = document.createElement("a");
            a.href = dataUrl;
            a.download = `qr-${slug}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            flashButtonLabel(btn, "Terunduh");
          } finally {
            btn.disabled = false;
          }
        });
      });
    };

    dom.main.querySelector("#qr-cards-back")?.addEventListener("click", () => navigate("dewan"));
    dom.main.querySelector("#qr-cards-print-btn")?.addEventListener("click", () => window.print());
    dom.main.querySelector("#qr-cards-download-html")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      try {
        const list = getFilteredMembers();
        if (await downloadPrintableDewanQrHtml(list, orgName)) {
          flashButtonLabel(btn, "Terunduh");
        }
      } finally {
        btn.disabled = false;
      }
    });
    dom.main.querySelector("#qr-cards-search")?.addEventListener("input", (e) => {
      qrFilter.search = e.target.value;
      renderCards();
    });
    dom.main.querySelector("#qr-cards-komisi")?.addEventListener("change", (e) => {
      qrFilter.komisi = e.target.value;
      renderCards();
    });
    dom.main.querySelector("#qr-cards-fraksi")?.addEventListener("change", (e) => {
      qrFilter.fraksi = e.target.value;
      renderCards();
    });

    renderCards();
  }

  return {
    renderDewanView,
    renderDewanAvatar,
    openRapatFormPage,
    renderRapatFormPageView,
    renderDewanAbsensiTab,
    renderDewanMasterTab,
    renderDewanMasterListOnly,
    renderDewanReferensiTab,
    openDewanDetailPage,
    renderDewanDetailPageView,
    renderDewanQrCardsPageView
  };
}
