import "./style.css";
import { APP_CONFIG } from "./config.js";
import { subscribePublicData } from "./firebase.js";
import { sanitizeRichHtml, htmlToPlainText } from "./sanitize.js";
import { initInspectProtection } from "./protect.js";
import { copyTextReliable, downloadOriginalImage, SHARE_ICONS } from "./share.js";
import { filterAndRankByQuery, highlightSmartMatch, scoreSmartMatch } from "./fuzzy.js";
import {
  initSmoothScroll,
  stopSmoothScroll,
  startSmoothScroll,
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
    collapsedKomisi: {},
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
    arrowRight: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    chevronDown: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    play: `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
    pause: `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
    layers: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    orbit: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="12" rx="10" ry="4.5"/><path d="M12 2v20"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>`,
    grid: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
    x: `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
  };
  return icons[name] || "";
}

function updateTopbarBreaking() {
  const linkEl = document.getElementById("topbar-breaking-link");
  if (!linkEl) return;
  const latest = getPublishedNews()[0];
  if (!latest) return;
  linkEl.textContent = latest.judul;
  linkEl.href = `#berita/${encodeURIComponent(latest.id)}`;
  linkEl.setAttribute("data-open-article", latest.id);
}

function parseKomisiParts(rawKomisi) {
  const label = String(rawKomisi || "").trim() || "Lainnya";
  const m = label.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  if (m) return { full: label, title: m[1].trim(), subtitle: m[2].trim() };
  return { full: label, title: label, subtitle: "" };
}

function getKomisiSortRank(rawKomisi) {
  const s = String(rawKomisi || "").toLowerCase();
  if (s.includes("pimpinan")) return 0;
  if (/\bkomisi\s*i\b/.test(s) && !/\bkomisi\s*i[iv]/.test(s)) return 1;
  if (/\bkomisi\s*ii\b/.test(s) && !/\bkomisi\s*iii\b/.test(s)) return 2;
  if (/\bkomisi\s*iii\b/.test(s)) return 3;
  if (/\bkomisi\s*iv\b/.test(s)) return 4;
  return 9;
}

function groupRowsByKomisi(rows) {
  const map = new Map();
  (rows || []).forEach((row) => {
    const raw = String(row.komisi || "").trim() || "Lainnya";
    const key = raw.toLowerCase();
    if (!map.has(key)) {
      const parts = parseKomisiParts(raw);
      map.set(key, {
        key,
        full: parts.full,
        title: parts.title,
        subtitle: parts.subtitle,
        rank: getKomisiSortRank(raw),
        rows: []
      });
    }
    map.get(key).rows.push(row);
  });
  return Array.from(map.values())
    .sort((a, b) => a.rank - b.rank || a.full.localeCompare(b.full, "id"))
    .map((group) => ({
      ...group,
      rows: [...group.rows].sort(compareDewanByJabatan)
    }));
}

