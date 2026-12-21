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
    body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${encodeURIComponent(jwt)}`
  });
  if (!res.ok) throw new Error(`OAuth token gagal (${res.status})`);
  const data = await res.json();
  return data.access_token;
}

function readStr(fields, key) {
  return String(fields?.[key]?.stringValue || "").trim();
}

function normalizePhone(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.includes("@g.us") || s.includes("@s.whatsapp.net")) return s;
  const digits = s.replace(/\D/g, "");
  if (digits.length < 8) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}@s.whatsapp.net`;
  if (digits.startsWith("8")) return `62${digits}@s.whatsapp.net`;
  return `${digits}@s.whatsapp.net`;
}

async function sendGowa(env, phone, message) {
  const baseUrl = String(env.GOWA_BASE_URL || "").trim().replace(/\/+$/g, "");
  if (!baseUrl || !phone) return false;
  const headers = { "Content-Type": "application/json" };
  if (env.GOWA_BASIC_AUTH) headers.Authorization = `Basic ${btoa(String(env.GOWA_BASIC_AUTH).trim())}`;
  if (env.GOWA_DEVICE_ID) headers["X-Device-Id"] = String(env.GOWA_DEVICE_ID).trim();
  const res = await fetch(`${baseUrl}/send/message`, {
    method: "POST",
    headers,
    body: JSON.stringify({ phone, message })
  });
  return res.ok;
}

function getWibNow() {
  const wibMs = Date.now() + 7 * 3600 * 1000;
  const dt = new Date(wibMs);
  const isoDate = dt.toISOString().slice(0, 10);
  const minutesOfDay = dt.getUTCHours() * 60 + dt.getUTCMinutes();
  return { isoDate, minutesOfDay };
}

function parseMinutes(hhmm) {
  const m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

async function runScheduler(env, mode = "reminders") {
  const projectId = String(env.FIREBASE_PROJECT_ID || "liputanhumasdandaftarhadir").trim();
  const accessToken = await getGoogleAccessToken(env.FIREBASE_CLIENT_EMAIL, env.FIREBASE_PRIVATE_KEY);
  const fsBase = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const authHeaders = { Authorization: `Bearer ${accessToken}` };

  const [jadwalRes, peliputRes] = await Promise.all([
    fetch(`${fsBase}/jadwal_liputan?pageSize=300`, { headers: authHeaders }),
    fetch(`${fsBase}/tim_peliput?pageSize=200`, { headers: authHeaders })
  ]);
  const jadwalDocs = (await jadwalRes.json().catch(() => ({}))).documents || [];
  const peliputDocs = (await peliputRes.json().catch(() => ({}))).documents || [];

  const phoneByName = new Map();
  peliputDocs.forEach((d) => {
    const nama = readStr(d.fields, "nama").toLowerCase();
    const noWa = readStr(d.fields, "noWa");
    if (nama && noWa) phoneByName.set(nama, noWa);
  });

  const { isoDate, minutesOfDay } = getWibNow();
  const todayItems = jadwalDocs
    .map((d) => ({
      id: d.name.split("/").pop(),
      judul: readStr(d.fields, "judul"),
      kategori: readStr(d.fields, "kategori"),
      tanggal: readStr(d.fields, "tanggal"),
      waktu: readStr(d.fields, "waktu"),
      lokasi: readStr(d.fields, "lokasi"),
      pic: readStr(d.fields, "pic"),
      dresscode: readStr(d.fields, "dresscode"),
      status: readStr(d.fields, "status"),
      reminderSentAt: readStr(d.fields, "reminderSentAt")
    }))
    .filter((it) => it.status === "Terjadwal" && it.tanggal === isoDate)
    .sort((a, b) => a.waktu.localeCompare(b.waktu));

  if (mode === "digest") {
    const groupJid = normalizePhone(env.GOWA_DEFAULT_GROUP_JID);
    if (!groupJid || todayItems.length === 0) return { mode, sent: 0 };
    const lines = [
      `*REKAP JADWAL LIPUTAN PAGI — HUMAS DPRD KAB. BREBES*`,
      `Tanggal: ${isoDate} (${todayItems.length} agenda)`,
      "",
      ...todayItems.map((it, i) => [
        `${i + 1}. *${it.judul}*`,
        `   Jam: ${it.waktu} WIB · ${it.kategori}`,
        `   Lokasi: ${it.lokasi || "Gedung DPRD Brebes"}`,
        `   Peliput: ${it.pic || "-"}${it.dresscode ? ` · Pakaian: ${it.dresscode}` : ""}`
      ].join("\n")),
      "",
      "Balas *SIAP* / *OTW* / *SELESAI* untuk konfirmasi otomatis."
    ].join("\n");
    const ok = await sendGowa(env, groupJid, lines);
    return { mode, sent: ok ? 1 : 0 };
  }

  let sentCount = 0;
  for (const it of todayItems) {
    if (it.reminderSentAt) continue;
    const eventMin = parseMinutes(it.waktu);
    if (eventMin === null) continue;
    const diff = eventMin - minutesOfDay;
    if (diff < 35 || diff > 75) continue;

    const picPhone = normalizePhone(phoneByName.get(it.pic.toLowerCase()) || "");
    const groupJid = normalizePhone(env.GOWA_DEFAULT_GROUP_JID);
    const msg = [
      `*PENGINGAT H-1 JAM LIPUTAN — HUMAS DPRD BREBES*`,
      "",
      `Kegiatan : ${it.judul}`,
      `Waktu    : ${it.waktu} WIB`,
      `Lokasi   : ${it.lokasi || "Gedung DPRD Brebes"}`,
      `Peliput  : ${it.pic || "-"}`,
      ...(it.dresscode ? [`Pakaian  : ${it.dresscode}`] : []),
      "",
      "Balas *SIAP* atau *OTW* untuk konfirmasi kehadiran tim."
    ].join("\n");

    const targets = [picPhone, groupJid].filter((v, idx, arr) => v && arr.indexOf(v) === idx);
    let anyOk = false;
    for (const target of targets) {
      if (await sendGowa(env, target, msg)) anyOk = true;
    }

    if (anyOk) {
      sentCount += 1;
      const nowIso = new Date().toISOString();
      await fetch(
        `${fsBase}/jadwal_liputan/${encodeURIComponent(it.id)}?updateMask.fieldPaths=reminderSentAt&updateMask.fieldPaths=updatedAt`,
        {
          method: "PATCH",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({
            fields: {
              reminderSentAt: { stringValue: nowIso },
              updatedAt: { stringValue: nowIso }
            }
          })
        }
      ).catch(() => {});
    }
  }
  return { mode, sent: sentCount };
}

export default {
  async scheduled(event, env) {
    const mode = event.cron === "0 0 * * *" ? "digest" : "reminders";
    await runScheduler(env, mode);
  },

  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ ok: true, service: "dprd-brebes-wa-scheduler" }), {
        headers: { "Content-Type": "application/json" }
      });
    }
    const secret = String(env.SCHEDULER_SECRET || "").trim();
    const auth = String(request.headers.get("Authorization") || "");
    if (!secret || auth !== `Bearer ${secret}`) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    const mode = body?.mode === "digest" ? "digest" : "reminders";
    const result = await runScheduler(env, mode);
    return new Response(JSON.stringify({ ok: true, ...result }), {
      headers: { "Content-Type": "application/json" }
    });
  }
};
