import { APP_CONFIG } from "./config.js";

export const CATEGORY_PALETTE = [
  {
    dot: "#1B4F8A",
    bar: "#1B4F8A",
    badgeClass: "bg-[#E6F0FA] text-[#0E3A63] border-[#B4D0EA]",
    chipClass: "bg-[#F2F7FC] hover:bg-[#E6F0FA] border-[#BDD6EE] text-slate-900"
  },
  {
    dot: "#15803D",
    bar: "#15803D",
    badgeClass: "bg-[#E6F7EC] text-[#14532D] border-[#A7DFB9]",
    chipClass: "bg-[#F1FAF4] hover:bg-[#E4F5EA] border-[#B3E3C3] text-slate-900"
  },
  {
    dot: "#B45309",
    bar: "#B45309",
    badgeClass: "bg-[#FEF3DC] text-[#78350F] border-[#EBC988]",
    chipClass: "bg-[#FFF9EB] hover:bg-[#FEF1D4] border-[#EDD09A] text-slate-900"
  },
  {
    dot: "#5B3E96",
    bar: "#5B3E96",
    badgeClass: "bg-[#EFEBF9] text-[#3E2B6B] border-[#C9BCE8]",
    chipClass: "bg-[#F6F3FC] hover:bg-[#ECE6F8] border-[#D1C6EC] text-slate-900"
  },
  {
    dot: "#0F766E",
    bar: "#0F766E",
    badgeClass: "bg-[#E5F6F4] text-[#115E59] border-[#A4DCD5]",
    chipClass: "bg-[#F0FAF9] hover:bg-[#E2F4F2] border-[#B0E1DB] text-slate-900"
  },
  {
    dot: "#9F1239",
    bar: "#9F1239",
    badgeClass: "bg-[#FCE8EE] text-[#881337] border-[#EAB8C7]",
    chipClass: "bg-[#FDF2F5] hover:bg-[#FAE4EB] border-[#EDBFD0] text-slate-900"
  }
];

const KNOWN_CATEGORY_INDEX = {
  paripurna: 0,
  "rapat paripurna": 0,
  "komisi i": 4,
  "komisi ii": 1,
  "komisi iii": 2,
  "komisi iv": 3,
  bamus: 0,
  banggar: 3,
  kunjungan: 2,
  "kunjungan kerja": 2,
  umum: 5
};

export function getCategoryStyle(kategori) {
  const key = String(kategori || "").trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(KNOWN_CATEGORY_INDEX, key)) {
    return CATEGORY_PALETTE[KNOWN_CATEGORY_INDEX[key]];
  }
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) % 997;
  }
  return CATEGORY_PALETTE[hash % CATEGORY_PALETTE.length];
}

export const STAGE_STYLES = {
  Terjadwal: {
    dot: "#475569",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    hint: "Agenda terjadwal, siap dipublikasikan"
  },
  Publikasi: {
    dot: "#15803D",
    badgeClass: "bg-[#E6F7EC] text-[#14532D] border-[#A7DFB9]",
    hint: "Tayang di portal publik & arsip"
  }
};

export const ABSENSI_BADGE_STYLES = {
  Hadir: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Izin: "bg-amber-50 text-amber-800 border-amber-200",
  Sakit: "bg-sky-50 text-sky-800 border-sky-200",
  "Belum Hadir": "bg-slate-100 text-slate-700 border-slate-300"
};

export const ICONS = {
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  mapPin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
  externalLink: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  kanban: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
  activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
  logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  alertTriangle: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  qrCode: '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
  tv: '<rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'
};

