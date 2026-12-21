function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store"
    }
  });
}

async function verifyFirebaseOperator(idToken, firebaseApiKey) {
  if (!idToken || !firebaseApiKey) return null;
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken })
    }
  );
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const user = Array.isArray(data?.users) ? data.users[0] : null;
  if (!user || !user.email || user.disabled) return null;
  return { uid: user.localId, email: user.email };
}

function getGowaEnv(env) {
  const baseUrl = String(env.GOWA_BASE_URL || "").trim().replace(/\/+$/g, "");
  const basicAuth = String(env.GOWA_BASIC_AUTH || "").trim();
  const deviceId = String(env.GOWA_DEVICE_ID || "").trim();
  const firebaseApiKey = String(env.FIREBASE_WEB_API_KEY || "").trim();
  return { baseUrl, basicAuth, deviceId, firebaseApiKey };
}

function buildGowaHeaders(cfg, extra = {}) {
  const headers = { ...extra };
  if (cfg.basicAuth) {
    headers.Authorization = `Basic ${btoa(cfg.basicAuth)}`;
  }
  if (cfg.deviceId) {
    headers["X-Device-Id"] = cfg.deviceId;
  }
  return headers;
}

function normalizePhoneTarget(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.includes("@g.us") || s.includes("@s.whatsapp.net")) return s;
  const digits = s.replace(/\D/g, "");
  if (!digits || digits.length < 8 || digits.length > 20) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}@s.whatsapp.net`;
  if (digits.startsWith("8")) return `62${digits}@s.whatsapp.net`;
  return `${digits}@s.whatsapp.net`;
}

function extractBearer(request) {
  const authHeader = String(request.headers.get("Authorization") || "");
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const cfg = getGowaEnv(env);
  if (!cfg.baseUrl || !cfg.firebaseApiKey) {
    return jsonResponse({ error: "Konfigurasi server GOWA belum lengkap (GOWA_BASE_URL / FIREBASE_WEB_API_KEY)." }, 503);
  }

  const token = extractBearer(request);
  const operator = await verifyFirebaseOperator(token, cfg.firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir." }, 401);
  }

  const url = new URL(request.url);
  const action = String(url.searchParams.get("action") || "status").trim();

  if (action === "groups") {
    const upstream = await fetch(`${cfg.baseUrl}/user/my/groups`, {
      method: "GET",
      headers: buildGowaHeaders(cfg)
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      return jsonResponse({ error: data?.message || `Gagal memuat grup WA (HTTP ${upstream.status}).` }, 502);
    }
    const rawList = Array.isArray(data?.results?.data)
      ? data.results.data
      : Array.isArray(data?.results)
        ? data.results
        : Array.isArray(data?.data)
          ? data.data
          : [];
    const groups = rawList
      .map((g) => ({
        jid: String(g?.JID || g?.jid || g?.id || "").trim(),
        name: String(g?.Name || g?.name || g?.Subject || g?.subject || "Grup Tanpa Nama").trim(),
        participantCount: Array.isArray(g?.Participants) ? g.Participants.length : Number(g?.participant_count || 0)
      }))
      .filter((g) => g.jid);
    return jsonResponse({ ok: true, groups }, 200);
  }

  const upstream = await fetch(`${cfg.baseUrl}/app/devices`, {
    method: "GET",
    headers: buildGowaHeaders(cfg)
  });
  const data = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    return jsonResponse({ error: data?.message || `Server GOWA tidak merespons (HTTP ${upstream.status}).` }, 502);
  }
  const devices = Array.isArray(data?.results)
    ? data.results
    : Array.isArray(data?.data)
      ? data.data
      : [];
  return jsonResponse({ ok: true, devices, message: data?.message || "Terhubung ke GOWA" }, 200);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const cfg = getGowaEnv(env);
  if (!cfg.baseUrl || !cfg.firebaseApiKey) {
    return jsonResponse({ error: "Konfigurasi server GOWA belum lengkap (GOWA_BASE_URL / FIREBASE_WEB_API_KEY)." }, 503);
  }

  const token = extractBearer(request);
  const operator = await verifyFirebaseOperator(token, cfg.firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir." }, 401);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonResponse({ error: "Payload permintaan tidak valid." }, 400);
  }

  const action = String(body.action || "send-text").trim();
  const phone = normalizePhoneTarget(body.phone || body.target);
  if (!phone) {
    return jsonResponse({ error: "Nomor WhatsApp atau JID grup tujuan tidak valid." }, 400);
  }

  if (action === "send-image") {
    const imageUrl = String(body.imageUrl || "").trim();
    const caption = String(body.caption || body.message || "").trim().slice(0, 4000);
    if (!imageUrl.startsWith("https://")) {
      return jsonResponse({ error: "URL foto berita harus diawali https://." }, 400);
    }

    const upstream = await fetch(`${cfg.baseUrl}/send/image`, {
      method: "POST",
      headers: buildGowaHeaders(cfg, { "Content-Type": "application/json" }),
      body: JSON.stringify({
        phone,
        image_url: imageUrl,
        caption,
        compress: true
      })
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      return jsonResponse({ error: data?.message || `Gagal mengirim gambar via GOWA (HTTP ${upstream.status}).` }, 502);
    }
    return jsonResponse({ ok: true, results: data?.results || data }, 200);
  }

  const message = String(body.message || "").trim().slice(0, 4000);
  if (message.length < 3) {
    return jsonResponse({ error: "Isi pesan WhatsApp minimal 3 karakter." }, 400);
  }

  const upstream = await fetch(`${cfg.baseUrl}/send/message`, {
    method: "POST",
    headers: buildGowaHeaders(cfg, { "Content-Type": "application/json" }),
    body: JSON.stringify({ phone, message })
  });
  const data = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    return jsonResponse({ error: data?.message || `Gagal mengirim pesan via GOWA (HTTP ${upstream.status}).` }, 502);
  }
  return jsonResponse({ ok: true, results: data?.results || data }, 200);
}
