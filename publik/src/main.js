import "./style.css";
import { APP_CONFIG } from "./config.js";
import { subscribePublicData } from "./firebase.js";
import { sanitizeRichHtml, htmlToPlainText } from "./sanitize.js";
import { initInspectProtection } from "./protect.js";
import { copyTextReliable, downloadOriginalImage, SHARE_ICONS, shareToVisualApp } from "./share.js";
import {
  initSmoothScroll,
  scrollToTopSmooth,
  scrollToElementSmooth,
  refreshPageMotion,
  bindStaticHeaderMotion
} from "./motion.js";

const OFFICIAL_NEWS_CATEGORIES = [
  "Paripurna",
  "Komisi I",
  "Komisi II",
  "Komisi III",
  "Komisi IV",
  "Bamus",
  "Banggar",
  "Bapemperda",
  "Badan Kehormatan",
  "Kunjungan Kerja",
  "Reses",
  "Audiensi",
  "Umum"
];

const OFFICIAL_BREBES_KOMISI = [
  "Pimpinan DPRD",
  "Komisi I (Bidang Hukum & Pemerintahan)",
  "Komisi II (Bidang Ekonomi & Keuangan)",
  "Komisi III (Bidang Pembangunan)",
  "Komisi IV (Bidang Kesejahteraan Rakyat)"
];

const OFFICIAL_BREBES_FRAKSI = [
  "Fraksi PDI Perjuangan",
  "Fraksi PKB",
  "Fraksi Gerindra",
  "Fraksi Golkar",
  "Fraksi PKS",
  "Fraksi PAN-Demokrat",
  "Fraksi PPP dan NasDem"
];

const OFFICIAL_BREBES_DAPIL = [
  "Dapil I (Brebes, Jatibarang, Songgom)",
  "Dapil II (Bumiayu, Paguyangan, Sirampog, Tonjong)",
  "Dapil III (Bantarkawung, Larangan, Salem)",
  "Dapil IV (Banjarharjo, Ketanggungan)",
  "Dapil V (Kersana, Losari, Tanjung)",
  "Dapil VI (Bulakamba, Wanasari)"
];

const ID_DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const ID_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];
const ID_MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
];

const CATEGORY_COLORS = {
  Paripurna: { bg: "#E6EEF9", text: "#1B3B6F", border: "#B9CEE9" },
  "Komisi I": { bg: "#E5F6F4", text: "#0F766E", border: "#B2DFDB" },
  "Komisi II": { bg: "#E6F7EC", text: "#14532D", border: "#A7DFBA" },
  "Komisi III": { bg: "#FEF3DC", text: "#92400E", border: "#F4D092" },
  "Komisi IV": { bg: "#EFEBF9", text: "#5B3E96", border: "#CFC3EA" },
  Komisi: { bg: "#E5F6F4", text: "#0F766E", border: "#B2DFDB" },
  Kunjungan: { bg: "#FEF3DC", text: "#92400E", border: "#F4D092" },
  Banggar: { bg: "#EFEBF9", text: "#5B3E96", border: "#CFC3EA" },
  Bamus: { bg: "#E6F0FA", text: "#1B4F8A", border: "#B7D0EC" },
  Default: { bg: "#EEF2F6", text: "#334155", border: "#CBD5E1" }
};

const ATTENDANCE_BADGE = {
  Hadir: { bg: "#E6F7EC", text: "#14532D", border: "#A7DFBA", dot: "#15803D" },
  "Tidak Hadir": { bg: "#F4F2EE", text: "#475569", border: "#CBD5E1", dot: "#94A3B8" }
};

const AGENDA_SCHEDULE_BADGE = {
  "Hari Ini": { label: "Hari Ini", bg: "#E6F7EC", text: "#14532D", border: "#A7DFBA" },
  Mendatang: { label: "Mendatang", bg: "#E6EEF9", text: "#1B3B6F", border: "#B9CEE9" }
};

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
    pageSize: 9
  },
  absensi: {
    selectedMeetingId: "",
    search: "",
    status: "Semua",
    komisi: "Semua",
    fraksi: "Semua",
    dapil: "Semua"
  },
  agenda: {
    search: "",
    status: "Semua"
  }
};

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {}
  return "";
}

function safeHttpsUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return parsed.href;
  } catch {}
  return "";
}

function parseISODate(iso) {
  const s = String(iso || "").trim();
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

function formatDateLong(iso) {
  const dt = parseISODate(iso);
  if (!dt) return iso ? String(iso) : "—";
  return `${ID_DAYS[dt.getDay()]}, ${dt.getDate()} ${ID_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

function formatDateShort(iso) {
  const dt = parseISODate(iso);
  if (!dt) return iso ? String(iso) : "—";
  return `${dt.getDate()} ${ID_MONTHS_SHORT[dt.getMonth()]} ${dt.getFullYear()}`;
}

function formatTimeWib(timeStr) {
  const t = String(timeStr || "").trim();
  if (!t) return "—";
  return /^\d{1,2}:\d{2}/.test(t) ? `${t.slice(0, 5)} WIB` : t;
}

function formatCheckedIn(val) {
  const raw = String(val || "").trim();
  if (!raw) return "";
  const timeMatch = raw.match(/(\d{2}:\d{2})/);
  if (timeMatch) return `${timeMatch[1]} WIB`;
  return raw;
}

function getInitials(name) {
  const baseName = String(name || "").split(",")[0];
  const clean = baseName
    .replace(/\b(H|Hj|KH|Dr|Drs|Dra|Ir|Prof)\./gi, "")
    .replace(/[^a-zA-Z\s]/g, " ")
    .trim();
  const parts = (clean || "AD").split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getCategoryStyle(category) {
  const key = String(category || "").trim();
  return CATEGORY_COLORS[key] || CATEGORY_COLORS.Default;
}

function renderCategoryPill(category) {
  const label = String(category || "Umum").trim() || "Umum";
  const c = getCategoryStyle(label);
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border" style="background:${c.bg};color:${c.text};border-color:${c.border};">${esc(label)}</span>`;
}

function renderEditorialKicker(category) {
  const label = String(category || "Berita DPRD").trim() || "Berita DPRD";
  return `<span class="inline-flex items-center text-[10.5px] font-extrabold uppercase tracking-[0.11em] text-[#8C1D24]">${esc(label)}</span>`;
}

function renderSolidRubricTag(category) {
  const label = String(category || "Berita DPRD").trim() || "Berita DPRD";
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-[2px] bg-[#8C1D24] text-white text-[10px] font-bold uppercase tracking-[0.12em]">${esc(label)}</span>`;
}

function isPresentStatus(status) {
  return String(status || "").trim() === "Hadir";
}

function getPublicPresenceLabel(status) {
  return isPresentStatus(status) ? "Hadir" : "Tidak Hadir";
}

function renderAttendanceBadge(status) {
  const key = getPublicPresenceLabel(status);
  const b = ATTENDANCE_BADGE[key];
  return `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0" style="background:${b.bg};color:${b.text};border-color:${b.border};"><span class="w-1.5 h-1.5 rounded-full" style="background:${b.dot};"></span>${esc(key)}</span>`;
}

function getNewsCategoryList(allNews) {
  const seen = new Map();
  const add = (val) => {
    const clean = String(val || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) seen.set(key, clean);
  };
  const remoteCats = Array.isArray(state.referensi.kategori) && state.referensi.kategori.length > 0
    ? state.referensi.kategori
    : OFFICIAL_NEWS_CATEGORIES;
  remoteCats.forEach(add);
  (allNews || []).forEach((n) => add(n.kategori));
  return Array.from(seen.values());
}

function mergeReferenceOptions(remoteList, fallbackList, dynamicList) {
  const seen = new Map();
  const add = (val) => {
    const clean = String(val || "").trim();
    if (!clean || clean === "-") return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) seen.set(key, clean);
  };
  (Array.isArray(remoteList) && remoteList.length > 0 ? remoteList : fallbackList).forEach(add);
  (dynamicList || []).forEach(add);
  return ["Semua", ...Array.from(seen.values())];
}

function icon(name, cls = "w-4 h-4") {
  const icons = {
    calendar: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    clock: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>`,
    pin: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
    folder: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
    external: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    search: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    users: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    pen: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    share: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
    zoom: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
    copy: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    download: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
    arrowLeft: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
    arrowRight: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`
  };
  return icons[name] || "";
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

function getTodayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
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

function getPublicAgendaStatus(item) {
  return String(item?.tanggal || "").trim() === getTodayISO() ? "Hari Ini" : "Mendatang";
}

function buildArticleExcerpt(item) {
  const lead = String(item.ringkasan || "").trim();
  if (lead) return lead;
  const fromHtml = htmlToPlainText(item.isiBeritaHtml || "");
  if (fromHtml) return fromHtml;
  const parts = [];
  if (item.kategori) parts.push(`Kegiatan ${item.kategori} DPRD Kabupaten Brebes`);
  if (item.lokasi) parts.push(`bertempat di ${item.lokasi}`);
  if (item.tanggal) parts.push(`pada ${formatDateLong(item.tanggal)}`);
  return parts.length ? `${parts.join(" ")}.` : "Publikasi resmi Sekretariat DPRD Kabupaten Brebes.";
}

function buildArticleBodyHtml(item) {
  const rich = sanitizeRichHtml(item.isiBeritaHtml || "");
  if (rich) return rich;
  return `<p>${esc(buildArticleExcerpt(item))}</p>`;
}

function getPenulisLabel(item) {
  return String(item.penulis || "Tim Redaksi Humas").trim();
}

function getEditorLabel(item) {
  return String(item.editor || "Redaksi Humas").trim();
}

function getPublisherLabel(item) {
  return String(item.publisher || APP_CONFIG.APP.defaultPublisher).trim();
}

function estimateReadMinutes(item) {
  const txt = htmlToPlainText(item.isiBeritaHtml || "") || String(item.ringkasan || "");
  const words = txt.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

function trackPublicArticleView(slug) {
  const clean = String(slug || "").trim();
  if (!clean || isLocalOrigin()) return;
  try {
    const key = `dprd_viewed_${clean}`;
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {}
  fetch("/api/view", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug: clean })
  }).catch(() => {});
}

let signageClockTimer = null;

function stopSignageClock() {
  if (signageClockTimer) {
    clearInterval(signageClockTimer);
    signageClockTimer = null;
  }
}

function formatWibClockNow() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss} WIB`;
}

function isLocalOrigin() {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(window.location.origin);
}

function getArticleShareUrl(articleId) {
  if (!isLocalOrigin()) {
    return `${window.location.origin}/berita/${encodeURIComponent(articleId)}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#berita/${encodeURIComponent(articleId)}`;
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