export function icon(name, cls = "w-4 h-4") {
  const body = ICONS[name] || "";
  return `<svg viewBox="0 0 24 24" class="${cls} shrink-0" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeUrl(url) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export const DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];
export const MONTHS_SHORT_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
];

export function parseISODate(dateStr) {
  if (!dateStr) return new Date();
  const parts = String(dateStr).split("T")[0].split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date(dateStr);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function formatDateFull(dateStr) {
  const d = parseISODate(dateStr);
  return `${DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateShort(dateStr) {
  const d = parseISODate(dateStr);
  return `${d.getDate()} ${MONTHS_SHORT_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatPublishedDate(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return formatDateShort(isoStr);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${MONTHS_SHORT_ID[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`;
}

export function formatWeekRange(mondayDate, addDaysFn) {
  const sunday = addDaysFn(mondayDate, 6);
  const sameMonth = mondayDate.getMonth() === sunday.getMonth();
  const sameYear = mondayDate.getFullYear() === sunday.getFullYear();
  if (sameMonth && sameYear) {
    return `${mondayDate.getDate()} – ${sunday.getDate()} ${MONTHS_ID[sunday.getMonth()]} ${sunday.getFullYear()}`;
  }
  if (sameYear) {
    return `${mondayDate.getDate()} ${MONTHS_SHORT_ID[mondayDate.getMonth()]} – ${sunday.getDate()} ${MONTHS_SHORT_ID[sunday.getMonth()]} ${sunday.getFullYear()}`;
  }
  return `${mondayDate.getDate()} ${MONTHS_SHORT_ID[mondayDate.getMonth()]} ${mondayDate.getFullYear()} – ${sunday.getDate()} ${MONTHS_SHORT_ID[sunday.getMonth()]} ${sunday.getFullYear()}`;
}

export function formatMonthKey(key) {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS_ID[(m || 1) - 1]} ${y}`;
}

export function formatCheckInTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm} WIB`;
}

export function getAvailableMonths(items) {
  const set = new Set();
  items.forEach((item) => {
    const ref = item.status === "Publikasi" ? (item.publishedAt || item.tanggal) : item.tanggal;
    const d = new Date(ref);
    if (!Number.isNaN(d.getTime())) {
      set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
  });
  return Array.from(set).sort().reverse();
}

export function renderCategoryBadge(kategori) {
  const style = getCategoryStyle(kategori);
  return `<span class="inline-flex items-center px-2 py-0.5 rounded text-[11.5px] font-medium border ${style.badgeClass} whitespace-nowrap">${esc(kategori)}</span>`;
}

export function renderStageBadge(status) {
  const style = STAGE_STYLES[status] || STAGE_STYLES.Terjadwal;
  return `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11.5px] font-medium border ${style.badgeClass} whitespace-nowrap">
    <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color:${style.dot}" aria-hidden="true"></span>
    ${esc(status)}
  </span>`;
}

export const PELIPUT_STATUS_STYLES = {
  SIAP: "bg-emerald-50 text-emerald-800 border-emerald-200",
  OTW: "bg-sky-50 text-sky-800 border-sky-200",
  SELESAI: "bg-parliament-50 text-parliament-900 border-[#B9CEE9]",
  KENDALA: "bg-red-50 text-red-800 border-red-200"
};

export function renderPeliputStatusBadge(status) {
  const key = String(status || "").trim().toUpperCase();
  const cls = PELIPUT_STATUS_STYLES[key];
  if (!cls) return "";
  return `<span class="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-semibold border ${cls} whitespace-nowrap">Peliput: ${esc(key)}</span>`;
}

export function renderInfoHint(tipText, label = "Penjelasan fitur") {
  const clean = String(tipText || "").trim();
  if (!clean) return "";
  return `<button type="button" data-tip="${esc(clean)}" data-tip-tap aria-label="${esc(label)}" class="info-hint-btn">?</button>`;
}

export function ensureValidCategoryFilter(currentValue, categories) {
  if (currentValue === "Semua") return "Semua";
  const match = categories.find((c) => c.toLowerCase() === String(currentValue).toLowerCase());
  return match || "Semua";
}

export function paginateRows(rows, page, pageSize) {
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(total, startIdx + pageSize);
  return {
    slice: rows.slice(startIdx, endIdx),
    page: safePage,
    totalPages,
    total,
    startNum: total === 0 ? 0 : startIdx + 1,
    endNum: endIdx
  };
}

export function renderPaginationFooter({ page, totalPages, total, startNum, endNum, pageSize, prefix }) {
  if (total === 0) return "";
  return `
    <div class="px-4 py-3 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
      <div class="flex flex-wrap items-center gap-3">
        <span class="tabular-nums">Menampilkan <strong class="text-parliament-900">${startNum}–${endNum}</strong> dari <strong class="text-parliament-900">${total}</strong> data</span>
        <label class="inline-flex items-center gap-1.5">
          <span>Per halaman:</span>
          <select id="${prefix}-page-size" class="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-parliament-900 focus:border-parliament-700 focus:outline-none">
            ${[10, 25, 50].map((sz) => `<option value="${sz}" ${pageSize === sz ? "selected" : ""}>${sz}</option>`).join("")}
          </select>
        </label>
      </div>
      <div class="flex items-center gap-1.5">
        <button type="button" id="${prefix}-prev-page" class="page-btn" ${page <= 1 ? "disabled" : ""} aria-label="Halaman sebelumnya">
          ${icon("chevronLeft", "w-3.5 h-3.5")}
          <span class="hidden sm:inline ml-1">Sebelumnya</span>
        </button>
        <span class="px-2.5 py-1 font-semibold text-parliament-900 tabular-nums">Hal ${page} / ${totalPages}</span>
        <button type="button" id="${prefix}-next-page" class="page-btn" ${page >= totalPages ? "disabled" : ""} aria-label="Halaman berikutnya">
          <span class="hidden sm:inline mr-1">Berikutnya</span>
          ${icon("chevronRight", "w-3.5 h-3.5")}
        </button>
      </div>
    </div>
  `;
}

export function getInitials(name) {
  const clean = String(name || "")
    .replace(/^(H\.|Hj\.|Drs\.|Ir\.|dr\.|Dr\.|Prof\.)\s+/gi, "")
    .replace(/,.*$/g, "")
    .trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function computeInitials(name) {
  const words = String(name || "HD").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(name || "HD").slice(0, 2).toUpperCase();
}

export function normalizeIndoPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function buildWhatsAppMessage(item) {
  const lines = [
    "INFO PENUGASAN LIPUTAN - HUMAS DPRD",
    "",
    `Kegiatan     : ${item.judul}`,
    `Kategori     : ${item.kategori}`,
    `Hari/Tanggal : ${formatDateFull(item.tanggal)}`,
    `Waktu        : ${item.waktu} WIB`,
    `Lokasi       : ${item.lokasi}`,
    `Tim Peliput  : ${item.pic}`,
    ...(item.dresscode ? [`Dresscode    : ${item.dresscode}`] : []),
    `Tahap        : ${item.status}`
  ];
  if (item.catatan) {
    lines.push(`Catatan      : ${item.catatan}`);
  }
  lines.push(
    "",
    "Mohon konfirmasi kesiapan tim liputan. Terima kasih.",
    "Divisi Humas DPRD"
  );
  return lines.join("\n");
}

export function buildPublicArticleUrl(articleId, customPortalUrl = "") {
  const cleanId = encodeURIComponent(String(articleId || "").trim());
  const configured = String(customPortalUrl || APP_CONFIG.APP?.publicPortalUrl || "").trim().replace(/\/+$/g, "");
  if (configured) {
    return `${configured}/berita/${cleanId}`;
  }
  if (typeof window !== "undefined") {
    const { protocol, hostname, port } = window.location;
    if (hostname === "127.0.0.1" || hostname === "localhost") {
      const publicPort = port === "5173" ? "5174" : "4174";
      return `${protocol}//${hostname}:${publicPort}/#berita/${cleanId}`;
    }
    return `${window.location.origin}/berita/${cleanId}`;
  }
  return `#berita/${cleanId}`;
}

export async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

function parseMinutes(hhmm) {
  const m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function downloadCalendarIcs({ id, judul, kategori, tanggal, waktu, lokasi, catatan = "", dresscode = "" }) {
  const mDate = String(tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!mDate) return false;
  const mTime = String(waktu || "09:00").match(/^(\d{1,2}):(\d{2})/);
  const hh = Number(mTime ? mTime[1] : 9);
  const mm = Number(mTime ? mTime[2] : 0);
  const start = new Date(Number(mDate[1]), Number(mDate[2]) - 1, Number(mDate[3]), hh, mm, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  const fmtLocal = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const escIcs = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const descParts = [
    kategori ? `Rubrik: ${kategori}` : "",
    dresscode ? `Dresscode: ${dresscode}` : "",
    catatan ? catatan.slice(0, 600) : "Agenda Resmi Sekretariat DPRD Kabupaten Brebes"
  ].filter(Boolean);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sekretariat DPRD Kabupaten Brebes//Humas//ID",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${escIcs(id || `agenda-${Date.now()}`)}@dprd-brebes`,
    `DTSTAMP:${fmtLocal(new Date())}`,
    `DTSTART;TZID=Asia/Jakarta:${fmtLocal(start)}`,
    `DTEND;TZID=Asia/Jakarta:${fmtLocal(end)}`,
    `SUMMARY:${escIcs(judul || "Agenda DPRD Kabupaten Brebes")}`,
    `LOCATION:${escIcs(lokasi || "Gedung DPRD Kabupaten Brebes")}`,
    `DESCRIPTION:${escIcs(descParts.join("\n"))}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `agenda-${String(id || "dprd-brebes").replace(/[^a-z0-9_-]/gi, "-")}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return true;
}

export function findScheduleConflicts(items, { tanggal, waktu, pic, excludeId = null }) {
  const cleanDate = String(tanggal || "").trim();
  const cleanPic = String(pic || "").trim().toLowerCase();
  const targetMin = parseMinutes(waktu);
  if (!cleanDate || !cleanPic || targetMin === null) return [];

  return (items || []).filter((it) => {
    if (!it || (excludeId && it.id === excludeId)) return false;
    if (String(it.tanggal || "").trim() !== cleanDate) return false;
    if (String(it.pic || "").trim().toLowerCase() !== cleanPic) return false;
    const itemMin = parseMinutes(it.waktu);
    if (itemMin === null) return false;
    return Math.abs(itemMin - targetMin) <= 120;
  });
}
