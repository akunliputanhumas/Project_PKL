const ALLOWED_TAGS = new Set([
  "P", "BR", "H2", "H3", "H4", "STRONG", "B", "EM", "I", "U", "S", "STRIKE",
  "SUB", "SUP", "BLOCKQUOTE", "UL", "OL", "LI", "HR", "SPAN", "A", "DIV"
]);

const ALLOWED_ALIGN = new Set(["left", "center", "right", "justify"]);

export const EDITOR_FONT_OPTIONS = [
  { label: "Default (Sans)", value: "Plus Jakarta Sans", key: "plus jakarta sans", stack: "'Plus Jakarta Sans', system-ui, sans-serif" },
  { label: "Newsreader (Editorial)", value: "Newsreader", key: "newsreader", stack: "'Newsreader', Georgia, serif" },
  { label: "Times New Roman", value: "Times New Roman", key: "times new roman", stack: "'Times New Roman', Times, serif" },
  { label: "Georgia", value: "Georgia", key: "georgia", stack: "Georgia, serif" },
  { label: "Arial", value: "Arial", key: "arial", stack: "Arial, Helvetica, sans-serif" },
  { label: "Calibri", value: "Calibri", key: "calibri", stack: "Calibri, 'Segoe UI', sans-serif" },
  { label: "Verdana", value: "Verdana", key: "verdana", stack: "Verdana, Geneva, sans-serif" },
  { label: "Tahoma", value: "Tahoma", key: "tahoma", stack: "Tahoma, Geneva, sans-serif" },
  { label: "Courier New", value: "Courier New", key: "courier new", stack: "'Courier New', Courier, monospace" }
];

const FONT_FAMILY_MAP = {
  "plus jakarta sans": "'Plus Jakarta Sans', system-ui, sans-serif",
  "newsreader": "'Newsreader', Georgia, serif",
  "times new roman": "'Times New Roman', Times, serif",
  "times": "'Times New Roman', Times, serif",
  "georgia": "Georgia, serif",
  "arial": "Arial, Helvetica, sans-serif",
  "helvetica": "Arial, Helvetica, sans-serif",
  "calibri": "Calibri, 'Segoe UI', sans-serif",
  "segoe ui": "Calibri, 'Segoe UI', sans-serif",
  "verdana": "Verdana, Geneva, sans-serif",
  "tahoma": "Tahoma, Geneva, sans-serif",
  "trebuchet ms": "'Trebuchet MS', sans-serif",
  "courier new": "'Courier New', Courier, monospace",
  "courier": "'Courier New', Courier, monospace"
};

export const EDITOR_SIZE_OPTIONS = [
  { label: "12", value: "12px", px: 12 },
  { label: "14", value: "14px", px: 14 },
  { label: "15", value: "15px", px: 15 },
  { label: "16", value: "16px", px: 16 },
  { label: "18", value: "18px", px: 18 },
  { label: "20", value: "20px", px: 20 },
  { label: "24", value: "24px", px: 24 },
  { label: "28", value: "28px", px: 28 },
  { label: "32", value: "32px", px: 32 }
];

const TEXT_COLOR_SWATCHES = [
  { label: "Hitam Pekat", value: "#111827" },
  { label: "Abu Tua", value: "#475569" },
  { label: "Biru DPRD", value: "#0B1F3A" },
  { label: "Biru Instansi", value: "#1B4F8A" },
  { label: "Biru Cerah", value: "#0284C7" },
  { label: "Merah Marun", value: "#8C1D24" },
  { label: "Merah Terang", value: "#DC2626" },
  { label: "Oranye", value: "#EA580C" },
  { label: "Emas Tua", value: "#B45309" },
  { label: "Hijau Tua", value: "#15803D" },
  { label: "Hijau Tosca", value: "#0F766E" },
  { label: "Ungu", value: "#6D28D9" },
  { label: "Merah Muda", value: "#BE185D" },
  { label: "Cokelat", value: "#78350F" },
  { label: "Putih", value: "#FFFFFF" }
];

const HIGHLIGHT_SWATCHES = [
  { label: "Kuning", value: "#FEF08A" },
  { label: "Hijau Muda", value: "#DCFCE7" },
  { label: "Biru Muda", value: "#DBEAFE" },
  { label: "Oranye Muda", value: "#FFEDD5" },
  { label: "Merah Muda", value: "#FCE7F3" },
  { label: "Ungu Muda", value: "#F3E8FF" },
  { label: "Abu Muda", value: "#E2E8F0" }
];

const LEGACY_FONT_SIZE_MAP = {
  "1": "12px",
  "2": "13px",
  "3": "15px",
  "4": "17px",
  "5": "20px",
  "6": "24px",
  "7": "32px"
};

const NAMED_FONT_SIZE_MAP = {
  "xx-small": "11px",
  "x-small": "12px",
  "small": "13px",
  "medium": "15px",
  "large": "18px",
  "x-large": "22px",
  "xx-large": "28px",
  "-webkit-xxx-large": "32px"
};

const STRIP_SUBTREE_TAGS = new Set([
  "SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH",
  "FORM", "INPUT", "TEXTAREA", "SELECT", "BUTTON", "TEMPLATE", "NOSCRIPT", "META", "LINK"
]);

function safeHref(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 1000 || /\s/.test(s)) return "";
  try {
    const u = new URL(s);
    if ((u.protocol === "http:" || u.protocol === "https:") && u.hostname && (u.hostname === "localhost" || u.hostname.includes("."))) {
      return u.href;
    }
  } catch {}
  return "";
}

function sanitizeColor(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s || s === "transparent" || s === "inherit" || s === "initial") return "";
  if (/^#[0-9a-f]{3}$/.test(s) || /^#[0-9a-f]{6}$/.test(s)) return s;
  const rgbMatch = s.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/);
  if (rgbMatch) {
    const [r, g, b] = [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
    if (r <= 255 && g <= 255 && b <= 255) {
      return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
    }
  }
  const rgbaMatch = s.match(/^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0|1|0?\.\d+)\s*\)$/);
  if (rgbaMatch) {
    const [r, g, b, a] = [Number(rgbaMatch[1]), Number(rgbaMatch[2]), Number(rgbaMatch[3]), Number(rgbaMatch[4])];
    if (a <= 0.01) return "";
    if (r <= 255 && g <= 255 && b <= 255 && a <= 1) {
      return `rgba(${r},${g},${b},${a})`;
    }
  }
  return "";
}

