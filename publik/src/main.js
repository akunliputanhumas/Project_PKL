import "./style.css";
import { subscribePublicData } from "./firebase.js";
import { initInspectProtection } from "./protect.js";
import { copyTextReliable, downloadOriginalImage } from "./share.js";
import {
  initSmoothScroll,
  scrollToTopSmooth,
  scrollToElementSmooth,
  refreshPageMotion,
  bindStaticHeaderMotion
} from "./motion.js";
import {
  esc,
  safeHttpUrl,
  safeHttpsUrl,
  formatDateLong,
  getTodayISO,
  buildArticleExcerpt,
  formatWibClockNow,
  downloadPublicCalendarIcs,
  compareDewanByJabatan,
  getPublicPresenceLabel,
  trackPublicArticleView,
  getArticleShareUrl,
  icon
} from "./utils.js";
import {
  stopAttendanceAnimations,
  initAttendanceAnimations
} from "./attendance/display.js";
import { createDetailViews } from "./views/details.js";
import { createBeritaViews } from "./views/berita.js";
import { createKehadiranAgendaViews } from "./views/kehadiran-agenda.js";
import { createSignageView } from "./views/signage.js";
import { createPublicSearchController } from "./search.js";

const state = {
  view: "berita",
  articleId: "",
  dewanDetailId: "",
  agendaDetailId: "",
  syncStatus: "syncing",
  syncError: "",
  isOffline: typeof navigator !== "undefined" && navigator.onLine === false,
  loaded: { jadwal: false, dewan: false, kehadiran: false },
  lastUpdated: null,
  jadwal: [],
  dewan: [],
  kehadiran: [],
  referensi: {
    kategori: [],
    komisi: [],
    fraksi: [],
    dapil: []
  },
  berita: {
    search: "",
    category: "Semua",
    month: "Semua",
    page: 1,
    pageSize: 12
  },
  absensi: {
    selectedMeetingId: "",
    search: "",
    status: "Semua",
    komisi: "Semua",
    fraksi: "Semua",
    dapil: "Semua",
    viewMode: "komisi",
    autoPlay: true,
    openKomisi: null,
    cylinderKomisi: "Semua",
    cylinderBatch: 0
  },
  agenda: {
    search: "",
    status: "Semua"
  },
  signage: {
    selectedMeetingId: "",
    userPicked: false,
    displayMode: "komisi",
    autoPlay: true,
    collapsedKomisi: {},
    cylinderKomisi: "Semua",
    cylinderBatch: 0
  }
};


function updateTopbarBreaking() {
  const linkEl = document.getElementById("topbar-breaking-link");
  if (!linkEl) return;
  const latest = getPublishedNews()[0];
  if (!latest) return;
  linkEl.textContent = latest.judul;
  linkEl.href = `#berita/${encodeURIComponent(latest.id)}`;
  linkEl.setAttribute("data-open-article", latest.id);
}


function getPublishedNews() {
  return state.jadwal
    .filter((item) => String(item.status || "").trim() === "Publikasi")
    .sort((a, b) => {
      const da = String(a.publishedAt || a.tanggal || "");
      const db = String(b.publishedAt || b.tanggal || "");
      if (da !== db) return db.localeCompare(da);
      return String(b.waktu || "").localeCompare(String(a.waktu || ""));
    });
}


function getUpcomingAgendas() {
  const todayIso = getTodayISO();
  return state.jadwal
    .filter((item) => {
      const st = String(item.status || "").trim();
      if (st !== "Terjadwal") return false;
      const tgl = String(item.tanggal || "").trim();
      return tgl >= todayIso;
    })
    .sort((a, b) => {
      const da = String(a.tanggal || "9999-99-99");
      const db = String(b.tanggal || "9999-99-99");
      if (da !== db) return da.localeCompare(db);
      return String(a.waktu || "").localeCompare(String(b.waktu || ""));
    });
}

function getSortedMeetings() {
  return [...state.kehadiran].sort((a, b) => {
    const da = String(a.tanggal || "");
    const db = String(b.tanggal || "");
    if (da !== db) return db.localeCompare(da);
    const wa = String(a.waktu || "");
    const wb = String(b.waktu || "");
    if (wa !== wb) return wb.localeCompare(wa);
    return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
  });
}


let signageClockTimer = null;

function stopSignageClock() {
  if (signageClockTimer) {
    clearInterval(signageClockTimer);
    signageClockTimer = null;
  }
}


function updateDocumentMeta(article = null) {
  const setMeta = (prop, val) => {
    const el = document.querySelector(`meta[property="${prop}"]`);
    if (el) el.setAttribute("content", val || "");
  };

  if (article) {
    document.title = `${article.judul} — DPRD Kabupaten Brebes`;
    setMeta("og:type", "article");
    setMeta("og:title", article.judul);
    setMeta("og:description", buildArticleExcerpt(article).slice(0, 220));
    setMeta("og:image", safeHttpsUrl(article.thumbnailUrl));
  } else {
    document.title = "DPRD Kabupaten Brebes — Portal Berita & Informasi Publik";
    setMeta("og:type", "website");
    setMeta("og:title", "DPRD Kabupaten Brebes — Portal Berita & Informasi Publik");
    setMeta("og:description", "Berita resmi kegiatan Rapat Paripurna, Komisi I–IV, jadwal agenda, dan daftar hadir anggota DPRD Kabupaten Brebes.");
    setMeta("og:image", "");
  }
}


