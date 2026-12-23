import { downloadPublicationPdfReport } from "../pdf.js";
import { filterAndRankByQuery } from "../fuzzy.js";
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
  findScheduleConflicts,
  renderInfoHint
} from "../utils.js";
import {
  bindLiveErrorClear,
  clearFormErrors,
  setFieldError,
  applyValidationErrors,
  sanitizePlainInput,
  validateEmail,
  validatePassword,
  validateMeaningfulText,
  validateDateISO,
  validateTime24h,
  validateOptionalUrl,
  validateOptionalIndoPhone,
  validatePhotoFile,
  validateOnlineForAction
} from "../validation.js";
import { CONSTANTS } from "../store.js";

const { STAGES, toISODate, getMondayOfWeek, addDays } = CONSTANTS;

export function createArsipLaporanViews(ctx) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const bindCommonItemButtons = (...a) => ctx.bindCommonItemButtons(...a);
  const openNewsComposer = (...a) => ctx.openNewsComposer(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildJadwalSuggestions = (...a) => ctx.buildJadwalSuggestions(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);

  function getFilteredArchiveItems() {
    const q = state.arsip.search.trim();
    const base = state.arsip.statusFilter === "Terjadwal"
      ? store.getItems().filter((it) => it.status === "Terjadwal")
      : state.arsip.statusFilter === "Semua"
        ? store.getItems()
        : store.getPublishedItems();

    const scoped = base.filter((item) => {
      if (state.arsip.category !== "Semua" && item.kategori.toLowerCase() !== state.arsip.category.toLowerCase()) return false;
      if (state.arsip.month !== "Semua") {
        const d = new Date(item.publishedAt || item.tanggal);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        if (key !== state.arsip.month) return false;
      }
      return true;
    });

    if (!q) return scoped;
    return filterAndRankByQuery(scoped, q, (item) => ({
      primary: item.judul,
      secondary: `${item.kategori} ${item.lokasi} ${item.pic} ${item.penulis || ""} ${item.editor || ""} ${item.publisher || ""} ${item.catatan}`
    }));
  }

  function renderArsip() {
    if (state.arsip.statusFilter !== "Publikasi" && state.arsip.statusFilter !== "Terjadwal" && state.arsip.statusFilter !== "Semua") {
      state.arsip.statusFilter = "Publikasi";
    }
    const published = store.getPublishedItems();
    const scheduled = store.getItems().filter((it) => it.status === "Terjadwal");
    const newsCats = store.getNewsCategories();
    const categories = store.getCategorySuggestions();
    state.arsip.category = ensureValidCategoryFilter(state.arsip.category, categories);
    const months = getAvailableMonths([...published, ...scheduled]);

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Berita &amp; Publikasi</h1>
            <p class="mt-0.5 text-xs text-slate-500">Kelola rubrik, sunting naskah, pratinjau, dan pantau artikel yang terbit di Portal Publik.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" id="arsip-toggle-cats" data-tip="Tambah, ubah, atau hapus daftar kategori rubrik berita yang tampil di Editor dan Portal Publik." class="btn-secondary ${state.arsip.showCategories ? "bg-parliament-50 border-parliament-900 text-parliament-900" : ""}">
              ${icon("grid", "w-4 h-4")}
              <span>Kategori Berita (${newsCats.length})</span>
            </button>
            <button type="button" id="arsip-new-news" data-tip="Buka editor untuk menulis dan memublikasikan berita kegiatan baru." class="btn-primary">
              ${icon("plus", "w-4 h-4")}
              <span>Tulis Berita Baru</span>
            </button>
            <button type="button" id="arsip-to-laporan" data-tip="Lihat analitik publikasi dan cetak laporan rekap PDF." class="btn-secondary">
              ${icon("fileText", "w-4 h-4")}
              <span>Laporan PDF</span>
            </button>
          </div>
        </div>

        ${state.arsip.showCategories ? `
          <section aria-label="Kelola Kategori Berita" class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden inline-bar-enter">
            <div class="px-4 py-3 border-b border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-sm font-semibold text-zinc-950">Kelola Kategori Berita</h2>
                <p class="text-xs text-slate-500">Kategori ini tampil sebagai pilihan rubrik di Editor Berita dan navigasi kategori Portal Publik.</p>
              </div>
              <button type="button" id="arsip-close-cats" class="btn-ghost text-xs py-1 px-2.5">Tutup</button>
            </div>
            <form id="arsip-add-cat-form" novalidate class="p-3.5 border-b border-slate-200 flex flex-wrap sm:flex-nowrap items-start gap-2">
              <div class="flex-1 min-w-0 w-full sm:w-auto" data-field-group>
                <label for="arsip-new-cat-input" class="sr-only">Nama kategori berita baru</label>
                <input id="arsip-new-cat-input" name="nama" type="text" maxlength="120" placeholder="Tambah kategori berita baru (mis. Reses, Audiensi, Bapemperda)..." class="field-input" />
              </div>
              <button type="submit" class="btn-primary shrink-0 px-3.5">
                ${icon("plus", "w-4 h-4")}
                <span>Tambah Kategori</span>
              </button>
            </form>
            <div class="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto overscroll-contain">
              ${newsCats.map((cat) => {
                const isEditing = state.arsip.editingCatId === cat.id;
                const isConfirmDel = state.arsip.confirmDeleteCatId === cat.id;
                if (isEditing) {
                  return `
                    <form data-cat-edit-form="${esc(cat.id)}" novalidate class="rounded-md border border-parliament-900 bg-parliament-50/50 p-2.5 space-y-2">
                      <div data-field-group>
                        <input type="text" name="nama" maxlength="120" value="${esc(cat.nama)}" class="field-input text-xs py-1.5" />
                      </div>
                      <div class="flex items-center justify-end gap-1.5">
                        <button type="button" data-cat-cancel-edit class="btn-ghost text-xs py-1 px-2">Batal</button>
                        <button type="submit" class="btn-primary text-xs py-1 px-2.5">Simpan</button>
                      </div>
                    </form>
                  `;
                }
                return `
                  <div class="rounded-md border border-slate-200 bg-white px-3 py-2 flex items-center justify-between gap-2 hover:border-slate-300 transition-colors">
                    <div class="min-w-0 flex items-center gap-2">
                      <span class="text-xs font-semibold text-zinc-900 truncate">${esc(cat.nama)}</span>
                      <span class="px-1.5 py-0.5 rounded bg-slate-100 text-[10.5px] font-mono text-slate-600 shrink-0">${cat.count}</span>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      ${isConfirmDel ? `
                        <button type="button" data-cat-confirm-del="${esc(cat.id)}" class="btn-danger text-[11px] py-0.5 px-2">Hapus</button>
                        <button type="button" data-cat-cancel-del class="btn-ghost text-[11px] py-0.5 px-1.5">Batal</button>
                      ` : `
                        <button type="button" data-cat-edit="${esc(cat.id)}" class="p-1 rounded text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100" title="Ubah nama kategori" aria-label="Ubah ${esc(cat.nama)}">${icon("pencil", "w-3.5 h-3.5")}</button>
                        <button type="button" data-cat-ask-del="${esc(cat.id)}" class="p-1 rounded text-slate-500 hover:text-red-700 hover:bg-red-50" title="Hapus kategori" aria-label="Hapus ${esc(cat.nama)}">${icon("trash", "w-3.5 h-3.5")}</button>
                      `}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </section>
        ` : ""}

        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" data-arsip-status="Publikasi" class="pill-chip ${state.arsip.statusFilter === "Publikasi" ? "is-active" : ""}">
            Terpublikasi (${published.length})
          </button>
          <button type="button" data-arsip-status="Terjadwal" class="pill-chip ${state.arsip.statusFilter === "Terjadwal" ? "is-active" : ""}">
            Terjadwal (${scheduled.length})
          </button>
          <button type="button" data-arsip-status="Semua" class="pill-chip ${state.arsip.statusFilter === "Semua" ? "is-active" : ""}">
            Semua (${published.length + scheduled.length})
          </button>
        </div>

        <!-- Inline Filter Toolbar -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div class="relative md:col-span-5">
            ${icon("search", "w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
            <input
              id="arsip-search-input"
              type="text"
              value="${esc(state.arsip.search)}"
              placeholder="Cari berita berdasarkan judul, editor, publisher, atau rubrik..."
              class="field-input pl-9"
            />
          </div>

          <div class="md:col-span-3">
            <label for="arsip-category-filter" class="sr-only">Filter Kategori</label>
            <select id="arsip-category-filter" class="field-input">
              <option value="Semua" ${state.arsip.category === "Semua" ? "selected" : ""}>Semua Rubrik</option>
              ${categories.map((cat) => `<option value="${esc(cat)}" ${state.arsip.category === cat ? "selected" : ""}>${esc(cat)}</option>`).join("")}
            </select>
          </div>

          <div class="md:col-span-2">
            <label for="arsip-month-filter" class="sr-only">Filter Bulan</label>
            <select id="arsip-month-filter" class="field-input">
              <option value="Semua" ${state.arsip.month === "Semua" ? "selected" : ""}>Semua Bulan</option>
              ${months.map((m) => `<option value="${esc(m)}" ${state.arsip.month === m ? "selected" : ""}>${esc(formatMonthKey(m))}</option>`).join("")}
            </select>
          </div>

          <div class="md:col-span-2 flex items-center justify-end">
            <div class="inline-flex rounded-md border border-slate-300 bg-white overflow-hidden divide-x divide-slate-300" role="group" aria-label="Mode tampilan berita">
              <button type="button" data-arsip-layout="table" class="px-2.5 py-2 min-h-[36px] ${state.arsip.layout === "table" ? "bg-parliament-900 text-white" : "text-slate-600 hover:bg-slate-50"}" title="Tampilan Tabel" aria-label="Tampilan Tabel">
                ${icon("table", "w-4 h-4")}
              </button>
              <button type="button" data-arsip-layout="cards" class="px-2.5 py-2 min-h-[36px] ${state.arsip.layout === "cards" ? "bg-parliament-900 text-white" : "text-slate-600 hover:bg-slate-50"}" title="Tampilan Kartu" aria-label="Tampilan Kartu">
                ${icon("grid", "w-4 h-4")}
              </button>
            </div>
          </div>
        </div>

        <div id="arsip-body-container"></div>
      </div>
    `;

    dom.main.querySelector("#arsip-toggle-cats")?.addEventListener("click", () => {
      state.arsip.showCategories = !state.arsip.showCategories;
      state.arsip.editingCatId = null;
      state.arsip.confirmDeleteCatId = null;
      preserveScroll(() => renderArsip());
    });
    dom.main.querySelector("#arsip-close-cats")?.addEventListener("click", () => {
      state.arsip.showCategories = false;
      state.arsip.editingCatId = null;
      state.arsip.confirmDeleteCatId = null;
      preserveScroll(() => renderArsip());
    });

    const addCatForm = dom.main.querySelector("#arsip-add-cat-form");
    if (addCatForm) {
      bindLiveErrorClear(addCatForm);
      addCatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const offlineErr = validateOnlineForAction("menambah kategori berita");
        if (offlineErr) {
          setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4000 });
          return;
        }
        const input = addCatForm.querySelector("#arsip-new-cat-input");
        const val = sanitizePlainInput(input?.value);
        const err = validateMeaningfulText(val, "Nama kategori", { min: 2, max: 120, forbidDash: true });
        if (err) {
          applyValidationErrors(addCatForm, { "#arsip-new-cat-input": err });
          return;
        }
        const res = store.addNewsCategory(val);
        if (!res.ok) {
          applyValidationErrors(addCatForm, { "#arsip-new-cat-input": res.error });
          return;
        }
        setInlineNotice(`Kategori berita "${val}" berhasil ditambahkan.`, { tone: "success", autoHideMs: 2800 });
        renderArsip();
      });
    }

    dom.main.querySelectorAll("[data-cat-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.editingCatId = btn.getAttribute("data-cat-edit");
        state.arsip.confirmDeleteCatId = null;
        renderArsip();
      });
    });
    dom.main.querySelectorAll("[data-cat-cancel-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.editingCatId = null;
        renderArsip();
      });
    });
    dom.main.querySelectorAll("[data-cat-edit-form]").forEach((form) => {
      bindLiveErrorClear(form);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const id = form.getAttribute("data-cat-edit-form");
        const val = sanitizePlainInput(form.querySelector('input[name="nama"]')?.value);
        const err = validateMeaningfulText(val, "Nama kategori", { min: 2, max: 120, forbidDash: true });
        if (err) {
          applyValidationErrors(form, { 'input[name="nama"]': err });
          return;
        }
        const res = store.updateNewsCategory(id, val);
        if (!res.ok) {
          applyValidationErrors(form, { 'input[name="nama"]': res.error });
          return;
        }
        state.arsip.editingCatId = null;
        setInlineNotice(`Kategori berita diperbarui menjadi "${val}".`, { tone: "success", autoHideMs: 2800 });
        renderArsip();
      });
    });
    dom.main.querySelectorAll("[data-cat-ask-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.confirmDeleteCatId = btn.getAttribute("data-cat-ask-del");
        state.arsip.editingCatId = null;
        renderArsip();
      });
    });
    dom.main.querySelectorAll("[data-cat-cancel-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.confirmDeleteCatId = null;
        renderArsip();
      });
    });
    dom.main.querySelectorAll("[data-cat-confirm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-cat-confirm-del");
        state.arsip.confirmDeleteCatId = null;
        const res = store.deleteNewsCategory(id);
        if (!res.ok) setInlineNotice(res.error, { tone: "warning", autoHideMs: 3500 });
        else setInlineNotice("Kategori berita berhasil dihapus.", { tone: "info", autoHideMs: 2800 });
        renderArsip();
      });
    });

    dom.main.querySelector("#arsip-new-news")?.addEventListener("click", () => openNewsComposer(null));
    dom.main.querySelector("#arsip-to-laporan")?.addEventListener("click", () => navigate("laporan"));
    dom.main.querySelectorAll("[data-arsip-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.statusFilter = btn.getAttribute("data-arsip-status") || "Publikasi";
        state.arsip.page = 1;
        renderArsip();
      });
    });
    const arsipSearchEl = dom.main.querySelector("#arsip-search-input");
    arsipSearchEl?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.arsip.search = e.target.value;
      state.arsip.page = 1;
      renderArsipBodyOnly();
    });
    if (arsipSearchEl) {
      attachSearchSuggestions(arsipSearchEl, {
        scopeLabel: "Saran Berita & Publikasi",
        getSuggestions: (q) => buildJadwalSuggestions(q, { onlyPublished: state.arsip.statusFilter === "Publikasi" }),
        onSelect: (item) => {
          state.arsip.search = item.value;
          state.arsip.page = 1;
          renderArsipBodyOnly();
        }
      });
    }
    dom.main.querySelector("#arsip-category-filter")?.addEventListener("change", (e) => {
      state.arsip.category = e.target.value;
      state.arsip.page = 1;
      renderArsipBodyOnly();
    });
    dom.main.querySelector("#arsip-month-filter")?.addEventListener("change", (e) => {
      state.arsip.month = e.target.value;
      state.arsip.page = 1;
      renderArsipBodyOnly();
    });
    dom.main.querySelectorAll("[data-arsip-layout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.layout = btn.getAttribute("data-arsip-layout");
        preserveScroll(() => renderArsip());
      });
    });

    renderArsipBodyOnly();
  }

  function renderArsipBodyOnly() {
    const container = document.getElementById("arsip-body-container");
    if (!container) return;

    const filtered = getFilteredArchiveItems();

    if (filtered.length === 0) {
      const hasFilter = state.arsip.search.trim() || state.arsip.category !== "Semua" || state.arsip.month !== "Semua";
      container.innerHTML = `
        <div class="bg-white border border-slate-300 rounded-lg shadow-panel p-10 text-center">
          <div class="w-11 h-11 rounded-full bg-slate-100 text-slate-600 mx-auto flex items-center justify-center">
            ${icon("archive", "w-5 h-5")}
          </div>
          <h2 class="mt-3 text-base font-bold text-parliament-900">${hasFilter ? "Tidak ada arsip yang cocok" : "Arsip Media masih kosong"}</h2>
          <p class="mt-1 text-sm text-slate-600 max-w-md mx-auto">
            ${hasFilter ? "Reset filter untuk melihat seluruh konten yang telah dipublikasikan." : "Pindahkan kartu konten ke kolom Publikasi pada papan Produksi Konten agar otomatis tercatat di sini."}
          </p>
          <div class="mt-4 flex items-center justify-center gap-2.5">
            ${hasFilter ? `<button type="button" id="arsip-reset-filter" class="btn-secondary">Reset Filter</button>` : `<button type="button" id="arsip-go-kanban" class="btn-primary">Buka Produksi Konten</button>`}
          </div>
        </div>
      `;
      container.querySelector("#arsip-reset-filter")?.addEventListener("click", () => {
        state.arsip = { ...state.arsip, search: "", category: "Semua", month: "Semua", page: 1 };
        renderArsip();
      });
      container.querySelector("#arsip-go-kanban")?.addEventListener("click", () => navigate("produksi"));
      return;
    }

    const pg = paginateRows(filtered, state.arsip.page, state.arsip.pageSize);
    state.arsip.page = pg.page;

    const cardGridHtml = (items) => `
      <div data-motion-stagger class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-4">
        ${items.map((item) => `
          <article class="card-elevate bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
            <div>
              ${item.thumbnailUrl ? `
                <button type="button" data-open-detail="${esc(item.id)}" class="block w-full aspect-[16/10] bg-slate-100 border-b border-slate-200 overflow-hidden">
                  <img src="${esc(safeUrl(item.thumbnailUrl))}" alt="${esc(item.judul)}" class="w-full h-full object-cover" />
                </button>
              ` : `<div class="h-1.5 bg-parliament-900"></div>`}
              <div class="p-4">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    ${renderCategoryBadge(item.kategori)}
                    ${item.status === "Publikasi" && !item.thumbnailUrl ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 whitespace-nowrap">Perlu Foto</span>` : ""}
                  </div>
                  <span class="text-xs font-medium text-emerald-700 tabular-nums shrink-0">${esc(formatDateShort(item.publishedAt || item.tanggal))}</span>
                </div>
                <button type="button" data-open-detail="${esc(item.id)}" class="mt-2.5 block text-left text-sm font-bold text-parliament-900 hover:text-parliament-700 hover:underline leading-snug">
                  ${esc(item.judul)}
                </button>
                <div class="mt-2.5 space-y-1 text-xs text-slate-600">
                  <div>Penulis: <span class="font-medium text-slate-800">${esc(item.penulis || item.pic || "—")}</span> · Editor: <span class="font-medium text-slate-800">${esc(item.editor || "—")}</span></div>
                  <div class="truncate text-slate-500">${esc(item.publisher || "Humas Sekretariat DPRD Kabupaten Brebes")}</div>
                </div>
              </div>
            </div>
            <div class="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <button type="button" data-open-composer="${esc(item.id)}" class="btn-secondary text-xs py-1.5 px-2.5 min-h-[32px]">
                  ${icon("edit", "w-3.5 h-3.5")}
                  <span>Sunting</span>
                </button>
                <button type="button" data-open-preview="${esc(item.id)}" class="btn-ghost text-xs py-1.5 px-2 min-h-[32px]">
                  Pratinjau
                </button>
              </div>
              <button type="button" data-open-detail="${esc(item.id)}" class="btn-ghost text-xs">Detail</button>
            </div>
          </article>
        `).join("")}
      </div>
    `;

    if (state.arsip.layout === "cards") {
      container.innerHTML = `
        <div class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          ${cardGridHtml(pg.slice)}
          ${renderPaginationFooter({ ...pg, pageSize: state.arsip.pageSize, prefix: "arsip" })}
        </div>
      `;
    } else {
      container.innerHTML = `
        <div class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-slate-100 border-b border-slate-300 text-xs font-semibold text-slate-600">
                  <th class="py-3 px-4">Berita &amp; Konten</th>
                  <th class="py-3 px-4 whitespace-nowrap">Rubrik</th>
                  <th class="py-3 px-4 whitespace-nowrap">Status &amp; Terbit</th>
                  <th class="py-3 px-4">Editor &amp; Publisher</th>
                  <th class="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200 text-sm">
                ${pg.slice.map((item) => `
                  <tr class="hover:bg-slate-50/70 transition-colors">
                    <td class="py-3.5 px-4 align-top max-w-md">
                      <div class="flex items-start gap-3">
                        ${item.thumbnailUrl ? `
                          <button type="button" data-open-detail="${esc(item.id)}" class="w-16 h-11 rounded border border-slate-200 bg-slate-100 overflow-hidden shrink-0 mt-0.5 hover:border-parliament-400 transition-colors" title="Buka detail berita">
                            <img src="${esc(safeUrl(item.thumbnailUrl))}" alt="${esc(item.judul)}" class="w-full h-full object-cover" />
                          </button>
                        ` : `
                          <div class="w-16 h-11 rounded border border-dashed border-slate-300 bg-slate-50 text-[10px] font-medium text-slate-400 flex items-center justify-center shrink-0 mt-0.5 text-center leading-tight px-1">Belum ada foto</div>
                        `}
                        <div class="min-w-0">
                          <button type="button" data-open-detail="${esc(item.id)}" class="text-left font-semibold text-parliament-900 hover:text-parliament-700 hover:underline leading-snug">
                            ${esc(item.judul)}
                          </button>
                          <div class="mt-1 text-xs text-slate-600">Liputan: ${esc(formatDateShort(item.tanggal))} · ${esc(item.lokasi)}</div>
                        </div>
                      </div>
                    </td>
                    <td class="py-3.5 px-4 align-top whitespace-nowrap">${renderCategoryBadge(item.kategori)}</td>
                    <td class="py-3.5 px-4 align-top whitespace-nowrap">
                      ${
                        item.status === "Publikasi"
                          ? `<div class="text-xs font-semibold text-emerald-800 tabular-nums">${esc(formatPublishedDate(item.publishedAt || item.tanggal))}</div>${!item.thumbnailUrl ? `<span class="mt-1 inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-300">Perlu Foto</span>` : ""}`
                          : `<span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300">Terjadwal</span>`
                      }
                    </td>
                    <td class="py-3.5 px-4 align-top text-xs">
                      <div class="font-semibold text-slate-800">Penulis: ${esc(item.penulis || item.pic || "—")}</div>
                      <div class="text-slate-600 mt-0.5">Editor: ${esc(item.editor || "—")}</div>
                      <div class="text-slate-500 mt-0.5 truncate max-w-[200px]">${esc(item.publisher || "Humas Sekretariat DPRD Kab. Brebes")}</div>
                    </td>
                    <td class="py-3.5 px-4 align-top text-right">
                      ${state.arsip.confirmDeleteId === item.id ? `
                        <div class="inline-flex items-center justify-end gap-1.5">
                          <span class="text-xs font-semibold text-red-700 mr-1">Hapus berita?</span>
                          <button type="button" data-arsip-confirm-del="${esc(item.id)}" class="btn-danger text-xs py-1 px-2.5">Ya, Hapus</button>
                          <button type="button" data-arsip-cancel-del class="btn-secondary text-xs py-1 px-2 min-h-[30px]">Batal</button>
                        </div>
                      ` : `
                        <div class="flex flex-wrap items-center justify-end gap-1.5">
                          <button type="button" data-open-preview="${esc(item.id)}" class="btn-ghost text-xs py-1.5 px-2 min-h-[32px]">
                            Pratinjau
                          </button>
                          <button type="button" data-open-composer="${esc(item.id)}" class="btn-secondary text-xs py-1.5 px-2.5 min-h-[32px]">
                            ${icon("edit", "w-3.5 h-3.5")}
                            <span>Sunting</span>
                          </button>
                          ${item.status === "Publikasi" ? `
                            <button type="button" data-copy-public-link="${esc(item.id)}" class="btn-ghost text-xs py-1.5 px-2 min-h-[32px] text-parliament-900" title="Salin tautan Portal Publik">
                              ${icon("link", "w-3.5 h-3.5")}
                              <span>Salin Link</span>
                            </button>
                            <button type="button" data-unpublish-id="${esc(item.id)}" class="btn-ghost text-xs py-1.5 px-2 min-h-[32px] text-amber-800 hover:bg-amber-50" title="Tarik kembali ke Terjadwal">
                              Tarik
                            </button>
                          ` : `
                            <button type="button" data-open-preview="${esc(item.id)}" class="btn-primary text-xs py-1.5 px-2.5 min-h-[32px]">
                              Publish
                            </button>
                          `}
                          <button type="button" data-arsip-ask-del="${esc(item.id)}" class="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50" title="Hapus berita" aria-label="Hapus berita">
                            ${icon("trash", "w-4 h-4")}
                          </button>
                        </div>
                      `}
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>

          <!-- Responsive Mobile Cards -->
          <div class="md:hidden divide-y divide-slate-200">
            ${pg.slice.map((item) => `
              <div class="p-4 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    ${renderCategoryBadge(item.kategori)}
                    ${item.status === "Publikasi" && !item.thumbnailUrl ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-300">Perlu Foto</span>` : ""}
                  </div>
                  <span class="text-xs font-semibold text-emerald-800 tabular-nums">${esc(formatDateShort(item.publishedAt || item.tanggal))}</span>
                </div>
                <button type="button" data-open-detail="${esc(item.id)}" class="block text-left text-sm font-bold text-parliament-900 leading-snug">
                  ${esc(item.judul)}
                </button>
                <div class="text-xs text-slate-600">Editor: ${esc(item.editor || item.pic || "—")} · ${esc(item.publisher || "Humas DPRD")}</div>
                <div class="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                  <div class="flex items-center gap-1.5">
                    <button type="button" data-open-composer="${esc(item.id)}" class="btn-secondary text-xs py-1.5 px-2.5 min-h-[32px]">Sunting</button>
                    <button type="button" data-open-preview="${esc(item.id)}" class="btn-ghost text-xs py-1.5 px-2 min-h-[32px]">Pratinjau</button>
                  </div>
                  <button type="button" data-open-detail="${esc(item.id)}" class="btn-ghost text-xs">Detail</button>
                </div>
              </div>
            `).join("")}
          </div>

          ${renderPaginationFooter({ ...pg, pageSize: state.arsip.pageSize, prefix: "arsip" })}
        </div>
      `;
    }

    container.querySelector("#arsip-prev-page")?.addEventListener("click", () => {
      state.arsip.page = Math.max(1, state.arsip.page - 1);
      renderArsipBodyOnly();
    });
    container.querySelector("#arsip-next-page")?.addEventListener("click", () => {
      state.arsip.page += 1;
      renderArsipBodyOnly();
    });
    container.querySelector("#arsip-page-size")?.addEventListener("change", (e) => {
      state.arsip.pageSize = Number(e.target.value) || 10;
      state.arsip.page = 1;
      renderArsipBodyOnly();
    });

    container.querySelectorAll("[data-unpublish-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-unpublish-id");
        if (!id) return;
        const target = store.getById(id);
        store.moveStage(id, "Terjadwal");
        if (target) setInlineNotice(`"${target.judul}" ditarik ke tahap Terjadwal.`, { tone: "info", autoHideMs: 3200 });
      });
    });
    container.querySelectorAll("[data-arsip-ask-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.confirmDeleteId = btn.getAttribute("data-arsip-ask-del");
        renderArsipBodyOnly();
      });
    });
    container.querySelectorAll("[data-arsip-cancel-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.confirmDeleteId = null;
        renderArsipBodyOnly();
      });
    });
    container.querySelectorAll("[data-arsip-confirm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-arsip-confirm-del");
        const target = store.getById(id);
        state.arsip.confirmDeleteId = null;
        store.deleteItem(id);
        if (target) setInlineNotice(`Berita "${target.judul}" telah dihapus.`, { tone: "info", autoHideMs: 3200 });
      });
    });

    bindCommonItemButtons(container);
  }

  
  function renderLaporan() {
    const allItems = store.getItems();
    const categories = store.getCategories();
    const months = getAvailableMonths(allItems);

    state.laporan.category = ensureValidCategoryFilter(state.laporan.category, categories);
    if (state.laporan.month !== "Semua" && !months.includes(state.laporan.month)) {
      state.laporan.month = "Semua";
    }

    const matchesMonth = (item) => {
      if (state.laporan.month === "Semua") return true;
      const ref = item.status === "Publikasi" ? (item.publishedAt || item.tanggal) : item.tanggal;
      const d = new Date(ref);
      if (Number.isNaN(d.getTime())) return false;
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` === state.laporan.month;
    };

    const scopedAllItems = allItems.filter(matchesMonth);
    const scopedPublished = store.getPublishedItems().filter(matchesMonth);
    const filteredPublished = state.laporan.category === "Semua"
      ? scopedPublished
      : scopedPublished.filter((item) => item.kategori.toLowerCase() === state.laporan.category.toLowerCase());

    const breakdown = store.getCategoryBreakdown(true, state.laporan.month);
    const stats = store.getStats(scopedAllItems);
    const pubRate = stats.total > 0 ? Math.round((stats.publikasi / stats.total) * 100) : 0;
    const todayISO = toISODate(new Date());
    const periodLabel = state.laporan.month === "Semua" ? "Semua Periode" : formatMonthKey(state.laporan.month);
    const analytics = store.getAnalyticsSummary();
    const auditLogs = store.getActivityLogs();
    const auditFilter = state.laporan.auditFilter || "Semua";
    const filteredAuditLogs = auditFilter === "Semua"
      ? auditLogs.slice(0, 25)
      : auditLogs.filter((l) => l.aksi === auditFilter).slice(0, 25);

    const AUDIT_ACTION_BADGE = {
      publish: { label: "Publikasi", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
      unpublish: { label: "Tarik Berita", cls: "bg-amber-50 text-amber-800 border-amber-200" },
      create: { label: "Buat Baru", cls: "bg-sky-50 text-sky-800 border-sky-200" },
      update: { label: "Perbarui", cls: "bg-slate-100 text-slate-700 border-slate-300" },
      delete: { label: "Hapus", cls: "bg-red-50 text-red-800 border-red-200" },
      qr_checkin: { label: "Kehadiran", cls: "bg-emerald-50 text-emerald-900 border-emerald-300" },
      gowa_send: { label: "Kirim WA", cls: "bg-teal-50 text-teal-800 border-teal-200" },
      ai_draft: { label: "Draf AI", cls: "bg-indigo-50 text-indigo-800 border-indigo-200" },
      peliput_status: { label: "Status Peliput", cls: "bg-sky-50 text-sky-900 border-sky-200" },
      restore_backup: { label: "Pulihkan JSON", cls: "bg-amber-50 text-amber-900 border-amber-300" },
      sync_ref: { label: "Sinkron Ref", cls: "bg-slate-100 text-slate-700 border-slate-300" }
    };

    const trendRows = analytics.monthlyTrend || [];
    const maxTrendVal = Math.max(1, ...trendRows.map((r) => Math.max(r.total, r.published)));
    const trendSvgHtml = trendRows.length === 0
      ? `<p class="text-xs text-slate-500 py-8 text-center">Belum ada data tren bulanan.</p>`
      : (() => {
        const w = 480;
        const h = 175;
        const padL = 24;
        const padR = 12;
        const padT = 18;
        const padB = 34;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;
        const colW = plotW / trendRows.length;
        const barW = Math.min(24, Math.max(12, colW * 0.28));
        const bars = trendRows.map((r, i) => {
          const cx = padL + colW * i + colW / 2;
          const totalH = Math.round((r.total / maxTrendVal) * plotH);
          const pubH = Math.round((r.published / maxTrendVal) * plotH);
          const [, m] = r.key.split("-");
          const mLabel = MONTHS_SHORT_ID[(Number(m) || 1) - 1] || r.key;
          return `
            <g>
              <rect data-motion-bar x="${cx - barW - 2}" y="${padT + plotH - totalH}" width="${barW}" height="${Math.max(2, totalH)}" rx="2" fill="#D5CEC0" />
              <rect data-motion-bar x="${cx + 2}" y="${padT + plotH - pubH}" width="${barW}" height="${Math.max(2, pubH)}" rx="2" fill="#18181B" />
              <text x="${cx + 2 + barW / 2}" y="${padT + plotH - pubH - 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#18181B">${r.published}</text>
              <text x="${cx}" y="${h - 12}" text-anchor="middle" font-size="10.5" fill="#475569">${esc(mLabel)}</text>
            </g>
          `;
        }).join("");
        return `
          <svg viewBox="0 0 ${w} ${h}" class="w-full h-44" role="img" aria-label="Grafik tren publikasi 6 bulan terakhir">
            <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#CBD5E1" stroke-width="1" />
            ${bars}
          </svg>
        `;
      })();

    dom.main.innerHTML = `
      <div class="space-y-6">
        <div class="no-print flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Analitik &amp; Laporan</h1>
            <p class="mt-0.5 text-xs text-slate-500">Kinerja redaksi humas, SLA publikasi, keterbacaan publik, rekap PDF, dan jejak audit operator.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" id="btn-print-report" class="btn-secondary whitespace-nowrap">
              ${icon("printer", "w-4 h-4")}
              <span>Cetak</span>
            </button>
            <button type="button" id="btn-export-pdf" class="btn-primary whitespace-nowrap">
              ${icon("fileText", "w-4 h-4")}
              <span>Unduh PDF</span>
            </button>
          </div>
        </div>

        <section data-motion-stagger class="no-print grid grid-cols-2 xl:grid-cols-4 gap-3.5" aria-label="Indikator Kinerja Utama Redaksi">
          <div class="card-elevate bg-white border border-slate-300 rounded-lg p-4 shadow-panel">
            <div class="flex items-center justify-between gap-1.5">
              <div class="text-xs font-medium text-slate-500">Berita Terbit</div>
              ${renderInfoHint("Jumlah berita yang sudah berstatus Publikasi dan tayang di Portal Publik beserta persentasenya dari seluruh agenda.", "Penjelasan Berita Terbit")}
            </div>
            <div data-motion-count="${analytics.publishedCount}" class="mt-1.5 text-2xl font-bold text-zinc-950 tabular-nums">${analytics.publishedCount}</div>
            <div class="mt-1 text-[11.5px] text-slate-600 tabular-nums">${analytics.publishRatePct}% dari ${analytics.totalItems} total agenda</div>
          </div>
          <div class="card-elevate bg-white border border-slate-300 rounded-lg p-4 shadow-panel">
            <div class="flex items-center justify-between gap-1.5">
              <div class="text-xs font-medium text-slate-500">Rata-rata SLA Terbit</div>
              ${renderInfoHint("Service Level Agreement: rata-rata jeda waktu (dalam jam) sejak kegiatan dimulai hingga beritanya berhasil diterbitkan.", "Apa itu SLA Terbit")}
            </div>
            <div class="mt-1.5 text-2xl font-bold text-zinc-950 tabular-nums">${analytics.avgSlaHours !== null ? `${analytics.avgSlaHours} jam` : "—"}</div>
            <div class="mt-1 text-[11.5px] text-slate-600">Dari jadwal kegiatan ke publikasi</div>
          </div>
          <div class="card-elevate bg-white border border-slate-300 rounded-lg p-4 shadow-panel">
            <div class="flex items-center justify-between gap-1.5">
              <div class="text-xs font-medium text-slate-500">Total Pembaca Publik</div>
              ${renderInfoHint("Akumulasi jumlah baca unik per sesi pada semua artikel yang dibuka masyarakat melalui Portal Publik.", "Penjelasan Total Pembaca")}
            </div>
            <div data-motion-count="${analytics.totalViews}" data-motion-locale="true" class="mt-1.5 text-2xl font-bold text-zinc-950 tabular-nums">${analytics.totalViews.toLocaleString("id-ID")}</div>
            <div class="mt-1 text-[11.5px] text-slate-600">Kunjungan portal berita resmi</div>
          </div>
          <div class="card-elevate bg-white border border-slate-300 rounded-lg p-4 shadow-panel">
            <div class="flex items-center justify-between gap-1.5">
              <div class="text-xs font-medium text-slate-500">Konfirmasi Peliput Aktif</div>
              ${renderInfoHint("Jumlah jadwal aktif yang sudah mendapat konfirmasi kesiapan dari petugas peliput (SIAP, OTW, atau SELESAI).", "Penjelasan Konfirmasi Peliput")}
            </div>
            <div data-motion-count="${analytics.peliputConfirm.siap + analytics.peliputConfirm.otw + analytics.peliputConfirm.selesai}" class="mt-1.5 text-2xl font-bold text-emerald-800 tabular-nums">${analytics.peliputConfirm.siap + analytics.peliputConfirm.otw + analytics.peliputConfirm.selesai}</div>
            <div class="mt-1 text-[11.5px] text-slate-600 tabular-nums">SIAP ${analytics.peliputConfirm.siap} · OTW ${analytics.peliputConfirm.otw} · Kendala ${analytics.peliputConfirm.kendala}</div>
          </div>
        </section>

        <section class="no-print grid grid-cols-1 lg:grid-cols-12 gap-5" aria-label="Tren Bulanan dan Artikel Terbanyak Dibaca">
          <div class="lg:col-span-7 bg-white border border-slate-300 rounded-lg shadow-panel p-5">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div class="flex items-center gap-1.5">
                <h2 class="text-sm font-bold text-parliament-900">Tren Publikasi 6 Bulan Terakhir</h2>
                ${renderInfoHint("Perbandingan jumlah seluruh agenda liputan (batang krem) dengan berita yang selesai terbit (batang biru tua) tiap bulan.", "Cara baca grafik tren")}
              </div>
              <div class="flex items-center gap-3 text-[11px] text-slate-600">
                <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-[#D5CEC0]"></span>Total Agenda</span>
                <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-zinc-900"></span>Terpublikasi</span>
              </div>
            </div>
            <div class="mt-3">${trendSvgHtml}</div>
          </div>
          <div class="lg:col-span-5 bg-white border border-slate-300 rounded-lg shadow-panel p-5">
            <div class="pb-3 border-b border-slate-100 flex items-center justify-between">
              <div class="flex items-center gap-1.5">
                <h2 class="text-sm font-bold text-parliament-900">Berita Terpopuler</h2>
                ${renderInfoHint("5 artikel dengan jumlah pembaca terbanyak di Portal Publik. Klik judul untuk melihat detail beritanya.", "Penjelasan Berita Terpopuler")}
              </div>
              <span class="text-[11px] font-mono text-slate-500">Top 5</span>
            </div>
            ${analytics.topArticles.length === 0 ? `
              <p class="py-8 text-center text-xs text-slate-500">Belum ada berita terpublikasi.</p>
            ` : `
              <ol class="mt-2 divide-y divide-slate-100">
                ${analytics.topArticles.map((art, idx) => `
                  <li class="py-2.5 flex items-start justify-between gap-3">
                    <div class="min-w-0 flex items-start gap-2.5">
                      <span class="font-mono text-xs font-semibold text-zinc-400 w-5 shrink-0 pt-0.5">${String(idx + 1).padStart(2, "0")}</span>
                      <div class="min-w-0">
                        <button type="button" data-open-detail="${esc(art.id)}" class="text-left text-xs font-semibold text-parliament-900 hover:underline line-clamp-2 leading-snug">${esc(art.judul)}</button>
                        <div class="mt-0.5 text-[11px] text-slate-500">${esc(art.kategori)} · ${esc(formatDateShort(art.publishedAt || art.tanggal))}</div>
                      </div>
                    </div>
                    <span class="font-mono text-xs font-semibold text-slate-700 shrink-0 tabular-nums">${(Number(art.viewCount) || 0).toLocaleString("id-ID")}x</span>
                  </li>
                `).join("")}
              </ol>
            `}
          </div>
        </section>

        <!-- Scope Filters (Flat Hairline Bar) -->
        <div class="no-print py-3 border-y border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="text-xs text-slate-600">
            <strong class="tabular-nums text-slate-900">${filteredPublished.length}</strong> publikasi · <span class="text-slate-900 font-medium">${esc(periodLabel)}</span>
          </div>
          <div class="flex flex-wrap items-center gap-2.5 shrink-0">
            <select id="laporan-month-filter" class="field-input w-full sm:w-auto sm:min-w-[155px] py-1.5 min-h-[34px] text-xs">
              <option value="Semua" ${state.laporan.month === "Semua" ? "selected" : ""}>Semua Bulan</option>
              ${months.map((m) => `<option value="${esc(m)}" ${state.laporan.month === m ? "selected" : ""}>${esc(formatMonthKey(m))}</option>`).join("")}
            </select>
            <select id="laporan-category-filter" class="field-input w-full sm:w-auto sm:min-w-[180px] py-1.5 min-h-[34px] text-xs">
              <option value="Semua" ${state.laporan.category === "Semua" ? "selected" : ""}>Semua Kategori (${scopedPublished.length})</option>
              ${categories.map((cat) => {
                const cnt = scopedPublished.filter((i) => i.kategori.toLowerCase() === cat.toLowerCase()).length;
                return `<option value="${esc(cat)}" ${state.laporan.category === cat ? "selected" : ""}>${esc(cat)} (${cnt})</option>`;
              }).join("")}
            </select>
          </div>
        </div>

        <!-- Analytics Summary -->
        <section class="no-print grid grid-cols-1 lg:grid-cols-3 gap-5" aria-label="Ringkasan Visual Kategori">
          <div class="lg:col-span-2 bg-white border border-slate-300 rounded-lg shadow-panel p-5">
            <div class="pb-4 border-b border-slate-100 flex items-center gap-1.5">
              <h2 class="text-base font-bold text-parliament-900">Capaian Publikasi per Kategori</h2>
              ${renderInfoHint("Persentase agenda di tiap rubrik yang sudah selesai ditulis dan dipublikasikan pada periode terpilih.", "Penjelasan Capaian Kategori")}
            </div>

            <div class="mt-4 space-y-3.5 max-h-[300px] overflow-y-auto overscroll-contain pr-1">
              ${breakdown.length === 0 ? `
                <p class="text-sm text-slate-600 py-4 text-center">Belum ada data kegiatan pada periode ini.</p>
              ` : breakdown.map((row) => {
                const cStyle = getCategoryStyle(row.kategori);
                const completionPct = row.totalAll > 0 ? Math.round((row.count / row.totalAll) * 100) : 0;
                const isSelected = state.laporan.category.toLowerCase() === row.kategori.toLowerCase();
                return `
                  <div class="${isSelected ? "rounded-lg bg-parliament-50/60 ring-1 ring-parliament-700/25 p-2.5" : ""}">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                      <span class="inline-flex items-center gap-2 font-semibold text-parliament-900">
                        <span class="w-2.5 h-2.5 rounded-full" style="background-color:${cStyle.dot}" aria-hidden="true"></span>
                        ${esc(row.kategori)}
                      </span>
                      <span class="tabular-nums text-slate-600">
                        <strong class="text-parliament-900">${row.count}</strong> dari ${row.totalAll} agenda (<strong class="text-parliament-900">${completionPct}%</strong>)
                      </span>
                    </div>
                    <div class="w-full h-3 rounded-full bg-slate-100 border border-slate-200/80 overflow-hidden" role="progressbar" aria-valuenow="${completionPct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(row.kategori)} ${completionPct}% terpublikasi">
                      <div data-motion-progress="${completionPct}%" class="h-full rounded-full transition-all duration-500 ease-out" style="width:${completionPct}%; background-color:${cStyle.bar};"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 class="text-base font-bold text-parliament-900">Ringkasan Kinerja</h2>
              <p class="text-xs text-slate-600 mt-0.5">Periode: ${esc(periodLabel)}</p>
            </div>
            <dl class="divide-y divide-slate-100 text-sm">
              <div class="py-2.5 flex items-center justify-between">
                <dt class="text-slate-600">Total Terpublikasi</dt>
                <dd class="font-bold text-parliament-900 tabular-nums">${stats.publikasi}</dd>
              </div>
              <div class="py-2.5 flex items-center justify-between">
                <dt class="text-slate-600">Terjadwal (Belum Terbit)</dt>
                <dd class="font-bold text-parliament-900 tabular-nums">${stats.terjadwal}</dd>
              </div>
              <div class="py-2.5 flex items-center justify-between">
                <dt class="text-slate-600">Rasio Publikasi</dt>
                <dd class="font-bold text-emerald-700 tabular-nums">${pubRate}%</dd>
              </div>
              <div class="py-2.5 flex items-center justify-between">
                <dt class="text-slate-600">Total Agenda</dt>
                <dd class="font-bold text-parliament-900 tabular-nums">${stats.total}</dd>
              </div>
            </dl>
          </div>
        </section>

        <article id="printable-report" class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-8 space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b-2 border-slate-900">
            <div>
              <h2 class="text-lg sm:text-xl font-bold text-slate-900">
                Laporan Rekapitulasi Liputan &amp; Publikasi Kegiatan DPRD
              </h2>
              <p class="mt-1 text-xs text-slate-600">
                ${esc(store.getBranding().orgName || "DPRD Kabupaten Brebes")} · Periode: <strong class="text-slate-900">${esc(periodLabel)}</strong> · Kategori: <strong class="text-slate-900">${esc(state.laporan.category)}</strong>
              </p>
            </div>
            <div class="text-xs text-slate-600 sm:text-right tabular-nums">
              <div>Tanggal Cetak: <strong class="text-slate-900">${esc(formatDateFull(todayISO))}</strong></div>
              <div class="mt-0.5">Jumlah Publikasi: <strong class="text-slate-900">${filteredPublished.length} kegiatan</strong></div>
            </div>
          </div>

          <div class="print-avoid-break">
            <h3 class="text-sm font-bold text-slate-900 mb-2.5">I. Ringkasan Publikasi per Kategori</h3>
            <div class="overflow-x-auto">
              <table class="print-table w-full text-left border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr class="bg-slate-100 text-slate-900">
                    <th class="border border-slate-300 px-3 py-2 w-10 text-center">No</th>
                    <th class="border border-slate-300 px-3 py-2">Kategori Kegiatan</th>
                    <th class="border border-slate-300 px-3 py-2 w-28 text-right">Terpublikasi</th>
                    <th class="border border-slate-300 px-3 py-2 w-28 text-right">Total Agenda</th>
                    <th class="border border-slate-300 px-3 py-2 w-24 text-right">Capaian</th>
                  </tr>
                </thead>
                <tbody>
                  ${breakdown.map((row, idx) => {
                    const pct = row.totalAll > 0 ? Math.round((row.count / row.totalAll) * 100) : 0;
                    return `
                      <tr>
                        <td class="border border-slate-300 px-3 py-2 text-center tabular-nums">${idx + 1}</td>
                        <td class="border border-slate-300 px-3 py-2 font-medium text-slate-900">${esc(row.kategori)}</td>
                        <td class="border border-slate-300 px-3 py-2 text-right font-semibold tabular-nums">${row.count}</td>
                        <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">${row.totalAll}</td>
                        <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">${pct}%</td>
                      </tr>
                    `;
                  }).join("")}
                  <tr class="bg-slate-100 font-bold text-slate-900">
                    <td colspan="2" class="border border-slate-300 px-3 py-2">Total Keseluruhan</td>
                    <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">${scopedPublished.length}</td>
                    <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">${stats.total}</td>
                    <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">${pubRate}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 class="text-sm font-bold text-slate-900 mb-2.5">II. Daftar Rekapitulasi Kegiatan Terpublikasi</h3>
            ${filteredPublished.length === 0 ? `
              <div class="border border-slate-300 rounded-lg p-6 text-center text-xs text-slate-600">
                Belum ada kegiatan berstatus <strong>Publikasi</strong> pada filter periode dan kategori yang dipilih.
              </div>
            ` : `
              <div class="overflow-x-auto">
                <table class="print-table w-full text-left border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr class="bg-slate-100 text-slate-900">
                      <th class="border border-slate-300 px-2.5 py-2 w-10 text-center">No</th>
                      <th class="border border-slate-300 px-2.5 py-2 whitespace-nowrap">Tgl Publikasi</th>
                      <th class="border border-slate-300 px-2.5 py-2">Judul Kegiatan &amp; Lokasi</th>
                      <th class="border border-slate-300 px-2.5 py-2 whitespace-nowrap">Kategori</th>
                      <th class="border border-slate-300 px-2.5 py-2">Penulis / Tim Peliput</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filteredPublished.map((item, idx) => `
                      <tr>
                        <td class="border border-slate-300 px-2.5 py-2 text-center align-top tabular-nums">${idx + 1}</td>
                        <td class="border border-slate-300 px-2.5 py-2 align-top whitespace-nowrap tabular-nums">${esc(formatDateShort(item.publishedAt || item.tanggal))}</td>
                        <td class="border border-slate-300 px-2.5 py-2 align-top">
                          <div class="font-semibold text-slate-900">${esc(item.judul)}</div>
                          <div class="text-xs text-slate-600 mt-0.5">${esc(item.lokasi)} (${esc(formatDateShort(item.tanggal))}, ${esc(item.waktu)} WIB)</div>
                        </td>
                        <td class="border border-slate-300 px-2.5 py-2 align-top whitespace-nowrap">${esc(item.kategori)}</td>
                        <td class="border border-slate-300 px-2.5 py-2 align-top">${esc(item.penulis || item.pic)}</td>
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
            <div>
              <div class="flex items-center gap-1.5">
                <h2 class="text-sm font-semibold text-zinc-950">Log Aktivitas Operator</h2>
                ${renderInfoHint("Catatan otomatis seluruh aksi penting operator beserta waktu dan akun pelakunya untuk kebutuhan pertanggungjawaban administrasi.", "Apa itu Audit Trail")}
              </div>
              <p class="text-xs text-slate-500">Riwayat kronologis publikasi, kehadiran dewan, pengiriman WA, dan perubahan data sistem.</p>
            </div>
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
                    <th class="py-2.5 px-4">Target &amp; Keterangan</th>
                    <th class="py-2.5 px-4 whitespace-nowrap">Operator</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200">
                  ${filteredAuditLogs.map((log) => {
                    const badge = AUDIT_ACTION_BADGE[log.aksi] || { label: log.aksi, cls: "bg-slate-100 text-slate-700 border-slate-300" };
                    return `
                      <tr class="hover:bg-slate-50/70">
                        <td class="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-600 tabular-nums">${esc(formatPublishedDate(log.createdAt))}</td>
                        <td class="py-2.5 px-4 whitespace-nowrap"><span class="inline-flex items-center px-2 py-0.5 rounded border text-[10.5px] font-semibold ${badge.cls}">${esc(badge.label)}</span></td>
                        <td class="py-2.5 px-4 whitespace-nowrap font-medium text-slate-800">${esc(log.modul)}</td>
                        <td class="py-2.5 px-4">
                          ${log.targetLabel ? `<div class="font-semibold text-slate-900">${esc(log.targetLabel)}</div>` : ""}
                          ${log.detail ? `<div class="text-slate-600">${esc(log.detail)}</div>` : ""}
                        </td>
                        <td class="py-2.5 px-4 whitespace-nowrap text-slate-600 font-mono text-[11px]">${esc(log.operatorEmail || "-")}</td>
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

    dom.main.querySelector("#laporan-month-filter")?.addEventListener("change", (e) => {
      state.laporan.month = e.target.value;
      preserveScroll(() => renderLaporan());
    });
    dom.main.querySelector("#laporan-category-filter")?.addEventListener("change", (e) => {
      state.laporan.category = e.target.value;
      preserveScroll(() => renderLaporan());
    });
    dom.main.querySelector("#laporan-audit-filter")?.addEventListener("change", (e) => {
      state.laporan.auditFilter = e.target.value;
      preserveScroll(() => renderLaporan());
    });
    dom.main.querySelector("#btn-print-report")?.addEventListener("click", () => {
      window.print();
    });
    dom.main.querySelector("#btn-export-pdf")?.addEventListener("click", (e) => {
      exportPublishedPdf(filteredPublished, breakdown, stats, todayISO, periodLabel, e.currentTarget);
    });
    bindCommonItemButtons(dom.main);
  }

  function exportPublishedPdf(rows, breakdown, stats, todayISO, periodLabel, triggerBtn = null) {
    if (!rows || rows.length === 0) {
      setInlineNotice("Belum ada data terpublikasi pada filter periode ini untuk diunduh.", { tone: "warning", autoHideMs: 4000 });
      return;
    }

    const formattedRows = rows.map((item) => ({
      publishedLabel: formatDateShort(item.publishedAt || item.tanggal),
      judul: item.judul,
      kategori: item.kategori,
      tanggalLabel: formatDateShort(item.tanggal),
      waktuLabel: `${item.waktu} WIB`,
      lokasi: item.lokasi,
      penulis: item.penulis || item.pic || "-",
      editor: item.editor || "-"
    }));

    const filename = `Laporan-Publikasi-Humas-DPRD-${todayISO}.pdf`;
    const branding = store.getBranding();

    downloadPublicationPdfReport(filename, {
      orgName: branding.orgName || "DPRD Kabupaten Brebes",
      roleLabel: branding.roleLabel || "Admin Sekretariat",
      periodLabel,
      categoryLabel: state.laporan.category,
      exportDateLabel: formatDateFull(todayISO),
      rows: formattedRows,
      breakdown,
      totalPublished: stats.publikasi,
      totalAll: stats.total
    });

    flashButtonLabel(triggerBtn, "Terunduh");
    setInlineNotice(`Laporan rekap publikasi berhasil diunduh (${filename}).`, { tone: "success", autoHideMs: 3400 });
  }

  

  return {
    renderArsip,
    renderArsipBodyOnly,
    renderLaporan,
    exportPublishedPdf
  };
}
