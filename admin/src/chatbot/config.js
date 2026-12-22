const STORAGE_KEY = "dprd_chatbot_ai_cfg_v1";

const DEFAULT_CFG = {
  provider: "builtin",
  apiKey: "",
  model: "gemini-2.5-flash",
  endpoint: ""
};

export function getChatbotConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw || typeof raw !== "object") return { ...DEFAULT_CFG };
    return {
      provider: ["builtin", "gemini", "openai"].includes(raw.provider) ? raw.provider : "builtin",
      apiKey: String(raw.apiKey || "").trim(),
      model: String(raw.model || DEFAULT_CFG.model).trim() || DEFAULT_CFG.model,
      endpoint: String(raw.endpoint || "").trim()
    };
  } catch {
    return { ...DEFAULT_CFG };
  }
}

export function saveChatbotConfig(partial = {}) {
  const next = { ...getChatbotConfig(), ...partial };
  next.apiKey = String(next.apiKey || "").trim();
  next.model = String(next.model || DEFAULT_CFG.model).trim() || DEFAULT_CFG.model;
  next.endpoint = String(next.endpoint || "").trim();
  if (!["builtin", "gemini", "openai"].includes(next.provider)) next.provider = "builtin";
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getChatbotModeLabel(cfg = null) {
  const c = cfg || getChatbotConfig();
  if (c.provider === "gemini" && c.apiKey) return "Gemini AI";
  if (c.provider === "openai" && c.apiKey) return "OpenAI API";
  return "Kontekstual Lokal";
}
