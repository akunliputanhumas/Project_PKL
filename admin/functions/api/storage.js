const ALLOWED_UPLOAD_PATH_RE = /^dewan\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/;
const ALLOWED_DELETE_PATH_RE = /^dewan\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/;
const ALLOWED_TYPES = new Set(["image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function isWebpMagic(buf) {
  const bytes = new Uint8Array(buf.slice(0, 12));
  if (bytes.length < 12) return false;
  return (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  );
}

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
    return jsonResponse({ error: "Konfigurasi penyimpanan server belum lengkap." }, 503);
  }

  const url = new URL(request.url);
  const { token, objectPath } = parseAuthorizedRequest(request, url);
  if (!token) return jsonResponse({ error: "Token autentikasi tidak ditemukan." }, 401);
  if (!ALLOWED_UPLOAD_PATH_RE.test(objectPath) || objectPath.length > 240) {
    return jsonResponse({ error: "Hanya file foto berformat WebP (.webp) yang diizinkan." }, 400);
  }

  const operator = await verifyFirebaseOperator(token, cfg.firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir." }, 401);
  }

  const contentType = String(request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_TYPES.has(contentType)) {
    return jsonResponse({ error: "Hanya foto berformat WebP (.webp) yang diizinkan." }, 415);
  }

  const bytes = await request.arrayBuffer();
  if (!bytes || bytes.byteLength === 0 || bytes.byteLength > MAX_UPLOAD_BYTES) {
    return jsonResponse({ error: "Ukuran file foto melebihi batas maksimal 5 MB." }, 413);
  }
  if (!isWebpMagic(bytes)) {
    return jsonResponse({ error: "File bukan gambar WebP (.webp) yang valid." }, 415);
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
    return jsonResponse({ error: "Gagal mengunggah foto ke server." }, 502);
  }

  const fotoUrl = `${cfg.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(cfg.bucket)}/${encodedPath}?v=${Date.now()}`;
  return jsonResponse({ ok: true, fotoPath: objectPath, fotoUrl }, 200);
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  const cfg = getStorageEnv(env);
  if (!cfg.supabaseUrl || !cfg.serviceKey || !cfg.firebaseApiKey) {
    return jsonResponse({ error: "Konfigurasi penyimpanan server belum lengkap." }, 503);
  }

  const url = new URL(request.url);
  const { token, objectPath } = parseAuthorizedRequest(request, url);
  if (!token) return jsonResponse({ error: "Token autentikasi tidak ditemukan." }, 401);
  if (!ALLOWED_DELETE_PATH_RE.test(objectPath) || objectPath.length > 240) {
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
