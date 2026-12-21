const ALLOWED_PATH_RE = /^dewan\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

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

function getStorageEnv(env) {
  const supabaseUrl = String(env.SUPABASE_URL || "").trim().replace(/\/+$/g, "");
  const serviceKey = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const bucket = String(env.SUPABASE_BUCKET || "foto-dewan").trim();
  const firebaseApiKey = String(env.FIREBASE_WEB_API_KEY || "").trim();
  return { supabaseUrl, serviceKey, bucket, firebaseApiKey };
}

function parseAuthorizedRequest(request, url) {
  const authHeader = String(request.headers.get("Authorization") || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const objectPath = String(url.searchParams.get("path") || "").trim().replace(/^\/+/g, "");
  return { token, objectPath };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const cfg = getStorageEnv(env);
  if (!cfg.supabaseUrl || !cfg.serviceKey || !cfg.firebaseApiKey) {
    return jsonResponse({ error: "Konfigurasi proxy penyimpanan server belum lengkap." }, 503);
  }

  const url = new URL(request.url);
  const { token, objectPath } = parseAuthorizedRequest(request, url);
  if (!token) return jsonResponse({ error: "Token autentikasi tidak ditemukan." }, 401);
  if (!ALLOWED_PATH_RE.test(objectPath) || objectPath.length > 240) {
    return jsonResponse({ error: "Path file foto tidak valid." }, 400);
  }

  const operator = await verifyFirebaseOperator(token, cfg.firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir." }, 401);
  }

  const contentType = String(request.headers.get("Content-Type") || "image/jpeg").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_TYPES.has(contentType)) {
    return jsonResponse({ error: "Format gambar harus JPG, PNG, atau WebP." }, 415);
  }

  const bytes = await request.arrayBuffer();
  if (!bytes || bytes.byteLength === 0 || bytes.byteLength > MAX_UPLOAD_BYTES) {
    return jsonResponse({ error: "Ukuran file foto melebihi batas maksimal 5 MB." }, 413);
  }

  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const endpoint = `${cfg.supabaseUrl}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${encodedPath}`;

  const upstream = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
      "Content-Type": contentType,
      "x-upsert": "true",
      "cache-control": "3600"
    },
    body: bytes
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => "");
    return jsonResponse({ error: `Gagal mengunggah ke storage (${upstream.status}).`, detail: errText.slice(0, 200) }, 502);
  }

  const fotoUrl = `${cfg.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(cfg.bucket)}/${encodedPath}?v=${Date.now()}`;
  return jsonResponse({ ok: true, fotoPath: objectPath, fotoUrl }, 200);
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  const cfg = getStorageEnv(env);
  if (!cfg.supabaseUrl || !cfg.serviceKey || !cfg.firebaseApiKey) {
    return jsonResponse({ error: "Konfigurasi proxy penyimpanan server belum lengkap." }, 503);
  }

  const url = new URL(request.url);
  const { token, objectPath } = parseAuthorizedRequest(request, url);
  if (!token) return jsonResponse({ error: "Token autentikasi tidak ditemukan." }, 401);
  if (!ALLOWED_PATH_RE.test(objectPath) || objectPath.length > 240) {
    return jsonResponse({ error: "Path file foto tidak valid." }, 400);
  }

  const operator = await verifyFirebaseOperator(token, cfg.firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir." }, 401);
  }

  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const endpoint = `${cfg.supabaseUrl}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${encodedPath}`;
  const upstream = await fetch(endpoint, {
    method: "DELETE",
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`
    }
  });

  if (!upstream.ok && upstream.status !== 404) {
    return jsonResponse({ error: `Gagal menghapus file (${upstream.status}).` }, 502);
  }

  return jsonResponse({ ok: true, deleted: objectPath }, 200);
}