function buildMeetingAttendanceRows(meeting) {
  const pesertaMap = meeting?.peserta && typeof meeting.peserta === "object" ? meeting.peserta : {};
  const dewanById = new Map(state.dewan.map((m) => [m.id, m]));
  const rows = [];

  Object.keys(pesertaMap).forEach((dewanId) => {
    const rec = pesertaMap[dewanId];
    if (!rec || typeof rec !== "object") return;
    const live = dewanById.get(dewanId);
    rows.push({
      dewanId,
      nama: String(live?.nama || rec.nama || "Anggota Dewan").trim(),
      jabatan: String(live?.jabatan || rec.jabatan || "Anggota DPRD").trim(),
      komisi: String(live?.komisi || rec.komisi || "").trim(),
      fraksi: String(live?.fraksi || rec.fraksi || "").trim(),
      dapil: String(live?.dapil || rec.dapil || "").trim(),
      fotoUrl: safeHttpUrl(live?.fotoUrl || rec.fotoUrl || ""),
      status: getPublicPresenceLabel(rec.status),
      checkedInAt: ""
    });
  });

  return rows.sort(compareDewanByJabatan);
}

function updateSyncBadge() {
  const badge = document.getElementById("public-sync-badge");
  const dot = document.getElementById("public-sync-dot");
  const label = document.getElementById("public-sync-label");
  const footer = document.getElementById("footer-updated-at");
  if (badge && dot && label) {
    if (state.syncStatus === "synced") {
      badge.classList.add("hidden");
    } else if (state.syncStatus === "error") {
      badge.classList.remove("hidden");
      dot.style.backgroundColor = "#B91C1C";
      label.textContent = "Koneksi Terkendala";
    } else {
      badge.classList.remove("hidden");
      dot.style.backgroundColor = "#B45309";
      label.textContent = "Memuat...";
    }
  }

  if (footer && state.lastUpdated) {
    const hh = String(state.lastUpdated.getHours()).padStart(2, "0");
    const mm = String(state.lastUpdated.getMinutes()).padStart(2, "0");
    footer.textContent = `Diperbarui ${hh}:${mm} WIB`;
  }
}

function updateNavTabs() {
  const activeKey = state.view === "artikel"
    ? "berita"
    : state.view === "dewan-detail"
      ? "kehadiran"
      : state.view === "agenda-detail"
        ? "agenda"
        : state.view;
  document.querySelectorAll("header [data-nav]").forEach((btn) => {
    const active = btn.getAttribute("data-nav") === activeKey;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-current", active ? "page" : "false");
  });
}

function renderErrorBanner() {
  const banners = [];
  if (state.isOffline) {
    banners.push(`
      <div class="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-950" role="status">
        <div class="font-semibold">Perangkat sedang offline</div>
        <div class="mt-0.5 text-amber-900">Menampilkan data terakhir yang dimuat. Data akan tersinkron otomatis saat koneksi kembali normal.</div>
      </div>
    `);
  }
  if (state.syncStatus === "error" && state.syncError) {
    banners.push(`
      <div class="mb-5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-[13px] text-red-900" role="alert">
        <div class="font-semibold">Koneksi data publik terkendala</div>
        <div class="mt-0.5 text-red-800">${esc(state.syncError)}</div>
      </div>
    `);
  }
  return banners.join("");
}


const viewCtx = {
  state,
  getPublishedNews,
  getUpcomingAgendas,
  getSortedMeetings,
  buildMeetingAttendanceRows,
  renderErrorBanner,
  updateDocumentMeta
};

const { renderSidebarWidgets, renderArticlePageView, renderBeritaView } = createBeritaViews(viewCtx);
const { renderDewanDetailPageView, renderAgendaDetailPageView } = createDetailViews({
  ...viewCtx,
  renderSidebarWidgets
});
const { renderKehadiranView, renderAgendaView } = createKehadiranAgendaViews(viewCtx);
const { renderSignageView } = createSignageView(viewCtx);

const searchCtrl = createPublicSearchController({
  ...viewCtx,
  openArticlePage: (...a) => openArticlePage(...a),
  openDewanDetailPage: (...a) => openDewanDetailPage(...a),
  openAgendaDetailPage: (...a) => openAgendaDetailPage(...a),
  render: (...a) => render(...a)
});

const {
  publicSuggestState,
  positionPublicSuggestionPortal,
  closePublicSuggestions,
  renderPublicSuggestions,
  handlePublicSuggestKeydown
} = searchCtrl;

function bindCommonLinks(root) {
  if (!root) return;
  root.querySelectorAll("[data-nav-jump]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(btn.getAttribute("data-nav-jump"));
    });
  });

  root.querySelectorAll("[data-open-article]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const id = el.getAttribute("data-open-article");
      if (id) openArticlePage(id);
    });
  });

  root.querySelectorAll("[data-open-agenda]").forEach((el) => {
    const open = () => {
      const id = el.getAttribute("data-open-agenda");
      if (id) openAgendaDetailPage(id);
    };
    el.addEventListener("click", open);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
  });

  root.querySelectorAll("[data-dewan-detail]").forEach((card) => {
    const openCard = () => {
      const id = card.getAttribute("data-dewan-detail");
      if (id) openDewanDetailPage(id);
    };
    card.addEventListener("click", openCard);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openCard();
      }
    });
  });

  root.querySelectorAll("[data-sidebar-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.berita.category = btn.getAttribute("data-sidebar-cat") || "Semua";
      state.berita.page = 1;
      navigate("berita");
    });
  });

  root.querySelectorAll("[data-share-article]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const id = btn.getAttribute("data-share-article");
      if (id) openArticlePage(id, { focusShare: true });
    });
  });
}

