import { scoreSmartMatch, highlightSmartMatch } from "./fuzzy.js";
import { stopSmoothScroll, startSmoothScroll } from "./motion.js";
import {
  esc,
  formatDateShort,
  formatTimeWib,
  getNewsCategoryList,
  compareDewanByJabatan,
  getPublicPresenceLabel,
  icon
} from "./utils.js";
import { parseKomisiParts } from "./attendance/display.js";

export function createPublicSearchController(ctx) {
  const {
    state,
    getPublishedNews,
    getUpcomingAgendas,
    getSortedMeetings,
    buildMeetingAttendanceRows,
    openArticlePage,
    openDewanDetailPage,
    openAgendaDetailPage,
    render
  } = ctx;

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
    getNewsCategoryList(allNews, state.referensi.kategori).forEach((cat) => {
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
      <span class="font-semibold text-zinc-950 truncate">${esc(scopeLabel)}</span>
      <span class="tabular-nums shrink-0">${items.length} saran</span>
    </div>
    ${items.length === 0 ? `
      <div class="px-3.5 py-3 text-xs text-slate-600">
        Tidak ditemukan saran untuk "<span class="font-semibold text-zinc-950">${esc(query)}</span>".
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
                <div class="text-sm font-medium text-zinc-950 truncate">${highlightSmartMatch(item.title, query, esc)}</div>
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


  return {
    publicSuggestState,
    getSuppressNextFocus: () => suppressNextPublicFocusSuggest,
    setSuppressNextFocus: (v) => { suppressNextPublicFocusSuggest = Boolean(v); },
    lockPublicScroll,
    unlockPublicScroll,
    positionPublicSuggestionPortal,
    closePublicSuggestions,
    renderPublicSuggestions,
    handlePublicSuggestKeydown
  };
}
