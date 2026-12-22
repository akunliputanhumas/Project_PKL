const ALLOWED_TAGS = new Set([
  "P", "BR", "H2", "H3", "H4", "STRONG", "B", "EM", "I", "U", "S", "STRIKE",
  "SUB", "SUP", "MARK", "BLOCKQUOTE", "UL", "OL", "LI", "HR", "SPAN", "A", "DIV",
  "FIGURE", "FIGCAPTION", "IMG", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD", "ASIDE"
]);

const ALLOWED_ALIGN = new Set(["left", "center", "right", "justify"]);
const ALLOWED_LINE_HEIGHT = new Set(["1.4", "1.5", "1.6", "1.75", "1.8", "2", "2.0"]);
const ALLOWED_CALLOUT = new Set(["info", "fact", "quote"]);

const SPECIAL_SYMBOLS = [
  { label: "BREBES — ", insert: "BREBES — ", title: "Sisipkan dateline Brebes" },
  { label: "—", insert: "—", title: "Em dash (tanda pisah panjang)" },
  { label: "–", insert: "–", title: "En dash (rentang angka/tahun)" },
  { label: "“…”", insert: "“...”", title: "Tanda kutip redaksi" },
  { label: "Rp ", insert: "Rp ", title: "Rupiah" },
  { label: "°", insert: "°", title: "Derajat" },
  { label: "±", insert: "±", title: "Kurang lebih" },
  { label: "×", insert: "×", title: "Kali" },
  { label: "²", insert: "²", title: "Kuadrat" },
  { label: "³", insert: "³", title: "Kubik" },
  { label: "§", insert: "§", title: "Pasal" },
  { label: "•", insert: "• ", title: "Poin peluru" },
  { label: "→", insert: "→", title: "Panah kanan" },
  { label: "©", insert: "©", title: "Hak cipta" }
];

const NEWS_TEMPLATES = [
  {
    id: "paripurna",
    label: "Rapat Paripurna",
    html: `<p>BREBES — Dewan Perwakilan Rakyat Daerah (DPRD) Kabupaten Brebes menggelar Rapat Paripurna dengan agenda [tulis agenda utama] di Ruang Sidang Utama Gedung DPRD Kabupaten Brebes.</p><p>Rapat yang dipimpin oleh [nama pimpinan sidang] tersebut dihadiri oleh jajaran anggota dewan lintas fraksi, perwakilan Pemerintah Kabupaten Brebes, serta unsur Forkopimda.</p><h2>Pokok Pembahasan dan Keputusan</h2><p>[Uraikan poin keputusan utama, pandangan fraksi, atau kesepakatan strategis dalam sidang.]</p><blockquote>"[Masukkan kutipan langsung pimpinan rapat atau juru bicara fraksi di sini.]"</blockquote><p>Selanjutnya, hasil keputusan Rapat Paripurna ini akan ditindaklanjuti sesuai mekanisme peraturan perundang-undangan yang berlaku.</p>`
  },
  {
    id: "komisi",
    label: "Rapat Kerja Komisi / Banggar",
    html: `<p>BREBES — [Komisi I/II/III/IV / Badan Anggaran] DPRD Kabupaten Brebes melaksanakan rapat kerja bersama [nama OPD mitra kerja] di Ruang Rapat Gedung DPRD Kabupaten Brebes.</p><p>Rapat kerja difokuskan pada evaluasi capaian program berjalan, serapan anggaran, serta pemetaan kendala teknis pelayanan masyarakat di lapangan.</p><h2>Catatan dan Rekomendasi Dewan</h2><ul><li>[Poin rekomendasi atau catatan pertama]</li><li>[Poin rekomendasi atau catatan kedua]</li><li>[Target tindak lanjut bersama perangkat daerah]</li></ul><blockquote>"[Masukkan kutipan langsung Ketua/Anggota Komisi di sini.]"</blockquote><p>Komisi menjadwalkan pemantauan lanjutan guna memastikan seluruh rekomendasi dijalankan secara terukur.</p>`
  },
  {
    id: "kunker",
    label: "Kunjungan Kerja / Sidak",
    html: `<p>BREBES — Jajaran [Komisi / Pimpinan] DPRD Kabupaten Brebes melaksanakan kunjungan kerja lapangan ke [nama lokasi/fasilitas/daerah] guna meninjau langsung kondisi di lapangan.</p><p>Dalam peninjauan tersebut, rombongan berdialog bersama pengelola, petugas teknis, dan warga setempat untuk menghimpun data faktual mengenai mutu layanan dan kebutuhan mendesak.</p><h2>Temuan Lapangan</h2><p>[Uraikan kondisi riil yang ditemukan di lokasi serta masukan masyarakat.]</p><aside data-callout="fact"><p><strong>Fakta Singkat Kunjungan:</strong></p><ul><li>Lokasi: [Isi lokasi]</li><li>Fokus Peninjauan: [Isi fokus]</li><li>Tindak Lanjut: [Isi rencana tindak lanjut]</li></ul></aside><p>Seluruh catatan lapangan akan dibawa ke rapat kerja bersama perangkat daerah terkait untuk segera ditindaklanjuti.</p>`
  },
  {
    id: "reses",
    label: "Reses & Serap Aspirasi",
    html: `<p>BREBES — Anggota DPRD Kabupaten Brebes menggelar kegiatan reses di [nama desa/kecamatan, Daerah Pemilihan ...] untuk menjaring secara langsung aspirasi dan usulan pembangunan masyarakat.</p><p>Dialog terbuka yang dihadiri perangkat desa, tokoh masyarakat, kelompok tani, dan perwakilan warga tersebut menampung berbagai usulan prioritas di bidang infrastruktur, pendidikan, kesehatan, serta pemberdayaan ekonomi.</p><h2>Usulan Prioritas Warga</h2><ul><li>[Usulan infrastruktur/irigasi/jalan]</li><li>[Usulan layanan publik/ekonomi lokal]</li></ul><blockquote>"[Masukkan kutipan langsung anggota dewan saat dialog reses.]"</blockquote><p>Seluruh masukan masyarakat dihimpun dalam Pokok-Pokok Pikiran (Pokir) DPRD untuk dikawal dalam penyusunan rencana kerja pemerintah daerah.</p>`
  },
  {
    id: "audiensi",
    label: "Audiensi Masyarakat",
    html: `<p>BREBES — DPRD Kabupaten Brebes menerima audiensi dari [nama organisasi/komunitas/perwakilan warga] di Gedung DPRD Kabupaten Brebes guna mendengarkan penyampaian aspirasi secara langsung.</p><p>Pertemuan diterima oleh [pimpinan/komisi penerima] bersama perangkat daerah terkait untuk mencari solusi bersama yang konstruktif dan sesuai ketentuan berlaku.</p><h2>Hasil Pertemuan</h2><p>[Rangkum poin tuntutan/masukan warga serta tanggapan resmi dari DPRD dan OPD terkait.]</p><blockquote>"[Masukkan kutipan resmi tanggapan DPRD.]"</blockquote><p>DPRD Kabupaten Brebes berkomitmen terus mengawal tindak lanjut hasil audiensi hingga terealisasi di lapangan.</p>`
  }
];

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