function patchSearchResultsZone(zoneId, htmlStr, clearBtnId, queryValue) {
  const zone = document.getElementById(zoneId);
  const app = document.getElementById("public-app");
  if (!zone) {
    render({ isFilterUpdate: true, preserveScroll: true });
    return;
  }
  const tpl = document.createElement("template");
  tpl.innerHTML = htmlStr;
  const freshZone = tpl.content.querySelector(`#${zoneId}`);
  if (!freshZone) {
    render({ isFilterUpdate: true, preserveScroll: true });
    return;
  }
  app?.classList.add("no-stagger");
  zone.innerHTML = freshZone.innerHTML;
  document.getElementById(clearBtnId)?.classList.toggle("hidden", !String(queryValue || "").trim());
  bindCommonLinks(zone);
  if (zoneId === "berita-results-zone") {
    zone.querySelector("#berita-prev-page")?.addEventListener("click", () => {
      state.berita.page = Math.max(1, state.berita.page - 1);
      render();
      scrollToTopSmooth(false);
    });
    zone.querySelector("#berita-next-page")?.addEventListener("click", () => {
      state.berita.page += 1;
      render();
      scrollToTopSmooth(false);
    });
    zone.querySelector("#berita-reset-filter")?.addEventListener("click", () => {
      state.berita.search = "";
      state.berita.category = "Semua";
      state.berita.month = "Semua";
      state.berita.page = 1;
      render({ isFilterUpdate: true, preserveScroll: true });
    });
  } else if (zoneId === "absensi-results-zone") {
    zone.querySelector("#absensi-reset-filter")?.addEventListener("click", () => {
      state.absensi.search = "";
      state.absensi.status = "Semua";
      state.absensi.komisi = "Semua";
      state.absensi.fraksi = "Semua";
      state.absensi.dapil = "Semua";
      render({ isFilterUpdate: true, preserveScroll: true });
    });
    bindAttendanceDisplayControls(zone, state.absensi, { isSignage: false });
  }
  refreshPageMotion(zone, { isRouteChange: false, isFilterUpdate: true });
}

function bindAttendanceDisplayControls(root, bucket, { isSignage = false } = {}) {
  if (!root || !bucket) return;
  const syncKomisiAccordionDom = () => {
    const activeKey = bucket.openKomisi || null;
    root.querySelectorAll("[data-komisi-box]").forEach((box) => {
      const k = box.getAttribute("data-komisi-box");
      const isOpen = Boolean(activeKey && k === activeKey);
      const btn = box.querySelector("[data-komisi-toggle]");
      const viewport = box.querySelector("[data-komisi-autoscroll]");
      const sub = btn?.querySelector("span:nth-child(2)");
      const chev = btn?.querySelector(".komisi-chevron");
      box.classList.toggle("is-collapsed", !isOpen);
      viewport?.classList.toggle("hidden", !isOpen);
      if (!isOpen && viewport) viewport.scrollTop = 0;
      btn?.setAttribute("aria-expanded", String(isOpen));
      if (btn) {
        if (isSignage) {
          btn.className = `w-full px-3.5 py-2.5 ${isOpen ? "bg-zinc-800/90 border-b border-zinc-800" : "bg-zinc-900 hover:bg-zinc-800/70"} flex items-center justify-between gap-2 text-left transition-colors`;
        } else {
          btn.className = `w-full px-3.5 sm:px-4 py-2.5 ${isOpen ? "bg-zinc-900 text-white" : "bg-white hover:bg-zinc-50 text-zinc-950"} flex items-center justify-between gap-2 text-left transition-colors`;
          if (sub) sub.className = `text-[11px] ${isOpen ? "text-zinc-300" : "text-zinc-500"} truncate`;
          if (chev) chev.className = `komisi-chevron w-6 h-6 rounded ${isOpen ? "bg-white/15 text-white" : "bg-zinc-100 text-zinc-600"} flex items-center justify-center shrink-0`;
        }
      }
    });
  };

  root.querySelectorAll("[data-komisi-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-komisi-toggle");
      if (!key) return;
      if (isSignage) {
        const box = btn.closest("[data-komisi-box]");
        const viewport = box?.querySelector("[data-komisi-autoscroll]");
        const nextCollapsed = !Boolean(bucket.collapsedKomisi?.[key]);
        bucket.collapsedKomisi = bucket.collapsedKomisi || {};
        bucket.collapsedKomisi[key] = nextCollapsed;
        box?.classList.toggle("is-collapsed", nextCollapsed);
        viewport?.classList.toggle("hidden", nextCollapsed);
        btn.setAttribute("aria-expanded", String(!nextCollapsed));
      } else {
        bucket.openKomisi = bucket.openKomisi === key ? null : key;
        syncKomisiAccordionDom();
      }
    });
  });

  root.querySelectorAll("[data-cyl-komisi]").forEach((btn) => {
    btn.addEventListener("click", () => {
      bucket.cylinderKomisi = btn.getAttribute("data-cyl-komisi") || "Semua";
      bucket.cylinderBatch = 0;
      render({ isFilterUpdate: true, preserveScroll: true });
    });
  });

  root.querySelectorAll("[data-cyl-batch-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.getAttribute("data-cyl-batch-step") || "1");
      bucket.cylinderBatch = (bucket.cylinderBatch || 0) + delta;
      render({ isFilterUpdate: true, preserveScroll: true });
    });
  });

  root.querySelector("[data-cyl-toggle-play]")?.addEventListener("click", () => {
    bucket.autoPlay = !bucket.autoPlay;
    render({ isFilterUpdate: true, preserveScroll: true });
  });

  initAttendanceAnimations(root, {
    autoPlay: bucket.autoPlay !== false,
    isSignage,
    onAutoNextBatch: () => {
      bucket.cylinderBatch = (bucket.cylinderBatch || 0) + 1;
      render({ isFilterUpdate: true, preserveScroll: true });
    },
    onCardOpen: isSignage ? null : (dewanId) => openDewanDetailPage(dewanId)
  });
}

