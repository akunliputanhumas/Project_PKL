const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const INVISIBLE_CHARS_RE = /[\u200B-\u200D\uFEFF]/g;

export function sanitizePlainInput(raw) {
  return String(raw ?? "").replace(INVISIBLE_CHARS_RE, "").trim();
}

export function clearFieldError(input) {
  if (!input) return;
  input.classList.remove("is-invalid");
  input.removeAttribute("aria-invalid");
  const holder = input.closest("[data-field-group]") || input.parentElement;
  if (!holder) return;
  holder.querySelectorAll(".field-error[data-for]").forEach((el) => {
    if (!input.id || el.getAttribute("data-for") === input.id) el.remove();
  });
}

export function clearFormErrors(form) {
  if (!form) return;
  form.querySelectorAll(".is-invalid").forEach((el) => {
    el.classList.remove("is-invalid");
    el.removeAttribute("aria-invalid");
  });
  form.querySelectorAll(".field-error[data-for]").forEach((el) => el.remove());
}

export function setFieldError(input, message) {
  if (!input) return;
  if (!message) { clearFieldError(input); return; }
  clearFieldError(input);
  input.classList.add("is-invalid");
  input.setAttribute("aria-invalid", "true");
  const holder = input.closest("[data-field-group]") || input.parentElement;
  if (!holder) return;
  const errEl = document.createElement("p");
  errEl.className = "field-error";
  errEl.setAttribute("role", "alert");
  errEl.setAttribute("data-for", input.id || input.name || "field");
  errEl.textContent = message;
  holder.appendChild(errEl);
}

export function bindLiveErrorClear(form) {
  if (!form || form.dataset.validationBound === "1") return;
  form.dataset.validationBound = "1";
  const handler = (e) => {
    if (e.target && e.target.matches("input, select, textarea")) clearFieldError(e.target);
  };
  form.addEventListener("input", handler);
  form.addEventListener("change", handler);
}

export function applyValidationErrors(form, errors) {
  clearFormErrors(form);
  let firstInvalid = null;
  for (const [selector, message] of Object.entries(errors)) {
    if (!message) continue;
    const el = form.querySelector(selector);
    if (el) {
      setFieldError(el, message);
      if (!firstInvalid) firstInvalid = el;
    }
  }
  if (firstInvalid) {
    firstInvalid.focus();
    firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }
  return true;
}

export function validateEmail(raw) {
  const val = sanitizePlainInput(raw);
  if (!val) return "Email belum diisi.";
  if (val.length > 254) return "Email maksimal 254 karakter.";
  if (CONTROL_CHARS_RE.test(val)) return "Format email tidak valid.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) return "Format email tidak valid.";
  return "";
}

export function validatePassword(raw) {
  const val = String(raw || "");
  if (!val) return "Kata sandi belum diisi.";
  if (val.length < 6) return "Kata sandi minimal 6 karakter.";
  if (val.length > 128) return "Kata sandi maksimal 128 karakter.";
  return "";
}

function isRepetitiveNoise(val) {
  const compact = val.replace(/\s+/g, "").toLowerCase();
  return compact.length >= 5 && new Set(compact).size === 1;
}

export function validateMeaningfulText(raw, label, { min = 2, max = 300, requireLetter = true, forbidDash = true } = {}) {
  const val = sanitizePlainInput(raw);
  if (!val) return `${label} belum diisi.`;
  if (CONTROL_CHARS_RE.test(val)) return `${label} memuat karakter tidak valid.`;
  if (forbidDash && /^[-–—_.]+$/.test(val)) return `${label} tidak valid.`;
  if (val.length < min) return `${label} minimal ${min} karakter.`;
  if (val.length > max) return `${label} maksimal ${max} karakter.`;
  if (requireLetter && !/[a-zA-Z\u00C0-\u024F]/.test(val)) return `${label} harus mengandung huruf.`;
  if (isRepetitiveNoise(val)) return `Periksa kembali penulisan ${label.toLowerCase()}.`;
  return "";
}

export function validateOptionalText(raw, label, { min = 2, max = 300, requireLetter = false } = {}) {
  const val = sanitizePlainInput(raw);
  if (!val) return "";
  if (CONTROL_CHARS_RE.test(val)) return `${label} memuat karakter tidak valid.`;
  if (val.length < min) return `${label} minimal ${min} karakter.`;
  if (val.length > max) return `${label} maksimal ${max} karakter.`;
  if (requireLetter && !/[a-zA-Z\u00C0-\u024F]/.test(val)) return `${label} harus mengandung huruf.`;
  if (isRepetitiveNoise(val)) return `Periksa kembali penulisan ${label.toLowerCase()}.`;
  return "";
}