function renderAttendanceKomisiBoxes(rows, { theme = "light", collapsedMap = {}, clickable = true, showStatus = true } = {}) {
  const groups = groupRowsByKomisi(rows);
  const isDark = theme === "dark";
  const gridCls = isDark
    ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-start"
    : "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start";

  return `
    <section aria-label="Daftar Kehadiran Per Komisi" class="${gridCls}">
      ${groups.map((grp) => {
        const isCollapsed = Boolean(collapsedMap[grp.key]);
        const boxCls = isDark
          ? "rounded-lg bg-[#0B1F3A] border border-[#C99D44]/35 overflow-hidden flex flex-col"
          : "panel-card overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(11,31,58,0.04)]";
        const headCls = isDark
          ? "w-full px-3.5 py-3 bg-[#10294C] hover:bg-[#14335E] border-b border-[#C99D44]/30 flex items-center justify-between gap-2 text-left transition-colors"
          : "w-full px-4 py-3 bg-[#0B1F3A] hover:bg-[#132D52] text-white flex items-center justify-between gap-2 text-left transition-colors";
        const bodyH = isDark ? "h-[430px]" : "max-h-[340px]";

        return `
          <div class="komisi-box ${isCollapsed ? "is-collapsed" : ""} ${boxCls}" data-komisi-box="${esc(grp.key)}">
            <button type="button" data-komisi-toggle="${esc(grp.key)}" aria-expanded="${!isCollapsed}" class="${headCls}">
              <div class="min-w-0">
                <div class="text-xs sm:text-[13px] font-bold tracking-tight ${isDark ? "text-[#F3D78E]" : "text-white"} truncate">${esc(grp.title)}</div>
                ${grp.subtitle ? `<div class="text-[10.5px] ${isDark ? "text-slate-300" : "text-slate-300"} truncate mt-0.5">${esc(grp.subtitle)}</div>` : ""}
              </div>
              <span class="komisi-chevron w-7 h-7 rounded-md ${isDark ? "bg-white/10 text-[#F3D78E]" : "bg-white/10 text-white"} flex items-center justify-center shrink-0" aria-hidden="true">
                ${icon("chevronDown", "w-4 h-4")}
              </span>
            </button>

            <div class="${isCollapsed ? "hidden " : ""}komisi-scroll-viewport ${bodyH} ${isDark ? "divide-y divide-white/10 bg-[#091A31]" : "divide-y divide-slate-200/80 bg-white"}" data-komisi-autoscroll="${esc(grp.key)}">
              ${grp.rows.map((row) => {
                const present = isPresentStatus(row.status);
                const photo = safeHttpUrl(row.fotoUrl || "");
                const avatar = photo
                  ? `<div class="w-10 h-10 rounded-md overflow-hidden border ${isDark ? "border-white/15 bg-[#132D52]" : "border-slate-200 bg-parliament-100"} shrink-0">
                      <img src="${esc(photo)}" alt="${esc(row.nama)}" loading="lazy" data-dewan-img="true" class="w-full h-full object-cover object-top" />
                      <div class="hidden w-full h-full ${isDark ? "bg-[#132D52] text-[#E8C97E]" : "bg-parliament-100 text-parliament-900"} font-bold text-xs items-center justify-center">${esc(getInitials(row.nama))}</div>
                    </div>`
                  : `<div class="w-10 h-10 rounded-md ${isDark ? "bg-[#132D52] text-[#E8C97E] border border-[#C99D44]/30" : "bg-parliament-100 text-parliament-900 border border-[#C6D8EF]"} font-bold text-xs flex items-center justify-center shrink-0">${esc(getInitials(row.nama))}</div>`;

                const statusBadge = showStatus
                  ? (isDark
                    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${present ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40" : "bg-slate-800/80 text-slate-300 border-slate-600/60"}"><span class="w-1.5 h-1.5 rounded-full ${present ? "bg-emerald-400" : "bg-slate-400"}"></span>${present ? "Hadir" : "Tidak Hadir"}</span>`
                    : renderAttendanceBadge(row.status))
                  : "";

                const rowAttrs = clickable && row.dewanId
                  ? `role="button" tabindex="0" data-dewan-detail="${esc(row.dewanId)}"`
                  : "";
                const rowHover = clickable
                  ? (isDark ? "hover:bg-white/5 cursor-pointer" : "hover:bg-slate-50 cursor-pointer")
                  : "";

                return `
                  <article ${rowAttrs} class="px-3.5 py-2.5 flex items-center gap-3 transition-colors ${rowHover}">
                    ${avatar}
                    <div class="min-w-0 flex-1">
                      <div class="text-[13px] font-semibold ${isDark ? "text-white" : "text-slate-900"} leading-snug line-clamp-2">${esc(row.nama)}</div>
                      <div class="mt-0.5 text-[11px] font-medium ${isDark ? "text-[#E8C97E]" : "text-[#0B1F3A]"} truncate">${esc(row.jabatan || "Anggota")}</div>
                      <div class="text-[10.5px] ${isDark ? "text-slate-400" : "text-slate-500"} truncate">${esc(row.fraksi || "")}</div>
                    </div>
                    ${statusBadge}
                  </article>
                `;
              }).join("")}
            </div>
          </div>
        `;
      }).join("")}
    </section>
  `;
}

function renderAttendanceCylinder3D(rows, { theme = "light", komisiFilter = "Semua", batchIndex = 0, autoPlay = true, clickable = true, showStatus = true } = {}) {
  const isDark = theme === "dark";
  const groups = groupRowsByKomisi(rows);
  const komisiChoices = ["Semua", ...groups.map((g) => g.full)];
  const activeKomisi = komisiChoices.includes(komisiFilter) ? komisiFilter : "Semua";
  const scopedRows = activeKomisi === "Semua"
    ? rows
    : (groups.find((g) => g.full === activeKomisi)?.rows || rows);

  const slotSize = 12;
  const totalBatches = Math.max(1, Math.ceil(scopedRows.length / slotSize));
  const safeBatch = ((batchIndex % totalBatches) + totalBatches) % totalBatches;
  const ringRows = scopedRows.slice(safeBatch * slotSize, safeBatch * slotSize + slotSize);
  const firstRow = ringRows[0] || null;

  const panelCls = isDark
    ? "rounded-xl bg-gradient-to-b from-[#0B1F3A] via-[#08172C] to-[#0B1F3A] border border-[#C99D44]/35 p-4 sm:p-5 space-y-4"
    : "rounded-xl bg-gradient-to-b from-[#F8FAFC] via-[#EEF2F7] to-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-4";

  const pillCls = (active) => {
    if (isDark) {
      return active
        ? "bg-[#C99D44] text-[#071426] border-[#C99D44] font-bold"
        : "bg-[#10294C] text-slate-200 border-white/15 hover:border-[#C99D44]/60";
    }
    return active
      ? "bg-[#0B1F3A] text-white border-[#0B1F3A] font-bold"
      : "bg-white text-slate-700 border-slate-300 hover:border-[#0B1F3A]";
  };

  return `
    <section aria-label="Tampilan Silinder 3D Kehadiran Dewan" class="${panelCls}" data-cylinder-root data-cylinder-total-batches="${totalBatches}" data-cylinder-batch="${safeBatch}" data-cylinder-theme="${theme}">
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex flex-wrap items-center gap-1.5 max-w-full">
          ${komisiChoices.map((k) => {
            const label = k === "Semua" ? "Semua Komisi" : parseKomisiParts(k).title;
            return `<button type="button" data-cyl-komisi="${esc(k)}" class="px-2.5 py-1 rounded-md text-[11.5px] sm:text-xs border transition-colors whitespace-nowrap ${pillCls(k === activeKomisi)}">${esc(label)}</button>`;
          }).join("")}
        </div>

        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          ${totalBatches > 1 ? `
            <div class="inline-flex items-center gap-1 mr-1">
              <button type="button" data-cyl-batch-step="-1" class="px-2 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-white/15 bg-white/5 text-white hover:bg-white/15" : "border-slate-300 bg-white text-slate-700 hover:border-[#0B1F3A]"}" aria-label="Kelompok sebelumnya">&laquo;</button>
              <span class="text-[11px] font-mono tabular-nums px-1.5 ${isDark ? "text-[#E8C97E]" : "text-slate-600"}">Bagian ${safeBatch + 1}/${totalBatches}</span>
              <button type="button" data-cyl-batch-step="1" class="px-2 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-white/15 bg-white/5 text-white hover:bg-white/15" : "border-slate-300 bg-white text-slate-700 hover:border-[#0B1F3A]"}" aria-label="Kelompok berikutnya">&raquo;</button>
            </div>
          ` : ""}
          <button type="button" data-cyl-step="-1" class="px-2.5 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-white/15 bg-white/10 text-white hover:bg-white/20" : "border-slate-300 bg-white text-slate-700 hover:border-[#0B1F3A]"}" aria-label="Putar kiri">&larr;</button>
          <button type="button" data-cyl-toggle-play class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-[#C99D44]/50 bg-[#10294C] text-[#F3D78E] hover:bg-[#173866]" : "border-[#0B1F3A] bg-[#0B1F3A] text-white hover:bg-[#132D52]"}">
            ${icon(autoPlay ? "pause" : "play", "w-3 h-3")}
            <span>${autoPlay ? "Jeda Putar" : "Putar 3D"}</span>
          </button>
          <button type="button" data-cyl-step="1" class="px-2.5 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-white/15 bg-white/10 text-white hover:bg-white/20" : "border-slate-300 bg-white text-slate-700 hover:border-[#0B1F3A]"}" aria-label="Putar kanan">&rarr;</button>
        </div>
      </div>

      <div class="cyl-stage ${isDark ? "is-tv" : ""}" data-cyl-stage>
        <div class="cyl-ring" data-cyl-ring data-cyl-count="${ringRows.length}">
          ${ringRows.map((row, idx) => {
            const present = isPresentStatus(row.status);
            const photo = safeHttpUrl(row.fotoUrl || "");
            const cardBorder = isDark
              ? (present && showStatus ? "border-emerald-400/60 bg-[#0D2444]" : "border-[#C99D44]/35 bg-[#0B1F3A]")
              : (present && showStatus ? "border-emerald-500/60 bg-white" : "border-slate-300 bg-white");
            const badgeHtml = showStatus
              ? (isDark
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${present ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/50" : "bg-slate-900/80 text-slate-200 border-slate-500/60"}"><span class="w-1.5 h-1.5 rounded-full ${present ? "bg-emerald-400" : "bg-slate-400"}"></span>${present ? "Hadir" : "Tidak Hadir"}</span>`
                : renderAttendanceBadge(row.status))
              : "";

            return `
              <article
                class="cyl-card rounded-xl border-2 shadow-lg overflow-hidden flex flex-col ${cardBorder} ${clickable ? "cursor-pointer" : ""}"
                data-cyl-card="${idx}"
                data-cyl-name="${esc(row.nama)}"
                data-cyl-jabatan="${esc(row.jabatan || "Anggota")}"
                data-cyl-komisi="${esc(parseKomisiParts(row.komisi).title)}"
                data-cyl-fraksi="${esc(row.fraksi || "")}"
                data-cyl-status="${showStatus ? (present ? "Hadir" : "Tidak Hadir") : ""}"
                ${clickable && row.dewanId ? `data-cyl-dewan-id="${esc(row.dewanId)}"` : ""}
              >
                <div class="relative flex-1 min-h-0 ${isDark ? "bg-[#132D52]" : "bg-slate-100"} overflow-hidden">
                  ${photo
                    ? `<img src="${esc(photo)}" alt="${esc(row.nama)}" draggable="false" data-dewan-img="true" class="w-full h-full object-cover object-top pointer-events-none" />
                       <div class="hidden w-full h-full ${isDark ? "bg-[#132D52] text-[#F3D78E]" : "bg-[#E8EEF7] text-[#0B1F3A]"} font-serif text-3xl font-bold items-center justify-center">${esc(getInitials(row.nama))}</div>`
                    : `<div class="w-full h-full ${isDark ? "bg-gradient-to-br from-[#132D52] to-[#08172C] text-[#F3D78E]" : "bg-gradient-to-br from-[#E8EEF7] to-[#D6E2F2] text-[#0B1F3A]"} font-serif text-3xl font-bold flex items-center justify-center">${esc(getInitials(row.nama))}</div>`}
                  ${badgeHtml ? `<div class="absolute top-2 right-2 shadow-sm">${badgeHtml}</div>` : ""}
                </div>
                <div class="p-2.5 sm:p-3 ${isDark ? "bg-[#0B1F3A] border-t border-white/10" : "bg-white border-t border-slate-200"}">
                  <div class="text-xs sm:text-[13px] font-bold ${isDark ? "text-white" : "text-slate-900"} leading-snug line-clamp-2">${esc(row.nama)}</div>
                  <div class="mt-0.5 text-[10.5px] font-semibold ${isDark ? "text-[#E8C97E]" : "text-[#8C1D24]"} truncate">${esc(row.jabatan || "Anggota")}</div>
                  <div class="text-[10px] ${isDark ? "text-slate-400" : "text-slate-500"} truncate">${esc(row.fraksi || parseKomisiParts(row.komisi).title)}</div>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      </div>

      ${firstRow ? `
        <div data-cyl-spotlight class="rounded-lg border ${isDark ? "border-white/10 bg-[#071426]/80 text-white" : "border-slate-200 bg-white text-slate-900"} px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="min-w-0">
            <span data-cyl-spot-name class="font-bold">${esc(firstRow.nama)}</span>
            <span class="${isDark ? "text-slate-400" : "text-slate-400"} mx-1.5">&middot;</span>
            <span data-cyl-spot-meta class="${isDark ? "text-slate-300" : "text-slate-600"}">${esc([firstRow.jabatan, parseKomisiParts(firstRow.komisi).title, firstRow.fraksi].filter(Boolean).join(" · "))}</span>
          </div>
          <span data-cyl-spot-status class="font-semibold ${isDark ? "text-[#F3D78E]" : "text-[#0B1F3A]"} shrink-0">
            ${showStatus ? (isPresentStatus(firstRow.status) ? "Hadir" : "Tidak Hadir") : ""}
          </span>
        </div>
      ` : ""}
    </section>
  `;
}

let attendanceAnimRaf = null;
let attendanceAnimCleanup = [];

function stopAttendanceAnimations() {
  if (attendanceAnimRaf) {
    cancelAnimationFrame(attendanceAnimRaf);
    attendanceAnimRaf = null;
  }
  attendanceAnimCleanup.forEach((fn) => {
    try { fn(); } catch {}
  });
  attendanceAnimCleanup = [];
}

function initAttendanceAnimations(root, { autoPlay = true, isSignage = false, onAutoNextBatch = null, onCardOpen = null } = {}) {
  stopAttendanceAnimations();
  if (!root) return;

  const prefersReduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scrollBoxes = Array.from(root.querySelectorAll("[data-komisi-autoscroll]")).map((el) => {
    const item = { el, paused: false, pauseUntil: 0, pos: el.scrollTop || 0 };
    const pause = () => { item.paused = true; };
    const resume = () => {
      item.pos = el.scrollTop;
      item.paused = false;
      item.pauseUntil = performance.now() + 900;
    };
    const onWheel = () => {
      item.pos = el.scrollTop;
      item.pauseUntil = performance.now() + 2600;
    };
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("touchstart", pause, { passive: true });
    el.addEventListener("touchend", resume, { passive: true });
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", resume);
    el.addEventListener("wheel", onWheel, { passive: true });
    attendanceAnimCleanup.push(() => {
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", resume);
      el.removeEventListener("touchstart", pause);
      el.removeEventListener("touchend", resume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", resume);
      el.removeEventListener("wheel", onWheel);
    });
    return item;
  });

  const cylRoot = root.querySelector("[data-cylinder-root]");
  const cylStage = cylRoot?.querySelector("[data-cyl-stage]");
  const cylRing = cylRoot?.querySelector("[data-cyl-ring]");
  const cylCards = cylRing ? Array.from(cylRing.querySelectorAll("[data-cyl-card]")) : [];

  let cylState = null;
  if (cylStage && cylRing && cylCards.length > 0) {
    const count = cylCards.length;
    const stepDeg = 360 / Math.max(count, 1);
    const totalBatches = Number(cylRoot.getAttribute("data-cylinder-total-batches") || "1");
    cylState = {
      angle: 0,
      targetAngle: null,
      accumulatedDeg: 0,
      paused: false,
      dragging: false,
      dragStartX: 0,
      dragStartAngle: 0,
      dragMoved: false,
      radius: 260,
      stepDeg,
      count,
      totalBatches
    };

    const computeRadius = () => {
      const stageW = cylStage.clientWidth || 640;
      const cardW = cylCards[0]?.offsetWidth || 160;
      const ideal = count <= 2
        ? Math.round(cardW * 0.85)
        : Math.round((cardW + 24) / (2 * Math.tan(Math.PI / count)));
      const maxFit = stageW < 460
        ? Math.max(150, Math.round(stageW * 0.56))
        : Math.max(185, Math.round(stageW * (isSignage ? 0.42 : 0.39)));
      cylState.radius = Math.max(145, Math.min(430, Math.min(ideal, maxFit)));
    };
    computeRadius();

    const spotName = cylRoot.querySelector("[data-cyl-spot-name]");
    const spotMeta = cylRoot.querySelector("[data-cyl-spot-meta]");
    const spotStatus = cylRoot.querySelector("[data-cyl-spot-status]");

    const paintCylinder = () => {
      const r = cylState.radius;
      cylRing.style.transform = `translateZ(${-r}px) rotateY(${-cylState.angle}deg)`;
      let bestCos = -2;
      let frontCard = cylCards[0];

      cylCards.forEach((card, i) => {
        const cardDeg = i * cylState.stepDeg;
        const relRad = ((cardDeg - cylState.angle) * Math.PI) / 180;
        const cosVal = Math.cos(relRad);
        const opacity = cosVal >= 0
          ? 0.62 + cosVal * 0.38
          : Math.max(0.2, 0.62 + cosVal * 0.42);
        const scale = 0.84 + ((cosVal + 1) * 0.08);
        card.style.transform = `rotateY(${cardDeg}deg) translateZ(${r}px) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = String(Math.round((cosVal + 1) * 50));
        if (cosVal > bestCos) {
          bestCos = cosVal;
          frontCard = card;
        }
      });

      if (frontCard && spotName) {
        spotName.textContent = frontCard.getAttribute("data-cyl-name") || "";
        if (spotMeta) {
          spotMeta.textContent = [
            frontCard.getAttribute("data-cyl-jabatan"),
            frontCard.getAttribute("data-cyl-komisi"),
            frontCard.getAttribute("data-cyl-fraksi")
          ].filter(Boolean).join(" · ");
        }
        if (spotStatus) {
          spotStatus.textContent = frontCard.getAttribute("data-cyl-status") || "";
        }
      }
    };

    paintCylinder();

    const onResize = () => {
      computeRadius();
      paintCylinder();
    };
    window.addEventListener("resize", onResize, { passive: true });

    const onPointerDown = (e) => {
      cylState.dragging = true;
      cylState.dragStartX = e.clientX;
      cylState.dragStartAngle = cylState.angle;
      cylState.dragMoved = false;
      cylState.targetAngle = null;
    };
    const onPointerMove = (e) => {
      if (!cylState.dragging) return;
      const dx = e.clientX - cylState.dragStartX;
      if (Math.abs(dx) > 6) cylState.dragMoved = true;
      cylState.angle = cylState.dragStartAngle - dx * 0.32;
      paintCylinder();
    };
    const onPointerUp = () => {
      cylState.dragging = false;
    };
    const onEnter = () => { cylState.paused = true; };
    const onLeave = () => { cylState.paused = false; cylState.dragging = false; };

    cylStage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    cylStage.addEventListener("mouseenter", onEnter);
    cylStage.addEventListener("mouseleave", onLeave);

    cylCards.forEach((card, idx) => {
      const onCardClick = () => {
        if (cylState.dragMoved) return;
        const cardDeg = idx * cylState.stepDeg;
        const diff = ((((cardDeg - cylState.angle) % 360) + 540) % 360) - 180;
        if (Math.abs(diff) < Math.max(18, cylState.stepDeg * 0.55)) {
          const dewanId = card.getAttribute("data-cyl-dewan-id");
          if (dewanId && typeof onCardOpen === "function") onCardOpen(dewanId);
        } else {
          cylState.targetAngle = cylState.angle + diff;
        }
      };
      card.addEventListener("click", onCardClick);
      attendanceAnimCleanup.push(() => card.removeEventListener("click", onCardClick));
    });

    cylRoot.querySelectorAll("[data-cyl-step]").forEach((btn) => {
      const handler = () => {
        const dir = Number(btn.getAttribute("data-cyl-step") || "1");
        const base = cylState.targetAngle !== null ? cylState.targetAngle : cylState.angle;
        cylState.targetAngle = Math.round(base / cylState.stepDeg) * cylState.stepDeg + dir * cylState.stepDeg;
      };
      btn.addEventListener("click", handler);
      attendanceAnimCleanup.push(() => btn.removeEventListener("click", handler));
    });

    attendanceAnimCleanup.push(() => {
      window.removeEventListener("resize", onResize);
      cylStage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      cylStage.removeEventListener("mouseenter", onEnter);
      cylStage.removeEventListener("mouseleave", onLeave);
    });

    cylState.paint = paintCylinder;
  }

  if (scrollBoxes.length === 0 && !cylState) return;

  let lastTs = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.06, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;

    if (autoPlay && !prefersReduced && scrollBoxes.length > 0) {
      scrollBoxes.forEach((box) => {
        if (box.paused || now < box.pauseUntil || !box.el.isConnected) return;
        const maxScroll = box.el.scrollHeight - box.el.clientHeight;
        if (maxScroll <= 6) return;
        box.pos += dt * (isSignage ? 26 : 22);
        if (box.pos >= maxScroll) {
          box.el.scrollTop = maxScroll;
          box.pos = 0;
          box.pauseUntil = now + 2200;
          setTimeout(() => {
            if (box.el.isConnected && !box.paused) {
              box.el.scrollTo({ top: 0, behavior: "smooth" });
            }
          }, 1600);
        } else {
          box.el.scrollTop = box.pos;
        }
      });
    }

    if (cylState && cylRing.isConnected) {
      let changed = false;
      if (cylState.targetAngle !== null && !cylState.dragging) {
        const diff = cylState.targetAngle - cylState.angle;
        if (Math.abs(diff) < 0.15) {
          cylState.angle = cylState.targetAngle;
          cylState.targetAngle = null;
        } else {
          cylState.angle += diff * Math.min(1, dt * 8);
        }
        changed = true;
      } else if (autoPlay && !prefersReduced && !cylState.paused && !cylState.dragging && cylState.count > 1) {
        const delta = dt * (isSignage ? 15 : 13);
        cylState.angle += delta;
        cylState.accumulatedDeg += delta;
        changed = true;
        if (cylState.totalBatches > 1 && cylState.accumulatedDeg >= 360 && typeof onAutoNextBatch === "function") {
          cylState.accumulatedDeg = 0;
          onAutoNextBatch();
          return;
        }
      }
      if (changed) cylState.paint();
    }

    attendanceAnimRaf = requestAnimationFrame(tick);
  };

  attendanceAnimRaf = requestAnimationFrame(tick);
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
  return Math.max(2, Math.ceil(words / 110));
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

function getDewanJabatanRank(member) {
  const j = String(member?.jabatan || "").trim().toLowerCase();
  const k = String(member?.komisi || "").trim().toLowerCase();
  if (/^ketua\s+dprd\b/.test(j) || (j === "ketua" && k.includes("pimpinan"))) return 1;
  if (/wakil\s+ketua\s+(i|1)(\s+dprd)?\b/.test(j)) return 2;
  if (/wakil\s+ketua\s+(ii|2)(\s+dprd)?\b/.test(j)) return 3;
  if (/wakil\s+ketua\s+(iii|3)(\s+dprd)?\b/.test(j)) return 4;
  if (/wakil\s+ketua(\s+dprd)?$/.test(j) && k.includes("pimpinan")) return 5;
  const komMatch = j.match(/^(ketua|wakil\s+ketua|sekretaris)\s+komisi\s+(iv|iii|ii|i|4|3|2|1)\b/);
  if (komMatch) {
    const roleOff = komMatch[1] === "ketua" ? 0 : komMatch[1].startsWith("wakil") ? 1 : 2;
    const komMap = { i: 0, "1": 0, ii: 3, "2": 3, iii: 6, "3": 6, iv: 9, "4": 9 };
    return 10 + (komMap[komMatch[2]] ?? 12) + roleOff;
  }
  if (/^ketua\s+komisi\b/.test(j)) return 22;
  if (/^wakil\s+ketua\s+komisi\b/.test(j)) return 23;
  if (/^sekretaris\s+komisi\b/.test(j)) return 24;
  if (/^ketua\s+fraksi\b/.test(j)) return 30;
  if (/^wakil\s+ketua\s+fraksi\b/.test(j)) return 31;
  if (/^sekretaris\s+fraksi\b/.test(j)) return 32;
  if (/^bendahara\s+fraksi\b/.test(j)) return 33;
  if (j === "anggota" || j === "anggota dprd") return 40;
  return 50;
}

function compareDewanByJabatan(a, b) {
  const ra = getDewanJabatanRank(a);
  const rb = getDewanJabatanRank(b);
  if (ra !== rb) return ra - rb;
  return String(a?.nama || "").localeCompare(String(b?.nama || ""), "id");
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

function getFeaturedCouncilMembers() {
  const active = state.dewan.filter((d) => d && d.aktif !== false);
  return [...active].sort(compareDewanByJabatan).slice(0, 4);
}

function renderSidebarWidgets(allNews, upcoming, _meetings, excludeArticleId = "") {
  const popularSource = allNews.filter((it) => it.id !== excludeArticleId);
  const popularFive = [...popularSource]
    .sort((a, b) => (Number(b.viewCount) || 0) - (Number(a.viewCount) || 0) || String(b.publishedAt || b.tanggal || "").localeCompare(String(a.publishedAt || a.tanggal || "")))
    .slice(0, 5);
  const nextThree = upcoming.slice(0, 3);
  const featuredDewan = getFeaturedCouncilMembers();

  let dewanWidgetHtml = "";
  if (featuredDewan.length > 0) {
    dewanWidgetHtml = `
      <section class="space-y-2.5">
        <div class="news-section-head">
          <h2 class="news-section-title">Pimpinan DPRD</h2>
          <button type="button" data-nav-jump="kehadiran" class="text-xs font-semibold text-[#8C1D24] hover:underline">Daftar Hadir &rarr;</button>
        </div>
        <div class="divide-y divide-slate-200/80">
          ${featuredDewan
            .map((m) => {
              const photo = safeHttpUrl(m.fotoUrl);
              return `
                <button type="button" data-dewan-detail="${esc(m.id)}" class="group w-full text-left py-2.5 flex items-center gap-3 hover:opacity-90 transition-opacity">
                  ${
                    photo
                      ? `<div class="w-10 h-11 rounded-[2px] overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                          <img src="${esc(photo)}" alt="${esc(m.nama)}" loading="lazy" data-dewan-img="true" class="w-full h-full object-cover object-top" />
                          <div class="hidden w-full h-full bg-slate-100 text-[#0B1F3A] font-bold text-xs items-center justify-center">${esc(getInitials(m.nama))}</div>
                        </div>`
                      : `<div class="w-10 h-11 rounded-[2px] bg-slate-100 text-[#0B1F3A] border border-slate-200 font-bold text-xs flex items-center justify-center shrink-0">${esc(getInitials(m.nama))}</div>`
                  }
                  <div class="min-w-0 flex-1">
                    <div class="text-[13px] font-semibold text-slate-900 group-hover:text-[#8C1D24] transition-colors truncate">${esc(m.nama)}</div>
                    <div class="text-xs text-slate-500 truncate">${esc(m.jabatan || "Anggota DPRD")}</div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      </section>
    `;
  }

  return `
    <aside class="lg:col-span-4 lg:pl-7 lg:border-l lg:border-slate-200 space-y-8" aria-label="Informasi Lainnya">
      <section class="space-y-1">
        <div class="news-section-head">
          <h2 class="news-section-title">${excludeArticleId ? "Berita Lainnya" : "Terpopuler"}</h2>
        </div>
        ${
          popularFive.length
            ? `<ol class="divide-y divide-slate-200/80">
                ${popularFive
                  .map((it, idx) => `
                    <li class="py-3 first:pt-2.5">
                      <a href="#berita/${esc(encodeURIComponent(it.id))}" data-open-article="${esc(it.id)}" class="group flex items-start gap-3">
                        <span class="font-serif text-[26px] font-bold leading-none tabular-nums w-7 shrink-0 ${idx < 3 ? "text-[#8C1D24]" : "text-slate-300"} pt-0.5">
                          ${String(idx + 1).padStart(2, "0")}
                        </span>
                        <div class="min-w-0 flex-1">
                          <div class="font-serif text-[15.5px] font-bold text-slate-900 group-hover:text-[#8C1D24] transition-colors leading-[1.32] line-clamp-2">
                            ${esc(it.judul)}
                          </div>
                          <div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span class="font-bold uppercase tracking-wide text-[#8C1D24]">${esc(it.kategori)}</span>
                            <span aria-hidden="true">&middot;</span>
                            <span class="font-mono tabular-nums">${esc(formatDateShort(it.publishedAt || it.tanggal))}</span>
                          </div>
                        </div>
                      </a>
                    </li>
                  `)
                  .join("")}
              </ol>`
            : `<p class="py-3 text-xs text-slate-500">Belum ada berita lainnya.</p>`
        }
      </section>

      <section class="space-y-2">
        <div class="news-section-head">
          <h2 class="news-section-title">Agenda Mendatang</h2>
          ${upcoming.length ? `<button type="button" data-nav-jump="agenda" class="text-xs font-semibold text-[#8C1D24] hover:underline">Semua &rarr;</button>` : ""}
        </div>
        ${
          nextThree.length
            ? `<div class="divide-y divide-slate-200/80">
                ${nextThree
                  .map((ag) => {
                    const dt = parseISODate(ag.tanggal);
                    const dayNum = dt ? String(dt.getDate()).padStart(2, "0") : "—";
                    const monthShort = dt ? ID_MONTHS_SHORT[dt.getMonth()] : "";
                    return `
                      <button type="button" data-open-agenda="${esc(ag.id)}" class="group w-full text-left py-3 flex items-start gap-3">
                        <div class="w-11 shrink-0 rounded-[2px] bg-[#0B1F3A] text-white py-1.5 text-center">
                          <div class="text-sm font-bold leading-none tabular-nums">${esc(dayNum)}</div>
                          <div class="mt-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#F3D78E]">${esc(monthShort)}</div>
                        </div>
                        <div class="min-w-0 flex-1">
                          <div class="text-[13px] font-semibold text-slate-900 group-hover:text-[#8C1D24] transition-colors leading-snug line-clamp-2">${esc(ag.judul)}</div>
                          <div class="mt-0.5 text-xs text-slate-500 truncate tabular-nums">${esc(formatTimeWib(ag.waktu))} &middot; ${esc(ag.lokasi || "Gedung DPRD")}</div>
                        </div>
                      </button>
                    `;
                  })
                  .join("")}
              </div>`
            : `<p class="py-3 text-xs text-slate-500 leading-relaxed">Belum ada agenda mendatang.</p>`
        }
      </section>

      ${dewanWidgetHtml}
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
      <div class="py-16 px-6 text-center max-w-lg mx-auto">
        <h1 class="font-serif text-2xl font-bold text-slate-900">
          ${stillLoading ? "Memuat halaman berita..." : "Berita tidak ditemukan"}
        </h1>
        <p class="mt-2 text-sm text-slate-500 leading-relaxed">
          ${stillLoading ? "Mengambil naskah berita dari server." : "Tautan berita yang Anda buka tidak tersedia atau belum dipublikasikan."}
        </p>
        <a href="#berita" data-nav-jump="berita" class="btn-primary mt-6">
          ${icon("arrowLeft", "w-4 h-4")}
          Kembali ke Berita
        </a>
      </div>
    `;
  }

  updateDocumentMeta(item);

  const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
  const bodyHtml = buildArticleBodyHtml(item);
  const penulisName = getPenulisLabel(item);
  const editorName = getEditorLabel(item);
  const publisherName = getPublisherLabel(item);
  const shareUrl = getArticleShareUrl(item.id);
  const shareSummary = `${item.judul}\n${shareUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareSummary)}`;
  const related = allNews.filter((n) => n.id !== item.id).slice(0, 3);
  const readMins = estimateReadMinutes(item);

  return `
    <div id="read-progress-bar" class="fixed top-0 left-0 z-50 h-[3px] bg-[#8C1D24] transition-[width] duration-75" style="width:0%;"></div>
    ${renderErrorBanner()}

    <div class="news-sheet p-4 sm:p-7 lg:p-9">
      <div class="mb-5 pb-3 border-b border-[#DDD7CB] flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
        <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5">
          <a href="#berita" data-nav-jump="berita" class="hover:text-[#0B1F3A] font-medium transition-colors">Beranda</a>
          <span aria-hidden="true">/</span>
          <a href="#berita" data-nav-jump="berita" class="hover:text-[#0B1F3A] font-medium transition-colors">Berita</a>
          <span aria-hidden="true">/</span>
          <span class="font-bold text-[#8C1D24]">${esc(item.kategori)}</span>
        </nav>
        <a href="#berita" data-nav-jump="berita" class="inline-flex items-center gap-1 font-semibold text-[#3C3A36] hover:text-[#0B1F3A] transition-colors">
          ${icon("arrowLeft", "w-3.5 h-3.5")}
          <span>Indeks Berita</span>
        </a>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div class="lg:col-span-8 min-w-0">
          <article>
            <header class="pb-5 border-b border-[#DDD7CB]">
              <h1 class="font-serif text-[28px] sm:text-[36px] lg:text-[42px] font-bold text-[#0B1F3A] leading-[1.13] tracking-[-0.02em] text-balance">
                ${esc(item.judul)}
              </h1>

              ${item.subJudul ? `<p class="mt-3.5 text-[16px] sm:text-[18px] text-[#3C3A36] leading-[1.6] text-pretty">${esc(item.subJudul)}</p>` : ""}

              <div class="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-slate-600">
                  <span class="font-bold uppercase tracking-[0.06em] text-[#8C1D24]">${esc(item.kategori)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <time class="font-mono text-xs tabular-nums text-slate-700">${esc(formatDateLong(item.tanggal))}, ${esc(formatTimeWib(item.waktu))}</time>
                  <span aria-hidden="true">&middot;</span>
                  <span class="font-mono text-xs tabular-nums">${readMins} mnt baca</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11.5px] font-semibold transition-colors">
                    <span class="w-3 h-3 flex items-center justify-center text-emerald-700 [&>svg]:w-3 [&>svg]:h-3">${SHARE_ICONS.whatsapp}</span>
                    <span>WhatsApp</span>
                  </a>
                  <button type="button" id="article-jump-share" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-slate-200 bg-slate-50 hover:border-[#0B1F3A] text-slate-700 text-[11.5px] font-semibold transition-colors">
                    ${icon("share", "w-3 h-3")}
                    <span>Bagikan</span>
                  </button>
                </div>
              </div>
              ${item.lokasi ? `<div class="mt-2 text-xs text-slate-500 inline-flex items-center gap-1.5">${icon("pin", "w-3.5 h-3.5 text-[#8C1D24] shrink-0")}<span>${esc(item.lokasi)}</span></div>` : ""}
            </header>

            ${
              thumbUrl
                ? `<figure class="mt-6 mb-8 overflow-hidden border border-slate-200 bg-slate-50 rounded-[2px]">
                    <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="block" title="Buka gambar asli di tab baru">
                      <img
                        src="${esc(thumbUrl)}"
                        alt="${esc(item.judul)}"
                        class="w-full h-auto max-h-[540px] object-contain mx-auto"
                      />
                    </a>
                    <figcaption class="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-600">
                      <span><strong class="font-semibold text-slate-900">Foto:</strong> ${esc(item.thumbnailCaption || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes")}</span>
                      <div class="flex items-center gap-3.5 shrink-0">
                        <button type="button" id="article-download-photo" class="inline-flex items-center gap-1 text-[#0B1F3A] font-semibold hover:underline transition-colors">
                          ${icon("download", "w-3.5 h-3.5")}
                          <span>Unduh foto</span>
                        </button>
                        <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 hover:underline transition-colors">
                          <span>Lihat penuh</span>
                        </a>
                      </div>
                    </figcaption>
                  </figure>`
                : `<div class="mt-6"></div>`
            }

            <div class="article-prose">
              ${bodyHtml}
            </div>

            <footer class="mt-10 rounded-[2px] bg-slate-50 border border-slate-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[13px] text-slate-600">
              <div class="flex flex-wrap items-center gap-x-5 gap-y-1">
                <span>Penulis: <strong class="font-semibold text-slate-900">${esc(penulisName)}</strong></span>
                <span>Editor: <strong class="font-semibold text-slate-900">${esc(editorName)}</strong></span>
              </div>
              <div class="text-xs font-medium text-slate-500">${esc(publisherName)}</div>
            </footer>

            <section id="article-share-section" class="mt-6 pt-5 border-t border-[#DDD7CB] space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <span class="text-xs font-bold uppercase tracking-[0.06em] text-[#3C3A36]">Bagikan Berita</span>
                <div class="flex flex-wrap items-center gap-2">
                  <a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-[2px] border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold transition-colors">
                    <span class="w-3.5 h-3.5 flex items-center justify-center text-emerald-700 [&>svg]:w-3.5 [&>svg]:h-3.5">${SHARE_ICONS.whatsapp}</span>
                    <span>WhatsApp</span>
                  </a>
                  <button type="button" id="article-copy-link" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-[2px] border border-[#C8C0B1] bg-white hover:border-[#0B1F3A] text-[#14161A] text-xs font-semibold transition-colors">
                    ${icon("copy", "w-3.5 h-3.5")}
                    <span>Salin Tautan</span>
                  </button>
                </div>
              </div>
              <div id="article-share-status" class="hidden rounded-[2px] bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-900"></div>
            </section>
          </article>

          ${
            related.length
              ? `<section class="mt-12 space-y-5">
                  <div class="news-section-head">
                    <h2 class="news-section-title">Berita Terkait</h2>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    ${related
                      .map((rel) => {
                        const relThumb = safeHttpsUrl(rel.thumbnailUrl);
                        return `
                          <article class="group card-interactive flex flex-col">
                            ${
                              relThumb
                                ? `<a href="#berita/${esc(encodeURIComponent(rel.id))}" data-open-article="${esc(rel.id)}" class="news-photo-frame block w-full aspect-[16/10]">
                                    <img src="${esc(relThumb)}" alt="${esc(rel.judul)}" loading="lazy" />
                                    <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-[#8C1D24] text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">${esc(rel.kategori)}</span>
                                  </a>`
                                : ""
                            }
                            <div class="mt-2.5 flex-1">
                              <div class="font-mono text-[11px] text-[#57534E] tabular-nums">${esc(formatDateShort(rel.publishedAt || rel.tanggal))}</div>
                              <h3 class="mt-1 font-serif text-[16px] font-bold text-[#14161A] leading-snug line-clamp-3">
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
    </div>
  `;
}

function renderBeritaView() {
  updateDocumentMeta(null);
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();

  const categories = ["Semua", ...getNewsCategoryList(allNews)];
  const months = ["Semua", ...Array.from(new Set(allNews.map((n) => String(n.tanggal || "").slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)))).sort().reverse()];

  if (!categories.includes(state.berita.category)) state.berita.category = "Semua";
  if (!months.includes(state.berita.month)) state.berita.month = "Semua";

  const q = state.berita.search.trim();
  const byDropdown = allNews.filter((item) => {
    if (state.berita.category !== "Semua" && String(item.kategori || "").trim() !== state.berita.category) return false;
    if (state.berita.month !== "Semua" && !String(item.tanggal || "").startsWith(state.berita.month)) return false;
    return true;
  });
  const filtered = q
    ? filterAndRankByQuery(byDropdown, q, (item) => ({
        primary: item.judul || "",
        secondary: `${item.subJudul || ""} ${item.kategori || ""} ${item.lokasi || ""} ${item.penulis || ""} ${item.editor || ""} ${item.publisher || ""} ${item.ringkasan || ""}`
      }))
    : byDropdown;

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
  const subLeads = showFrontComplex ? nonLeadItems.slice(0, 2) : [];
  const spotlight = showFrontComplex ? nonLeadItems.slice(2, 6) : [];
  const fokusItems = showFrontComplex && allNews.length >= 6
    ? allNews.slice(3, 7)
    : [];
  const streamItems = showFrontComplex
    ? (nonLeadItems.length > 4 ? allNews.slice(1) : nonLeadItems)
    : pageItems;

  const formatMonthOpt = (ym) => {
    if (ym === "Semua") return "Semua Bulan";
    const [y, m] = ym.split("-");
    const idx = Number(m) - 1;
    return `${ID_MONTHS[idx] || m} ${y}`;
  };

  let frontComplexHtml = "";
  if (lead) {
    const thumbUrl = safeHttpsUrl(lead.thumbnailUrl);
    const pubDate = formatDateLong(lead.publishedAt || lead.tanggal);
    const excerpt = buildArticleExcerpt(lead);
    const leadReadMins = estimateReadMinutes(lead);

    frontComplexHtml = `
      <section aria-label="Headline Utama" class="news-sheet p-4 sm:p-6 mb-6">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
          <div class="${spotlight.length ? "lg:col-span-8" : "lg:col-span-12"} min-w-0">
            <article class="group card-interactive relative rounded-[2px] overflow-hidden bg-[#0B1F3A] flex flex-col sm:block sm:aspect-[16/9]">
              ${
                thumbUrl
                  ? `<a href="#berita/${esc(encodeURIComponent(lead.id))}" data-open-article="${esc(lead.id)}" class="news-hero-media block relative aspect-[16/10] sm:aspect-auto sm:absolute sm:inset-0 overflow-hidden bg-[#0B1F3A]">
                      <img src="${esc(thumbUrl)}" alt="${esc(lead.judul)}" />
                      <div class="hidden sm:block hero-scrim absolute inset-0" aria-hidden="true"></div>
                    </a>`
                  : `<div class="h-44 sm:h-auto sm:absolute sm:inset-0 bg-gradient-to-br from-[#0B1F3A] to-[#132D52]" aria-hidden="true"></div>`
              }
              <div class="relative sm:absolute sm:inset-x-0 sm:bottom-0 z-10 p-4 sm:p-7 bg-[#0B1F3A] sm:bg-transparent pointer-events-none">
                <div class="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                  <span class="px-2.5 py-0.5 rounded-[2px] bg-[#8C1D24] text-white font-bold uppercase tracking-[0.1em] text-[10px]">${esc(lead.kategori)}</span>
                  <span class="font-mono text-[11px] tabular-nums">${esc(pubDate)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span class="font-mono text-[11px] tabular-nums">${leadReadMins} mnt baca</span>
                </div>

                <h1 class="mt-2 font-serif text-[21px] sm:text-[31px] font-bold leading-[1.16] tracking-[-0.02em] text-white text-balance">
                  <a href="#berita/${esc(encodeURIComponent(lead.id))}" data-open-article="${esc(lead.id)}" class="pointer-events-auto hover:text-[#F3D78E] transition-colors">
                    ${esc(lead.judul)}
                  </a>
                </h1>

                <p class="mt-2 text-[13.5px] sm:text-[14.5px] text-slate-200/90 leading-[1.58] line-clamp-2 max-w-2xl">
                  ${esc(excerpt)}
                </p>
              </div>
            </article>

            ${
              subLeads.length
                ? `<div class="mt-5 pt-5 border-t border-[#DDD7CB] grid grid-cols-1 sm:grid-cols-2 gap-5">
                    ${subLeads
                      .map((sub) => {
                        const subThumb = safeHttpsUrl(sub.thumbnailUrl);
                        return `
                          <article data-gsap-hero class="group card-interactive flex flex-col">
                            ${
                              subThumb
                                ? `<a href="#berita/${esc(encodeURIComponent(sub.id))}" data-open-article="${esc(sub.id)}" class="news-photo-frame block w-full aspect-[16/10]">
                                    <img src="${esc(subThumb)}" alt="${esc(sub.judul)}" loading="lazy" />
                                    <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-[#0B1F3A]/90 text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">${esc(sub.kategori)}</span>
                                  </a>`
                                : ""
                            }
                            <div class="mt-3">
                              <div class="font-mono text-[11px] text-[#57534E] tabular-nums">${esc(formatDateShort(sub.publishedAt || sub.tanggal))} &middot; ${estimateReadMinutes(sub)} mnt baca</div>
                              <h2 class="mt-1 font-serif text-[18px] font-bold text-[#0B1F3A] leading-[1.26] tracking-[-0.015em] line-clamp-2">
                                <a href="#berita/${esc(encodeURIComponent(sub.id))}" data-open-article="${esc(sub.id)}" class="group-hover:text-[#8C1D24] transition-colors">
                                  ${esc(sub.judul)}
                                </a>
                              </h2>
                              <p class="mt-1.5 text-[13px] text-[#57534E] leading-[1.55] line-clamp-2">
                                ${esc(buildArticleExcerpt(sub))}
                              </p>
                            </div>
                          </article>
                        `;
                      })
                      .join("")}
                  </div>`
                : ""
            }
          </div>

          ${
            spotlight.length
              ? `<div data-gsap-hero class="lg:col-span-4 lg:pl-6 lg:border-l lg:border-[#DDD7CB] flex flex-col">
                  <div class="news-section-head">
                    <h2 class="news-section-title">Sorotan Utama</h2>
                  </div>
                  <div class="divide-y divide-[#ECE8DF]">
                    ${spotlight
                      .map((sp) => {
                        const spThumb = safeHttpsUrl(sp.thumbnailUrl);
                        return `
                          <article class="group card-interactive py-4 first:pt-3.5 last:pb-1 flex items-start gap-3">
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center gap-1.5 text-[11px] text-[#57534E]">
                                <span class="font-bold uppercase tracking-wide text-[#8C1D24]">${esc(sp.kategori)}</span>
                                <span aria-hidden="true">&middot;</span>
                                <span class="font-mono tabular-nums">${esc(formatDateShort(sp.publishedAt || sp.tanggal))}</span>
                              </div>
                              <h3 class="mt-1 font-serif text-[15.5px] font-bold text-[#14161A] leading-[1.3] line-clamp-3">
                                <a href="#berita/${esc(encodeURIComponent(sp.id))}" data-open-article="${esc(sp.id)}" class="group-hover:text-[#8C1D24] transition-colors">
                                  ${esc(sp.judul)}
                                </a>
                              </h3>
                            </div>
                            ${
                              spThumb
                                ? `<a href="#berita/${esc(encodeURIComponent(sp.id))}" data-open-article="${esc(sp.id)}" class="news-photo-frame block w-[98px] sm:w-[106px] aspect-[4/3] shrink-0 mt-0.5">
                                    <img src="${esc(spThumb)}" alt="${esc(sp.judul)}" loading="lazy" />
                                  </a>`
                                : ""
                            }
                          </article>
                        `;
                      })
                      .join("")}
                  </div>
                </div>`
              : ""
          }
        </div>
      </section>
    `;
  }

  const fokusBandHtml = fokusItems.length
    ? `
      <section aria-label="Fokus Kegiatan Dewan" class="mb-6 bg-[#0B1F3A] border-t-[3px] border-[#C99D44] rounded-[2px] p-5 sm:p-6 text-white">
        <div class="pb-3 mb-5 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="w-2 h-4 rounded-[1px] bg-[#C99D44] shrink-0" aria-hidden="true"></span>
            <h2 class="text-xs font-extrabold uppercase tracking-[0.12em] text-[#F3D78E]">Fokus Kegiatan Dewan</h2>
          </div>
          <span class="font-mono text-[11px] text-slate-300">Liputan Pilihan Redaksi</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          ${fokusItems
            .map((fk) => {
              const fkThumb = safeHttpsUrl(fk.thumbnailUrl);
              return `
                <article class="group card-interactive flex flex-col">
                  ${
                    fkThumb
                      ? `<a href="#berita/${esc(encodeURIComponent(fk.id))}" data-open-article="${esc(fk.id)}" class="news-photo-frame block w-full aspect-[16/10] bg-[#132D52]">
                          <img src="${esc(fkThumb)}" alt="${esc(fk.judul)}" loading="lazy" />
                          <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-[#8C1D24] text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">${esc(fk.kategori)}</span>
                        </a>`
                      : ""
                  }
                  <div class="mt-3">
                    <div class="font-mono text-[11px] text-slate-300/80 tabular-nums">${esc(formatDateShort(fk.publishedAt || fk.tanggal))}</div>
                    <h3 class="mt-1 font-serif text-[16px] font-bold text-white leading-[1.3] line-clamp-3">
                      <a href="#berita/${esc(encodeURIComponent(fk.id))}" data-open-article="${esc(fk.id)}" class="group-hover:text-[#F3D78E] transition-colors">
                        ${esc(fk.judul)}
                      </a>
                    </h3>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      </section>
    `
    : "";

  const feedHtml = streamItems.length
    ? `
      <div>
        <div class="news-section-head mb-2">
          <h2 class="news-section-title">${state.berita.category === "Semua" ? "Berita Terkini" : esc(state.berita.category)}</h2>
          <span class="font-mono text-xs text-[#57534E] tabular-nums">${filtered.length} artikel</span>
        </div>

        <div class="divide-y divide-[#E5E0D5] stagger-grid">
          ${streamItems
            .map((item) => {
              const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
              const excerpt = buildArticleExcerpt(item);
              const readMins = estimateReadMinutes(item);
              return `
                <article class="group card-interactive py-5 first:pt-4 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start">
                  ${
                    thumbUrl
                      ? `<a href="#berita/${esc(encodeURIComponent(item.id))}" data-open-article="${esc(item.id)}" class="news-photo-frame block w-full sm:w-[235px] aspect-[16/10] shrink-0">
                          <img src="${esc(thumbUrl)}" alt="${esc(item.judul)}" loading="lazy" />
                        </a>`
                      : ""
                  }
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#57534E]">
                      <span class="font-bold uppercase tracking-wide text-[#8C1D24]">${esc(item.kategori)}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span class="font-mono tabular-nums">${esc(formatDateShort(item.publishedAt || item.tanggal))}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span class="font-mono tabular-nums">${readMins} mnt baca</span>
                    </div>

                    <h3 class="mt-1.5 font-serif text-[20px] sm:text-[21px] font-bold text-[#0B1F3A] leading-[1.26] tracking-[-0.015em] line-clamp-2 text-balance">
                      <a href="#berita/${esc(encodeURIComponent(item.id))}" data-open-article="${esc(item.id)}" class="group-hover:text-[#8C1D24] transition-colors">
                        ${esc(item.judul)}
                      </a>
                    </h3>

                    <p class="mt-2 text-[13.5px] text-[#3C3A36] leading-[1.6] line-clamp-2 text-pretty">
                      ${esc(excerpt)}
                    </p>

                    ${item.lokasi ? `
                      <div class="mt-2 text-[11.5px] text-[#57534E] truncate">
                        ${esc(item.lokasi)}
                      </div>
                    ` : ""}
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
      <div class="py-16 px-6 text-center border border-[#DDD7CB] rounded-[2px] bg-[#FAF8F4]">
        <div class="font-serif text-xl font-bold text-[#14161A]">
          ${allNews.length ? "Tidak ada berita yang sesuai pencarian" : "Belum ada publikasi berita"}
        </div>
        <p class="mt-1.5 text-sm text-[#57534E] leading-relaxed max-w-md mx-auto">
          ${
            allNews.length
              ? "Ubah kata kunci pencarian atau pilih rubrik lainnya."
              : "Berita yang telah diterbitkan akan ditampilkan di halaman ini."
          }
        </p>
        ${
          allNews.length
            ? `<button type="button" id="berita-reset-filter" class="btn-secondary mt-4">Reset Filter</button>`
            : ""
        }
      </div>
    `
    : "";

  const paginationHtml = totalPages > 1
    ? `
      <nav aria-label="Navigasi Halaman Berita" class="mt-6 pt-4 border-t border-[#DDD7CB] flex flex-wrap items-center justify-between gap-3 text-xs">
        <span class="text-[#57534E] tabular-nums">
          Menampilkan <strong class="text-[#14161A]">${startIdx + 1}–${Math.min(startIdx + pageItems.length, filtered.length)}</strong> dari <strong class="text-[#14161A]">${filtered.length}</strong> artikel
        </span>
        <div class="flex items-center gap-2">
          <button type="button" id="berita-prev-page" class="btn-secondary text-xs py-1.5 px-3" ${state.berita.page <= 1 ? "disabled" : ""}>
            ${icon("arrowLeft", "w-3.5 h-3.5")}
            Sebelumnya
          </button>
          <span class="text-[#3C3A36] font-semibold px-1 tabular-nums">${state.berita.page} / ${totalPages}</span>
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

    <section aria-label="Kanal Rubrik dan Pencarian Berita" class="news-sheet px-3.5 sm:px-5 mb-5">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-4">
        <div class="relative min-w-0 flex-1 border-b lg:border-b-0 border-[#ECE8DF]">
          <div class="flex items-center gap-5 overflow-x-auto no-scrollbar pr-8">
            ${categories
              .map((cat) => `
                <button type="button" data-berita-cat="${esc(cat)}" class="rubric-tab ${cat === state.berita.category ? "is-active" : ""}">
                  ${esc(cat === "Semua" ? "Berita Utama" : cat)}
                </button>
              `)
              .join("")}
          </div>
          <div class="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white via-white/80 to-transparent" aria-hidden="true"></div>
        </div>

        <div class="flex items-center gap-2 py-2 lg:py-1.5 shrink-0">
          <div class="relative flex-1 lg:w-[225px]">
            <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon("search", "w-3.5 h-3.5")}</span>
            <input id="berita-search" type="search" maxlength="120" value="${esc(state.berita.search)}" placeholder="Cari berita..." class="w-full h-9 rounded-[2px] border border-slate-200 bg-slate-50 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0B1F3A] transition-colors" />
            <button type="button" id="berita-search-clear" aria-label="Hapus pencarian berita" class="${state.berita.search.trim() ? "" : "hidden "}absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-900">
              ${icon("x", "w-3.5 h-3.5")}
            </button>
          </div>
          <select id="berita-month" aria-label="Filter Bulan" class="h-9 rounded-[2px] border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 focus:outline-none focus:bg-white focus:border-[#0B1F3A] transition-colors shrink-0">
            ${months.map((m) => `<option value="${esc(m)}" ${m === state.berita.month ? "selected" : ""}>${esc(formatMonthOpt(m))}</option>`).join("")}
          </select>
        </div>
      </div>
    </section>

    <div id="berita-results-zone">
      ${frontComplexHtml}
      ${fokusBandHtml}

      <section class="news-sheet p-4 sm:p-6 lg:p-7">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div class="lg:col-span-8 min-w-0">
            ${feedHtml}
            ${paginationHtml}
            ${emptyHtml}
          </div>

          ${renderSidebarWidgets(allNews, upcoming, meetings)}
        </div>
      </section>
    </div>
  `;
}

function renderKehadiranView() {
  updateDocumentMeta(null);
  const meetings = getSortedMeetings();
  const hasMeeting = meetings.length > 0;
  const activeDewanFallback = [...state.dewan]
    .filter((d) => d && d.aktif !== false)
    .sort(compareDewanByJabatan)
    .map((m) => ({
      dewanId: m.id,
      nama: m.nama,
      jabatan: m.jabatan || "Anggota",
      komisi: m.komisi || "",
      fraksi: m.fraksi || "",
      dapil: m.dapil || "",
      fotoUrl: safeHttpUrl(m.fotoUrl || ""),
      status: ""
    }));

  if (!hasMeeting && activeDewanFallback.length === 0) {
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

  let activeMeeting = null;
  if (hasMeeting) {
    if (!state.absensi.selectedMeetingId || !meetings.some((m) => m.id === state.absensi.selectedMeetingId)) {
      state.absensi.selectedMeetingId = meetings[0].id;
    }
    activeMeeting = meetings.find((m) => m.id === state.absensi.selectedMeetingId) || meetings[0];
  }

  const allRows = activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : activeDewanFallback;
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
  if (!hasMeeting || !["Semua", "Hadir", "Tidak Hadir"].includes(state.absensi.status)) state.absensi.status = "Semua";

  const q = state.absensi.search.trim();
  const byDropdown = allRows.filter((r) => {
    if (hasMeeting && state.absensi.status !== "Semua" && getPublicPresenceLabel(r.status) !== state.absensi.status) return false;
    if (state.absensi.komisi !== "Semua" && r.komisi !== state.absensi.komisi) return false;
    if (state.absensi.fraksi !== "Semua" && r.fraksi !== state.absensi.fraksi) return false;
    if (state.absensi.dapil !== "Semua" && r.dapil !== state.absensi.dapil) return false;
    return true;
  });
  const filteredRows = q
    ? filterAndRankByQuery(byDropdown, q, (r) => ({
        primary: r.nama,
        secondary: `${r.jabatan} ${r.komisi} ${r.fraksi} ${r.dapil}`
      }))
    : byDropdown;

  const statusTabs = [
    { key: "Semua", label: "Semua" },
    { key: "Hadir", label: "Hadir" },
    { key: "Tidak Hadir", label: "Tidak Hadir" }
  ];

  return `
    ${renderErrorBanner()}

    <section data-gsap-hero class="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200">
      <div>
        <h1 class="font-serif text-[26px] sm:text-[30px] font-bold text-[#0B1F3A] tracking-tight leading-tight">
          Daftar Hadir Anggota DPRD Kabupaten Brebes
        </h1>
        ${!hasMeeting ? `<p class="mt-1 text-xs text-slate-500">Menunggu pencatatan agenda rapat aktif — menampilkan seluruh anggota DPRD berdasarkan komisi.</p>` : ""}
      </div>

      ${hasMeeting ? `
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
      ` : ""}
    </section>

    ${activeMeeting ? `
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
    ` : ""}

    <section class="panel-card p-4 mb-5">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div class="md:col-span-3 relative">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">${icon("search", "w-4 h-4")}</span>
          <input id="absensi-search" type="search" maxlength="120" value="${esc(state.absensi.search)}" placeholder="Cari nama atau jabatan..." class="field-input pl-9 pr-9" />
          <button type="button" id="absensi-search-clear" aria-label="Hapus pencarian anggota dewan" class="${state.absensi.search.trim() ? "" : "hidden "}absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors">
            ${icon("x", "w-3.5 h-3.5")}
          </button>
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

      <div class="mt-3 flex flex-wrap items-center justify-between gap-2.5">
        ${hasMeeting ? `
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
        ` : `<div></div>`}

        <div class="flex flex-wrap items-center gap-1.5">
          <div class="inline-flex items-center rounded-[4px] border border-slate-300 bg-slate-50 p-0.5" role="tablist" aria-label="Mode tampilan daftar hadir">
            <button type="button" role="tab" aria-selected="${state.absensi.viewMode === "komisi"}" data-absensi-mode="komisi" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-semibold transition-colors ${state.absensi.viewMode === "komisi" ? "bg-[#0B1F3A] text-white" : "text-slate-600 hover:text-slate-900"}">
              ${icon("layers", "w-3.5 h-3.5")}
              <span>Per Komisi</span>
            </button>
            <button type="button" role="tab" aria-selected="${state.absensi.viewMode === "cylinder"}" data-absensi-mode="cylinder" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-semibold transition-colors ${state.absensi.viewMode === "cylinder" ? "bg-[#0B1F3A] text-white" : "text-slate-600 hover:text-slate-900"}">
              ${icon("orbit", "w-3.5 h-3.5")}
              <span>Silinder 3D</span>
            </button>
            <button type="button" role="tab" aria-selected="${state.absensi.viewMode === "grid"}" data-absensi-mode="grid" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-semibold transition-colors ${state.absensi.viewMode === "grid" ? "bg-[#0B1F3A] text-white" : "text-slate-600 hover:text-slate-900"}">
              ${icon("grid", "w-3.5 h-3.5")}
              <span>Grid</span>
            </button>
          </div>
          ${state.absensi.viewMode === "komisi" ? `
            <button type="button" id="absensi-toggle-autoplay" class="pill-filter ${state.absensi.autoPlay ? "is-active" : ""}">
              ${icon(state.absensi.autoPlay ? "pause" : "play", "w-3 h-3")}
              <span>${state.absensi.autoPlay ? "Auto-Jalan" : "Dijeda"}</span>
            </button>
            <button type="button" id="absensi-toggle-all-komisi" class="pill-filter">
              ${Object.values(state.absensi.collapsedKomisi || {}).some(Boolean) ? "Buka Semua" : "Tutup Semua"}
            </button>
          ` : ""}
        </div>
      </div>
    </section>

    <div id="absensi-results-zone">
    ${
      filteredRows.length
        ? (
          state.absensi.viewMode === "komisi"
            ? renderAttendanceKomisiBoxes(filteredRows, {
                theme: "light",
                collapsedMap: state.absensi.collapsedKomisi,
                clickable: true,
                showStatus: hasMeeting
              })
            : state.absensi.viewMode === "cylinder"
              ? renderAttendanceCylinder3D(filteredRows, {
                  theme: "light",
                  komisiFilter: state.absensi.cylinderKomisi,
                  batchIndex: state.absensi.cylinderBatch,
                  autoPlay: state.absensi.autoPlay,
                  clickable: true,
                  showStatus: hasMeeting
                })
              : `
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
                        <article role="button" tabindex="0" data-gsap-reveal data-motion-card data-dewan-detail="${esc(row.dewanId)}" class="panel-card p-2.5 sm:p-3.5 min-w-0 flex flex-col justify-between gap-2.5 sm:gap-3 cursor-pointer hover:border-parliament-900/50 hover:shadow-md transition-colors text-left">
                          <div class="min-w-0">
                            <div class="flex items-start justify-between gap-1.5 sm:gap-2">
                              ${avatarHtml}
                              ${hasMeeting ? renderAttendanceBadge(row.status) : ""}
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
        )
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
    </div>
  `;
}

function renderAgendaView() {
  updateDocumentMeta(null);
  const allUpcoming = getUpcomingAgendas();
  const stageFilters = ["Semua", "Hari Ini", "Mendatang"];
  if (!stageFilters.includes(state.agenda.status)) state.agenda.status = "Semua";

  const q = state.agenda.search.trim();
  const byStatus = allUpcoming.filter((item) => {
    const agendaStatus = getPublicAgendaStatus(item);
    return state.agenda.status === "Semua" || agendaStatus === state.agenda.status;
  });
  const filtered = q
    ? filterAndRankByQuery(byStatus, q, (item) => ({
        primary: item.judul || "",
        secondary: `${item.kategori || ""} ${item.lokasi || ""}`
      }))
    : byStatus;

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
          <input id="agenda-search" type="search" maxlength="120" value="${esc(state.agenda.search)}" placeholder="Cari agenda kegiatan, rubrik, atau lokasi..." class="field-input pl-9 pr-9" />
          <button type="button" id="agenda-search-clear" aria-label="Hapus pencarian agenda" class="${state.agenda.search.trim() ? "" : "hidden "}absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors">
            ${icon("x", "w-3.5 h-3.5")}
          </button>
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

    <div id="agenda-results-zone">
    ${
      filtered.length
        ? `
          <div class="panel-card overflow-hidden">
            <div class="hidden md:block overflow-x-auto">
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
            <div class="md:hidden divide-y divide-slate-200">
              ${filtered
                .map((item) => {
                  const agendaStatus = getPublicAgendaStatus(item);
                  const sb = AGENDA_SCHEDULE_BADGE[agendaStatus] || AGENDA_SCHEDULE_BADGE.Mendatang;
                  return `
                    <article data-open-agenda="${esc(item.id)}" tabindex="0" class="p-4 space-y-2 hover:bg-slate-50 transition-colors cursor-pointer">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        ${renderCategoryPill(item.kategori)}
                        <span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border" style="background:${sb.bg};color:${sb.text};border-color:${sb.border};">
                          ${esc(sb.label)}
                        </span>
                      </div>
                      <h3 class="text-sm font-semibold text-slate-900 leading-snug">${esc(item.judul)}</h3>
                      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                        <span>${esc(formatDateShort(item.tanggal))} · ${esc(formatTimeWib(item.waktu))}</span>
                        <span>${esc(item.lokasi || "Gedung DPRD Kabupaten Brebes")}</span>
                      </div>
                    </article>
                  `;
                })
                .join("")}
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
    </div>
  `;
}

function renderSignageView() {
  updateDocumentMeta(null);
  document.title = "Layar TV Informasi — DPRD Kabupaten Brebes";
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();
  const allActiveDewan = [...state.dewan]
    .filter((d) => d && d.aktif !== false)
    .sort(compareDewanByJabatan);

  if (!state.signage.userPicked && meetings.length > 0 && (state.signage.selectedMeetingId === "" || state.signage.selectedMeetingId === "__all_dewan__")) {
    state.signage.selectedMeetingId = meetings.some((m) => m.id === state.absensi.selectedMeetingId)
      ? state.absensi.selectedMeetingId
      : meetings[0].id;
  } else if (!state.signage.selectedMeetingId) {
    state.signage.selectedMeetingId = meetings.length > 0 ? meetings[0].id : "__all_dewan__";
  } else if (
    state.signage.selectedMeetingId !== "__all_dewan__" &&
    state.signage.selectedMeetingId !== "__berita__" &&
    !meetings.some((m) => m.id === state.signage.selectedMeetingId)
  ) {
    state.signage.selectedMeetingId = meetings.length > 0 ? meetings[0].id : "__all_dewan__";
  }

  const activeMeeting =
    state.signage.selectedMeetingId !== "__all_dewan__" && state.signage.selectedMeetingId !== "__berita__"
      ? meetings.find((m) => m.id === state.signage.selectedMeetingId) || null
      : null;
  const rows = activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : [];
  const todayLabel = formatDateLong(getTodayISO());
  const tickerItem = allNews[0] || upcoming[0] || null;
  const isFullscreen = typeof document !== "undefined" && Boolean(document.fullscreenElement);

  const selectorOptionsHtml = `
    ${meetings.length > 0 ? `
      <optgroup label="Agenda Rapat Dewan (${meetings.length})">
        ${meetings.map((m) => `
          <option value="${esc(m.id)}" ${m.id === state.signage.selectedMeetingId ? "selected" : ""}>
            ${esc(formatDateShort(m.tanggal))} — ${esc(m.judulRapat)} (${esc(m.jenisRapat)})
          </option>
        `).join("")}
      </optgroup>
    ` : ""}
    <optgroup label="Tampilan Lainnya">
      <option value="__all_dewan__" ${state.signage.selectedMeetingId === "__all_dewan__" ? "selected" : ""}>
        Daftar Seluruh Anggota DPRD (${allActiveDewan.length})
      </option>
      <option value="__berita__" ${state.signage.selectedMeetingId === "__berita__" ? "selected" : ""}>
        Berita &amp; Agenda Mendatang
      </option>
    </optgroup>
  `;

  const signageModeBarHtml = (showAutoPlay = true) => `
    <div class="flex flex-wrap items-center gap-1.5 max-w-full">
      <div class="inline-flex flex-wrap items-center rounded-md border border-[#C99D44]/40 bg-[#071426] p-0.5 max-w-full" role="tablist" aria-label="Mode tampilan layar ruang sidang">
        <button type="button" data-signage-mode="komisi" class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-semibold transition-colors ${state.signage.displayMode === "komisi" ? "bg-[#C99D44] text-[#071426]" : "text-slate-300 hover:text-white"}">
          ${icon("layers", "w-3.5 h-3.5")}
          <span>Per Komisi</span>
        </button>
        <button type="button" data-signage-mode="cylinder" class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-semibold transition-colors ${state.signage.displayMode === "cylinder" ? "bg-[#C99D44] text-[#071426]" : "text-slate-300 hover:text-white"}">
          ${icon("orbit", "w-3.5 h-3.5")}
          <span>Silinder 3D</span>
        </button>
        <button type="button" data-signage-mode="grid" class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-semibold transition-colors ${state.signage.displayMode === "grid" ? "bg-[#C99D44] text-[#071426]" : "text-slate-300 hover:text-white"}">
          ${icon("grid", "w-3.5 h-3.5")}
          <span>Grid</span>
        </button>
      </div>
      ${showAutoPlay && state.signage.displayMode === "komisi" ? `
        <button type="button" id="signage-toggle-autoplay" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] sm:text-xs font-semibold text-[#F3D78E] transition-colors shrink-0">
          ${icon(state.signage.autoPlay ? "pause" : "play", "w-3 h-3")}
          <span>${state.signage.autoPlay ? "Auto-Jalan" : "Dijeda"}</span>
        </button>
      ` : ""}
    </div>
  `;

  let mainZoneHtml = "";
  if (activeMeeting) {
    const meetingBodyHtml = rows.length
      ? (state.signage.displayMode === "komisi"
        ? renderAttendanceKomisiBoxes(rows, {
            theme: "dark",
            collapsedMap: state.signage.collapsedKomisi,
            clickable: false,
            showStatus: true
          })
        : state.signage.displayMode === "cylinder"
          ? renderAttendanceCylinder3D(rows, {
              theme: "dark",
              komisiFilter: state.signage.cylinderKomisi,
              batchIndex: state.signage.cylinderBatch,
              autoPlay: state.signage.autoPlay,
              clickable: false,
              showStatus: true
            })
          : `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-10 gap-2">
              ${rows.map((row) => {
                const present = isPresentStatus(row.status);
                const badgeStyle = present
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                  : "bg-slate-800/80 text-slate-300 border-slate-600/60";
                const dotStyle = present ? "bg-emerald-400" : "bg-slate-400";
                return `
                  <div class="rounded-md bg-[#0B1F3A] border ${present ? "border-emerald-500/40" : "border-white/10"} p-2.5 flex flex-col justify-between gap-2 min-w-0">
                    <div class="flex items-start justify-between gap-1.5">
                      ${row.fotoUrl
                        ? `<img src="${esc(row.fotoUrl)}" alt="${esc(row.nama)}" loading="lazy" data-dewan-img="true" class="w-9 h-9 rounded object-cover object-top border border-white/15 shrink-0" />
                           <div class="hidden w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-[#C99D44]/30 items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(row.nama))}</div>`
                        : `<div class="w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-[#C99D44]/30 flex items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(row.nama))}</div>`}
                      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${badgeStyle} shrink-0">
                        <span class="w-1.5 h-1.5 rounded-full ${dotStyle}"></span>
                        ${present ? "Hadir" : "Tidak Hadir"}
                      </span>
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-white leading-snug line-clamp-2">${esc(row.nama)}</div>
                      <div class="mt-0.5 text-[10.5px] font-medium text-[#E8C97E] truncate">${esc(row.jabatan || "Anggota")}</div>
                      <div class="text-[10px] text-slate-400 truncate">${esc(row.fraksi || row.komisi || "")}</div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `)
      : `<div class="rounded-lg bg-[#0B1F3A] border border-white/10 p-8 text-center text-sm text-slate-300">Menunggu pencatatan kehadiran anggota dewan pada agenda ini.</div>`;

    mainZoneHtml = `
      <section class="flex flex-col gap-4 min-w-0">
        <div class="rounded-lg bg-[#0B1F3A] border border-[#C99D44]/40 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-0.5 rounded bg-[#8C1D24] text-white text-[11px] font-bold uppercase tracking-[0.12em]">
                ${esc(activeMeeting.jenisRapat || "Rapat DPRD")}
              </span>
              <span class="font-mono text-xs text-[#E8C97E] tabular-nums">
                ${esc(formatDateLong(activeMeeting.tanggal))} · ${esc(formatTimeWib(activeMeeting.waktu))}
              </span>
            </div>
            <h1 class="mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight">
              ${esc(activeMeeting.judulRapat)}
            </h1>
            <div class="mt-1.5 text-xs text-slate-300 inline-flex items-center gap-1.5">
              ${icon("pin", "w-3.5 h-3.5 text-[#DFB864] shrink-0")}
              <span>${esc(activeMeeting.lokasi || "Gedung DPRD Kabupaten Brebes")}</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            ${signageModeBarHtml(true)}
            ${meetings.length > 1 ? `
              <div class="flex items-center gap-1.5">
                <button type="button" id="signage-prev-meeting" class="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors" aria-label="Agenda sebelumnya">&larr;</button>
                <button type="button" id="signage-next-meeting" class="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors" aria-label="Agenda berikutnya">&rarr;</button>
              </div>
            ` : ""}
          </div>
        </div>

        ${meetingBodyHtml}
      </section>
    `;
  } else if (state.signage.selectedMeetingId === "__all_dewan__") {
    const allDewanRows = allActiveDewan.map((m) => ({
      dewanId: m.id,
      nama: m.nama,
      jabatan: m.jabatan,
      komisi: m.komisi,
      fraksi: m.fraksi,
      dapil: m.dapil,
      fotoUrl: m.fotoUrl || "",
      status: ""
    }));
    const allDewanBodyHtml = allDewanRows.length
      ? (state.signage.displayMode === "komisi"
        ? renderAttendanceKomisiBoxes(allDewanRows, {
            theme: "dark",
            collapsedMap: state.signage.collapsedKomisi,
            clickable: false,
            showStatus: false
          })
        : state.signage.displayMode === "cylinder"
          ? renderAttendanceCylinder3D(allDewanRows, {
              theme: "dark",
              komisiFilter: state.signage.cylinderKomisi,
              batchIndex: state.signage.cylinderBatch,
              autoPlay: state.signage.autoPlay,
              clickable: false,
              showStatus: false
            })
          : `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-10 gap-2">
              ${allActiveDewan.map((m) => {
                const photo = safeHttpUrl(m.fotoUrl || "");
                return `
                  <div class="rounded-md bg-[#0B1F3A] border border-white/10 p-2.5 flex flex-col justify-between gap-2 min-w-0">
                    <div class="flex items-center gap-2">
                      ${photo
                        ? `<img src="${esc(photo)}" alt="${esc(m.nama)}" loading="lazy" data-dewan-img="true" class="w-9 h-9 rounded object-cover object-top border border-white/15 shrink-0" />
                           <div class="hidden w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-[#C99D44]/30 items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(m.nama))}</div>`
                        : `<div class="w-9 h-9 rounded bg-[#132D52] text-[#E8C97E] border border-[#C99D44]/30 flex items-center justify-center text-xs font-bold shrink-0">${esc(getInitials(m.nama))}</div>`}
                      <div class="min-w-0 flex-1">
                        <div class="text-[10.5px] font-semibold text-[#E8C97E] truncate">${esc(m.jabatan || "Anggota")}</div>
                        <div class="text-[10px] text-slate-400 truncate">${esc(m.fraksi || "")}</div>
                      </div>
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-white leading-snug line-clamp-2">${esc(m.nama)}</div>
                      <div class="mt-0.5 text-[10px] text-slate-400 truncate">${esc(m.komisi || "")}</div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `)
      : `<div class="rounded-lg bg-[#0B1F3A] border border-white/10 p-8 text-center text-sm text-slate-300">Belum ada data anggota DPRD tercatat.</div>`;

    mainZoneHtml = `
      <section class="flex flex-col gap-4 min-w-0">
        <div class="rounded-lg bg-[#0B1F3A] border border-[#C99D44]/40 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="px-2.5 py-0.5 rounded bg-[#8C1D24] text-white text-[11px] font-bold uppercase tracking-[0.12em]">
              Periode 2024–2029
            </span>
            <h1 class="mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight">
              Anggota DPRD Kabupaten Brebes
            </h1>
            <p class="mt-1 text-xs text-slate-300">
              ${meetings.length > 0 ? "Pilih agenda rapat di bagian atas untuk menampilkan status kehadiran rapat." : "Belum ada agenda rapat aktif tercatat — menampilkan seluruh anggota dewan urut jabatan."}
            </p>
          </div>
          ${signageModeBarHtml(true)}
        </div>

        ${allDewanBodyHtml}
      </section>
    `;
  } else {
    mainZoneHtml = `
      <section class="flex flex-col gap-4 min-w-0">
        ${allNews[0] ? `
          <article class="rounded-lg bg-[#0B1F3A] border border-[#C99D44]/40 overflow-hidden flex flex-col lg:flex-row">
            ${safeHttpsUrl(allNews[0].thumbnailUrl) ? `
              <div class="lg:w-1/2 aspect-[16/10] lg:aspect-auto bg-[#071426]">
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
  }

  return `
    <div class="min-h-[100dvh] bg-[#071426] text-white flex flex-col">
      <header class="bg-[#0B1F3A] border-b-2 border-[#C99D44] px-3 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div class="flex items-center justify-between gap-2 min-w-0">
          <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img src="./favicon.svg" alt="Lambang DPRD" class="w-8 h-8 sm:w-10 sm:h-10 rounded-md shrink-0" />
            <div class="min-w-0">
              <div class="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-[#E8C97E] truncate">Layar Informasi Resmi</div>
              <div class="font-serif text-base sm:text-xl font-bold text-white leading-tight truncate">DPRD Kabupaten Brebes</div>
            </div>
          </div>
          <div class="flex lg:hidden items-center gap-1.5 shrink-0">
            <button type="button" data-signage-fullscreen class="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors">
              ${isFullscreen ? "Normal" : "Penuh"}
            </button>
            <button type="button" data-signage-exit class="px-2.5 py-1.5 rounded border border-white/20 hover:bg-white/10 text-[11px] font-semibold text-slate-200 transition-colors">
              Keluar
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:justify-end min-w-0 w-full lg:w-auto">
          <div class="w-full lg:w-[320px] max-w-full">
            <label for="signage-meeting-select" class="sr-only">Pilih Agenda Rapat atau Tampilan Layar TV</label>
            <select
              id="signage-meeting-select"
              class="w-full h-9 rounded-md border border-[#C99D44]/50 bg-[#10294C] px-3 text-xs font-medium text-white focus:outline-none focus:border-[#E8C97E] cursor-pointer"
            >
              ${selectorOptionsHtml}
            </select>
          </div>

          <div class="hidden lg:block text-right shrink-0">
            <div id="signage-clock" class="font-mono text-lg sm:text-xl font-bold text-[#F3D78E] tabular-nums leading-none">${esc(formatWibClockNow())}</div>
            <div class="text-[10.5px] text-slate-300 mt-0.5">${esc(todayLabel)}</div>
          </div>
          <div class="hidden lg:flex items-center gap-1.5 pl-2 border-l border-white/15 shrink-0">
            <button type="button" id="signage-fullscreen-btn" data-signage-fullscreen class="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors">
              ${isFullscreen ? "Keluar Penuh" : "Layar Penuh"}
            </button>
            <button type="button" id="signage-exit-btn" data-signage-exit class="px-3 py-1.5 rounded border border-white/20 hover:bg-white/10 text-xs font-semibold text-slate-200 transition-colors">
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div class="flex-1 p-4 sm:p-6 space-y-6">
        ${mainZoneHtml}

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <section class="rounded-lg bg-[#0B1F3A] border border-white/15 overflow-hidden">
            <div class="px-4 py-2.5 bg-[#10294C] border-b border-[#C99D44]/50 flex items-center justify-between">
              <h2 class="text-xs font-bold uppercase tracking-[0.12em] text-[#F3D78E]">Agenda Kedewanan Mendatang</h2>
              <span class="font-mono text-xs text-slate-300">${upcoming.length}</span>
            </div>
            <div class="divide-y divide-white/10 max-h-[320px] overflow-y-auto overscroll-contain">
              ${upcoming.length
                ? upcoming.map((ag) => `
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
            <div class="divide-y divide-white/10 max-h-[320px] overflow-y-auto overscroll-contain">
              ${allNews.length
                ? allNews.slice(0, 12).map((n) => `
                  <div class="px-4 py-3">
                    <div class="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#E8C97E]">${esc(n.kategori)} · ${esc(formatDateShort(n.publishedAt || n.tanggal))}</div>
                    <div class="mt-1 font-serif text-sm font-bold text-white leading-snug line-clamp-2">${esc(n.judul)}</div>
                  </div>
                `).join("")
                : `<div class="p-4 text-xs text-slate-400">Belum ada berita terbaru.</div>`}
            </div>
          </section>
        </div>
      </div>

      <footer class="bg-[#0B1F3A] border-t border-[#C99D44]/40 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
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
  root.querySelectorAll("[data-komisi-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-komisi-toggle");
      if (!key) return;
      const box = btn.closest("[data-komisi-box]");
      const viewport = box?.querySelector("[data-komisi-autoscroll]");
      const nextCollapsed = !Boolean(bucket.collapsedKomisi[key]);
      bucket.collapsedKomisi[key] = nextCollapsed;
      box?.classList.toggle("is-collapsed", nextCollapsed);
      viewport?.classList.toggle("hidden", nextCollapsed);
      btn.setAttribute("aria-expanded", String(!nextCollapsed));
      const toggleAllBtn = document.getElementById("absensi-toggle-all-komisi");
      if (toggleAllBtn && !isSignage) {
        toggleAllBtn.textContent = Object.values(bucket.collapsedKomisi || {}).some(Boolean) ? "Buka Semua" : "Tutup Semua";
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
      if (suppressNextPublicFocusSuggest) {
        suppressNextPublicFocusSuggest = false;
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
      suppressNextPublicFocusSuggest = true;
      searchInput?.focus({ preventScroll: true });
      suppressNextPublicFocusSuggest = false;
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
      if (suppressNextPublicFocusSuggest) {
        suppressNextPublicFocusSuggest = false;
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
      suppressNextPublicFocusSuggest = true;
      absensiSearch?.focus({ preventScroll: true });
      suppressNextPublicFocusSuggest = false;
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

    app.querySelector("#absensi-toggle-all-komisi")?.addEventListener("click", () => {
      const boxes = Array.from(app.querySelectorAll("[data-komisi-box]"));
      const anyCollapsed = boxes.some((b) => b.classList.contains("is-collapsed"));
      const nextCollapsed = !anyCollapsed;
      boxes.forEach((b) => {
        const key = b.getAttribute("data-komisi-box");
        if (key) state.absensi.collapsedKomisi[key] = nextCollapsed;
      });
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
      if (suppressNextPublicFocusSuggest) {
        suppressNextPublicFocusSuggest = false;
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
      suppressNextPublicFocusSuggest = true;
      agendaSearch?.focus({ preventScroll: true });
      suppressNextPublicFocusSuggest = false;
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

const activePublicScrollLocks = new Set();

function lockPublicScroll(key) {
  if (!key) return;
  activePublicScrollLocks.add(key);
  document.documentElement.classList.add("scroll-locked");
  document.body.classList.add("scroll-locked");
  stopSmoothScroll();
}

function unlockPublicScroll(key) {
  if (key) activePublicScrollLocks.delete(key);
  else activePublicScrollLocks.clear();
  if (activePublicScrollLocks.size === 0) {
    document.documentElement.classList.remove("scroll-locked");
    document.body.classList.remove("scroll-locked");
    startSmoothScroll();
  }
}

let suppressNextPublicFocusSuggest = false;

const publicSuggestState = {
  inputId: "",
  scopeLabel: "",
  items: [],
  activeIndex: -1
};

function rankPublicSuggestions(candidates, query, limit = 7) {
  const q = String(query || "").trim();
  const seen = new Set();
  const unique = [];
  candidates.forEach((item) => {
    const key = `${item.kind || ""}::${String(item.id || item.value || "").toLowerCase()}`;
    if (!item.title || seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });
  if (!q) return unique.slice(0, Math.min(6, limit));
  const scored = [];
  unique.forEach((item) => {
    const score = scoreSmartMatch(q, {
      primary: item.title || "",
      secondary: `${item.subtitle || ""} ${item.badge || ""}`
    });
    if (score > 0) scored.push({ item, score });
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

function getPublicSuggestionsForInput(inputId, query) {
  if (inputId === "berita-search") {
    const allNews = getPublishedNews();
    const candidates = allNews.map((n) => ({
      kind: "article",
      id: n.id,
      value: n.judul,
      title: n.judul,
      subtitle: `${formatDateShort(n.publishedAt || n.tanggal)}${n.lokasi ? ` · ${n.lokasi}` : ""}`,
      badge: n.kategori || "Berita"
    }));
    getNewsCategoryList(allNews).forEach((cat) => {
      candidates.push({
        kind: "category",
        id: `cat:${cat}`,
        value: cat,
        title: cat,
        subtitle: "Saring berita berdasarkan rubrik ini",
        badge: "Rubrik"
      });
    });
    return { scopeLabel: "Saran Berita & Rubrik", items: rankPublicSuggestions(candidates, query, 7) };
  }
  if (inputId === "absensi-search") {
    const meetings = getSortedMeetings();
    const activeMeeting = meetings.find((m) => m.id === state.absensi.selectedMeetingId) || meetings[0];
    const rows = activeMeeting
      ? buildMeetingAttendanceRows(activeMeeting)
      : [...state.dewan].filter((d) => d && d.aktif !== false).sort(compareDewanByJabatan).map((m) => ({
          dewanId: m.id,
          nama: m.nama,
          jabatan: m.jabatan || "Anggota",
          fraksi: m.fraksi || "",
          komisi: m.komisi || "",
          dapil: m.dapil || "",
          status: ""
        }));
    const candidates = rows.map((r) => ({
      kind: "dewan",
      id: r.dewanId,
      value: r.nama,
      title: r.nama,
      subtitle: `${r.jabatan} · ${r.fraksi}${r.komisi ? ` · ${r.komisi}` : ""}`,
      badge: r.status ? getPublicPresenceLabel(r.status) : parseKomisiParts(r.komisi).title
    }));
    const seen = new Set();
    rows.forEach((r) => {
      [
        { val: r.fraksi, badge: "Fraksi" },
        { val: r.komisi, badge: "Komisi" },
        { val: r.dapil, badge: "Dapil" }
      ].forEach(({ val, badge }) => {
        if (val && val !== "-" && !seen.has(`${badge}:${val}`)) {
          seen.add(`${badge}:${val}`);
          candidates.push({ kind: "filter", id: `${badge}:${val}`, value: val, title: val, subtitle: `Cari anggota dari ${val}`, badge });
        }
      });
    });
    return { scopeLabel: "Saran Anggota DPRD", items: rankPublicSuggestions(candidates, query, 7) };
  }
  if (inputId === "agenda-search") {
    const upcoming = getUpcomingAgendas();
    const candidates = upcoming.map((ag) => ({
      kind: "agenda",
      id: ag.id,
      value: ag.judul,
      title: ag.judul,
      subtitle: `${formatDateShort(ag.tanggal)} · ${formatTimeWib(ag.waktu)}${ag.lokasi ? ` · ${ag.lokasi}` : ""}`,
      badge: ag.kategori || "Agenda"
    }));
    return { scopeLabel: "Saran Agenda Mendatang", items: rankPublicSuggestions(candidates, query, 7) };
  }
  return { scopeLabel: "Saran Pencarian", items: [] };
}

function positionPublicSuggestionPortal(inputEl) {
  const portal = document.getElementById("public-search-portal");
  if (!portal || !inputEl || portal.classList.contains("hidden")) return;
  const rect = inputEl.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    closePublicSuggestions();
    return;
  }
  const maxW = Math.max(240, window.innerWidth - 16);
  const width = Math.min(Math.max(rect.width, 280), maxW);
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  portal.style.width = `${Math.round(width)}px`;
  portal.style.left = `${Math.round(left)}px`;

  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  if (spaceBelow < 200 && spaceAbove > spaceBelow) {
    portal.style.top = "auto";
    portal.style.bottom = `${Math.round(window.innerHeight - rect.top + 6)}px`;
  } else {
    portal.style.bottom = "auto";
    portal.style.top = `${Math.round(rect.bottom + 6)}px`;
  }
}

function closePublicSuggestions() {
  if (publicSuggestState.inputId) {
    const prevInput = document.getElementById(publicSuggestState.inputId);
    prevInput?.setAttribute("aria-expanded", "false");
    prevInput?.parentElement?.classList.remove("z-[46]");
  }
  publicSuggestState.inputId = "";
  publicSuggestState.items = [];
  publicSuggestState.activeIndex = -1;
  const portal = document.getElementById("public-search-portal");
  const backdrop = document.getElementById("public-search-backdrop");
  if (portal) {
    portal.classList.add("hidden");
    portal.innerHTML = "";
  }
  backdrop?.classList.add("hidden");
  unlockPublicScroll("search-suggest");
}

function selectPublicSuggestion(chosen) {
  if (!chosen) return;
  const inputId = publicSuggestState.inputId;
  closePublicSuggestions();
  if (chosen.kind === "article") {
    openArticlePage(chosen.id);
    return;
  }
  if (chosen.kind === "category") {
    state.berita.category = chosen.value;
    state.berita.search = "";
    state.berita.page = 1;
    render({ isFilterUpdate: true, preserveScroll: true });
    return;
  }
  if (chosen.kind === "dewan") {
    openDewanDetailPage(chosen.id);
    return;
  }
  if (chosen.kind === "agenda") {
    openAgendaDetailPage(chosen.id);
    return;
  }
  if (inputId === "absensi-search") {
    state.absensi.search = chosen.value;
    render({ keepFocusId: "absensi-search", selStart: chosen.value.length, isFilterUpdate: true, preserveScroll: true });
  } else if (inputId === "agenda-search") {
    state.agenda.search = chosen.value;
    render({ keepFocusId: "agenda-search", selStart: chosen.value.length, isFilterUpdate: true, preserveScroll: true });
  } else if (inputId === "berita-search") {
    state.berita.search = chosen.value;
    state.berita.page = 1;
    render({ keepFocusId: "berita-search", selStart: chosen.value.length, isFilterUpdate: true, preserveScroll: true });
  }
}

function renderPublicSuggestions(inputEl, { keepActiveIndex = false } = {}) {
  const portal = document.getElementById("public-search-portal");
  const backdrop = document.getElementById("public-search-backdrop");
  if (!portal || !inputEl) return;

  const query = String(inputEl.value || "").trim();
  const { scopeLabel, items } = getPublicSuggestionsForInput(inputEl.id, query);
  publicSuggestState.inputId = inputEl.id;
  publicSuggestState.scopeLabel = scopeLabel;
  publicSuggestState.items = items;
  if (!keepActiveIndex) publicSuggestState.activeIndex = -1;
  else if (publicSuggestState.activeIndex >= items.length) publicSuggestState.activeIndex = items.length - 1;

  if (items.length === 0 && !query) {
    closePublicSuggestions();
    return;
  }

  portal.innerHTML = `
    <div class="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-600">
      <span class="font-semibold text-[#0B1F3A] truncate">${esc(scopeLabel)}</span>
      <span class="tabular-nums shrink-0">${items.length} saran</span>
    </div>
    ${items.length === 0 ? `
      <div class="px-3.5 py-3 text-xs text-slate-600">
        Tidak ditemukan saran untuk "<span class="font-semibold text-[#0B1F3A]">${esc(query)}</span>".
      </div>
    ` : `
      <div class="divide-y divide-slate-100 max-h-[min(18rem,52dvh)] overflow-y-auto overscroll-contain">
        ${items.map((item, idx) => {
          const isActive = idx === publicSuggestState.activeIndex;
          return `
            <button
              type="button"
              role="option"
              aria-selected="${isActive ? "true" : "false"}"
              data-pub-suggest-idx="${idx}"
              class="w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 ${isActive ? "bg-slate-100" : "hover:bg-slate-50"}"
            >
              <div class="min-w-0">
                <div class="text-sm font-medium text-[#0B1F3A] truncate">${highlightSmartMatch(item.title, query, esc)}</div>
                ${item.subtitle ? `<div class="mt-0.5 text-xs text-slate-500 truncate">${highlightSmartMatch(item.subtitle, query, esc)}</div>` : ""}
              </div>
              ${item.badge ? `<span class="shrink-0 px-2 py-0.5 rounded text-[11px] font-medium border bg-slate-100 text-slate-700 border-slate-200">${esc(item.badge)}</span>` : ""}
            </button>
          `;
        }).join("")}
      </div>
    `}
  `;

  portal.classList.remove("hidden");
  backdrop?.classList.remove("hidden");
  inputEl.parentElement?.classList.add("relative", "z-[46]");
  inputEl.setAttribute("aria-expanded", "true");
  lockPublicScroll("search-suggest");
  positionPublicSuggestionPortal(inputEl);

  portal.querySelectorAll("[data-pub-suggest-idx]").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      const idx = Number(btn.getAttribute("data-pub-suggest-idx"));
      selectPublicSuggestion(publicSuggestState.items[idx]);
    });
  });
}

function handlePublicSuggestKeydown(e, inputEl, onClear) {
  const isOpen = publicSuggestState.inputId === inputEl.id && !document.getElementById("public-search-portal")?.classList.contains("hidden");
  const count = publicSuggestState.items.length;
  if (e.key === "ArrowDown" && isOpen && count > 0) {
    e.preventDefault();
    publicSuggestState.activeIndex = (publicSuggestState.activeIndex + 1) % count;
    renderPublicSuggestions(inputEl, { keepActiveIndex: true });
    document.querySelector(`[data-pub-suggest-idx="${publicSuggestState.activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
    return true;
  }
  if (e.key === "ArrowUp" && isOpen && count > 0) {
    e.preventDefault();
    publicSuggestState.activeIndex = publicSuggestState.activeIndex <= 0 ? count - 1 : publicSuggestState.activeIndex - 1;
    renderPublicSuggestions(inputEl, { keepActiveIndex: true });
    document.querySelector(`[data-pub-suggest-idx="${publicSuggestState.activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
    return true;
  }
  if (e.key === "Enter" && isOpen) {
    if (publicSuggestState.activeIndex >= 0 && count > 0) {
      e.preventDefault();
      selectPublicSuggestion(publicSuggestState.items[publicSuggestState.activeIndex]);
      return true;
    }
    closePublicSuggestions();
    return false;
  }
  if (e.key === "Escape") {
    if (isOpen) {
      e.preventDefault();
      closePublicSuggestions();
      return true;
    }
    if (String(inputEl.value || "").trim()) {
      e.preventDefault();
      onClear?.();
      return true;
    }
    inputEl.blur();
    return true;
  }
  return false;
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
      suppressNextPublicFocusSuggest = true;
      el.focus({ preventScroll: true });
      suppressNextPublicFocusSuggest = false;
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
