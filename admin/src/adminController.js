import { store, CONSTANTS } from "./store.js";
import { icon, buildPublicArticleUrl, copyTextToClipboard } from "./utils.js";
import { validateLogoFile, validateOnlineForAction } from "./validation.js";
import { createSearchController } from "./search.js";
import { initAdminTooltips, animateAdminView } from "./motion.js";
import { createLiputanViews } from "./views/liputan.js";
import { createArsipLaporanViews } from "./views/arsip-laporan.js";
import { createPeliputViews } from "./views/peliput.js";
import { createDewanViews } from "./views/dewan.js";
import { createPagesViews } from "./views/pages.js";
import { lockScroll, unlockScroll } from "./scrollLock.js";

const { STAGES } = CONSTANTS;

const VIEW_META = {
  dashboard: { title: "Dashboard", label: "Dashboard" },
  jadwal: { title: "Jadwal Liputan", label: "Jadwal Liputan" },
  produksi: { title: "Produksi Konten", label: "Produksi Konten" },
  arsip: { title: "Berita & Publikasi", label: "Berita & Publikasi" },
  editor: { title: "Editor Berita", label: "Editor Berita" },
  detail: { title: "Detail Kegiatan", label: "Detail Kegiatan" },
  "jadwal-form": { title: "Form Jadwal Liputan", label: "Form Jadwal Liputan" },
  wa: { title: "Info Penugasan WhatsApp", label: "Info Penugasan WhatsApp" },
  "dewan-detail": { title: "Detail Anggota Dewan", label: "Detail Anggota Dewan" },
  "rapat-form": { title: "Form Agenda Rapat", label: "Form Agenda Rapat" },
  pengaturan: { title: "Pengaturan & Cadangan", label: "Pengaturan & Cadangan" },
  laporan: { title: "Analitik & Laporan", label: "Analitik & Laporan" },
  dewan: { title: "Kehadiran Dewan", label: "Kehadiran Dewan" },
  peliput: { title: "Tim Peliput", label: "Tim Peliput" }
};

const PRIMARY_VIEWS = new Set(["dashboard", "jadwal", "produksi", "arsip", "laporan", "dewan", "peliput"]);
const FORM_VIEWS = new Set(["editor", "jadwal-form", "rapat-form", "wa", "pengaturan"]);

const DEFAULT_CREST_SVG = `<svg viewBox="0 0 64 64" class="w-full h-full" fill="none" aria-hidden="true"><rect width="64" height="64" rx="10" fill="#0B1F3A"/><rect x="3" y="3" width="58" height="58" rx="8" stroke="#C99D44" stroke-width="2"/><path d="M32 10L50 20V23H14V20L32 10Z" fill="#C99D44"/><rect x="16" y="24.5" width="32" height="2.5" fill="#F3E5C0"/><rect x="19" y="29" width="4" height="17" rx="0.8" fill="#FFFFFF"/><rect x="26.5" y="29" width="4" height="17" rx="0.8" fill="#FFFFFF"/><rect x="33.5" y="29" width="4" height="17" rx="0.8" fill="#FFFFFF"/><rect x="41" y="29" width="4" height="17" rx="0.8" fill="#FFFFFF"/><rect x="15" y="47.5" width="34" height="3" rx="1" fill="#C99D44"/><rect x="12" y="52" width="40" height="3" rx="1" fill="#8C1D24"/></svg>`;

function resizeLogoImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca berkas logo."));
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      if (file.type === "image/svg+xml") {
        if (rawUrl.length > 120000) {
          reject(new Error("Ukuran file SVG terlalu besar (maksimal ~90 KB)."));
          return;
        }
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Berkas gambar tidak valid."));
      img.onload = () => {
        const maxDim = 160;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function mountAdminWorkspace(callbacks) {
  const {
    onActiveNavChange,
    onBadgesChange,
    onNotice,
    onClearNotice,
    onSearchPlaceholderChange,
    onCloseSidebar
  } = callbacks;

  const state = {
    view: "dashboard",
    dirtyForm: false,
    weekOffset: 0,
    globalQuery: "",
    globalScope: "jadwal",
    jadwal: { scope: "semua", search: "", category: "Semua", status: "Semua", page: 1, pageSize: 10, confirmDeleteId: null },
    produksi: { search: "", category: "Semua", draggedId: null, justPublishedId: null },
    arsip: {
      search: "",
      category: "Semua",
      month: "Semua",
      statusFilter: "Publikasi",
      layout: "table",
      page: 1,
      pageSize: 10,
      confirmDeleteId: null,
      showCategories: false,
      editingCatId: null,
      confirmDeleteCatId: null
    },
    editor: { itemId: null, startInPreview: false, returnView: "arsip" },
    detail: { itemId: null, returnView: "jadwal" },
    jadwalForm: { editId: null, prefillDate: null, returnView: "jadwal" },
    wa: { itemId: null, returnView: "jadwal" },
    dewanDetail: { dewanId: null, activeMeetingId: null, returnView: "dewan" },
    rapatForm: { editId: null, returnView: "dewan" },
    pengaturan: { returnView: "dashboard" },
    laporan: { category: "Semua", month: "Semua", auditFilter: "Semua" },
    peliput: { search: "", editingId: null, confirmDeleteId: null },
    dewan: {
      tab: "absensi",
      selectedJadwalId: "",
      showPopulatePanel: false,
      populateKomisi: "Semua",
      populateFraksi: "Semua",
      populateDapil: "Semua",
      filterKomisi: "Semua",
      filterFraksi: "Semua",
      filterDapil: "Semua",
      filterStatus: "Semua",
      groupBy: "semua",
      search: "",
      masterSearch: "",
      masterKomisi: "Semua",
      masterFraksi: "Semua",
      masterDapil: "Semua",
      editingId: null,
      confirmDeleteId: null,
      confirmDeleteRapat: false,
      confirmClearMeeting: false,
      confirmBulkHadir: false,
      refSearch: "",
      refEditing: null,
      refConfirmDelete: null
    }
  };

  const dom = {
    get main() { return document.getElementById("main-content"); },
    get globalSearch() { return document.getElementById("global-search-input"); },
    get globalSearchShortcut() { return document.getElementById("global-search-shortcut"); },
    get globalSearchClear() { return document.getElementById("global-search-clear"); },
    get globalSearchPopover() { return document.getElementById("global-search-popover"); },
    get globalSearchBackdrop() { return document.getElementById("global-search-backdrop"); },
    get searchSuggestBackdrop() { return document.getElementById("search-suggest-backdrop"); },
    get searchSuggestionPortal() { return document.getElementById("search-suggestion-portal"); },
    get logoFileInput() { return document.getElementById("logo-file-input"); }
  };

  const lockBodyScroll = (key) => lockScroll(key);
  const unlockBodyScroll = (key) => unlockScroll(key);

  const preserveScroll = (fn) => {
    const prevY = window.scrollY;
    fn();
    requestAnimationFrame(() => window.scrollTo({ top: prevY, behavior: "instant" }));
  };

  const flashButtonLabel = (btn, nextLabel, duration = 1600) => {
    if (!btn || !btn.isConnected) return;
    const span = btn.querySelector("span");
    const target = span || btn;
    if (!btn.dataset.origLabel) btn.dataset.origLabel = target.textContent;
    target.textContent = nextLabel;
    btn.classList.add("btn-success-flash");
    clearTimeout(btn._flashTimer);
    btn._flashTimer = setTimeout(() => {
      if (btn.isConnected) {
        btn.classList.remove("btn-success-flash");
        if (btn.dataset.origLabel) target.textContent = btn.dataset.origLabel;
      }
    }, duration);
  };

  const resolvePrimaryNav = (viewName, fallback = "dashboard") => {
    if (PRIMARY_VIEWS.has(viewName)) return viewName;
    if (viewName === "editor") return "arsip";
    if (viewName === "dewan-detail" || viewName === "rapat-form") return "dewan";
    if (viewName === "detail") return PRIMARY_VIEWS.has(state.detail.returnView) ? state.detail.returnView : "jadwal";
    if (viewName === "jadwal-form") {
      if (state.jadwalForm.returnView === "detail") return resolvePrimaryNav("detail", "jadwal");
      return PRIMARY_VIEWS.has(state.jadwalForm.returnView) ? state.jadwalForm.returnView : "jadwal";
    }
    if (viewName === "wa") {
      if (state.wa.returnView === "detail") return resolvePrimaryNav("detail", "jadwal");
      return PRIMARY_VIEWS.has(state.wa.returnView) ? state.wa.returnView : "jadwal";
    }
    if (viewName === "pengaturan") return "";
    return fallback;
  };

  const buildViewHash = (viewName = state.view) => {
    if (viewName === "detail" && state.detail.itemId) return `#detail/${encodeURIComponent(state.detail.itemId)}`;
    if (viewName === "editor") return state.editor.itemId ? `#editor/${encodeURIComponent(state.editor.itemId)}` : "#editor/baru";
    if (viewName === "jadwal-form") return state.jadwalForm.editId ? `#jadwal-form/${encodeURIComponent(state.jadwalForm.editId)}` : "#jadwal-form/baru";
    if (viewName === "wa" && state.wa.itemId) return `#wa/${encodeURIComponent(state.wa.itemId)}`;
    if (viewName === "dewan-detail" && state.dewanDetail.dewanId) {
      const base = `#dewan-detail/${encodeURIComponent(state.dewanDetail.dewanId)}`;
      return state.dewanDetail.activeMeetingId ? `${base}/${encodeURIComponent(state.dewanDetail.activeMeetingId)}` : base;
    }
    if (viewName === "rapat-form") return state.rapatForm.editId ? `#rapat-form/${encodeURIComponent(state.rapatForm.editId)}` : "#rapat-form/baru";
    return `#${VIEW_META[viewName] ? viewName : "dashboard"}`;
  };

  const sanitizeRouteId = (raw) => {
    const val = String(raw || "").trim();
    if (!val || val.length > 160 || /[\u0000-\u001F\u007F]/.test(val)) return null;
    return val;
  };

  const applyRouteFromHash = (rawHash = window.location.hash) => {
    const clean = String(rawHash || "").replace(/^#/, "").trim();
    if (!clean || clean.length > 260) {
      state.view = "dashboard";
      return;
    }
    const parts = clean.split("/").map((p) => {
      try { return decodeURIComponent(p); } catch { return p; }
    });
    const head = parts[0];
    const id1 = sanitizeRouteId(parts[1]);
    const id2 = sanitizeRouteId(parts[2]);

    if (head === "detail" && id1) { state.detail.itemId = id1; state.view = "detail"; return; }
    if (head === "editor") { state.editor.itemId = id1 && id1 !== "baru" ? id1 : null; state.editor.startInPreview = false; state.view = "editor"; return; }
    if (head === "jadwal-form") { state.jadwalForm.editId = id1 && id1 !== "baru" ? id1 : null; state.view = "jadwal-form"; return; }
    if (head === "wa" && id1) { state.wa.itemId = id1; state.view = "wa"; return; }
    if (head === "dewan-detail" && id1) { state.dewanDetail.dewanId = id1; state.dewanDetail.activeMeetingId = id2 || null; state.view = "dewan-detail"; return; }
    if (head === "rapat-form") { state.rapatForm.editId = id1 && id1 !== "baru" ? id1 : null; state.view = "rapat-form"; return; }
    if (PRIMARY_VIEWS.has(head) || head === "pengaturan") { state.view = head; return; }
    state.view = "dashboard";
  };

  const requestLeaveForm = (proceedFn) => {
    if (!state.dirtyForm) {
      proceedFn();
      return;
    }
    document.getElementById("unsaved-guard-banner")?.remove();
    const banner = document.createElement("div");
    banner.id = "unsaved-guard-banner";
    banner.className = "mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs";
    banner.setAttribute("role", "alert");
    banner.innerHTML = `
      <div class="flex items-center gap-2 text-amber-950 font-medium">
        ${icon("alertTriangle", "w-4 h-4 text-amber-700 shrink-0")}
        <span>Ada perubahan yang belum disimpan. Keluar dari halaman ini?</span>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button type="button" id="unsaved-stay-btn" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]">Lanjut Mengedit</button>
        <button type="button" id="unsaved-leave-btn" class="btn-danger text-xs py-1 px-2.5 min-h-[30px]">Ya, Tinggalkan</button>
      </div>
    `;
    dom.main?.prepend(banner);
    banner.querySelector("#unsaved-stay-btn")?.addEventListener("click", () => banner.remove());
    banner.querySelector("#unsaved-leave-btn")?.addEventListener("click", () => {
      state.dirtyForm = false;
      banner.remove();
      proceedFn();
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const copyPublicArticleLink = async (articleId, triggerBtn = null) => {
    if (!articleId) return;
    const url = buildPublicArticleUrl(articleId, store.getBranding().publicPortalUrl);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      if (triggerBtn) flashButtonLabel(triggerBtn, "Tersalin");
      onNotice("Tautan berita Portal Publik berhasil disalin ke clipboard.", { tone: "success", autoHideMs: 2800 });
    } else {
      onNotice(`Salin tautan secara manual: ${url}`, { tone: "info", autoHideMs: 5000 });
    }
  };

  const updateNavUI = () => {
    const stats = store.getStats();
    onActiveNavChange(resolvePrimaryNav(state.view, "dashboard"));
    onBadgesChange({
      jadwal: stats.total,
      produksi: stats.total - stats.publikasi,
      arsip: stats.publikasi,
      dewan: store.getDewan().length,
      peliput: store.getPeliput().length
    });
  };

  let lastRenderedViewKey = "";
  let searchCtrl = null;
  let liputanViews = null;
  let arsipLaporanViews = null;
  let peliputViews = null;
  let dewanViews = null;
  let pagesViews = null;

  const navigate = (viewName, extra = {}) => {
    if (!VIEW_META[viewName]) viewName = "dashboard";
    state.view = viewName;
    state.dirtyForm = false;
    state.jadwal.confirmDeleteId = null;
    state.peliput.confirmDeleteId = null;
    state.dewan.confirmDeleteId = null;
    state.dewan.confirmDeleteRapat = false;
    state.dewan.confirmClearMeeting = false;
    state.dewan.confirmBulkHadir = false;
    state.dewan.refEditing = null;
    state.dewan.refConfirmDelete = null;
    const isDewanContext = viewName === "dewan" || viewName === "dewan-detail" || viewName === "rapat-form";
    state.globalScope = isDewanContext ? "dewan" : "jadwal";
    onSearchPlaceholderChange(
      isDewanContext
        ? "Cari anggota dewan, fraksi, komisi, atau dapil..."
        : "Cari jadwal liputan, berita, lokasi, atau tim peliput..."
    );
    document.documentElement.classList.remove("editor-focus-locked", "editor-menu-locked");
    document.body.classList.remove("editor-focus-locked", "editor-menu-locked");

    if (extra.category && viewName === "jadwal") { state.jadwal.category = extra.category; state.jadwal.page = 1; }
    if (extra.status && viewName === "jadwal") { state.jadwal.status = extra.status; state.jadwal.page = 1; }

    const targetHash = buildViewHash(viewName);
    if (window.location.hash !== targetHash) {
      if (extra.replaceHistory) history.replaceState(null, "", targetHash);
      else history.pushState(null, "", targetHash);
    }

    onCloseSidebar?.();
    searchCtrl?.closeGlobalSearchPopover?.();
    searchCtrl?.closeSearchSuggestions?.();
    updateNavUI();
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const bindCommonItemButtons = (root) => {
    root.querySelectorAll("[data-open-detail]").forEach((btn) => {
      btn.addEventListener("click", () => pagesViews.openDetailPage(btn.getAttribute("data-open-detail")));
    });
    root.querySelectorAll("[data-open-composer]").forEach((btn) => {
      btn.addEventListener("click", () => liputanViews.openNewsComposer(btn.getAttribute("data-open-composer")));
    });
    root.querySelectorAll("[data-open-preview]").forEach((btn) => {
      btn.addEventListener("click", () => liputanViews.openNewsComposer(btn.getAttribute("data-open-preview"), { startInPreview: true }));
    });
    root.querySelectorAll("[data-open-wa]").forEach((btn) => {
      btn.addEventListener("click", () => pagesViews.openWhatsAppPage(btn.getAttribute("data-open-wa")));
    });
    root.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => pagesViews.openScheduleFormPage(btn.getAttribute("data-edit-id")));
    });
    root.querySelectorAll("[data-advance-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-advance-id");
        const item = store.getById(id);
        if (!item) return;
        const idx = STAGES.indexOf(item.status);
        if (idx === -1 || idx >= STAGES.length - 1) return;
        liputanViews.handleMoveItemStage(id, STAGES[idx + 1]);
      });
    });
    root.querySelectorAll("[data-copy-public-link]").forEach((btn) => {
      btn.addEventListener("click", () => copyPublicArticleLink(btn.getAttribute("data-copy-public-link"), btn));
    });
    root.querySelectorAll("[data-jump-arsip]").forEach((btn) => {
      btn.addEventListener("click", () => navigate("arsip"));
    });
  };

  function renderCurrentView() {
    if (!dom.main) return;
    updateNavUI();
    const viewKey = `${state.view}:${state.detail.itemId || ""}:${state.editor.itemId || ""}:${state.jadwalForm.editId || ""}:${state.dewanDetail.dewanId || ""}:${state.rapatForm.editId || ""}`;
    const isRouteChange = viewKey !== lastRenderedViewKey;
    lastRenderedViewKey = viewKey;
    switch (state.view) {
      case "jadwal": liputanViews.renderJadwal(); break;
      case "produksi": liputanViews.renderProduksi(); break;
      case "arsip": arsipLaporanViews.renderArsip(); break;
      case "editor": liputanViews.renderEditorBeritaView(); break;
      case "detail": pagesViews.renderDetailPageView(); break;
      case "jadwal-form": pagesViews.renderScheduleFormPageView(); break;
      case "wa": pagesViews.renderWhatsAppPageView(); break;
      case "dewan-detail": dewanViews.renderDewanDetailPageView(); break;
      case "rapat-form": dewanViews.renderRapatFormPageView(); break;
      case "pengaturan": pagesViews.renderOrgSettingsPageView(); break;
      case "laporan": arsipLaporanViews.renderLaporan(); break;
      case "peliput": peliputViews.renderPeliputView(); break;
      case "dewan": dewanViews.renderDewanView(); break;
      case "dashboard":
      default: liputanViews.renderDashboard(); break;
    }
    if (isRouteChange && dom.main) {
      dom.main.classList.remove("view-enter");
      void dom.main.offsetWidth;
      dom.main.classList.add("view-enter");
      animateAdminView(dom.main);
    }
  }

  const ctx = {
    store,
    state,
    dom,
    DEFAULT_CREST_SVG,
    clearInlineNotice: onClearNotice,
    setInlineNotice: onNotice,
    flashButtonLabel,
    openSidebar: () => {},
    closeSidebar: () => onCloseSidebar?.(),
    lockBodyScroll,
    unlockBodyScroll,
    preserveScroll,
    navigate,
    updateNavUI,
    requestLeaveForm,
    copyPublicArticleLink,
    bindCommonItemButtons,
    renderCurrentView
  };

  searchCtrl = createSearchController(ctx);
  Object.assign(ctx, searchCtrl);
  liputanViews = createLiputanViews(ctx);
  Object.assign(ctx, liputanViews);
  arsipLaporanViews = createArsipLaporanViews(ctx);
  Object.assign(ctx, arsipLaporanViews);
  peliputViews = createPeliputViews(ctx);
  Object.assign(ctx, peliputViews);
  dewanViews = createDewanViews(ctx);
  Object.assign(ctx, dewanViews);
  pagesViews = createPagesViews(ctx);
  Object.assign(ctx, pagesViews);

  initAdminTooltips();

  // Bind Topbar Global Search & Logo File Input & Global Keyboard Shortcuts
  const toggleSearchHint = () => {
    if (!dom.globalSearchShortcut || !dom.globalSearch) return;
    dom.globalSearchShortcut.classList.toggle("hidden", dom.globalSearch.value.trim().length > 0);
  };
  const onGsInput = (e) => {
    if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
    toggleSearchHint();
    searchCtrl.handleGlobalSearchInput(e.target.value, { forceOpen: true });
  };
  const onGsFocus = (e) => searchCtrl.handleGlobalSearchInput(e.target.value, { forceOpen: true });
  const onGsClick = (e) => {
    if (dom.globalSearchPopover?.classList.contains("hidden")) {
      searchCtrl.handleGlobalSearchInput(e.target.value, { forceOpen: true });
    }
  };
  const onGsClear = (e) => {
    e.stopPropagation();
    if (dom.globalSearch) dom.globalSearch.value = "";
    toggleSearchHint();
    searchCtrl.handleGlobalSearchInput("", { forceOpen: true });
    dom.globalSearch?.focus({ preventScroll: true });
  };
  const onGsBackdrop = () => {
    searchCtrl.closeGlobalSearchPopover();
    dom.globalSearch?.blur();
  };
  const onSuggestBackdrop = () => {
    const activeInput = searchCtrl.getActiveSuggestionInput();
    searchCtrl.closeSearchSuggestions();
    activeInput?.blur();
  };

  dom.globalSearch?.addEventListener("input", onGsInput);
  dom.globalSearch?.addEventListener("focus", onGsFocus);
  dom.globalSearch?.addEventListener("click", onGsClick);
  dom.globalSearch?.addEventListener("keydown", searchCtrl.handleGlobalSearchKeydown);
  dom.globalSearchClear?.addEventListener("click", onGsClear);
  dom.globalSearchBackdrop?.addEventListener("click", onGsBackdrop);
  dom.searchSuggestBackdrop?.addEventListener("click", onSuggestBackdrop);

  let isUploadingLogo = false;
  const onLogoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || isUploadingLogo) return;
    const offlineErr = validateOnlineForAction("mengunggah logo instansi");
    if (offlineErr) { e.target.value = ""; onNotice(offlineErr, { tone: "warning", autoHideMs: 5000 }); return; }
    const logoErr = await validateLogoFile(file);
    if (logoErr) { e.target.value = ""; onNotice(logoErr, { tone: "warning", autoHideMs: 5000 }); return; }
    isUploadingLogo = true;
    try {
      if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "")) {
        const dataUrl = await resizeLogoImage(file);
        store.updateBranding({ logoDataUrl: dataUrl, logoUrl: "", logoPath: "" });
      } else {
        const uploaded = await store.uploadBrandingLogo(file);
        store.updateBranding(uploaded);
      }
      onClearNotice();
      if (state.view === "pengaturan") pagesViews.renderOrgSettingsPageView();
    } catch (err) {
      onNotice(err.message || "Gagal memproses berkas logo.", { tone: "warning", autoHideMs: 5000 });
    } finally {
      isUploadingLogo = false;
      e.target.value = "";
    }
  };
  dom.logoFileInput?.addEventListener("change", onLogoChange);

  const onDocClick = (e) => {
    if (
      dom.globalSearchPopover &&
      !dom.globalSearchPopover.contains(e.target) &&
      e.target !== dom.globalSearch &&
      !(dom.globalSearchClear && dom.globalSearchClear.contains(e.target))
    ) {
      searchCtrl.closeGlobalSearchPopover();
    }
    const activeInput = searchCtrl.getActiveSuggestionInput();
    if (activeInput && dom.searchSuggestionPortal && !dom.searchSuggestionPortal.contains(e.target) && e.target !== activeInput) {
      searchCtrl.closeSearchSuggestions();
    }
  };
  const onDocKeydown = (e) => {
    if (e.key === "Escape") {
      if (dom.globalSearchPopover && !dom.globalSearchPopover.classList.contains("hidden")) {
        searchCtrl.closeGlobalSearchPopover();
        dom.globalSearch?.blur();
        return;
      }
    }
    if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || document.activeElement?.isContentEditable) return;
    e.preventDefault();
    dom.globalSearch?.focus({ preventScroll: true });
  };
  const onDocError = (e) => {
    const target = e.target;
    if (target && target.tagName === "IMG" && target.getAttribute("data-avatar-img") === "true") {
      target.classList.add("hidden");
      const fallback = target.nextElementSibling;
      if (fallback) {
        fallback.classList.remove("hidden");
        fallback.classList.add("flex");
      }
    }
  };
  const onResize = () => {
    searchCtrl.repositionActiveSuggestion();
    if (window.innerWidth >= 1024) onCloseSidebar?.();
  };
  const onScroll = (e) => {
    if (dom.searchSuggestionPortal && !dom.searchSuggestionPortal.classList.contains("hidden")) {
      if (e.target && dom.searchSuggestionPortal.contains(e.target)) return;
      searchCtrl.closeSearchSuggestions();
    }
  };

  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onDocKeydown);
  document.addEventListener("error", onDocError, true);
  window.addEventListener("resize", onResize);
  window.addEventListener("scroll", onScroll, true);

  const INLINE_SEARCH_IDS = new Set([
    "jadwal-search-input", "kanban-search-input", "arsip-search-input",
    "peliput-search-input", "dewan-absensi-search", "dewan-master-search", "dewan-ref-search"
  ]);
  const isInlineFormActive = () => {
    const active = document.activeElement;
    if (active?.closest?.("#peliput-page-form, #dewan-master-form, [data-meta-add-form], [data-meta-edit-form], [data-absen-note-form], #arsip-add-cat-form, [data-cat-edit-form]")) {
      return true;
    }
    if (state.view === "peliput" && state.peliput.editingId) return true;
    if (state.view === "dewan" && state.dewan.tab === "master" && state.dewan.editingId) return true;
    if (state.view === "dewan" && state.dewan.tab === "referensi" && state.dewan.refEditing) return true;
    if (state.view === "arsip" && state.arsip.editingCatId) return true;
    return false;
  };

  const unsubStore = store.subscribe(() => {
    if (store.getCloudStatus().authState !== "authenticated") return;
    if (FORM_VIEWS.has(state.view)) { updateNavUI(); return; }
    if (state.view === "dewan" && state.dewan.tab === "absensi" && document.getElementById("dewan-absensi-body")) {
      updateNavUI();
      dewanViews.syncDewanAbsensiLive();
      return;
    }
    const activeId = document.activeElement?.id || "";
    if (INLINE_SEARCH_IDS.has(activeId) || isInlineFormActive()) {
      updateNavUI();
      if (state.view === "jadwal") liputanViews.renderJadwalListOnly?.();
      else if (state.view === "produksi") liputanViews.renderProduksiBoardOnly?.();
      else if (state.view === "arsip") arsipLaporanViews.renderArsipBodyOnly?.();
      else if (state.view === "peliput") peliputViews.renderPeliputListOnly?.();
      else if (state.view === "dewan" && state.dewan.tab === "master") dewanViews.renderDewanMasterListOnly?.();
      else if (state.view === "dewan" && state.dewan.tab === "referensi") dewanViews.renderDewanReferensiCardsOnly?.();
      return;
    }
    preserveScroll(() => renderCurrentView());
  });

  const syncScopeFromView = () => {
    const isDewanContext = state.view === "dewan" || state.view === "dewan-detail" || state.view === "rapat-form";
    state.globalScope = isDewanContext ? "dewan" : "jadwal";
    onSearchPlaceholderChange(
      isDewanContext
        ? "Cari anggota dewan, fraksi, komisi, atau dapil..."
        : "Cari jadwal liputan, berita, lokasi, atau tim peliput..."
    );
  };

  const handleHistoryNav = () => {
    state.dirtyForm = false;
    applyRouteFromHash(window.location.hash);
    searchCtrl.closeSearchSuggestions();
    searchCtrl.closeGlobalSearchPopover();
    syncScopeFromView();
    if (store.getCloudStatus().authState === "authenticated") renderCurrentView();
  };

  window.addEventListener("popstate", handleHistoryNav);
  window.addEventListener("hashchange", handleHistoryNav);

  applyRouteFromHash(window.location.hash);
  syncScopeFromView();
  renderCurrentView();

  return {
    navigateSafe: (target) => requestLeaveForm(() => navigate(target)),
    openSettingsSafe: () => requestLeaveForm(() => pagesViews.openOrgSettingsPage()),
    logoutSafe: () => requestLeaveForm(async () => { await store.signOutFirebaseOperator(); }),
    destroy: () => {
      unsubStore?.();
      dom.globalSearch?.removeEventListener("input", onGsInput);
      dom.globalSearch?.removeEventListener("focus", onGsFocus);
      dom.globalSearch?.removeEventListener("click", onGsClick);
      dom.globalSearch?.removeEventListener("keydown", searchCtrl.handleGlobalSearchKeydown);
      dom.globalSearchClear?.removeEventListener("click", onGsClear);
      dom.globalSearchBackdrop?.removeEventListener("click", onGsBackdrop);
      dom.searchSuggestBackdrop?.removeEventListener("click", onSuggestBackdrop);
      dom.logoFileInput?.removeEventListener("change", onLogoChange);
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onDocKeydown);
      document.removeEventListener("error", onDocError, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("popstate", handleHistoryNav);
      window.removeEventListener("hashchange", handleHistoryNav);
      unlockBodyScroll();
    }
  };
}