function bindViewEvents() {
  const app = document.getElementById("public-app");
  if (!app) return;

  bindCommonLinks(app);

  if (state.view === "artikel") {
    const item = state.jadwal.find((j) => j.id === state.articleId);
    if (item) {
      trackPublicArticleView(item.id);
      const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
      app.querySelector("#article-jump-share")?.addEventListener("click", () => {
        scrollToElementSmooth(document.getElementById("article-share-section"));
      });

      const shareUrl = getArticleShareUrl(item.id);

      const statusBar = app.querySelector("#article-share-status");
      const showShareStatus = (msg) => {
        if (!statusBar) return;
        statusBar.textContent = msg;
        statusBar.classList.remove("hidden");
        setTimeout(() => statusBar.classList.add("hidden"), 2600);
      };

      const copyLinkBtn = app.querySelector("#article-copy-link");
      copyLinkBtn?.addEventListener("click", async () => {
        const ok = await copyTextReliable(shareUrl);
        const span = copyLinkBtn.querySelector("span");
        if (span) {
          span.textContent = ok ? "Tersalin" : "Gagal menyalin";
          setTimeout(() => { if (copyLinkBtn.isConnected) span.textContent = "Salin Tautan"; }, 1800);
        }
        showShareStatus(ok ? "Tautan artikel berhasil disalin." : `Salin tautan secara manual: ${shareUrl}`);
      });
      const triggerCleanPhotoDownload = async (btn) => {
        if (!btn || !thumbUrl) return;
        const span = btn.querySelector("span") || btn;
        const prev = span.textContent;
        btn.disabled = true;
        span.textContent = "Mengunduh...";
        try {
          await downloadOriginalImage(thumbUrl, `foto-${item.id || "berita-dprd"}`);
          span.textContent = "Terunduh";
          setTimeout(() => {
            if (btn.isConnected) span.textContent = prev;
          }, 1600);
        } finally {
          btn.disabled = false;
        }
      };

      app.querySelector("#article-download-photo")?.addEventListener("click", (e) => {
        triggerCleanPhotoDownload(e.currentTarget);
      });
      app.querySelector("#article-download-card")?.addEventListener("click", (e) => {
        triggerCleanPhotoDownload(e.currentTarget);
      });
    }
  } else if (state.view === "dewan-detail") {
    app.querySelector("#dewan-download-photo")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const url = btn.getAttribute("data-photo-url") || "";
      const slug = btn.getAttribute("data-photo-slug") || "anggota-dewan";
      if (!url) return;
      const span = btn.querySelector("span") || btn;
      const prev = span.textContent;
      btn.disabled = true;
      span.textContent = "Mengunduh...";
      try {
        await downloadOriginalImage(url, `foto-${slug}`);
        span.textContent = "Terunduh";
        setTimeout(() => {
          if (btn.isConnected) span.textContent = prev;
        }, 1600);
      } finally {
        btn.disabled = false;
      }
    });
  } else if (state.view === "berita") {
    const searchInput = app.querySelector("#berita-search");
    searchInput?.addEventListener("focus", () => {
      if (searchCtrl.getSuppressNextFocus()) {
        searchCtrl.setSuppressNextFocus(false);
        return;
      }
      renderPublicSuggestions(searchInput);
    });
    searchInput?.addEventListener("click", () => {
      if (document.getElementById("public-search-portal")?.classList.contains("hidden")) {
        renderPublicSuggestions(searchInput);
      }
    });
    searchInput?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.berita.search = e.target.value;
      state.berita.page = 1;
      patchSearchResultsZone("berita-results-zone", renderBeritaView(), "berita-search-clear", state.berita.search);
      renderPublicSuggestions(searchInput);
    });
    searchInput?.addEventListener("keydown", (e) => {
      handlePublicSuggestKeydown(e, searchInput, () => {
        searchInput.value = "";
        state.berita.search = "";
        state.berita.page = 1;
        patchSearchResultsZone("berita-results-zone", renderBeritaView(), "berita-search-clear", "");
      });
    });
    app.querySelector("#berita-search-clear")?.addEventListener("mousedown", (e) => e.preventDefault());
    app.querySelector("#berita-search-clear")?.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      state.berita.search = "";
      state.berita.page = 1;
      closePublicSuggestions();
      patchSearchResultsZone("berita-results-zone", renderBeritaView(), "berita-search-clear", "");
      searchCtrl.setSuppressNextFocus(true);
      searchInput?.focus({ preventScroll: true });
      searchCtrl.setSuppressNextFocus(false);
    });

    app.querySelector("#berita-month")?.addEventListener("change", (e) => {
      state.berita.month = e.target.value;
      state.berita.page = 1;
      render({ isFilterUpdate: true, preserveScroll: true });
    });

    app.querySelectorAll("[data-berita-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.berita.category = btn.getAttribute("data-berita-cat") || "Semua";
        state.berita.page = 1;
        render({ isFilterUpdate: true, preserveScroll: true });
      });
    });

    app.querySelector("#berita-prev-page")?.addEventListener("click", () => {
      state.berita.page = Math.max(1, state.berita.page - 1);
      render();
      scrollToTopSmooth(false);
    });

    app.querySelector("#berita-next-page")?.addEventListener("click", () => {
      state.berita.page += 1;
      render();
      scrollToTopSmooth(false);
    });

    app.querySelector("#berita-reset-filter")?.addEventListener("click", () => {
      state.berita.search = "";
      state.berita.category = "Semua";
      state.berita.month = "Semua";
      state.berita.page = 1;
      render({ isFilterUpdate: true, preserveScroll: true });
    });
  } else if (state.view === "kehadiran") {
    app.querySelector("#meeting-selector")?.addEventListener("change", (e) => {
      state.absensi.selectedMeetingId = e.target.value;
      render({ isFilterUpdate: true, preserveScroll: true });
    });

    const absensiSearch = app.querySelector("#absensi-search");
    absensiSearch?.addEventListener("focus", () => {
      if (searchCtrl.getSuppressNextFocus()) {
        searchCtrl.setSuppressNextFocus(false);
        return;
      }
      renderPublicSuggestions(absensiSearch);
    });
    absensiSearch?.addEventListener("click", () => {
      if (document.getElementById("public-search-portal")?.classList.contains("hidden")) {
        renderPublicSuggestions(absensiSearch);
      }
    });
    absensiSearch?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.absensi.search = e.target.value;
      patchSearchResultsZone("absensi-results-zone", renderKehadiranView(), "absensi-search-clear", state.absensi.search);
      renderPublicSuggestions(absensiSearch);
    });
    absensiSearch?.addEventListener("keydown", (e) => {
      handlePublicSuggestKeydown(e, absensiSearch, () => {
        absensiSearch.value = "";
        state.absensi.search = "";
        patchSearchResultsZone("absensi-results-zone", renderKehadiranView(), "absensi-search-clear", "");
      });
    });
    app.querySelector("#absensi-search-clear")?.addEventListener("mousedown", (e) => e.preventDefault());
    app.querySelector("#absensi-search-clear")?.addEventListener("click", () => {
      if (absensiSearch) absensiSearch.value = "";
      state.absensi.search = "";
      closePublicSuggestions();
      patchSearchResultsZone("absensi-results-zone", renderKehadiranView(), "absensi-search-clear", "");
      searchCtrl.setSuppressNextFocus(true);
      absensiSearch?.focus({ preventScroll: true });
      searchCtrl.setSuppressNextFocus(false);
    });

    app.querySelector("#absensi-komisi")?.addEventListener("change", (e) => {
      state.absensi.komisi = e.target.value;
      render({ isFilterUpdate: true, preserveScroll: true });
    });

    app.querySelector("#absensi-fraksi")?.addEventListener("change", (e) => {
      state.absensi.fraksi = e.target.value;
      render({ isFilterUpdate: true, preserveScroll: true });
    });

    app.querySelector("#absensi-dapil")?.addEventListener("change", (e) => {
      state.absensi.dapil = e.target.value;
      render({ isFilterUpdate: true, preserveScroll: true });
    });

    app.querySelectorAll("[data-absensi-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.absensi.status = btn.getAttribute("data-absensi-status") || "Semua";
        render({ isFilterUpdate: true, preserveScroll: true });
      });
    });

    app.querySelectorAll("[data-absensi-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-absensi-mode") || "komisi";
        if (["komisi", "cylinder", "grid"].includes(mode)) {
          state.absensi.viewMode = mode;
          render({ isFilterUpdate: true, preserveScroll: true });
        }
      });
    });

    app.querySelector("#absensi-toggle-autoplay")?.addEventListener("click", () => {
      state.absensi.autoPlay = !state.absensi.autoPlay;
      render({ isFilterUpdate: true, preserveScroll: true });
    });

    app.querySelector("#absensi-reset-filter")?.addEventListener("click", () => {
      state.absensi.search = "";
      state.absensi.status = "Semua";
      state.absensi.komisi = "Semua";
      state.absensi.fraksi = "Semua";
      state.absensi.dapil = "Semua";
      render({ isFilterUpdate: true, preserveScroll: true });
    });

    bindAttendanceDisplayControls(app.querySelector("#absensi-results-zone"), state.absensi, { isSignage: false });
  } else if (state.view === "agenda-detail") {
    const agendaItem = state.jadwal.find((j) => j.id === state.agendaDetailId && j.status === "Terjadwal");
    app.querySelector("#agenda-download-ics")?.addEventListener("click", (e) => {
      if (!agendaItem) return;
      const btn = e.currentTarget;
      if (downloadPublicCalendarIcs(agendaItem)) {
        const span = btn.querySelector("span");
        if (span) {
          const prev = span.textContent;
          span.textContent = "Tersimpan (.ics)";
          setTimeout(() => { if (span.isConnected) span.textContent = prev; }, 1800);
        }
      }
    });
  } else if (state.view === "agenda") {
    const agendaSearch = app.querySelector("#agenda-search");
    agendaSearch?.addEventListener("focus", () => {
      if (searchCtrl.getSuppressNextFocus()) {
        searchCtrl.setSuppressNextFocus(false);
        return;
      }
      renderPublicSuggestions(agendaSearch);
    });
    agendaSearch?.addEventListener("click", () => {
      if (document.getElementById("public-search-portal")?.classList.contains("hidden")) {
        renderPublicSuggestions(agendaSearch);
      }
    });
    agendaSearch?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.agenda.search = e.target.value;
      patchSearchResultsZone("agenda-results-zone", renderAgendaView(), "agenda-search-clear", state.agenda.search);
      renderPublicSuggestions(agendaSearch);
    });
    agendaSearch?.addEventListener("keydown", (e) => {
      handlePublicSuggestKeydown(e, agendaSearch, () => {
        agendaSearch.value = "";
        state.agenda.search = "";
        patchSearchResultsZone("agenda-results-zone", renderAgendaView(), "agenda-search-clear", "");
      });
    });
    app.querySelector("#agenda-search-clear")?.addEventListener("mousedown", (e) => e.preventDefault());
    app.querySelector("#agenda-search-clear")?.addEventListener("click", () => {
      if (agendaSearch) agendaSearch.value = "";
      state.agenda.search = "";
      closePublicSuggestions();
      patchSearchResultsZone("agenda-results-zone", renderAgendaView(), "agenda-search-clear", "");
      searchCtrl.setSuppressNextFocus(true);
      agendaSearch?.focus({ preventScroll: true });
      searchCtrl.setSuppressNextFocus(false);
    });

    app.querySelectorAll("[data-agenda-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.agenda.status = btn.getAttribute("data-agenda-status") || "Semua";
        render({ isFilterUpdate: true, preserveScroll: true });
      });
    });
  } else if (state.view === "signage") {
    stopSignageClock();
    const clockEl = app.querySelector("#signage-clock");
    if (clockEl) {
      signageClockTimer = setInterval(() => {
        if (!clockEl.isConnected) {
          stopSignageClock();
          return;
        }
        clockEl.textContent = formatWibClockNow();
      }, 1000);
    }
    app.querySelector("#signage-meeting-select")?.addEventListener("change", (e) => {
      state.signage.selectedMeetingId = e.target.value;
      state.signage.userPicked = true;
      render({ isFilterUpdate: true, preserveScroll: false });
    });
    const cycleSignageMeeting = (delta) => {
      const meetings = getSortedMeetings();
      if (meetings.length < 2) return;
      const idx = meetings.findIndex((m) => m.id === state.signage.selectedMeetingId);
      const nextIdx = idx === -1 ? 0 : (idx + delta + meetings.length) % meetings.length;
      state.signage.selectedMeetingId = meetings[nextIdx].id;
      state.signage.userPicked = true;
      render({ isFilterUpdate: true, preserveScroll: false });
    };
    app.querySelector("#signage-prev-meeting")?.addEventListener("click", () => cycleSignageMeeting(-1));
    app.querySelector("#signage-next-meeting")?.addEventListener("click", () => cycleSignageMeeting(1));
    app.querySelectorAll("[data-signage-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-signage-mode") || "komisi";
        if (["komisi", "cylinder", "grid"].includes(mode)) {
          state.signage.displayMode = mode;
          render({ isFilterUpdate: true, preserveScroll: true });
        }
      });
    });
    app.querySelector("#signage-toggle-autoplay")?.addEventListener("click", () => {
      state.signage.autoPlay = !state.signage.autoPlay;
      render({ isFilterUpdate: true, preserveScroll: true });
    });
    bindAttendanceDisplayControls(app, state.signage, { isSignage: true });
    app.querySelectorAll("[data-signage-fullscreen]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        } else {
          document.documentElement.requestFullscreen?.().catch(() => {});
        }
      });
    });
    app.querySelectorAll("[data-signage-exit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
        navigate("berita");
      });
    });
  }
}

