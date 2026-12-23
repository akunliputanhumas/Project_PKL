const STORAGE_KEY = "dprd_chatbot_ai_cfg_v2";
const LEGACY_STORAGE_KEY = "dprd_chatbot_ai_cfg_v1";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_MODEL_PRESETS = [
  { value: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite (Gratis · Cepat · Disarankan)" },
  { value: "gemini-flash-lite-latest", label: "gemini-flash-lite-latest (Gratis · Auto Terbaru)" },
  { value: "gemini-flash-latest", label: "gemini-flash-latest (Gratis · Penalaran Lebih Dalam)" }
];

const RETIRED_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-pro"
]);

const DEFAULT_CFG = {
  provider: "gemini",
  apiKey: "",
  model: DEFAULT_GEMINI_MODEL,
  endpoint: ""
};

function sanitizeModel(raw, provider) {
  const m = String(raw || "").trim();
  if (provider === "gemini") {
    if (!m || RETIRED_MODELS.has(m)) return DEFAULT_GEMINI_MODEL;
    return m;
  }
  return m || "gpt-4o-mini";
}

export function getChatbotConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (raw && typeof raw === "object") {
      const provider = ["builtin", "gemini", "openai"].includes(raw.provider) ? raw.provider : "gemini";
      return {
        provider,
        apiKey: String(raw.apiKey || "").trim(),
        model: sanitizeModel(raw.model, provider),
        endpoint: String(raw.endpoint || "").trim()
      };
    }
    const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "null");
    if (legacy && typeof legacy === "object") {
      const provider = legacy.provider === "openai" ? "openai" : "gemini";
      return {
        provider,
        apiKey: String(legacy.apiKey || "").trim(),
        model: sanitizeModel(legacy.model, provider),
        endpoint: String(legacy.endpoint || "").trim()
      };
    }
    return { ...DEFAULT_CFG };
  } catch {
    return { ...DEFAULT_CFG };
  }
}

export function saveChatbotConfig(partial = {}) {
  const prev = getChatbotConfig();
  const next = { ...prev, ...partial };
  if (!["builtin", "gemini", "openai"].includes(next.provider)) next.provider = "gemini";
  next.apiKey = String(next.apiKey || "").trim();
  next.model = sanitizeModel(next.model, next.provider);
  next.endpoint = String(next.endpoint || "").trim();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getChatbotModeLabel(cfg = null, serverConfigured = false) {
  const c = cfg || getChatbotConfig();
  if (c.provider === "gemini") {
    if (c.apiKey || serverConfigured) return "Gemini AI · Sinkron Live";
    return "Gemini AI (Perlu API Key)";
  }
  if (c.provider === "openai") {
    return c.apiKey ? "OpenAI API · Sinkron Live" : "OpenAI (Perlu API Key)";
  }
  return "Mode Lokal (Offline)";
}
