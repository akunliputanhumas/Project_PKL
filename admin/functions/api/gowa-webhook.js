function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store"
    }
  });
}

function base64UrlEncode(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function pemToArrayBuffer(pem) {
  const clean = String(pem || "").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken(clientEmail, privateKeyPem) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(JSON.stringify({
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  }));
  const signingInput = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(privateKeyPem.replace(/\\n/g, "\n")),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(signingInput));
  const jwt = `${signingInput}.${base64UrlEncode(sig)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${encodeURIComponent(jwt)}`,
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error(`OAuth token gagal (${res.status})`);
  const data = await res.json();
  return data.access_token;
}

function timingSafeEqualStr(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  const enc = new TextEncoder();
  const ba = enc.encode(sa);
  const bb = enc.encode(sb);
  const len = Math.max(ba.length, bb.length);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (ba[i] || 0) ^ (bb[i] || 0);
  }
  return diff === 0;
}

async function verifyWebhookSignature(rawBody, request, secret) {
  if (!secret) return false;
  const bearer = String(request.headers.get("Authorization") || "");
  if (timingSafeEqualStr(bearer, `Bearer ${secret}`)) return true;
  const sigHeader = String(request.headers.get("X-Hub-Signature-256") || "").trim().toLowerCase();
  if (!sigHeader.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = `sha256=${Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("")}`;
  return timingSafeEqualStr(expected, sigHeader);
}

function normalizeDigits(raw) {
  const digits = String(raw || "").split("@")[0].replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

function parsePeliputCommand(text) {
  const clean = String(text || "").trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();
  if (/^(SIAP|HADIR|READY)\b/.test(upper)) return { status: "SIAP", note: clean.slice(0, 280) };
  if (/^(OTW|MENUJU|BERANGKAT)\b/.test(upper)) return { status: "OTW", note: clean.slice(0, 280) };
  if (/^(SELESAI|DONE|BERES)\b/.test(upper)) return { status: "SELESAI", note: clean.slice(0, 280) };
  if (/^(KENDALA|BATAL|IZIN|TERLAMBAT)\b/.test(upper)) return { status: "KENDALA", note: clean.slice(0, 280) };
  return null;
}

function readStr(fields, key) {
  return String(fields?.[key]?.stringValue || "").trim();
}

async function replyViaGowa(env, phone, message) {
  const baseUrl = String(env.GOWA_BASE_URL || "").trim().replace(/\/+$/g, "");
  if (!baseUrl || !phone) return;
  const headers = { "Content-Type": "application/json" };
  if (env.GOWA_BASIC_AUTH) headers.Authorization = `Basic ${btoa(String(env.GOWA_BASIC_AUTH).trim())}`;
  if (env.GOWA_DEVICE_ID) headers["X-Device-Id"] = String(env.GOWA_DEVICE_ID).trim();
  await fetch(`${baseUrl}/send/message`, {
    method: "POST",
    headers,
    body: JSON.stringify({ phone, message }),
    signal: AbortSignal.timeout(10000)
  }).catch(() => {});
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const secret = String(env.GOWA_WEBHOOK_SECRET || "").trim();
  const rawBody = await request.text();

  if (!secret || !(await verifyWebhookSignature(rawBody, request, secret))) {
    return jsonResponse({ error: "Signature webhook tidak valid." }, 401);
  }

  const payload = (() => {
    try { return JSON.parse(rawBody); } catch { return null; }
  })();
  if (!payload) return jsonResponse({ error: "Payload JSON tidak valid." }, 400);

  const fromJid = String(payload?.from || payload?.sender_id || payload?.payload?.from || "").trim();
  const textMsg = String(
    payload?.message?.text ||
    payload?.payload?.body ||
    payload?.text ||
    payload?.caption ||
    ""
  ).trim();
  const senderDigits = normalizeDigits(fromJid);
  const parsedCmd = parsePeliputCommand(textMsg);

  if (!senderDigits || !parsedCmd) {
    return jsonResponse({ ok: true, ignored: true, reason: "Bukan perintah konfirmasi peliput (SIAP / OTW / SELESAI / KENDALA)." }, 200);
  }

  const projectId = String(env.FIREBASE_PROJECT_ID || "liputanhumasdandaftarhadir").trim();
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = String(env.FIREBASE_PRIVATE_KEY || "").trim();
  if (!clientEmail || !privateKey) {
    return jsonResponse({ ok: false, error: "Konfigurasi server belum lengkap." }, 503);
  }

  try {
    const accessToken = await getGoogleAccessToken(clientEmail, privateKey);
    const fsBase = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
    const authHeaders = { Authorization: `Bearer ${accessToken}` };

    const [peliputRes, jadwalRes] = await Promise.all([
      fetch(`${fsBase}/tim_peliput?pageSize=200`, { headers: authHeaders }),
      fetch(`${fsBase}/jadwal_liputan?pageSize=300`, { headers: authHeaders })
    ]);
    const peliputJson = await peliputRes.json().catch(() => ({}));
    const jadwalJson = await jadwalRes.json().catch(() => ({}));

    const peliputDocs = Array.isArray(peliputJson?.documents) ? peliputJson.documents : [];
    const matchedPeliput = peliputDocs.find((d) => normalizeDigits(readStr(d.fields, "noWa")) === senderDigits);
    if (!matchedPeliput) {
      return jsonResponse({ ok: true, ignored: true, reason: "Nomor pengirim tidak terdaftar." }, 200);
    }

    const peliputNama = readStr(matchedPeliput.fields, "nama");
    const todayWib = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    const jadwalDocs = Array.isArray(jadwalJson?.documents) ? jadwalJson.documents : [];
    const candidates = jadwalDocs
      .filter((d) => {
        const f = d.fields || {};
        return readStr(f, "status") === "Terjadwal"
          && readStr(f, "pic").toLowerCase() === peliputNama.toLowerCase()
          && readStr(f, "tanggal") >= todayWib;
      })
      .sort((a, b) => {
        const ka = `${readStr(a.fields, "tanggal")} ${readStr(a.fields, "waktu")}`;
        const kb = `${readStr(b.fields, "tanggal")} ${readStr(b.fields, "waktu")}`;
        return ka.localeCompare(kb);
      });

    if (!candidates.length) {
      await replyViaGowa(env, fromJid, `Halo ${peliputNama}, saat ini tidak ada jadwal liputan aktif atas nama Anda.`);
      return jsonResponse({ ok: true, matched: false }, 200);
    }

    const targetDoc = candidates[0];
    const docId = targetDoc.name.split("/").pop();
    const judul = readStr(targetDoc.fields, "judul");
    const nowIso = new Date().toISOString();

    const patchUrl = `${fsBase}/jadwal_liputan/${encodeURIComponent(docId)}?updateMask.fieldPaths=peliputStatus&updateMask.fieldPaths=peliputStatusAt&updateMask.fieldPaths=peliputStatusNote&updateMask.fieldPaths=updatedAt`;
    const patchRes = await fetch(patchUrl, {
      method: "PATCH",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          peliputStatus: { stringValue: parsedCmd.status },
          peliputStatusAt: { stringValue: nowIso },
          peliputStatusNote: { stringValue: parsedCmd.note },
          updatedAt: { stringValue: nowIso }
        }
      })
    });

    if (!patchRes.ok) {
      return jsonResponse({ ok: false, error: `Gagal memperbarui status jadwal (${patchRes.status}).` }, 502);
    }

    await replyViaGowa(
      env,
      fromJid,
      `Terima kasih ${peliputNama}.\nStatus liputan "${judul}" tercatat: *${parsedCmd.status}*.\n— Sistem Humas DPRD Kab. Brebes`
    );

    return jsonResponse({ ok: true, docId, peliputNama, status: parsedCmd.status }, 200);
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Gagal memproses webhook GOWA." }, 500);
  }
}
