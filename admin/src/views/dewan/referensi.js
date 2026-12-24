import { filterAndRankByQuery } from "../../fuzzy.js";
import { icon, esc } from "../../utils.js";
import {
  bindLiveErrorClear,
  applyValidationErrors,
  sanitizePlainInput,
  validateMeaningfulText,
  validateOnlineForAction
} from "../../validation.js";

export const DEWAN_REF_CONFIG = [
  { type: "komisi", title: "Daftar Komisi / Pimpinan", label: "Komisi", placeholder: "Nama komisi / alat kelengkapan" },
  { type: "fraksi", title: "Daftar Fraksi", label: "Fraksi", placeholder: "Nama fraksi" },
  { type: "dapil", title: "Daftar Dapil", label: "Dapil", placeholder: "Nama daerah pemilihan" },
  { type: "jabatan", title: "Daftar Jabatan", label: "Jabatan", placeholder: "Nama jabatan kedewanan" }
];

export function createDewanReferensiModule(ctx, deps) {
  const { store, state } = ctx;
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildDewanReferensiSuggestions = (...a) => ctx.buildDewanReferensiSuggestions(...a);

  const renderDewanView = (...a) => deps.renderDewanView(...a);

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

  return {
    renderDewanReferensiTab,
    renderDewanReferensiCardsOnly
  };
}
