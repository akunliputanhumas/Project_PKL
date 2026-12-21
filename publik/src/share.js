function resolveImageExt(url, mimeType = "") {
  const mt = String(mimeType || "").toLowerCase();
  if (mt.includes("png")) return "png";
  if (mt.includes("webp")) return "webp";
  if (mt.includes("jpeg") || mt.includes("jpg")) return "jpg";
  const match = String(url || "").split(/[?#]/)[0].match(/\.(jpg|jpeg|png|webp)$/i);
  if (match) return match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
  return "jpg";
}

function cleanFileSlug(raw, fallback = "foto-dprd-brebes") {
  const slug = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return slug || fallback;
}

export async function copyTextReliable(text) {
  const value = String(text || "");
  if (!value) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.pointerEvents = "none";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

export async function fetchCleanImageBlob(url) {
  const cleanUrl = String(url || "").trim();
  if (!cleanUrl || !/^https:\/\//i.test(cleanUrl)) return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 20000) : null;
  try {
    const res = await fetch(cleanUrl, {
      mode: "cors",
      cache: "no-store",
      ...(controller ? { signal: controller.signal } : {})
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob || blob.size === 0) return null;
    if (blob.type && !blob.type.toLowerCase().startsWith("image/")) return null;
    const ext = resolveImageExt(cleanUrl, blob.type);
    return { blob, ext, mimeType: blob.type || (ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg") };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function downloadOriginalImage(url, slugName = "foto-dprd-brebes") {
  const cleanUrl = String(url || "").trim();
  if (!cleanUrl || !/^https:\/\//i.test(cleanUrl)) return false;

  const fetched = await fetchCleanImageBlob(cleanUrl);
  if (fetched) {
    const dlUrl = URL.createObjectURL(fetched.blob);
    const a = document.createElement("a");
    a.href = dlUrl;
    a.download = `${cleanFileSlug(slugName)}.${fetched.ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
    return true;
  }

  window.open(cleanUrl, "_blank", "noopener,noreferrer");
  return true;
}

export const SHARE_ICONS = {
  whatsapp: `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.76 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.18-4.96-4.38-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.27-.29.59-.36.79-.36h.57c.18 0 .43-.07.67.51.24.59.82 2.04.89 2.19.07.14.12.31.02.51-.1.2-.15.32-.29.49-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.19-.29.39-.24.66-.14.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.38Z"/></svg>`,
  instagram: `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`,
  tiktok: `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z"/></svg>`,
  facebook: `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-8.2h2.76l.41-3.2H13.5V7.55c0-.93.26-1.56 1.59-1.56h1.7V3.13c-.3-.04-1.3-.13-2.48-.13-2.45 0-4.13 1.5-4.13 4.25V9.6H7.4v3.2h2.78V21h3.32Z"/></svg>`
};

export async function shareToVisualApp(payload, platformName, onStatus) {
  const { title, shareUrl, slug, thumbnailUrl } = payload;
  const caption = `${title}\n\n${shareUrl}`;
  const copied = await copyTextReliable(caption);

  if (thumbnailUrl) {
    const fetched = await fetchCleanImageBlob(thumbnailUrl);
    if (fetched) {
      const filename = `${cleanFileSlug(slug || title, "foto-berita")}.${fetched.ext}`;
      const file = new File([fetched.blob], filename, { type: fetched.mimeType });
      if (typeof navigator !== "undefined" && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ title, text: caption, files: [file] });
          if (onStatus) onStatus(`Siap dibagikan ke ${platformName}`);
          return;
        } catch {}
      }

      const dlUrl = URL.createObjectURL(fetched.blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
      if (onStatus) {
        onStatus(copied ? `Foto asli diunduh & tautan disalin untuk ${platformName}` : `Foto asli diunduh untuk ${platformName}`);
      }
      return;
    }
  }

  if (onStatus) {
    onStatus(copied ? `Tautan berita disalin untuk ${platformName}` : `Salin tautan di atas untuk dibagikan ke ${platformName}`);
  }
}