function renderDewanDetailPageView() {
  updateDocumentMeta(null);
  const meetings = getSortedMeetings();
  const activeMeeting = meetings.find((m) => m.id === state.absensi.selectedMeetingId) || meetings[0] || null;
  const activeRows = activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : [];
  let row = activeRows.find((r) => r.dewanId === state.dewanDetailId) || null;

  if (!row) {
    const member = state.dewan.find((m) => m.id === state.dewanDetailId);
    if (member) {
      row = {
        dewanId: member.id,
        nama: String(member.nama || "Anggota Dewan").trim(),
        jabatan: String(member.jabatan || "Anggota DPRD").trim(),
        komisi: String(member.komisi || "").trim(),
        fraksi: String(member.fraksi || "").trim(),
        dapil: String(member.dapil || "").trim(),
        fotoUrl: safeHttpUrl(member.fotoUrl || ""),
        status: "Belum Hadir",
        checkedInAt: ""
      };
    }
  }

  if (!row) {
    const stillLoading = !state.loaded.dewan && state.syncStatus === "syncing";
    return `
      ${renderErrorBanner()}
      <div class="panel-card p-10 text-center">
        <h1 class="font-serif text-xl font-bold text-slate-900">
          ${stillLoading ? "Memuat profil anggota DPRD..." : "Data anggota DPRD tidak ditemukan"}
        </h1>
        <a href="#kehadiran" data-nav-jump="kehadiran" class="btn-primary mt-5">
          ${icon("arrowLeft", "w-4 h-4")}
          Kembali ke Daftar Hadir
        </a>
      </div>
    `;
  }

  document.title = `${row.nama} — Daftar Hadir DPRD Kabupaten Brebes`;
  const fotoUrl = safeHttpUrl(row.fotoUrl);
  const checkIn = row.status === "Hadir" && row.checkedInAt ? formatCheckedIn(row.checkedInAt) : "";

  const meetingRecords = [];
  const summary = { total: 0, hadir: 0, izinSakit: 0, belum: 0 };
  meetings.forEach((m) => {
    const rec = m?.peserta && typeof m.peserta === "object" ? m.peserta[row.dewanId] : null;
    if (!rec) return;
    const st = ATTENDANCE_BADGE[rec.status] ? rec.status : "Belum Hadir";
    summary.total += 1;
    if (st === "Hadir") summary.hadir += 1;
    else if (st === "Izin" || st === "Sakit") summary.izinSakit += 1;
    else summary.belum += 1;
    meetingRecords.push({
      meeting: m,
      status: st,
      checkedInAt: formatCheckedIn(rec.checkedInAt || "")
    });
  });

  return `
    ${renderErrorBanner()}

    <div class="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
      <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <a href="#berita" data-nav-jump="berita" class="hover:text-parliament-900 font-medium">Beranda</a>
        <span>/</span>
        <a href="#kehadiran" data-nav-jump="kehadiran" class="hover:text-parliament-900 font-medium">Daftar Hadir Dewan</a>
        <span>/</span>
        <span class="font-semibold text-parliament-900">${esc(row.nama)}</span>
      </nav>
      <a href="#kehadiran" data-nav-jump="kehadiran" class="btn-secondary text-xs py-1.5 px-3">
        ${icon("arrowLeft", "w-3.5 h-3.5")}
        Kembali ke Daftar Hadir
      </a>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="lg:col-span-8 space-y-5">
        <section class="panel-card p-6 space-y-6">
          <div class="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            ${
              fotoUrl
                ? `<a href="${esc(fotoUrl)}" target="_blank" rel="noopener noreferrer" class="w-36 h-44 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 flex items-center justify-center" title="Buka foto penuh di tab baru">
                    <img src="${esc(fotoUrl)}" alt="${esc(row.nama)}" class="w-full h-full object-contain" />
                  </a>`
                : `<div class="w-36 h-44 rounded-lg bg-parliament-100 text-parliament-900 border border-[#C6D8EF] flex items-center justify-center text-3xl font-bold shrink-0">${esc(getInitials(row.nama))}</div>`
            }
            <div class="min-w-0 flex-1 text-center sm:text-left space-y-2">
              <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                ${activeMeeting ? renderAttendanceBadge(row.status) : ""}
              </div>
              <h1 class="font-serif text-2xl sm:text-[28px] font-bold text-slate-900 leading-tight">${esc(row.nama)}</h1>
              <p class="text-sm font-semibold text-parliament-900">${esc(row.jabatan || "Anggota DPRD")}</p>
              ${row.fraksi ? `<p class="text-xs text-slate-600">${esc(row.fraksi)}</p>` : ""}
              ${fotoUrl ? `
                <div class="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                  <button type="button" id="dewan-download-photo" data-photo-url="${esc(fotoUrl)}" data-photo-slug="${esc(row.dewanId || row.nama)}" class="inline-flex items-center gap-1 text-xs font-semibold text-parliament-900 hover:underline">
                    ${icon("download", "w-3.5 h-3.5")}
                    <span>Unduh Foto</span>
                  </button>
                  <a href="${esc(fotoUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-parliament-900 hover:underline">
                    Lihat Foto Penuh
                    ${icon("external", "w-3.5 h-3.5")}
                  </a>
                </div>
              ` : ""}
            </div>
          </div>

          <dl class="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <dt class="text-slate-500 font-medium">Jabatan</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(row.jabatan || "Anggota DPRD")}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Komisi / AKD</dt>
              <dd class="mt-1 text-sm font-semibold text-parliament-900">${esc(row.komisi || "—")}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Fraksi</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(row.fraksi || "—")}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Daerah Pemilihan (Dapil)</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(row.dapil || "—")}</dd>
            </div>
          </dl>

          ${
            activeMeeting
              ? `<div class="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-semibold text-slate-900">Agenda Rapat Aktif</span>
                    <span class="text-slate-500 tabular-nums">${esc(formatDateLong(activeMeeting.tanggal))} · ${esc(formatTimeWib(activeMeeting.waktu))}</span>
                  </div>
                  <div class="text-sm font-semibold text-parliament-900">${esc(activeMeeting.judulRapat)}</div>
                  <div class="text-slate-600">${esc(activeMeeting.lokasi || "Ruang Rapat DPRD Kabupaten Brebes")}</div>
                </div>`
              : ""
          }
        </section>

        <section class="panel-card overflow-hidden" data-gsap-reveal>
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-slate-900">Kehadiran pada Agenda Rapat</h2>
          </div>
          ${
            meetingRecords.length
              ? `<div class="divide-y divide-slate-200">
                  ${meetingRecords
                    .map(
                      (rec) => `
                        <div class="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div class="min-w-0">
                            <div class="font-semibold text-slate-900 leading-snug">${esc(rec.meeting.judulRapat)}</div>
                            <div class="mt-0.5 text-slate-500 tabular-nums">
                              ${esc(formatDateShort(rec.meeting.tanggal))} · ${esc(formatTimeWib(rec.meeting.waktu))} · ${esc(rec.meeting.jenisRapat)}
                            </div>
                          </div>
                          <div class="flex items-center gap-2 shrink-0">
                            ${renderAttendanceBadge(rec.status)}
                          </div>
                        </div>
                      `
                    )
                    .join("")}
                </div>`
              : `<div class="p-6 text-center text-xs text-slate-500">Belum ada agenda rapat tercatat untuk anggota ini.</div>`
          }
        </section>
      </div>

      <aside class="lg:col-span-4 space-y-5">
        <div class="panel-card p-5 space-y-4" data-gsap-reveal>
          <h2 class="text-sm font-semibold text-slate-900 pb-2.5 border-b border-slate-200">Keanggotaan DPRD Brebes</h2>
          <dl class="space-y-2.5 text-xs">
            <div>
              <dt class="text-slate-500">Komisi / AKD</dt>
              <dd class="mt-0.5 font-semibold text-[#0B1F3A]">${esc(row.komisi || "—")}</dd>
            </div>
            <div>
              <dt class="text-slate-500">Fraksi</dt>
              <dd class="mt-0.5 font-semibold text-slate-900">${esc(row.fraksi || "—")}</dd>
            </div>
            <div>
              <dt class="text-slate-500">Daerah Pemilihan</dt>
              <dd class="mt-0.5 font-semibold text-slate-900">${esc(row.dapil || "—")}</dd>
            </div>
          </dl>
          <a href="#kehadiran" data-nav-jump="kehadiran" class="btn-secondary w-full text-xs">
            ${icon("arrowLeft", "w-3.5 h-3.5")}
            Daftar Hadir Dewan
          </a>
        </div>
      </aside>
    </div>
  `;
}

