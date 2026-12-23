const DEFAULT_FIREBASE_API_KEY = "AIzaSyASkBQ-QIko0gVFhMq2NwgKKP7VV9O1Z1k";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest"
];
const RETIRED_MODELS = new Set(["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-1.5-flash", "gemini-1.5-pro"]);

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

function extractBearer(request) {
  const authHeader = String(request.headers.get("Authorization") || "");
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
}

function normalizeGeminiModel(raw) {
  const m = String(raw || "").trim().replace(/^models\//, "");
  if (!m || RETIRED_MODELS.has(m)) return DEFAULT_GEMINI_MODEL;
  return m;
}

export async function onRequestGet(context) {
  const { request, env = {} } = context;
  const firebaseApiKey = String(env.FIREBASE_WEB_API_KEY || DEFAULT_FIREBASE_API_KEY).trim();
  const operator = await verifyFirebaseOperator(extractBearer(request), firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir." }, 401);
  }
  const hasServerKey = String(env.GEMINI_API_KEY || "").trim().length >= 10;
  const model = normalizeGeminiModel(env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
  console.info("[api/chat] status check", { configured: hasServerKey, model });
  return jsonResponse({ ok: true }, 200);
}

async function callGeminiWithFallback({ apiKey, model, systemPrompt, history, message }) {
  const primary = normalizeGeminiModel(model);
  const candidates = [primary, ...FALLBACK_GEMINI_MODELS.filter((m) => m !== primary)];
  const recent = Array.isArray(history) ? history.slice(-10) : [];
  const contents = [
    ...recent
      .filter((m) => m && String(m.text || "").trim())
      .map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: String(m.text || "").slice(0, 4000) }]
      })),
    { role: "user", parts: [{ text: String(message || "").slice(0, 4000) }] }
  ];

  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: String(systemPrompt || "").slice(0, 48000) }] },
    contents,
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 2048
    }
  });

  let lastStatus = 502;
  let lastReason = "";

  for (const modelName of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      const text = json?.candidates?.[0]?.content?.parts
        ?.filter((p) => !p.thought)
        .map((p) => p.text || "")
        .join("")
        .trim();
      if (!text) {
        console.error("[api/chat] empty response from model", { model: modelName });
        return { ok: false, status: 502, error: "Layanan asisten tidak memberikan jawaban. Silakan coba lagi." };
      }
      return { ok: true, text, modelUsed: modelName };
    }

    lastStatus = res.status;
    const errJson = await res.json().catch(() => null);
    lastReason = String(errJson?.error?.message || "").trim();
    console.warn("[api/chat] model attempt failed", { model: modelName, status: lastStatus, reason: lastReason.slice(0, 180) });

    if (res.status === 404 || res.status === 429 || res.status === 503) {
      continue;
    }
    break;
  }

  console.error("[api/chat] all models failed", { status: lastStatus, reason: lastReason.slice(0, 220) });

  if (lastStatus === 429) {
    return {
      ok: false,
      status: 429,
      error: "Asisten sedang sibuk karena batas pemakaian sementara. Tunggu beberapa detik lalu coba lagi."
    };
  }
  return {
    ok: false,
    status: lastStatus >= 400 ? lastStatus : 502,
    error: "Layanan asisten sedang mengalami gangguan sementara. Silakan coba beberapa saat lagi."
  };
}

export async function onRequestPost(context) {
  const { request, env = {} } = context;
  const firebaseApiKey = String(env.FIREBASE_WEB_API_KEY || DEFAULT_FIREBASE_API_KEY).trim();
  const operator = await verifyFirebaseOperator(extractBearer(request), firebaseApiKey);
  if (!operator) {
    return jsonResponse({ error: "Sesi operator tidak valid atau telah berakhir. Silakan login ulang." }, 401);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonResponse({ error: "Permintaan tidak valid." }, 400);
  }

  const message = String(body.message || "").trim();
  if (!message) {
    return jsonResponse({ error: "Pesan tidak boleh kosong." }, 400);
  }
  const systemPrompt = String(body.systemPrompt || "").trim();
  const history = Array.isArray(body.history) ? body.history : [];

  const serverKey = String(env.GEMINI_API_KEY || "").trim();
  const model = normalizeGeminiModel(env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL);
  if (serverKey.length < 10) {
    console.error("[api/chat] backend key not configured", { configured: false, model });
    return jsonResponse(
      { error: "Layanan asisten sedang tidak tersedia sementara. Silakan coba beberapa saat lagi." },
      503
    );
  }

  const result = await callGeminiWithFallback({
    apiKey: serverKey,
    model,
    systemPrompt,
    history,
    message
  });

  if (!result.ok) {
    return jsonResponse({ error: result.error }, result.status);
  }

  console.info("[api/chat] reply ok", { model: result.modelUsed, configured: true });
  return jsonResponse({
    ok: true,
    text: result.text
  }, 200);
}
