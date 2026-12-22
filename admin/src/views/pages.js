import { sanitizeRichHtml } from "../editor.js";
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
  renderPeliputStatusBadge,
  ensureValidCategoryFilter,
  paginateRows,
  renderPaginationFooter,
  getInitials,
  computeInitials,
  normalizeIndoPhone,
  buildWhatsAppMessage,
  buildPublicArticleUrl,
  copyTextToClipboard,
  downloadCalendarIcs,
  findScheduleConflicts,
  renderInfoHint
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
  validateOptionalUrl,
  validateOptionalIndoPhone,
  validateOnlineForAction
} from "../validation.js";
import { CONSTANTS } from "../store.js";
import {
  getGowaConfig,
  saveGowaConfig,
  isGowaReady,
  getWaProviderLabel,
  normalizeGowaTarget,
  testGowaConnection,
  fetchGowaGroups,
  sendGowaText
} from "../gowa.js";

const { STAGES, toISODate, getMondayOfWeek, addDays } = CONSTANTS;

export function createPagesViews(ctx) {
  const { store, state, dom, DEFAULT_CREST_SVG } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const openNewsComposer = (...a) => ctx.openNewsComposer(...a);
  const handleMoveItemStage = (...a) => ctx.handleMoveItemStage(...a);
  const copyPublicArticleLink = (...a) => ctx.copyPublicArticleLink(...a);

  function openScheduleFormPage(editId = null, prefillDate = null) {
    state.jadwalForm = {
      editId: editId || null,
      prefillDate: prefillDate || null,
      returnView: state.view && state.view !== "jadwal-form" ? state.view : "jadwal"
    };
    navigate("jadwal-form");
  }

  function renderScheduleFormPageView() {
    const existing = state.jadwalForm.editId ? store.getById(state.jadwalForm.editId) : null;
    const isEdit = Boolean(existing);
    const todayISO = toISODate(new Date());
    const peliputList = store.getPeliput();
    const categorySuggestions = store.getCategorySuggestions();
    const dresscodeSuggestions = store.getDresscodeSuggestions();

    const formValues = existing || {
      judul: "",
      kategori: "",
      tanggal: state.jadwalForm.prefillDate || todayISO,
      waktu: "09:00",
      lokasi: "",
      pic: peliputList[0]?.nama || "",
      dresscode: "",
      catatan: "",
      status: "Terjadwal"
    };

    const buildPicOptionsHtml = (selectedName) => {
      const list = store.getPeliput();
      const exists = list.some((p) => p.nama === selectedName);
      return `
        <option value="" disabled ${!selectedName ? "selected" : ""}>Pilih tim peliput...</option>
        ${!exists && selectedName ? `<option value="${esc(selectedName)}" selected>${esc(selectedName)}</option>` : ""}
        ${list.map((p) => `
          <option value="${esc(p.nama)}" ${selectedName === p.nama ? "selected" : ""}>
            ${esc(p.nama)}${p.peran ? ` — ${esc(p.peran)}` : ""}
          </option>
        `).join("")}
      `;
    };

    dom.main.innerHTML = `
      <div class="max-w-3xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="schedule-form-back" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <div class="min-w-0">
              <h1 class="text-xl font-semibold tracking-tight text-slate-900 truncate">${isEdit ? "Edit Jadwal Liputan" : "Tambah Jadwal Liputan"}</h1>
              <p class="mt-0.5 text-xs text-slate-500">Isi detail kegiatan, waktu, dan tim peliput. Sistem otomatis mendeteksi bentrok jadwal PIC.</p>
            </div>
          </div>
        </div>

        <form id="schedule-page-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="p-5 sm:p-6 space-y-4">
            <div data-field-group>
              <label for="fld-judul" class="field-label">Judul Kegiatan <span class="text-red-600">*</span></label>
              <input id="fld-judul" name="judul" class="field-input" value="${esc(formValues.judul)}" placeholder="Rapat Paripurna Pengesahan Raperda APBD" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div data-field-group>
                <label for="fld-kategori" class="field-label">Kategori Kegiatan <span class="text-red-600">*</span></label>
                <input
                  id="fld-kategori"
                  name="kategori"
                  type="text"
                  list="kategori-datalist"
                  class="field-input"
                  value="${esc(formValues.kategori)}"
                  placeholder="Paripurna"
                />
                <datalist id="kategori-datalist">
                  ${categorySuggestions.map((cat) => `<option value="${esc(cat)}"></option>`).join("")}
                </datalist>
              </div>
              <div data-field-group>
                <label class="field-label">Tahap</label>
                ${formValues.status === "Publikasi" ? `
                  <div class="flex items-center gap-2">
                    <input type="text" readonly value="Publikasi (Kelola di Editor Berita)" class="field-input bg-slate-100 text-slate-600 cursor-not-allowed flex-1" />
                    <button type="button" id="schedule-open-editor-btn" class="btn-secondary text-xs py-2 px-3 shrink-0">Editor Berita</button>
                  </div>
                ` : `
                  <div class="flex items-center gap-2">
                    <input type="text" readonly value="Terjadwal" class="field-input bg-slate-100 text-slate-700 font-medium cursor-not-allowed flex-1" />
                    ${isEdit ? `<button type="button" id="schedule-open-editor-btn" class="btn-secondary text-xs py-2 px-3 shrink-0">Tulis Berita</button>` : ""}
                  </div>
                `}
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div data-field-group>
                <label for="fld-tanggal" class="field-label">Tanggal <span class="text-red-600">*</span></label>
                <input id="fld-tanggal" name="tanggal" type="date" class="field-input tabular-nums" value="${esc(formValues.tanggal)}" />
              </div>
              <div data-field-group>
                <label for="fld-waktu" class="field-label">Jam Mulai (WIB) <span class="text-red-600">*</span></label>
                <input id="fld-waktu" name="waktu" type="time" class="field-input tabular-nums" value="${esc(formValues.waktu)}" />
              </div>
            </div>

            <div id="schedule-conflict-alert" class="hidden rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 flex items-start gap-2" role="status"></div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div data-field-group>
                <label for="fld-lokasi" class="field-label">Lokasi Kegiatan <span class="text-red-600">*</span></label>
                <input id="fld-lokasi" name="lokasi" class="field-input" value="${esc(formValues.lokasi)}" placeholder="Ruang Rapat Paripurna Lt. 2" />
              </div>
              <div data-field-group>
                <div class="flex items-center justify-between gap-2 mb-1.5">
                  <label for="fld-pic" class="text-xs font-semibold text-slate-700">Tim Peliput (PIC) <span class="text-red-600">*</span></label>
                  <button type="button" id="toggle-quick-peliput" class="text-xs font-semibold text-parliament-700 hover:underline">
                    + Peliput Baru
                  </button>
                </div>
                <select id="fld-pic" name="pic" class="field-input">
                  ${buildPicOptionsHtml(formValues.pic)}
                </select>

                <div id="quick-peliput-box" class="hidden mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div class="flex items-center gap-2">
                    <input id="quick-peliput-nama" type="text" class="field-input min-h-[34px] py-1 text-xs" placeholder="Nama peliput..." />
                    <button type="button" id="quick-peliput-save" class="btn-primary text-xs py-1.5 px-3 min-h-[34px] shrink-0">Simpan</button>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <label for="fld-dresscode" class="text-xs font-semibold text-slate-700">Dresscode / Pakaian</label>
                <button type="button" id="toggle-quick-dresscode" class="text-xs font-semibold text-parliament-700 hover:underline">
                  + Tambah Pilihan
                </button>
              </div>
              <input
                id="fld-dresscode"
                name="dresscode"
                type="text"
                maxlength="200"
                list="dresscode-datalist"
                class="field-input"
                value="${esc(formValues.dresscode || "")}"
                placeholder="Batik Lengan Panjang, PSL, PDH..."
              />
              <datalist id="dresscode-datalist">
                ${dresscodeSuggestions.map((dc) => `<option value="${esc(dc)}"></option>`).join("")}
              </datalist>

              <div id="quick-dresscode-box" class="hidden mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <div class="flex items-center gap-2">
                  <input id="quick-dresscode-input" type="text" maxlength="120" class="field-input min-h-[34px] py-1 text-xs" placeholder="Nama dresscode..." />
                  <button type="button" id="quick-dresscode-save" class="btn-primary text-xs py-1.5 px-3 min-h-[34px] shrink-0">Simpan</button>
                </div>
                <div id="quick-dresscode-chips" class="flex flex-wrap gap-1.5"></div>
              </div>
            </div>

            <div>
              <label for="fld-catatan" class="field-label">Catatan Penugasan</label>
              <textarea id="fld-catatan" name="catatan" rows="4" class="field-input" placeholder="Catatan lapangan atau keterangan tambahan...">${esc(formValues.catatan)}</textarea>
            </div>
            ${!isEdit ? (() => {
              const waCfg = getGowaConfig();
              const waReady = isGowaReady(waCfg);
              const providerName = getWaProviderLabel(waCfg);
              const initialPic = store.findPeliputByName(formValues.pic);
              if (!waReady) {
                return `
                  <div class="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>Aktifkan <strong>Otomatisasi WhatsApp (Fonnte — Tanpa Server)</strong> agar jadwal terkirim otomatis ke WA peliput &amp; grup saat disimpan.</span>
                    <button type="button" id="schedule-open-wa-cfg" class="font-semibold text-parliament-900 hover:underline shrink-0">Atur di Pengaturan &rarr;</button>
                  </div>
                `;
              }
              return `
                <div class="rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-3 space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold text-emerald-950">Kirim Otomatis via WhatsApp (${esc(providerName)})</span>
                    <span class="text-[11px] font-medium text-emerald-800">Aktif saat simpan jadwal</span>
                  </div>
                  <label class="flex items-start gap-2.5 text-xs text-emerald-950 cursor-pointer">
                    <input id="fld-wa-send-personal" name="waAutoPersonal" type="checkbox" ${waCfg.autoSendOnSchedule && waCfg.autoSendPersonal ? "checked" : ""} class="mt-0.5 rounded border-emerald-400 text-emerald-700 focus:ring-emerald-700" />
                    <span id="fld-wa-personal-label">
                      Kirim chat pribadi ke peliput bertugas${initialPic?.noWa ? ` (<strong>${esc(initialPic.nama)}</strong> — ${esc(initialPic.noWa)})` : initialPic ? ` (<strong>${esc(initialPic.nama)}</strong> — nomor WA belum diisi di Tim Peliput)` : ""}
                    </span>
                  </label>
                  ${waCfg.defaultGroupJid ? `
                    <label class="flex items-start gap-2.5 text-xs text-emerald-950 cursor-pointer">
                      <input id="fld-wa-send-group" name="waAutoGroup" type="checkbox" ${waCfg.autoSendOnSchedule && waCfg.autoSendGroup ? "checked" : ""} class="mt-0.5 rounded border-emerald-400 text-emerald-700 focus:ring-emerald-700" />
                      <span>Kirim juga ke Grup WA Tim (<strong>${esc(waCfg.defaultGroupName || waCfg.defaultGroupJid)}</strong>)</span>
                    </label>
                  ` : ""}
                </div>
              `;
            })() : ""}
          </div>

          <div class="px-5 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
            <button type="button" id="schedule-form-cancel" class="btn-secondary">Batal</button>
            <button type="submit" class="btn-primary">
              ${icon("check", "w-4 h-4")}
              <span>${isEdit ? "Simpan Perubahan" : "Simpan Jadwal"}</span>
            </button>
          </div>
        </form>
      </div>
    `;

    const goBack = (skipGuard = false) => {
      const leave = () => navigate(state.jadwalForm.returnView || "jadwal");
      if (skipGuard) {
        state.dirtyForm = false;
        leave();
      } else {
        requestLeaveForm(leave);
      }
    };
    dom.main.querySelector("#schedule-form-back")?.addEventListener("click", () => goBack(false));
    dom.main.querySelector("#schedule-form-cancel")?.addEventListener("click", () => goBack(false));
    dom.main.querySelector("#schedule-open-editor-btn")?.addEventListener("click", () => {
      if (existing) requestLeaveForm(() => openNewsComposer(existing.id));
    });

    const formEl = dom.main.querySelector("#schedule-page-form");
    const picSelect = dom.main.querySelector("#fld-pic");
    const tanggalInput = dom.main.querySelector("#fld-tanggal");
    const waktuInput = dom.main.querySelector("#fld-waktu");
    const conflictAlertEl = dom.main.querySelector("#schedule-conflict-alert");
    const quickBox = dom.main.querySelector("#quick-peliput-box");
    const quickInput = dom.main.querySelector("#quick-peliput-nama");
    const quickSaveBtn = dom.main.querySelector("#quick-peliput-save");

    const checkScheduleConflict = () => {
      if (!conflictAlertEl) return;
      const conflicts = findScheduleConflicts(store.getItems(), {
        tanggal: tanggalInput?.value,
        waktu: waktuInput?.value,
        pic: picSelect?.value,
        excludeId: existing?.id || null
      });
      if (conflicts.length === 0) {
        conflictAlertEl.classList.add("hidden");
        conflictAlertEl.innerHTML = "";
        return;
      }
      const first = conflicts[0];
      const extra = conflicts.length > 1 ? ` (+${conflicts.length - 1} agenda lain)` : "";
      conflictAlertEl.innerHTML = `
        ${icon("alertTriangle", "w-4 h-4 text-amber-700 shrink-0 mt-0.5")}
        <span><strong>Potensi bentrok jadwal:</strong> ${esc(picSelect?.value || "")} sudah ditugaskan pada <strong>${esc(first.judul)}</strong> (${esc(first.waktu)} WIB)${esc(extra)}.</span>
      `;
      conflictAlertEl.classList.remove("hidden");
    };

    checkScheduleConflict();
    tanggalInput?.addEventListener("change", checkScheduleConflict);
    waktuInput?.addEventListener("change", checkScheduleConflict);
    const waPersonalLabelEl = dom.main.querySelector("#fld-wa-personal-label");
    const syncWaPersonalLabel = () => {
      if (!waPersonalLabelEl) return;
      const picObj = store.findPeliputByName(picSelect?.value);
      waPersonalLabelEl.innerHTML = `Kirim chat pribadi ke peliput bertugas${
        picObj?.noWa
          ? ` (<strong>${esc(picObj.nama)}</strong> — ${esc(picObj.noWa)})`
          : picObj
            ? ` (<strong>${esc(picObj.nama)}</strong> — nomor WA belum diisi di Tim Peliput)`
            : ""
      }`;
    };
    picSelect?.addEventListener("change", () => {
      checkScheduleConflict();
      syncWaPersonalLabel();
    });
    dom.main.querySelector("#schedule-open-wa-cfg")?.addEventListener("click", () => {
      requestLeaveForm(() => openOrgSettingsPage());
    });
    formEl?.addEventListener("input", () => { state.dirtyForm = true; });
    formEl?.addEventListener("change", () => { state.dirtyForm = true; });

    setTimeout(() => dom.main.querySelector("#fld-judul")?.focus(), 40);

    dom.main.querySelector("#toggle-quick-peliput")?.addEventListener("click", () => {
      const hidden = quickBox.classList.toggle("hidden");
      if (!hidden) quickInput.focus();
    });

    const submitQuickPeliput = () => {
      const nama = sanitizePlainInput(quickInput.value);
      const err = validateMeaningfulText(nama, "Nama peliput", { min: 2, max: 150 });
      if (err) {
        setFieldError(quickInput, err);
        quickInput.focus();
        return;
      }
      clearFieldError(quickInput);
      const existingPel = store.findPeliputByName(nama);
      if (existingPel) {
        picSelect.value = existingPel.nama;
        quickBox.classList.add("hidden");
        quickInput.value = "";
        return;
      }
      store.addPeliput({ nama, peran: "Tim Peliput Humas", noWa: "" });
      picSelect.innerHTML = buildPicOptionsHtml(nama);
      picSelect.value = nama;
      quickInput.value = "";
      quickBox.classList.add("hidden");
      setInlineNotice(`Peliput "${nama}" ditambahkan dan langsung dipilih.`, { tone: "success", autoHideMs: 2800 });
    };

    quickSaveBtn?.addEventListener("click", submitQuickPeliput);
    quickInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitQuickPeliput();
      }
    });

    const dresscodeInput = dom.main.querySelector("#fld-dresscode");
    const dresscodeDatalist = dom.main.querySelector("#dresscode-datalist");
    const quickDcBox = dom.main.querySelector("#quick-dresscode-box");
    const quickDcInput = dom.main.querySelector("#quick-dresscode-input");
    const quickDcSaveBtn = dom.main.querySelector("#quick-dresscode-save");
    const quickDcChips = dom.main.querySelector("#quick-dresscode-chips");

    const refreshDresscodeUI = () => {
      if (dresscodeDatalist) {
        dresscodeDatalist.innerHTML = store
          .getDresscodeSuggestions()
          .map((dc) => `<option value="${esc(dc)}"></option>`)
          .join("");
      }
      if (!quickDcChips) return;
      const presets = store.getDresscodes();
      if (presets.length === 0) {
        quickDcChips.innerHTML = `<span class="text-xs text-slate-500">Belum ada pilihan tersimpan.</span>`;
        return;
      }
      quickDcChips.innerHTML = presets
        .map(
          (dc) => `
          <span class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white pl-2.5 pr-1 py-0.5 text-xs text-slate-700">
            <button type="button" data-pick-dc="${esc(dc.nama)}" class="hover:text-parliament-800 font-medium">${esc(dc.nama)}</button>
            <button type="button" data-del-dc="${esc(dc.id)}" class="p-0.5 rounded-full text-slate-400 hover:text-red-700 hover:bg-red-50" title="Hapus ${esc(dc.nama)}" aria-label="Hapus ${esc(dc.nama)}">
              ${icon("x", "w-3 h-3")}
            </button>
          </span>
        `
        )
        .join("");

      quickDcChips.querySelectorAll("[data-pick-dc]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (dresscodeInput) dresscodeInput.value = btn.getAttribute("data-pick-dc") || "";
          quickDcBox?.classList.add("hidden");
        });
      });

      quickDcChips.querySelectorAll("[data-del-dc]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetId = btn.getAttribute("data-del-dc") || "";
          if (store.removeDresscode(targetId)) {
            refreshDresscodeUI();
          }
        });
      });
    };

    dom.main.querySelector("#toggle-quick-dresscode")?.addEventListener("click", () => {
      const hidden = quickDcBox.classList.toggle("hidden");
      if (!hidden) {
        refreshDresscodeUI();
        if (dresscodeInput?.value.trim() && !quickDcInput.value.trim()) {
          quickDcInput.value = dresscodeInput.value.trim();
        }
        quickDcInput.focus();
      }
    });

    const submitQuickDresscode = () => {
      const nama = sanitizePlainInput(quickDcInput?.value);
      const err = validateMeaningfulText(nama, "Nama dresscode", { min: 2, max: 120 });
      if (err) {
        setFieldError(quickDcInput, err);
        quickDcInput?.focus();
        return;
      }
      clearFieldError(quickDcInput);
      const res = store.addDresscode(nama);
      if (!res.ok) {
        setFieldError(quickDcInput, res.error || "Gagal menyimpan dresscode.");
        return;
      }
      if (dresscodeInput) dresscodeInput.value = res.entry.nama;
      if (quickDcInput) quickDcInput.value = "";
      refreshDresscodeUI();
      setInlineNotice(`Pilihan dresscode "${res.entry.nama}" tersimpan.`, { tone: "success", autoHideMs: 2600 });
    };

    quickDcSaveBtn?.addEventListener("click", submitQuickDresscode);
    quickDcInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitQuickDresscode();
      }
    });

    bindLiveErrorClear(formEl);
    let isSubmittingSchedule = false;
    formEl?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSubmittingSchedule) return;
      const offlineErr = validateOnlineForAction("menyimpan jadwal liputan");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4500 });
        return;
      }
      const fd = new FormData(e.currentTarget);
      const safeStatus = existing?.status === "Publikasi" ? "Publikasi" : "Terjadwal";
      const payload = {
        judul: sanitizePlainInput(fd.get("judul")),
        kategori: sanitizePlainInput(fd.get("kategori")),
        status: safeStatus,
        tanggal: sanitizePlainInput(fd.get("tanggal")),
        waktu: sanitizePlainInput(fd.get("waktu")),
        lokasi: sanitizePlainInput(fd.get("lokasi")),
        pic: sanitizePlainInput(fd.get("pic")),
        dresscode: sanitizePlainInput(fd.get("dresscode")),
        driveLink: "",
        catatan: sanitizePlainInput(fd.get("catatan"))
      };

      const dupSchedule = store.getItems().find(
        (it) =>
          (!isEdit || it.id !== existing.id) &&
          String(it.judul || "").trim().toLowerCase() === payload.judul.toLowerCase() &&
          it.tanggal === payload.tanggal &&
          it.waktu === payload.waktu
      );

      const ok = applyValidationErrors(formEl, {
        "#fld-judul": validateMeaningfulText(payload.judul, "Judul kegiatan", { min: 3, max: 300 })
          || (dupSchedule ? "Jadwal kegiatan dengan judul, tanggal, dan jam yang sama sudah terdaftar." : ""),
        "#fld-kategori": validateMeaningfulText(payload.kategori, "Kategori kegiatan", { min: 2, max: 120 }),
        "#fld-tanggal": validateDateISO(payload.tanggal, "Tanggal kegiatan"),
        "#fld-waktu": validateTime24h(payload.waktu, "Jam mulai"),
        "#fld-lokasi": validateMeaningfulText(payload.lokasi, "Lokasi kegiatan", { min: 2, max: 300 }),
        "#fld-pic": payload.pic ? (payload.pic.length > 150 ? "Nama tim peliput terlalu panjang (maksimal 150 karakter)." : "") : "Pilih tim peliput (PIC) terlebih dahulu atau klik '+ Peliput Baru'.",
        "#fld-dresscode": validateOptionalText(payload.dresscode, "Dresscode", { min: 2, max: 200 }),
        "#fld-catatan": validateOptionalText(payload.catatan, "Catatan penugasan", { min: 1, max: 5000 })
      });
      if (!ok) return;

      const submitBtn = formEl.querySelector('button[type="submit"]');
      isSubmittingSchedule = true;
      if (submitBtn) submitBtn.disabled = true;

      try {
        if (isEdit) {
          store.updateItem(existing.id, payload);
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;
          setInlineNotice(`Perubahan jadwal "${payload.judul}" berhasil disimpan.`, { tone: "success", autoHideMs: 3200 });
          goBack(true);
        } else {
          const added = store.addItem(payload);
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;
          const wantsPersonal = Boolean(formEl.querySelector("#fld-wa-send-personal")?.checked);
          const wantsGroup = Boolean(formEl.querySelector("#fld-wa-send-group")?.checked);
          let sentWaFeedback = false;
          if ((wantsPersonal || wantsGroup) && added && isGowaReady()) {
            const gCfg = getGowaConfig();
            const providerName = getWaProviderLabel(gCfg);
            const matchedPic = store.findPeliputByName(added.pic);
            const targets = [];
            if (wantsPersonal && matchedPic?.noWa) {
              targets.push({ target: matchedPic.noWa, label: `Pribadi (${matchedPic.nama})` });
            }
            if (wantsGroup && gCfg.defaultGroupJid && !targets.some((t) => t.target === gCfg.defaultGroupJid)) {
              targets.push({ target: gCfg.defaultGroupJid, label: `Grup (${gCfg.defaultGroupName || "Tim"})` });
            }
            if (targets.length > 0) {
              const waText = buildWhatsAppMessage(added);
              const authToken = await store.getOperatorAuthToken();
              const sent = await Promise.allSettled(
                targets.map((t) => sendGowaText({ target: t.target, message: waText, authToken, cfgInput: gCfg }))
              );
              const okCount = sent.filter((r) => r.status === "fulfilled").length;
              const okLabels = targets.filter((_, idx) => sent[idx]?.status === "fulfilled").map((t) => t.label);
              if (okCount > 0) {
                store.logActivity({
                  aksi: "gowa_send",
                  modul: "Otomatisasi WA",
                  targetId: added.id,
                  targetLabel: added.judul,
                  detail: `Info penugasan terkirim otomatis via ${providerName} ke ${okLabels.join(" & ")}`
                });
              }
              setInlineNotice(
                okCount > 0
                  ? `Jadwal tersimpan & notifikasi WA terkirim otomatis via ${providerName} (${okLabels.join(" & ")}).`
                  : `Jadwal tersimpan, tetapi pengiriman WA otomatis via ${providerName} gagal. Periksa token/koneksi di Pengaturan.`,
                { tone: okCount > 0 ? "success" : "warning", autoHideMs: 5200 }
              );
              sentWaFeedback = true;
            } else if (wantsPersonal && !matchedPic?.noWa) {
              setInlineNotice(
                `Jadwal tersimpan. Nomor WA untuk peliput "${added.pic}" belum diisi di menu Tim Peliput sehingga pesan pribadi belum dikirim.`,
                { tone: "warning", autoHideMs: 5200 }
              );
              sentWaFeedback = true;
            }
          }
          if (!sentWaFeedback) {
            setInlineNotice(`Jadwal "${payload.judul}" berhasil ditambahkan.`, { tone: "success", autoHideMs: 3200 });
          }
          goBack(true);
        }
      } finally {
        isSubmittingSchedule = false;
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }


  function openDetailPage(id) {
    if (!id) return;
    state.detail = {
      itemId: id,
      returnView: state.view && state.view !== "detail" && state.view !== "jadwal-form" && state.view !== "wa" && state.view !== "editor"
        ? state.view
        : (state.detail.returnView || "jadwal")
    };
    navigate("detail");
  }

  function renderDetailPageView() {
    const item = state.detail.itemId ? store.getById(state.detail.itemId) : null;
    if (!item) {
      dom.main.innerHTML = `
        <div class="max-w-2xl mx-auto bg-white border border-slate-300 rounded-lg shadow-panel p-8 text-center space-y-3">
          <h1 class="text-lg font-bold text-slate-900">Data kegiatan atau berita tidak ditemukan</h1>
          <div>
            <button type="button" id="detail-missing-back" class="btn-primary">Kembali</button>
          </div>
        </div>
      `;
      dom.main.querySelector("#detail-missing-back")?.addEventListener("click", () => {
        navigate(state.detail.returnView || "jadwal");
      });
      return;
    }

    const canAdvance = item.status !== "Publikasi";
    const nextStage = canAdvance ? STAGES[STAGES.indexOf(item.status) + 1] : null;
    const thumbUrl = safeUrl(item.thumbnailUrl || "");
    const cleanBodyHtml = item.isiBeritaHtml ? sanitizeRichHtml(item.isiBeritaHtml) : "";

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="detail-back-btn" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              ${renderCategoryBadge(item.kategori)}
              ${renderStageBadge(item.status)}
              ${item.status === "Terjadwal" ? renderPeliputStatusBadge(item.peliputStatus) : ""}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${item.status === "Terjadwal" ? `
              <button type="button" id="detail-wa-btn" class="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors">
                ${icon("message", "w-3.5 h-3.5")}
                <span>Info WA</span>
              </button>
            ` : ""}
            <button type="button" id="detail-edit-btn" class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
              ${icon("pencil", "w-3.5 h-3.5")}
              <span>Edit Jadwal</span>
            </button>
            <button type="button" id="detail-composer-btn" class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
              ${icon("edit", "w-3.5 h-3.5")}
              <span>${item.status === "Publikasi" ? "Sunting Berita" : "Tulis Berita"}</span>
            </button>
            ${canAdvance ? `
              <button type="button" id="detail-advance-btn" class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
                <span>Pratinjau &amp; Publish</span>
                ${icon("arrowRight", "w-3.5 h-3.5")}
              </button>
            ` : `
              <button type="button" id="detail-copy-link-btn" data-tip="Salin tautan artikel di Portal Publik untuk dibagikan." class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
                ${icon("link", "w-3.5 h-3.5")}
                <span>Salin Link Publik</span>
              </button>
              <button type="button" id="detail-unpublish-btn" data-tip="Tarik berita dari Portal Publik dan kembalikan ke tahap Terjadwal." class="btn-ghost text-xs py-2 px-2.5 text-amber-800 hover:bg-amber-50">
                Tarik ke Terjadwal
              </button>
              <button type="button" id="detail-preview-btn" class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
                <span>Pratinjau</span>
              </button>
            `}
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <article class="lg:col-span-8 bg-white border border-slate-300 rounded-lg shadow-panel p-6 sm:p-8 space-y-6">
            <header class="pb-4 border-b border-slate-200">
              <h1 class="font-serif text-2xl sm:text-[30px] font-bold text-slate-950 leading-tight tracking-[-0.015em]">${esc(item.judul)}</h1>
              ${item.subJudul ? `<p class="mt-2 text-sm text-slate-600 leading-relaxed">${esc(item.subJudul)}</p>` : ""}
              <div class="mt-3 text-xs text-slate-500 tabular-nums">
                ${esc(formatDateFull(item.tanggal))}, ${esc(item.waktu)} WIB &middot; ${esc(item.lokasi)}
              </div>
            </header>

            ${thumbUrl ? `
              <figure class="space-y-2">
                <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="block w-full rounded-[2px] border border-slate-200/80 bg-slate-50 overflow-hidden hover:border-slate-300 transition-colors" title="Buka foto ukuran penuh di tab baru">
                  <img src="${esc(thumbUrl)}" alt="${esc(item.judul)}" class="w-full max-h-[440px] object-contain mx-auto" />
                </a>
                <figcaption class="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500">
                  <span>${esc(item.thumbnailCaption || "")}</span>
                  <div class="flex items-center gap-3 shrink-0">
                    <button type="button" id="detail-download-photo" class="inline-flex items-center gap-1 text-parliament-900 font-semibold hover:underline">
                      ${icon("download", "w-3.5 h-3.5")}
                      <span>Unduh Foto</span>
                    </button>
                    <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-slate-600 font-medium hover:text-parliament-900 hover:underline">
                      Lihat Penuh
                      ${icon("externalLink", "w-3.5 h-3.5")}
                    </a>
                  </div>
                </figcaption>
              </figure>
            ` : ""}

            ${cleanBodyHtml ? `
              <div class="article-prose">
                ${cleanBodyHtml}
              </div>
            ` : item.ringkasan || item.catatan ? `
              <div class="rounded-lg bg-slate-50 border border-slate-200 p-4">
                <h2 class="text-xs font-semibold text-slate-600 mb-1.5">${item.ringkasan ? "Ringkasan Berita" : "Catatan Penugasan"}</h2>
                <p class="text-sm text-slate-800 leading-relaxed">${esc(item.ringkasan || item.catatan)}</p>
              </div>
            ` : ""}

            ${item.penulis || item.editor || item.publisher || item.status === "Publikasi" ? `
              <footer class="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>Penulis: <strong class="font-semibold text-slate-800">${esc(item.penulis || item.pic || "—")}</strong></span>
                  <span>Editor: <strong class="font-semibold text-slate-800">${esc(item.editor || "—")}</strong></span>
                </div>
                <div>${esc(item.publisher || "Humas Sekretariat DPRD Kabupaten Brebes")}</div>
              </footer>
            ` : ""}
          </article>

          <aside class="lg:col-span-4 space-y-4">
            <div class="bg-white border border-slate-300 rounded-lg shadow-panel p-5">
              <h2 class="text-sm font-bold text-slate-900 pb-3 border-b border-slate-200">Informasi Kegiatan</h2>
              <dl class="mt-3.5 space-y-3 text-sm">
                <div>
                  <dt class="text-xs font-medium text-slate-500">Hari &amp; Tanggal</dt>
                  <dd class="mt-0.5 font-semibold text-slate-900 tabular-nums">${esc(formatDateFull(item.tanggal))}</dd>
                </div>
                <div>
                  <dt class="text-xs font-medium text-slate-500">Waktu Pelaksanaan</dt>
                  <dd class="mt-0.5 font-semibold text-slate-900 tabular-nums">${esc(item.waktu)} WIB</dd>
                </div>
                <div>
                  <dt class="text-xs font-medium text-slate-500">Lokasi</dt>
                  <dd class="mt-0.5 font-medium text-slate-800">${esc(item.lokasi)}</dd>
                </div>
                <div>
                  <dt class="text-xs font-medium text-slate-500">Tim Peliput (PIC)</dt>
                  <dd class="mt-0.5 font-medium text-slate-800">${esc(item.pic || "—")}</dd>
                </div>
                ${item.dresscode ? `
                  <div class="pt-2.5 border-t border-slate-200">
                    <dt class="text-xs font-medium text-slate-500">Dresscode / Pakaian</dt>
                    <dd class="mt-1 inline-flex items-center gap-1.5 font-semibold text-parliament-900">
                      ${icon("shirt", "w-4 h-4 text-parliament-700")}
                      <span>${esc(item.dresscode)}</span>
                    </dd>
                  </div>
                ` : ""}
                ${item.publishedAt ? `
                  <div class="pt-2.5 border-t border-slate-200">
                    <dt class="text-xs font-medium text-emerald-700">Terpublikasi pada</dt>
                    <dd class="mt-0.5 font-semibold text-emerald-900 tabular-nums">${esc(formatPublishedDate(item.publishedAt))}</dd>
                  </div>
                ` : ""}
                <div class="pt-3 border-t border-slate-200">
                  <button type="button" id="detail-download-ics-btn" data-tip="Unduh berkas kalender (.ics) agar jadwal ini bisa ditambahkan ke Google Calendar atau Outlook." class="w-full btn-secondary text-xs py-2 justify-center">
                    ${icon("calendar", "w-3.5 h-3.5")}
                    <span>Simpan ke Kalender (.ics)</span>
                  </button>
                </div>
              </dl>
            </div>

            ${item.status === "Terjadwal" ? `
              <div class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 space-y-3">
                <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                  <div class="flex items-center gap-1.5">
                    <h2 class="text-sm font-bold text-slate-900">Konfirmasi Peliput</h2>
                    ${renderInfoHint("Status kesiapan petugas liputan. Terisi otomatis saat peliput membalas pesan WA (SIAP/OTW/SELESAI/KENDALA), atau bisa diubah manual.", "Apa itu Konfirmasi Peliput")}
                  </div>
                  ${item.peliputStatus
                    ? renderPeliputStatusBadge(item.peliputStatus)
                    : `<span class="text-[11px] font-medium text-slate-500">Menunggu balasan</span>`}
                </div>
                <p class="text-xs text-slate-600 leading-relaxed">
                  Diperbarui otomatis saat peliput membalas <strong>SIAP</strong>, <strong>OTW</strong>, <strong>SELESAI</strong>, atau <strong>KENDALA</strong> via WhatsApp, atau ubah manual:
                </p>
                <div class="flex flex-wrap gap-1.5">
                  ${["", "SIAP", "OTW", "SELESAI", "KENDALA"].map((st) => {
                    const active = String(item.peliputStatus || "").toUpperCase() === st;
                    const label = st || "Menunggu";
                    return `
                      <button type="button" data-set-peliput-status="${esc(st)}" class="px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${active ? "bg-[#0B1F3A] text-white border-[#0B1F3A]" : "bg-white text-slate-700 border-slate-300 hover:border-[#0B1F3A]"}">
                        ${esc(label)}
                      </button>
                    `;
                  }).join("")}
                </div>
                ${item.peliputStatusAt ? `<div class="text-[11px] text-slate-500 tabular-nums">Pembaruan terakhir: ${esc(formatPublishedDate(item.peliputStatusAt))}</div>` : ""}
                ${item.peliputStatusNote ? `<div class="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950">Catatan peliput: ${esc(item.peliputStatusNote)}</div>` : ""}
              </div>
            ` : ""}
          </aside>
        </div>
      </div>
    `;

    dom.main.querySelector("#detail-back-btn")?.addEventListener("click", () => {
      navigate(state.detail.returnView || "jadwal");
    });
    dom.main.querySelector("#detail-copy-link-btn")?.addEventListener("click", (e) => copyPublicArticleLink(item.id, e.currentTarget));
    dom.main.querySelector("#detail-download-photo")?.addEventListener("click", async (e) => {
      if (!thumbUrl) return;
      const btn = e.currentTarget;
      const offlineErr = validateOnlineForAction("mengunduh foto");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4000 });
        return;
      }
      btn.disabled = true;
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 20000) : null;
      try {
        const res = await fetch(thumbUrl, { mode: "cors", cache: "no-store", ...(controller ? { signal: controller.signal } : {}) });
        if (res.ok) {
          const blob = await res.blob();
          if (blob && blob.size > 0 && (!blob.type || blob.type.startsWith("image/"))) {
            const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
            const dlUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = dlUrl;
            a.download = `foto-${item.id || "berita-dprd"}.${ext}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
            flashButtonLabel(btn, "Terunduh");
            return;
          }
        }
        window.open(thumbUrl, "_blank", "noopener,noreferrer");
      } catch {
        window.open(thumbUrl, "_blank", "noopener,noreferrer");
      } finally {
        if (timer) clearTimeout(timer);
        btn.disabled = false;
      }
    });
    dom.main.querySelector("#detail-wa-btn")?.addEventListener("click", () => openWhatsAppPage(item.id));
    dom.main.querySelector("#detail-download-ics-btn")?.addEventListener("click", (e) => {
      if (downloadCalendarIcs(item)) {
        flashButtonLabel(e.currentTarget, "Tersimpan (.ics)");
        setInlineNotice(`Agenda "${item.judul}" berhasil diunduh ke format kalender (.ics).`, { tone: "success", autoHideMs: 3000 });
      }
    });
    dom.main.querySelector("#detail-edit-btn")?.addEventListener("click", () => openScheduleFormPage(item.id));
    dom.main.querySelector("#detail-composer-btn")?.addEventListener("click", () => {
      openNewsComposer(item.id);
    });
    dom.main.querySelector("#detail-preview-btn")?.addEventListener("click", () => {
      openNewsComposer(item.id, { startInPreview: true });
    });
    dom.main.querySelector("#detail-unpublish-btn")?.addEventListener("click", () => {
      store.moveStage(item.id, "Terjadwal");
      setInlineNotice(`"${item.judul}" ditarik dari Portal Publik dan dikembalikan ke tahap Terjadwal.`, { tone: "info", autoHideMs: 3400 });
    });
    dom.main.querySelector("#detail-advance-btn")?.addEventListener("click", () => {
      handleMoveItemStage(item.id, nextStage);
    });
    dom.main.querySelectorAll("[data-set-peliput-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextSt = btn.getAttribute("data-set-peliput-status") || "";
        store.setPeliputStatus(item.id, nextSt);
        setInlineNotice(`Konfirmasi peliput diperbarui menjadi "${nextSt || "Menunggu"}".`, { tone: "success", autoHideMs: 2800 });
        preserveScroll(() => renderDetailPageView());
      });
    });
  }

  function openWhatsAppPage(id) {
    const item = store.getById(id);
    if (!item || item.status !== "Terjadwal") return;
    state.wa = {
      itemId: id,
      returnView: state.view && state.view !== "wa" ? state.view : "jadwal"
    };
    navigate("wa");
  }

  function renderWhatsAppPageView() {
    const item = state.wa.itemId ? store.getById(state.wa.itemId) : null;
    if (!item || item.status !== "Terjadwal") {
      navigate(state.wa.returnView || "jadwal");
      return;
    }

    const generatedText = buildWhatsAppMessage(item);
    const matchedPeliput = store.findPeliputByName(item.pic);
    const prefillPhone = matchedPeliput?.noWa || "";
    const gowaCfg = getGowaConfig();
    const gowaReady = isGowaReady(gowaCfg);
    const providerName = getWaProviderLabel(gowaCfg);
    const canSendBoth = Boolean(gowaReady && prefillPhone && gowaCfg.defaultGroupJid);

    dom.main.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="wa-page-back" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <div class="min-w-0">
              <h1 class="text-xl font-semibold tracking-tight text-slate-900 truncate">Info Penugasan WhatsApp</h1>
            </div>
          </div>
          <span data-tip="${gowaReady ? `Pesan dikirim otomatis melalui ${providerName} ke chat pribadi peliput dan/atau grup WA.` : "Otomatisasi WA belum aktif. Anda bisa mengaktifkan Fonnte (tanpa server) di Pengaturan atau kirim manual lewat wa.me."}" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold border ${gowaReady ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-slate-100 border-slate-300 text-slate-600"}">
            <span class="w-1.5 h-1.5 rounded-full ${gowaReady ? "bg-emerald-600" : "bg-slate-400"}"></span>
            ${gowaReady ? `${esc(providerName)} Otomatis Aktif` : "Mode Manual (wa.me)"}
          </span>
        </div>

        <form id="wa-dispatch-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="px-5 sm:px-6 py-4 bg-slate-50 border-b border-slate-200">
            <div class="text-sm font-bold text-slate-900">${esc(item.judul)}</div>
            <div class="text-xs text-slate-600 mt-0.5 tabular-nums">${esc(formatDateFull(item.tanggal))} · ${esc(item.waktu)} WIB · ${esc(item.lokasi)}</div>
          </div>

          <div class="p-5 sm:p-6 space-y-4">
            <div id="wa-gowa-status" class="hidden rounded-md border px-3.5 py-2.5 text-xs font-medium" role="status"></div>

            ${prefillPhone || gowaCfg.defaultGroupJid ? `
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] font-semibold text-slate-500">Tujuan cepat:</span>
                ${prefillPhone ? `<button type="button" data-wa-quick-target="${esc(prefillPhone)}" class="pill-chip text-xs">Pribadi: ${esc(item.pic)}</button>` : ""}
                ${gowaCfg.defaultGroupJid ? `<button type="button" data-wa-quick-target="${esc(gowaCfg.defaultGroupJid)}" class="pill-chip text-xs">Grup WA: ${esc(gowaCfg.defaultGroupName || gowaCfg.defaultGroupJid)}</button>` : ""}
              </div>
            ` : ""}

            <div data-field-group>
              <label for="wa-phone-input" class="field-label">Nomor WhatsApp Peliput atau ID Grup Tujuan</label>
              <input
                id="wa-phone-input"
                type="text"
                maxlength="80"
                value="${esc(prefillPhone || gowaCfg.defaultGroupJid || "")}"
                class="field-input tabular-nums"
                placeholder="081234567890 atau 120363...@g.us"
              />
            </div>

            <div data-field-group>
              <label for="wa-message-textarea" class="field-label">Pesan Penugasan <span class="text-red-600">*</span></label>
              <textarea id="wa-message-textarea" rows="12" maxlength="4000" class="field-input font-mono text-xs leading-relaxed bg-slate-50">${esc(generatedText)}</textarea>
            </div>
          </div>

          <div class="px-5 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex items-center gap-2">
              <button type="button" id="wa-page-cancel" class="btn-secondary text-xs">Kembali</button>
              ${!gowaReady ? `<button type="button" id="wa-open-gowa-cfg" class="btn-ghost text-xs text-parliament-900">Atur Fonnte / WA Otomatis &rarr;</button>` : ""}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" id="wa-copy-btn" class="btn-secondary text-xs">
                ${icon("copy", "w-4 h-4")}
                <span>Salin Teks</span>
              </button>
              <a id="wa-open-link" href="#" target="_blank" rel="noopener noreferrer" class="btn-secondary text-xs text-emerald-800 border-emerald-300 hover:bg-emerald-50">
                ${icon("externalLink", "w-3.5 h-3.5")}
                <span>Buka WA Manual</span>
              </a>
              ${gowaReady ? `
                <button type="button" id="wa-gowa-send-btn" class="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[38px] rounded-md text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors shadow-control">
                  ${icon("send", "w-4 h-4")}
                  <span>Kirim (${esc(providerName)})</span>
                </button>
              ` : ""}
              ${canSendBoth ? `
                <button type="button" id="wa-send-both-btn" class="inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[38px] rounded-md text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132D52] transition-colors shadow-control">
                  ${icon("send", "w-4 h-4")}
                  <span>Kirim Pribadi + Grup</span>
                </button>
              ` : ""}
            </div>
          </div>
        </form>
      </div>
    `;

    const goBack = () => navigate(state.wa.returnView || "jadwal");
    dom.main.querySelector("#wa-page-back")?.addEventListener("click", goBack);
    dom.main.querySelector("#wa-page-cancel")?.addEventListener("click", goBack);
    dom.main.querySelector("#wa-open-gowa-cfg")?.addEventListener("click", () => openOrgSettingsPage());

    const waForm = dom.main.querySelector("#wa-dispatch-form");
    const phoneInput = dom.main.querySelector("#wa-phone-input");
    const msgTextarea = dom.main.querySelector("#wa-message-textarea");
    const openLink = dom.main.querySelector("#wa-open-link");
    const copyBtn = dom.main.querySelector("#wa-copy-btn");
    const gowaSendBtn = dom.main.querySelector("#wa-gowa-send-btn");
    const gowaStatusEl = dom.main.querySelector("#wa-gowa-status");
    bindLiveErrorClear(waForm);

    const setWaStatus = (msg, tone = "info") => {
      if (!gowaStatusEl) return;
      if (!msg) {
        gowaStatusEl.classList.add("hidden");
        gowaStatusEl.textContent = "";
        return;
      }
      const cls = tone === "error"
        ? "bg-red-50 border-red-300 text-red-900"
        : tone === "success"
          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
          : "bg-amber-50 border-amber-300 text-amber-900";
      gowaStatusEl.className = `rounded-md border px-3.5 py-2.5 text-xs font-medium ${cls}`;
      gowaStatusEl.textContent = msg;
    };

    dom.main.querySelectorAll("[data-wa-quick-target]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (phoneInput) {
          phoneInput.value = btn.getAttribute("data-wa-quick-target") || "";
          clearFieldError(phoneInput);
          syncWaHref();
        }
      });
    });

    const syncWaHref = () => {
      const raw = String(phoneInput.value || "").trim();
      const isGroup = /@g\.us$/i.test(raw);
      const phone = isGroup ? "" : normalizeIndoPhone(raw);
      const text = encodeURIComponent(msgTextarea.value);
      openLink.href = phone
        ? `https://wa.me/${phone}?text=${text}`
        : `https://wa.me/?text=${text}`;
    };

    const validateWaInputs = ({ forGowa = false } = {}) => {
      const phoneVal = sanitizePlainInput(phoneInput.value);
      const msgVal = sanitizePlainInput(msgTextarea.value);
      const isJid = /@(g\.us|s\.whatsapp\.net)$/i.test(phoneVal);
      let phoneErr = "";
      if (forGowa) {
        if (!phoneVal) phoneErr = "Masukkan nomor WhatsApp atau JID grup (@g.us) tujuan.";
        else if (!normalizeGowaTarget(phoneVal)) phoneErr = "Format nomor WhatsApp atau JID grup tidak valid.";
      } else if (!isJid) {
        phoneErr = validateOptionalIndoPhone(phoneVal, "Nomor WhatsApp tujuan");
      }
      return applyValidationErrors(waForm, {
        "#wa-phone-input": phoneErr,
        "#wa-message-textarea": validateMeaningfulText(msgVal, "Pesan penugasan", { min: 10, max: 4000 })
      });
    };

    syncWaHref();
    phoneInput?.addEventListener("input", syncWaHref);
    msgTextarea?.addEventListener("input", syncWaHref);

    openLink?.addEventListener("click", (e) => {
      if (!validateWaInputs({ forGowa: false })) {
        e.preventDefault();
        return;
      }
      syncWaHref();
    });

    gowaSendBtn?.addEventListener("click", async () => {
      setWaStatus("");
      if (!validateWaInputs({ forGowa: true })) return;
      gowaSendBtn.disabled = true;
      const origHtml = gowaSendBtn.innerHTML;
      gowaSendBtn.textContent = `Mengirim via ${providerName}...`;
      try {
        const authToken = await store.getOperatorAuthToken();
        await sendGowaText({
          target: sanitizePlainInput(phoneInput.value),
          message: msgTextarea.value,
          authToken,
          cfgInput: gowaCfg
        });
        store.logActivity({
          aksi: "gowa_send",
          modul: "Otomatisasi WA",
          targetId: item.id,
          targetLabel: item.judul,
          detail: `Pesan penugasan dikirim via ${providerName} ke ${sanitizePlainInput(phoneInput.value)}`
        });
        setWaStatus(`Pesan penugasan berhasil dikirim otomatis via ${providerName}.`, "success");
      } catch (err) {
        setWaStatus(err?.message || `Gagal mengirim pesan melalui ${providerName}.`, "error");
      } finally {
        gowaSendBtn.disabled = false;
        gowaSendBtn.innerHTML = origHtml;
      }
    });

    const sendBothBtn = dom.main.querySelector("#wa-send-both-btn");
    sendBothBtn?.addEventListener("click", async () => {
      setWaStatus("");
      const msgVal = sanitizePlainInput(msgTextarea.value);
      const msgErr = validateMeaningfulText(msgVal, "Pesan penugasan", { min: 10, max: 4000 });
      if (msgErr) {
        setFieldError(msgTextarea, msgErr);
        msgTextarea.focus();
        return;
      }
      sendBothBtn.disabled = true;
      const origHtml = sendBothBtn.innerHTML;
      sendBothBtn.textContent = `Mengirim ke 2 tujuan...`;
      try {
        const authToken = await store.getOperatorAuthToken();
        const targets = [
          { target: prefillPhone, label: `Pribadi (${item.pic})` },
          { target: gowaCfg.defaultGroupJid, label: `Grup (${gowaCfg.defaultGroupName || "Tim"})` }
        ];
        const results = await Promise.allSettled(
          targets.map((t) => sendGowaText({ target: t.target, message: msgTextarea.value, authToken, cfgInput: gowaCfg }))
        );
        const okLabels = targets.filter((_, idx) => results[idx]?.status === "fulfilled").map((t) => t.label);
        if (okLabels.length > 0) {
          store.logActivity({
            aksi: "gowa_send",
            modul: "Otomatisasi WA",
            targetId: item.id,
            targetLabel: item.judul,
            detail: `Pesan penugasan dikirim via ${providerName} ke ${okLabels.join(" & ")}`
          });
          setWaStatus(
            okLabels.length === targets.length
              ? `Berhasil dikirim otomatis via ${providerName} ke ${okLabels.join(" & ")}.`
              : `Terkirim sebagian ke ${okLabels.join(" & ")}. Periksa tujuan lainnya.`,
            okLabels.length === targets.length ? "success" : "info"
          );
        } else {
          const firstErr = results.find((r) => r.status === "rejected")?.reason?.message;
          setWaStatus(firstErr || `Gagal mengirim pesan melalui ${providerName}.`, "error");
        }
      } finally {
        sendBothBtn.disabled = false;
        sendBothBtn.innerHTML = origHtml;
      }
    });

    copyBtn?.addEventListener("click", async () => {
      const msgVal = sanitizePlainInput(msgTextarea.value);
      const msgErr = validateMeaningfulText(msgVal, "Pesan penugasan", { min: 10, max: 4000 });
      if (msgErr) {
        setFieldError(msgTextarea, msgErr);
        msgTextarea.focus();
        return;
      }
      clearFieldError(msgTextarea);
      const text = msgTextarea.value;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          msgTextarea.select();
          document.execCommand("copy");
        }
        copyBtn.innerHTML = `${icon("check", "w-4 h-4 text-emerald-700")}<span>Tersalin</span>`;
        copyBtn.classList.add("btn-success-flash");
        setInlineNotice("Pesan penugasan WhatsApp berhasil disalin ke papan klip.", { tone: "success", autoHideMs: 2800 });
        setTimeout(() => {
          if (copyBtn.isConnected) {
            copyBtn.innerHTML = `${icon("copy", "w-4 h-4")}<span>Salin Teks</span>`;
            copyBtn.classList.remove("btn-success-flash");
          }
        }, 1800);
      } catch {
        setInlineNotice("Salin teks secara manual dengan memblok isi pesan lalu tekan Ctrl+C.", { tone: "info", autoHideMs: 4500 });
      }
    });
  }


  function openOrgSettingsPage() {
    state.pengaturan = {
      returnView: state.view && state.view !== "pengaturan" ? state.view : (state.pengaturan.returnView || "dashboard")
    };
    navigate("pengaturan");
  }

  function renderOrgSettingsPageView() {
    const branding = store.getBranding();
    const cloud = store.getCloudStatus();
    const stats = store.getStats();
    const peliputCount = store.getPeliput().length;
    const dewanCount = store.getDewan().length;
    const rapatCount = store.getRapat().length;
    const gowaCfg = getGowaConfig();

    dom.main.innerHTML = `
      <div class="max-w-3xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="org-settings-back" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <div class="min-w-0">
              <h1 class="text-xl font-semibold tracking-tight text-slate-900 truncate">Pengaturan Instansi &amp; Cadangan Data</h1>
              <p class="mt-0.5 text-xs text-slate-500">Atur identitas DPRD, tautan Portal Publik, cadangan data JSON, dan otomatisasi WhatsApp (Fonnte tanpa server / GOWA).</p>
            </div>
          </div>
        </div>

        <form id="org-branding-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-md bg-parliament-900 text-white flex items-center justify-center overflow-hidden border border-slate-200 shrink-0">
                ${branding.logoDataUrl
                  ? `<img src="${esc(branding.logoDataUrl)}" alt="Logo ${esc(branding.orgName)}" class="w-full h-full object-contain p-1 bg-white" />`
                  : DEFAULT_CREST_SVG}
              </div>
              <div class="flex items-center gap-1.5">
                <h2 class="text-sm font-bold text-slate-900">Identitas &amp; Logo DPRD</h2>
                ${renderInfoHint("Nama instansi, logo, dan domain Portal Publik dipakai pada header aplikasi, laporan PDF, serta tombol Salin Link berita.", "Penjelasan Identitas Instansi")}
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" id="btn-upload-logo" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px]">
                ${icon("upload", "w-3.5 h-3.5")}
                <span>Unggah Logo</span>
              </button>
              ${branding.logoDataUrl ? `<button type="button" id="btn-remove-logo" class="btn-ghost text-xs text-red-700 hover:bg-red-50">Hapus</button>` : ""}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div data-field-group>
              <label for="org-name-input" class="field-label">Nama Instansi / Unit</label>
              <input id="org-name-input" name="orgName" class="field-input" value="${esc(branding.orgName)}" placeholder="Humas DPRD" />
            </div>
            <div data-field-group>
              <label for="org-role-input" class="field-label">Divisi / Keterangan</label>
              <input id="org-role-input" name="roleLabel" class="field-input" value="${esc(branding.roleLabel)}" placeholder="Admin Sekretariat" />
            </div>
            <div data-field-group class="sm:col-span-2">
              <label for="org-portal-url-input" class="field-label">URL Portal Publik</label>
              <input id="org-portal-url-input" name="publicPortalUrl" type="url" class="field-input" value="${esc(branding.publicPortalUrl || "")}" placeholder="https://berita.dprd-brebes.pages.dev" />
              <p class="mt-1 text-[11.5px] ${branding.publicPortalUrl ? "text-emerald-800" : "text-amber-800"}">
                ${branding.publicPortalUrl
                  ? `Tautan publik aktif mengarah ke <strong>${esc(branding.publicPortalUrl)}</strong>.`
                  : "Belum diisi domain produksi — tombol Salin Link sementara memakai alamat pratinjau lokal."}
              </p>
            </div>
          </div>

          <div class="flex justify-end pt-1">
            <button type="submit" class="btn-primary text-xs py-2 px-4 min-h-[36px]">
              ${icon("check", "w-3.5 h-3.5")}
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>

        <section class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div class="flex items-center gap-1.5">
              <h2 class="text-sm font-bold text-slate-900">Cadangan &amp; Pemulihan Data (JSON)</h2>
              ${renderInfoHint("Unduh salinan lengkap seluruh jadwal, berita, dewan, dan rapat ke berkas .json untuk arsip keamanan, atau pulihkan kembali secara aman.", "Penjelasan Cadangan Data JSON")}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <input id="page-import-json-file" type="file" accept="application/json,.json" class="hidden" />
              <button type="button" id="page-import-json" data-tip="Impor berkas .json cadangan untuk memulihkan data tanpa menghapus data yang sudah ada." class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
                ${icon("upload", "w-4 h-4")}
                <span>Pulihkan JSON</span>
              </button>
              <button type="button" id="page-export-json" data-tip="Unduh salinan cadangan seluruh database dalam format JSON." class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
                ${icon("download", "w-4 h-4")}
                <span>Unduh JSON</span>
              </button>
            </div>
          </div>

          <div id="backup-inline-status" class="hidden rounded-md border px-3.5 py-2.5 text-xs font-medium" role="status"></div>
          <div id="backup-import-preview" class="hidden rounded-md border border-parliament-200 bg-parliament-50/70 p-4 space-y-3"></div>

          <dl data-motion-stagger class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt class="text-xs text-slate-500">Jadwal &amp; Berita</dt>
              <dd data-motion-count="${stats.total}" class="mt-1 text-lg font-bold text-slate-900 tabular-nums">${stats.total}</dd>
            </div>
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt class="text-xs text-slate-500">Tim Peliput</dt>
              <dd data-motion-count="${peliputCount}" class="mt-1 text-lg font-bold text-slate-900 tabular-nums">${peliputCount}</dd>
            </div>
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt class="text-xs text-slate-500">Anggota Dewan</dt>
              <dd data-motion-count="${dewanCount}" class="mt-1 text-lg font-bold text-slate-900 tabular-nums">${dewanCount}</dd>
            </div>
            <div class="rounded-md border border-slate-200 bg-slate-50 p-3">
              <dt class="text-xs text-slate-500">Agenda Rapat</dt>
              <dd data-motion-count="${rapatCount}" class="mt-1 text-lg font-bold text-slate-900 tabular-nums">${rapatCount}</dd>
            </div>
          </dl>
        </section>

        <form id="gowa-settings-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <div class="flex items-center gap-1.5">
                <h2 class="text-sm font-bold text-slate-900">Otomatisasi WhatsApp (Tanpa Server / Mandiri)</h2>
                ${renderInfoHint("Kirim jadwal liputan otomatis ke WA pribadi peliput & Grup WA. Pilih Fonnte agar langsung jalan tanpa menyewa server/Docker.", "Otomatisasi WhatsApp")}
              </div>
              <p class="text-xs text-slate-500 mt-0.5">Gunakan <strong>Fonnte</strong> (tanpa server, cukup tempel token perangkat) atau server mandiri <strong>GOWA</strong>.</p>
            </div>
            <label class="inline-flex items-center gap-2 text-xs font-semibold text-parliament-900 cursor-pointer">
              <input id="gowa-enabled" name="enabled" type="checkbox" ${gowaCfg.enabled ? "checked" : ""} class="rounded border-slate-300 text-parliament-900 focus:ring-parliament-900" />
              <span>Aktifkan Otomatisasi WA</span>
            </label>
          </div>

          <div id="gowa-settings-status" class="hidden rounded-md border px-3.5 py-2.5 text-xs font-medium" role="status"></div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div data-field-group class="sm:col-span-2">
              <label for="wa-provider-select" class="field-label">Layanan Pengirim WhatsApp</label>
              <select id="wa-provider-select" name="provider" class="field-input font-medium">
                <option value="fonnte" ${gowaCfg.provider !== "gowa" ? "selected" : ""}>Fonnte — Tanpa Server / Cloud (Disarankan, dukung Chat Pribadi + Grup WA)</option>
                <option value="gowa" ${gowaCfg.provider === "gowa" ? "selected" : ""}>GOWA — Server Mandiri (Docker / VPS Sendiri)</option>
              </select>
            </div>

            <div data-field-group id="fonnte-token-wrap" class="sm:col-span-2 ${gowaCfg.provider === "gowa" ? "hidden" : ""}">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label for="fonnte-token-input" class="field-label mb-0">Token Perangkat Fonnte <span class="text-red-600">*</span></label>
                <a href="https://md.fonnte.com/new/device.php" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-parliament-900 hover:underline">Ambil Token di Fonnte &rarr;</a>
              </div>
              <input id="fonnte-token-input" name="fonnteToken" type="password" autocomplete="off" maxlength="200" value="${esc(gowaCfg.fonnteToken || "")}" placeholder="Tempel Device Token dari menu Device di dashboard Fonnte" class="field-input font-mono text-xs" />
              <p class="mt-1 text-[11.5px] text-slate-500">Daftar gratis di fonnte.com &rarr; tautkan WhatsApp dengan scan QR sekali &rarr; salin Device Token ke kolom ini. Tidak perlu server atau Docker.</p>
            </div>

            <div data-field-group id="gowa-mode-wrap" class="${gowaCfg.provider !== "gowa" ? "hidden" : ""}">
              <label for="gowa-mode" class="field-label">Mode Koneksi GOWA</label>
              <select id="gowa-mode" name="mode" class="field-input">
                <option value="direct" ${gowaCfg.mode === "direct" ? "selected" : ""}>Server GOWA Langsung (Lokal / VPS)</option>
                <option value="proxy" ${gowaCfg.mode === "proxy" ? "selected" : ""}>Proxy Cloudflare Pages (/api/gowa)</option>
              </select>
            </div>
            <div data-field-group id="gowa-device-wrap" class="${gowaCfg.provider !== "gowa" ? "hidden" : ""}">
              <label for="gowa-device-id" class="field-label">Device ID (Opsional, Multi-Device)</label>
              <input id="gowa-device-id" name="deviceId" type="text" maxlength="100" value="${esc(gowaCfg.deviceId)}" placeholder="Kosongkan jika 1 perangkat" class="field-input" />
            </div>
            <div data-field-group id="gowa-direct-url-wrap" class="${gowaCfg.provider !== "gowa" || gowaCfg.mode === "proxy" ? "hidden" : ""}">
              <label for="gowa-base-url" class="field-label">URL Server GOWA</label>
              <input id="gowa-base-url" name="baseUrl" type="url" maxlength="300" value="${esc(gowaCfg.baseUrl)}" placeholder="http://localhost:3000" class="field-input font-mono text-xs" />
            </div>
            <div data-field-group id="gowa-direct-auth-wrap" class="${gowaCfg.provider !== "gowa" || gowaCfg.mode === "proxy" ? "hidden" : ""}">
              <label for="gowa-basic-auth" class="field-label">Basic Auth (username:password)</label>
              <input id="gowa-basic-auth" name="basicAuth" type="password" autocomplete="off" maxlength="160" value="${esc(gowaCfg.basicAuth)}" placeholder="humas:sandi (opsional)" class="field-input font-mono text-xs" />
            </div>

            <div data-field-group class="sm:col-span-2">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label for="gowa-group-jid" class="field-label mb-0">Grup WA Default Tim Humas (ID @g.us — Opsional)</label>
                <button type="button" id="gowa-fetch-groups-btn" class="text-xs font-semibold text-parliament-900 hover:underline">Muat Daftar Grup WA</button>
              </div>
              <input id="gowa-group-jid" name="defaultGroupJid" type="text" maxlength="120" value="${esc(gowaCfg.defaultGroupJid)}" placeholder="120363040656010581@g.us" class="field-input font-mono text-xs" />
              <select id="gowa-groups-select" class="hidden mt-2 field-input text-xs"></select>
              <input id="gowa-group-name" name="defaultGroupName" type="hidden" value="${esc(gowaCfg.defaultGroupName)}" />
            </div>
          </div>

          <div class="space-y-2 pt-1">
            <label class="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input id="gowa-auto-schedule" name="autoSendOnSchedule" type="checkbox" ${gowaCfg.autoSendOnSchedule ? "checked" : ""} class="mt-0.5 rounded border-slate-300 text-parliament-900" />
              <span>Aktifkan pengiriman WA otomatis saat membuat <strong>Jadwal Liputan baru</strong></span>
            </label>
            <div class="pl-6 space-y-1.5">
              <label class="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                <input id="wa-auto-personal" name="autoSendPersonal" type="checkbox" ${gowaCfg.autoSendPersonal !== false ? "checked" : ""} class="mt-0.5 rounded border-slate-300 text-parliament-900" />
                <span>Kirim ke <strong>Chat Pribadi Peliput</strong> yang ditugaskan (nomor diambil dari Tim Peliput)</span>
              </label>
              <label class="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                <input id="wa-auto-group" name="autoSendGroup" type="checkbox" ${gowaCfg.autoSendGroup !== false ? "checked" : ""} class="mt-0.5 rounded border-slate-300 text-parliament-900" />
                <span>Kirim juga ke <strong>Grup WA Default</strong> jika terisi</span>
              </label>
            </div>
            <label class="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input id="gowa-auto-publish" name="autoBroadcastOnPublish" type="checkbox" ${gowaCfg.autoBroadcastOnPublish ? "checked" : ""} class="mt-0.5 rounded border-slate-300 text-parliament-900" />
              <span>Siarkan otomatis <strong>foto + judul + tautan Portal Publik</strong> ke Grup WA saat berita dipublikasikan</span>
            </label>
          </div>

          <div id="gowa-webhook-box" class="${gowaCfg.provider !== "gowa" ? "hidden " : ""}rounded-md border border-slate-200 bg-[#FAF8F4] p-3.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <div class="text-xs font-bold text-[#0B1F3A]">Bot WhatsApp 2-Arah (GOWA)</div>
                ${renderInfoHint("URL Webhook menerima balasan peliput dari WA (SIAP/OTW/SELESAI/KENDALA) untuk langsung mengupdate status liputan di dashboard.", "Cara kerja Bot WA 2-Arah")}
              </div>
              <button type="button" id="gowa-copy-webhook-btn" data-tip="Salin alamat endpoint webhook untuk ditempel di pengaturan server GOWA." class="text-xs font-semibold text-[#0B1F3A] hover:underline">Salin URL Webhook</button>
            </div>
            <div class="font-mono text-[11.5px] bg-white border border-slate-200 rounded px-2.5 py-1.5 text-slate-700 break-all" id="gowa-webhook-url-text">${esc(`${window.location.origin}/api/gowa-webhook`)}</div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <button type="button" id="gowa-test-btn" class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
              ${icon("activity", "w-3.5 h-3.5")}
              <span id="gowa-test-btn-label">Uji Koneksi ${esc(getWaProviderLabel(gowaCfg))}</span>
            </button>
            <button type="submit" class="btn-primary text-xs py-2 px-4 min-h-[36px]">
              ${icon("check", "w-3.5 h-3.5")}
              <span>Simpan Konfigurasi WA</span>
            </button>
          </div>
        </form>

        <section class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-sm font-bold text-slate-900">Sesi Akun Admin</h2>
            <p class="text-xs text-slate-600 mt-0.5 truncate">
              Masuk sebagai: <strong class="text-slate-900">${esc(cloud.operatorEmail || "-")}</strong>
            </p>
          </div>
          <button type="button" id="btn-page-logout" class="btn-secondary text-xs text-red-700 border-red-300 hover:bg-red-50 shrink-0">
            ${icon("logOut", "w-3.5 h-3.5")}
            <span>Keluar Sesi</span>
          </button>
        </section>
      </div>
    `;

    dom.main.querySelector("#org-settings-back")?.addEventListener("click", () => {
      requestLeaveForm(() => navigate(state.pengaturan.returnView || "dashboard"));
    });

    dom.main.querySelector("#btn-upload-logo")?.addEventListener("click", () => {
      dom.logoFileInput.value = "";
      dom.logoFileInput.click();
    });

    dom.main.querySelector("#btn-remove-logo")?.addEventListener("click", () => {
      const prevPath = store.getBranding().logoPath;
      if (prevPath) store.removeDewanPhoto(prevPath).catch(() => {});
      store.updateBranding({ logoDataUrl: "", logoUrl: "", logoPath: "" });
      setInlineNotice("Logo khusus dihapus, kembali menggunakan lambang bawaan DPRD.", { tone: "info", autoHideMs: 3000 });
      renderOrgSettingsPageView();
    });

    const orgForm = dom.main.querySelector("#org-branding-form");
    bindLiveErrorClear(orgForm);
    orgForm?.addEventListener("input", () => { state.dirtyForm = true; });
    orgForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const offlineErr = validateOnlineForAction("menyimpan pengaturan instansi");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4500 });
        return;
      }
      const fd = new FormData(e.currentTarget);
      const orgName = sanitizePlainInput(fd.get("orgName"));
      const roleLabel = sanitizePlainInput(fd.get("roleLabel"));
      const publicPortalUrl = sanitizePlainInput(fd.get("publicPortalUrl"));
      const ok = applyValidationErrors(orgForm, {
        "#org-name-input": validateMeaningfulText(orgName, "Nama instansi", { min: 2, max: 120 }),
        "#org-role-input": validateMeaningfulText(roleLabel, "Divisi / keterangan", { min: 2, max: 120 }),
        "#org-portal-url-input": validateOptionalUrl(publicPortalUrl, "URL Portal Publik", { max: 500 })
      });
      if (!ok) return;
      state.dirtyForm = false;
      store.updateBranding({ orgName, roleLabel, publicPortalUrl });
      flashButtonLabel(orgForm.querySelector('button[type="submit"]'), "Tersimpan");
      setInlineNotice("Pengaturan identitas instansi & URL Portal Publik berhasil disimpan.", { tone: "success", autoHideMs: 3200 });
    });

    dom.main.querySelector("#page-export-json")?.addEventListener("click", (e) => {
      const payload = store.exportBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const filename = `cadangan-humas-dprd-${toISODate(new Date())}.json`;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flashButtonLabel(e.currentTarget, "Terunduh");
      setInlineNotice(`Cadangan data berhasil diunduh (${filename}).`, { tone: "success", autoHideMs: 3200 });
    });

    const importFileInput = dom.main.querySelector("#page-import-json-file");
    const importPreviewEl = dom.main.querySelector("#backup-import-preview");
    const backupStatusEl = dom.main.querySelector("#backup-inline-status");
    let pendingBackup = null;

    const showBackupStatus = (msg, tone = "info") => {
      if (!backupStatusEl) return;
      if (!msg) {
        backupStatusEl.classList.add("hidden");
        backupStatusEl.textContent = "";
        return;
      }
      const cls = tone === "error"
        ? "bg-red-50 border-red-300 text-red-900"
        : tone === "success"
          ? "bg-emerald-50 border-emerald-300 text-emerald-900"
          : "bg-amber-50 border-amber-300 text-amber-900";
      backupStatusEl.className = `rounded-md border px-3.5 py-2.5 text-xs font-medium ${cls}`;
      backupStatusEl.textContent = msg;
    };

    dom.main.querySelector("#page-import-json")?.addEventListener("click", () => {
      const offlineErr = validateOnlineForAction("memulihkan cadangan data ke server");
      if (offlineErr) {
        showBackupStatus(offlineErr, "warning");
        return;
      }
      if (importFileInput) {
        importFileInput.value = "";
        importFileInput.click();
      }
    });

    importFileInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      showBackupStatus("");
      if (!/\.json$/i.test(file.name) && file.type && !file.type.includes("json")) {
        showBackupStatus("Berkas harus berformat .json hasil ekspor cadangan.", "error");
        return;
      }
      try {
        const text = await file.text();
        const parsed = store.parseBackupPayload(text);
        if (!parsed.ok) {
          pendingBackup = null;
          importPreviewEl?.classList.add("hidden");
          showBackupStatus(parsed.error, "error");
          return;
        }
        pendingBackup = parsed;
        if (importPreviewEl) {
          importPreviewEl.innerHTML = `
            <div class="text-xs text-parliament-900 space-y-1">
              <div class="font-bold">Konfirmasi Pemulihan Cadangan: ${esc(file.name)}</div>
              <p class="text-slate-700">
                Terbaca <strong>${parsed.counts.items}</strong> jadwal/berita, <strong>${parsed.counts.peliput}</strong> peliput, <strong>${parsed.counts.dewan}</strong> anggota dewan, dan <strong>${parsed.counts.rapat}</strong> agenda rapat. Data akan digabung aman berdasarkan ID (data lain yang sudah ada tidak terhapus).
              </p>
            </div>
            <div class="flex flex-wrap items-center justify-end gap-2">
              <button type="button" id="backup-import-cancel" class="btn-secondary text-xs py-1.5 px-3 min-h-[32px]">Batal</button>
              <button type="button" id="backup-import-apply" class="btn-primary text-xs py-1.5 px-3.5 min-h-[32px]">Terapkan Pemulihan</button>
            </div>
          `;
          importPreviewEl.classList.remove("hidden");
          importPreviewEl.querySelector("#backup-import-cancel")?.addEventListener("click", () => {
            pendingBackup = null;
            importPreviewEl.classList.add("hidden");
          });
          importPreviewEl.querySelector("#backup-import-apply")?.addEventListener("click", async (ev) => {
            if (!pendingBackup) return;
            const applyBtn = ev.currentTarget;
            applyBtn.disabled = true;
            applyBtn.textContent = "Memulihkan...";
            const res = await store.restoreBackupPayload(pendingBackup.data);
            pendingBackup = null;
            importPreviewEl.classList.add("hidden");
            if (res.ok) {
              store.logActivity({
                aksi: "restore_backup",
                modul: "Cadangan Data",
                targetLabel: file.name,
                detail: `Pemulihan ${res.restored.items} berita/jadwal, ${res.restored.dewan} dewan, ${res.restored.rapat} rapat`
              });
              showBackupStatus(
                `Pemulihan selesai (${res.restored.items} berita/jadwal, ${res.restored.peliput} peliput, ${res.restored.dewan} dewan, ${res.restored.rapat} rapat).`,
                "success"
              );
            } else {
              showBackupStatus(
                `Pemulihan selesai sebagian (${res.failed} dokumen gagal sinkron ke server). Periksa koneksi lalu coba lagi.`,
                "warning"
              );
            }
          });
        }
      } catch {
        showBackupStatus("Gagal membaca berkas cadangan JSON.", "error");
      }
    });

    const gowaForm = dom.main.querySelector("#gowa-settings-form");
    const waProviderSel = dom.main.querySelector("#wa-provider-select");
    const fonnteTokenWrap = dom.main.querySelector("#fonnte-token-wrap");
    const gowaModeWrap = dom.main.querySelector("#gowa-mode-wrap");
    const gowaDeviceWrap = dom.main.querySelector("#gowa-device-wrap");
    const gowaModeSel = dom.main.querySelector("#gowa-mode");
    const gowaDirectUrlWrap = dom.main.querySelector("#gowa-direct-url-wrap");
    const gowaDirectAuthWrap = dom.main.querySelector("#gowa-direct-auth-wrap");
    const gowaWebhookBox = dom.main.querySelector("#gowa-webhook-box");
    const gowaTestBtnLabel = dom.main.querySelector("#gowa-test-btn-label");
    const gowaStatusEl = dom.main.querySelector("#gowa-settings-status");
    const gowaGroupsSel = dom.main.querySelector("#gowa-groups-select");
    const gowaGroupJidInput = dom.main.querySelector("#gowa-group-jid");
    const gowaGroupNameInput = dom.main.querySelector("#gowa-group-name");

    const showGowaSettingsStatus = (msg, tone = "info") => {
      if (!gowaStatusEl) return;
      if (!msg) {
        gowaStatusEl.classList.add("hidden");
        gowaStatusEl.textContent = "";
        return;
      }
      const cls = tone === "error"
        ? "bg-red-50 border-red-300 text-red-900"
        : tone === "success"
          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
          : "bg-amber-50 border-amber-300 text-amber-900";
      gowaStatusEl.className = `rounded-md border px-3.5 py-2.5 text-xs font-medium ${cls}`;
      gowaStatusEl.textContent = msg;
    };

    const readGowaFormValues = () => ({
      enabled: Boolean(gowaForm?.querySelector("#gowa-enabled")?.checked),
      provider: waProviderSel?.value === "gowa" ? "gowa" : "fonnte",
      fonnteToken: String(gowaForm?.querySelector("#fonnte-token-input")?.value || "").trim(),
      mode: gowaModeSel?.value === "proxy" ? "proxy" : "direct",
      proxyUrl: "/api/gowa",
      baseUrl: sanitizePlainInput(gowaForm?.querySelector("#gowa-base-url")?.value).replace(/\/+$/g, ""),
      basicAuth: String(gowaForm?.querySelector("#gowa-basic-auth")?.value || "").trim(),
      deviceId: sanitizePlainInput(gowaForm?.querySelector("#gowa-device-id")?.value),
      defaultGroupJid: sanitizePlainInput(gowaGroupJidInput?.value),
      defaultGroupName: sanitizePlainInput(gowaGroupNameInput?.value),
      autoSendOnSchedule: Boolean(gowaForm?.querySelector("#gowa-auto-schedule")?.checked),
      autoSendPersonal: Boolean(gowaForm?.querySelector("#wa-auto-personal")?.checked),
      autoSendGroup: Boolean(gowaForm?.querySelector("#wa-auto-group")?.checked),
      autoBroadcastOnPublish: Boolean(gowaForm?.querySelector("#gowa-auto-publish")?.checked)
    });

    const syncWaProviderFields = () => {
      const isGowa = waProviderSel?.value === "gowa";
      const isProxy = gowaModeSel?.value === "proxy";
      fonnteTokenWrap?.classList.toggle("hidden", isGowa);
      gowaModeWrap?.classList.toggle("hidden", !isGowa);
      gowaDeviceWrap?.classList.toggle("hidden", !isGowa);
      gowaDirectUrlWrap?.classList.toggle("hidden", !isGowa || isProxy);
      gowaDirectAuthWrap?.classList.toggle("hidden", !isGowa || isProxy);
      gowaWebhookBox?.classList.toggle("hidden", !isGowa);
      if (gowaTestBtnLabel) {
        gowaTestBtnLabel.textContent = `Uji Koneksi ${isGowa ? "GOWA" : "Fonnte"}`;
      }
    };

    waProviderSel?.addEventListener("change", syncWaProviderFields);
    gowaModeSel?.addEventListener("change", syncWaProviderFields);

    gowaGroupsSel?.addEventListener("change", () => {
      const opt = gowaGroupsSel.selectedOptions?.[0];
      if (!opt || !opt.value) return;
      if (gowaGroupJidInput) gowaGroupJidInput.value = opt.value;
      if (gowaGroupNameInput) gowaGroupNameInput.value = opt.getAttribute("data-group-name") || "";
    });

    dom.main.querySelector("#gowa-copy-webhook-btn")?.addEventListener("click", async (ev) => {
      const url = `${window.location.origin}/api/gowa-webhook`;
      if (await copyTextToClipboard(url)) {
        flashButtonLabel(ev.currentTarget, "Tersalin");
        setInlineNotice("URL Webhook GOWA berhasil disalin ke papan klip.", { tone: "success", autoHideMs: 2800 });
      }
    });

    dom.main.querySelector("#gowa-test-btn")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const cfgNow = readGowaFormValues();
      const prov = getWaProviderLabel(cfgNow);
      btn.disabled = true;
      showGowaSettingsStatus(`Menguji koneksi ${prov}...`, "info");
      try {
        const authToken = await store.getOperatorAuthToken();
        const res = await testGowaConnection(cfgNow, authToken);
        const count = res.devices.length;
        const first = res.devices[0];
        const firstName = first?.name || first?.device || first?.jid || "";
        const quotaInfo = first?.quota !== undefined && first?.quota !== "" ? ` · Sisa kuota: ${first.quota}` : "";
        showGowaSettingsStatus(
          count > 0
            ? `Terhubung ke ${prov} (${firstName || `${count} perangkat aktif`}${quotaInfo}).`
            : `${prov} merespons, tetapi perangkat WhatsApp belum tersambung (pindai QR terlebih dahulu).`,
          count > 0 ? "success" : "info"
        );
      } catch (err) {
        showGowaSettingsStatus(err?.message || `Gagal terhubung ke ${prov}.`, "error");
      } finally {
        btn.disabled = false;
      }
    });

    dom.main.querySelector("#gowa-fetch-groups-btn")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const cfgNow = readGowaFormValues();
      const prov = getWaProviderLabel(cfgNow);
      btn.disabled = true;
      showGowaSettingsStatus(`Mengambil daftar grup WhatsApp dari ${prov}...`, "info");
      try {
        const authToken = await store.getOperatorAuthToken();
        const groups = await fetchGowaGroups(cfgNow, authToken);
        if (!groups.length) {
          showGowaSettingsStatus(`Tidak ditemukan grup WhatsApp pada perangkat ${prov} yang terhubung.`, "info");
          return;
        }
        if (gowaGroupsSel) {
          gowaGroupsSel.innerHTML = [
            `<option value="">Pilih Grup WA Tim Humas (${groups.length} grup ditemukan)...</option>`,
            ...groups.map((g) => `<option value="${esc(g.jid)}" data-group-name="${esc(g.name)}">${esc(g.name)}${g.participantCount ? ` (${g.participantCount} anggota)` : ""} — ${esc(g.jid)}</option>`)
          ].join("");
          gowaGroupsSel.classList.remove("hidden");
        }
        showGowaSettingsStatus(`Berhasil memuat ${groups.length} grup WhatsApp. Pilih grup pada dropdown di bawah.`, "success");
      } catch (err) {
        showGowaSettingsStatus(err?.message || `Gagal memuat grup WhatsApp dari ${prov}.`, "error");
      } finally {
        btn.disabled = false;
      }
    });

    gowaForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const cfgNow = readGowaFormValues();
      const prov = getWaProviderLabel(cfgNow);
      if (cfgNow.enabled && cfgNow.provider === "fonnte" && cfgNow.fonnteToken.length < 8) {
        showGowaSettingsStatus("Masukkan Token Perangkat Fonnte terlebih dahulu sebelum mengaktifkan otomatisasi WA.", "error");
        return;
      }
      if (cfgNow.enabled && cfgNow.provider === "gowa" && cfgNow.mode === "direct" && !/^https?:\/\/[^\s]+$/i.test(cfgNow.baseUrl)) {
        showGowaSettingsStatus("Masukkan URL server GOWA yang valid (diawali http:// atau https://).", "error");
        return;
      }
      if (cfgNow.defaultGroupJid && !normalizeGowaTarget(cfgNow.defaultGroupJid)) {
        showGowaSettingsStatus("Format ID grup default tidak valid (contoh: 120363040656010581@g.us).", "error");
        return;
      }
      saveGowaConfig(cfgNow);
      showGowaSettingsStatus(`Konfigurasi WhatsApp (${prov}) berhasil disimpan pada perangkat admin ini.`, "success");
      setInlineNotice(`Konfigurasi otomatisasi WhatsApp (${prov}) berhasil disimpan.`, { tone: "success", autoHideMs: 3200 });
      flashButtonLabel(gowaForm.querySelector('button[type="submit"]'), "Tersimpan");
    });

    dom.main.querySelector("#btn-page-logout")?.addEventListener("click", async () => {
      await store.signOutFirebaseOperator();
    });
  }


  return {
    openScheduleFormPage,
    renderScheduleFormPageView,
    openDetailPage,
    renderDetailPageView,
    openWhatsAppPage,
    renderWhatsAppPageView,
    openOrgSettingsPage,
    renderOrgSettingsPageView
  };
}