function renderPublicSkeleton() {
  return `
    <div class="space-y-8" aria-busy="true" aria-label="Memuat informasi DPRD">
      <div class="pb-3 border-b border-slate-200 flex items-center justify-between gap-4">
        <div class="flex gap-4">
          <div class="skeleton-line h-5 w-16 rounded"></div>
          <div class="skeleton-line h-5 w-20 rounded"></div>
          <div class="skeleton-line h-5 w-20 rounded"></div>
        </div>
        <div class="hidden sm:flex gap-2">
          <div class="skeleton-line h-8 w-48 rounded-md"></div>
          <div class="skeleton-line h-8 w-32 rounded-md"></div>
        </div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8 border-b border-slate-200 items-center">
        <div class="lg:col-span-7 skeleton-line aspect-[16/10] w-full rounded-lg"></div>
        <div class="lg:col-span-5 space-y-3">
          <div class="skeleton-line h-3.5 w-32 rounded"></div>
          <div class="skeleton-line h-8 w-full rounded"></div>
          <div class="skeleton-line h-8 w-4/5 rounded"></div>
          <div class="skeleton-line h-4 w-full rounded"></div>
          <div class="skeleton-line h-4 w-3/4 rounded"></div>
        </div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div class="lg:col-span-8 space-y-6">
          <div class="flex flex-col sm:flex-row gap-5">
            <div class="skeleton-line w-full sm:w-60 aspect-[16/10] rounded-md shrink-0"></div>
            <div class="flex-1 space-y-2.5">
              <div class="skeleton-line h-3.5 w-28 rounded"></div>
              <div class="skeleton-line h-6 w-11/12 rounded"></div>
              <div class="skeleton-line h-4 w-full rounded"></div>
            </div>
          </div>
          <div class="flex flex-col sm:flex-row gap-5">
            <div class="skeleton-line w-full sm:w-60 aspect-[16/10] rounded-md shrink-0"></div>
            <div class="flex-1 space-y-2.5">
              <div class="skeleton-line h-3.5 w-28 rounded"></div>
              <div class="skeleton-line h-6 w-10/12 rounded"></div>
              <div class="skeleton-line h-4 w-full rounded"></div>
            </div>
          </div>
        </div>
        <div class="lg:col-span-4 lg:pl-8 lg:border-l lg:border-slate-200 space-y-4">
          <div class="skeleton-line h-4 w-32 rounded"></div>
          <div class="skeleton-line h-12 w-full rounded"></div>
          <div class="skeleton-line h-12 w-full rounded"></div>
          <div class="skeleton-line h-12 w-full rounded"></div>
        </div>
      </div>
    </div>
  `;
}