function safeHttpsImageSrc(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 1000 || /\s/.test(s)) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "https:" && u.hostname && u.hostname.includes(".")) {
      return u.href;
    }
  } catch {}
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

  if (outTag === "figure" && !out.querySelector("img")) {
    return null;
  }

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
    minimize: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
    image: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
    table: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
    callout: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="8" x2="7" y2="16"/><line x1="11" y1="9" x2="17" y2="9"/><line x1="11" y1="13" x2="17" y2="13"/></svg>`,
    users: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    template: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
    search: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    omega: `<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h5v-2a7 7 0 1 1 6 0v2h5"/></svg>`
  };
  return map[name] || "";
}

export function createRichEditor(mountEl, {
  initialHtml = "",
  placeholder = "Mulai tulis naskah berita di sini...",
  onChange = null,
  onUploadInlineImage = null,
  dewanList = []
} = {}) {
  if (!mountEl) return null;

  let activeTextColor = "#8C1D24";
  let activeHiliteColor = "#FEF08A";
  let isFocusMode = false;
  let caseCycleIdx = 0;

  mountEl.innerHTML = `
    <div data-role="editor-shell" class="editor-shell rounded-lg border border-slate-300 bg-white min-w-0 flex flex-col">
      <div data-role="toolbar" class="lg:sticky lg:top-[121px] z-10 bg-[#F8FAFC] border-b border-slate-200 px-2.5 sm:px-3 py-2 space-y-1.5 rounded-t-lg" role="toolbar" aria-label="Format Naskah">
        <div class="flex flex-wrap items-center gap-1">
          <div class="editor-tool-group">
            <button type="button" data-cmd="undo" class="editor-tool-btn" title="Urungkan (Ctrl+Z)" aria-label="Urungkan">${btnIcon("undo")}</button>
            <button type="button" data-cmd="redo" class="editor-tool-btn" title="Ulangi (Ctrl+Y)" aria-label="Ulangi">${btnIcon("redo")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <select data-role="block-style" aria-label="Gaya Paragraf" title="Gaya Paragraf" class="editor-tool-select">
              <option value="P">Paragraf</option>
              <option value="H2">Judul Bagian (H2)</option>
              <option value="H3">Subjudul (H3)</option>
              <option value="H4">Sub-Subjudul (H4)</option>
              <option value="BLOCKQUOTE">Kutipan</option>
            </select>
            <select data-role="font-family" aria-label="Jenis Huruf" title="Jenis Huruf" class="editor-tool-select w-[138px]">
              ${EDITOR_FONT_OPTIONS.map((f) => `<option value="${f.value}" style="font-family:${f.stack};">${f.label}</option>`).join("")}
            </select>
            <div class="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden">
              <button type="button" data-action="size-dec" class="inline-flex items-center justify-center w-[24px] h-[28px] text-[11px] font-bold text-slate-600 hover:bg-slate-100 border-r border-slate-200" title="Perkecil Huruf" aria-label="Perkecil Huruf">A-</button>
              <select data-role="font-size" aria-label="Ukuran Huruf" title="Ukuran Huruf (px)" class="h-[28px] bg-white px-1 text-xs font-semibold text-slate-800 focus:outline-none tabular-nums w-[48px]">
                ${EDITOR_SIZE_OPTIONS.map((s) => `<option value="${s.value}" ${s.value === "15px" ? "selected" : ""}>${s.label}</option>`).join("")}
              </select>
              <button type="button" data-action="size-inc" class="inline-flex items-center justify-center w-[24px] h-[28px] text-[11px] font-bold text-slate-700 hover:bg-slate-100 border-l border-slate-200" title="Perbesar Huruf" aria-label="Perbesar Huruf">A+</button>
            </div>
            <select data-role="line-height" aria-label="Spasi Baris" title="Spasi Baris" class="editor-tool-select w-[66px] tabular-nums">
              <option value="1.4">1.4×</option>
              <option value="1.6">1.6×</option>
              <option value="1.75" selected>1.75×</option>
              <option value="2.0">2.0×</option>
            </select>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-cmd="bold" class="editor-tool-btn font-bold text-[13px]" title="Tebal (Ctrl+B)" aria-label="Tebal">B</button>
            <button type="button" data-cmd="italic" class="editor-tool-btn italic font-serif text-[14px]" title="Miring (Ctrl+I)" aria-label="Miring">I</button>
            <button type="button" data-cmd="underline" class="editor-tool-btn underline text-[13px]" title="Garis Bawah (Ctrl+U)" aria-label="Garis Bawah">U</button>
            <button type="button" data-cmd="strikeThrough" class="editor-tool-btn line-through text-[13px]" title="Coret" aria-label="Coret">S</button>
            <button type="button" data-cmd="subscript" class="editor-tool-btn text-[11px] font-semibold" title="Subskrip (X₂)" aria-label="Subskrip">X<sub>2</sub></button>
            <button type="button" data-cmd="superscript" class="editor-tool-btn text-[11px] font-semibold" title="Superskrip (X²)" aria-label="Superskrip">X<sup>2</sup></button>
            <button type="button" data-action="cycle-case" class="editor-tool-btn text-[12px] font-bold" title="Ubah Huruf Besar / Kecil / Kapital Kata" aria-label="Ubah Kapitalisasi">Aa</button>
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
        </div>

        <div class="pt-1.5 border-t border-slate-200/80 flex flex-wrap items-center gap-1">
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
            <button type="button" data-panel-toggle="image-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-semibold" title="Sisipkan Foto Dokumentasi di Dalam Naskah" aria-label="Sisipkan Foto">${btnIcon("image")}<span class="hidden sm:inline">Foto</span></button>
            <button type="button" data-panel-toggle="table-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-semibold" title="Sisipkan Tabel Data" aria-label="Sisipkan Tabel">${btnIcon("table")}<span class="hidden sm:inline">Tabel</span></button>
            <button type="button" data-panel-toggle="callout-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-semibold" title="Sisipkan Kotak Info / Fakta Singkat" aria-label="Sisipkan Kotak Info">${btnIcon("callout")}<span class="hidden md:inline">Kotak Info</span></button>
            <button type="button" data-action="toggle-link" class="editor-tool-btn" title="Sisipkan / Sunting Tautan" aria-label="Sisipkan Tautan">${btnIcon("link")}</button>
            <button type="button" data-cmd="insertHorizontalRule" class="editor-tool-btn" title="Garis Pemisah" aria-label="Garis Pemisah">${btnIcon("hr")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-panel-toggle="dewan-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-semibold text-parliament-900" title="Sisipkan Nama Anggota / Pimpinan DPRD Resmi dari Database" aria-label="Sisipkan Nama Dewan">${btnIcon("users")}<span class="hidden sm:inline">Nama Dewan</span></button>
            <button type="button" data-panel-toggle="template-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-semibold" title="Sisipkan Kerangka Template Berita Resmi" aria-label="Template Berita">${btnIcon("template")}<span class="hidden md:inline">Template</span></button>
            <button type="button" data-panel-toggle="symbol-bar" class="editor-tool-btn" title="Sisipkan Simbol & Dateline" aria-label="Simbol Khusus">${btnIcon("omega")}</button>
            <button type="button" data-panel-toggle="find-bar" class="editor-tool-btn" title="Cari & Ganti Kata (Ctrl+H)" aria-label="Cari dan Ganti">${btnIcon("search")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-cmd="removeFormat" class="editor-tool-btn" title="Hapus Format" aria-label="Hapus Format">${btnIcon("clear")}</button>
            <button type="button" data-action="copy-plain" class="editor-tool-btn" title="Salin Naskah Polos ke Papan Klip" aria-label="Salin Naskah">${btnIcon("copy")}</button>
          </div>

          <div class="editor-tool-group ml-auto">
            <button type="button" data-action="toggle-focus" class="editor-tool-btn gap-1.5 px-2 text-xs font-medium" title="Mode Fokus Layar Penuh (Esc untuk keluar)" aria-label="Mode Fokus">
              <span data-role="focus-icon">${btnIcon("maximize")}</span>
              <span data-role="focus-label" class="hidden sm:inline">Fokus</span>
            </button>
          </div>
        </div>
      </div>

      <div data-role="link-bar" data-resource-bar class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-2">
        <input type="url" data-role="link-input" placeholder="https://dprd.brebeskab.go.id/..." class="field-input flex-1 min-w-[200px] h-8 text-xs" />
        <button type="button" data-action="apply-link" class="btn-primary h-8 min-h-0 px-3 text-xs">Pasang</button>
        <button type="button" data-action="unlink" class="hidden btn-ghost h-8 min-h-0 px-2.5 text-xs text-red-700 hover:bg-red-50">Hapus Tautan</button>
        <button type="button" data-action="cancel-link" class="btn-secondary h-8 min-h-0 px-2.5 text-xs">Batal</button>
        <span data-role="link-error" class="w-full text-xs text-red-700 hidden"></span>
      </div>

      <div data-role="image-bar" data-resource-bar class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold text-[#0B1F3A]">Sisipkan Foto Dokumentasi dalam Naskah</span>
          <div class="flex items-center gap-2">
            <input type="file" data-role="inline-img-file" accept="image/jpeg,image/png,image/webp" class="hidden" />
            <button type="button" data-action="upload-inline-img" class="btn-primary h-8 min-h-0 px-3 text-xs">Unggah Foto</button>
            <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs">Tutup</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="url" data-role="inline-img-url" placeholder="Atau tempel tautan foto https://..." class="field-input h-8 text-xs" />
          <input type="text" data-role="inline-img-caption" maxlength="250" placeholder="Keterangan foto (mis: Suasana rapat kerja di Ruang Komisi III)" class="field-input h-8 text-xs" />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span data-role="inline-img-status" class="text-xs text-slate-600">Pilih berkas JPG/PNG/WebP atau tempel tautan HTTPS lalu klik Sisipkan.</span>
          <button type="button" data-action="insert-inline-img" class="btn-secondary h-8 min-h-0 px-3 text-xs">Sisipkan ke Naskah</button>
        </div>
      </div>

      <div data-role="table-bar" data-resource-bar class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2.5 flex flex-wrap items-center gap-2.5">
        <span class="text-xs font-bold text-[#0B1F3A]">Sisipkan Tabel Data:</span>
        <label class="inline-flex items-center gap-1.5 text-xs text-slate-700">
          <span>Baris</span>
          <input type="number" data-role="tbl-rows" min="2" max="12" value="3" class="field-input h-8 w-16 text-xs text-center tabular-nums" />
        </label>
        <label class="inline-flex items-center gap-1.5 text-xs text-slate-700">
          <span>Kolom</span>
          <input type="number" data-role="tbl-cols" min="2" max="6" value="3" class="field-input h-8 w-16 text-xs text-center tabular-nums" />
        </label>
        <label class="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
          <input type="checkbox" data-role="tbl-header" checked class="rounded border-slate-300 text-parliament-900" />
          <span>Baris Judul</span>
        </label>
        <button type="button" data-action="insert-table" class="btn-primary h-8 min-h-0 px-3 text-xs">Sisipkan Tabel</button>
        <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs ml-auto">Tutup</button>
      </div>

      <div data-role="callout-bar" data-resource-bar class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2.5 flex flex-wrap items-center gap-2">
        <span class="text-xs font-bold text-[#0B1F3A]">Pilih Jenis Kotak Info:</span>
        <button type="button" data-insert-callout="info" class="btn-secondary h-8 min-h-0 px-3 text-xs gap-2"><span class="w-1.5 h-3.5 rounded-[1px] bg-[#0B1F3A] shrink-0" aria-hidden="true"></span><span>Info Resmi</span></button>
        <button type="button" data-insert-callout="fact" class="btn-secondary h-8 min-h-0 px-3 text-xs gap-2"><span class="w-1.5 h-3.5 rounded-[1px] bg-[#C99D44] shrink-0" aria-hidden="true"></span><span>Fakta &amp; Angka</span></button>
        <button type="button" data-insert-callout="quote" class="btn-secondary h-8 min-h-0 px-3 text-xs gap-2"><span class="w-1.5 h-3.5 rounded-[1px] bg-[#8C1D24] shrink-0" aria-hidden="true"></span><span>Sorotan Pernyataan</span></button>
        <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs ml-auto">Tutup</button>
      </div>

      <div data-role="dewan-bar" data-resource-bar class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2.5 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <input type="search" data-role="dewan-search" placeholder="Ketik nama anggota/pimpinan DPRD, komisi, atau fraksi..." class="field-input h-8 text-xs flex-1 min-w-[200px]" />
          <label class="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer shrink-0">
            <input type="checkbox" data-role="dewan-with-role" checked class="rounded border-slate-300 text-parliament-900" />
            <span>Sertakan Jabatan</span>
          </label>
          <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs">Tutup</button>
        </div>
        <div data-role="dewan-results" class="flex flex-wrap gap-1.5 max-h-[120px] overflow-y-auto overscroll-contain"></div>
      </div>

      <div data-role="template-bar" data-resource-bar class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold text-[#0B1F3A]">Sisipkan Kerangka Berita Standar DPRD:</span>
          <button type="button" data-close-bars class="btn-ghost h-7 min-h-0 px-2 text-xs">Tutup</button>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          ${NEWS_TEMPLATES.map((tpl) => `<button type="button" data-insert-tpl="${tpl.id}" class="btn-secondary h-8 min-h-0 px-3 text-xs">${tpl.label}</button>`).join("")}
        </div>
      </div>

      <div data-role="symbol-bar" data-resource-bar class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-1.5">
        <span class="text-xs font-bold text-[#0B1F3A] mr-1">Simbol &amp; Dateline:</span>
        ${SPECIAL_SYMBOLS.map((s, idx) => `<button type="button" data-insert-sym="${idx}" title="${s.title}" class="px-2 py-1 rounded border border-slate-300 bg-white hover:border-[#0B1F3A] hover:text-[#0B1F3A] text-xs font-semibold text-slate-800">${s.label}</button>`).join("")}
        <button type="button" data-close-bars class="btn-ghost h-7 min-h-0 px-2 text-xs ml-auto">Tutup</button>
      </div>

      <div data-role="find-bar" data-resource-bar class="hidden bg-slate-50 border-b border-slate-200 px-3 py-2.5 flex flex-wrap items-center gap-2">
        <input type="text" data-role="find-query" placeholder="Cari kata..." class="field-input h-8 text-xs w-40 sm:w-48" />
        <input type="text" data-role="replace-query" placeholder="Ganti dengan..." class="field-input h-8 text-xs w-40 sm:w-48" />
        <button type="button" data-action="replace-one" class="btn-secondary h-8 min-h-0 px-2.5 text-xs">Ganti Satu</button>
        <button type="button" data-action="replace-all" class="btn-primary h-8 min-h-0 px-2.5 text-xs">Ganti Semua</button>
        <span data-role="find-status" class="text-xs text-slate-600 tabular-nums"></span>
        <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs ml-auto">Tutup</button>
      </div>

      <div data-role="sheet-wrap" class="bg-[#F1F5F9] p-3 sm:p-6 overflow-x-hidden min-w-0 flex-1">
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
  const lineHeightSelect = mountEl.querySelector('[data-role="line-height"]');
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
    const cmds = ["bold", "italic", "underline", "strikeThrough", "subscript", "superscript", "justifyLeft", "justifyCenter", "justifyRight", "justifyFull", "insertUnorderedList", "insertOrderedList"];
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
      blockSelect.value = ["P", "H2", "H3", "H4", "BLOCKQUOTE"].includes(fmt) ? fmt : "P";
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

  const closeResourceBars = () => {
    mountEl.querySelectorAll("[data-resource-bar]").forEach((bar) => bar.classList.add("hidden"));
    mountEl.querySelectorAll("[data-panel-toggle]").forEach((btn) => btn.classList.remove("is-active"));
  };

  const openResourceBar = (roleName) => {
    closeColorMenus();
    captureSelection();
    const target = mountEl.querySelector(`[data-role="${roleName}"]`);
    if (!target) return;
    const willOpen = target.classList.contains("hidden");
    closeResourceBars();
    if (willOpen) {
      target.classList.remove("hidden");
      mountEl.querySelector(`[data-panel-toggle="${roleName}"]`)?.classList.add("is-active");
      const firstInput = target.querySelector("input:not([type='file']):not([type='checkbox'])");
      if (firstInput) firstInput.focus();
      if (roleName === "dewan-bar") renderDewanPickerResults("");
    }
  };

  mountEl.querySelectorAll("[data-panel-toggle]").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      captureSelection();
    });
    btn.addEventListener("click", () => {
      openResourceBar(btn.getAttribute("data-panel-toggle"));
    });
  });

  mountEl.querySelectorAll("[data-close-bars]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeResourceBars();
      restoreSelection();
    });
  });

  const escHtmlStr = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  // Line height control
  lineHeightSelect?.addEventListener("mousedown", captureSelection);
  lineHeightSelect?.addEventListener("change", () => {
    const val = String(lineHeightSelect.value || "1.75").trim();
    if (!ALLOWED_LINE_HEIGHT.has(val)) return;
    restoreSelection();
    const el = getActiveElementAtCursor();
    const block = el?.closest?.("p, h2, h3, h4, blockquote, li, aside") || canvas;
    if (block && block !== canvas) {
      block.style.lineHeight = val;
    } else {
      canvas.querySelectorAll("p").forEach((p) => { p.style.lineHeight = val; });
    }
    emitChange();
  });

  // Cycle text case (UPPER -> lower -> Title Case -> Sentence)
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
    let next = text;
    if (mode === 0) next = text.toUpperCase();
    else if (mode === 1) next = text.toLowerCase();
    else next = text.toLowerCase().replace(/(^|\s)([a-zà-ÿ])/g, (_, sp, ch) => `${sp}${ch.toUpperCase()}`);
    exec("insertText", next, { restore: false });
  });

  // Inline documentation image upload & insertion
  const inlineImgFile = mountEl.querySelector('[data-role="inline-img-file"]');
  const inlineImgUrlInput = mountEl.querySelector('[data-role="inline-img-url"]');
  const inlineImgCapInput = mountEl.querySelector('[data-role="inline-img-caption"]');
  const inlineImgStatus = mountEl.querySelector('[data-role="inline-img-status"]');
  const inlineImgUploadBtn = mountEl.querySelector('[data-action="upload-inline-img"]');

  const insertInlineFigure = (src, captionText) => {
    const safeSrc = safeHttpsImageSrc(src);
    if (!safeSrc) {
      if (inlineImgStatus) {
        inlineImgStatus.textContent = "Masukkan tautan foto berawalan https:// yang valid atau unggah file gambar.";
        inlineImgStatus.className = "text-xs text-red-700 font-medium";
      }
      return false;
    }
    const cleanCap = String(captionText || "").trim() || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes";
    const figHtml = `<figure><img src="${escHtmlStr(safeSrc)}" alt="${escHtmlStr(cleanCap)}" loading="lazy" /><figcaption>Foto: ${escHtmlStr(cleanCap)}</figcaption></figure><p><br></p>`;
    exec("insertHTML", figHtml, { restore: true });
    if (inlineImgUrlInput) inlineImgUrlInput.value = "";
    if (inlineImgCapInput) inlineImgCapInput.value = "";
    closeResourceBars();
    return true;
  };

  inlineImgUploadBtn?.addEventListener("click", () => {
    if (typeof onUploadInlineImage !== "function") {
      if (inlineImgStatus) {
        inlineImgStatus.textContent = "Fitur unggah langsung belum tersedia; tempel URL HTTPS foto di kolom di bawah.";
        inlineImgStatus.className = "text-xs text-amber-800";
      }
      return;
    }
    if (inlineImgFile) {
      inlineImgFile.value = "";
      inlineImgFile.click();
    }
  });

  inlineImgFile?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file || typeof onUploadInlineImage !== "function") return;
    inlineImgUploadBtn.disabled = true;
    inlineImgUploadBtn.textContent = "Mengunggah...";
    if (inlineImgStatus) {
      inlineImgStatus.textContent = "Mengompresi & mengunggah foto dokumentasi...";
      inlineImgStatus.className = "text-xs text-parliament-900 font-medium";
    }
    try {
      const res = await onUploadInlineImage(file);
      const url = res?.fotoUrl || (typeof res === "string" ? res : "");
      if (url) {
        if (inlineImgUrlInput) inlineImgUrlInput.value = url;
        insertInlineFigure(url, inlineImgCapInput?.value || "");
      }
    } catch (err) {
      if (inlineImgStatus) {
        inlineImgStatus.textContent = err?.message || "Gagal mengunggah foto dokumentasi.";
        inlineImgStatus.className = "text-xs text-red-700 font-medium";
      }
    } finally {
      inlineImgUploadBtn.disabled = false;
      inlineImgUploadBtn.textContent = "Unggah Foto";
      if (inlineImgFile) inlineImgFile.value = "";
    }
  });

  mountEl.querySelector('[data-action="insert-inline-img"]')?.addEventListener("click", () => {
    insertInlineFigure(inlineImgUrlInput?.value || "", inlineImgCapInput?.value || "");
  });

  // Table insertion
  mountEl.querySelector('[data-action="insert-table"]')?.addEventListener("click", () => {
    const rows = Math.min(12, Math.max(2, Number(mountEl.querySelector('[data-role="tbl-rows"]')?.value || 3)));
    const cols = Math.min(6, Math.max(2, Number(mountEl.querySelector('[data-role="tbl-cols"]')?.value || 3)));
    const withHead = Boolean(mountEl.querySelector('[data-role="tbl-header"]')?.checked);
    let html = "<table>";
    if (withHead) {
      html += "<thead><tr>" + Array.from({ length: cols }, (_, c) => `<th>Kolom ${c + 1}</th>`).join("") + "</tr></thead>";
    }
    const bodyRows = withHead ? Math.max(1, rows - 1) : rows;
    html += "<tbody>";
    for (let r = 0; r < bodyRows; r += 1) {
      html += "<tr>" + Array.from({ length: cols }, () => "<td>Data...</td>").join("") + "</tr>";
    }
    html += "</tbody></table><p><br></p>";
    exec("insertHTML", html, { restore: true });
    closeResourceBars();
  });

  // Callout box insertion
  mountEl.querySelectorAll("[data-insert-callout]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = btn.getAttribute("data-insert-callout") || "info";
      const titles = {
        info: "Informasi Penting",
        fact: "Fakta & Angka Singkat",
        quote: "Sorotan Pernyataan Pimpinan"
      };
      const html = `<aside data-callout="${kind}"><p><strong>${titles[kind] || "Informasi"}:</strong> Tulis ringkasan poin penting di sini.</p></aside><p><br></p>`;
      exec("insertHTML", html, { restore: true });
      closeResourceBars();
    });
  });

  // Official DPRD Brebes Member Picker
  const dewanSearchInput = mountEl.querySelector('[data-role="dewan-search"]');
  const dewanWithRoleChk = mountEl.querySelector('[data-role="dewan-with-role"]');
  const dewanResultsEl = mountEl.querySelector('[data-role="dewan-results"]');

  const renderDewanPickerResults = (query) => {
    if (!dewanResultsEl) return;
    const list = Array.isArray(dewanList) ? dewanList.filter((d) => d && d.aktif !== false) : [];
    const q = String(query || "").trim().toLowerCase();
    const matched = q
      ? list.filter((d) => `${d.nama} ${d.jabatan} ${d.komisi} ${d.fraksi}`.toLowerCase().includes(q)).slice(0, 12)
      : list.slice(0, 10);
    if (!matched.length) {
      dewanResultsEl.innerHTML = `<span class="text-xs text-slate-500">Tidak ada nama anggota dewan yang cocok.</span>`;
      return;
    }
    dewanResultsEl.innerHTML = matched.map((d, idx) => `
      <button type="button" data-pick-dewan-idx="${idx}" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 bg-white hover:border-[#0B1F3A] hover:bg-parliament-50 text-xs text-slate-800 transition-colors">
        <span class="font-semibold text-[#0B1F3A]">${escHtmlStr(d.nama)}</span>
        <span class="text-[10.5px] text-slate-500">${escHtmlStr(d.jabatan || "Anggota")}</span>
      </button>
    `).join("");
    dewanResultsEl.querySelectorAll("[data-pick-dewan-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = matched[Number(btn.getAttribute("data-pick-dewan-idx"))];
        if (!picked) return;
        const includeRole = Boolean(dewanWithRoleChk?.checked);
        const jab = String(picked.jabatan || "").trim();
        const komisiShort = picked.komisi ? picked.komisi.split("(")[0].trim() : "";
        const rolePart = jab && jab !== "Anggota"
          ? (/dprd/i.test(jab) ? `${jab} Kabupaten Brebes` : `${jab} DPRD Kabupaten Brebes`)
          : `Anggota ${komisiShort ? `${komisiShort} DPRD` : "DPRD"} Kabupaten Brebes`;
        const text = includeRole ? `${picked.nama} (${rolePart})` : picked.nama;
        exec("insertText", text, { restore: true });
        closeResourceBars();
      });
    });
  };
  dewanSearchInput?.addEventListener("input", () => renderDewanPickerResults(dewanSearchInput.value));

  // News Templates insertion
  mountEl.querySelectorAll("[data-insert-tpl]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tpl = NEWS_TEMPLATES.find((t) => t.id === btn.getAttribute("data-insert-tpl"));
      if (!tpl) return;
      exec("insertHTML", tpl.html, { restore: true });
      closeResourceBars();
    });
  });

  // Special Symbols & Dateline insertion
  mountEl.querySelectorAll("[data-insert-sym]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sym = SPECIAL_SYMBOLS[Number(btn.getAttribute("data-insert-sym"))];
      if (!sym) return;
      exec("insertText", sym.insert, { restore: true });
    });
  });

  // Find & Replace
  const findInput = mountEl.querySelector('[data-role="find-query"]');
  const replaceInput = mountEl.querySelector('[data-role="replace-query"]');
  const findStatus = mountEl.querySelector('[data-role="find-status"]');

  const runFindReplace = (replaceAll = false) => {
    const query = String(findInput?.value || "");
    const replacement = String(replaceInput?.value || "");
    if (!query) {
      if (findStatus) findStatus.textContent = "Ketik kata yang ingin dicari.";
      findInput?.focus();
      return;
    }
    const walker = document.createTreeWalker(canvas, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let n = walker.nextNode();
    while (n) {
      textNodes.push(n);
      n = walker.nextNode();
    }
    const escapedRe = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escapedRe, replaceAll ? "gi" : "i");
    let count = 0;
    for (const tn of textNodes) {
      const val = tn.nodeValue || "";
      if (re.test(val)) {
        re.lastIndex = 0;
        const matches = val.match(new RegExp(escapedRe, "gi")) || [];
        if (replaceAll) {
          tn.nodeValue = val.replace(re, replacement);
          count += matches.length;
        } else {
          tn.nodeValue = val.replace(re, replacement);
          count = 1;
          break;
        }
      }
    }
    if (count > 0) {
      emitChange();
      if (findStatus) findStatus.textContent = `${count} kecocokan berhasil diganti.`;
    } else if (findStatus) {
      findStatus.textContent = `Kata "${query}" tidak ditemukan.`;
    }
  };
  mountEl.querySelector('[data-action="replace-one"]')?.addEventListener("click", () => runFindReplace(false));
  mountEl.querySelector('[data-action="replace-all"]')?.addEventListener("click", () => runFindReplace(true));

  // Copy plain text
  const copyPlainBtn = mountEl.querySelector('[data-action="copy-plain"]');
  copyPlainBtn?.addEventListener("mousedown", (e) => e.preventDefault());
  copyPlainBtn?.addEventListener("click", async () => {
    const plain = htmlToPlainText(canvas.innerHTML);
    if (!plain) return;
    try {
      await navigator.clipboard?.writeText(plain);
      if (formatReadoutEl) {
        const prev = formatReadoutEl.textContent;
        formatReadoutEl.textContent = "Naskah polos tersalin ke papan klip";
        setTimeout(() => { if (formatReadoutEl.isConnected) formatReadoutEl.textContent = prev; }, 2200);
      }
    } catch {}
  });

  mountEl.querySelector('[data-action="toggle-link"]')?.addEventListener("mousedown", (e) => e.preventDefault());
  mountEl.querySelector('[data-action="toggle-link"]')?.addEventListener("click", () => {
    closeColorMenus();
    captureSelection();
    const existingAnchor = getClosestAnchor();
    const willOpen = linkBar.classList.contains("hidden");
    closeResourceBars();
    if (willOpen) {
      linkBar.classList.remove("hidden");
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
