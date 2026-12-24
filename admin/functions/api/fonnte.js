const DEFAULT_FIREBASE_API_KEY = "AIzaSyASkBQ-QIko0gVFhMq2NwgKKP7VV9O1Z1k";
const FONNTE_BASE = "https://api.fonnte.com";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store"
    }
  });
}

function cleanSecret(raw) {
  return String(raw || "").trim().replace(/^['"]|['"]$/g, "").trim();
}

async function verifyFirebaseOperator(idToken, firebaseApiKey) {
  if (!idToken) return null;
  const keysToTry = [firebaseApiKey, DEFAULT_FIREBASE_API_KEY]
    .map((k) => cleanSecret(k))
    .filter((k, i, arr) => k && arr.indexOf(k) === i);

  for (const apiKey of keysToTry) {
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
          signal: AbortSignal.timeout(10000)
        }
      );
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      const user = Array.isArray(data?.users) ? data.users[0] : null;
      if (user && user.email && !user.disabled) {
        return { uid: user.localId, email: user.email };
      }
    } catch {}
  }
  return null;
}

function extractBearer(request) {
  const authHeader = String(request.headers.get("Authorization") || "");
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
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

function formatFonnteError(raw, fallback) {
  const msg = String(raw || "").trim();
  if (/disconnected\s+device/i.test(msg)) {
    return "Perangkat WhatsApp sedang terputus. Hubungkan kembali perangkat lalu coba lagi.";
  }
  if (/invalid\s+token/i.test(msg)) {
    return "Token perangkat WhatsApp tidak valid.";
  }
  return msg || fallback;
}

export async function onRequestGet(context) {
  const { request, env = {} } = context;
  const firebaseApiKey = String(env.FIREBASE_WEB_API_KEY || DEFAULT_FIREBASE_API_KEY).trim();
  const operator = await verifyFirebaseOperator(extractBearer(request), firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir." }, 401);
  }
  const serverConfigured = String(env.FONNTE_TOKEN || "").trim().length >= 8;
  return jsonResponse({
    ok: true,
    serverConfigured,
    defaultGroupJid: String(env.FONNTE_GROUP_JID || "").trim(),
    defaultGroupName: String(env.FONNTE_GROUP_NAME || "").trim()
  }, 200);
}

export async function onRequestPost(context) {
  const { request, env = {} } = context;
  const firebaseApiKey = String(env.FIREBASE_WEB_API_KEY || DEFAULT_FIREBASE_API_KEY).trim();
  const idToken = extractBearer(request);
  const operator = await verifyFirebaseOperator(idToken, firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir. Silakan login ulang." }, 401);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonResponse({ error: "Payload permintaan tidak valid." }, 400);
  }

  const action = String(body.action || "device").trim().toLowerCase();
  const fonnteToken = cleanSecret(body.token || env.FONNTE_TOKEN || "");
  if (fonnteToken.length < 8 || fonnteToken.length > 200 || /\s/.test(fonnteToken)) {
    return jsonResponse(
      { error: "Token perangkat WhatsApp belum diatur atau tidak valid." },
      400
    );
  }

  if (action === "device") {
    let upstream;
    try {
      upstream = await fetch(`${FONNTE_BASE}/device`, {
        method: "POST",
        headers: { Authorization: fonnteToken },
        signal: AbortSignal.timeout(15000)
      });
    } catch {
      return jsonResponse({ error: "Layanan WhatsApp tidak merespons (timeout)." }, 504);
    }
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || data?.status === false) {
      return jsonResponse(
        { error: formatFonnteError(data?.reason || data?.detail, `Token Fonnte ditolak (HTTP ${upstream.status}).`) },
        upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502
      );
    }
    const statusText = String(data?.device_status || "").trim();
    const connected = statusText.toLowerCase() !== "disconnect";
    return jsonResponse({
      ok: true,
      provider: "fonnte",
      connected,
      device: {
        device: String(data?.device || "").trim(),
        name: String(data?.name || data?.device || "Perangkat Fonnte").trim(),
        status: statusText || "connect",
        quota: data?.quota,
        package: String(data?.package || "").trim(),
        expired: String(data?.expired || "").trim(),
        attachment: Boolean(data?.attachment)
      }
    }, 200);
  }

  if (action === "groups") {
    await fetch(`${FONNTE_BASE}/fetch-group`, {
      method: "POST",
      headers: { Authorization: fonnteToken },
      signal: AbortSignal.timeout(10000)
    }).catch(() => null);

    let upstream;
    try {
      upstream = await fetch(`${FONNTE_BASE}/get-whatsapp-group`, {
        method: "POST",
        headers: { Authorization: fonnteToken },
        signal: AbortSignal.timeout(15000)
      });
    } catch {
      return jsonResponse({ error: "Gagal memuat grup WhatsApp (timeout)." }, 504);
    }
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || data?.status === false) {
      return jsonResponse(
        { error: formatFonnteError(data?.reason || data?.detail, `Gagal memuat daftar grup WA dari Fonnte (HTTP ${upstream.status}).`) },
        502
      );
    }
    const rawList = Array.isArray(data?.data) ? data.data : [];
    const groups = rawList
      .map((g) => ({
        jid: String(g?.id || g?.jid || "").trim(),
        name: String(g?.name || g?.subject || "Grup WhatsApp").trim(),
        participantCount: Number(g?.participant_count || g?.participants || 0)
      }))
      .filter((g) => g.jid);
    return jsonResponse({ ok: true, groups }, 200);
  }

  if (action === "send") {
    const target = normalizeFonnteTarget(body.target);
    if (!target) {
      return jsonResponse({ error: "Nomor WhatsApp atau ID grup tujuan tidak valid." }, 400);
    }
    const message = String(body.message || "").trim().slice(0, 4000);
    if (message.length < 3) {
      return jsonResponse({ error: "Isi pesan WhatsApp terlalu pendek." }, 400);
    }
    const imageUrl = String(body.url || body.imageUrl || "").trim();
    const form = new URLSearchParams();
    form.set("target", target);
    form.set("message", message);
    form.set("countryCode", "62");
    if (imageUrl && imageUrl.startsWith("https://")) {
      form.set("url", imageUrl);
    }

    let upstream;
    try {
      upstream = await fetch(`${FONNTE_BASE}/send`, {
        method: "POST",
        headers: {
          Authorization: fonnteToken,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: form.toString(),
        signal: AbortSignal.timeout(15000)
      });
    } catch {
      return jsonResponse({ error: "Pengiriman WhatsApp melebihi batas waktu." }, 504);
    }
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || data?.status === false) {
      return jsonResponse(
        { error: formatFonnteError(data?.reason || data?.detail, `Gagal mengirim pesan melalui Fonnte (HTTP ${upstream.status}).`) },
        502
      );
    }
    return jsonResponse({ ok: true, provider: "fonnte", results: data }, 200);
  }

  return jsonResponse({ error: "Aksi Fonnte tidak dikenal." }, 400);
}
