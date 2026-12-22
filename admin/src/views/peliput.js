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
  clearFormErrors,
  setFieldError,
  applyValidationErrors,
  sanitizePlainInput,
  validateMeaningfulText,
  validateOptionalIndoPhone,
  validateOnlineForAction
} from "../validation.js";
import { CONSTANTS } from "../store.js";
import { filterAndRankByQuery } from "../fuzzy.js";

const { STAGES, toISODate, getMondayOfWeek, addDays } = CONSTANTS;

export function createPeliputViews(ctx) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildPeliputSuggestions = (...a) => ctx.buildPeliputSuggestions(...a);

  function renderPeliputView() {
    const peliputList = store.getPeliput();
    const editing = state.peliput.editingId ? store.getPeliputById(state.peliput.editingId) : null;
    if (state.peliput.editingId && !editing) state.peliput.editingId = null;

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Tim Peliput</h1>
            <p class="mt-0.5 text-xs text-slate-500">Daftar petugas dokumentasi &amp; penulis lapangan untuk penugasan jadwal liputan dan info WhatsApp.</p>
          </div>
          <button type="button" id="peliput-back-jadwal" class="btn-secondary shrink-0">
            ${icon("calendar", "w-4 h-4")}
            <span>Lihat Jadwal Liputan</span>
          </button>
        </div>

        <!-- Form Tambah / Edit Langsung di Halaman -->
        <section id="peliput-form-section" aria-label="Formulir Anggota Tim Peliput" class="scroll-mt-20 bg-white border border-slate-300 rounded-lg shadow-panel p-5">
          <div class="flex items-center justify-between gap-2 mb-4">
            <h2 class="text-base font-bold text-parliament-900">${editing ? `Ubah Data: ${esc(editing.nama)}` : "Tambah Anggota Peliput"}</h2>
            ${editing ? `<button type="button" id="peliput-cancel-edit" class="btn-ghost text-xs">Batal Ubah</button>` : ""}
          </div>

          <form id="peliput-page-form" novalidate class="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
            <div class="md:col-span-4" data-field-group>
              <label for="pel-nama" class="field-label">Nama Lengkap <span class="text-red-600">*</span></label>
              <input id="pel-nama" name="nama" maxlength="150" class="field-input" value="${esc(editing?.nama || "")}" placeholder="Nama lengkap peliput" />
            </div>
            <div class="md:col-span-4" data-field-group>
              <label for="pel-peran" class="field-label">Peran / Bidang Tugas</label>
              <input id="pel-peran" name="peran" maxlength="150" class="field-input" value="${esc(editing?.peran || "")}" placeholder="Fotografer, Videografer, atau Penulis" />
            </div>
            <div class="md:col-span-2" data-field-group>
              <label for="pel-nowa" class="field-label">Nomor WA</label>
              <input id="pel-nowa" name="noWa" type="tel" maxlength="30" class="field-input tabular-nums" value="${esc(editing?.noWa || "")}" placeholder="0812..." />
            </div>
            <div class="md:col-span-2 md:pt-6">
              <button type="submit" class="btn-primary w-full">
                ${editing ? icon("check", "w-4 h-4") : icon("userPlus", "w-4 h-4")}
                <span>${editing ? "Simpan" : "Tambah"}</span>
              </button>
            </div>
          </form>
        </section>

        <!-- Search & Registered Peliput List -->
        <section aria-label="Daftar Tim Peliput" class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="relative flex-1 max-w-md">
              ${icon("search", "w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
              <input
                id="peliput-search-input"
                type="text"
                value="${esc(state.peliput.search)}"
                placeholder="Cari nama, peran, atau nomor WA..."
                class="field-input pl-9"
              />
            </div>
            <span id="peliput-count-label" class="text-xs font-semibold text-slate-600 tabular-nums">${peliputList.length} anggota terdaftar</span>
          </div>

          <div id="peliput-list-body"></div>
        </section>
      </div>
    `;

    dom.main.querySelector("#peliput-back-jadwal")?.addEventListener("click", () => navigate("jadwal"));
    dom.main.querySelector("#peliput-cancel-edit")?.addEventListener("click", () => {
      state.peliput.editingId = null;
      renderPeliputView();
    });
    const peliputSearchEl = dom.main.querySelector("#peliput-search-input");
    peliputSearchEl?.addEventListener("input", (e) => {
      state.peliput.search = e.target.value;
      state.peliput.confirmDeleteId = null;
      renderPeliputListOnly();
    });
    if (peliputSearchEl) {
      attachSearchSuggestions(peliputSearchEl, {
        scopeLabel: "Saran Tim Peliput",
        getSuggestions: (q) => buildPeliputSuggestions(q),
        onSelect: (item) => {
          state.peliput.search = item.value;
          state.peliput.confirmDeleteId = null;
          renderPeliputListOnly();
        }
      });
    }

    const pelForm = dom.main.querySelector("#peliput-page-form");
    bindLiveErrorClear(pelForm);
    let isSubmittingPeliput = false;
    pelForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSubmittingPeliput) return;
      const offlineErr = validateOnlineForAction("menyimpan data tim peliput");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4500 });
        return;
      }
      const fd = new FormData(e.currentTarget);
      const payload = {
        nama: sanitizePlainInput(fd.get("nama")),
        peran: sanitizePlainInput(fd.get("peran")),
        noWa: sanitizePlainInput(fd.get("noWa"))
      };

      const allPeliput = store.getPeliput();
      const dup = allPeliput.find(
        (p) => p.nama.toLowerCase() === payload.nama.toLowerCase() && (!editing || p.id !== editing.id)
      );
      const normPhone = normalizeIndoPhone(payload.noWa);
      const dupPhone = normPhone
        ? allPeliput.find((p) => normalizeIndoPhone(p.noWa) === normPhone && (!editing || p.id !== editing.id))
        : null;

      const ok = applyValidationErrors(pelForm, {
        "#pel-nama": validateMeaningfulText(payload.nama, "Nama peliput", { min: 2, max: 150 })
          || (dup ? `Peliput "${payload.nama}" sudah terdaftar. Gunakan nama lain atau ubah data yang ada.` : ""),
        "#pel-peran": payload.peran ? validateMeaningfulText(payload.peran, "Peran / bidang tugas", { min: 2, max: 150 }) : "",
        "#pel-nowa": validateOptionalIndoPhone(payload.noWa, "Nomor WhatsApp")
          || (dupPhone ? `Nomor WhatsApp ini sudah terdaftar atas nama ${dupPhone.nama}.` : "")
      });
      if (!ok) return;

      const submitBtn = pelForm.querySelector('button[type="submit"]');
      isSubmittingPeliput = true;
      if (submitBtn) submitBtn.disabled = true;
      try {
        if (editing) {
          store.updatePeliput(editing.id, payload);
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;
          state.peliput.editingId = null;
          setInlineNotice(`Data peliput "${payload.nama}" berhasil diperbarui.`, { tone: "success", autoHideMs: 3000 });
        } else {
          store.addPeliput(payload);
          const syncRes = await store.waitForLastSync();
          if (!syncRes.ok) return;
          setInlineNotice(`Peliput "${payload.nama}" berhasil ditambahkan.`, { tone: "success", autoHideMs: 3000 });
        }
        renderPeliputView();
      } finally {
        isSubmittingPeliput = false;
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    renderPeliputListOnly();
  }

  function renderPeliputListOnly() {
    const body = document.getElementById("peliput-list-body");
    const countEl = document.getElementById("peliput-count-label");
    if (!body) return;

    const allPeliput = store.getPeliput();
    const allItems = store.getItems();
    const q = state.peliput.search.trim();
    const rows = q
      ? filterAndRankByQuery(allPeliput, q, (p) => ({
          primary: p.nama,
          secondary: `${p.peran} ${p.noWa}`
        }))
      : allPeliput;

    if (countEl) {
      countEl.textContent = q
        ? `${rows.length} dari ${allPeliput.length} anggota`
        : `${allPeliput.length} anggota terdaftar`;
    }

    if (rows.length === 0) {
      body.innerHTML = `
        <div class="p-8 text-center text-sm text-slate-600">
          ${q ? "Tidak ada anggota peliput yang cocok dengan pencarian." : "Belum ada anggota peliput. Tambahkan anggota melalui formulir di atas."}
        </div>
      `;
      return;
    }

    const renderActions = (p, activeScheduledCount = 0) => {
      if (state.peliput.confirmDeleteId === p.id) {
        return `
          <div class="inline-flex flex-wrap items-center justify-end gap-1.5">
            <span class="text-xs font-semibold text-red-700 mr-1">${
              activeScheduledCount > 0
                ? `Masih bertugas di ${activeScheduledCount} jadwal aktif. Tetap hapus?`
                : "Hapus peliput?"
            }</span>
            <button type="button" data-peliput-confirm-del="${esc(p.id)}" class="btn-danger">Ya, Hapus</button>
            <button type="button" data-peliput-cancel-del class="btn-secondary text-xs py-1.5 px-2.5 min-h-[34px]">Batal</button>
          </div>
        `;
      }
      return `
        <div class="inline-flex items-center gap-1.5">
          <button type="button" data-peliput-edit="${esc(p.id)}" class="btn-secondary text-xs py-1.5 px-2.5 min-h-[34px]">
            ${icon("pencil", "w-3.5 h-3.5")}
            <span>Edit</span>
          </button>
          <button type="button" data-peliput-ask-del="${esc(p.id)}" class="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 transition-colors">
            ${icon("trash", "w-3.5 h-3.5")}
            <span>Hapus</span>
          </button>
        </div>
      `;
    };

    body.innerHTML = `
      <div class="divide-y divide-slate-200">
        ${rows.map((p) => {
          const assignedCount = allItems.filter((it) => it.pic === p.nama).length;
          const activeScheduledCount = allItems.filter((it) => it.pic === p.nama && it.status === "Terjadwal").length;
          const isConfirming = state.peliput.confirmDeleteId === p.id;
          const isEditing = state.peliput.editingId === p.id;
          return `
            <div class="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isConfirming ? "bg-red-50/50" : isEditing ? "bg-parliament-50/60" : "hover:bg-slate-50/70"} transition-colors">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-semibold text-parliament-900">${esc(p.nama)}</span>
                  <span class="text-xs px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 tabular-nums">${assignedCount} agenda</span>
                </div>
                <div class="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-slate-600">
                  <span>${esc(p.peran)}</span>
                  ${p.noWa ? `<span class="inline-flex items-center gap-1 tabular-nums">${icon("phone", "w-3.5 h-3.5 text-slate-500")} ${esc(p.noWa)}</span>` : ""}
                </div>
              </div>
              <div class="shrink-0 self-end sm:self-center">
                ${renderActions(p, activeScheduledCount)}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    body.querySelectorAll("[data-peliput-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.peliput.editingId = btn.getAttribute("data-peliput-edit");
        state.peliput.confirmDeleteId = null;
        renderPeliputView();
        document.getElementById("peliput-form-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
        document.getElementById("pel-nama")?.focus({ preventScroll: true });
      });
    });

    body.querySelectorAll("[data-peliput-ask-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.peliput.confirmDeleteId = btn.getAttribute("data-peliput-ask-del");
        renderPeliputListOnly();
      });
    });

    body.querySelectorAll("[data-peliput-cancel-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.peliput.confirmDeleteId = null;
        renderPeliputListOnly();
      });
    });

    body.querySelectorAll("[data-peliput-confirm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-peliput-confirm-del");
        const target = store.getPeliputById(id);
        state.peliput.confirmDeleteId = null;
        if (state.peliput.editingId === id) state.peliput.editingId = null;
        store.deletePeliput(id);
        if (target) setInlineNotice(`Peliput "${target.nama}" telah dihapus dari daftar.`, { tone: "info", autoHideMs: 3000 });
      });
    });
  }

  

  return {
    renderPeliputView,
    renderPeliputListOnly
  };
}
