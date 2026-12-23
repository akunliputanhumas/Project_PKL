import { APP_CONFIG } from "./config.js";
import { sanitizeRichHtml, htmlToPlainText } from "./sanitize.js";
import {
  OFFICIAL_NEWS_CATEGORIES,
  ID_DAYS,
  ID_MONTHS,
  ID_MONTHS_SHORT,
  CATEGORY_COLORS,
  ATTENDANCE_BADGE
} from "./constants.js";

export function getTodayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHttpUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {}
  return "";
}

export function safeHttpsUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return parsed.href;
  } catch {}
  return "";
}

export function parseISODate(iso) {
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

export function formatDateLong(iso) {
  const dt = parseISODate(iso);
  if (!dt) return iso ? String(iso) : "—";
  return `${ID_DAYS[dt.getDay()]}, ${dt.getDate()} ${ID_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatDateShort(iso) {
  const dt = parseISODate(iso);
  if (!dt) return iso ? String(iso) : "—";
  return `${dt.getDate()} ${ID_MONTHS_SHORT[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatTimeWib(timeStr) {
  const t = String(timeStr || "").trim();
  if (!t) return "—";
  return /^\d{1,2}:\d{2}/.test(t) ? `${t.slice(0, 5)} WIB` : t;
}

export function formatCheckedIn(val) {
  const raw = String(val || "").trim();
  if (!raw) return "";
  const timeMatch = raw.match(/(\d{2}:\d{2})/);
  if (timeMatch) return `${timeMatch[1]} WIB`;
  return raw;
}

export function getInitials(name) {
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

export function getCategoryStyle(category) {
  const key = String(category || "").trim();
  return CATEGORY_COLORS[key] || CATEGORY_COLORS.Default;
}

export function renderCategoryPill(category) {
  const label = String(category || "Umum").trim() || "Umum";
  const c = getCategoryStyle(label);
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border" style="background:${c.bg};color:${c.text};border-color:${c.border};">${esc(label)}</span>`;
}

export function renderEditorialKicker(category) {
  const label = String(category || "Berita DPRD").trim() || "Berita DPRD";
  return `<span class="inline-flex items-center text-[10.5px] font-extrabold uppercase tracking-[0.11em] text-red-700">${esc(label)}</span>`;
}

export function renderSolidRubricTag(category) {
  const label = String(category || "Berita DPRD").trim() || "Berita DPRD";
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-[2px] bg-red-700 text-white text-[10px] font-bold uppercase tracking-[0.12em]">${esc(label)}</span>`;
}

export function isPresentStatus(status) {
  return String(status || "").trim() === "Hadir";
}

export function getPublicPresenceLabel(status) {
  return isPresentStatus(status) ? "Hadir" : "Tidak Hadir";
}

export function renderAttendanceBadge(status) {
  const key = getPublicPresenceLabel(status);
  const b = ATTENDANCE_BADGE[key];
  return `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0" style="background:${b.bg};color:${b.text};border-color:${b.border};"><span class="w-1.5 h-1.5 rounded-full" style="background:${b.dot};"></span>${esc(key)}</span>`;
}

export function getNewsCategoryList(allNews, remoteRefCats = []) {
  const seen = new Map();
  const add = (val) => {
    const clean = String(val || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) seen.set(key, clean);
  };
  const remoteCats = Array.isArray(remoteRefCats) && remoteRefCats.length > 0
    ? remoteRefCats
    : OFFICIAL_NEWS_CATEGORIES;
  remoteCats.forEach(add);
  (allNews || []).forEach((n) => add(n.kategori));
  return Array.from(seen.values());
}

export function mergeReferenceOptions(remoteList, fallbackList, dynamicList) {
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

export function icon(name, cls = "w-4 h-4") {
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

export function getPublicAgendaStatus(item) {
  return String(item?.tanggal || "").trim() === getTodayISO() ? "Hari Ini" : "Mendatang";
}

export function buildArticleExcerpt(item) {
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

export function buildArticleBodyHtml(item) {
  const rich = sanitizeRichHtml(item.isiBeritaHtml || "");
  if (rich) return rich;
  return `<p>${esc(buildArticleExcerpt(item))}</p>`;
}

export function getPenulisLabel(item) {
  return String(item.penulis || "Tim Redaksi Humas").trim();
}

export function getEditorLabel(item) {
  return String(item.editor || "Redaksi Humas").trim();
}

export function getPublisherLabel(item) {
  return String(item.publisher || APP_CONFIG.APP.defaultPublisher).trim();
}

export function estimateReadMinutes(item) {
  const txt = htmlToPlainText(item.isiBeritaHtml || "") || String(item.ringkasan || "");
  const words = txt.split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.ceil(words / 110));
}

export function trackPublicArticleView(slug) {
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


export function formatWibClockNow() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss} WIB`;
}

export function isLocalOrigin() {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(window.location.origin);
}

export function getArticleShareUrl(articleId) {
  if (!isLocalOrigin()) {
    return `${window.location.origin}/berita/${encodeURIComponent(articleId)}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#berita/${encodeURIComponent(articleId)}`;
}


export function downloadPublicCalendarIcs(item) {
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


export function getDewanJabatanRank(member) {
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

export function compareDewanByJabatan(a, b) {
  const ra = getDewanJabatanRank(a);
  const rb = getDewanJabatanRank(b);
  if (ra !== rb) return ra - rb;
  return String(a?.nama || "").localeCompare(String(b?.nama || ""), "id");
}

export function parseKomisiParts(rawKomisi) {
  const label = String(rawKomisi || "").trim() || "Lainnya";
  const m = label.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  if (m) return { full: label, title: m[1].trim(), subtitle: m[2].trim() };
  return { full: label, title: label, subtitle: "" };
}

export function getKomisiSortRank(rawKomisi) {
  const s = String(rawKomisi || "").toLowerCase();
  if (s.includes("pimpinan")) return 0;
  if (/\bkomisi\s*i\b/.test(s) && !/\bkomisi\s*i[iv]/.test(s)) return 1;
  if (/\bkomisi\s*ii\b/.test(s) && !/\bkomisi\s*iii\b/.test(s)) return 2;
  if (/\bkomisi\s*iii\b/.test(s)) return 3;
  if (/\bkomisi\s*iv\b/.test(s)) return 4;
  return 9;
}

export function groupRowsByKomisi(rows) {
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

