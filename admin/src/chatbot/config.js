const LEGACY_KEYS = ["dprd_chatbot_ai_cfg_v2", "dprd_chatbot_ai_cfg_v1"];

export function clearLegacyChatbotStorage() {
  LEGACY_KEYS.forEach((k) => {
    try { localStorage.removeItem(k); } catch {}
  });
}
