const ALLOWED_TAGS = new Set([
  "P", "BR", "H2", "H3", "H4", "STRONG", "B", "EM", "I", "U", "S", "STRIKE",
  "SUB", "SUP", "MARK", "CODE", "PRE", "BLOCKQUOTE", "UL", "OL", "LI", "HR",
  "SPAN", "A", "DIV", "FIGURE", "FIGCAPTION", "IMG", "TABLE", "THEAD", "TBODY",
  "TR", "TH", "TD", "ASIDE"
]);

const ALLOWED_ALIGN = new Set(["left", "center", "right", "justify"]);
const ALLOWED_LINE_HEIGHT = new Set(["1.15", "1.3", "1.4", "1.5", "1.6", "1.65", "1.75", "1.8", "2", "2.0", "2.2"]);
const ALLOWED_LETTER_SPACING = new Set(["0em", "0px", "-0.02em", "0.02em", "0.05em", "0.1em"]);
const ALLOWED_TEXT_TRANSFORM = new Set(["uppercase", "lowercase", "capitalize"]);
const ALLOWED_CALLOUT = new Set(["info", "fact", "quote", "note"]);
const ALLOWED_FIG_ALIGN = new Set(["left", "center", "right", "full"]);
const ALLOWED_FIG_SIZE = new Set(["sm", "md", "lg", "full"]);

const FONT_FAMILY_MAP = {
  "newsreader": "'Newsreader', Georgia, serif",
  "merriweather": "'Merriweather', Georgia, serif",
  "lora": "'Lora', Georgia, serif",
  "source serif 4": "'Source Serif 4', Georgia, serif",
  "playfair display": "'Playfair Display', Georgia, serif",
  "pt serif": "'PT Serif', Georgia, serif",
  "georgia": "Georgia, serif",
  "times new roman": "'Times New Roman', Times, serif",
  "times": "'Times New Roman', Times, serif",
  "ibm plex sans": "'IBM Plex Sans', system-ui, sans-serif",
  "plus jakarta sans": "'Plus Jakarta Sans', system-ui, sans-serif",
  "inter": "'Inter', system-ui, sans-serif",
  "roboto": "'Roboto', Arial, sans-serif",
  "open sans": "'Open Sans', Arial, sans-serif",
  "poppins": "'Poppins', system-ui, sans-serif",
  "montserrat": "'Montserrat', system-ui, sans-serif",
  "arial": "Arial, Helvetica, sans-serif",
  "helvetica": "Arial, Helvetica, sans-serif",
  "calibri": "Calibri, 'Segoe UI', sans-serif",
  "segoe ui": "Calibri, 'Segoe UI', sans-serif",
  "verdana": "Verdana, Geneva, sans-serif",
  "tahoma": "Tahoma, Geneva, sans-serif",
  "trebuchet ms": "'Trebuchet MS', sans-serif",
  "ibm plex mono": "'IBM Plex Mono', monospace",
  "courier new": "'Courier New', Courier, monospace",
  "courier": "'Courier New', Courier, monospace"
};

const LEGACY_FONT_SIZE_MAP = {
  "1": "12px", "2": "13px", "3": "15px", "4": "17px", "5": "20px", "6": "24px", "7": "32px"
};

const NAMED_FONT_SIZE_MAP = {
  "xx-small": "10px", "x-small": "12px", "small": "13px", "medium": "15px",
  "large": "18px", "x-large": "22px", "xx-large": "28px", "-webkit-xxx-large": "36px"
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

function safeHttpsImageSrc(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 1000 || /\s/.test(s)) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "https:" && u.hostname && u.hostname.includes(".")) return u.href;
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
    if (r <= 255 && g <= 255 && b <= 255 && a <= 1) return `rgba(${r},${g},${b},${a})`;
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
    if (n >= 10 && n <= 48) return `${n}px`;
  }
  const ptMatch = s.match(/^(\d{1,2}(?:\.\d{1,2})?)pt$/);
  if (ptMatch) {
    const n = Math.round(Number(ptMatch[1]) * 1.333);
    if (n >= 10 && n <= 48) return `${n}px`;
  }
  const remMatch = s.match(/^(\d(?:\.\d{1,3})?)rem$/);
  if (remMatch) {
    const n = Math.round(Number(remMatch[1]) * 16);
    if (n >= 10 && n <= 48) return `${n}px`;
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

  const lh = String(el.style?.lineHeight || "").trim();
  if (ALLOWED_LINE_HEIGHT.has(lh)) parts.push(`line-height:${lh}`);

  const ls = String(el.style?.letterSpacing || "").trim().toLowerCase();
  if (ALLOWED_LETTER_SPACING.has(ls) && ls !== "0em" && ls !== "0px") parts.push(`letter-spacing:${ls}`);

  const ti = String(el.style?.textIndent || "").trim().toLowerCase();
  if (ti === "2em" || ti === "32px") parts.push("text-indent:2em");

  const tt = String(el.style?.textTransform || "").trim().toLowerCase();
  if (ALLOWED_TEXT_TRANSFORM.has(tt)) parts.push(`text-transform:${tt}`);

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
  if (STRIP_SUBTREE_TAGS.has(tag)) return null;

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

  if (outTag === "img") {
    const src = safeHttpsImageSrc(node.getAttribute("src"));
    if (!src) return null;
    const img = doc.createElement("img");
    img.setAttribute("src", src);
    const alt = String(node.getAttribute("alt") || "").trim().slice(0, 250);
    if (alt) img.setAttribute("alt", alt);
    img.setAttribute("loading", "lazy");
    return img;
  }

  const out = doc.createElement(outTag);
  const style = sanitizeInlineStyle(node);
  if (style) out.setAttribute("style", style);

  if (outTag === "aside") {
    const callout = String(node.getAttribute("data-callout") || "info").trim().toLowerCase();
    out.setAttribute("data-callout", ALLOWED_CALLOUT.has(callout) ? callout : "info");
  }

  if (outTag === "figure") {
    const figAlign = String(node.getAttribute("data-align") || "").trim().toLowerCase();
    const figSize = String(node.getAttribute("data-size") || "").trim().toLowerCase();
    if (ALLOWED_FIG_ALIGN.has(figAlign)) out.setAttribute("data-align", figAlign);
    if (ALLOWED_FIG_SIZE.has(figSize)) out.setAttribute("data-size", figSize);
  }

  if (outTag === "td" || outTag === "th") {
    const colspan = Number(node.getAttribute("colspan") || 0);
    const rowspan = Number(node.getAttribute("rowspan") || 0);
    if (Number.isInteger(colspan) && colspan >= 2 && colspan <= 10) out.setAttribute("colspan", String(colspan));
    if (Number.isInteger(rowspan) && rowspan >= 2 && rowspan <= 10) out.setAttribute("rowspan", String(rowspan));
  }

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

  if (outTag === "figure" && !out.querySelector("img")) return null;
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