function sanitizeFontFamily(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const primary = s.split(",")[0].replace(/['"]/g, "").trim().toLowerCase();
  return FONT_FAMILY_MAP[primary] || "";
}

function sanitizeFontSize(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  if (NAMED_FONT_SIZE_MAP[s]) return NAMED_FONT_SIZE_MAP[s];
  const pxMatch = s.match(/^(\d{1,2}(?:\.\d{1,2})?)px$/);
  if (pxMatch) {
    const n = Math.round(Number(pxMatch[1]));
    if (n >= 11 && n <= 40) return `${n}px`;
  }
  const ptMatch = s.match(/^(\d{1,2}(?:\.\d{1,2})?)pt$/);
  if (ptMatch) {
    const n = Math.round(Number(ptMatch[1]) * 1.333);
    if (n >= 11 && n <= 40) return `${n}px`;
  }
  const remMatch = s.match(/^(\d(?:\.\d{1,3})?)rem$/);
  if (remMatch) {
    const n = Math.round(Number(remMatch[1]) * 16);
    if (n >= 11 && n <= 40) return `${n}px`;
  }
  return "";
}

function sanitizeInlineStyle(el) {
  const parts = [];
  const align = String(el.style?.textAlign || "").trim().toLowerCase();
  if (ALLOWED_ALIGN.has(align)) parts.push(`text-align:${align}`);

  const color = sanitizeColor(el.style?.color);
  if (color) parts.push(`color:${color}`);

  const bg = sanitizeColor(el.style?.backgroundColor);
  if (bg) parts.push(`background-color:${bg}`);

  const family = sanitizeFontFamily(el.style?.fontFamily);
  if (family) parts.push(`font-family:${family}`);

  const size = sanitizeFontSize(el.style?.fontSize);
  if (size) parts.push(`font-size:${size}`);

  const ml = String(el.style?.marginLeft || "").trim().toLowerCase();
  if (/^(24|48|72|96)px$/.test(ml)) parts.push(`margin-left:${ml}`);

  return parts.join(";");
}

function cleanNode(node, doc, depth = 0) {
  if (depth > 32) return null;
  if (node.nodeType === Node.TEXT_NODE) {
    const txt = (node.textContent || "").replace(/\u200B/g, "");
    return txt ? doc.createTextNode(txt) : null;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const tag = node.tagName.toUpperCase();
  if (STRIP_SUBTREE_TAGS.has(tag)) {
    return null;
  }

  if (tag === "FONT") {
    const span = doc.createElement("span");
    const styles = [];
    const inlineStyle = sanitizeInlineStyle(node);
    if (inlineStyle) styles.push(inlineStyle);
    const mappedSize = LEGACY_FONT_SIZE_MAP[node.getAttribute("size") || ""];
    if (mappedSize && !inlineStyle.includes("font-size:")) styles.push(`font-size:${mappedSize}`);
    const attrColor = sanitizeColor(node.getAttribute("color"));
    if (attrColor && !inlineStyle.includes("color:")) styles.push(`color:${attrColor}`);
    const attrFace = sanitizeFontFamily(node.getAttribute("face"));
    if (attrFace && !inlineStyle.includes("font-family:")) styles.push(`font-family:${attrFace}`);
    if (styles.length) span.setAttribute("style", styles.join(";"));
    Array.from(node.childNodes).forEach((child) => {
      const cleaned = cleanNode(child, doc, depth + 1);
      if (cleaned) span.appendChild(cleaned);
    });
    return span;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const frag = doc.createDocumentFragment();
    Array.from(node.childNodes).forEach((child) => {
      const cleaned = cleanNode(child, doc, depth + 1);
      if (cleaned) frag.appendChild(cleaned);
    });
    return frag;
  }

  const outTag = tag === "DIV" ? "p" : tag === "B" ? "strong" : tag === "I" ? "em" : tag === "STRIKE" ? "s" : tag.toLowerCase();
  const out = doc.createElement(outTag);

  const style = sanitizeInlineStyle(node);
  if (style) out.setAttribute("style", style);

  if (outTag === "a") {
    const href = safeHref(node.getAttribute("href"));
    if (!href) {
      const frag = doc.createDocumentFragment();
      Array.from(node.childNodes).forEach((child) => {
        const cleaned = cleanNode(child, doc, depth + 1);
        if (cleaned) frag.appendChild(cleaned);
      });
      return frag;
    }
    out.setAttribute("href", href);
    out.setAttribute("target", "_blank");
    out.setAttribute("rel", "noopener noreferrer");
  }

  Array.from(node.childNodes).forEach((child) => {
    const cleaned = cleanNode(child, doc, depth + 1);
    if (cleaned) out.appendChild(cleaned);
  });

  return out;
}

export function sanitizeRichHtml(rawHtml) {
  const input = String(rawHtml || "").trim().slice(0, 120000);
  if (!input) return "";
  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<div>${input}</div>`, "text/html");
  const container = parsed.body.firstElementChild;
  if (!container) return "";

  const outDoc = document.implementation.createHTMLDocument("");
  const root = outDoc.createElement("div");
  Array.from(container.childNodes).forEach((child) => {
    const cleaned = cleanNode(child, outDoc, 0);
    if (cleaned) root.appendChild(cleaned);
  });
  return root.innerHTML.trim();
}

export function htmlToPlainText(rawHtml) {
  const input = String(rawHtml || "").trim();
  if (!input) return "";
  const parser = new DOMParser();
  const parsed = parser.parseFromString(input, "text/html");
  return String(parsed.body.textContent || "").replace(/\u200B/g, "").replace(/\s+/g, " ").trim();
}

export function plainTextToHtml(text) {
  const clean = String(text || "").trim();
  if (!clean) return "";
  return clean
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const escaped = p
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      return `<p>${escaped}</p>`;
    })
    .join("");
}

export function countWords(rawHtml) {
  const txt = htmlToPlainText(rawHtml);
  if (!txt) return 0;
  return txt.split(/\s+/).filter(Boolean).length;
}

function btnIcon(name) {
  const map = {
    undo: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>`,
    redo: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13"/></svg>`,
    alignLeft: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="18" y2="18"/></svg>`,
    alignCenter: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`,
    alignRight: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="9" y1="12" x2="21" y2="12"/><line x1="6" y1="18" x2="21" y2="18"/></svg>`,
    alignJustify: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
    listUl: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>`,
    listOl: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></svg>`,
    indent: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 8 7 12 3 16"/><line x1="21" y1="6" x2="11" y2="6"/><line x1="21" y1="12" x2="11" y2="12"/><line x1="21" y1="18" x2="11" y2="18"/></svg>`,
    outdent: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="7 8 3 12 7 16"/><line x1="21" y1="6" x2="11" y2="6"/><line x1="21" y1="12" x2="11" y2="12"/><line x1="21" y1="18" x2="11" y2="18"/></svg>`,
    link: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    hr: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="12" x2="21" y2="12"/></svg>`,
    clear: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/><line x1="4" y1="4" x2="20" y2="20"/></svg>`,
    quote: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/></svg>`,
    highlighter: `<svg viewBox="0 0 24 24" class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>`,
    chevronDown: `<svg viewBox="0 0 24 24" class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`,
    maximize: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
    minimize: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`
  };
  return map[name] || "";
}

export function createRichEditor(mountEl, { initialHtml = "", placeholder = "Mulai tulis naskah berita di sini...", onChange = null } = {}) {
  if (!mountEl) return null;

  let activeTextColor = "#8C1D24";
  let activeHiliteColor = "#FEF08A";
  let isFocusMode = false;

  mountEl.innerHTML = `
    <div data-role="editor-shell" class="editor-shell rounded-lg border border-slate-300 bg-white min-w-0 flex flex-col">
      <div data-role="toolbar" class="lg:sticky lg:top-[121px] z-10 bg-[#FAF8F4] border-b border-slate-200 px-2.5 sm:px-3 py-2 space-y-1.5 rounded-t-lg" role="toolbar" aria-label="Format Naskah">
        <div class="flex flex-wrap items-center gap-1">
          <div class="editor-tool-group">
            <button type="button" data-cmd="undo" class="editor-tool-btn" title="Urungkan (Ctrl+Z)" aria-label="Urungkan">${btnIcon("undo")}</button>
            <button type="button" data-cmd="redo" class="editor-tool-btn" title="Ulangi (Ctrl+Y)" aria-label="Ulangi">${btnIcon("redo")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <select data-role="block-style" aria-label="Gaya Paragraf" title="Gaya Paragraf" class="editor-tool-select">
              <option value="P">Paragraf</option>
              <option value="H2">Judul Bagian</option>
              <option value="H3">Subjudul</option>
              <option value="BLOCKQUOTE">Kutipan</option>
            </select>
            <select data-role="font-family" aria-label="Jenis Huruf" title="Jenis Huruf" class="editor-tool-select w-[150px]">
              ${EDITOR_FONT_OPTIONS.map((f) => `<option value="${f.value}" style="font-family:${f.stack};">${f.label}</option>`).join("")}
            </select>
            <div class="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden">
              <button type="button" data-action="size-dec" class="inline-flex items-center justify-center w-[24px] h-[28px] text-[11px] font-bold text-slate-600 hover:bg-slate-100 border-r border-slate-200" title="Perkecil Huruf" aria-label="Perkecil Huruf">A-</button>
              <select data-role="font-size" aria-label="Ukuran Huruf" title="Ukuran Huruf (px)" class="h-[28px] bg-white px-1.5 text-xs font-semibold text-slate-800 focus:outline-none tabular-nums w-[52px]">
                ${EDITOR_SIZE_OPTIONS.map((s) => `<option value="${s.value}" ${s.value === "15px" ? "selected" : ""}>${s.label}</option>`).join("")}
              </select>
              <button type="button" data-action="size-inc" class="inline-flex items-center justify-center w-[24px] h-[28px] text-[11px] font-bold text-slate-700 hover:bg-slate-100 border-l border-slate-200" title="Perbesar Huruf" aria-label="Perbesar Huruf">A+</button>
            </div>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-cmd="bold" class="editor-tool-btn font-bold text-[13px]" title="Tebal (Ctrl+B)" aria-label="Tebal">B</button>
            <button type="button" data-cmd="italic" class="editor-tool-btn italic font-serif text-[14px]" title="Miring (Ctrl+I)" aria-label="Miring">I</button>
            <button type="button" data-cmd="underline" class="editor-tool-btn underline text-[13px]" title="Garis Bawah (Ctrl+U)" aria-label="Garis Bawah">U</button>
            <button type="button" data-cmd="strikeThrough" class="editor-tool-btn line-through text-[13px]" title="Coret" aria-label="Coret">S</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group relative">
            <div class="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden">
              <button type="button" data-action="apply-active-fore" class="inline-flex flex-col items-center justify-center w-[28px] h-[28px] hover:bg-slate-100 text-slate-800 transition-colors" title="Terapkan Warna Teks" aria-label="Terapkan Warna Teks">
                <span class="font-bold text-[13px] leading-none">A</span>
                <span data-role="fore-indicator" class="w-4 h-[3px] mt-0.5 rounded-[1px]" style="background-color:${activeTextColor};"></span>
              </button>
              <button type="button" data-action="toggle-fore-menu" class="inline-flex items-center justify-center w-[18px] h-[28px] border-l border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors" title="Pilih Warna Teks" aria-label="Pilih Warna Teks" aria-expanded="false">
                ${btnIcon("chevronDown")}
              </button>
            </div>

            <div data-role="fore-menu" class="hidden absolute left-0 top-[36px] z-30 w-[232px] max-w-[calc(100vw-24px)] rounded-md border border-slate-300 bg-white shadow-lg p-2.5 space-y-2.5 overscroll-contain">
              <div class="text-[11px] font-semibold text-slate-600">Warna Teks</div>
              <div class="grid grid-cols-5 gap-1.5">
                ${TEXT_COLOR_SWATCHES.map((sw) => `
                  <button
                    type="button"
                    data-fore-swatch="${sw.value}"
                    title="${sw.label}"
                    aria-label="Warna teks ${sw.label}"
                    class="w-8 h-7 rounded border border-slate-300 hover:scale-105 transition-transform focus:outline-none focus:ring-2 focus:ring-parliament-900"
                    style="background-color:${sw.value};"
                  ></button>
                `).join("")}
              </div>
              <div class="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                  <input type="color" data-role="fore-custom" value="${activeTextColor}" class="w-6 h-6 p-0 border border-slate-300 rounded cursor-pointer bg-transparent" />
                  <span>Warna Lain</span>
                </label>
                <button type="button" data-action="reset-fore" class="text-[11px] font-semibold text-slate-600 hover:text-slate-900 px-1.5 py-0.5 rounded hover:bg-slate-100">Otomatis</button>
              </div>
            </div>

            <div class="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden ml-1">
              <button type="button" data-action="apply-active-hilite" class="inline-flex flex-col items-center justify-center w-[28px] h-[28px] hover:bg-slate-100 text-slate-800 transition-colors" title="Terapkan Warna Stabilo" aria-label="Terapkan Warna Stabilo">
                ${btnIcon("highlighter")}
                <span data-role="hilite-indicator" class="w-4 h-[3px] mt-0.5 rounded-[1px]" style="background-color:${activeHiliteColor};"></span>
              </button>
              <button type="button" data-action="toggle-hilite-menu" class="inline-flex items-center justify-center w-[18px] h-[28px] border-l border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors" title="Pilih Warna Stabilo" aria-label="Pilih Warna Stabilo" aria-expanded="false">
                ${btnIcon("chevronDown")}
              </button>
            </div>

            <div data-role="hilite-menu" class="hidden absolute left-0 sm:left-auto sm:right-0 top-[36px] z-30 w-[224px] max-w-[calc(100vw-24px)] rounded-md border border-slate-300 bg-white shadow-lg p-2.5 space-y-2.5 overscroll-contain">
              <div class="text-[11px] font-semibold text-slate-600">Warna Stabilo / Sorotan</div>
              <div class="grid grid-cols-4 gap-1.5">
                ${HIGHLIGHT_SWATCHES.map((sw) => `
                  <button
                    type="button"
                    data-hilite-swatch="${sw.value}"
                    title="${sw.label}"
                    aria-label="Stabilo ${sw.label}"
                    class="w-10 h-7 rounded border border-slate-300 hover:scale-105 transition-transform focus:outline-none focus:ring-2 focus:ring-parliament-900"
                    style="background-color:${sw.value};"
                  ></button>
                `).join("")}
              </div>
              <div class="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                  <input type="color" data-role="hilite-custom" value="${activeHiliteColor}" class="w-6 h-6 p-0 border border-slate-300 rounded cursor-pointer bg-transparent" />
                  <span>Lainnya</span>
                </label>
                <button type="button" data-action="clear-hilite" class="text-[11px] font-semibold text-red-700 hover:bg-red-50 px-1.5 py-0.5 rounded">Hapus Stabilo</button>
              </div>
            </div>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-cmd="justifyLeft" class="editor-tool-btn" title="Rata Kiri" aria-label="Rata Kiri">${btnIcon("alignLeft")}</button>
            <button type="button" data-cmd="justifyCenter" class="editor-tool-btn" title="Rata Tengah" aria-label="Rata Tengah">${btnIcon("alignCenter")}</button>
            <button type="button" data-cmd="justifyRight" class="editor-tool-btn" title="Rata Kanan" aria-label="Rata Kanan">${btnIcon("alignRight")}</button>
            <button type="button" data-cmd="justifyFull" class="editor-tool-btn" title="Rata Kanan-Kiri" aria-label="Rata Kanan-Kiri">${btnIcon("alignJustify")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-cmd="insertUnorderedList" class="editor-tool-btn" title="Daftar Poin" aria-label="Daftar Poin">${btnIcon("listUl")}</button>
            <button type="button" data-cmd="insertOrderedList" class="editor-tool-btn" title="Daftar Bernomor" aria-label="Daftar Bernomor">${btnIcon("listOl")}</button>
            <button type="button" data-cmd="outdent" class="editor-tool-btn" title="Kurangi Indentasi" aria-label="Kurangi Indentasi">${btnIcon("outdent")}</button>
            <button type="button" data-cmd="indent" class="editor-tool-btn" title="Tambah Indentasi" aria-label="Tambah Indentasi">${btnIcon("indent")}</button>
            <button type="button" data-action="quote" class="editor-tool-btn" title="Kutipan" aria-label="Kutipan">${btnIcon("quote")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-action="toggle-link" class="editor-tool-btn" title="Sisipkan / Sunting Tautan" aria-label="Sisipkan Tautan">${btnIcon("link")}</button>
            <button type="button" data-cmd="insertHorizontalRule" class="editor-tool-btn" title="Garis Pemisah" aria-label="Garis Pemisah">${btnIcon("hr")}</button>
            <button type="button" data-cmd="removeFormat" class="editor-tool-btn" title="Hapus Format" aria-label="Hapus Format">${btnIcon("clear")}</button>
          </div>

          <div class="editor-tool-group ml-auto">
            <button type="button" data-action="toggle-focus" class="editor-tool-btn gap-1.5 px-2 text-xs font-medium" title="Mode Fokus Layar Penuh (Esc untuk keluar)" aria-label="Mode Fokus">
              <span data-role="focus-icon">${btnIcon("maximize")}</span>
              <span data-role="focus-label" class="hidden sm:inline">Fokus</span>
            </button>
          </div>
        </div>
      </div>

      <div data-role="link-bar" class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-2">
        <input type="url" data-role="link-input" placeholder="https://dprd.brebeskab.go.id/..." class="field-input flex-1 min-w-[200px] h-8 text-xs" />
        <button type="button" data-action="apply-link" class="btn-primary h-8 min-h-0 px-3 text-xs">Pasang</button>
        <button type="button" data-action="unlink" class="hidden btn-ghost h-8 min-h-0 px-2.5 text-xs text-red-700 hover:bg-red-50">Hapus Tautan</button>
        <button type="button" data-action="cancel-link" class="btn-secondary h-8 min-h-0 px-2.5 text-xs">Batal</button>
        <span data-role="link-error" class="w-full text-xs text-red-700 hidden"></span>
      </div>

      <div data-role="sheet-wrap" class="bg-[#EDEAE2] p-3 sm:p-6 overflow-x-hidden min-w-0 flex-1">
        <div
          data-role="canvas"
          contenteditable="true"
          spellcheck="true"
          data-placeholder="${placeholder.replace(/"/g, "&quot;")}"
          class="editor-page article-prose w-full max-w-[740px] mx-auto bg-white border border-slate-300/90 shadow-sm rounded px-5 sm:px-10 py-7 min-h-[380px] focus:outline-none focus:border-parliament-900 focus:ring-2 focus:ring-parliament-900/10 transition-shadow"
        ></div>
      </div>

      <div class="bg-[#FAF8F4] border-t border-slate-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-600 rounded-b-lg">
        <span data-role="format-readout" class="font-mono text-[11px] text-slate-500 truncate">Default (Sans) · 15 px</span>
        <span data-role="word-stats" class="tabular-nums font-medium text-slate-600">0 kata · 0 karakter · 1 menit baca</span>
      </div>
    </div>
  `;

  const shell = mountEl.querySelector('[data-role="editor-shell"]');
  const toolbarEl = mountEl.querySelector('[data-role="toolbar"]');
  const sheetWrap = mountEl.querySelector('[data-role="sheet-wrap"]');
  const canvas = mountEl.querySelector('[data-role="canvas"]');
  const statsEl = mountEl.querySelector('[data-role="word-stats"]');
  const formatReadoutEl = mountEl.querySelector('[data-role="format-readout"]');
  const blockSelect = mountEl.querySelector('[data-role="block-style"]');
  const fontSelect = mountEl.querySelector('[data-role="font-family"]');
  const sizeSelect = mountEl.querySelector('[data-role="font-size"]');
  const foreMenu = mountEl.querySelector('[data-role="fore-menu"]');
  const hiliteMenu = mountEl.querySelector('[data-role="hilite-menu"]');
  const foreIndicator = mountEl.querySelector('[data-role="fore-indicator"]');
  const hiliteIndicator = mountEl.querySelector('[data-role="hilite-indicator"]');
  const foreCustomInput = mountEl.querySelector('[data-role="fore-custom"]');
  const hiliteCustomInput = mountEl.querySelector('[data-role="hilite-custom"]');
  const foreToggleBtn = mountEl.querySelector('[data-action="toggle-fore-menu"]');
  const hiliteToggleBtn = mountEl.querySelector('[data-action="toggle-hilite-menu"]');
  const focusToggleBtn = mountEl.querySelector('[data-action="toggle-focus"]');
  const focusIconEl = mountEl.querySelector('[data-role="focus-icon"]');
  const focusLabelEl = mountEl.querySelector('[data-role="focus-label"]');
  const linkBar = mountEl.querySelector('[data-role="link-bar"]');
  const linkInput = mountEl.querySelector('[data-role="link-input"]');
  const linkError = mountEl.querySelector('[data-role="link-error"]');
  const unlinkBtn = mountEl.querySelector('[data-action="unlink"]');

  let savedRange = null;

  try {
    document.execCommand("defaultParagraphSeparator", false, "p");
  } catch {}

  const setEditorMenuScrollLock = (locked) => {
    document.documentElement.classList.toggle("editor-menu-locked", Boolean(locked));
    document.body.classList.toggle("editor-menu-locked", Boolean(locked));
  };

  const clampMenuToViewport = (menuEl) => {
    if (!menuEl || menuEl.classList.contains("hidden")) return;
    menuEl.style.left = "";
    menuEl.style.right = "";
    const rect = menuEl.getBoundingClientRect();
    const vw = window.innerWidth || 1024;
    if (rect.right > vw - 10) {
      menuEl.style.left = "auto";
      menuEl.style.right = "0";
      const rect2 = menuEl.getBoundingClientRect();
      if (rect2.left < 10) {
        menuEl.style.right = `${Math.round(rect2.left - 10)}px`;
      }
    } else if (rect.left < 10) {
      menuEl.style.left = `${Math.round(10 - rect.left)}px`;
      menuEl.style.right = "auto";
    }
  };

  const closeColorMenus = () => {
    foreMenu?.classList.add("hidden");
    hiliteMenu?.classList.add("hidden");
    foreToggleBtn?.setAttribute("aria-expanded", "false");
    hiliteToggleBtn?.setAttribute("aria-expanded", "false");
    setEditorMenuScrollLock(false);
  };

  const setFocusMode = (next) => {
    isFocusMode = Boolean(next);
    shell?.classList.toggle("is-focus-mode", isFocusMode);
    if (toolbarEl) {
      toolbarEl.classList.toggle("lg:sticky", !isFocusMode);
      toolbarEl.classList.toggle("lg:top-[121px]", !isFocusMode);
      toolbarEl.classList.toggle("z-10", !isFocusMode);
      toolbarEl.classList.toggle("sticky", isFocusMode);
      toolbarEl.classList.toggle("top-0", isFocusMode);
      toolbarEl.classList.toggle("z-20", isFocusMode);
    }
    if (focusIconEl) focusIconEl.innerHTML = btnIcon(isFocusMode ? "minimize" : "maximize");
    if (focusLabelEl) focusLabelEl.textContent = isFocusMode ? "Keluar Fokus" : "Fokus";
    focusToggleBtn?.classList.toggle("is-active", isFocusMode);
    document.documentElement.classList.toggle("editor-focus-locked", isFocusMode);
    document.body.classList.toggle("editor-focus-locked", isFocusMode);
    if (isFocusMode) canvas.focus({ preventScroll: true });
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
    const sel = window.getSelection();
    if (!sel) return;
    if (savedRange) {
      try {
        sel.removeAllRanges();
        sel.addRange(savedRange);
        return;
      } catch {}
    }
    if (sel.rangeCount === 0 || !canvas.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(canvas);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
      savedRange = range.cloneRange();
    }
  };

  const getActiveElementAtCursor = () => {
    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : savedRange;
    if (!range) return canvas;
    let node = range.startContainer;
    if (!node || !canvas.contains(node)) return canvas;
    if (node.nodeType === Node.ELEMENT_NODE && node.childNodes.length > 0) {
      const idx = Math.min(range.startOffset, node.childNodes.length - 1);
      let candidate = node.childNodes[idx];
      while (candidate && candidate.nodeType === Node.ELEMENT_NODE && candidate.firstChild && candidate.childNodes.length === 1 && candidate.firstChild.nodeType === Node.ELEMENT_NODE) {
        candidate = candidate.firstChild;
      }
      if (candidate) node = candidate;
    }
    return node.nodeType === Node.ELEMENT_NODE ? node : (node.parentElement || canvas);
  };

  const getClosestAnchor = () => {
    const el = getActiveElementAtCursor();
    return el && typeof el.closest === "function" ? el.closest("a[href]") : null;
  };

  const updateSwatchActiveRing = () => {
    mountEl.querySelectorAll("[data-fore-swatch]").forEach((btn) => {
      const match = btn.getAttribute("data-fore-swatch")?.toLowerCase() === activeTextColor.toLowerCase();
      btn.classList.toggle("ring-2", match);
      btn.classList.toggle("ring-parliament-900", match);
      btn.classList.toggle("ring-offset-1", match);
    });
    mountEl.querySelectorAll("[data-hilite-swatch]").forEach((btn) => {
      const match = btn.getAttribute("data-hilite-swatch")?.toLowerCase() === activeHiliteColor.toLowerCase();
      btn.classList.toggle("ring-2", match);
      btn.classList.toggle("ring-parliament-900", match);
      btn.classList.toggle("ring-offset-1", match);
    });
  };

  const updateStats = () => {
    const plain = htmlToPlainText(canvas.innerHTML);
    const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    const chars = plain.length;
    const htmlLen = sanitizeRichHtml(canvas.innerHTML).length;
    const mins = Math.max(1, Math.ceil(words / 180));
    const overLimit = htmlLen > 38000;
    statsEl.textContent = overLimit
      ? `${words} kata · Melebihi batas ukuran (${htmlLen.toLocaleString("id-ID")} / 38.000 karakter HTML)`
      : `${words} kata · ${chars} karakter · ${mins} menit baca`;
    statsEl.classList.toggle("text-red-700", overLimit);
    statsEl.classList.toggle("font-semibold", overLimit);
  };

  const emitChange = () => {
    updateStats();
    onChange?.();
  };

  const syncToolbarState = () => {
    captureSelection();
    const cmds = ["bold", "italic", "underline", "strikeThrough", "justifyLeft", "justifyCenter", "justifyRight", "justifyFull", "insertUnorderedList", "insertOrderedList"];
    cmds.forEach((cmd) => {
      const btn = mountEl.querySelector(`[data-cmd="${cmd}"]`);
      if (!btn) return;
      let active = false;
      try { active = document.queryCommandState(cmd); } catch {}
      btn.classList.toggle("is-active", Boolean(active));
    });

    const quoteBtn = mountEl.querySelector('[data-action="quote"]');
    try {
      const fmt = String(document.queryCommandValue("formatBlock") || "p").replace(/[<>]/g, "").toUpperCase();
      blockSelect.value = ["P", "H2", "H3", "BLOCKQUOTE"].includes(fmt) ? fmt : "P";
      quoteBtn?.classList.toggle("is-active", fmt === "BLOCKQUOTE");
    } catch {}

    const activeEl = getActiveElementAtCursor();
    if (activeEl) {
      const computed = window.getComputedStyle(activeEl);
      const primaryFamily = String(computed.fontFamily || "").split(",")[0].replace(/['"]/g, "").trim().toLowerCase();
      const matchedFont = EDITOR_FONT_OPTIONS.find((opt) => opt.key === primaryFamily) || EDITOR_FONT_OPTIONS[0];
      if (fontSelect && matchedFont) fontSelect.value = matchedFont.value;

      const computedPx = Math.round(parseFloat(computed.fontSize || "15"));
      let matchedSize = EDITOR_SIZE_OPTIONS[2];
      if (sizeSelect && Number.isFinite(computedPx)) {
        matchedSize = EDITOR_SIZE_OPTIONS.reduce((best, opt) => (
          Math.abs(opt.px - computedPx) < Math.abs(best.px - computedPx) ? opt : best
        ), EDITOR_SIZE_OPTIONS[2]);
        sizeSelect.value = matchedSize.value;
      }
      if (formatReadoutEl) {
        formatReadoutEl.textContent = `${matchedFont.label} · ${matchedSize.label} px`;
      }
    }
  };

  const exec = (cmd, val = null, { restore = false, useCss = true } = {}) => {
    if (restore) restoreSelection();
    else canvas.focus({ preventScroll: true });
    try {
      document.execCommand("styleWithCSS", false, useCss);
    } catch {}
    try {
      document.execCommand(cmd, false, val);
    } catch {}
    captureSelection();
    syncToolbarState();
    emitChange();
  };

  const showLiveColorSelection = () => {
    canvas.classList.add("is-color-live");
  };

  const clearLiveColorSelection = () => {
    canvas.classList.remove("is-color-live");
  };

  const applyForeColor = (hex) => {
    const clean = sanitizeColor(hex);
    if (!clean) return;
    activeTextColor = clean;
    if (foreIndicator) foreIndicator.style.backgroundColor = clean;
    if (foreCustomInput && /^#[0-9a-f]{6}$/i.test(clean)) foreCustomInput.value = clean;
    updateSwatchActiveRing();
    showLiveColorSelection();
    exec("foreColor", clean, { restore: true, useCss: true });
  };

  const applyHiliteColor = (hex) => {
    restoreSelection();
    showLiveColorSelection();
    try { document.execCommand("styleWithCSS", false, true); } catch {}
    if (!hex || hex === "transparent") {
      try {
        if (!document.execCommand("hiliteColor", false, "transparent")) {
          document.execCommand("backColor", false, "transparent");
        }
      } catch {}
    } else {
      const clean = sanitizeColor(hex);
      if (!clean) return;
      activeHiliteColor = clean;
      if (hiliteIndicator) hiliteIndicator.style.backgroundColor = clean;
      if (hiliteCustomInput && /^#[0-9a-f]{6}$/i.test(clean)) hiliteCustomInput.value = clean;
      updateSwatchActiveRing();
      try {
        if (!document.execCommand("hiliteColor", false, clean)) {
          document.execCommand("backColor", false, clean);
        }
      } catch {}
    }
    captureSelection();
    syncToolbarState();
    emitChange();
  };

  const applyFontFamily = (fontName) => {
    const cleanName = String(fontName || "").trim();
    const safeStack = sanitizeFontFamily(cleanName);
    if (!safeStack) return;
    exec("fontName", cleanName, { restore: true, useCss: true });
  };

  const applyFontSizePx = (pxValue) => {
    const safeSize = sanitizeFontSize(pxValue);
    if (!safeSize) return;
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;

    if (sel.isCollapsed) {
      const span = document.createElement("span");
      span.style.fontSize = safeSize;
      const zws = document.createTextNode("\u200B");
      span.appendChild(zws);
      const range = sel.getRangeAt(0);
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(zws, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRange = nextRange.cloneRange();
      syncToolbarState();
      emitChange();
      return;
    }

    try { document.execCommand("styleWithCSS", false, false); } catch {}
    try { document.execCommand("fontSize", false, "7"); } catch {}

    const createdSpans = [];
    canvas.querySelectorAll('font[size="7"]').forEach((fontEl) => {
      const span = document.createElement("span");
      span.style.fontSize = safeSize;
      const existingColor = sanitizeColor(fontEl.getAttribute("color") || fontEl.style.color);
      if (existingColor) span.style.color = existingColor;
      const existingBg = sanitizeColor(fontEl.style.backgroundColor);
      if (existingBg) span.style.backgroundColor = existingBg;
      const existingFace = sanitizeFontFamily(fontEl.getAttribute("face") || fontEl.style.fontFamily);
      if (existingFace) span.style.fontFamily = existingFace;
      while (fontEl.firstChild) span.appendChild(fontEl.firstChild);
      fontEl.replaceWith(span);
      createdSpans.push(span);
    });

    if (createdSpans.length === 1) {
      const nextRange = document.createRange();
      nextRange.selectNodeContents(createdSpans[0]);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRange = nextRange.cloneRange();
    } else if (createdSpans.length > 1) {
      const first = createdSpans[0];
      const last = createdSpans[createdSpans.length - 1];
      const nextRange = document.createRange();
      nextRange.setStart(first, 0);
      nextRange.setEnd(last, last.childNodes.length);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRange = nextRange.cloneRange();
    }

    try { document.execCommand("styleWithCSS", false, true); } catch {}
    syncToolbarState();
    emitChange();
  };

  const stepFontSize = (delta) => {
    const currentIdx = Math.max(0, EDITOR_SIZE_OPTIONS.findIndex((opt) => opt.value === sizeSelect.value));
    const nextIdx = Math.min(EDITOR_SIZE_OPTIONS.length - 1, Math.max(0, currentIdx + delta));
    const nextOpt = EDITOR_SIZE_OPTIONS[nextIdx];
    if (nextOpt) {
      sizeSelect.value = nextOpt.value;
      applyFontSizePx(nextOpt.value);
    }
  };

  canvas.innerHTML = sanitizeRichHtml(initialHtml) || "";
  updateStats();
  updateSwatchActiveRing();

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
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (canvas.contains(range.commonAncestorContainer)) {
      savedRange = range.cloneRange();
    }
  };
  document.addEventListener("selectionchange", onDocSelectionChange);

  const onDocClickOutside = (e) => {
    if (!mountEl.isConnected) {
      document.removeEventListener("mousedown", onDocClickOutside);
      return;
    }
    let closedAny = false;
    if (foreMenu && !foreMenu.classList.contains("hidden") && !foreMenu.contains(e.target) && !foreToggleBtn?.contains(e.target)) {
      foreMenu.classList.add("hidden");
      foreToggleBtn?.setAttribute("aria-expanded", "false");
      closedAny = true;
    }
    if (hiliteMenu && !hiliteMenu.classList.contains("hidden") && !hiliteMenu.contains(e.target) && !hiliteToggleBtn?.contains(e.target)) {
      hiliteMenu.classList.add("hidden");
      hiliteToggleBtn?.setAttribute("aria-expanded", "false");
      closedAny = true;
    }
    if (closedAny && foreMenu?.classList.contains("hidden") && hiliteMenu?.classList.contains("hidden")) {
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
      } else if (!linkBar?.classList.contains("hidden")) {
        linkBar.classList.add("hidden");
        restoreSelection();
      } else if (isFocusMode) {
        setFocusMode(false);
      }
    }
  };
  document.addEventListener("keydown", onDocKeyDown);

  sheetWrap?.addEventListener("mousedown", (e) => {
    if (e.target === sheetWrap) {
      e.preventDefault();
      restoreSelection();
    }
  });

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

  mountEl.querySelector('[data-action="size-dec"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="size-dec"]')?.addEventListener("click", () => {
    closeColorMenus();
    stepFontSize(-1);
  });

  mountEl.querySelector('[data-action="size-inc"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="size-inc"]')?.addEventListener("click", () => {
    closeColorMenus();
    stepFontSize(1);
  });

  [blockSelect, fontSelect, sizeSelect].forEach((selEl) => {
    selEl?.addEventListener("mousedown", captureSelection);
  });

  blockSelect?.addEventListener("change", () => {
    exec("formatBlock", blockSelect.value, { restore: true });
  });

  fontSelect?.addEventListener("change", () => {
    if (fontSelect.value) {
      applyFontFamily(fontSelect.value);
    }
  });

  sizeSelect?.addEventListener("change", () => {
    if (sizeSelect.value) {
      applyFontSizePx(sizeSelect.value);
    }
  });

  mountEl.querySelector('[data-action="apply-active-fore"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="apply-active-fore"]')?.addEventListener("click", () => {
    closeColorMenus();
    applyForeColor(activeTextColor);
  });

  foreToggleBtn?.addEventListener("mousedown", (e) => {
    e.preventDefault();
    captureSelection();
  });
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
    btn.addEventListener("click", () => {
      const hex = btn.getAttribute("data-fore-swatch");
      applyForeColor(hex);
      closeColorMenus();
    });
  });

  foreCustomInput?.addEventListener("mousedown", captureSelection);
  foreCustomInput?.addEventListener("input", () => {
    applyForeColor(foreCustomInput.value);
  });
  foreCustomInput?.addEventListener("change", () => {
    applyForeColor(foreCustomInput.value);
    closeColorMenus();
  });

  mountEl.querySelector('[data-action="reset-fore"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="reset-fore"]')?.addEventListener("click", () => {
    applyForeColor("#1e293b");
    closeColorMenus();
  });

  mountEl.querySelector('[data-action="apply-active-hilite"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="apply-active-hilite"]')?.addEventListener("click", () => {
    closeColorMenus();
    applyHiliteColor(activeHiliteColor);
  });

  hiliteToggleBtn?.addEventListener("mousedown", (e) => {
    e.preventDefault();
    captureSelection();
  });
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
    btn.addEventListener("click", () => {
      const hex = btn.getAttribute("data-hilite-swatch");
      applyHiliteColor(hex);
      closeColorMenus();
    });
  });

  hiliteCustomInput?.addEventListener("mousedown", captureSelection);
  hiliteCustomInput?.addEventListener("input", () => {
    applyHiliteColor(hiliteCustomInput.value);
  });
  hiliteCustomInput?.addEventListener("change", () => {
    applyHiliteColor(hiliteCustomInput.value);
    closeColorMenus();
  });

  mountEl.querySelector('[data-action="clear-hilite"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="clear-hilite"]')?.addEventListener("click", () => {
    applyHiliteColor("transparent");
    closeColorMenus();
  });

  focusToggleBtn?.addEventListener("mousedown", (e) => e.preventDefault());
  focusToggleBtn?.addEventListener("click", () => {
    closeColorMenus();
    setFocusMode(!isFocusMode);
  });

  mountEl.querySelector('[data-action="toggle-link"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="toggle-link"]')?.addEventListener("click", () => {
    closeColorMenus();
    captureSelection();
    const existingAnchor = getClosestAnchor();
    const hidden = linkBar.classList.toggle("hidden");
    if (!hidden) {
      linkError.classList.add("hidden");
      linkInput.value = existingAnchor?.getAttribute("href") || "";
      unlinkBtn?.classList.toggle("hidden", !existingAnchor);
      linkInput.focus();
      linkInput.select();
    }
  });

  const applyLink = () => {
    const url = safeHref(linkInput.value);
    if (!url) {
      linkError.textContent = "Masukkan tautan diawali https:// atau http:// dengan domain yang valid.";
      linkError.classList.remove("hidden");
      linkInput.focus();
      return;
    }
    linkError.classList.add("hidden");
    restoreSelection();
    const existingAnchor = getClosestAnchor();
    if (existingAnchor) {
      existingAnchor.setAttribute("href", url);
      existingAnchor.setAttribute("target", "_blank");
      existingAnchor.setAttribute("rel", "noopener noreferrer");
      emitChange();
    } else {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        const safeLabel = url.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        exec("insertHTML", `<a href="${safeLabel}" target="_blank" rel="noopener noreferrer">${safeLabel}</a>`);
      } else {
        exec("createLink", url);
      }
    }
    linkBar.classList.add("hidden");
  };

  mountEl.querySelector('[data-action="apply-link"]')?.addEventListener("click", applyLink);
  unlinkBtn?.addEventListener("click", () => {
    restoreSelection();
    exec("unlink", null, { restore: true });
    linkBar.classList.add("hidden");
  });
  mountEl.querySelector('[data-action="cancel-link"]')?.addEventListener("click", () => {
    linkBar.classList.add("hidden");
    restoreSelection();
  });
  linkInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyLink();
    }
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

  canvas.addEventListener("input", () => {
    syncToolbarState();
    emitChange();
  });
  canvas.addEventListener("keyup", syncToolbarState);
  canvas.addEventListener("mouseup", syncToolbarState);

  canvas.addEventListener("paste", (e) => {
    e.preventDefault();
    const html = (e.clipboardData?.getData("text/html") || "").slice(0, 120000);
    const text = (e.clipboardData?.getData("text/plain") || "").slice(0, 40000);
    const cleaned = html ? sanitizeRichHtml(html) : plainTextToHtml(text);
    exec("insertHTML", cleaned);
  });

  canvas.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
    }
  });

  return {
    getHtml: () => sanitizeRichHtml(canvas.innerHTML),
    getPlainText: () => htmlToPlainText(canvas.innerHTML),
    setHtml: (html) => {
      canvas.innerHTML = sanitizeRichHtml(html) || "";
      updateStats();
    },
    exitFocusMode: () => {
      if (isFocusMode) setFocusMode(false);
    },
    focus: () => canvas.focus(),
    canvas
  };
}