function applyPublicBranding(branding) {
  if (!branding || typeof branding !== "object") return;
  const logoEl = document.getElementById("public-brand-logo");
  if (logoEl && branding.logoUrl && /^https:\/\//i.test(branding.logoUrl)) {
    logoEl.src = branding.logoUrl;
  }
}


let lastPublicRouteKey = "";

function render(opts = {}) {
  const app = document.getElementById("public-app");
  if (!app) return;

  const isSignage = state.view === "signage";
  document.body.classList.toggle("signage-mode", isSignage);
  if (!isSignage) stopSignageClock();
  stopAttendanceAnimations();
  updateTopbarBreaking();

  updateNavTabs();
  updateSyncBadge();

  const isInitialLoading =
    state.syncStatus === "syncing" &&
    !state.loaded.jadwal &&
    !state.loaded.kehadiran &&
    (state.view === "berita" || state.view === "kehadiran" || state.view === "agenda");

  if (isInitialLoading) {
    app.innerHTML = renderPublicSkeleton();
    return;
  }

  const prevScrollY = opts.preserveScroll ? window.scrollY : null;
  const routeKey = `${state.view}:${state.articleId}:${state.dewanDetailId}:${state.agendaDetailId}`;
  const isRouteChange = routeKey !== lastPublicRouteKey;
  lastPublicRouteKey = routeKey;

  if (state.view === "signage") {
    app.innerHTML = renderSignageView();
  } else if (state.view === "artikel") {
    app.innerHTML = renderArticlePageView();
  } else if (state.view === "dewan-detail") {
    app.innerHTML = renderDewanDetailPageView();
  } else if (state.view === "agenda-detail") {
    app.innerHTML = renderAgendaDetailPageView();
  } else if (state.view === "kehadiran") {
    app.innerHTML = renderKehadiranView();
  } else if (state.view === "agenda") {
    app.innerHTML = renderAgendaView();
  } else {
    app.innerHTML = renderBeritaView();
  }

  app.classList.toggle("no-stagger", Boolean(opts.isFilterUpdate));
  if (isRouteChange) {
    app.classList.remove("view-enter");
    void app.offsetWidth;
    app.classList.add("view-enter");
  }

  bindViewEvents();
  refreshPageMotion(app, { isRouteChange, isFilterUpdate: Boolean(opts.isFilterUpdate) });

  if (opts.keepFocusId) {
    const el = document.getElementById(opts.keepFocusId);
    if (el) {
      searchCtrl.setSuppressNextFocus(true);
      el.focus({ preventScroll: true });
      searchCtrl.setSuppressNextFocus(false);
      if (typeof opts.selStart === "number" && typeof el.setSelectionRange === "function") {
        el.setSelectionRange(opts.selStart, opts.selStart);
      }
      if (opts.keepSuggestOpen) {
        renderPublicSuggestions(el);
      }
    }
  }
  if (prevScrollY !== null) {
    window.scrollTo({ top: prevScrollY, behavior: "instant" });
  }
}

