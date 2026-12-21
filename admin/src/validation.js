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
    if (!input.id || el.getAttribute("data-for") === input.id) {
      el.remove();
    }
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
  if (!message) {
    clearFieldError(input);
    return;
  }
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
    const target = e.target;
    if (target && target.matches("input, select, textarea")) {
      clearFieldError(target);
    }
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
  if (!val) return "Email wajib diisi.";
  if (val.length > 254) return "Email terlalu panjang (maksimal 254 karakter).";
  if (CONTROL_CHARS_RE.test(val)) return "Email mengandung karakter tidak valid.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) {
    return "Format email tidak valid. Gunakan format seperti admin@instansi.go.id.";
  }
  return "";
}

export function validatePassword(raw) {
  const val = String(raw || "");
  if (!val) return "Kata sandi wajib diisi.";
  if (val.length < 6) return "Kata sandi minimal 6 karakter sesuai ketentuan akun admin.";
  if (val.length > 128) return "Kata sandi terlalu panjang (maksimal 128 karakter).";
  return "";
}

function isRepetitiveNoise(val) {
  const compact = val.replace(/\s+/g, "").toLowerCase();
  if (compact.length < 5) return false;
  return new Set(compact).size === 1;
}

export function validateMeaningfulText(raw, label, { min = 2, max = 300, requireLetter = true, forbidDash = true } = {}) {
  const val = sanitizePlainInput(raw);
  if (!val) return `${label} wajib diisi.`;
  if (CONTROL_CHARS_RE.test(val)) return `${label} mengandung karakter kontrol yang tidak diperbolehkan.`;
  if (forbidDash && /^[-–—_.]+$/.test(val)) {
    return `${label} tidak boleh hanya berisi tanda baca atau garis hubung.`;
  }
  if (val.length < min) return `${label} terlalu singkat (minimal ${min} karakter).`;
  if (val.length > max) return `${label} terlalu panjang (maksimal ${max} karakter).`;
  if (requireLetter && !/[a-zA-Z\u00C0-\u024F]/.test(val)) {
    return `${label} harus memuat huruf yang jelas, bukan hanya angka atau simbol.`;
  }
  if (isRepetitiveNoise(val)) {
    return `${label} tidak terlihat valid karena berisi pengulangan karakter yang sama.`;
  }
  return "";
}

export function validateOptionalText(raw, label, { min = 2, max = 300, requireLetter = false } = {}) {
  const val = sanitizePlainInput(raw);
  if (!val) return "";
  if (CONTROL_CHARS_RE.test(val)) return `${label} mengandung karakter kontrol yang tidak diperbolehkan.`;
  if (val.length < min) return `${label} terlalu singkat (minimal ${min} karakter jika diisi).`;
  if (val.length > max) return `${label} terlalu panjang (maksimal ${max} karakter).`;
  if (requireLetter && !/[a-zA-Z\u00C0-\u024F]/.test(val)) {
    return `${label} harus memuat huruf yang jelas.`;
  }
  if (isRepetitiveNoise(val)) {
    return `${label} tidak terlihat valid karena berisi pengulangan karakter yang sama.`;
  }
  return "";
}

export function validateDateISO(raw, label, { minYear = 2020, maxYear = 2035 } = {}) {
  const val = sanitizePlainInput(raw);
  if (!val) return `${label} wajib diisi.`;
  const m = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return `${label} tidak valid. Gunakan format tanggal YYYY-MM-DD.`;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < minYear || y > maxYear) {
    return `Tahun pada ${label.toLowerCase()} tidak masuk akal (${y}). Gunakan rentang tahun ${minYear}–${maxYear}.`;
  }
  const check = new Date(y, mo - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) {
    return `${label} bukan tanggal kalender yang valid.`;
  }
  return "";
}

export function validateTime24h(raw, label) {
  const val = sanitizePlainInput(raw);
  if (!val) return `${label} wajib diisi.`;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(val)) {
    return `${label} tidak valid. Gunakan format jam 24-jam (00:00–23:59).`;
  }
  return "";
}

