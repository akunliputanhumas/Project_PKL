import QRCode from "qrcode";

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
    && Boolean(navigator.mediaDevices?.getUserMedia)
    && typeof window !== "undefined"
    && "BarcodeDetector" in window;
}

export async function startCameraQrScanner(videoEl, { onCode, onError } = {}) {
  if (!isCameraQrSupported()) {
    onError?.("Browser ini tidak mendukung pemindai kamera otomatis. Gunakan kotak input kode QR atau scanner USB.");
    return () => {};
  }
  let stream = null;
  let stopped = false;
  let rafId = null;
  let lastCode = "";
  let lastScanAt = 0;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false
    });
    videoEl.srcObject = stream;
    await videoEl.play();
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });

    const tick = async () => {
      if (stopped || !videoEl || !videoEl.isConnected) {
        if (stream) stream.getTracks().forEach((t) => t.stop());
        stopped = true;
        return;
      }
      try {
        if (videoEl.readyState >= 2) {
          const codes = await detector.detect(videoEl);
          if (Array.isArray(codes) && codes.length > 0) {
            const raw = String(codes[0].rawValue || "").trim();
            const now = Date.now();
            if (raw && (raw !== lastCode || now - lastScanAt > 2500)) {
              lastCode = raw;
              lastScanAt = now;
              onCode?.(raw);
            }
          }
        }
      } catch {}
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  } catch {
    onError?.("Izin kamera ditolak atau kamera tidak tersedia. Gunakan kotak input kode QR.");
  }

  return () => {
    stopped = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    if (videoEl) videoEl.srcObject = null;
  };
}
