import {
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

export function isPresentStatus(status) {
  return String(status || "").trim() === "Hadir";
}

export function getPublicPresenceLabel(status) {
  return isPresentStatus(status) ? "Hadir" : "Tidak Hadir";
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

export function getPublicAgendaStatus(item) {
  const tgl = String(item?.tanggal || "").trim();
  const today = getTodayISO();
  if (tgl === today) return "Hari Ini";
  if (tgl && tgl < today) return "Selesai";
  return "Mendatang";
}

export function formatWibClockNow() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss} WIB`;
}

export function findLinkedMeetingForAgenda(agendaItem, meetings = []) {
  if (!agendaItem || !Array.isArray(meetings) || meetings.length === 0) return null;
  const byId = meetings.find((m) => m.id === agendaItem.id);
  if (byId) return byId;
  const normTitle = String(agendaItem.judul || agendaItem.judulRapat || "").trim().toLowerCase();
  const normDate = String(agendaItem.tanggal || "").trim();
  if (!normTitle) return null;
  return (
    meetings.find(
      (m) =>
        String(m.judulRapat || "").trim().toLowerCase() === normTitle &&
        (!normDate || String(m.tanggal || "").trim() === normDate)
    ) || null
  );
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
    `SUMMARY:${escIcs(item?.judul || item?.judulRapat || "Agenda DPRD Kabupaten Brebes")}`,
    `LOCATION:${escIcs(item?.lokasi || "Gedung DPRD Kabupaten Brebes")}`,
    `DESCRIPTION:${escIcs(`Agenda resmi ${item?.kategori || item?.jenisRapat || "DPRD"} Kabupaten Brebes.`)}`,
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