export function validateDateISO(raw, label, { minYear = 2020, maxYear = 2035 } = {}) {
  const val = sanitizePlainInput(raw);
  if (!val) return `${label} belum diisi.`;
  const m = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return `Format ${label.toLowerCase()} tidak valid.`;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < minYear || y > maxYear) return `Tahun harus antara ${minYear}–${maxYear}.`;
  const check = new Date(y, mo - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) {
    return `${label} tidak valid.`;
  }
  return "";
}

export function validateTime24h(raw, label) {
  const val = sanitizePlainInput(raw);
  if (!val) return `${label} belum diisi.`;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(val)) return `Format jam tidak sesuai (contoh: 09:30).`;
  return "";
}

export function validateOptionalUrl(raw, label, { max = 1000, allowLocalhost = true } = {}) {
  const val = sanitizePlainInput(raw);
  if (!val) return "";
  if (val.length > max) return `${label} maksimal ${max} karakter.`;
  if (/\s/.test(val)) return `${label} tidak boleh memuat spasi.`;
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return `${label} harus diawali https:// atau http://.`;
    }
    const host = parsed.hostname || "";
    const isLocal = allowLocalhost && (host === "localhost" || host === "127.0.0.1");
    if (!host || (!isLocal && !host.includes("."))) return `Domain pada ${label.toLowerCase()} tidak valid.`;
  } catch {
    return `Format URL pada ${label.toLowerCase()} tidak valid.`;
  }
  return "";
}

export function validateOptionalIndoPhone(raw, label = "Nomor WhatsApp") {
  const val = sanitizePlainInput(raw);
  if (!val) return "";
  if (/[a-zA-Z]/.test(val) || !/^[0-9+()\s-]+$/.test(val)) return `${label} hanya boleh berisi angka.`;
  const digits = val.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return `${label} harus 9–15 digit (contoh: 081234567890).`;
  if (!digits.startsWith("08") && !digits.startsWith("62")) return `${label} harus diawali 08 atau 62.`;
  if (new Set(digits.slice(2)).size <= 1) return `Periksa kembali ${label.toLowerCase()}.`;
  return "";
}

export const PHOTO_INPUT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

const ALLOWED_PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence"
]);
const ALLOWED_PHOTO_EXTS = /\.(jpe?g|png|webp|heic|heif)$/i;
const HEIC_EXT_RE = /\.(heic|heif)$/i;
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"]);

export function isHeicBytes(bytes) {
  if (!bytes || bytes.length < 12) return false;
  const ftyp = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (ftyp !== "ftyp") return false;
  const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
  return HEIC_BRANDS.has(brand);
}

export function validatePhotoFile(file, { maxMb = 10 } = {}) {
  if (!file) return "";
  if (typeof file.size !== "number" || file.size <= 0) return "File foto kosong.";
  if (file.size < 100) return "File foto rusak.";
  const hasHeicExt = Boolean(file.name && HEIC_EXT_RE.test(file.name));
  const mime = String(file.type || "").toLowerCase();
  const mimeOk = ALLOWED_PHOTO_TYPES.has(mime) || (hasHeicExt && (!mime || mime === "application/octet-stream"));
  if (!mimeOk) return "Format foto harus JPG, PNG, WebP, atau HEIC.";
  if (file.name && !ALLOWED_PHOTO_EXTS.test(file.name)) return "Ekstensi file harus .jpg, .png, .webp, atau .heic.";
  if (file.size > maxMb * 1024 * 1024) return `Ukuran foto maksimal ${maxMb} MB.`;
  return "";
}

function matchesSupportedPhotoSignature(bytes) {
  if (!bytes || bytes.length < 12) return false;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const isWebp =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  return isJpeg || isPng || isWebp || isHeicBytes(bytes);
}

export async function validatePhotoFileDeep(file, { maxMb = 10 } = {}) {
  const basicErr = validatePhotoFile(file, { maxMb });
  if (basicErr) return basicErr;
  try {
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!matchesSupportedPhotoSignature(bytes)) return "File bukan gambar JPG, PNG, WebP, atau HEIC yang valid.";
  } catch {
    return "File gambar tidak dapat dibaca.";
  }
  return "";
}

export async function validateLogoFile(file) {
  if (!file) return "Pilih file logo terlebih dahulu.";
  return validatePhotoFileDeep(file, { maxMb: 5 });
}

export function validateOnlineForAction(actionLabel = "menyimpan data") {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return `Tidak ada koneksi internet untuk ${actionLabel}.`;
  }
  return "";
}
