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
  return jsonResponse({
    ok: true,
    serverConfigured: hasServerKey,
    defaultModel: normalizeGeminiModel(env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL)
  }, 200);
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
        return { ok: false, status: 502, error: "Respons dari Gemini API kosong." };
      }
      return { ok: true, text, modelUsed: modelName };
    }

    lastStatus = res.status;
    const errJson = await res.json().catch(() => null);
    lastReason = String(errJson?.error?.message || "").trim();

    if (res.status === 404 || res.status === 503) {
      continue;
    }
    break;
  }

  if (lastStatus === 429) {
    return {
      ok: false,
      status: 429,
      error: "Batas permintaan gratis Gemini API tercapai sementara (429). Tunggu beberapa detik lalu coba lagi."
    };
  }
  if (lastStatus === 400 || lastStatus === 401 || lastStatus === 403) {
    return {
      ok: false,
      status: lastStatus,
      error: `API Key Gemini ditolak (${lastStatus}). ${lastReason ? lastReason.slice(0, 180) : "Periksa API Key Anda di Pengaturan Chatbot."}`
    };
  }
  return {
    ok: false,
    status: lastStatus >= 400 ? lastStatus : 502,
    error: lastReason
      ? `Gemini API gagal (${lastStatus}): ${lastReason.slice(0, 200)}`
      : `Gemini API tidak merespons (HTTP ${lastStatus}).`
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
    return jsonResponse({ error: "Payload permintaan chatbot tidak valid." }, 400);
  }

  const provider = String(body.provider || "gemini").trim().toLowerCase();
  const message = String(body.message || "").trim();
  if (!message) {
    return jsonResponse({ error: "Pesan tidak boleh kosong." }, 400);
  }
  const systemPrompt = String(body.systemPrompt || "").trim();
  const history = Array.isArray(body.history) ? body.history : [];

  if (provider === "openai") {
    const apiKey = String(body.apiKey || "").trim();
    if (apiKey.length < 8) {
      return jsonResponse({ error: "Masukkan API Key OpenAI terlebih dahulu." }, 400);
    }
    const base = String(body.endpoint || "https://api.openai.com/v1").trim().replace(/\/+$/, "");
    if (!/^https:\/\/[^\s]+$/i.test(base)) {
      return jsonResponse({ error: "Endpoint OpenAI harus diawali https://." }, 400);
    }
    const recent = history.slice(-10);
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: String(body.model || "gpt-4o-mini").trim(),
        messages: [
          { role: "system", content: systemPrompt.slice(0, 48000) },
          ...recent.map((m) => ({
            role: m.role === "user" ? "user" : "assistant",
            content: String(m.text || "").slice(0, 4000)
          })),
          { role: "user", content: message.slice(0, 4000) }
        ]
      })
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      const errMsg = errJson?.error?.message || `API OpenAI gagal (${res.status}).`;
      return jsonResponse({ error: errMsg }, res.status >= 400 && res.status < 500 ? res.status : 502);
    }
    const json = await res.json().catch(() => null);
    const text = String(json?.choices?.[0]?.message?.content || "").trim();
    if (!text) return jsonResponse({ error: "Respons API OpenAI kosong." }, 502);
    return jsonResponse({ ok: true, text, modelUsed: String(body.model || "gpt-4o-mini"), source: "openai" }, 200);
  }

  const clientKey = String(body.apiKey || "").trim();
  const serverKey = String(env.GEMINI_API_KEY || "").trim();
  const activeKey = clientKey || serverKey;
  if (activeKey.length < 10) {
    return jsonResponse(
      { error: "API Key Gemini belum diatur. Tempel API Key di pengaturan chatbot atau tambahkan secret GEMINI_API_KEY di Cloudflare." },
      400
    );
  }

  const result = await callGeminiWithFallback({
    apiKey: activeKey,
    model: body.model || env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    systemPrompt,
    history,
    message
  });

  if (!result.ok) {
    return jsonResponse({ error: result.error }, result.status);
  }

  return jsonResponse({
    ok: true,
    text: result.text,
    modelUsed: result.modelUsed,
    source: clientKey ? "gemini-client" : "gemini-server"
  }, 200);
}
