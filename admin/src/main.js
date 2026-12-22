import "./style.css";
import { store, CONSTANTS } from "./store.js";
import { initInspectProtection } from "./protect.js";
import {
  icon,
  esc,
  computeInitials,
  buildPublicArticleUrl,
  copyTextToClipboard
} from "./utils.js";
import {
  bindLiveErrorClear,
  clearFormErrors,
  applyValidationErrors,
  validateEmail,
  validatePassword,
  validateLogoFile,
  validateOnlineForAction
} from "./validation.js";
import { createSearchController } from "./search.js";
import { initAdminTooltips, animateAdminView } from "./motion.js";
import { createLiputanViews } from "./views/liputan.js";
import { createArsipLaporanViews } from "./views/arsip-laporan.js";
import { createPeliputViews } from "./views/peliput.js";
import { createDewanViews } from "./views/dewan.js";
import { createPagesViews } from "./views/pages.js";
import { initChatbotDrawer } from "./chatbot/widget.js";
import { getActiveComposerContext } from "./news-composer.js";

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

  const state = {
    view: "dashboard",
    dirtyForm: false,
    weekOffset: 0,
    globalQuery: "",
    globalScope: "jadwal",
    jadwal: {
      scope: "semua",
      search: "",
      category: "Semua",
      status: "Semua",
      page: 1,
      pageSize: 10,
      confirmDeleteId: null
    },
    produksi: {
      search: "",
      category: "Semua",
      draggedId: null,
      justPublishedId: null
    },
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
    editor: {
      itemId: null,
      startInPreview: false,
      returnView: "arsip"
    },
    detail: {
      itemId: null,
      returnView: "jadwal"
    },
    jadwalForm: {
      editId: null,
      prefillDate: null,
      returnView: "jadwal"
    },
    wa: {
      itemId: null,
      returnView: "jadwal"
    },
    dewanDetail: {
      dewanId: null,
      activeMeetingId: null,
      returnView: "dewan"
    },
    rapatForm: {
      editId: null,
      returnView: "dewan"
    },
    pengaturan: {
      returnView: "dashboard"
    },
    laporan: {
      category: "Semua",
      month: "Semua",
      auditFilter: "Semua"
    },
    peliput: {
      search: "",
      editingId: null,
      confirmDeleteId: null
    },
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

  /* DOM References */
  const dom = {
    appShell: document.getElementById("app-shell"),
    sidebar: document.getElementById("sidebar"),
    sidebarOverlay: document.getElementById("sidebar-overlay"),
    sidebarOpenBtn: document.getElementById("sidebar-open-btn"),
    sidebarCloseBtn: document.getElementById("sidebar-close-btn"),
    breadcrumb: document.getElementById("topbar-breadcrumb"),
    globalSearch: document.getElementById("global-search-input"),
    globalSearchShortcut: document.getElementById("global-search-shortcut"),
    globalSearchClear: document.getElementById("global-search-clear"),
    globalSearchPopover: document.getElementById("global-search-popover"),
    globalSearchBackdrop: document.getElementById("global-search-backdrop"),
    main: document.getElementById("main-content"),
    searchSuggestBackdrop: document.getElementById("search-suggest-backdrop"),
    searchSuggestionPortal: document.getElementById("search-suggestion-portal"),
    inlineStatusBar: document.getElementById("inline-status-bar"),
    badgeJadwal: document.getElementById("nav-badge-jadwal"),
    badgeProduksi: document.getElementById("nav-badge-produksi"),
    badgeArsip: document.getElementById("nav-badge-arsip"),
    badgeDewan: document.getElementById("nav-badge-dewan"),
    badgePeliput: document.getElementById("nav-badge-peliput"),
    dataBackupBtn: document.getElementById("btn-data-backup"),
    topbarSyncBtn: document.getElementById("topbar-sync-btn"),
    topbarSyncDot: document.getElementById("topbar-sync-dot"),
    topbarSyncLabel: document.getElementById("topbar-sync-label"),
    brandCrumb: document.getElementById("topbar-brand-crumb"),
    brandLogoWrap: document.getElementById("brand-logo-wrap"),
    brandTitle: document.getElementById("brand-title"),
    brandOrgFooter: document.getElementById("brand-org-footer"),
    brandSubtitle: document.getElementById("brand-subtitle"),
    orgSettingsBtn: document.getElementById("btn-org-settings"),
    profileAvatar: document.getElementById("topbar-profile-avatar"),
    profileName: document.getElementById("topbar-profile-name"),
    profileRole: document.getElementById("topbar-profile-role"),
    topbarLogoutBtn: document.getElementById("topbar-logout-btn"),
    logoFileInput: document.getElementById("logo-file-input"),
    authLoginScreen: document.getElementById("auth-login-screen"),
    authCheckingBox: document.getElementById("auth-checking-box"),
    authLoginForm: document.getElementById("auth-login-form"),
    authEmailInput: document.getElementById("auth-email-input"),
    authPasswordInput: document.getElementById("auth-password-input"),
    authTogglePw: document.getElementById("auth-toggle-pw"),
    authLoginSubmit: document.getElementById("auth-login-submit"),
    authLoginError: document.getElementById("auth-login-error"),
    lockLogoWrap: document.getElementById("lock-logo-wrap"),
    authLockHeading: document.getElementById("auth-lock-heading")
  };

  let inlineNoticeTimer = null;

  function clearInlineNotice() {
    clearTimeout(inlineNoticeTimer);
    if (!dom.inlineStatusBar) return;
    dom.inlineStatusBar.classList.add("hidden");
    dom.inlineStatusBar.innerHTML = "";
  }

  function setInlineNotice(message, { tone = "warning", autoHideMs = 0 } = {}) {
    clearTimeout(inlineNoticeTimer);
    if (!dom.inlineStatusBar || !message) return;
    const tones = {
      success: {
        box: "bg-emerald-50 border-emerald-300 text-emerald-950",
        bar: "bg-emerald-600/75",
        ico: "checkCircle"
      },
      error: {
        box: "bg-red-50 border-red-300 text-red-950",
        bar: "bg-red-600/75",
        ico: "alertTriangle"
      },
      warning: {
        box: "bg-amber-50 border-amber-300 text-amber-950",
        bar: "bg-amber-600/75",
        ico: "alertTriangle"
      },
      info: {
        box: "bg-parliament-50 border-[#B9CEE9] text-parliament-950",
        bar: "bg-zinc-900/70",
        ico: "info"
      }
    };
    const t = tones[tone] || tones.info;
    dom.inlineStatusBar.className = `no-print relative overflow-hidden border-b px-4 sm:px-6 lg:px-8 py-2.5 text-xs font-medium inline-bar-enter ${t.box}`;
    dom.inlineStatusBar.innerHTML = `
      <div class="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0">
          ${icon(t.ico, "w-4 h-4 shrink-0")}
          <span class="leading-snug">${esc(message)}</span>
        </div>
        <button type="button" id="inline-notice-close" class="p-1 rounded hover:bg-black/5 shrink-0" aria-label="Tutup pemberitahuan">
          ${icon("x", "w-3.5 h-3.5")}
        </button>
      </div>
      ${autoHideMs > 0 ? `<div class="notice-progress-track"><div class="notice-progress-bar ${t.bar}" style="--notice-ms:${autoHideMs}ms;"></div></div>` : ""}
    `;
    dom.inlineStatusBar.querySelector("#inline-notice-close")?.addEventListener("click", clearInlineNotice);
    if (autoHideMs > 0) {
      inlineNoticeTimer = setTimeout(clearInlineNotice, autoHideMs);
    }
  }

  function flashButtonLabel(btn, nextLabel, duration = 1600) {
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
  }

  const activeScrollLocks = new Set();

  function lockBodyScroll(key) {
    if (!key) return;
    activeScrollLocks.add(key);
    document.documentElement.classList.add("scroll-locked");
    document.body.classList.add("scroll-locked");
  }

  function unlockBodyScroll(key) {
    if (key) activeScrollLocks.delete(key);
    else activeScrollLocks.clear();
    if (activeScrollLocks.size === 0) {
      document.documentElement.classList.remove("scroll-locked");
      document.body.classList.remove("scroll-locked");
    }
  }

  function preserveScroll(fn) {
    const prevY = window.scrollY;
    fn();
    requestAnimationFrame(() => {
      window.scrollTo({ top: prevY, behavior: "instant" });
    });
  }

  function openSidebar() {
    dom.sidebar.classList.remove("-translate-x-full");
    dom.sidebarOverlay.classList.remove("hidden");
    lockBodyScroll("sidebar");
  }

  function closeSidebar() {
    dom.sidebar.classList.add("-translate-x-full");
    dom.sidebarOverlay.classList.add("hidden");
    unlockBodyScroll("sidebar");
  }

  function resolvePrimaryNav(viewName, fallback = "dashboard") {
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
  }

  function buildViewHash(viewName = state.view) {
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
  }

  function sanitizeRouteId(raw) {
    const val = String(raw || "").trim();
    if (!val || val.length > 160 || /[\u0000-\u001F\u007F]/.test(val)) return null;
    return val;
  }

  function applyRouteFromHash(rawHash = window.location.hash) {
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

    if (head === "detail" && id1) {
      state.detail.itemId = id1;
      state.view = "detail";
      return;
    }
    if (head === "editor") {
      state.editor.itemId = id1 && id1 !== "baru" ? id1 : null;
      state.editor.startInPreview = false;
      state.view = "editor";
      return;
    }
    if (head === "jadwal-form") {
      state.jadwalForm.editId = id1 && id1 !== "baru" ? id1 : null;
      state.view = "jadwal-form";
      return;
    }
    if (head === "wa" && id1) {
      state.wa.itemId = id1;
      state.view = "wa";
      return;
    }
    if (head === "dewan-detail" && id1) {
      state.dewanDetail.dewanId = id1;
      state.dewanDetail.activeMeetingId = id2 || null;
      state.view = "dewan-detail";
      return;
    }
    if (head === "rapat-form") {
      state.rapatForm.editId = id1 && id1 !== "baru" ? id1 : null;
      state.view = "rapat-form";
      return;
    }
    if (PRIMARY_VIEWS.has(head) || head === "pengaturan") {
      state.view = head;
      return;
    }
    state.view = "dashboard";
  }

  function requestLeaveForm(proceedFn) {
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
  }

  async function copyPublicArticleLink(articleId, triggerBtn = null) {
    if (!articleId) return;
    const url = buildPublicArticleUrl(articleId, store.getBranding().publicPortalUrl);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      if (triggerBtn) flashButtonLabel(triggerBtn, "Tersalin");
      setInlineNotice("Tautan berita Portal Publik berhasil disalin ke clipboard.", { tone: "success", autoHideMs: 2800 });
    } else {
      setInlineNotice(`Salin tautan secara manual: ${url}`, { tone: "info", autoHideMs: 5000 });
    }
  }

  function navigate(viewName, extra = {}) {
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
    if (dom.globalSearch) {
      dom.globalSearch.placeholder = isDewanContext
        ? "Cari anggota dewan, fraksi, komisi, atau dapil..."
        : "Cari jadwal liputan, berita, lokasi, atau tim peliput...";
    }
    document.documentElement.classList.remove("editor-focus-locked", "editor-menu-locked");
    document.body.classList.remove("editor-focus-locked", "editor-menu-locked");

    if (extra.category && viewName === "jadwal") {
      state.jadwal.category = extra.category;
      state.jadwal.page = 1;
    }
    if (extra.status && viewName === "jadwal") {
      state.jadwal.status = extra.status;
      state.jadwal.page = 1;
    }

    const targetHash = buildViewHash(viewName);
    if (window.location.hash !== targetHash) {
      if (extra.replaceHistory) {
        history.replaceState(null, "", targetHash);
      } else {
        history.pushState(null, "", targetHash);
      }
    }

    closeSidebar();
    closeGlobalSearchPopover();
    closeSearchSuggestions();
    updateNavUI();
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function updateNavUI() {
    const stats = store.getStats();
    const peliputCount = store.getPeliput().length;
    const dewanCount = store.getDewan().length;
    const activeNavKey = resolvePrimaryNav(state.view, "dashboard");
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      const isActive = activeNavKey !== "" && btn.getAttribute("data-nav") === activeNavKey;
      btn.classList.toggle("is-active", isActive);
      if (isActive) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    if (dom.breadcrumb) dom.breadcrumb.textContent = VIEW_META[state.view]?.label || "Dashboard";
    dom.badgeJadwal.textContent = String(stats.total);
    dom.badgeProduksi.textContent = String(stats.total - stats.publikasi);
    dom.badgeArsip.textContent = String(stats.publikasi);
    if (dom.badgeDewan) dom.badgeDewan.textContent = String(dewanCount);
    if (dom.badgePeliput) dom.badgePeliput.textContent = String(peliputCount);
  }

  

  function bindCommonItemButtons(root) {
    root.querySelectorAll("[data-open-detail]").forEach((btn) => {
      btn.addEventListener("click", () => openDetailPage(btn.getAttribute("data-open-detail")));
    });
    root.querySelectorAll("[data-open-composer]").forEach((btn) => {
      btn.addEventListener("click", () => openNewsComposer(btn.getAttribute("data-open-composer")));
    });
    root.querySelectorAll("[data-open-preview]").forEach((btn) => {
      btn.addEventListener("click", () => openNewsComposer(btn.getAttribute("data-open-preview"), { startInPreview: true }));
    });
    root.querySelectorAll("[data-open-wa]").forEach((btn) => {
      btn.addEventListener("click", () => openWhatsAppPage(btn.getAttribute("data-open-wa")));
    });
    root.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => openScheduleFormPage(btn.getAttribute("data-edit-id")));
    });
    root.querySelectorAll("[data-advance-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-advance-id");
        const item = store.getById(id);
        if (!item) return;
        const idx = STAGES.indexOf(item.status);
        if (idx === -1 || idx >= STAGES.length - 1) return;
        handleMoveItemStage(id, STAGES[idx + 1]);
      });
    });
    root.querySelectorAll("[data-copy-public-link]").forEach((btn) => {
      btn.addEventListener("click", () => copyPublicArticleLink(btn.getAttribute("data-copy-public-link"), btn));
    });
    root.querySelectorAll("[data-jump-arsip]").forEach((btn) => {
      btn.addEventListener("click", () => navigate("arsip"));
    });
  }

  function updateSyncStatusUI(status = store.getConnectionStatus()) {
    const cloud = status.cloud || store.getCloudStatus();
    const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;
    const fbOn = Boolean(cloud?.firebaseEnabled);

    let label = "Terputus";
    let dotCls = "bg-red-600";
    let pillCls = "border-red-300 bg-red-50 text-red-800 hover:bg-red-100";
    let title = "Sinkronisasi terputus — klik untuk mencoba menyambung ulang";

    if (isOffline) {
      label = "Terputus";
      dotCls = "bg-red-600";
      pillCls = "border-red-300 bg-red-50 text-red-800 hover:bg-red-100";
      title = "Tidak ada koneksi internet — klik untuk mencoba menyinkronkan";
    } else if (fbOn && (cloud.firebaseState === "syncing" || cloud.firebaseState === "connecting")) {
      label = "Menyinkronkan...";
      dotCls = "bg-amber-500";
      pillCls = "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100";
      title = "Sedang menyinkronkan data dengan server...";
    } else if (fbOn && (cloud.firebaseState === "error" || cloud.firebaseState === "auth_required")) {
      label = "Terputus";
      dotCls = "bg-red-600";
      pillCls = "border-red-300 bg-red-50 text-red-800 hover:bg-red-100";
      title = cloud.lastError ? `Sinkronisasi gagal: ${cloud.lastError}` : "Sinkronisasi terputus — klik untuk mencoba ulang";
    } else if (fbOn) {
      label = "Tersinkron";
      dotCls = "bg-emerald-600";
      pillCls = "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100";
      title = "Data tersinkron otomatis — klik untuk menyegarkan";
    }

    if (dom.topbarSyncBtn && dom.topbarSyncDot && dom.topbarSyncLabel) {
      dom.topbarSyncBtn.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors shrink-0 ${pillCls}`;
      dom.topbarSyncBtn.setAttribute("data-tip", title);
      dom.topbarSyncBtn.removeAttribute("title");
      dom.topbarSyncDot.className = `w-2 h-2 rounded-full shrink-0 ${dotCls}`;
      dom.topbarSyncLabel.textContent = label;
    }
  }

  const DEFAULT_CREST_SVG = `<svg viewBox="0 0 64 64" class="w-full h-full" fill="none" aria-hidden="true"><rect width="64" height="64" rx="10" fill="#0B1F3A"/><rect x="3" y="3" width="58" height="58" rx="8" stroke="#C99D44" stroke-width="2"/><path d="M32 10L50 20V23H14V20L32 10Z" fill="#C99D44"/><rect x="16" y="24.5" width="32" height="2.5" fill="#F3E5C0"/><rect x="19" y="29" width="4" height="17" rx="0.8" fill="#FFFFFF"/><rect x="26.5" y="29" width="4" height="17" rx="0.8" fill="#FFFFFF"/><rect x="33.5" y="29" width="4" height="17" rx="0.8" fill="#FFFFFF"/><rect x="41" y="29" width="4" height="17" rx="0.8" fill="#FFFFFF"/><rect x="15" y="47.5" width="34" height="3" rx="1" fill="#C99D44"/><rect x="12" y="52" width="40" height="3" rx="1" fill="#8C1D24"/></svg>`;

  function applyBrandingUI(branding = store.getBranding()) {
    const cloud = store.getCloudStatus();
    if (dom.brandTitle) dom.brandTitle.textContent = "Panel Humas";
    if (dom.brandOrgFooter) dom.brandOrgFooter.textContent = branding.orgName || "DPRD Kabupaten Brebes";
    if (dom.brandCrumb) dom.brandCrumb.textContent = branding.orgName;
    if (dom.brandSubtitle) dom.brandSubtitle.textContent = branding.subtitle || "Sekretariat DPRD";
    if (dom.profileName) dom.profileName.textContent = branding.orgName;
    if (dom.profileRole) dom.profileRole.textContent = cloud.operatorEmail || branding.roleLabel;
    if (dom.authLockHeading) dom.authLockHeading.textContent = branding.orgName;

    const logoHtml = branding.logoDataUrl
      ? `<img src="${esc(branding.logoDataUrl)}" alt="Logo ${esc(branding.orgName)}" class="w-full h-full object-contain p-1 bg-white" />`
      : DEFAULT_CREST_SVG;

    if (dom.brandLogoWrap) dom.brandLogoWrap.innerHTML = logoHtml;
    if (dom.lockLogoWrap) dom.lockLogoWrap.innerHTML = logoHtml;
    if (dom.profileAvatar) {
      dom.profileAvatar.innerHTML = branding.logoDataUrl
        ? `<img src="${esc(branding.logoDataUrl)}" alt="Logo" class="w-full h-full object-contain p-0.5 bg-white" />`
        : esc(computeInitials(branding.orgName));
    }
  }

  let lastAppliedAuthState = "";

  function applyFirebaseAuthGateUI(status = store.getConnectionStatus()) {
    const cloud = status?.cloud || store.getCloudStatus();
    const authState = cloud.authState || "unauthenticated";

    if (dom.profileRole) {
      dom.profileRole.textContent = cloud.operatorEmail || store.getBranding().roleLabel;
    }

    if (authState === "authenticated") {
      dom.authLoginScreen?.classList.add("hidden");
      dom.appShell?.classList.remove("hidden");
      unlockBodyScroll("auth-gate");
      if (lastAppliedAuthState !== "authenticated") {
        lastAppliedAuthState = "authenticated";
        renderCurrentView();
      }
      return;
    }

    dom.appShell?.classList.add("hidden");
    dom.authLoginScreen?.classList.remove("hidden");
    closeSidebar();
    closeGlobalSearchPopover();
    closeSearchSuggestions();
    lockBodyScroll("auth-gate");
    document.documentElement.classList.remove("editor-focus-locked", "editor-menu-locked");
    document.body.classList.remove("editor-focus-locked", "editor-menu-locked");

    if (authState === "checking") {
      lastAppliedAuthState = "checking";
      dom.authCheckingBox?.classList.remove("hidden");
      dom.authLoginForm?.classList.add("hidden");
    } else {
      const switchedToLogin = lastAppliedAuthState !== "unauthenticated";
      lastAppliedAuthState = "unauthenticated";
      dom.authCheckingBox?.classList.add("hidden");
      dom.authLoginForm?.classList.remove("hidden");
      if (window.location.hash) {
        history.replaceState(null, "", window.location.pathname);
      }
      if (switchedToLogin) {
        clearFormErrors(dom.authLoginForm);
        if (dom.authPasswordInput) dom.authPasswordInput.value = "";
        dom.authLoginError?.classList.add("hidden");
        setTimeout(() => dom.authEmailInput?.focus(), 40);
      }
    }
  }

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


  const ctx = {
    store,
    state,
    dom,
    DEFAULT_CREST_SVG,
    clearInlineNotice,
    setInlineNotice,
    flashButtonLabel,
    openSidebar,
    closeSidebar,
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

  const searchCtrl = createSearchController(ctx);
  Object.assign(ctx, searchCtrl);

  const liputanViews = createLiputanViews(ctx);
  Object.assign(ctx, liputanViews);

  const arsipLaporanViews = createArsipLaporanViews(ctx);
  Object.assign(ctx, arsipLaporanViews);

  const peliputViews = createPeliputViews(ctx);
  Object.assign(ctx, peliputViews);

  const dewanViews = createDewanViews(ctx);
  Object.assign(ctx, dewanViews);

  const pagesViews = createPagesViews(ctx);
  Object.assign(ctx, pagesViews);

  const {
    getActiveSuggestionInput,
    repositionActiveSuggestion,
    closeSearchSuggestions,
    closeGlobalSearchPopover,
    handleGlobalSearchInput,
    handleGlobalSearchKeydown
  } = searchCtrl;
  const {
    renderDashboard,
    renderJadwal,
    renderJadwalListOnly,
    renderProduksi,
    renderProduksiBoardOnly,
    handleMoveItemStage,
    openNewsComposer,
    renderEditorBeritaView
  } = liputanViews;
  const { renderArsip, renderArsipBodyOnly, renderLaporan } = arsipLaporanViews;
  const { renderPeliputView, renderPeliputListOnly } = peliputViews;
  const {
    renderDewanView,
    renderRapatFormPageView,
    syncDewanAbsensiLive,
    renderDewanMasterListOnly,
    renderDewanReferensiCardsOnly,
    renderDewanDetailPageView
  } = dewanViews;
  const {
    openScheduleFormPage,
    renderScheduleFormPageView,
    openDetailPage,
    renderDetailPageView,
    openWhatsAppPage,
    renderWhatsAppPageView,
    openOrgSettingsPage,
    renderOrgSettingsPageView
  } = pagesViews;

  let lastRenderedViewKey = "";

  function renderCurrentView() {
    updateNavUI();
    const viewKey = `${state.view}:${state.detail.itemId || ""}:${state.editor.itemId || ""}:${state.jadwalForm.editId || ""}:${state.dewanDetail.dewanId || ""}:${state.rapatForm.editId || ""}`;
    const isRouteChange = viewKey !== lastRenderedViewKey;
    lastRenderedViewKey = viewKey;
    switch (state.view) {
      case "jadwal":
        renderJadwal();
        break;
      case "produksi":
        renderProduksi();
        break;
      case "arsip":
        renderArsip();
        break;
      case "editor":
        renderEditorBeritaView();
        break;
      case "detail":
        renderDetailPageView();
        break;
      case "jadwal-form":
        renderScheduleFormPageView();
        break;
      case "wa":
        renderWhatsAppPageView();
        break;
      case "dewan-detail":
        renderDewanDetailPageView();
        break;
      case "rapat-form":
        renderRapatFormPageView();
        break;
      case "pengaturan":
        renderOrgSettingsPageView();
        break;
      case "laporan":
        renderLaporan();
        break;
      case "peliput":
        renderPeliputView();
        break;
      case "dewan":
        renderDewanView();
        break;
      case "dashboard":
      default:
        renderDashboard();
        break;
    }
    if (isRouteChange && dom.main) {
      dom.main.classList.remove("view-enter");
      void dom.main.offsetWidth;
      dom.main.classList.add("view-enter");
      animateAdminView(dom.main);
    }
  }

  function initApp() {
    initInspectProtection();
    initAdminTooltips();
    dom.sidebarOpenBtn?.addEventListener("click", openSidebar);
    dom.sidebarCloseBtn?.addEventListener("click", closeSidebar);
    dom.sidebarOverlay?.addEventListener("click", closeSidebar);

    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const targetNav = btn.getAttribute("data-nav");
        requestLeaveForm(() => navigate(targetNav));
      });
    });

    dom.dataBackupBtn?.addEventListener("click", () => {
      closeSidebar();
      requestLeaveForm(() => openOrgSettingsPage());
    });

    dom.topbarSyncBtn?.addEventListener("click", async () => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        updateSyncStatusUI();
        setInlineNotice("Tidak ada koneksi internet. Periksa jaringan lalu klik ulang status sinkronisasi.", { tone: "warning" });
        return;
      }
      const res = store.isFirebaseLive()
        ? await store.syncFromFirebase()
        : { ok: false, error: "Konfigurasi Firebase belum aktif." };
      updateSyncStatusUI();
      if (res.ok) {
        clearInlineNotice();
      } else {
        setInlineNotice(res.error || "Gagal menyinkronkan data dengan server.", { tone: "warning" });
      }
    });

    dom.orgSettingsBtn?.addEventListener("click", () => {
      requestLeaveForm(() => openOrgSettingsPage());
    });
    const chatbot = initChatbotDrawer({
      rootEl: document.getElementById("chatbot-drawer-root"),
      store,
      getComposerContext: () => getActiveComposerContext()
    });
    document.getElementById("topbar-chatbot-btn")?.addEventListener("click", () => {
      chatbot.toggle();
    });
    dom.topbarLogoutBtn?.addEventListener("click", async () => {
      requestLeaveForm(async () => {
        await store.signOutFirebaseOperator();
      });
    });

    dom.authTogglePw?.addEventListener("click", () => {
      if (!dom.authPasswordInput) return;
      const isPw = dom.authPasswordInput.type === "password";
      dom.authPasswordInput.type = isPw ? "text" : "password";
      dom.authTogglePw.innerHTML = icon(isPw ? "eyeOff" : "eye", "w-4 h-4");
      dom.authTogglePw.setAttribute("aria-label", isPw ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
    });

    let isUploadingLogo = false;
    dom.logoFileInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file || isUploadingLogo) return;
      const offlineErr = validateOnlineForAction("mengunggah logo instansi");
      if (offlineErr) {
        e.target.value = "";
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 5000 });
        return;
      }
      const logoErr = await validateLogoFile(file);
      if (logoErr) {
        e.target.value = "";
        setInlineNotice(logoErr, { tone: "warning", autoHideMs: 5000 });
        return;
      }
      isUploadingLogo = true;
      try {
        if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "")) {
          const dataUrl = await resizeLogoImage(file);
          store.updateBranding({ logoDataUrl: dataUrl, logoUrl: "", logoPath: "" });
        } else {
          const uploaded = await store.uploadBrandingLogo(file);
          store.updateBranding(uploaded);
        }
        clearInlineNotice();
        if (state.view === "pengaturan") {
          renderOrgSettingsPageView();
        }
      } catch (err) {
        setInlineNotice(err.message || "Gagal memproses berkas logo.", { tone: "warning", autoHideMs: 5000 });
      } finally {
        isUploadingLogo = false;
        e.target.value = "";
      }
    });

    bindLiveErrorClear(dom.authLoginForm);
    let isLoggingIn = false;
    let failedLoginAttempts = 0;
    let loginCooldownUntil = 0;
    dom.authLoginForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isLoggingIn) return;
      const nowMs = Date.now();
      if (nowMs < loginCooldownUntil) {
        const secs = Math.ceil((loginCooldownUntil - nowMs) / 1000);
        if (dom.authLoginError) {
          dom.authLoginError.textContent = `Terlalu banyak percobaan gagal. Tunggu ${secs} detik sebelum mencoba lagi.`;
          dom.authLoginError.classList.remove("hidden");
        }
        return;
      }
      const offlineErr = validateOnlineForAction("masuk ke panel admin");
      if (offlineErr) {
        if (dom.authLoginError) {
          dom.authLoginError.textContent = offlineErr;
          dom.authLoginError.classList.remove("hidden");
        }
        return;
      }
      const email = dom.authEmailInput?.value.trim() || "";
      const password = dom.authPasswordInput?.value || "";
      if (dom.authLoginError) dom.authLoginError.classList.add("hidden");

      const ok = applyValidationErrors(dom.authLoginForm, {
        "#auth-email-input": validateEmail(email),
        "#auth-password-input": validatePassword(password)
      });
      if (!ok) return;

      isLoggingIn = true;
      if (dom.authLoginSubmit) {
        dom.authLoginSubmit.disabled = true;
        dom.authLoginSubmit.textContent = "Memverifikasi...";
      }

      try {
        const res = await store.signInFirebaseOperator(email, password);
        if (!res.ok) {
          failedLoginAttempts += 1;
          if (failedLoginAttempts >= 5) {
            loginCooldownUntil = Date.now() + 15000;
            failedLoginAttempts = 0;
          }
          if (dom.authLoginError) {
            dom.authLoginError.textContent = res.error || "Email atau kata sandi salah.";
            dom.authLoginError.classList.remove("hidden");
          }
          dom.authPasswordInput?.select();
        } else {
          failedLoginAttempts = 0;
          loginCooldownUntil = 0;
        }
      } finally {
        isLoggingIn = false;
        if (dom.authLoginSubmit) {
          dom.authLoginSubmit.disabled = false;
          dom.authLoginSubmit.textContent = "Masuk";
        }
      }
    });

    const toggleSearchHint = () => {
      if (!dom.globalSearchShortcut || !dom.globalSearch) return;
      dom.globalSearchShortcut.classList.toggle("hidden", dom.globalSearch.value.trim().length > 0);
    };
    dom.globalSearch?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      toggleSearchHint();
      handleGlobalSearchInput(e.target.value, { forceOpen: true });
    });
    dom.globalSearch?.addEventListener("focus", (e) => {
      handleGlobalSearchInput(e.target.value, { forceOpen: true });
    });
    dom.globalSearch?.addEventListener("click", (e) => {
      if (dom.globalSearchPopover?.classList.contains("hidden")) {
        handleGlobalSearchInput(e.target.value, { forceOpen: true });
      }
    });
    dom.globalSearch?.addEventListener("keydown", handleGlobalSearchKeydown);
    dom.globalSearchBackdrop?.addEventListener("click", () => {
      closeGlobalSearchPopover();
      dom.globalSearch?.blur();
    });
    dom.searchSuggestBackdrop?.addEventListener("click", () => {
      const activeInput = getActiveSuggestionInput();
      closeSearchSuggestions();
      activeInput?.blur();
    });
    dom.globalSearchClear?.addEventListener("click", (e) => {
      e.stopPropagation();
      dom.globalSearch.value = "";
      toggleSearchHint();
      handleGlobalSearchInput("", { forceOpen: true });
      dom.globalSearch.focus({ preventScroll: true });
    });
    document.addEventListener("click", (e) => {
      if (
        !dom.globalSearchPopover.contains(e.target) &&
        e.target !== dom.globalSearch &&
        !(dom.globalSearchClear && dom.globalSearchClear.contains(e.target))
      ) {
        closeGlobalSearchPopover();
      }
      const activeInput = getActiveSuggestionInput();
      if (
        activeInput &&
        dom.searchSuggestionPortal &&
        !dom.searchSuggestionPortal.contains(e.target) &&
        e.target !== activeInput
      ) {
        closeSearchSuggestions();
      }
    });

    // Delegated Avatar Image Fallback (tanpa inline onerror agar mendukung Strict CSP)
    document.addEventListener("error", (e) => {
      const target = e.target;
      if (target && target.tagName === "IMG" && target.getAttribute("data-avatar-img") === "true") {
        target.classList.add("hidden");
        const fallback = target.nextElementSibling;
        if (fallback) {
          fallback.classList.remove("hidden");
          fallback.classList.add("flex");
        }
      }
    }, true);

    const syncNetworkUI = (announce = false) => {
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      updateSyncStatusUI();
      if (announce) {
        if (offline) {
          setInlineNotice("Koneksi terputus. Perubahan akan disinkronkan saat jaringan kembali normal.", { tone: "warning" });
        } else {
          clearInlineNotice();
          if (store.isFirebaseLive()) store.syncFromFirebase().catch(() => {});
        }
      }
    };
    window.addEventListener("online", () => syncNetworkUI(true));
    window.addEventListener("offline", () => syncNetworkUI(true));
    syncNetworkUI(false);

    window.addEventListener("resize", () => {
      repositionActiveSuggestion();
      if (window.innerWidth >= 1024 && !dom.sidebarOverlay?.classList.contains("hidden")) {
        closeSidebar();
      }
    });
    window.addEventListener("scroll", (e) => {
      if (dom.searchSuggestionPortal && !dom.searchSuggestionPortal.classList.contains("hidden")) {
        if (e.target && dom.searchSuggestionPortal.contains(e.target)) return;
        closeSearchSuggestions();
      }
    }, true);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!dom.sidebarOverlay?.classList.contains("hidden")) {
          closeSidebar();
          return;
        }
        if (dom.globalSearchPopover && !dom.globalSearchPopover.classList.contains("hidden")) {
          closeGlobalSearchPopover();
          dom.globalSearch?.blur();
          return;
        }
      }
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || document.activeElement?.isContentEditable) return;
      e.preventDefault();
      dom.globalSearch?.focus({ preventScroll: true });
    });

    store.onError((msg) => {
      setInlineNotice(msg, { tone: "warning" });
    });

    store.subscribeConnection((status) => {
      updateSyncStatusUI(status);
      applyFirebaseAuthGateUI(status);
    });

    store.subscribeBranding((branding) => {
      applyBrandingUI(branding);
    });

    const INLINE_SEARCH_IDS = new Set([
      "jadwal-search-input",
      "kanban-search-input",
      "arsip-search-input",
      "peliput-search-input",
      "dewan-absensi-search",
      "dewan-master-search",
      "dewan-ref-search"
    ]);

    const isInlineFormActive = () => {
      const active = document.activeElement;
      if (active && active.closest && active.closest("#peliput-page-form, #dewan-master-form, [data-meta-add-form], [data-meta-edit-form], [data-absen-note-form], #arsip-add-cat-form, [data-cat-edit-form]")) {
        return true;
      }
      if (state.view === "peliput" && state.peliput.editingId) return true;
      if (state.view === "dewan" && state.dewan.tab === "master" && state.dewan.editingId) return true;
      if (state.view === "dewan" && state.dewan.tab === "referensi" && state.dewan.refEditing) return true;
      if (state.view === "arsip" && state.arsip.editingCatId) return true;
      return false;
    };

    store.subscribe(() => {
      if (store.getCloudStatus().authState === "authenticated") {
        if (FORM_VIEWS.has(state.view)) {
          updateNavUI();
          return;
        }
        if (state.view === "dewan" && state.dewan.tab === "absensi" && document.getElementById("dewan-absensi-body")) {
          updateNavUI();
          syncDewanAbsensiLive();
          return;
        }
        const activeId = document.activeElement?.id || "";
        if (INLINE_SEARCH_IDS.has(activeId) || isInlineFormActive()) {
          updateNavUI();
          if (state.view === "jadwal") renderJadwalListOnly?.();
          else if (state.view === "produksi") renderProduksiBoardOnly?.();
          else if (state.view === "arsip") renderArsipBodyOnly?.();
          else if (state.view === "peliput") renderPeliputListOnly?.();
          else if (state.view === "dewan" && state.dewan.tab === "master") renderDewanMasterListOnly?.();
          else if (state.view === "dewan" && state.dewan.tab === "referensi") renderDewanReferensiCardsOnly?.();
          return;
        }
        preserveScroll(() => renderCurrentView());
      }
    });

    applyBrandingUI();
    updateSyncStatusUI();
    applyFirebaseAuthGateUI();

    const syncScopeFromView = () => {
      const isDewanContext = state.view === "dewan" || state.view === "dewan-detail" || state.view === "rapat-form";
      state.globalScope = isDewanContext ? "dewan" : "jadwal";
      if (dom.globalSearch) {
        dom.globalSearch.placeholder = isDewanContext
          ? "Cari anggota dewan, fraksi, komisi, atau dapil..."
          : "Cari jadwal liputan, berita, lokasi, atau tim peliput...";
      }
    };

    applyRouteFromHash(window.location.hash);
    syncScopeFromView();

    const handleHistoryNavigation = () => {
      state.dirtyForm = false;
      applyRouteFromHash(window.location.hash);
      closeSearchSuggestions();
      closeGlobalSearchPopover();
      syncScopeFromView();
      if (store.getCloudStatus().authState === "authenticated") {
        renderCurrentView();
      }
    };

    window.addEventListener("popstate", handleHistoryNavigation);
    window.addEventListener("hashchange", handleHistoryNavigation);

    if (store.getCloudStatus().authState === "authenticated") {
      renderCurrentView();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }


