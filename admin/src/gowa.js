import { formatDateFull } from "./utils.js";

const GOWA_STORAGE_KEY = "dprd_admin_gowa_cfg_v1";

const DEFAULT_GOWA_CONFIG = {
  enabled: false,
  provider: "fonnte",
  fonnteToken: "",
  mode: "direct",
  proxyUrl: "/api/gowa",
  baseUrl: "http://localhost:3000",
  basicAuth: "",
  deviceId: "",
  defaultGroupJid: "",
  defaultGroupName: "",
  autoSendOnSchedule: true,
  autoSendPersonal: true,
  autoSendGroup: true,
  autoBroadcastOnPublish: false
};

export function getWaProviderLabel(cfg = null) {
  const c = cfg || getGowaConfig();
  return c.provider === "gowa" ? "GOWA" : "Fonnte";
}

export function getGowaConfig() {
  try {
    const raw = window.localStorage.getItem(GOWA_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GOWA_CONFIG };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_GOWA_CONFIG };
    const hasLegacyGowa = !parsed.provider && (parsed.enabled && !parsed.fonnteToken && (parsed.mode === "proxy" || (parsed.baseUrl && parsed.baseUrl !== "http://localhost:3000")));
    const provider = parsed.provider === "gowa" || hasLegacyGowa ? "gowa" : "fonnte";
    return {
      ...DEFAULT_GOWA_CONFIG,
      enabled: Boolean(parsed.enabled),
      provider,
      fonnteToken: String(parsed.fonnteToken || "").trim(),
      mode: parsed.mode === "proxy" ? "proxy" : "direct",
      proxyUrl: String(parsed.proxyUrl || "/api/gowa").trim().replace(/\/+$/g, "") || "/api/gowa",
      baseUrl: String(parsed.baseUrl || "http://localhost:3000").trim().replace(/\/+$/g, ""),
      basicAuth: String(parsed.basicAuth || "").trim(),
      deviceId: String(parsed.deviceId || "").trim(),
      defaultGroupJid: String(parsed.defaultGroupJid || "").trim(),
      defaultGroupName: String(parsed.defaultGroupName || "").trim(),
      autoSendOnSchedule: parsed.autoSendOnSchedule !== undefined ? Boolean(parsed.autoSendOnSchedule) : true,
      autoSendPersonal: parsed.autoSendPersonal !== undefined ? Boolean(parsed.autoSendPersonal) : true,
      autoSendGroup: parsed.autoSendGroup !== undefined ? Boolean(parsed.autoSendGroup) : true,
      autoBroadcastOnPublish: Boolean(parsed.autoBroadcastOnPublish)
    };
  } catch {
    return { ...DEFAULT_GOWA_CONFIG };
  }
}

export function saveGowaConfig(partial) {
  const next = {
    ...getGowaConfig(),
    ...(partial && typeof partial === "object" ? partial : {})
  };
  next.provider = next.provider === "gowa" ? "gowa" : "fonnte";
  next.fonnteToken = String(next.fonnteToken || "").trim();
  next.proxyUrl = String(next.proxyUrl || "/api/gowa").trim().replace(/\/+$/g, "") || "/api/gowa";
  next.baseUrl = String(next.baseUrl || "").trim().replace(/\/+$/g, "");
  next.basicAuth = String(next.basicAuth || "").trim();
  next.deviceId = String(next.deviceId || "").trim();
  next.defaultGroupJid = String(next.defaultGroupJid || "").trim();
  next.defaultGroupName = String(next.defaultGroupName || "").trim();
  next.autoSendPersonal = next.autoSendPersonal !== false;
  next.autoSendGroup = next.autoSendGroup !== false;
  try {
    window.localStorage.setItem(GOWA_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function isGowaReady(cfg = null) {
  const c = cfg || getGowaConfig();
  if (!c.enabled) return false;
  if (c.provider === "fonnte") return String(c.fonnteToken || "").trim().length >= 8;
  if (c.mode === "proxy") return Boolean(c.proxyUrl);
  return /^https?:\/\/[^\s]+$/i.test(c.baseUrl);
}

export function normalizeGowaTarget(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.includes("@g.us") || s.includes("@s.whatsapp.net")) return s;
  const digits = s.replace(/\D/g, "");
  if (!digits || digits.length < 8 || digits.length > 20) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}@s.whatsapp.net`;
  if (digits.startsWith("8")) return `62${digits}@s.whatsapp.net`;
  return `${digits}@s.whatsapp.net`;
}

function normalizeFonnteTarget(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/@g\.us$/i.test(s)) return s;
  const cleaned = s.replace(/@s\.whatsapp\.net$/i, "");
  const digits = cleaned.replace(/\D/g, "");
  if (!digits || digits.length < 8 || digits.length > 20) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 18000, providerName = "WhatsApp Gateway") {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("Koneksi internet terputus. Periksa jaringan lalu coba lagi.");
  }
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, controller ? { ...options, signal: controller.signal } : options);
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error(`Permintaan ke ${providerName} melebihi batas waktu (18 detik).`);
    }
    throw new Error(`Tidak dapat terhubung ke ${providerName}. Periksa koneksi internet atau konfigurasi layanan.`);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function buildDirectHeaders(cfg, extra = {}) {
  const headers = { ...extra };
  if (cfg.basicAuth) {
    headers.Authorization = `Basic ${btoa(cfg.basicAuth)}`;
  }
  if (cfg.deviceId) {
    headers["X-Device-Id"] = cfg.deviceId;
  }
  return headers;
}

export async function testGowaConnection(cfgInput = null, authToken = "") {
  const cfg = cfgInput || getGowaConfig();
  if (cfg.provider === "fonnte") {
    const token = String(cfg.fonnteToken || "").trim();
    if (token.length < 8) {
      throw new Error("Masukkan Token Perangkat Fonnte terlebih dahulu.");
    }
    const res = await fetchWithTimeout(
      "https://api.fonnte.com/device",
      {
        method: "POST",
        headers: { Authorization: token }
      },
      18000,
      "Fonnte"
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.status === false) {
      throw new Error(data?.reason || data?.detail || `Token Fonnte ditolak (HTTP ${res.status}).`);
    }
    const connected = String(data?.device_status || "").toLowerCase() !== "disconnect";
    return {
      ok: true,
      provider: "fonnte",
      devices: connected
        ? [{
            device: String(data?.device || "").trim(),
            name: String(data?.name || data?.device || "Perangkat Fonnte").trim(),
            status: String(data?.device_status || "connect").trim(),
            quota: data?.quota
          }]
        : []
    };
  }

  if (cfg.mode === "proxy") {
    if (!authToken) throw new Error("Sesi autentikasi admin diperlukan untuk proxy GOWA.");
    const res = await fetchWithTimeout(`${cfg.proxyUrl}?action=status`, {
      method: "GET",
      headers: { Authorization: `Bearer ${authToken}` }
    }, 18000, "GOWA");
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || `Proxy GOWA gagal (HTTP ${res.status}).`);
    return { ok: true, provider: "gowa", devices: Array.isArray(data?.devices) ? data.devices : [] };
  }

  if (!/^https?:\/\/[^\s]+$/i.test(cfg.baseUrl)) {
    throw new Error("URL server GOWA harus diawali http:// atau https://.");
  }
  const res = await fetchWithTimeout(`${cfg.baseUrl}/app/devices`, {
    method: "GET",
    headers: buildDirectHeaders(cfg)
  }, 18000, "GOWA");
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || `Server GOWA menolak permintaan (HTTP ${res.status}).`);
  const devices = Array.isArray(data?.results) ? data.results : Array.isArray(data?.data) ? data.data : [];
  return { ok: true, provider: "gowa", devices };
}

export async function fetchGowaGroups(cfgInput = null, authToken = "") {
  const cfg = cfgInput || getGowaConfig();
  if (cfg.provider === "fonnte") {
    const token = String(cfg.fonnteToken || "").trim();
    if (token.length < 8) {
      throw new Error("Masukkan Token Perangkat Fonnte terlebih dahulu.");
    }
    await fetchWithTimeout(
      "https://api.fonnte.com/fetch-group",
      { method: "POST", headers: { Authorization: token } },
      18000,
      "Fonnte"
    ).catch(() => null);
    const res = await fetchWithTimeout(
      "https://api.fonnte.com/get-whatsapp-group",
      { method: "POST", headers: { Authorization: token } },
      18000,
      "Fonnte"
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.status === false) {
      throw new Error(data?.reason || data?.detail || `Gagal memuat daftar grup WA dari Fonnte (HTTP ${res.status}).`);
    }
    const rawList = Array.isArray(data?.data) ? data.data : [];
    return rawList
      .map((g) => ({
        jid: String(g?.id || g?.jid || "").trim(),
        name: String(g?.name || g?.subject || "Grup WhatsApp").trim(),
        participantCount: Number(g?.participant_count || g?.participants || 0)
      }))
      .filter((g) => g.jid);
  }

  if (cfg.mode === "proxy") {
    if (!authToken) throw new Error("Sesi autentikasi admin diperlukan untuk memuat grup WA.");
    const res = await fetchWithTimeout(`${cfg.proxyUrl}?action=groups`, {
      method: "GET",
      headers: { Authorization: `Bearer ${authToken}` }
    }, 18000, "GOWA");
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || `Gagal mengambil grup WA (HTTP ${res.status}).`);
    return Array.isArray(data?.groups) ? data.groups : [];
  }

  if (!/^https?:\/\/[^\s]+$/i.test(cfg.baseUrl)) {
    throw new Error("URL server GOWA belum valid.");
  }
  const res = await fetchWithTimeout(`${cfg.baseUrl}/user/my/groups`, {
    method: "GET",
    headers: buildDirectHeaders(cfg)
  }, 18000, "GOWA");
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || `Gagal memuat daftar grup WA (HTTP ${res.status}).`);
  const rawList = Array.isArray(data?.results?.data)
    ? data.results.data
    : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.data)
        ? data.data
        : [];
  return rawList
    .map((g) => ({
      jid: String(g?.JID || g?.jid || g?.id || "").trim(),
      name: String(g?.Name || g?.name || g?.Subject || g?.subject || "Grup Tanpa Nama").trim(),
      participantCount: Array.isArray(g?.Participants) ? g.Participants.length : Number(g?.participant_count || 0)
    }))
    .filter((g) => g.jid);
}

export async function sendGowaText({ target, message, authToken = "", cfgInput = null }) {
  const cfg = cfgInput || getGowaConfig();
  const cleanMsg = String(message || "").trim().slice(0, 4000);
  if (cleanMsg.length < 3) throw new Error("Isi pesan WhatsApp terlalu pendek.");

  if (cfg.provider === "fonnte") {
    const token = String(cfg.fonnteToken || "").trim();
    if (token.length < 8) throw new Error("Token Perangkat Fonnte belum diatur di Pengaturan.");
    const fTarget = normalizeFonnteTarget(target);
    if (!fTarget) throw new Error("Nomor WhatsApp atau ID grup tujuan tidak valid.");
    const fd = new FormData();
    fd.append("target", fTarget);
    fd.append("message", cleanMsg);
    fd.append("countryCode", "62");
    const res = await fetchWithTimeout(
      "https://api.fonnte.com/send",
      {
        method: "POST",
        headers: { Authorization: token },
        body: fd
      },
      18000,
      "Fonnte"
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.status === false) {
      throw new Error(data?.reason || data?.detail || `Gagal mengirim pesan melalui Fonnte (HTTP ${res.status}).`);
    }
    return { ok: true, provider: "fonnte", results: data };
  }

  const phone = normalizeGowaTarget(target);
  if (!phone) throw new Error("Nomor WhatsApp atau JID grup tujuan tidak valid.");

  if (cfg.mode === "proxy") {
    if (!authToken) throw new Error("Sesi autentikasi admin diperlukan.");
    const res = await fetchWithTimeout(cfg.proxyUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ action: "send-text", phone, message: cleanMsg })
    }, 18000, "GOWA");
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || `Gagal mengirim pesan (HTTP ${res.status}).`);
    return { ok: true, provider: "gowa", results: data?.results || data };
  }

  if (!/^https?:\/\/[^\s]+$/i.test(cfg.baseUrl)) {
    throw new Error("URL server GOWA belum valid.");
  }
  const res = await fetchWithTimeout(`${cfg.baseUrl}/send/message`, {
    method: "POST",
    headers: buildDirectHeaders(cfg, { "Content-Type": "application/json" }),
    body: JSON.stringify({ phone, message: cleanMsg })
  }, 18000, "GOWA");
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || `Gagal mengirim pesan GOWA (HTTP ${res.status}).`);
  return { ok: true, provider: "gowa", results: data?.results || data };
}

export async function sendGowaImage({ target, imageUrl, caption, authToken = "", cfgInput = null }) {
  const cfg = cfgInput || getGowaConfig();
  const cleanUrl = String(imageUrl || "").trim();
  const cleanCaption = String(caption || "").trim().slice(0, 4000);
  if (!cleanUrl.startsWith("https://")) {
    return sendGowaText({ target, message: cleanCaption, authToken, cfgInput: cfg });
  }

  if (cfg.provider === "fonnte") {
    const token = String(cfg.fonnteToken || "").trim();
    if (token.length < 8) throw new Error("Token Perangkat Fonnte belum diatur di Pengaturan.");
    const fTarget = normalizeFonnteTarget(target);
    if (!fTarget) throw new Error("Nomor WhatsApp atau ID grup tujuan tidak valid.");
    try {
      const fd = new FormData();
      fd.append("target", fTarget);
      fd.append("message", cleanCaption);
      fd.append("url", cleanUrl);
      fd.append("countryCode", "62");
      const res = await fetchWithTimeout(
        "https://api.fonnte.com/send",
        {
          method: "POST",
          headers: { Authorization: token },
          body: fd
        },
        18000,
        "Fonnte"
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.status === false) {
        throw new Error(data?.reason || data?.detail || `HTTP ${res.status}`);
      }
      return { ok: true, provider: "fonnte", results: data };
    } catch {
      return sendGowaText({ target, message: cleanCaption, authToken, cfgInput: cfg });
    }
  }

  const phone = normalizeGowaTarget(target);
  if (!phone) throw new Error("Nomor WhatsApp atau JID grup tujuan tidak valid.");

  try {
    if (cfg.mode === "proxy") {
      if (!authToken) throw new Error("Sesi autentikasi admin diperlukan.");
      const res = await fetchWithTimeout(cfg.proxyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ action: "send-image", phone, imageUrl: cleanUrl, caption: cleanCaption })
      }, 18000, "GOWA");
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      return { ok: true, provider: "gowa", results: data?.results || data };
    }

    const res = await fetchWithTimeout(`${cfg.baseUrl}/send/image`, {
      method: "POST",
      headers: buildDirectHeaders(cfg, { "Content-Type": "application/json" }),
      body: JSON.stringify({ phone, image_url: cleanUrl, caption: cleanCaption, compress: true })
    }, 18000, "GOWA");
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
    return { ok: true, provider: "gowa", results: data?.results || data };
  } catch {
    return sendGowaText({ target: phone, message: cleanCaption, authToken, cfgInput: cfg });
  }
}

export function buildDailyScheduleDigest(items, dateIso) {
  const dayItems = (items || [])
    .filter((it) => it && it.tanggal === dateIso)
    .sort((a, b) => String(a.waktu || "").localeCompare(String(b.waktu || "")));

  const header = [
    "REKAP JADWAL LIPUTAN HARIAN — HUMAS DPRD KAB. BREBES",
    `Hari/Tanggal : ${formatDateFull(dateIso)}`,
    `Total Agenda : ${dayItems.length} kegiatan`,
    ""
  ];

  if (dayItems.length === 0) {
    return [...header, "Belum ada jadwal liputan tercatat pada tanggal ini."].join("\n");
  }

  const body = dayItems.map((it, idx) => {
    const lines = [
      `${idx + 1}. *${it.judul}*`,
      `   Waktu    : ${it.waktu} WIB · Rubrik: ${it.kategori}`,
      `   Lokasi   : ${it.lokasi || "Gedung DPRD Kabupaten Brebes"}`,
      `   Peliput  : ${it.pic || "-"}`
    ];
    if (it.dresscode) lines.push(`   Pakaian  : ${it.dresscode}`);
    return lines.join("\n");
  });

  return [
    ...header,
    ...body,
    "",
    "Mohon kesiapan seluruh tim liputan sesuai jadwal. Terima kasih.",
    "Sekretariat DPRD Kabupaten Brebes"
  ].join("\n");
}

export function buildPublishedNewsWhatsApp(item, publicUrl) {
  const lines = [
    `*BERITA RESMI DPRD KABUPATEN BREBES*`,
    `[${item.kategori || "Berita DPRD"}]`,
    "",
    `*${item.judul}*`
  ];
  if (item.ringkasan) {
    lines.push("", item.ringkasan.slice(0, 320));
  }
  lines.push(
    "",
    `Penulis : ${item.penulis || item.pic || "Tim Redaksi Humas"}`,
    `Editor  : ${item.editor || "Redaksi Humas"}`
  );
  if (publicUrl) {
    lines.push("", `Baca selengkapnya:`, publicUrl);
  }
  return lines.join("\n");
}
