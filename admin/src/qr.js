import QRCode from "qrcode";
import jsQR from "jsqr";

export function buildDewanQrPayload(dewanId) {
  return `DPRD-DEWAN:${String(dewanId || "").trim()}`;
}

export function parseDewanQrPayload(rawText) {
  const clean = String(rawText || "").trim();
  if (!clean) return "";
  const prefMatch = clean.match(/^DPRD-DEWAN:([a-z0-9][a-z0-9_-]{0,127})$/i);
  if (prefMatch) return prefMatch[1].toLowerCase();
  if (/^[a-z0-9][a-z0-9_-]{0,127}$/i.test(clean)) return clean.toLowerCase();
  return "";
}

export async function generateQrSvg(text, width = 148) {
  return QRCode.toString(String(text || ""), {
    type: "svg",
    width,
    margin: 1,
    color: { dark: "#0B1F3A", light: "#FFFFFF" }
  });
}

export async function generateQrDataUrl(text, width = 320) {
  return QRCode.toDataURL(String(text || ""), {
    width,
    margin: 2,
    color: { dark: "#0B1F3A", light: "#FFFFFF" }
  });
}

export async function buildPrintableDewanQrHtml(members, orgName = "DPRD Kabupaten Brebes") {
  const active = (members || []).filter((m) => m && m.aktif !== false);
  if (!active.length) return "";

  const esc = (s) => String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  const cards = await Promise.all(
    active.map(async (m) => {
      const code = buildDewanQrPayload(m.id);
      const svg = await generateQrSvg(code, 128);
      return `
        <div class="card">
          <div class="top">
            <div class="org">${esc(orgName)}</div>
            <div class="badge">QR CHECK-IN RAPAT</div>
          </div>
          <div class="body">
            <div class="qr">${svg}</div>
            <div class="info">
              <div class="name">${esc(m.nama)}</div>
              <div class="role">${esc(m.jabatan || "Anggota DPRD")}</div>
              <div class="meta">${esc(m.komisi || "-")}</div>
              <div class="meta">${esc(m.fraksi || "-")}</div>
              <div class="code">${esc(code)}</div>
            </div>
          </div>
        </div>
      `;
    })
  );

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>Kartu QR Check-in Dewan — ${esc(orgName)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; margin: 0; padding: 20px; background: #f4f2ec; color: #0b1f3a; }
  .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid #0b1f3a; }
  .toolbar h1 { margin: 0; font-size: 16px; }
  .toolbar button { background: #0b1f3a; color: #fff; border: 0; padding: 8px 16px; border-radius: 4px; font-weight: 600; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
  .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
  .top { background: #0b1f3a; color: #fff; padding: 7px 12px; display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #c99d44; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .org { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
  .badge { font-size: 9px; font-weight: 700; color: #e8c97e; letter-spacing: 0.06em; }
  .body { display: flex; gap: 12px; padding: 12px; align-items: center; }
  .qr { width: 112px; height: 112px; flex-shrink: 0; border: 1px solid #e2e8f0; border-radius: 4px; padding: 4px; background: #fff; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .info { min-width: 0; flex: 1; }
  .name { font-size: 13px; font-weight: 700; line-height: 1.25; }
  .role { font-size: 11px; font-weight: 600; color: #8c1d24; margin-top: 2px; }
  .meta { font-size: 10px; color: #475569; margin-top: 2px; }
  .code { font-family: Consolas, monospace; font-size: 9.5px; color: #64748b; margin-top: 6px; word-break: break-all; }
  @media print {
    body { background: #fff; padding: 0; }
    .toolbar { display: none; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <h1>Kartu QR Check-in Anggota Dewan (${active.length} Anggota)</h1>
    <button type="button" onclick="window.print()">Cetak / Simpan PDF</button>
  </div>
  <div class="grid">${cards.join("")}</div>
</body>
</html>`;
}

export async function downloadPrintableDewanQrHtml(members, orgName = "DPRD Kabupaten Brebes") {
  const html = await buildPrintableDewanQrHtml(members, orgName);
  if (!html) return false;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kartu-qr-dewan-${new Date().toISOString().slice(0, 10)}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export async function openPrintableDewanQrCards(members, orgName = "DPRD Kabupaten Brebes") {
  const html = await buildPrintableDewanQrHtml(members, orgName);
  if (!html) return false;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return Boolean(w);
}

export function isCameraQrSupported() {
  return typeof navigator !== "undefined"
    && Boolean(navigator.mediaDevices?.getUserMedia);
}

export async function decodeQrFromImageFile(file) {
  if (!file) return "";
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
      el.src = url;
    });
    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return "";
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const found = jsQR(imgData.data, w, h, { inversionAttempts: "attemptBoth" });
    return found?.data ? String(found.data).trim() : "";
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function startCameraQrScanner(videoEl, { onCode, onError, onReady } = {}) {
  if (typeof window !== "undefined" && window.isSecureContext === false) {
    onError?.("Akses kamera membutuhkan alamat HTTPS atau localhost.");
    return null;
  }
  if (!isCameraQrSupported()) {
    onError?.("Browser ini tidak mendukung akses kamera. Gunakan tombol 'Pindai Gambar QR' atau scanner USB.");
    return null;
  }

  let stream = null;
  let stopped = false;
  let timerId = null;
  let lastCode = "";
  let lastScanAt = 0;

  const cleanup = () => {
    stopped = true;
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (videoEl) {
      try { videoEl.pause(); } catch {}
      videoEl.srcObject = null;
    }
  };

  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
    } catch (firstErr) {
      const name = String(firstErr?.name || "");
      if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "NotFoundError" || name === "DevicesNotFoundError") {
        throw firstErr;
      }
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }

    if (!videoEl || !videoEl.isConnected) {
      cleanup();
      return null;
    }

    videoEl.setAttribute("playsinline", "true");
    videoEl.muted = true;
    videoEl.srcObject = stream;
    await videoEl.play();
    onReady?.();

    let nativeDetector = null;
    if (typeof window !== "undefined" && "BarcodeDetector" in window) {
      try {
        nativeDetector = new window.BarcodeDetector({ formats: ["qr_code"] });
      } catch {
        nativeDetector = null;
      }
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const emitIfFresh = (raw) => {
      const clean = String(raw || "").trim();
      if (!clean) return;
      const now = Date.now();
      if (clean !== lastCode || now - lastScanAt > 2500) {
        lastCode = clean;
        lastScanAt = now;
        onCode?.(clean);
      }
    };

    const tick = async () => {
      if (stopped || !videoEl || !videoEl.isConnected) {
        cleanup();
        return;
      }
      try {
        if (videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
          let decoded = "";
          if (nativeDetector) {
            try {
              const codes = await nativeDetector.detect(videoEl);
              if (Array.isArray(codes) && codes.length > 0) {
                decoded = String(codes[0].rawValue || "").trim();
              }
            } catch {
              nativeDetector = null;
            }
          }
          if (!decoded && ctx) {
            const maxW = 640;
            const scale = Math.min(1, maxW / videoEl.videoWidth);
            const w = Math.max(1, Math.round(videoEl.videoWidth * scale));
            const h = Math.max(1, Math.round(videoEl.videoHeight * scale));
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            ctx.drawImage(videoEl, 0, 0, w, h);
            const imgData = ctx.getImageData(0, 0, w, h);
            const found = jsQR(imgData.data, w, h, { inversionAttempts: "attemptBoth" });
            if (found?.data) decoded = String(found.data).trim();
          }
          if (decoded) emitIfFresh(decoded);
        }
      } catch {}
      if (!stopped) {
        timerId = setTimeout(tick, 140);
      }
    };

    timerId = setTimeout(tick, 180);
    return cleanup;
  } catch (err) {
    cleanup();
    const name = String(err?.name || "");
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      onError?.("Izin kamera ditolak oleh browser. Klik ikon kamera/gembok di bilah alamat untuk mengizinkan akses kamera, lalu coba lagi.");
    } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      onError?.("Kamera tidak terdeteksi pada perangkat ini. Anda tetap bisa memakai tombol 'Pindai Gambar QR' atau scanner USB.");
    } else if (name === "NotReadableError" || name === "TrackStartError") {
      onError?.("Kamera sedang dipakai oleh aplikasi lain. Tutup aplikasi kamera lain lalu coba lagi.");
    } else {
      onError?.("Gagal membuka kamera. Pastikan perangkat memiliki kamera aktif atau gunakan tombol 'Pindai Gambar QR'.");
    }
    return null;
  }
}