function downloadPublicCalendarIcs(item) {
  const mDate = String(item?.tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!mDate) return false;
  const mTime = String(item?.waktu || "09:00").match(/^(\d{1,2}):(\d{2})/);
  const hh = Number(mTime ? mTime[1] : 9);
  const mm = Number(mTime ? mTime[2] : 0);
  const start = new Date(Number(mDate[1]), Number(mDate[2]) - 1, Number(mDate[3]), hh, mm, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  const fmtLocal = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const escIcs = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sekretariat DPRD Kabupaten Brebes//Portal Publik//ID",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${escIcs(item?.id || `agenda-${Date.now()}`)}@dprd-brebes`,
    `DTSTAMP:${fmtLocal(new Date())}`,
    `DTSTART;TZID=Asia/Jakarta:${fmtLocal(start)}`,
    `DTEND;TZID=Asia/Jakarta:${fmtLocal(end)}`,
    `SUMMARY:${escIcs(item?.judul || "Agenda DPRD Kabupaten Brebes")}`,
    `LOCATION:${escIcs(item?.lokasi || "Gedung DPRD Kabupaten Brebes")}`,
    `DESCRIPTION:${escIcs(`Agenda resmi ${item?.kategori || "DPRD"} Kabupaten Brebes.`)}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `agenda-${String(item?.id || "dprd-brebes").replace(/[^a-z0-9_-]/gi, "-")}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return true;
}

function renderAgendaDetailPageView() {
  updateDocumentMeta(null);
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();
  const rawItem = state.jadwal.find((j) => j.id === state.agendaDetailId);
  const item = rawItem && rawItem.status === "Terjadwal" ? rawItem : null;

  if (!item) {
    const stillLoading = !state.loaded.jadwal && state.syncStatus === "syncing";
    return `
      ${renderErrorBanner()}
      <div class="panel-card p-10 text-center">
        <h1 class="font-serif text-xl font-bold text-slate-900">
          ${stillLoading ? "Memuat detail agenda..." : "Agenda tidak ditemukan"}
        </h1>
        <a href="#agenda" data-nav-jump="agenda" class="btn-primary mt-5">
          ${icon("arrowLeft", "w-4 h-4")}
          Kembali ke Jadwal Agenda
        </a>
      </div>
    `;
  }

  document.title = `${item.judul} — Agenda DPRD Kabupaten Brebes`;
  const agendaStatus = getPublicAgendaStatus(item);
  const sb = AGENDA_SCHEDULE_BADGE[agendaStatus] || AGENDA_SCHEDULE_BADGE.Mendatang;

  return `
    ${renderErrorBanner()}

    <div class="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
      <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <a href="#berita" data-nav-jump="berita" class="hover:text-parliament-900 font-medium">Beranda</a>
        <span>/</span>
        <a href="#agenda" data-nav-jump="agenda" class="hover:text-parliament-900 font-medium">Jadwal Agenda</a>
        <span>/</span>
        <span class="font-semibold text-parliament-900">${esc(item.kategori)}</span>
      </nav>
      <a href="#agenda" data-nav-jump="agenda" class="btn-secondary text-xs py-1.5 px-3">
        ${icon("arrowLeft", "w-3.5 h-3.5")}
        Kembali ke Jadwal Agenda
      </a>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="lg:col-span-8">
        <article class="panel-card p-6 sm:p-8 space-y-6">
          <div class="flex flex-wrap items-center gap-2">
            ${renderCategoryPill(item.kategori)}
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border" style="background:${sb.bg};color:${sb.text};border-color:${sb.border};">
              ${esc(sb.label)}
            </span>
          </div>

          <h1 class="font-serif text-2xl sm:text-[30px] font-bold text-slate-900 leading-tight">${esc(item.judul)}</h1>

          <dl class="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <dt class="text-slate-500 font-medium">Hari &amp; Tanggal</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900 tabular-nums">${esc(formatDateLong(item.tanggal))}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Waktu</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900 tabular-nums">${esc(formatTimeWib(item.waktu))}</dd>
            </div>
            <div>
              <dt class="text-slate-500 font-medium">Lokasi</dt>
              <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(item.lokasi || "Gedung DPRD Kabupaten Brebes")}</dd>
            </div>
          </dl>

          <div class="pt-2 flex flex-wrap items-center gap-2">
            <button type="button" id="agenda-download-ics" class="btn-secondary text-xs">
              ${icon("calendar", "w-3.5 h-3.5")}
              <span>Simpan ke Kalender (.ics)</span>
            </button>
          </div>
        </article>
      </div>

      ${renderSidebarWidgets(allNews, upcoming, meetings)}
    </div>
  `;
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

  const statusOrder = { Hadir: 0, "Tidak Hadir": 1 };
  return rows.sort((a, b) => {
    const sa = statusOrder[a.status] ?? 9;
    const sb = statusOrder[b.status] ?? 9;
    if (sa !== sb) return sa - sb;
    return a.nama.localeCompare(b.nama, "id");
  });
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

function getFeaturedCouncilMembers() {
  const active = state.dewan.filter((d) => d && d.aktif !== false);
  const rank = (m) => {
    const j = String(m.jabatan || "").toLowerCase();
    const k = String(m.komisi || "").toLowerCase();
    if (j.includes("ketua dprd") && !j.includes("wakil")) return 0;
    if (j.includes("wakil ketua dprd")) return 1;
    if (k.includes("pimpinan")) return 2;
    if (j.includes("ketua")) return 3;
    return 4;
  };
  return [...active]
    .sort((a, b) => rank(a) - rank(b) || String(a.nama || "").localeCompare(String(b.nama || ""), "id"))
    .slice(0, 4);
}

function renderSidebarWidgets(allNews, upcoming, _meetings, excludeArticleId = "") {
  const latestFive = allNews.filter((it) => it.id !== excludeArticleId).slice(0, 5);
  const nextThree = upcoming.slice(0, 3);
  const featuredDewan = getFeaturedCouncilMembers();
  const allCats = getNewsCategoryList(allNews);
  const catCounts = new Map();
  allNews.forEach((n) => {
    const k = String(n.kategori || "").trim().toLowerCase();
    if (k) catCounts.set(k, (catCounts.get(k) || 0) + 1);
  });

  const kategoriWidgetHtml = `
    <section class="bg-white border border-slate-200 rounded-[4px] overflow-hidden shadow-panel" data-gsap-reveal>
      <div class="bg-[#0B1F3A] text-white px-4 py-2.5 border-b-2 border-[#C99D44] flex items-center justify-between gap-2">
        <h2 class="text-[11px] font-bold uppercase tracking-[0.12em]">Kategori Berita</h2>
        <span class="font-mono text-[11px] text-[#E8C97E]">${allCats.length}</span>
      </div>
      <div class="p-3 flex flex-wrap gap-1.5">
        ${allCats
          .map((cat) => {
            const cnt = catCounts.get(cat.toLowerCase()) || 0;
            const isActive = state.view === "berita" && state.berita.category === cat;
            return `
              <button
                type="button"
                data-sidebar-cat="${esc(cat)}"
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] text-[11.5px] font-semibold border transition-colors ${
                  isActive
                    ? "bg-[#8C1D24] border-[#8C1D24] text-white"
                    : "bg-[#FAF8F4] border-slate-200 text-[#0B1F3A] hover:border-[#0B1F3A] hover:bg-white"
                }"
              >
                <span>${esc(cat)}</span>
                <span class="font-mono text-[10.5px] ${isActive ? "text-white/85" : "text-slate-400"}">${cnt}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    </section>
  `;

  let dewanWidgetHtml = "";
  if (featuredDewan.length > 0) {
    dewanWidgetHtml = `
      <section class="bg-white border border-slate-200 rounded-[4px] overflow-hidden shadow-panel" data-gsap-reveal>
        <div class="bg-[#0B1F3A] text-white px-4 py-2.5 border-b-2 border-[#C99D44] flex items-center justify-between gap-2">
          <h2 class="text-[11px] font-bold uppercase tracking-[0.12em]">Pimpinan &amp; Anggota DPRD</h2>
          <span class="font-mono text-[11px] text-[#E8C97E]">${state.dewan.filter((d) => d.aktif !== false).length}</span>
        </div>
        <div class="divide-y divide-slate-200">
          ${featuredDewan
            .map((m) => {
              const photo = safeHttpUrl(m.fotoUrl);
              return `
                <button type="button" data-dewan-detail="${esc(m.id)}" class="group w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors">
                  ${
                    photo
                      ? `<div class="w-11 h-12 rounded-[3px] overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                          <img src="${esc(photo)}" alt="${esc(m.nama)}" loading="lazy" data-dewan-img="true" class="w-full h-full object-cover object-top" />
                          <div class="hidden w-full h-full bg-parliament-100 text-[#0B1F3A] font-bold text-xs items-center justify-center">${esc(getInitials(m.nama))}</div>
                        </div>`
                      : `<div class="w-11 h-12 rounded-[3px] bg-parliament-100 text-[#0B1F3A] border border-slate-200 font-bold text-xs flex items-center justify-center shrink-0">${esc(getInitials(m.nama))}</div>`
                  }
                  <div class="min-w-0 flex-1">
                    <div class="text-[13px] font-bold text-[#0B1F3A] group-hover:text-[#8C1D24] transition-colors truncate">${esc(m.nama)}</div>
                    <div class="text-[11px] font-semibold text-[#8C1D24] truncate">${esc(m.jabatan || "Anggota DPRD")}</div>
                    <div class="text-[11px] text-slate-500 truncate">${esc([m.komisi, m.fraksi].filter(Boolean).join(" · "))}</div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-200">
          <button type="button" data-nav-jump="kehadiran" class="w-full inline-flex items-center justify-between text-[11.5px] font-bold text-[#0B1F3A] hover:text-[#8C1D24] transition-colors">
            <span>Lihat Daftar Hadir Rapat</span>
            ${icon("arrowRight", "w-3.5 h-3.5")}
          </button>
        </div>
      </section>
    `;
  }

  return `
    <aside class="lg:col-span-4 space-y-6" aria-label="Informasi DPRD Kabupaten Brebes">
      <section class="bg-white border border-slate-200 rounded-[4px] overflow-hidden shadow-panel" data-gsap-reveal>
        <div class="bg-[#0B1F3A] text-white px-4 py-2.5 border-b-2 border-[#C99D44] flex items-center justify-between gap-2">
          <h2 class="text-[11px] font-bold uppercase tracking-[0.12em]">${excludeArticleId ? "Berita Lainnya" : "Indeks Berita"}</h2>
          <span class="font-mono text-[11px] text-[#E8C97E]">${allNews.length}</span>
        </div>
        ${
          latestFive.length
            ? `<ol class="divide-y divide-slate-200">
                ${latestFive
                  .map((it, idx) => `
                    <li class="px-4 py-3.5 hover:bg-slate-50/80 transition-colors">
                      <a href="#berita/${esc(encodeURIComponent(it.id))}" data-open-article="${esc(it.id)}" class="group flex items-start gap-3">
                        <span class="font-serif text-[22px] font-bold leading-none text-[#C99D44] group-hover:text-[#8C1D24] transition-colors tabular-nums w-7 shrink-0 pt-0.5">${String(idx + 1).padStart(2, "0")}</span>
                        <div class="min-w-0 flex-1">
                          <div class="font-serif text-[14.5px] font-semibold text-[#0B1F3A] group-hover:text-[#8C1D24] transition-colors leading-[1.3] line-clamp-2">
                            ${esc(it.judul)}
                          </div>
                          <div class="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span class="font-bold uppercase tracking-[0.06em] text-[#8C1D24]">${esc(it.kategori)}</span>
                            <span>·</span>
                            <span class="font-mono text-[10.5px]">${esc(formatDateShort(it.publishedAt || it.tanggal))}</span>
                          </div>
                        </div>
                      </a>
                    </li>
                  `)
                  .join("")}
              </ol>`
            : `<p class="p-4 text-xs text-slate-500">Belum ada berita lainnya.</p>`
        }
      </section>

      ${kategoriWidgetHtml}
      ${dewanWidgetHtml}

      <section class="bg-white border border-slate-200 rounded-[4px] overflow-hidden shadow-panel" data-gsap-reveal>
        <div class="bg-[#0B1F3A] text-white px-4 py-2.5 border-b-2 border-[#C99D44] flex items-center justify-between gap-2">
          <h2 class="text-[11px] font-bold uppercase tracking-[0.12em]">Agenda Kedewanan</h2>
          <span class="font-mono text-[11px] text-[#E8C97E]">${upcoming.length}</span>
        </div>
        ${
          nextThree.length
            ? `<div class="divide-y divide-slate-200">
                ${nextThree
                  .map((ag) => {
                    const dt = parseISODate(ag.tanggal);
                    const dayNum = dt ? String(dt.getDate()).padStart(2, "0") : "—";
                    const monthShort = dt ? ID_MONTHS_SHORT[dt.getMonth()] : "";
                    return `
                      <button type="button" data-open-agenda="${esc(ag.id)}" class="group w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors flex items-start gap-3">
                        <div class="w-11 shrink-0 rounded-[3px] bg-[#0B1F3A] text-white py-1.5 text-center border-b-2 border-[#C99D44]">
                          <div class="font-mono text-[14px] font-bold leading-none">${esc(dayNum)}</div>
                          <div class="mt-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#E8C97E]">${esc(monthShort)}</div>
                        </div>
                        <div class="min-w-0 flex-1">
                          <div class="text-[13px] font-bold text-[#0B1F3A] group-hover:text-[#8C1D24] transition-colors leading-snug line-clamp-2">${esc(ag.judul)}</div>
                          <div class="mt-1 font-mono text-[11px] text-slate-500 truncate">${esc(formatTimeWib(ag.waktu))} · ${esc(ag.lokasi || "Gedung DPRD Brebes")}</div>
                        </div>
                      </button>
                    `;
                  })
                  .join("")}
              </div>
              <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-200">
                <button type="button" data-nav-jump="agenda" class="w-full inline-flex items-center justify-between text-[11.5px] font-bold text-[#0B1F3A] hover:text-[#8C1D24] transition-colors">
                  <span>Lihat Semua Jadwal Agenda</span>
                  ${icon("arrowRight", "w-3.5 h-3.5")}
                </button>
              </div>`
            : `<p class="p-4 text-xs text-slate-500 leading-relaxed">Belum ada agenda kegiatan mendatang yang terjadwal.</p>`
        }
      </section>
    </aside>
  `;
}

function renderArticlePageView() {
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();
  const item = state.jadwal.find((j) => j.id === state.articleId && String(j.status || "") === "Publikasi");

  if (!item) {
    updateDocumentMeta(null);
    const stillLoading = !state.loaded.jadwal && state.syncStatus === "syncing";
    return `
      ${renderErrorBanner()}
      <div class="bg-white border border-slate-200 rounded-[4px] py-16 px-6 text-center max-w-lg mx-auto shadow-panel">
        <h1 class="font-serif text-2xl font-bold text-[#0B1F3A]">
          ${stillLoading ? "Memuat halaman berita..." : "Berita tidak ditemukan"}
        </h1>
        <p class="mt-2 text-sm text-slate-500 leading-relaxed">
          ${stillLoading ? "Mengambil naskah berita dari server DPRD Kabupaten Brebes." : "Tautan berita yang Anda buka tidak tersedia atau belum dipublikasikan."}
        </p>
        <a href="#berita" data-nav-jump="berita" class="btn-primary mt-6">
          ${icon("arrowLeft", "w-4 h-4")}
          Kembali ke Berita DPRD
        </a>
      </div>
    `;
  }

  updateDocumentMeta(item);

  const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
  const bodyHtml = buildArticleBodyHtml(item);
  const excerpt = buildArticleExcerpt(item);
  const penulisName = getPenulisLabel(item);
  const editorName = getEditorLabel(item);
  const publisherName = getPublisherLabel(item);
  const shareUrl = getArticleShareUrl(item.id);
  const shareSummary = `${item.judul}\n${shareUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareSummary)}`;
  const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const readMins = estimateReadMinutes(item);
  const related = allNews.filter((n) => n.id !== item.id).slice(0, 2);

  return `
    <div id="read-progress-bar" class="fixed top-0 left-0 z-50 h-[3px] bg-[#8C1D24] transition-[width] duration-75" style="width:0%;"></div>
    ${renderErrorBanner()}

    <div class="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs">
      <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-slate-500">
        <a href="#berita" data-nav-jump="berita" class="hover:text-[#0B1F3A] font-medium">Beranda</a>
        <span class="text-slate-400">›</span>
        <a href="#berita" data-nav-jump="berita" class="hover:text-[#0B1F3A] font-medium">Berita DPRD</a>
        <span class="text-slate-400">›</span>
        <span class="font-bold text-[#8C1D24]">${esc(item.kategori)}</span>
      </nav>
      <div class="flex items-center gap-3">
        <button type="button" id="article-jump-share" class="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-[#0B1F3A] transition-colors">
          ${icon("share", "w-3.5 h-3.5")}
          <span>Bagikan</span>
        </button>
        <span class="text-slate-300">|</span>
        <a href="#berita" data-nav-jump="berita" class="inline-flex items-center gap-1 font-bold text-[#0B1F3A] hover:text-[#8C1D24] transition-colors">
          ${icon("arrowLeft", "w-3.5 h-3.5")}
          <span>Semua Berita</span>
        </a>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
      <div class="lg:col-span-8 space-y-6">
        <article class="bg-white border border-slate-200 rounded-[4px] overflow-hidden shadow-panel">
          <div class="h-1 w-full bg-gradient-to-r from-[#0B1F3A] via-[#8C1D24] to-[#C99D44]"></div>
          <div class="p-5 sm:p-8 lg:p-10">
            <header>
              <div class="flex flex-wrap items-center gap-2.5 text-xs">
                ${renderSolidRubricTag(item.kategori)}
                ${item.subJudul ? `<span class="font-semibold text-slate-600">${esc(item.subJudul)}</span>` : ""}
                <span class="font-mono text-[11px] text-slate-500 ml-auto">${readMins} menit baca${(Number(item.viewCount) || 0) > 0 ? ` · ${Number(item.viewCount).toLocaleString("id-ID")} kali dibaca` : ""}</span>
              </div>

              <h1 class="mt-4 font-serif text-[28px] sm:text-[36px] lg:text-[41px] font-bold text-[#0B1F3A] leading-[1.13] tracking-[-0.02em] text-balance">
                ${esc(item.judul)}
              </h1>

              ${excerpt ? `<p class="mt-4 font-serif italic text-[17px] sm:text-[18.5px] text-slate-600 leading-[1.58] text-pretty">${esc(excerpt)}</p>` : ""}

              <div class="mt-6 bg-[#FAF8F4] border-y border-slate-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div class="space-y-0.5">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700">
                    <span>Penulis <strong class="font-bold text-[#0B1F3A]">${esc(penulisName)}</strong></span>
                    <span class="text-slate-300">·</span>
                    <span>Editor <strong class="font-bold text-[#0B1F3A]">${esc(editorName)}</strong></span>
                  </div>
                  <div class="text-[11px] text-slate-500">${esc(publisherName)}</div>
                </div>
                <div class="sm:text-right shrink-0 space-y-0.5">
                  <div class="font-mono text-[11.5px] font-medium text-[#0B1F3A]">${esc(formatDateLong(item.tanggal))} · ${esc(formatTimeWib(item.waktu))}</div>
                  <div class="inline-flex items-center gap-1 text-[11.5px] text-slate-500">
                    ${icon("pin", "w-3.5 h-3.5 text-[#8C1D24] shrink-0")}
                    <span>${esc(item.lokasi || "Gedung DPRD Kabupaten Brebes")}</span>
                  </div>
                </div>
              </div>
            </header>

            ${
              thumbUrl
                ? `<figure class="mt-6 mb-8 rounded-[4px] overflow-hidden border border-slate-200">
                    <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="block bg-[#0E1622]" title="Buka gambar asli di tab baru">
                      <img
                        src="${esc(thumbUrl)}"
                        alt="${esc(item.judul)}"
                        class="w-full h-auto max-h-[540px] object-contain mx-auto"
                      />
                    </a>
                    <figcaption class="bg-[#FAF8F4] border-t border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span class="italic">${esc(item.thumbnailCaption || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes")}</span>
                      <div class="flex items-center gap-3.5 shrink-0">
                        <button type="button" id="article-download-photo" class="inline-flex items-center gap-1 text-[#0B1F3A] font-bold hover:text-[#8C1D24] transition-colors">
                          ${icon("download", "w-3.5 h-3.5")}
                          <span>Unduh Foto</span>
                        </button>
                        <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-slate-600 font-semibold hover:text-[#0B1F3A] transition-colors">
                          <span>Lihat Penuh</span>
                          ${icon("external", "w-3.5 h-3.5")}
                        </a>
                      </div>
                    </figcaption>
                  </figure>`
                : `<div class="mt-7"></div>`
            }

            <div class="article-prose">
              ${bodyHtml}
            </div>

            <section id="article-share-section" class="mt-10 pt-6 border-t-2 border-[#0B1F3A] space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="section-bar-title">Bagikan Berita Ini</div>
                ${thumbUrl ? `
                  <button type="button" id="article-download-card" class="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F3A] hover:text-[#8C1D24] transition-colors">
                    ${icon("download", "w-3.5 h-3.5")}
                    <span>Unduh Foto Asli</span>
                  </button>
                ` : ""}
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-[4px] bg-[#1D8A46] hover:bg-[#166F37] text-white text-xs font-semibold transition-colors">
                  <span class="w-4 h-4 flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4">${SHARE_ICONS.whatsapp}</span>
                  <span>WhatsApp</span>
                </a>
                <a href="${esc(fbHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-[4px] bg-[#1860C2] hover:bg-[#144E9E] text-white text-xs font-semibold transition-colors">
                  <span class="w-4 h-4 flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4">${SHARE_ICONS.facebook}</span>
                  <span>Facebook</span>
                </a>
                <button type="button" id="article-share-ig" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-[4px] bg-white border border-slate-300 hover:border-[#0B1F3A] text-slate-800 text-xs font-semibold transition-colors">
                  <span class="w-4 h-4 flex items-center justify-center text-[#C13584] [&>svg]:w-4 [&>svg]:h-4">${SHARE_ICONS.instagram}</span>
                  <span>Instagram</span>
                </button>
                <button type="button" id="article-share-tiktok" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-[4px] bg-white border border-slate-300 hover:border-[#0B1F3A] text-slate-800 text-xs font-semibold transition-colors">
                  <span class="w-4 h-4 flex items-center justify-center text-slate-900 [&>svg]:w-4 [&>svg]:h-4">${SHARE_ICONS.tiktok}</span>
                  <span>TikTok</span>
                </button>
                <button type="button" id="article-copy-link" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-[#FAF8F4] border border-slate-300 hover:border-[#0B1F3A] text-[#0B1F3A] text-xs font-bold transition-colors ml-auto">
                  ${icon("copy", "w-3.5 h-3.5")}
                  <span>Salin Link</span>
                </button>
              </div>
              <div class="text-[11px] font-mono text-slate-500 bg-[#FAF8F4] border border-slate-200 rounded-[3px] px-3 py-1.5 truncate select-all">${esc(shareUrl)}</div>
              <div id="article-share-status" class="hidden rounded-[3px] bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-900"></div>
            </section>
          </div>
        </article>

        ${
          related.length
            ? `<section class="bg-white border border-slate-200 rounded-[4px] p-5 sm:p-6 shadow-panel space-y-5">
                <div class="section-bar">
                  <h2 class="section-bar-title">Baca Juga</h2>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  ${related
                    .map((rel) => {
                      const relThumb = safeHttpsUrl(rel.thumbnailUrl);
                      return `
                        <article class="group card-interactive">
                          ${
                            relThumb
                              ? `<a href="#berita/${esc(encodeURIComponent(rel.id))}" data-open-article="${esc(rel.id)}" class="card-media block w-full aspect-[16/10] rounded-[3px] bg-slate-100 overflow-hidden">
                                  <img src="${esc(relThumb)}" alt="${esc(rel.judul)}" loading="lazy" class="w-full h-full object-cover object-center" />
                                </a>`
                              : ""
                          }
                          <div class="mt-3">
                            <div class="flex items-center gap-2 text-xs">
                              ${renderEditorialKicker(rel.kategori)}
                              <span class="text-slate-300">·</span>
                              <span class="font-mono text-[11px] text-slate-500">${esc(formatDateShort(rel.publishedAt || rel.tanggal))}</span>
                            </div>
                            <h3 class="mt-1.5 font-serif text-[18px] font-bold text-[#0B1F3A] leading-snug line-clamp-2">
                              <a href="#berita/${esc(encodeURIComponent(rel.id))}" data-open-article="${esc(rel.id)}" class="group-hover:text-[#8C1D24] transition-colors">
                                ${esc(rel.judul)}
                              </a>
                            </h3>
                          </div>
                        </article>
                      `;
                    })
                    .join("")}
                </div>
              </section>`
            : ""
        }
      </div>

      ${renderSidebarWidgets(allNews, upcoming, meetings, item.id)}
    </div>
  `;
}

function renderBeritaView() {
  updateDocumentMeta(null);
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();

  const categories = ["Semua", ...getNewsCategoryList(allNews)];
  const catCounts = new Map();
  allNews.forEach((n) => {
    const key = String(n.kategori || "").trim().toLowerCase();
    if (key) catCounts.set(key, (catCounts.get(key) || 0) + 1);
  });
  const months = ["Semua", ...Array.from(new Set(allNews.map((n) => String(n.tanggal || "").slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)))).sort().reverse()];

  if (!categories.includes(state.berita.category)) state.berita.category = "Semua";
  if (!months.includes(state.berita.month)) state.berita.month = "Semua";

  const q = state.berita.search.trim().toLowerCase();
  const filtered = allNews.filter((item) => {
    if (state.berita.category !== "Semua" && String(item.kategori || "").trim() !== state.berita.category) return false;
    if (state.berita.month !== "Semua" && !String(item.tanggal || "").startsWith(state.berita.month)) return false;
    if (q) {
      const hay = `${item.judul || ""} ${item.subJudul || ""} ${item.kategori || ""} ${item.lokasi || ""} ${item.penulis || ""} ${item.editor || ""} ${item.publisher || ""} ${item.ringkasan || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / state.berita.pageSize));
  state.berita.page = Math.min(Math.max(1, state.berita.page), totalPages);
  const startIdx = (state.berita.page - 1) * state.berita.pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + state.berita.pageSize);
  const hasActiveFilter = Boolean(q || state.berita.category !== "Semua" || state.berita.month !== "Semua");
  const showFrontComplex = state.berita.page === 1 && !hasActiveFilter && pageItems.length > 0;
  const lead = showFrontComplex
    ? (pageItems.find((it) => Boolean(safeHttpsUrl(it.thumbnailUrl))) || pageItems[0])
    : null;
  const nonLeadItems = lead ? pageItems.filter((it) => it.id !== lead.id) : pageItems;
  const spotlight = showFrontComplex ? nonLeadItems.slice(0, 3) : [];
  const rest = showFrontComplex
    ? (nonLeadItems.length > 3 ? nonLeadItems.slice(3) : nonLeadItems)
    : pageItems;

  const formatMonthOpt = (ym) => {
    if (ym === "Semua") return "Semua Bulan";
    const [y, m] = ym.split("-");
    const idx = Number(m) - 1;
    return `${ID_MONTHS[idx] || m} ${y}`;
  };

  const tickerHtml = allNews.length > 0
    ? `
      <div data-motion-ticker class="mb-5 bg-white border border-slate-200 rounded-[4px] px-3.5 py-2 flex items-center gap-3 shadow-panel">
        <span class="px-2 py-0.5 rounded-[2px] bg-[#8C1D24] text-white text-[10px] font-extrabold uppercase tracking-[0.12em] shrink-0">Terkini</span>
        <a href="#berita/${esc(encodeURIComponent(allNews[0].id))}" data-open-article="${esc(allNews[0].id)}" class="text-xs sm:text-[13px] font-semibold text-[#0B1F3A] hover:text-[#8C1D24] transition-colors truncate flex-1">
          ${esc(allNews[0].judul)}
        </a>
        <span class="hidden sm:inline font-mono text-[11px] text-slate-400 shrink-0">${esc(formatDateShort(allNews[0].publishedAt || allNews[0].tanggal))}</span>
      </div>
    `
    : "";

  let frontComplexHtml = "";
  if (lead) {
    const thumbUrl = safeHttpsUrl(lead.thumbnailUrl);
    const pubDate = formatDateLong(lead.publishedAt || lead.tanggal);
    const excerpt = buildArticleExcerpt(lead);
    const penulisName = getPenulisLabel(lead);

    frontComplexHtml = `
      <section aria-label="Berita Utama dan Sorotan" class="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6 items-stretch">
        <article data-gsap-hero data-motion-card class="${spotlight.length ? "lg:col-span-8" : "lg:col-span-12"} group card-interactive relative min-h-[370px] sm:min-h-[430px] lg:min-h-[470px] rounded-[4px] overflow-hidden bg-[#0B1F3A] border border-slate-200 shadow-panel flex flex-col justify-end">
          <a href="#berita/${esc(encodeURIComponent(lead.id))}" data-open-article="${esc(lead.id)}" class="card-media absolute inset-0 block" aria-label="${esc(lead.judul)}">
            ${
              thumbUrl
                ? `<img data-gsap-parallax src="${esc(thumbUrl)}" alt="${esc(lead.judul)}" class="w-full h-full object-cover object-center" />`
                : `<div class="w-full h-full bg-gradient-to-br from-[#132D52] via-[#0B1F3A] to-[#071426] flex items-start justify-end p-8">
                    <img src="./favicon.svg" alt="" aria-hidden="true" class="w-28 h-28 opacity-15" />
                  </div>`
            }
          </a>
          <div class="hero-scrim absolute inset-0 pointer-events-none"></div>

          <div class="relative z-10 p-5 sm:p-7 lg:p-8 text-white">
            <div class="flex flex-wrap items-center gap-2.5">
              ${renderSolidRubricTag(lead.kategori)}
              <span class="px-2 py-0.5 rounded-[2px] border border-[#DFB864]/70 bg-[#0B1F3A]/60 text-[#F3D78E] text-[10px] font-bold uppercase tracking-[0.12em]">Berita Utama</span>
              <span class="font-mono text-[11px] text-slate-200/90">${esc(pubDate)}</span>
            </div>

            <h1 class="mt-3 font-serif text-[25px] sm:text-[32px] lg:text-[36px] font-bold leading-[1.13] tracking-[-0.02em] text-white text-balance">
              <a href="#berita/${esc(encodeURIComponent(lead.id))}" data-open-article="${esc(lead.id)}" class="hover:text-[#F3D78E] transition-colors">
                ${esc(lead.judul)}
              </a>
            </h1>

            <p class="mt-2.5 text-[14px] text-slate-200/95 leading-[1.62] line-clamp-2 max-w-2xl">
              ${esc(excerpt)}
            </p>

            <div class="mt-4 pt-3.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200/90">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Oleh <strong class="font-semibold text-white">${esc(penulisName)}</strong></span>
                <span class="text-white/40">·</span>
                <span class="truncate max-w-[260px]">${esc(lead.lokasi || "Gedung DPRD Kabupaten Brebes")}</span>
              </div>
              <a href="#berita/${esc(encodeURIComponent(lead.id))}" data-open-article="${esc(lead.id)}" class="inline-flex items-center gap-1.5 font-bold text-[#F3D78E] hover:text-white transition-colors shrink-0">
                <span>Baca Selengkapnya</span>
                ${icon("arrowRight", "w-3.5 h-3.5")}
              </a>
            </div>
          </div>
        </article>

        ${
          spotlight.length
            ? `<div data-gsap-hero class="lg:col-span-4 bg-white border border-slate-200 rounded-[4px] overflow-hidden shadow-panel flex flex-col">
                <div class="bg-[#0B1F3A] text-white px-4 py-2.5 border-b-2 border-[#C99D44] flex items-center justify-between">
                  <h2 class="text-[11px] font-bold uppercase tracking-[0.12em]">Sorotan Pilihan</h2>
                  <span class="text-[10px] uppercase tracking-[0.1em] text-[#E8C97E] font-semibold">Redaksi</span>
                </div>
                <div class="flex-1 divide-y divide-slate-200 flex flex-col">
                  ${spotlight
                    .map((sp) => {
                      const spThumb = safeHttpsUrl(sp.thumbnailUrl);
                      return `
                        <article class="group card-interactive px-4 py-3.5 flex-1 flex items-center gap-3.5 hover:bg-slate-50/70 transition-colors">
                          ${
                            spThumb
                              ? `<a href="#berita/${esc(encodeURIComponent(sp.id))}" data-open-article="${esc(sp.id)}" class="card-media block w-28 aspect-[16/11] shrink-0 rounded-[3px] overflow-hidden bg-slate-100">
                                  <img src="${esc(spThumb)}" alt="${esc(sp.judul)}" loading="lazy" class="w-full h-full object-cover object-center" />
                                </a>`
                              : ""
                          }
                          <div class="min-w-0 flex-1">
                            <div class="flex items-center justify-between gap-2">
                              ${renderEditorialKicker(sp.kategori)}
                              <span class="font-mono text-[10.5px] text-slate-400 shrink-0">${esc(formatDateShort(sp.publishedAt || sp.tanggal))}</span>
                            </div>
                            <h3 class="mt-1 font-serif text-[15.5px] font-bold text-[#0B1F3A] leading-[1.24] line-clamp-2">
                              <a href="#berita/${esc(encodeURIComponent(sp.id))}" data-open-article="${esc(sp.id)}" class="group-hover:text-[#8C1D24] transition-colors">
                                ${esc(sp.judul)}
                              </a>
                            </h3>
                            <div class="mt-1.5 text-[11px] text-slate-500 truncate">Oleh ${esc(getPenulisLabel(sp))}</div>
                          </div>
                        </article>
                      `;
                    })
                    .join("")}
                </div>
              </div>`
            : ""
        }
      </section>
    `;
  }

  const feedHtml = rest.length
    ? `
      <div class="bg-white border border-slate-200 rounded-[4px] p-5 sm:p-6 shadow-panel">
        <div class="section-bar">
          <h2 class="section-bar-title">${state.berita.category === "Semua" ? "Warta Kedewanan" : esc(state.berita.category)}</h2>
          <span class="font-mono text-[11px] text-slate-500">${filtered.length} publikasi</span>
        </div>

        <div class="divide-y divide-slate-200 stagger-grid">
          ${rest
            .map((item) => {
              const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
              const excerpt = buildArticleExcerpt(item);
              const penulisName = getPenulisLabel(item);
              const readMins = estimateReadMinutes(item);
              return `
                <article data-gsap-reveal data-motion-card class="group card-interactive py-5 first:pt-5 last:pb-1 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start">
                  ${
                    thumbUrl
                      ? `<a href="#berita/${esc(encodeURIComponent(item.id))}" data-open-article="${esc(item.id)}" class="card-media block w-full sm:w-[230px] md:w-[250px] aspect-[16/10] shrink-0 rounded-[3px] overflow-hidden bg-slate-100">
                          <img src="${esc(thumbUrl)}" alt="${esc(item.judul)}" loading="lazy" class="w-full h-full object-cover object-center" />
                        </a>`
                      : ""
                  }
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2 text-xs">
                      ${renderEditorialKicker(item.kategori)}
                      <span class="text-slate-300">·</span>
                      <span class="font-mono text-[11px] text-slate-500">${esc(formatDateShort(item.publishedAt || item.tanggal))}</span>
                    </div>

                    <h3 class="mt-1.5 font-serif text-[20px] sm:text-[22px] font-bold text-[#0B1F3A] leading-[1.24] tracking-[-0.015em] line-clamp-2 text-balance">
                      <a href="#berita/${esc(encodeURIComponent(item.id))}" data-open-article="${esc(item.id)}" class="group-hover:text-[#8C1D24] transition-colors">
                        ${esc(item.judul)}
                      </a>
                    </h3>

                    <p class="mt-2 text-[13.5px] text-slate-600 leading-[1.64] line-clamp-2 text-pretty">
                      ${esc(excerpt)}
                    </p>

                    <div class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-slate-500">
                      <span>Oleh <strong class="font-semibold text-slate-800">${esc(penulisName)}</strong></span>
                      <span class="text-slate-300">·</span>
                      <span class="truncate max-w-[240px]">${esc(item.lokasi || "Gedung DPRD Kab. Brebes")}</span>
                      <span class="text-slate-300">·</span>
                      <span class="font-mono">${readMins} mnt</span>
                    </div>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      </div>
    `
    : "";

  const emptyHtml = !filtered.length
    ? `
      <div class="bg-white border border-slate-200 rounded-[4px] py-16 px-6 text-center shadow-panel">
        <div class="font-serif text-xl font-bold text-[#0B1F3A]">
          ${allNews.length ? "Tidak ada berita yang sesuai filter" : "Belum ada publikasi berita"}
        </div>
        <p class="mt-1.5 text-[13.5px] text-slate-500 leading-relaxed max-w-md mx-auto">
          ${
            allNews.length
              ? "Coba ubah kata kunci pencarian atau pilih rubrik lain."
              : "Berita resmi yang dipublikasikan oleh Humas DPRD Kabupaten Brebes akan tayang otomatis di sini."
          }
        </p>
        ${
          allNews.length
            ? `<button type="button" id="berita-reset-filter" class="btn-secondary mt-4">Atur Ulang Filter</button>`
            : ""
        }
      </div>
    `
    : "";

  const paginationHtml = totalPages > 1
    ? `
      <nav aria-label="Navigasi Halaman Berita" class="mt-5 bg-white border border-slate-200 rounded-[4px] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-panel">
        <span class="text-slate-600 tabular-nums">
          Menampilkan <strong class="text-[#0B1F3A]">${startIdx + 1}–${Math.min(startIdx + pageItems.length, filtered.length)}</strong> dari <strong class="text-[#0B1F3A]">${filtered.length}</strong> berita
        </span>
        <div class="flex items-center gap-2">
          <button type="button" id="berita-prev-page" class="btn-secondary text-xs py-1.5 px-3" ${state.berita.page <= 1 ? "disabled" : ""}>
            ${icon("arrowLeft", "w-3.5 h-3.5")}
            Sebelumnya
          </button>
          <span class="font-mono text-slate-700 font-semibold px-1">${state.berita.page} / ${totalPages}</span>
          <button type="button" id="berita-next-page" class="btn-secondary text-xs py-1.5 px-3" ${state.berita.page >= totalPages ? "disabled" : ""}>
            Berikutnya
            ${icon("arrowRight", "w-3.5 h-3.5")}
          </button>
        </div>
      </nav>
    `
    : "";

  return `
    ${renderErrorBanner()}
    ${tickerHtml}
    ${frontComplexHtml}

    <section aria-label="Kategori dan Pencarian Berita" class="mb-6 bg-white border border-slate-200 rounded-[4px] px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-panel">
      <div class="flex items-center gap-4 overflow-x-auto no-scrollbar -mb-px">
        ${categories
          .map((cat) => {
            const count = cat === "Semua" ? allNews.length : (catCounts.get(cat.toLowerCase()) || 0);
            return `
              <button type="button" data-berita-cat="${esc(cat)}" class="rubric-tab ${cat === state.berita.category ? "is-active" : ""}">
                <span>${esc(cat)}</span>
                <span class="ml-1 font-mono text-[10.5px] opacity-65">(${count})</span>
              </button>
            `;
          })
          .join("")}
      </div>

      <div class="flex items-center gap-2 py-2.5 shrink-0">
        <div class="relative flex-1 sm:w-56">
          <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon("search", "w-3.5 h-3.5")}</span>
          <input id="berita-search" type="search" maxlength="120" value="${esc(state.berita.search)}" placeholder="Cari berita DPRD..." class="w-full rounded-[3px] border border-slate-300 bg-[#FAF8F4] focus:bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] transition-colors" />
        </div>
        <select id="berita-month" aria-label="Filter Bulan" class="rounded-[3px] border border-slate-300 bg-[#FAF8F4] focus:bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-[#0B1F3A] transition-colors">
          ${months.map((m) => `<option value="${esc(m)}" ${m === state.berita.month ? "selected" : ""}>${esc(formatMonthOpt(m))}</option>`).join("")}
        </select>
      </div>
    </section>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
      <div class="lg:col-span-8">
        ${feedHtml}
        ${!rest.length && lead ? `<div class="bg-white border border-slate-200 rounded-[4px] p-5 text-xs text-slate-500">Menampilkan berita utama di atas.</div>` : ""}
        ${paginationHtml}
        ${emptyHtml}
      </div>

      ${renderSidebarWidgets(allNews, upcoming, meetings)}
    </div>
  `;
}

function renderKehadiranView() {
  updateDocumentMeta(null);
  const meetings = getSortedMeetings();

  if (!meetings.length) {
    return `
      ${renderErrorBanner()}
      <section class="mb-6 pb-4 border-b border-slate-200">
        <h1 class="font-serif text-[26px] sm:text-[30px] font-bold text-slate-900 tracking-tight leading-tight">
          Daftar Hadir Anggota DPRD Kabupaten Brebes
        </h1>
      </section>
      <div class="panel-card p-10 text-center">
        <div class="text-[15px] font-semibold text-slate-900">Belum ada agenda rapat dewan</div>
        <p class="mt-1 text-[13px] text-slate-500">Daftar kehadiran rapat akan muncul otomatis setelah dicatat oleh Sekretariat DPRD Kabupaten Brebes.</p>
      </div>
    `;
  }

  if (!state.absensi.selectedMeetingId || !meetings.some((m) => m.id === state.absensi.selectedMeetingId)) {
    state.absensi.selectedMeetingId = meetings[0].id;
  }

  const activeMeeting = meetings.find((m) => m.id === state.absensi.selectedMeetingId) || meetings[0];
  const allRows = buildMeetingAttendanceRows(activeMeeting);
  const total = allRows.length;

  const komisiList = mergeReferenceOptions(
    state.referensi.komisi,
    OFFICIAL_BREBES_KOMISI,
    allRows.map((r) => r.komisi)
  );
  const fraksiList = mergeReferenceOptions(
    state.referensi.fraksi,
    OFFICIAL_BREBES_FRAKSI,
    allRows.map((r) => r.fraksi)
  );
  const dapilList = mergeReferenceOptions(
    state.referensi.dapil,
    OFFICIAL_BREBES_DAPIL,
    allRows.map((r) => r.dapil)
  );
  if (!komisiList.includes(state.absensi.komisi)) state.absensi.komisi = "Semua";
  if (!fraksiList.includes(state.absensi.fraksi)) state.absensi.fraksi = "Semua";
  if (!dapilList.includes(state.absensi.dapil)) state.absensi.dapil = "Semua";
  if (!["Semua", "Hadir", "Tidak Hadir"].includes(state.absensi.status)) state.absensi.status = "Semua";

  const q = state.absensi.search.trim().toLowerCase();
  const filteredRows = allRows.filter((r) => {
    const publicStatus = getPublicPresenceLabel(r.status);
    if (state.absensi.status !== "Semua" && publicStatus !== state.absensi.status) return false;
    if (state.absensi.komisi !== "Semua" && r.komisi !== state.absensi.komisi) return false;
    if (state.absensi.fraksi !== "Semua" && r.fraksi !== state.absensi.fraksi) return false;
    if (state.absensi.dapil !== "Semua" && r.dapil !== state.absensi.dapil) return false;
    if (q) {
      const hay = `${r.nama} ${r.jabatan} ${r.komisi} ${r.fraksi} ${r.dapil}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const statusTabs = [
    { key: "Semua", label: "Semua" },
    { key: "Hadir", label: "Hadir" },
    { key: "Tidak Hadir", label: "Tidak Hadir" }
  ];

  return `
    ${renderErrorBanner()}

    <section data-gsap-hero class="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200">
      <h1 class="font-serif text-[26px] sm:text-[30px] font-bold text-[#0B1F3A] tracking-tight leading-tight">
        Daftar Hadir Anggota DPRD Kabupaten Brebes
      </h1>

      <div class="w-full lg:w-[420px]">
        <label for="meeting-selector" class="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Pilih Agenda Rapat</label>
        <select id="meeting-selector" class="field-input font-medium">
          ${meetings
            .map(
              (m) => `
                <option value="${esc(m.id)}" ${m.id === activeMeeting.id ? "selected" : ""}>
                  ${esc(formatDateShort(m.tanggal))} — ${esc(m.judulRapat)} (${esc(m.jenisRapat)})
                </option>
              `
            )
            .join("")}
        </select>
      </div>
    </section>

    <section data-gsap-hero class="panel-card p-5 mb-5">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2 mb-1.5">
          <span class="inline-flex items-center px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold bg-[#0B1F3A] text-white">
            ${esc(activeMeeting.jenisRapat)}
          </span>
          <span class="font-mono text-xs text-slate-500 tabular-nums">${esc(formatDateLong(activeMeeting.tanggal))}</span>
        </div>
        <h2 class="font-serif text-[20px] sm:text-[22px] font-bold text-[#0B1F3A] leading-snug">${esc(activeMeeting.judulRapat)}</h2>
        <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span class="inline-flex items-center gap-1.5 tabular-nums">${icon("clock", "w-3.5 h-3.5 text-[#8C1D24]")}${esc(formatTimeWib(activeMeeting.waktu))}</span>
          <span class="inline-flex items-center gap-1.5">${icon("pin", "w-3.5 h-3.5 text-[#8C1D24]")}${esc(activeMeeting.lokasi || "Ruang Rapat DPRD Kabupaten Brebes")}</span>
        </div>
      </div>
    </section>

    <section class="panel-card p-4 mb-5">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div class="md:col-span-3 relative">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon("search", "w-4 h-4")}</span>
          <input id="absensi-search" type="search" maxlength="120" value="${esc(state.absensi.search)}" placeholder="Cari nama atau jabatan..." class="field-input pl-9" />
        </div>
        <div class="md:col-span-3">
          <select id="absensi-komisi" aria-label="Filter Komisi" class="field-input">
            ${komisiList.map((k) => `<option value="${esc(k)}" ${k === state.absensi.komisi ? "selected" : ""}>${esc(k === "Semua" ? "Semua Komisi" : k)}</option>`).join("")}
          </select>
        </div>
        <div class="md:col-span-3">
          <select id="absensi-fraksi" aria-label="Filter Fraksi" class="field-input">
            ${fraksiList.map((f) => `<option value="${esc(f)}" ${f === state.absensi.fraksi ? "selected" : ""}>${esc(f === "Semua" ? "Semua Fraksi" : f)}</option>`).join("")}
          </select>
        </div>
        <div class="md:col-span-3">
          <select id="absensi-dapil" aria-label="Filter Dapil" class="field-input">
            ${dapilList.map((dp) => `<option value="${esc(dp)}" ${dp === state.absensi.dapil ? "selected" : ""}>${esc(dp === "Semua" ? "Semua Dapil" : dp)}</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          ${statusTabs
            .map(
              (st) => `
                <button type="button" data-absensi-status="${esc(st.key)}" class="pill-filter ${st.key === state.absensi.status ? "is-active" : ""}">
                  ${esc(st.label)}
                </button>
              `
            )
            .join("")}
        </div>
      </div>
    </section>

    ${
      filteredRows.length
        ? `
          <section aria-label="Daftar Kartu Kehadiran Anggota Dewan" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            ${filteredRows
              .map((row) => {
                const avatarHtml = row.fotoUrl
                  ? `<div class="w-11 h-11 rounded-lg overflow-hidden border border-slate-200 bg-parliament-100 shrink-0">
                      <img src="${esc(row.fotoUrl)}" alt="${esc(row.nama)}" loading="lazy" data-dewan-img="true" class="w-full h-full object-cover object-top" />
                      <div class="hidden w-full h-full bg-parliament-100 text-parliament-900 font-bold text-xs items-center justify-center">${esc(getInitials(row.nama))}</div>
                    </div>`
                  : `<div class="w-11 h-11 rounded-lg bg-parliament-100 text-parliament-900 border border-[#C6D8EF] font-bold text-xs flex items-center justify-center shrink-0">${esc(getInitials(row.nama))}</div>`;

                const metaLine = [row.komisi, row.fraksi].filter(Boolean).join(" · ");
                const footText = row.dapil || "—";

                return `
                  <article role="button" tabindex="0" data-gsap-reveal data-motion-card data-dewan-detail="${esc(row.dewanId)}" class="panel-card p-3.5 flex flex-col justify-between gap-3 cursor-pointer hover:border-parliament-900/50 hover:shadow-md transition-colors text-left">
                    <div>
                      <div class="flex items-start justify-between gap-2">
                        ${avatarHtml}
                        ${renderAttendanceBadge(row.status)}
                      </div>
                      <h3 class="mt-2.5 text-[13.5px] font-semibold text-slate-900 leading-snug line-clamp-2">
                        ${esc(row.nama)}
                      </h3>
                      <div class="mt-0.5 text-[11.5px] font-medium text-parliament-900 truncate">
                        ${esc(row.jabatan)}
                      </div>
                      ${
                        metaLine
                          ? `<div class="mt-1 text-[11px] text-slate-500 line-clamp-2">${esc(metaLine)}</div>`
                          : ""
                      }
                    </div>
                    <div class="pt-2 border-t border-slate-200 flex items-center justify-between gap-1 text-[11px] text-slate-500">
                      <span class="truncate">${esc(footText)}</span>
                      <span class="text-parliament-900 font-semibold shrink-0">Detail</span>
                    </div>
                  </article>
                `;
              })
              .join("")}
          </section>
        `
        : total === 0
          ? `
            <div class="panel-card p-10 text-center">
              <div class="text-[15px] font-semibold text-slate-900">Belum ada peserta terdaftar pada rapat ini</div>
              <p class="mt-1 text-[13px] text-slate-500">Daftar peserta kehadiran sedang disiapkan oleh Sekretariat DPRD Kabupaten Brebes.</p>
            </div>
          `
          : `
            <div class="panel-card p-10 text-center">
              <div class="text-[15px] font-semibold text-slate-900">Tidak ada anggota dewan yang sesuai</div>
              <p class="mt-1 text-[13px] text-slate-500">Ubah pencarian atau atur ulang filter status, komisi, dan fraksi.</p>
              <button type="button" id="absensi-reset-filter" class="btn-secondary mt-4">Atur Ulang Filter</button>
            </div>
          `
    }
  `;
}

function renderAgendaView() {
  updateDocumentMeta(null);
  const allUpcoming = getUpcomingAgendas();
  const stageFilters = ["Semua", "Hari Ini", "Mendatang"];
  if (!stageFilters.includes(state.agenda.status)) state.agenda.status = "Semua";

  const q = state.agenda.search.trim().toLowerCase();
  const filtered = allUpcoming.filter((item) => {
    const agendaStatus = getPublicAgendaStatus(item);
    if (state.agenda.status !== "Semua" && agendaStatus !== state.agenda.status) return false;
    if (q) {
      const hay = `${item.judul || ""} ${item.kategori || ""} ${item.lokasi || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return `
    ${renderErrorBanner()}

    <section class="mb-6 pb-4 border-b border-slate-200">
      <h1 class="font-serif text-[26px] sm:text-[30px] font-bold text-slate-900 tracking-tight leading-tight">
        Agenda Mendatang DPRD Kabupaten Brebes
      </h1>
    </section>

    <section class="panel-card p-4 mb-5">
      <div class="flex flex-col md:flex-row md:items-center gap-3">
        <div class="relative flex-1">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon("search", "w-4 h-4")}</span>
          <input id="agenda-search" type="search" maxlength="120" value="${esc(state.agenda.search)}" placeholder="Cari agenda kegiatan, rubrik, atau lokasi..." class="field-input pl-9" />
        </div>
        <div class="flex items-center gap-1.5 overflow-x-auto">
          ${stageFilters
            .map(
              (st) => `
                <button type="button" data-agenda-status="${esc(st)}" class="pill-filter ${st === state.agenda.status ? "is-active" : ""}">
                  ${esc(st === "Semua" ? "Semua Agenda" : st)}
                </button>
              `
            )
            .join("")}
        </div>
      </div>
    </section>

    ${
      filtered.length
        ? `
          <div class="panel-card overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="bg-slate-100 border-b border-slate-200 text-[11.5px] font-semibold uppercase tracking-wide text-slate-600">
                    <th class="py-3 px-4 w-44">Tanggal &amp; Jam</th>
                    <th class="py-3 px-4">Kegiatan</th>
                    <th class="py-3 px-4 w-64">Lokasi</th>
                    <th class="py-3 px-4 w-36">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200 text-[13px]">
                  ${filtered
                    .map((item) => {
                      const agendaStatus = getPublicAgendaStatus(item);
                      const sb = AGENDA_SCHEDULE_BADGE[agendaStatus] || AGENDA_SCHEDULE_BADGE.Mendatang;
                      return `
                        <tr data-open-agenda="${esc(item.id)}" tabindex="0" class="hover:bg-slate-50 transition-colors cursor-pointer">
                          <td class="py-3.5 px-4 align-top tabular-nums">
                            <div class="font-semibold text-slate-900">${esc(formatDateShort(item.tanggal))}</div>
                            <div class="text-xs text-slate-500 mt-0.5">${esc(formatTimeWib(item.waktu))}</div>
                          </td>
                          <td class="py-3.5 px-4 align-top">
                            <div class="mb-1">${renderCategoryPill(item.kategori)}</div>
                            <div class="font-semibold text-slate-900 hover:text-parliament-900 leading-snug">${esc(item.judul)}</div>
                          </td>
                          <td class="py-3.5 px-4 align-top text-slate-700">${esc(item.lokasi || "Gedung DPRD Kabupaten Brebes")}</td>
                          <td class="py-3.5 px-4 align-top">
                            <span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border" style="background:${sb.bg};color:${sb.text};border-color:${sb.border};">
                              ${esc(sb.label)}
                            </span>
                          </td>
                        </tr>
                      `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        `
        : `
          <div class="panel-card p-10 text-center">
            <div class="text-[15px] font-semibold text-slate-900">Belum ada agenda terjadwal</div>
            <p class="mt-1 text-[13px] text-slate-500">Agenda mendatang DPRD Kabupaten Brebes akan tampil di halaman ini.</p>
          </div>
        `
    }
  `;
}

function renderSignageView() {
  updateDocumentMeta(null);
  document.title = "Layar TV Informasi — DPRD Kabupaten Brebes";
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();
  const activeMeeting = meetings[0] || null;
  const rows = activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : [];
  const todayLabel = formatDateLong(getTodayISO());
  const tickerItem = allNews[0] || upcoming[0] || null;

  const mainZoneHtml = activeMeeting
    ? `
      <section class="flex-1 flex flex-col gap-4 min-h-0">
        <div class="rounded-lg bg-[#0B1F3A] border border-[#C99D44]/40 p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded bg-[#8C1D24] text-white text-[11px] font-bold uppercase tracking-[0.12em]">
              ${esc(activeMeeting.jenisRapat || "Rapat DPRD")}
            </span>
            <span class="font-mono text-xs text-[#E8C97E] tabular-nums">
              ${esc(formatDateLong(activeMeeting.tanggal))} · ${esc(formatTimeWib(activeMeeting.waktu))}
            </span>
          </div>
          <h1 class="mt-2.5 font-serif text-2xl sm:text-3xl font-bold text-white leading-tight">
            ${esc(activeMeeting.judulRapat)}
          </h1>
          <div class="mt-2 text-xs text-slate-300 inline-flex items-center gap-1.5">
            ${icon("pin", "w-3.5 h-3.5 text-[#DFB864]")}
            <span>${esc(activeMeeting.lokasi || "Gedung DPRD Kabupaten Brebes")}</span>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          ${rows.length
            ? rows.slice(0, 25).map((row) => {
              const present = isPresentStatus(row.status);
              const badgeStyle = present
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                : "bg-slate-800/80 text-slate-300 border-slate-600/60";
              const dotStyle = present ? "bg-emerald-400" : "bg-slate-400";
              return `
                <div class="rounded-md bg-[#0B1F3A] border ${present ? "border-emerald-500/40" : "border-white/10"} p-3 flex flex-col justify-between gap-2">
                  <div class="flex items-start justify-between gap-2">
                    ${row.fotoUrl
                      ? `<img src="${esc(row.fotoUrl)}" alt="${esc(row.nama)}" class="w-9 h-9 rounded object-cover object-top border border-white/15 shrink-0" />`
                      : `<div class="w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-[#C99D44]/30 flex items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(row.nama))}</div>`}
                    <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${badgeStyle} shrink-0">
                      <span class="w-1.5 h-1.5 rounded-full ${dotStyle}"></span>
                      ${present ? "Hadir" : "Tidak Hadir"}
                    </span>
                  </div>
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-white leading-snug line-clamp-2">${esc(row.nama)}</div>
                    <div class="mt-0.5 text-[10.5px] text-slate-400 truncate">${esc(row.fraksi || row.komisi || row.jabatan || "Anggota DPRD")}</div>
                  </div>
                </div>
              `;
            }).join("")
            : `<div class="col-span-full rounded-lg bg-[#0B1F3A] border border-white/10 p-8 text-center text-sm text-slate-300">Menunggu pencatatan kehadiran anggota dewan dari Sekretariat DPRD.</div>`}
        </div>
      </section>
    `
    : `
      <section class="flex-1 flex flex-col gap-4">
        ${allNews[0] ? `
          <article class="rounded-lg bg-[#0B1F3A] border border-[#C99D44]/40 overflow-hidden flex flex-col sm:flex-row">
            ${safeHttpsUrl(allNews[0].thumbnailUrl) ? `
              <div class="sm:w-1/2 aspect-[16/10] sm:aspect-auto bg-[#071426]">
                <img src="${esc(safeHttpsUrl(allNews[0].thumbnailUrl))}" alt="${esc(allNews[0].judul)}" class="w-full h-full object-cover" />
              </div>
            ` : ""}
            <div class="p-6 flex-1 flex flex-col justify-center">
              <span class="inline-flex w-fit px-2.5 py-0.5 rounded bg-[#8C1D24] text-white text-[10.5px] font-bold uppercase tracking-[0.12em]">${esc(allNews[0].kategori)}</span>
              <h1 class="mt-3 font-serif text-2xl sm:text-3xl font-bold text-white leading-tight">${esc(allNews[0].judul)}</h1>
              <p class="mt-3 text-sm text-slate-300 leading-relaxed line-clamp-3">${esc(buildArticleExcerpt(allNews[0]))}</p>
              <div class="mt-4 font-mono text-xs text-[#E8C97E]">${esc(formatDateLong(allNews[0].publishedAt || allNews[0].tanggal))} · ${esc(allNews[0].lokasi || "DPRD Kabupaten Brebes")}</div>
            </div>
          </article>
        ` : `<div class="rounded-lg bg-[#0B1F3A] border border-white/10 p-10 text-center text-slate-300">Menunggu publikasi berita atau agenda rapat DPRD Kabupaten Brebes.</div>`}
      </section>
    `;

  return `
    <div class="min-h-screen bg-[#071426] text-white flex flex-col">
      <header class="bg-[#0B1F3A] border-b-2 border-[#C99D44] px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3.5 min-w-0">
          <img src="./favicon.svg" alt="Lambang DPRD" class="w-11 h-11 rounded-md shrink-0" />
          <div class="min-w-0">
            <div class="text-[10px] font-bold uppercase tracking-[0.16em] text-[#E8C97E]">Layar Informasi Resmi · Siaran Langsung</div>
            <div class="font-serif text-xl sm:text-2xl font-bold text-white leading-tight truncate">DPRD Kabupaten Brebes</div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-3 shrink-0">
          <div class="text-right">
            <div id="signage-clock" class="font-mono text-xl sm:text-2xl font-bold text-[#F3D78E] tabular-nums leading-none">${esc(formatWibClockNow())}</div>
            <div class="text-[11px] text-slate-300 mt-1">${esc(todayLabel)}</div>
          </div>
          <div class="flex items-center gap-2 pl-2 border-l border-white/15">
            <button type="button" id="signage-fullscreen-btn" class="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors">
              Layar Penuh
            </button>
            <button type="button" id="signage-exit-btn" class="px-3 py-1.5 rounded border border-white/20 hover:bg-white/10 text-xs font-semibold text-slate-200 transition-colors">
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div class="flex-1 p-5 sm:p-7 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div class="xl:col-span-8 flex flex-col gap-5">
          ${mainZoneHtml}
        </div>

        <aside class="xl:col-span-4 space-y-5">
          <section class="rounded-lg bg-[#0B1F3A] border border-white/15 overflow-hidden">
            <div class="px-4 py-2.5 bg-[#10294C] border-b border-[#C99D44]/50 flex items-center justify-between">
              <h2 class="text-xs font-bold uppercase tracking-[0.12em] text-[#F3D78E]">Agenda Kedewanan Mendatang</h2>
              <span class="font-mono text-xs text-slate-300">${upcoming.length}</span>
            </div>
            <div class="divide-y divide-white/10">
              ${upcoming.length
                ? upcoming.slice(0, 4).map((ag) => `
                  <div class="px-4 py-3">
                    <div class="flex items-center justify-between gap-2 text-[11px] font-mono text-[#E8C97E]">
                      <span>${esc(formatDateShort(ag.tanggal))} · ${esc(formatTimeWib(ag.waktu))}</span>
                      <span class="text-slate-300">${esc(ag.kategori)}</span>
                    </div>
                    <div class="mt-1 text-sm font-semibold text-white leading-snug line-clamp-2">${esc(ag.judul)}</div>
                    <div class="mt-0.5 text-xs text-slate-400 truncate">${esc(ag.lokasi || "Gedung DPRD Kabupaten Brebes")}</div>
                  </div>
                `).join("")
                : `<div class="p-4 text-xs text-slate-400">Belum ada agenda mendatang terjadwal.</div>`}
            </div>
          </section>

          <section class="rounded-lg bg-[#0B1F3A] border border-white/15 overflow-hidden">
            <div class="px-4 py-2.5 bg-[#10294C] border-b border-[#C99D44]/50 flex items-center justify-between">
              <h2 class="text-xs font-bold uppercase tracking-[0.12em] text-[#F3D78E]">Publikasi Berita Terbaru</h2>
              <span class="font-mono text-xs text-slate-300">${allNews.length}</span>
            </div>
            <div class="divide-y divide-white/10">
              ${allNews.length
                ? allNews.slice(0, 4).map((n) => `
                  <div class="px-4 py-3">
                    <div class="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#E8C97E]">${esc(n.kategori)} · ${esc(formatDateShort(n.publishedAt || n.tanggal))}</div>
                    <div class="mt-1 font-serif text-sm font-bold text-white leading-snug line-clamp-2">${esc(n.judul)}</div>
                  </div>
                `).join("")
                : `<div class="p-4 text-xs text-slate-400">Belum ada berita terbaru.</div>`}
            </div>
          </section>
        </aside>
      </div>

      <footer class="bg-[#0B1F3A] border-t border-[#C99D44]/40 px-5 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div class="flex items-center gap-2.5 min-w-0 flex-1">
          <span class="px-2 py-0.5 rounded bg-[#8C1D24] text-white text-[10px] font-extrabold uppercase tracking-[0.12em] shrink-0">Terkini</span>
          <span class="text-slate-200 font-medium truncate">${esc(tickerItem ? tickerItem.judul : "Sekretariat DPRD Kabupaten Brebes — Data tersinkron otomatis secara langsung")}</span>
        </div>
        <div class="font-mono text-[11px] text-slate-400 shrink-0">
          ${state.lastUpdated ? `Sinkron ${state.lastUpdated.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} WIB` : "Menyambung..."}
        </div>
      </footer>
    </div>
  `;
}

function bindViewEvents() {
  const app = document.getElementById("public-app");
  if (!app) return;

  app.querySelectorAll("[data-nav-jump]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(btn.getAttribute("data-nav-jump"));
    });
  });

  app.querySelectorAll("[data-open-article]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const id = el.getAttribute("data-open-article");
      if (id) openArticlePage(id);
    });
  });

  app.querySelectorAll("[data-open-agenda]").forEach((el) => {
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

  app.querySelectorAll("[data-dewan-detail]").forEach((card) => {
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

  app.querySelectorAll("[data-sidebar-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.berita.category = btn.getAttribute("data-sidebar-cat") || "Semua";
      state.berita.page = 1;
      navigate("berita");
    });
  });

  app.querySelectorAll("[data-share-article]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const id = btn.getAttribute("data-share-article");
      if (id) openArticlePage(id, { focusShare: true });
    });
  });

  if (state.view === "artikel") {
    const item = state.jadwal.find((j) => j.id === state.articleId);
    if (item) {
      trackPublicArticleView(item.id);
      const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
      app.querySelector("#article-jump-share")?.addEventListener("click", () => {
        scrollToElementSmooth(document.getElementById("article-share-section"));
      });

      const shareUrl = getArticleShareUrl(item.id);
      const sharePayload = {
        title: item.judul,
        category: item.kategori || "Berita DPRD",
        excerpt: buildArticleExcerpt(item),
        dateLabel: formatDateShort(item.publishedAt || item.tanggal),
        penulis: getPenulisLabel(item),
        editor: getEditorLabel(item),
        publisher: getPublisherLabel(item),
        thumbnailUrl: thumbUrl,
        shareUrl,
        slug: item.id
      };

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
          span.textContent = ok ? "Tersalin" : "Salin manual";
          setTimeout(() => { if (copyLinkBtn.isConnected) span.textContent = "Salin Link"; }, 1800);
        }
        if (!ok) showShareStatus("Salin tautan di atas secara manual.");
      });

      app.querySelector("#article-share-ig")?.addEventListener("click", () => {
        shareToVisualApp(sharePayload, "Instagram", showShareStatus);
      });
      app.querySelector("#article-share-tiktok")?.addEventListener("click", () => {
        shareToVisualApp(sharePayload, "TikTok", showShareStatus);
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
    searchInput?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.berita.search = e.target.value;
      state.berita.page = 1;
      render({ keepFocusId: "berita-search", selStart: e.target.selectionStart });
    });

    app.querySelector("#berita-month")?.addEventListener("change", (e) => {
      state.berita.month = e.target.value;
      state.berita.page = 1;
      render();
    });

    app.querySelectorAll("[data-berita-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.berita.category = btn.getAttribute("data-berita-cat") || "Semua";
        state.berita.page = 1;
        render();
      });
    });

    app.querySelector("#berita-prev-page")?.addEventListener("click", () => {
      state.berita.page = Math.max(1, state.berita.page - 1);
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    app.querySelector("#berita-next-page")?.addEventListener("click", () => {
      state.berita.page += 1;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    app.querySelector("#berita-reset-filter")?.addEventListener("click", () => {
      state.berita.search = "";
      state.berita.category = "Semua";
      state.berita.month = "Semua";
      state.berita.page = 1;
      render();
    });
  } else if (state.view === "kehadiran") {
    app.querySelector("#meeting-selector")?.addEventListener("change", (e) => {
      state.absensi.selectedMeetingId = e.target.value;
      render();
    });

    app.querySelector("#absensi-search")?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.absensi.search = e.target.value;
      render({ keepFocusId: "absensi-search", selStart: e.target.selectionStart });
    });

    app.querySelector("#absensi-komisi")?.addEventListener("change", (e) => {
      state.absensi.komisi = e.target.value;
      render();
    });

    app.querySelector("#absensi-fraksi")?.addEventListener("change", (e) => {
      state.absensi.fraksi = e.target.value;
      render();
    });

    app.querySelector("#absensi-dapil")?.addEventListener("change", (e) => {
      state.absensi.dapil = e.target.value;
      render();
    });

    app.querySelectorAll("[data-absensi-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.absensi.status = btn.getAttribute("data-absensi-status") || "Semua";
        render();
      });
    });

    app.querySelector("#absensi-reset-filter")?.addEventListener("click", () => {
      state.absensi.search = "";
      state.absensi.status = "Semua";
      state.absensi.komisi = "Semua";
      state.absensi.fraksi = "Semua";
      state.absensi.dapil = "Semua";
      render();
    });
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
    app.querySelector("#agenda-search")?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.agenda.search = e.target.value;
      render({ keepFocusId: "agenda-search", selStart: e.target.selectionStart });
    });

    app.querySelectorAll("[data-agenda-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.agenda.status = btn.getAttribute("data-agenda-status") || "Semua";
        render();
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
    app.querySelector("#signage-fullscreen-btn")?.addEventListener("click", () => {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      } else {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
    });
    app.querySelector("#signage-exit-btn")?.addEventListener("click", () => {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      navigate("berita");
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
  const nameEl = document.getElementById("public-brand-name");
  const subEl = document.getElementById("public-brand-subtitle");
  const logoEl = document.getElementById("public-brand-logo");
  if (nameEl && branding.orgName) nameEl.textContent = branding.orgName;
  if (subEl && branding.subtitle) subEl.textContent = branding.subtitle;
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

  if (isRouteChange) {
    app.classList.remove("view-enter");
    void app.offsetWidth;
    app.classList.add("view-enter");
  }

  bindViewEvents();
  refreshPageMotion(app, { isRouteChange });

  if (opts.keepFocusId) {
    const el = document.getElementById(opts.keepFocusId);
    if (el) {
      el.focus();
      if (typeof opts.selStart === "number" && typeof el.setSelectionRange === "function") {
        el.setSelectionRange(opts.selStart, opts.selStart);
      }
    }
  }
}

function navigate(nextView) {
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
  window.addEventListener("popstate", () => {
    syncRouteFromHash();
    render();
    scrollToTopSmooth(true);
  });

  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.getAttribute("data-nav")));
  });

  window.addEventListener("hashchange", () => {
    syncRouteFromHash();
    render();
    scrollToTopSmooth(true);
  });

  render();

  const renderPreservingFocus = () => {
    const active = document.activeElement;
    const focusIds = new Set(["berita-search", "absensi-search", "agenda-search"]);
    if (active && focusIds.has(active.id)) {
      render({ keepFocusId: active.id, selStart: active.selectionStart });
    } else {
      render();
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
