import {
  icon, esc, formatDateShort, buildWhatsAppMessage, findScheduleConflicts
} from "../utils.js";
import {
  bindLiveErrorClear, clearFieldError, setFieldError, applyValidationErrors,
  sanitizePlainInput, validateMeaningfulText, validateOptionalText, validateOptionalIndoPhone,
  validateDateISO, validateTime24h, validateOnlineForAction
} from "../validation.js";
import { CONSTANTS } from "../store.js";
import { getGowaConfig, isGowaReady, getWaProviderLabel, sendGowaText } from "../gowa.js";
import { renderParticipantScopeHtml, bindParticipantScopePicker } from "./participant-scope.js";

const { toISODate } = CONSTANTS;

export function createJadwalFormView(ctx) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const openOrgSettingsPage = (...a) => ctx.openOrgSettingsPage(...a);
  const openDewanAttendance = (...a) => ctx.openDewanAttendance?.(...a);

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
    const linkedRapat = existing ? store.findLinkedRapatForItem(existing) : null;
    const todayISO = toISODate(new Date());
    const peliputList = store.getPeliput();
    const categorySuggestions = store.getCategorySuggestions();
    const dresscodeSuggestions = store.getDresscodeSuggestions();
    const jenisRapatOptions = store.getJenisRapatOptions();

    const formValues = existing || {
      judul: "",
      kategori: "",
      tanggal: state.jadwalForm.prefillDate || todayISO,
      waktu: "09:00",
      lokasi: "",
      pic: peliputList[0]?.nama || "",
      dresscode: "",
      catatan: "",
      tampilPublik: true,
      status: "Terjadwal"
    };

    const initialEnableAttendance = isEdit ? Boolean(linkedRapat) : true;
    const initialJenisRapat = linkedRapat?.jenisRapat || formValues.kategori || jenisRapatOptions[0] || "Rapat Paripurna";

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
            </div>
          </div>
          ${linkedRapat ? `
            <button type="button" id="schedule-open-attendance-btn" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px]">
              ${icon("userCheck", "w-3.5 h-3.5")}
              <span>Buka Daftar Hadir</span>
            </button>
          ` : ""}
        </div>

        <form id="schedule-page-form" novalidate class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="p-5 sm:p-6 space-y-4">
            <div data-field-group>
              <label for="fld-judul" class="field-label">Judul Kegiatan / Agenda <span class="text-red-600">*</span></label>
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
                <label for="fld-lokasi" class="field-label">Lokasi Kegiatan <span class="text-red-600">*</span></label>
                <input id="fld-lokasi" name="lokasi" class="field-input" value="${esc(formValues.lokasi)}" placeholder="Ruang Rapat Paripurna Lt. 2" />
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
                  <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input id="quick-peliput-nama" type="text" class="sm:col-span-6 field-input min-h-[34px] py-1 text-xs" placeholder="Nama peliput..." />
                    <input id="quick-peliput-nowa" type="tel" maxlength="30" class="sm:col-span-4 field-input min-h-[34px] py-1 text-xs tabular-nums" placeholder="No. WA (08...)" />
                    <button type="button" id="quick-peliput-save" class="sm:col-span-2 btn-primary text-xs py-1.5 px-3 min-h-[34px] shrink-0">Simpan</button>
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
            </div>

            <div>
              <label for="fld-catatan" class="field-label">Catatan Penugasan</label>
              <textarea id="fld-catatan" name="catatan" rows="3" class="field-input" placeholder="Catatan lapangan atau keterangan tambahan...">${esc(formValues.catatan)}</textarea>
            </div>

            <div class="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div class="flex items-center justify-between gap-3">
                <label for="fld-enable-attendance" class="text-xs font-semibold text-slate-900 cursor-pointer">
                  Aktifkan Daftar Hadir Dewan untuk agenda ini
                </label>
                <input
                  id="fld-enable-attendance"
                  name="enableAttendance"
                  type="checkbox"
                  ${initialEnableAttendance ? "checked" : ""}
                  class="h-4 w-4 rounded border-slate-300 text-[#0F2942] focus:ring-[#0F2942] shrink-0 cursor-pointer"
                />
              </div>

              <div id="fld-jenis-rapat-wrap" class="${initialEnableAttendance ? "" : "hidden "}space-y-3 pt-2 border-t border-slate-200">
                <div>
                  <label for="fld-jenis-rapat" class="field-label">Jenis Rapat (Daftar Hadir)</label>
                  <select id="fld-jenis-rapat" name="jenisRapat" class="field-input bg-white">
                    ${jenisRapatOptions.map((opt) => `<option value="${esc(opt)}" ${opt === initialJenisRapat ? "selected" : ""}>${esc(opt)}</option>`).join("")}
                    ${!jenisRapatOptions.includes(initialJenisRapat) ? `<option value="${esc(initialJenisRapat)}" selected>${esc(initialJenisRapat)}</option>` : ""}
                  </select>
                </div>
                ${linkedRapat ? `
                  <div class="rounded-md bg-white border border-slate-200 px-3 py-2 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                    <span>Daftar hadir sudah aktif dengan <strong class="text-slate-900 tabular-nums">${store.getAttendanceSummary(linkedRapat.id).total} peserta</strong>.</span>
                    <button type="button" id="schedule-inline-open-att" class="font-semibold text-[#0F2942] hover:underline">Kelola Peserta &rarr;</button>
                  </div>
                ` : renderParticipantScopeHtml({ prefix: "jadwal", store, initialJenisRapat })}
              </div>
            </div>

            <div class="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between gap-3">
              <label for="fld-tampil-publik" class="text-xs font-semibold text-slate-900 cursor-pointer">
                Tampilkan di Portal Publik
              </label>
              <input
                id="fld-tampil-publik"
                name="tampilPublik"
                type="checkbox"
                ${formValues.tampilPublik !== false ? "checked" : ""}
                class="h-4 w-4 rounded border-slate-300 text-[#0F2942] focus:ring-[#0F2942] shrink-0 cursor-pointer"
              />
            </div>

            ${!isEdit ? (() => {
              const waCfg = getGowaConfig();
              const waReady = isGowaReady(waCfg);
              const initialPic = store.findPeliputByName(formValues.pic);
              if (!waReady) return "";
              return `
                <div class="rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-3 space-y-2">
                  <div class="text-xs font-bold text-emerald-950">Kirim Otomatis via WhatsApp</div>
                  <label class="flex items-start gap-2.5 text-xs text-emerald-950 cursor-pointer">
                    <input id="fld-wa-send-personal" name="waAutoPersonal" type="checkbox" ${waCfg.autoSendOnSchedule && waCfg.autoSendPersonal ? "checked" : ""} class="mt-0.5 rounded border-emerald-400 text-emerald-700 focus:ring-emerald-700" />
                    <span id="fld-wa-personal-label">
                      Chat pribadi peliput${initialPic?.noWa ? ` (${esc(initialPic.nama)})` : ""}
                    </span>
                  </label>
                  ${waCfg.defaultGroupJid ? `
                    <label class="flex items-start gap-2.5 text-xs text-emerald-950 cursor-pointer">
                      <input id="fld-wa-send-group" name="waAutoGroup" type="checkbox" ${waCfg.autoSendOnSchedule && waCfg.autoSendGroup ? "checked" : ""} class="mt-0.5 rounded border-emerald-400 text-emerald-700 focus:ring-emerald-700" />
                      <span>Grup WA (${esc(waCfg.defaultGroupName || waCfg.defaultGroupJid)})</span>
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
    dom.main.querySelector("#schedule-open-attendance-btn")?.addEventListener("click", () => {
      if (linkedRapat) requestLeaveForm(() => openDewanAttendance(linkedRapat.id));
    });
    dom.main.querySelector("#schedule-inline-open-att")?.addEventListener("click", () => {
      if (linkedRapat) requestLeaveForm(() => openDewanAttendance(linkedRapat.id));
    });

    const formEl = dom.main.querySelector("#schedule-page-form");
    const enableAttCheck = dom.main.querySelector("#fld-enable-attendance");
    const jenisRapatWrap = dom.main.querySelector("#fld-jenis-rapat-wrap");
    const jenisRapatSelect = dom.main.querySelector("#fld-jenis-rapat");
    const scopePicker = !linkedRapat
      ? bindParticipantScopePicker({ rootEl: formEl, prefix: "jadwal", store, jenisSelectEl: jenisRapatSelect })
      : null;
    const picSelect = dom.main.querySelector("#fld-pic");
    const tanggalInput = dom.main.querySelector("#fld-tanggal");
    const waktuInput = dom.main.querySelector("#fld-waktu");
    const conflictAlertEl = dom.main.querySelector("#schedule-conflict-alert");
    const quickBox = dom.main.querySelector("#quick-peliput-box");
    const quickInput = dom.main.querySelector("#quick-peliput-nama");
    const quickWaInput = dom.main.querySelector("#quick-peliput-nowa");
    const quickSaveBtn = dom.main.querySelector("#quick-peliput-save");

    enableAttCheck?.addEventListener("change", () => {
      jenisRapatWrap?.classList.toggle("hidden", !enableAttCheck.checked);
    });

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
      const noWa = sanitizePlainInput(quickWaInput?.value);
      const err = validateMeaningfulText(nama, "Nama peliput", { min: 2, max: 150 });
      if (err) {
        setFieldError(quickInput, err);
        quickInput.focus();
        return;
      }
      const waErr = validateOptionalIndoPhone(noWa, "Nomor WhatsApp");
      if (waErr) {
        setFieldError(quickWaInput, waErr);
        quickWaInput?.focus();
        return;
      }
      clearFieldError(quickInput);
      clearFieldError(quickWaInput);
      const existingPel = store.findPeliputByName(nama);
      if (existingPel) {
        if (noWa && !existingPel.noWa) {
          store.updatePeliput(existingPel.id, { noWa });
        }
        picSelect.value = existingPel.nama;
        quickBox.classList.add("hidden");
        quickInput.value = "";
        if (quickWaInput) quickWaInput.value = "";
        syncWaPersonalLabel();
        checkScheduleConflict();
        return;
      }
      store.addPeliput({ nama, peran: "Tim Peliput Humas", noWa });
      picSelect.innerHTML = buildPicOptionsHtml(nama);
      picSelect.value = nama;
      quickInput.value = "";
      if (quickWaInput) quickWaInput.value = "";
      quickBox.classList.add("hidden");
      syncWaPersonalLabel();
      checkScheduleConflict();
      setInlineNotice(`Peliput "${nama}" ditambahkan dan langsung dipilih.`, { tone: "success", autoHideMs: 2800 });
    };

    quickSaveBtn?.addEventListener("click", submitQuickPeliput);
    [quickInput, quickWaInput].forEach((inp) => {
      inp?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submitQuickPeliput();
        }
      });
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
      const payload = {
        judul: sanitizePlainInput(fd.get("judul")),
        kategori: sanitizePlainInput(fd.get("kategori")),
        status: "Terjadwal",
        tanggal: sanitizePlainInput(fd.get("tanggal")),
        waktu: sanitizePlainInput(fd.get("waktu")),
        lokasi: sanitizePlainInput(fd.get("lokasi")),
        pic: sanitizePlainInput(fd.get("pic")),
        dresscode: sanitizePlainInput(fd.get("dresscode")),
        driveLink: "",
        catatan: sanitizePlainInput(fd.get("catatan")),
        tampilPublik: Boolean(formEl.querySelector("#fld-tampil-publik")?.checked)
      };

      const wantsAttendance = Boolean(enableAttCheck?.checked);
      const jenisRapatVal = sanitizePlainInput(fd.get("jenisRapat")) || payload.kategori || "Rapat Paripurna";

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

          if (wantsAttendance) {
            if (linkedRapat) {
              store.updateRapat(linkedRapat.id, {
                judul: payload.judul,
                jenisRapat: jenisRapatVal,
                tanggal: payload.tanggal,
                waktu: payload.waktu,
                lokasi: payload.lokasi
              });
            } else {
              store.addRapat({
                id: existing.id,
                judul: payload.judul,
                jenisRapat: jenisRapatVal,
                tanggal: payload.tanggal,
                waktu: payload.waktu,
                lokasi: payload.lokasi,
                autoPopulate: true,
                participantScope: scopePicker?.getSelectedScope()
              });
            }
            await store.waitForLastSync();
          }

          setInlineNotice(`Perubahan jadwal "${payload.judul}" berhasil disimpan.`, { tone: "success", autoHideMs: 3200 });
          goBack(true);
        } else {
          const added = store.addItem(payload);
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;

          let attNote = "";
          if (wantsAttendance && added) {
            const createdRapat = store.addRapat({
              id: added.id,
              judul: payload.judul,
              jenisRapat: jenisRapatVal,
              tanggal: payload.tanggal,
              waktu: payload.waktu,
              lokasi: payload.lokasi,
              autoPopulate: true,
              participantScope: scopePicker?.getSelectedScope()
            });
            await store.waitForLastSync();
            if (createdRapat) {
              attNote = ` & daftar hadir dewan aktif (${createdRapat.populatedCount || 0} anggota)`;
            }
          }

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
              const firstErr = sent.find((r) => r.status === "rejected")?.reason?.message || "";
              setInlineNotice(
                okCount > 0
                  ? `Jadwal tersimpan${attNote} & WA terkirim otomatis (${okLabels.join(" & ")}).`
                  : `Jadwal tersimpan${attNote}, tetapi WA otomatis gagal: ${firstErr || `periksa koneksi ${providerName} di Pengaturan.`}`,
                { tone: okCount > 0 ? "success" : "warning", autoHideMs: 6500 }
              );
              sentWaFeedback = true;
            } else if (wantsPersonal && !matchedPic?.noWa) {
              setInlineNotice(
                `Jadwal tersimpan${attNote}. Nomor WA untuk "${added.pic}" belum diisi di Tim Peliput.`,
                { tone: "warning", autoHideMs: 5200 }
              );
              sentWaFeedback = true;
            }
          }
          if (!sentWaFeedback) {
            setInlineNotice(`Jadwal "${payload.judul}" berhasil ditambahkan${attNote}.`, { tone: "success", autoHideMs: 3600 });
          }
          goBack(true);
        }
      } finally {
        isSubmittingSchedule = false;
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  return { openScheduleFormPage, renderScheduleFormPageView };
}
