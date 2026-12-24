import {
  STAGE_STYLES,
  icon,
  esc,
  formatDateShort,
  renderCategoryBadge,
  renderStageBadge
} from "./utils.js";
import { scoreSmartMatch, filterAndRankByQuery, highlightSmartMatch } from "./fuzzy.js";
import { DEWAN_REF_CONFIG } from "./views/dewan.js";

export function createSearchController(ctx) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const openDetailPage = (...a) => ctx.openDetailPage(...a);
  const openDewanDetailPage = (...a) => ctx.openDewanDetailPage(...a);
  const lockBodyScroll = (...a) => ctx.lockBodyScroll?.(...a);
  const unlockBodyScroll = (...a) => ctx.unlockBodyScroll?.(...a);

  let activeSuggestionCtx = null;
  let globalActiveIndex = -1;
  let globalMatches = [];

  function enhanceSearchInput(inputEl, { onClear } = {}) {
    if (!inputEl || inputEl.dataset.clearEnhanced === "1") return;
    const parent = inputEl.parentElement;
    if (!parent) return;
    inputEl.dataset.clearEnhanced = "1";
    if (!parent.classList.contains("relative")) parent.classList.add("relative");
    inputEl.classList.add("pr-9");

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "hidden absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors";
    clearBtn.setAttribute("aria-label", "Hapus teks pencarian");
    clearBtn.innerHTML = icon("x", "w-3.5 h-3.5");

    const syncClearBtn = () => {
      clearBtn.classList.toggle("hidden", !String(inputEl.value || "").trim());
    };

    clearBtn.addEventListener("mousedown", (e) => {
      e.preventDefault();
    });
    clearBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      inputEl.value = "";
      syncClearBtn();
      closeSearchSuggestions();
      if (typeof onClear === "function") {
        onClear();
      } else {
        inputEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
      inputEl.focus({ preventScroll: true });
    });

    inputEl.addEventListener("input", syncClearBtn);
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const hasOpenPopup = activeSuggestionCtx && activeSuggestionCtx.inputEl === inputEl && !dom.searchSuggestionPortal?.classList.contains("hidden");
        if (hasOpenPopup) {
          e.preventDefault();
          closeSearchSuggestions();
        } else if (String(inputEl.value || "").trim()) {
          e.preventDefault();
          inputEl.value = "";
          syncClearBtn();
          if (typeof onClear === "function") {
            onClear();
          } else {
            inputEl.dispatchEvent(new Event("input", { bubbles: true }));
          }
        } else {
          inputEl.blur();
        }
      }
    });

    parent.appendChild(clearBtn);
    syncClearBtn();
  }

  function highlightMatch(text, query) {
    return highlightSmartMatch(text, query, esc);
  }

  function closeSearchSuggestions() {
    if (activeSuggestionCtx?.inputEl) {
      activeSuggestionCtx.inputEl.setAttribute("aria-expanded", "false");
      activeSuggestionCtx.inputEl.parentElement?.classList.remove("z-[38]");
    }
    if (dom.searchSuggestionPortal) {
      dom.searchSuggestionPortal.classList.add("hidden");
      dom.searchSuggestionPortal.innerHTML = "";
    }
    dom.searchSuggestBackdrop?.classList.add("hidden");
    unlockBodyScroll("search-suggest");
    activeSuggestionCtx = null;
  }

  function positionSearchSuggestionPortal(inputEl) {
    const portal = dom.searchSuggestionPortal;
    if (!portal || !inputEl || portal.classList.contains("hidden")) return;
    const rect = inputEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      closeSearchSuggestions();
      return;
    }
    const maxW = Math.max(240, window.innerWidth - 16);
    const width = Math.min(Math.max(rect.width, 280), maxW);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    portal.style.width = `${Math.round(width)}px`;
    portal.style.left = `${Math.round(left)}px`;

    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    if (spaceBelow < 220 && spaceAbove > spaceBelow) {
      portal.style.top = "auto";
      portal.style.bottom = `${Math.round(window.innerHeight - rect.top + 6)}px`;
    } else {
      portal.style.bottom = "auto";
      portal.style.top = `${Math.round(rect.bottom + 6)}px`;
    }
  }

  function renderSearchSuggestionPortal() {
    const ctx = activeSuggestionCtx;
    const portal = dom.searchSuggestionPortal;
    if (!ctx || !portal) return;

    const query = String(ctx.inputEl.value || "").trim();
    const items = ctx.getSuggestions(query) || [];
    ctx.items = items;
    if (ctx.activeIndex >= items.length) ctx.activeIndex = items.length - 1;

    if (items.length === 0 && !query) {
      closeSearchSuggestions();
      return;
    }

    portal.innerHTML = `
      <div class="px-3.5 py-2 bg-slate-100 border-b border-slate-300 flex items-center justify-between gap-2 text-xs text-slate-600">
        <span class="font-semibold text-parliament-900 truncate">${esc(ctx.scopeLabel)}</span>
        <span class="tabular-nums shrink-0">${items.length} saran</span>
      </div>
      ${items.length === 0 ? `
        <div class="px-3.5 py-3 text-xs text-slate-600">
          Tidak ada saran di ${esc(ctx.scopeLabel.toLowerCase())} untuk "<span class="font-semibold text-parliament-900">${esc(query)}</span>".
        </div>
      ` : `
        <div class="divide-y divide-slate-100 max-h-[min(17rem,50dvh)] overflow-y-auto overscroll-contain">
          ${items.map((item, idx) => {
            const isActive = idx === ctx.activeIndex;
            return `
              <button
                type="button"
                role="option"
                aria-selected="${isActive ? "true" : "false"}"
                data-suggestion-idx="${idx}"
                class="w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 ${isActive ? "bg-parliament-50" : "hover:bg-slate-50"}"
              >
                <div class="min-w-0">
                  <div class="text-sm font-medium text-parliament-900 truncate">${highlightMatch(item.title, query)}</div>
                  ${item.subtitle ? `<div class="mt-0.5 text-xs text-slate-600 truncate">${highlightMatch(item.subtitle, query)}</div>` : ""}
                </div>
                ${item.badge ? `<span class="shrink-0 px-2 py-0.5 rounded-full text-xs font-medium border bg-slate-100 text-slate-700 border-slate-200">${esc(item.badge)}</span>` : ""}
              </button>
            `;
          }).join("")}
        </div>
      `}
    `;

    portal.classList.remove("hidden");
    dom.searchSuggestBackdrop?.classList.remove("hidden");
    ctx.inputEl.parentElement?.classList.add("relative", "z-[38]");
    ctx.inputEl.setAttribute("aria-expanded", "true");
    lockBodyScroll("search-suggest");
    positionSearchSuggestionPortal(ctx.inputEl);

    portal.querySelectorAll("[data-suggestion-idx]").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const idx = Number(btn.getAttribute("data-suggestion-idx"));
        const chosen = ctx.items[idx];
        if (!chosen) return;
        ctx.inputEl.value = chosen.value;
        closeSearchSuggestions();
        ctx.onSelect(chosen);
      });
    });
  }

  function attachSearchSuggestions(inputEl, { scopeLabel, getSuggestions, onSelect }) {
    if (!inputEl) return;
    inputEl.setAttribute("autocomplete", "off");
    inputEl.setAttribute("aria-autocomplete", "list");
    inputEl.setAttribute("aria-expanded", "false");
    enhanceSearchInput(inputEl);

    const openForInput = () => {
      activeSuggestionCtx = {
        inputEl,
        scopeLabel,
        getSuggestions,
        onSelect,
        items: [],
        activeIndex: -1
      };
      renderSearchSuggestionPortal();
    };

    inputEl.addEventListener("focus", openForInput);
    inputEl.addEventListener("click", () => {
      if (dom.searchSuggestionPortal?.classList.contains("hidden")) {
        openForInput();
      }
    });
    inputEl.addEventListener("input", () => {
      if (!activeSuggestionCtx || activeSuggestionCtx.inputEl !== inputEl) {
        openForInput();
      } else {
        activeSuggestionCtx.activeIndex = -1;
        renderSearchSuggestionPortal();
      }
    });

    inputEl.addEventListener("keydown", (e) => {
      if (!activeSuggestionCtx || activeSuggestionCtx.inputEl !== inputEl) return;
      const count = activeSuggestionCtx.items.length;
      if (e.key === "ArrowDown") {
        if (count === 0) return;
        e.preventDefault();
        activeSuggestionCtx.activeIndex = (activeSuggestionCtx.activeIndex + 1) % count;
        renderSearchSuggestionPortal();
        dom.searchSuggestionPortal?.querySelector(`[data-suggestion-idx="${activeSuggestionCtx.activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "ArrowUp") {
        if (count === 0) return;
        e.preventDefault();
        activeSuggestionCtx.activeIndex = activeSuggestionCtx.activeIndex <= 0 ? count - 1 : activeSuggestionCtx.activeIndex - 1;
        renderSearchSuggestionPortal();
        dom.searchSuggestionPortal?.querySelector(`[data-suggestion-idx="${activeSuggestionCtx.activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        if (activeSuggestionCtx.activeIndex >= 0 && count > 0) {
          e.preventDefault();
          const chosen = activeSuggestionCtx.items[activeSuggestionCtx.activeIndex];
          if (chosen) {
            inputEl.value = chosen.value;
            inputEl.dispatchEvent(new Event("input", { bubbles: true }));
            closeSearchSuggestions();
            onSelect(chosen);
          }
        } else {
          closeSearchSuggestions();
        }
      }
    });

    inputEl.addEventListener("blur", () => {
      setTimeout(() => {
        if (activeSuggestionCtx && activeSuggestionCtx.inputEl === inputEl) {
          closeSearchSuggestions();
        }
      }, 140);
    });
  }

  function rankSuggestions(list, query, limit = 8) {
    const q = String(query || "").trim();
    const seen = new Set();
    const unique = [];
    list.forEach((item) => {
      const key = `${item.badge || ""}::${String(item.value || "").toLowerCase()}`;
      if (!item.value || seen.has(key)) return;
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

  function buildJadwalSuggestions(query, { onlyPublished = false } = {}) {
    const source = onlyPublished ? store.getPublishedItems() : store.getItems();
    const candidates = [];
    source.forEach((it) => {
      candidates.push({
        value: it.judul,
        title: it.judul,
        subtitle: `${formatDateShort(it.tanggal)} · ${it.waktu} WIB · ${it.lokasi} · ${it.pic}`,
        badge: it.status
      });
    });
    const uniqueCats = new Set();
    const uniqueLocs = new Set();
    const uniquePics = new Set();
    source.forEach((it) => {
      if (it.kategori && !uniqueCats.has(it.kategori)) {
        uniqueCats.add(it.kategori);
        candidates.push({ value: it.kategori, title: it.kategori, subtitle: "Filter berdasarkan kategori kegiatan", badge: "Kategori" });
      }
      if (it.lokasi && !uniqueLocs.has(it.lokasi)) {
        uniqueLocs.add(it.lokasi);
        candidates.push({ value: it.lokasi, title: it.lokasi, subtitle: "Filter berdasarkan lokasi kegiatan", badge: "Lokasi" });
      }
      if (it.pic && !uniquePics.has(it.pic)) {
        uniquePics.add(it.pic);
        candidates.push({ value: it.pic, title: it.pic, subtitle: "Filter berdasarkan tim peliput (PIC)", badge: "PIC" });
      }
    });
    return rankSuggestions(candidates, query, 8);
  }

  function buildPeliputSuggestions(query) {
    const candidates = store.getPeliput().map((p) => ({
      value: p.nama,
      title: p.nama,
      subtitle: `${p.peran || "Tim Humas"}${p.noWa ? ` · ${p.noWa}` : ""}`,
      badge: "Peliput"
    }));
    return rankSuggestions(candidates, query, 8);
  }

  function buildDewanAbsensiSuggestions(query, jadwalId) {
    const rows = store.getAbsensiByJadwal(jadwalId);
    const candidates = [];
    rows.forEach((r) => {
      candidates.push({
        value: r.nama,
        title: r.nama,
        subtitle: `${r.jabatan} · ${r.komisi} · ${r.fraksi} · ${r.dapil}`,
        badge: r.status
      });
    });
    const seenMeta = new Set();
    rows.forEach((r) => {
      [
        { val: r.fraksi, badge: "Fraksi" },
        { val: r.komisi, badge: "Komisi" },
        { val: r.dapil, badge: "Dapil" }
      ].forEach(({ val, badge }) => {
        if (val && val !== "-" && !seenMeta.has(`${badge}:${val}`)) {
          seenMeta.add(`${badge}:${val}`);
          candidates.push({ value: val, title: val, subtitle: `Anggota rapat dari ${val}`, badge });
        }
      });
    });
    return rankSuggestions(candidates, query, 8);
  }

  function buildDewanMasterSuggestions(query) {
    const list = store.getDewan();
    const candidates = [];
    list.forEach((d) => {
      candidates.push({
        value: d.nama,
        title: d.nama,
        subtitle: `${d.jabatan} · ${d.komisi} · ${d.fraksi} · ${d.dapil}`,
        badge: d.komisi
      });
    });
    const opts = store.getDewanFilterOptions();
    opts.fraksi.forEach((f) => candidates.push({ value: f, title: f, subtitle: "Tampilkan anggota fraksi ini", badge: "Fraksi" }));
    opts.komisi.forEach((k) => candidates.push({ value: k, title: k, subtitle: "Tampilkan anggota komisi ini", badge: "Komisi" }));
    opts.dapil.forEach((dp) => candidates.push({ value: dp, title: dp, subtitle: "Tampilkan anggota dapil ini", badge: "Dapil" }));
    opts.jabatan.forEach((jb) => candidates.push({ value: jb, title: jb, subtitle: "Tampilkan anggota jabatan ini", badge: "Jabatan" }));
    return rankSuggestions(candidates, query, 8);
  }

  function buildDewanReferensiSuggestions(query) {
    const candidates = [];
    DEWAN_REF_CONFIG.forEach((cfg) => {
      store.getDewanMeta(cfg.type).forEach((entry) => {
        candidates.push({
          value: entry.nama,
          title: entry.nama,
          subtitle: `${cfg.title} · dipakai ${entry.count} anggota`,
          badge: cfg.label
        });
      });
    });
    return rankSuggestions(candidates, query, 8);
  }

  function isGlobalSearchOpen() {
    return Boolean(dom.globalSearchPopover && !dom.globalSearchPopover.classList.contains("hidden"));
  }

  function closeGlobalSearchPopover() {
    globalActiveIndex = -1;
    globalMatches = [];
    dom.globalSearchPopover?.classList.add("hidden");
    if (dom.globalSearchPopover) dom.globalSearchPopover.innerHTML = "";
    dom.globalSearchBackdrop?.classList.add("hidden");
    unlockBodyScroll("global-search");
  }

  function updateGlobalSearchHighlight() {
    const items = dom.globalSearchPopover?.querySelectorAll("[data-global-idx]");
    if (!items) return;
    items.forEach((btn) => {
      const idx = Number(btn.getAttribute("data-global-idx"));
      const active = idx === globalActiveIndex;
      btn.classList.toggle("bg-parliament-50", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
      if (active) btn.scrollIntoView({ block: "nearest" });
    });
  }

  function handleGlobalSearchKeydown(e) {
    if (!isGlobalSearchOpen()) {
      if (e.key === "Escape") {
        dom.globalSearch?.blur();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      closeGlobalSearchPopover();
      dom.globalSearch?.blur();
      return;
    }
    if (e.key === "ArrowDown") {
      if (globalMatches.length === 0) return;
      e.preventDefault();
      globalActiveIndex = (globalActiveIndex + 1) % globalMatches.length;
      updateGlobalSearchHighlight();
      return;
    }
    if (e.key === "ArrowUp") {
      if (globalMatches.length === 0) return;
      e.preventDefault();
      globalActiveIndex = globalActiveIndex <= 0 ? globalMatches.length - 1 : globalActiveIndex - 1;
      updateGlobalSearchHighlight();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (globalActiveIndex >= 0 && globalMatches[globalActiveIndex]) {
        const chosen = globalMatches[globalActiveIndex];
        closeGlobalSearchPopover();
        dom.globalSearch?.blur();
        if (chosen.type === "dewan") openDewanDetailPage(chosen.id, null);
        else openDetailPage(chosen.id);
      } else {
        dom.globalSearchPopover?.querySelector("#search-jump-scope")?.click();
      }
    }
  }

  function handleGlobalSearchInput(value, { forceOpen = false } = {}) {
    state.globalQuery = value;
    dom.globalSearchClear?.classList.toggle("hidden", !value.trim());
    dom.globalSearchShortcut?.classList.toggle("hidden", value.trim().length > 0);
    globalActiveIndex = -1;

    const q = value.trim().toLowerCase();
    if (!q && !forceOpen) {
      closeGlobalSearchPopover();
      return;
    }

    const isDewanScope = state.globalScope === "dewan";
    const scopeTabsHtml = `
      <div class="px-3 py-2 bg-slate-100 border-b border-slate-300 flex items-center justify-between gap-2">
        <div class="inline-flex rounded-lg bg-slate-200/75 p-0.5" role="tablist" aria-label="Cakupan Pencarian Cepat">
          <button
            type="button"
            data-global-scope="jadwal"
            class="px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${!isDewanScope ? "bg-white text-parliament-900 shadow-sm" : "text-slate-600 hover:text-parliament-900"}"
          >
            Jadwal Liputan
          </button>
          <button
            type="button"
            data-global-scope="dewan"
            class="px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${isDewanScope ? "bg-white text-parliament-900 shadow-sm" : "text-slate-600 hover:text-parliament-900"}"
          >
            Anggota Dewan
          </button>
        </div>
        <button type="button" id="search-jump-scope" class="text-xs font-semibold text-parliament-700 hover:underline shrink-0">
          ${isDewanScope ? "Buka Dewan" : "Buka Jadwal"}
        </button>
      </div>
    `;

    let bodyHtml = "";
    if (isDewanScope) {
      const allDewan = store.getDewan();
      const matches = (q
        ? filterAndRankByQuery(allDewan, value.trim(), (d) => ({
            primary: d.nama,
            secondary: `${d.jabatan} ${d.komisi} ${d.fraksi} ${d.dapil}`
          }))
        : allDewan
      ).slice(0, 6);
      globalMatches = matches.map((d) => ({ type: "dewan", id: d.id }));

      if (matches.length === 0) {
        bodyHtml = `
          <div class="p-4 text-center text-xs text-slate-600">
            Tidak ditemukan anggota dewan untuk "<span class="font-semibold text-parliament-900">${esc(value.trim())}</span>".
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="divide-y divide-slate-100 max-h-[min(20rem,55dvh)] overflow-y-auto overscroll-contain">
            ${matches.map((d, idx) => `
              <button type="button" data-global-idx="${idx}" data-open-dewan-id="${esc(d.id)}" class="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-sm font-medium text-parliament-900 truncate">${highlightMatch(d.nama, value.trim())}</div>
                  <div class="mt-0.5 text-xs text-slate-600 truncate">${highlightMatch(`${d.jabatan} · ${d.fraksi} · ${d.dapil}`, value.trim())}</div>
                </div>
                <span class="shrink-0 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">${esc(d.komisi)}</span>
              </button>
            `).join("")}
          </div>
        `;
      }
    } else {
      const allItems = store.getItems();
      const matches = (q
        ? filterAndRankByQuery(allItems, value.trim(), (item) => ({
            primary: item.judul,
            secondary: `${item.kategori} ${item.lokasi} ${item.pic} ${item.penulis || ""} ${item.dresscode || ""} ${item.catatan}`
          }))
        : allItems
      ).slice(0, 6);
      globalMatches = matches.map((it) => ({ type: "jadwal", id: it.id }));

      if (matches.length === 0) {
        bodyHtml = `
          <div class="p-4 text-center text-xs text-slate-600">
            Tidak ditemukan jadwal liputan untuk "<span class="font-semibold text-parliament-900">${esc(value.trim())}</span>".
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="divide-y divide-slate-100 max-h-[min(20rem,55dvh)] overflow-y-auto overscroll-contain">
            ${matches.map((item, idx) => `
              <button type="button" data-global-idx="${idx}" data-open-detail="${esc(item.id)}" class="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-sm font-medium text-parliament-900 truncate">${highlightMatch(item.judul, value.trim())}</div>
                  <div class="mt-0.5 text-xs text-slate-600 truncate">${esc(formatDateShort(item.tanggal))} · ${esc(item.waktu)} WIB · ${highlightMatch(item.pic, value.trim())}</div>
                </div>
                <div class="shrink-0">${renderStageBadge(item.status)}</div>
              </button>
            `).join("")}
          </div>
        `;
      }
    }

    dom.globalSearchPopover.innerHTML = scopeTabsHtml + bodyHtml;

    dom.globalSearchPopover.querySelectorAll("[data-global-scope]").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
      });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.globalScope = btn.getAttribute("data-global-scope");
        if (dom.globalSearch) {
          dom.globalSearch.placeholder = state.globalScope === "dewan"
            ? "Cari anggota dewan, fraksi, komisi, atau dapil..."
            : "Cari jadwal liputan, agenda, lokasi, atau tim peliput...";
        }
        handleGlobalSearchInput(dom.globalSearch?.value || "", { forceOpen: true });
        dom.globalSearch?.focus({ preventScroll: true });
      });
    });

    dom.globalSearchPopover.querySelectorAll("[data-open-detail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeGlobalSearchPopover();
        openDetailPage(btn.getAttribute("data-open-detail"));
      });
    });

    dom.globalSearchPopover.querySelectorAll("[data-open-dewan-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dewanId = btn.getAttribute("data-open-dewan-id") || "";
        closeGlobalSearchPopover();
        if (dewanId) openDewanDetailPage(dewanId, null);
      });
    });

    dom.globalSearchPopover.querySelector("#search-jump-scope")?.addEventListener("click", () => {
      if (isDewanScope) {
        state.dewan.tab = "master";
        state.dewan.masterSearch = value;
        closeGlobalSearchPopover();
        navigate("dewan");
      } else {
        state.jadwal.search = value;
        state.jadwal.page = 1;
        closeGlobalSearchPopover();
        navigate("jadwal");
      }
    });

    dom.globalSearchPopover.classList.remove("hidden");
    dom.globalSearchBackdrop?.classList.remove("hidden");
    lockBodyScroll("global-search");
  }

  return {
    getActiveSuggestionInput: () => activeSuggestionCtx?.inputEl || null,
    hasActiveSuggestion: () => Boolean(activeSuggestionCtx),
    repositionActiveSuggestion: () => {
      if (activeSuggestionCtx) positionSearchSuggestionPortal(activeSuggestionCtx.inputEl);
    },
    enhanceSearchInput,
    closeSearchSuggestions,
    positionSearchSuggestionPortal,
    attachSearchSuggestions,
    buildJadwalSuggestions,
    buildPeliputSuggestions,
    buildDewanAbsensiSuggestions,
    buildDewanMasterSuggestions,
    buildDewanReferensiSuggestions,
    isGlobalSearchOpen,
    closeGlobalSearchPopover,
    handleGlobalSearchInput,
    handleGlobalSearchKeydown
  };
}