function navigate(nextView) {
  closePublicSuggestions();
  const valid = ["berita", "kehadiran", "agenda", "signage"];
  const target = valid.includes(nextView) ? nextView : "berita";
  state.view = target;
  state.articleId = "";
  state.dewanDetailId = "";
  state.agendaDetailId = "";
  if (window.location.hash !== `#${target}`) {
    history.pushState(null, "", `#${target}`);
  }
  render();
  scrollToTopSmooth(true);
}

function openArticlePage(id, { focusShare = false } = {}) {
  closePublicSuggestions();
  state.view = "artikel";
  state.articleId = id;
  state.dewanDetailId = "";
  state.agendaDetailId = "";
  const targetHash = `#berita/${encodeURIComponent(id)}`;
  if (window.location.hash !== targetHash) {
    history.pushState(null, "", targetHash);
  }
  render();
  if (focusShare) {
    setTimeout(() => {
      scrollToElementSmooth(document.getElementById("article-share-section"));
    }, 60);
  } else {
    scrollToTopSmooth(true);
  }
}

function openDewanDetailPage(dewanId) {
  closePublicSuggestions();
  state.view = "dewan-detail";
  state.dewanDetailId = dewanId;
  state.articleId = "";
  state.agendaDetailId = "";
  const targetHash = `#dewan/${encodeURIComponent(dewanId)}`;
  if (window.location.hash !== targetHash) {
    history.pushState(null, "", targetHash);
  }
  render();
  scrollToTopSmooth(true);
}

function openAgendaDetailPage(agendaId) {
  closePublicSuggestions();
  state.view = "agenda-detail";
  state.agendaDetailId = agendaId;
  state.articleId = "";
  state.dewanDetailId = "";
  const targetHash = `#agenda/${encodeURIComponent(agendaId)}`;
  if (window.location.hash !== targetHash) {
    history.pushState(null, "", targetHash);
  }
  render();
  scrollToTopSmooth(true);
}

function sanitizeRouteSlug(raw) {
  let decoded = String(raw || "").trim();
  try { decoded = decodeURIComponent(decoded).trim(); } catch {}
  if (!decoded || decoded.length > 160 || /[\u0000-\u001F\u007F<>]/.test(decoded)) return "";
  return decoded;
}

function syncRouteFromHash() {
  const raw = window.location.hash.replace(/^#/, "").trim();
  if (!raw) {
    const pathMatch = window.location.pathname.match(/\/berita\/([a-z0-9][a-z0-9_-]{0,127})\/?$/i);
    if (pathMatch && pathMatch[1]) {
      const slug = sanitizeRouteSlug(pathMatch[1]);
      if (slug) {
        state.view = "artikel";
        state.articleId = slug;
        state.dewanDetailId = "";
        state.agendaDetailId = "";
        return;
      }
    }
  }
  if (raw.startsWith("berita/")) {
    const slug = sanitizeRouteSlug(raw.slice("berita/".length));
    if (slug) {
      state.view = "artikel";
      state.articleId = slug;
      state.dewanDetailId = "";
      state.agendaDetailId = "";
      return;
    }
  }
  if (raw.startsWith("dewan/")) {
    const id = sanitizeRouteSlug(raw.slice("dewan/".length));
    if (id) {
      state.view = "dewan-detail";
      state.dewanDetailId = id;
      state.articleId = "";
      state.agendaDetailId = "";
      return;
    }
  }
  if (raw.startsWith("agenda/")) {
    const id = sanitizeRouteSlug(raw.slice("agenda/".length));
    if (id) {
      state.view = "agenda-detail";
      state.agendaDetailId = id;
      state.articleId = "";
      state.dewanDetailId = "";
      return;
    }
  }
  const lower = raw.toLowerCase();
  state.articleId = "";
  state.dewanDetailId = "";
  state.agendaDetailId = "";
  if (lower === "kehadiran" || lower === "agenda" || lower === "berita" || lower === "signage") {
    state.view = lower;
  } else {
    state.view = "berita";
  }
}

function updateReadProgress() {
  const bar = document.getElementById("read-progress-bar");
  if (!bar) return;
  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
  const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100)));
  bar.style.width = `${pct}%`;
}

