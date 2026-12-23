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

let cloudChatbotConfig = null;
let serverGeminiMeta = {
  checked: false,
  serverConfigured: false,
  defaultModel: DEFAULT_GEMINI_MODEL
};

export function getServerGeminiMeta() {
  return { ...serverGeminiMeta };
}

export function setServerGeminiMeta(meta) {
  if (!meta || typeof meta !== "object") return getServerGeminiMeta();
  serverGeminiMeta = {
    checked: Boolean(meta.checked ?? true),
    serverConfigured: Boolean(meta.serverConfigured),
    defaultModel: sanitizeModel(meta.defaultModel || DEFAULT_GEMINI_MODEL, "gemini")
  };
  return getServerGeminiMeta();
}

export function applyRemoteChatbotConfig(remote) {
  if (!remote || typeof remote !== "object") return;
  const provider = ["builtin", "gemini", "openai"].includes(remote.provider) ? remote.provider : "gemini";
  const normalized = {
    provider,
    apiKey: String(remote.apiKey || "").trim(),
    model: sanitizeModel(remote.model, provider),
    endpoint: String(remote.endpoint || "").trim()
  };
  cloudChatbotConfig = normalized;
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || {};
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...existing, ...normalized }));
  } catch {}
}

export function resetRemoteChatbotConfig() {
  cloudChatbotConfig = null;
  serverGeminiMeta = {
    checked: false,
    serverConfigured: false,
    defaultModel: DEFAULT_GEMINI_MODEL
  };
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {}
}

function sanitizeModel(raw, provider) {
  const m = String(raw || "").trim();
  if (provider === "gemini") {
    if (!m || RETIRED_MODELS.has(m)) return DEFAULT_GEMINI_MODEL;
    return m;
  }
  return m || "gpt-4o-mini";
}

export function getChatbotConfig() {
  let localParsed = null;
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (raw && typeof raw === "object") {
      localParsed = raw;
    } else {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "null");
      if (legacy && typeof legacy === "object") localParsed = legacy;
    }
  } catch {}

  const source = cloudChatbotConfig
    ? { ...(localParsed || {}), ...cloudChatbotConfig }
    : localParsed;

  if (source && typeof source === "object") {
    const provider = ["builtin", "gemini", "openai"].includes(source.provider) ? source.provider : "gemini";
    return {
      provider,
      apiKey: String(source.apiKey || "").trim(),
      model: sanitizeModel(source.model, provider),
      endpoint: String(source.endpoint || "").trim(),
      syncedCloud: Boolean(cloudChatbotConfig),
      serverConfigured: Boolean(serverGeminiMeta.serverConfigured)
    };
  }
  return {
    ...DEFAULT_CFG,
    syncedCloud: false,
    serverConfigured: Boolean(serverGeminiMeta.serverConfigured)
  };
}

export function saveChatbotConfig(partial = {}) {
  const prev = getChatbotConfig();
  const nextProvider = ["builtin", "gemini", "openai"].includes(partial.provider ?? prev.provider)
    ? (partial.provider ?? prev.provider)
    : "gemini";
  const next = {
    provider: nextProvider,
    apiKey: String(partial.apiKey !== undefined ? partial.apiKey : prev.apiKey).trim(),
    model: sanitizeModel(partial.model !== undefined ? partial.model : prev.model, nextProvider),
    endpoint: String(partial.endpoint !== undefined ? partial.endpoint : prev.endpoint).trim()
  };
  cloudChatbotConfig = { ...next };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return {
    ...next,
    syncedCloud: true,
    serverConfigured: Boolean(serverGeminiMeta.serverConfigured)
  };
}

export function getChatbotModeLabel(cfg = null, serverConfigured = false) {
  const c = cfg || getChatbotConfig();
  const hasServer = Boolean(serverConfigured || c.serverConfigured || serverGeminiMeta.serverConfigured);
  if (c.provider === "gemini") {
    if (c.apiKey || hasServer) return "Gemini AI · Sinkron Live";
    return "Gemini AI (Perlu API Key)";
  }
  if (c.provider === "openai") {
    return c.apiKey ? "OpenAI API · Sinkron Live" : "OpenAI (Perlu API Key)";
  }
  return "Mode Lokal (Offline)";
}
