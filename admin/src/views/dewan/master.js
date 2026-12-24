import { buildDewanPhotoPath, compressPhotoFile } from "../../firebase.js";
import { filterAndRankByQuery } from "../../fuzzy.js";
import {
  ABSENSI_BADGE_STYLES,
  icon,
  esc,
  safeUrl,
  formatDateFull,
  formatDateShort,
  formatCheckInTime,
  getInitials
} from "../../utils.js";
import {
  bindLiveErrorClear,
  clearFieldError,
  setFieldError,
  applyValidationErrors,
  sanitizePlainInput,
  validateMeaningfulText,
  validatePhotoFileDeep,
  validateOnlineForAction
} from "../../validation.js";
import { renderDewanAvatar } from "./helpers.js";

export function createDewanMasterModule(ctx, deps) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const closeSearchSuggestions = (...a) => ctx.closeSearchSuggestions(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildDewanMasterSuggestions = (...a) => ctx.buildDewanMasterSuggestions(...a);

  const renderDewanView = (...a) => deps.renderDewanView(...a);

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
        <section id="dewan-master-form-section" aria-label="Formulir Data Anggota Dewan" class="scroll-mt-20 bg-white border border-slate-300 rounded-lg shadow-panel p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 class="text-base font-bold text-parliament-900">${editing ? `Ubah Data: ${esc(editing.nama)}` : "Tambah Anggota Dewan"}</h2>
            <div class="flex items-center gap-2">
              <button type="button" id="dewan-goto-referensi" class="btn-secondary text-xs py-1.5 px-3">Kelola Komisi, Fraksi, Dapil &amp; Jabatan</button>
              ${editing ? `<button type="button" id="dewan-cancel-edit" class="btn-ghost text-xs">Batal Ubah</button>` : ""}
            </div>
          </div>

          <form id="dewan-master-form" novalidate class="space-y-4">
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
    renderDewanMasterTab,
    renderDewanMasterListOnly,
    openDewanDetailPage,
    renderDewanDetailPageView
  };
}
