import { lucideIcon } from "../ui/icons.js";
import {
  EDITOR_FONT_OPTIONS,
  EDITOR_SIZE_OPTIONS,
  FONT_FAMILY_MAP
} from "./constants.js";
import {
  sanitizeRichHtml,
  htmlToPlainText,
  plainTextToHtml,
  countWords,
  sanitizeColor
} from "./sanitize.js";
import { buildEditorShellHtml } from "./toolbar.js";
import { bindEditorResourcePanels } from "./panels.js";

const RECENT_COLORS_KEY = "dprd_editor_recent_colors_v1";

function loadRecentColors() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_COLORS_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 8) : [];
  } catch {
    return [];
  }
}

function saveRecentColor(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return loadRecentColors();
  const next = [hex.toLowerCase(), ...loadRecentColors().filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 8);
  try { localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function createRichEditor(mountEl, {
  initialHtml = "",
  placeholder = "Mulai tulis naskah berita di sini...",
  onChange = null,
  onUploadInlineImage = null,
  dewanList = []
} = {}) {
  if (!mountEl) return null;

  let activeTextColor = "#0F2942";
  let activeHiliteColor = "#FEF08A";
  let isFocusMode = false;
  let isSourceMode = false;
  let caseCycleIdx = 0;
  let savedRange = null;

  mountEl.innerHTML = buildEditorShellHtml({ placeholder, activeTextColor, activeHiliteColor });

  const shellEl = mountEl.querySelector('[data-role="editor-shell"]');
  const sheetWrap = mountEl.querySelector('[data-role="sheet-wrap"]');
  const canvas = mountEl.querySelector('[data-role="canvas"]');
  const sourceTextarea = mountEl.querySelector('[data-role="source-textarea"]');
  const blockSelect = mountEl.querySelector('[data-role="block-style"]');
  const fontSelect = mountEl.querySelector('[data-role="font-family"]');
  const sizeSelect = mountEl.querySelector('[data-role="font-size"]');
  const lineHeightSelect = mountEl.querySelector('[data-role="line-height"]');
  const letterSpacingSelect = mountEl.querySelector('[data-role="letter-spacing"]');
  const statsReadoutEl = mountEl.querySelector('[data-role="stats-readout"]');
  const formatReadoutEl = mountEl.querySelector('[data-role="format-readout"]');
  const foreIndicator = mountEl.querySelector('[data-role="fore-indicator"]');
  const hiliteIndicator = mountEl.querySelector('[data-role="hilite-indicator"]');
  const foreMenu = mountEl.querySelector('[data-role="fore-menu"]');
  const hiliteMenu = mountEl.querySelector('[data-role="hilite-menu"]');
  const foreToggleBtn = mountEl.querySelector('[data-action="toggle-fore-menu"]');
  const hiliteToggleBtn = mountEl.querySelector('[data-action="toggle-hilite-menu"]');
  const foreCustomInput = mountEl.querySelector('[data-role="fore-custom"]');
  const hiliteCustomInput = mountEl.querySelector('[data-role="hilite-custom"]');
  const foreHexLabel = mountEl.querySelector('[data-role="fore-hex-label"]');
  const hiliteHexLabel = mountEl.querySelector('[data-role="hilite-hex-label"]');
  const recentForeWrap = mountEl.querySelector('[data-role="recent-fore-wrap"]');
  const recentForeList = mountEl.querySelector('[data-role="recent-fore-list"]');
  const focusToggleBtn = mountEl.querySelector('[data-action="toggle-focus"]');
  const focusIconEl = mountEl.querySelector('[data-role="focus-icon"]');
  const focusLabelEl = mountEl.querySelector('[data-role="focus-label"]');
  const sourceToggleBtn = mountEl.querySelector('[data-action="toggle-source"]');

  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch {}
  try { document.execCommand("styleWithCSS", false, true); } catch {}

  const setEditorMenuScrollLock = (locked) => {
    document.documentElement.classList.toggle("editor-menu-locked", Boolean(locked));
    document.body.classList.toggle("editor-menu-locked", Boolean(locked));
  };

  const clampMenuToViewport = (menuEl) => {
    if (!menuEl) return;
    menuEl.style.transform = "";
    const rect = menuEl.getBoundingClientRect();
    let dx = 0;
    if (rect.right > window.innerWidth - 12) dx = (window.innerWidth - 12) - rect.right;
    if (rect.left + dx < 12) dx += 12 - (rect.left + dx);
    if (Math.abs(dx) > 1) menuEl.style.transform = `translateX(${Math.round(dx)}px)`;
  };

  const closeColorMenus = () => {
    foreMenu?.classList.add("hidden");
    hiliteMenu?.classList.add("hidden");
    foreToggleBtn?.setAttribute("aria-expanded", "false");
    hiliteToggleBtn?.setAttribute("aria-expanded", "false");
    setEditorMenuScrollLock(false);
  };

  const setFocusMode = (enabled) => {
    isFocusMode = Boolean(enabled);
    shellEl?.classList.toggle("is-focus-mode", isFocusMode);
    document.documentElement.classList.toggle("editor-focus-locked", isFocusMode);
    document.body.classList.toggle("editor-focus-locked", isFocusMode);
    if (focusIconEl) focusIconEl.innerHTML = lucideIcon(isFocusMode ? "minimize" : "maximize", "w-3.5 h-3.5");
    if (focusLabelEl) focusLabelEl.textContent = isFocusMode ? "Keluar" : "Fokus";
    focusToggleBtn?.classList.toggle("is-active", isFocusMode);
  };

  const captureSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (canvas.contains(range.commonAncestorContainer)) {
      savedRange = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    canvas.focus({ preventScroll: true });
    if (!savedRange) return;
    const sel = window.getSelection();
    if (!sel) return;
    try {
      sel.removeAllRanges();
      sel.addRange(savedRange);
    } catch {}
  };

  const getActiveElementAtCursor = () => {
    const sel = window.getSelection();
    let node = sel && sel.rangeCount > 0 ? sel.anchorNode : null;
    if (!node || !canvas.contains(node)) {
      node = savedRange ? savedRange.startContainer : null;
    }
    if (!node || !canvas.contains(node)) return null;
    return node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  };

  const updateStats = () => {
    const words = countWords(canvas.innerHTML);
    const chars = htmlToPlainText(canvas.innerHTML).length;
    const mins = Math.max(1, Math.ceil(words / 180));
    if (statsReadoutEl) {
      statsReadoutEl.textContent = `${words} kata · ${chars} karakter · ${mins} mnt baca`;
    }
  };

  const emitChange = () => {
    updateStats();
    onChange?.(sanitizeRichHtml(canvas.innerHTML));
  };

  const clearLiveColorSelection = () => canvas.classList.remove("is-color-live");

  const renderRecentColors = () => {
    if (!recentForeWrap || !recentForeList) return;
    const list = loadRecentColors();
    recentForeWrap.classList.toggle("hidden", list.length === 0);
    recentForeList.innerHTML = list.map((hex) => `
      <button type="button" data-fore-swatch="${hex}" title="${hex}" class="w-5 h-5 rounded border border-zinc-300 hover:scale-110 transition-transform" style="background-color:${hex};"></button>
    `).join("");
    recentForeList.querySelectorAll("[data-fore-swatch]").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () => {
        applyForeColor(btn.getAttribute("data-fore-swatch"));
        closeColorMenus();
      });
    });
  };

  const updateSwatchActiveRing = () => {
    mountEl.querySelectorAll("[data-fore-swatch]").forEach((btn) => {
      const match = btn.getAttribute("data-fore-swatch")?.toLowerCase() === activeTextColor.toLowerCase();
      btn.classList.toggle("ring-2", match);
      btn.classList.toggle("ring-zinc-950", match);
      btn.classList.toggle("ring-offset-1", match);
    });
    mountEl.querySelectorAll("[data-hilite-swatch]").forEach((btn) => {
      const match = btn.getAttribute("data-hilite-swatch")?.toLowerCase() === activeHiliteColor.toLowerCase();
      btn.classList.toggle("ring-2", match);
      btn.classList.toggle("ring-zinc-950", match);
      btn.classList.toggle("ring-offset-1", match);
    });
  };

  const syncToolbarState = () => {
    mountEl.querySelectorAll("[data-cmd]").forEach((btn) => {
      const cmd = btn.getAttribute("data-cmd");
      if (["undo", "redo", "insertHorizontalRule", "removeFormat", "indent", "outdent"].includes(cmd)) return;
      try {
        btn.classList.toggle("is-active", Boolean(document.queryCommandState(cmd)));
      } catch {}
    });

    const el = getActiveElementAtCursor();
    if (!el) return;

    const blockEl = el.closest("h2, h3, h4, blockquote, pre, p");
    if (blockSelect) {
      const tag = blockEl ? blockEl.tagName.toUpperCase() : "P";
      blockSelect.value = ["H2", "H3", "H4", "BLOCKQUOTE", "PRE", "P"].includes(tag) ? tag : "P";
    }

    const cs = window.getComputedStyle(el);
    const primaryFamily = String(cs.fontFamily || "").split(",")[0].replace(/['"]/g, "").trim().toLowerCase();
    const matchedFont = EDITOR_FONT_OPTIONS.find((opt) => opt.key === primaryFamily) || EDITOR_FONT_OPTIONS.find((o) => o.key === "ibm plex sans") || EDITOR_FONT_OPTIONS[0];
    if (fontSelect && matchedFont) fontSelect.value = matchedFont.value;

    const pxVal = Math.round(parseFloat(cs.fontSize || "15"));
    let closestSize = EDITOR_SIZE_OPTIONS[5];
    let minDiff = Infinity;
    EDITOR_SIZE_OPTIONS.forEach((opt) => {
      const diff = Math.abs(opt.px - pxVal);
      if (diff < minDiff) { minDiff = diff; closestSize = opt; }
    });
    if (sizeSelect && closestSize) sizeSelect.value = closestSize.value;

    if (formatReadoutEl) {
      formatReadoutEl.textContent = `${matchedFont.label.replace(" (Default)", "")} · ${pxVal || 15}px`;
    }
  };

  const applyInlineStyleToSelection = (styleProp, styleVal) => {
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!canvas.contains(range.commonAncestorContainer)) return;

    if (range.collapsed) {
      const span = document.createElement("span");
      span.style[styleProp] = styleVal;
      span.appendChild(document.createTextNode("\u200B"));
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span.firstChild, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRange = nextRange.cloneRange();
      syncToolbarState();
      emitChange();
      return;
    }

    const textNodes = [];
    const rootNode = range.commonAncestorContainer.nodeType === Node.TEXT_NODE
      ? range.commonAncestorContainer.parentNode
      : range.commonAncestorContainer;

    if (rootNode) {
      const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
      let cur = walker.nextNode();
      while (cur) {
        if (canvas.contains(cur) && cur.nodeValue && range.intersectsNode(cur)) {
          textNodes.push(cur);
        }
        cur = walker.nextNode();
      }
    }

    const createdSpans = [];
    textNodes.forEach((tn) => {
      const isStart = tn === range.startContainer;
      const isEnd = tn === range.endContainer;
      let start = isStart ? range.startOffset : 0;
      let end = isEnd ? range.endOffset : tn.nodeValue.length;
      if (start >= end) return;

      let targetNode = tn;
      if (end < targetNode.nodeValue.length) targetNode.splitText(end);
      if (start > 0) targetNode = targetNode.splitText(start);

      const parent = targetNode.parentElement;
      if (parent && parent.tagName === "SPAN" && parent.childNodes.length === 1 && canvas.contains(parent)) {
        parent.style[styleProp] = styleVal;
        createdSpans.push(parent);
      } else {
        const span = document.createElement("span");
        span.style[styleProp] = styleVal;
        targetNode.parentNode.insertBefore(span, targetNode);
        span.appendChild(targetNode);
        createdSpans.push(span);
      }
    });

    if (createdSpans.length > 0) {
      const first = createdSpans[0];
      const last = createdSpans[createdSpans.length - 1];
      const nextRange = document.createRange();
      nextRange.setStart(first, 0);
      nextRange.setEnd(last, last.childNodes.length);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRange = nextRange.cloneRange();
    }

    syncToolbarState();
    emitChange();
  };

  const exec = (cmd, value = null, { restore = true } = {}) => {
    if (isSourceMode) return;
    if (restore) restoreSelection();
    else canvas.focus({ preventScroll: true });
    try { document.execCommand("styleWithCSS", false, true); } catch {}
    try { document.execCommand(cmd, false, value); } catch {}
    captureSelection();
    syncToolbarState();
    emitChange();
  };

  const applyForeColor = (hex) => {
    const clean = sanitizeColor(hex);
    if (!clean) return;
    activeTextColor = clean;
    if (foreIndicator) foreIndicator.style.backgroundColor = clean;
    if (foreCustomInput && /^#[0-9a-f]{6}$/i.test(clean)) foreCustomInput.value = clean;
    if (foreHexLabel) foreHexLabel.textContent = clean.toUpperCase();
    saveRecentColor(clean);
    renderRecentColors();
    updateSwatchActiveRing();
    applyInlineStyleToSelection("color", clean);
    canvas.classList.add("is-color-live");
  };

  const applyHiliteColor = (hex) => {
    if (hex === "transparent") {
      applyInlineStyleToSelection("backgroundColor", "");
      canvas.classList.add("is-color-live");
      return;
    }
    const clean = sanitizeColor(hex);
    if (!clean) return;
    activeHiliteColor = clean;
    if (hiliteIndicator) hiliteIndicator.style.backgroundColor = clean;
    if (hiliteCustomInput && /^#[0-9a-f]{6}$/i.test(clean)) hiliteCustomInput.value = clean;
    if (hiliteHexLabel) hiliteHexLabel.textContent = clean.toUpperCase();
    updateSwatchActiveRing();
    applyInlineStyleToSelection("backgroundColor", clean);
    canvas.classList.add("is-color-live");
  };

  const applyFontFamily = (name) => {
    const stack = FONT_FAMILY_MAP[String(name || "").trim().toLowerCase()];
    if (stack) applyInlineStyleToSelection("fontFamily", stack);
  };

  const stepFontSize = (delta) => {
    const idx = Math.max(0, EDITOR_SIZE_OPTIONS.findIndex((o) => o.value === sizeSelect.value));
    const next = EDITOR_SIZE_OPTIONS[Math.min(EDITOR_SIZE_OPTIONS.length - 1, Math.max(0, idx + delta))];
    if (next) {
      sizeSelect.value = next.value;
      applyInlineStyleToSelection("fontSize", next.value);
    }
  };

  const toggleSourceMode = () => {
    isSourceMode = !isSourceMode;
    sourceToggleBtn?.classList.toggle("is-active", isSourceMode);
    if (isSourceMode) {
      sourceTextarea.value = sanitizeRichHtml(canvas.innerHTML);
      canvas.classList.add("hidden");
      sourceTextarea.classList.remove("hidden");
      sourceTextarea.focus();
    } else {
      canvas.innerHTML = sanitizeRichHtml(sourceTextarea.value);
      sourceTextarea.classList.add("hidden");
      canvas.classList.remove("hidden");
      emitChange();
    }
  };

  canvas.innerHTML = sanitizeRichHtml(initialHtml) || "";
  renderRecentColors();
  updateStats();
  updateSwatchActiveRing();

  const { openResourceBar, closeResourceBars } = bindEditorResourcePanels({
    mountEl,
    canvas,
    dewanList,
    onUploadInlineImage,
    exec,
    emitChange,
    captureSelection,
    restoreSelection,
    getActiveElementAtCursor,
    closeColorMenus,
    formatReadoutEl
  });

  // Toolbar bindings
  mountEl.querySelectorAll("[data-cmd]").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", () => {
      closeColorMenus();
      exec(btn.getAttribute("data-cmd"));
    });
  });

  mountEl.querySelector('[data-action="quote"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="quote"]')?.addEventListener("click", () => {
    closeColorMenus();
    const cur = String(document.queryCommandValue("formatBlock") || "").toLowerCase();
    exec("formatBlock", cur.includes("blockquote") ? "P" : "BLOCKQUOTE");
  });

  mountEl.querySelector('[data-action="toggle-first-indent"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="toggle-first-indent"]')?.addEventListener("click", () => {
    restoreSelection();
    const block = getActiveElementAtCursor()?.closest?.("p, blockquote, li");
    if (!block || !canvas.contains(block)) return;
    block.style.textIndent = block.style.textIndent === "2em" ? "" : "2em";
    emitChange();
  });

  mountEl.querySelector('[data-action="size-dec"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="size-dec"]')?.addEventListener("click", () => { closeColorMenus(); stepFontSize(-1); });
  mountEl.querySelector('[data-action="size-inc"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="size-inc"]')?.addEventListener("click", () => { closeColorMenus(); stepFontSize(1); });

  [blockSelect, fontSelect, sizeSelect, lineHeightSelect, letterSpacingSelect].forEach((el) => {
    el?.addEventListener("mousedown", captureSelection);
  });

  blockSelect?.addEventListener("change", () => exec("formatBlock", blockSelect.value, { restore: true }));
  fontSelect?.addEventListener("change", () => { if (fontSelect.value) applyFontFamily(fontSelect.value); });
  sizeSelect?.addEventListener("change", () => { if (sizeSelect.value) applyInlineStyleToSelection("fontSize", sizeSelect.value); });

  lineHeightSelect?.addEventListener("change", () => {
    restoreSelection();
    const val = lineHeightSelect.value;
    const block = getActiveElementAtCursor()?.closest?.("p, h2, h3, h4, blockquote, li, aside");
    if (block && canvas.contains(block)) block.style.lineHeight = val;
    else canvas.querySelectorAll("p").forEach((p) => { p.style.lineHeight = val; });
    emitChange();
  });

  letterSpacingSelect?.addEventListener("change", () => {
    const val = letterSpacingSelect.value;
    applyInlineStyleToSelection("letterSpacing", val === "0em" ? "" : val);
  });

  mountEl.querySelector('[data-action="cycle-case"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="cycle-case"]')?.addEventListener("click", () => {
    closeColorMenus();
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString();
    if (!text.trim()) return;
    const mode = caseCycleIdx % 3;
    caseCycleIdx += 1;
    const next = mode === 0
      ? text.toUpperCase()
      : mode === 1
        ? text.toLowerCase()
        : text.toLowerCase().replace(/(^|\s)([a-zà-ÿ])/g, (_, sp, ch) => `${sp}${ch.toUpperCase()}`);
    exec("insertText", next, { restore: false });
  });

  // Color menus
  mountEl.querySelector('[data-action="apply-active-fore"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="apply-active-fore"]')?.addEventListener("click", () => { closeColorMenus(); applyForeColor(activeTextColor); });
  foreToggleBtn?.addEventListener("mousedown", (e) => { e.preventDefault(); captureSelection(); });
  foreToggleBtn?.addEventListener("click", () => {
    hiliteMenu?.classList.add("hidden");
    hiliteToggleBtn?.setAttribute("aria-expanded", "false");
    const hidden = foreMenu.classList.toggle("hidden");
    foreToggleBtn.setAttribute("aria-expanded", String(!hidden));
    setEditorMenuScrollLock(!hidden);
    if (!hidden) clampMenuToViewport(foreMenu);
  });
  mountEl.querySelectorAll("[data-fore-swatch]").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", () => { applyForeColor(btn.getAttribute("data-fore-swatch")); closeColorMenus(); });
  });
  foreCustomInput?.addEventListener("mousedown", captureSelection);
  foreCustomInput?.addEventListener("input", () => applyForeColor(foreCustomInput.value));
  foreCustomInput?.addEventListener("change", () => { applyForeColor(foreCustomInput.value); closeColorMenus(); });
  mountEl.querySelector('[data-action="reset-fore"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="reset-fore"]')?.addEventListener("click", () => { applyForeColor("#18181b"); closeColorMenus(); });

  mountEl.querySelector('[data-action="apply-active-hilite"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="apply-active-hilite"]')?.addEventListener("click", () => { closeColorMenus(); applyHiliteColor(activeHiliteColor); });
  hiliteToggleBtn?.addEventListener("mousedown", (e) => { e.preventDefault(); captureSelection(); });
  hiliteToggleBtn?.addEventListener("click", () => {
    foreMenu?.classList.add("hidden");
    foreToggleBtn?.setAttribute("aria-expanded", "false");
    const hidden = hiliteMenu.classList.toggle("hidden");
    hiliteToggleBtn.setAttribute("aria-expanded", String(!hidden));
    setEditorMenuScrollLock(!hidden);
    if (!hidden) clampMenuToViewport(hiliteMenu);
  });
  mountEl.querySelectorAll("[data-hilite-swatch]").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", () => { applyHiliteColor(btn.getAttribute("data-hilite-swatch")); closeColorMenus(); });
  });
  hiliteCustomInput?.addEventListener("mousedown", captureSelection);
  hiliteCustomInput?.addEventListener("input", () => applyHiliteColor(hiliteCustomInput.value));
  hiliteCustomInput?.addEventListener("change", () => { applyHiliteColor(hiliteCustomInput.value); closeColorMenus(); });
  mountEl.querySelector('[data-action="clear-hilite"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="clear-hilite"]')?.addEventListener("click", () => { applyHiliteColor("transparent"); closeColorMenus(); });

  focusToggleBtn?.addEventListener("mousedown", (e) => e.preventDefault());
  focusToggleBtn?.addEventListener("click", () => { closeColorMenus(); setFocusMode(!isFocusMode); });
  sourceToggleBtn?.addEventListener("mousedown", (e) => e.preventDefault());
  sourceToggleBtn?.addEventListener("click", () => { closeColorMenus(); toggleSourceMode(); });
  sourceTextarea?.addEventListener("input", () => {
    onChange?.(sanitizeRichHtml(sourceTextarea.value));
  });

  // Document-level listeners (self-cleaning when detached)
  const onDocSelectionChange = () => {
    if (!canvas.isConnected) {
      document.removeEventListener("selectionchange", onDocSelectionChange);
      setEditorMenuScrollLock(false);
      if (isFocusMode) {
        document.documentElement.classList.remove("editor-focus-locked");
        document.body.classList.remove("editor-focus-locked");
      }
      return;
    }
    captureSelection();
  };
  document.addEventListener("selectionchange", onDocSelectionChange);

  const onDocClickOutside = (e) => {
    if (!mountEl.isConnected) {
      document.removeEventListener("mousedown", onDocClickOutside);
      return;
    }
    let closed = false;
    if (foreMenu && !foreMenu.classList.contains("hidden") && !foreMenu.contains(e.target) && !foreToggleBtn?.contains(e.target)) {
      foreMenu.classList.add("hidden");
      foreToggleBtn?.setAttribute("aria-expanded", "false");
      closed = true;
    }
    if (hiliteMenu && !hiliteMenu.classList.contains("hidden") && !hiliteMenu.contains(e.target) && !hiliteToggleBtn?.contains(e.target)) {
      hiliteMenu.classList.add("hidden");
      hiliteToggleBtn?.setAttribute("aria-expanded", "false");
      closed = true;
    }
    if (closed && foreMenu?.classList.contains("hidden") && hiliteMenu?.classList.contains("hidden")) {
      setEditorMenuScrollLock(false);
    }
  };
  document.addEventListener("mousedown", onDocClickOutside);

  const onDocKeyDown = (e) => {
    if (!mountEl.isConnected) {
      document.removeEventListener("keydown", onDocKeyDown);
      return;
    }
    if (e.key === "Escape") {
      if (!foreMenu?.classList.contains("hidden") || !hiliteMenu?.classList.contains("hidden")) {
        closeColorMenus();
      } else if (Array.from(mountEl.querySelectorAll("[data-resource-bar]")).some((el) => !el.classList.contains("hidden"))) {
        closeResourceBars();
        restoreSelection();
      } else if (isFocusMode) {
        setFocusMode(false);
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "h" && canvas.contains(document.activeElement)) {
      e.preventDefault();
      openResourceBar("find-bar");
    }
  };
  document.addEventListener("keydown", onDocKeyDown);

  sheetWrap?.addEventListener("mousedown", (e) => {
    if (e.target === sheetWrap) { e.preventDefault(); restoreSelection(); }
  });

  canvas.addEventListener("mousedown", clearLiveColorSelection);
  canvas.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
      clearLiveColorSelection();
    }
    if (e.key === "Tab") {
      const inList = Boolean(getActiveElementAtCursor()?.closest?.("li"));
      if (inList) {
        e.preventDefault();
        exec(e.shiftKey ? "outdent" : "indent");
      }
    }
  });

  canvas.addEventListener("input", () => { syncToolbarState(); emitChange(); });
  canvas.addEventListener("keyup", syncToolbarState);
  canvas.addEventListener("mouseup", syncToolbarState);

  canvas.addEventListener("paste", (e) => {
    e.preventDefault();
    const html = (e.clipboardData?.getData("text/html") || "").slice(0, 120000);
    const text = (e.clipboardData?.getData("text/plain") || "").slice(0, 40000);
    exec("insertHTML", html ? sanitizeRichHtml(html) : plainTextToHtml(text));
  });

  canvas.addEventListener("drop", (e) => {
    if (e.dataTransfer?.files?.length > 0) e.preventDefault();
  });

  return {
    getHtml: () => sanitizeRichHtml(isSourceMode ? sourceTextarea.value : canvas.innerHTML),
    getPlainText: () => htmlToPlainText(isSourceMode ? sourceTextarea.value : canvas.innerHTML),
    setHtml: (html) => {
      const clean = sanitizeRichHtml(html) || "";
      canvas.innerHTML = clean;
      if (sourceTextarea) sourceTextarea.value = clean;
      updateStats();
    },
    insertHtml: (html) => {
      const clean = sanitizeRichHtml(html);
      if (!clean) return;
      if (isSourceMode) toggleSourceMode();
      exec("insertHTML", clean, { restore: true });
    },
    exitFocusMode: () => { if (isFocusMode) setFocusMode(false); },
    focus: () => (isSourceMode ? sourceTextarea.focus() : canvas.focus()),
    canvas
  };
}