export function validateOptionalUrl(raw, label, { max = 1000, allowLocalhost = true } = {}) {
  const val = sanitizePlainInput(raw);
  if (!val) return "";
  if (val.length > max) return `${label} terlalu panjang (maksimal ${max} karakter).`;
  if (/\s/.test(val)) return `${label} tidak boleh mengandung spasi.`;
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return `${label} harus diawali https:// atau http://.`;
    }
    const host = parsed.hostname || "";
    const isLocal = allowLocalhost && (host === "localhost" || host === "127.0.0.1");
    if (!host || (!isLocal && !host.includes("."))) {
      return `${label} tidak memiliki alamat domain yang valid.`;
    }
  } catch {
    return `${label} bukan tautan URL yang valid. Pastikan diawali https://.`;
  }
  return "";
}

export function validateOptionalIndoPhone(raw, label = "Nomor WhatsApp") {
  const val = sanitizePlainInput(raw);
  if (!val) return "";
  if (/[a-zA-Z]/.test(val)) {
    return `${label} tidak boleh mengandung huruf.`;
  }
  if (!/^[0-9+()\s-]+$/.test(val)) {
    return `${label} mengandung karakter yang tidak valid.`;
  }
  const digits = val.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) {
    return `${label} tidak masuk akal (${digits.length} digit). Masukkan 9–15 digit angka, misalnya 081234567890.`;
  }
  if (!digits.startsWith("08") && !digits.startsWith("62")) {
    return `${label} harus diawali 08 atau 62 (kode Indonesia).`;
  }
  if (new Set(digits.slice(2)).size <= 1) {
    return `${label} terlihat tidak valid (angka berulang sama semua).`;
  }
  return "";
}

const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_PHOTO_EXTS = /\.(jpe?g|png|webp)$/i;

export function validatePhotoFile(file, { maxMb = 5 } = {}) {
  if (!file) return "";
  if (typeof file.size !== "number" || file.size <= 0) {
    return "Berkas foto kosong (0 byte). Pilih file gambar yang valid.";
  }
  if (file.size < 100) {
    return "Berkas foto rusak atau tidak lengkap.";
  }
  if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
    return "Format foto harus JPG, PNG, atau WebP.";
  }
  if (file.name && !ALLOWED_PHOTO_EXTS.test(file.name)) {
    return "Ekstensi berkas foto harus .jpg, .jpeg, .png, atau .webp.";
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `Ukuran foto maksimal ${maxMb} MB agar cepat dimuat.`;
  }
  return "";
}

function matchesImageSignature(bytes) {
  if (!bytes || bytes.length < 12) return false;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  return isJpeg || isPng || isWebp;
}

export async function validatePhotoFileDeep(file, { maxMb = 5 } = {}) {
  const basicErr = validatePhotoFile(file, { maxMb });
  if (basicErr) return basicErr;
  try {
    const headerBuf = await file.slice(0, 16).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);
    if (!matchesImageSignature(bytes)) {
      return "Isi berkas bukan gambar JPG, PNG, atau WebP yang asli (berkas rusak atau ekstensi diubah).";
    }
  } catch {
    return "Berkas foto tidak dapat dibaca. Pilih ulang file gambar.";
  }
  return "";
}

export async function validateLogoFile(file) {
  if (!file) return "Pilih berkas logo terlebih dahulu.";
  if (typeof file.size !== "number" || file.size <= 0) {
    return "Berkas logo kosong (0 byte).";
  }
  if (file.size > 2 * 1024 * 1024) {
    return "Ukuran berkas logo maksimal 2 MB.";
  }
  if (file.type === "image/svg+xml" || (file.name && /\.svg$/i.test(file.name))) {
    if (file.size > 90 * 1024) {
      return "Ukuran file SVG logo maksimal 90 KB.";
    }
    try {
      const txt = await file.text();
      if (!/<svg[\s>]/i.test(txt)) {
        return "Berkas SVG tidak valid.";
      }
      if (/<script\b|javascript:|on[a-z]+\s*=|<iframe\b|<foreignObject\b|<embed\b|<object\b/i.test(txt)) {
        return "Berkas SVG ditolak karena mengandung skrip atau elemen yang tidak aman.";
      }
      return "";
    } catch {
      return "Gagal membaca berkas SVG logo.";
    }
  }
  return validatePhotoFileDeep(file, { maxMb: 2 });
}

export function validateOnlineForAction(actionLabel = "menyimpan data") {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return `Koneksi internet terputus. Sambungkan jaringan terlebih dahulu sebelum ${actionLabel}.`;
  }
  return "";
}