function init() {
  initInspectProtection();
  initSmoothScroll();
  bindStaticHeaderMotion();

  const todayEl = document.getElementById("topbar-today-date");
  if (todayEl) {
    const now = new Date();
    const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    todayEl.textContent = formatDateLong(iso);
  }

  syncRouteFromHash();

  document.addEventListener("error", (e) => {
    const target = e.target;
    if (!target || target.tagName !== "IMG" || target.dataset.fallbackApplied === "1") return;
    target.dataset.fallbackApplied = "1";
    if (target.id === "public-brand-logo") {
      target.src = "./favicon.svg";
      return;
    }
    if (target.getAttribute("data-dewan-img") === "true") {
      target.classList.add("hidden");
      const fallback = target.nextElementSibling;
      if (fallback) {
        fallback.classList.remove("hidden");
        fallback.classList.add("flex");
      }
      return;
    }
    const parent = target.parentElement;
    if (parent && parent.classList.contains("card-media")) {
      target.classList.add("hidden");
      const box = document.createElement("div");
      box.className = "w-full h-full bg-[#0D1E38] text-white p-5 flex flex-col justify-end";
      box.innerHTML = `<span class="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-300">Dokumentasi Resmi</span><span class="mt-0.5 font-serif text-base font-bold leading-snug">DPRD Kabupaten Brebes</span>`;
      parent.appendChild(box);
    }
  }, true);

  const syncOnlineState = () => {
    const nextOffline = typeof navigator !== "undefined" && navigator.onLine === false;
    if (nextOffline !== state.isOffline) {
      state.isOffline = nextOffline;
      render();
    }
  };
  window.addEventListener("online", syncOnlineState);
  window.addEventListener("offline", syncOnlineState);

  window.addEventListener("scroll", updateReadProgress, { passive: true });
  document.addEventListener("fullscreenchange", () => {
    const fsBtn = document.getElementById("signage-fullscreen-btn");
    if (fsBtn) {
      fsBtn.textContent = document.fullscreenElement ? "Keluar Penuh" : "Layar Penuh";
    }
  });
  window.addEventListener("resize", () => {
    if (publicSuggestState.inputId) {
      positionPublicSuggestionPortal(document.getElementById(publicSuggestState.inputId));
    }
  });
  document.getElementById("public-search-backdrop")?.addEventListener("click", () => {
    const activeInput = publicSuggestState.inputId ? document.getElementById(publicSuggestState.inputId) : null;
    closePublicSuggestions();
    activeInput?.blur();
  });
  document.addEventListener("click", (e) => {
    if (!publicSuggestState.inputId) return;
    const portal = document.getElementById("public-search-portal");
    const activeInput = document.getElementById(publicSuggestState.inputId);
    const parent = activeInput?.parentElement;
    if (
      portal &&
      !portal.contains(e.target) &&
      e.target !== activeInput &&
      !(parent && parent.contains(e.target))
    ) {
      closePublicSuggestions();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && publicSuggestState.inputId) {
      const activeInput = document.getElementById(publicSuggestState.inputId);
      closePublicSuggestions();
      activeInput?.blur();
    }
  });
  window.addEventListener("popstate", () => {
    closePublicSuggestions();
    syncRouteFromHash();
    render();
    scrollToTopSmooth(true);
  });

  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.getAttribute("data-nav")));
  });

  window.addEventListener("hashchange", () => {
    closePublicSuggestions();
    syncRouteFromHash();
    render();
    scrollToTopSmooth(true);
  });

  render();

  const renderPreservingFocus = () => {
    const active = document.activeElement;
    const focusIds = new Set(["berita-search", "absensi-search", "agenda-search"]);
    if (active && focusIds.has(active.id)) {
      render({ keepFocusId: active.id, selStart: active.selectionStart, isFilterUpdate: true, preserveScroll: true });
    } else {
      render({ isFilterUpdate: !lastPublicRouteKey ? false : true, preserveScroll: true });
    }
  };

  subscribePublicData({
    onJadwal: (rows) => {
      state.jadwal = rows;
      state.loaded.jadwal = true;
      state.lastUpdated = new Date();
      renderPreservingFocus();
    },
    onDewan: (rows) => {
      state.dewan = rows;
      state.loaded.dewan = true;
      state.lastUpdated = new Date();
      renderPreservingFocus();
    },
    onKehadiran: (rows) => {
      state.kehadiran = rows;
      state.loaded.kehadiran = true;
      state.lastUpdated = new Date();
      renderPreservingFocus();
    },
    onBranding: (branding) => {
      applyPublicBranding(branding);
    },
    onReferensi: (tipe, list) => {
      if (tipe && Array.isArray(list)) {
        state.referensi[tipe] = list;
        renderPreservingFocus();
      }
    },
    onStatus: (status, errMsg) => {
      const prev = state.syncStatus;
      state.syncStatus = status;
      state.syncError = errMsg || "";
      updateSyncBadge();
      if (status === "error" || (status === "synced" && prev !== "synced")) {
        renderPreservingFocus();
      }
    }
  });
}

init();

