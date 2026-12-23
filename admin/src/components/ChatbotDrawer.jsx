import React, { useEffect, useRef, useState } from "react";
import { MessageSquare, RefreshCw, Send, Settings, X } from "lucide-react";
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_PRESETS,
  getChatbotConfig,
  getServerGeminiMeta,
  saveChatbotConfig,
  getChatbotModeLabel
} from "../chatbot/config.js";
import { askRedaksiChatbot, checkServerGeminiStatus } from "../chatbot/engine.js";
import { lockScroll, unlockScroll } from "../scrollLock.js";

const INITIAL_MSG = {
  role: "assistant",
  text: "Halo. Ada yang bisa dibantu untuk penyusunan naskah berita atau pengecekan agenda?",
  actions: []
};

const PRESET_VALUES = GEMINI_MODEL_PRESETS.map((p) => p.value);

export default function ChatbotDrawer({ isOpen, onClose, store, getComposerContext }) {
  const [messages, setMessages] = useState([INITIAL_MSG]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [appliedLabels, setAppliedLabels] = useState({});
  const [serverConfigured, setServerConfigured] = useState(() => getServerGeminiMeta().serverConfigured);

  const initCfg = getChatbotConfig();
  const [provider, setProvider] = useState(initCfg.provider);
  const [apiKey, setApiKey] = useState(initCfg.apiKey);
  const [geminiModel, setGeminiModel] = useState(
    PRESET_VALUES.includes(initCfg.model) ? initCfg.model : DEFAULT_GEMINI_MODEL
  );
  const [customModel, setCustomModel] = useState(initCfg.model || "gpt-4o-mini");
  const [endpoint, setEndpoint] = useState(initCfg.endpoint || "");
  const [modeLabel, setModeLabel] = useState(() => getChatbotModeLabel(initCfg, getServerGeminiMeta().serverConfigured));
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    let alive = true;
    const syncFromConfig = (serverFlag = getServerGeminiMeta().serverConfigured) => {
      const cfg = getChatbotConfig();
      setProvider(cfg.provider);
      setApiKey(cfg.apiKey);
      setGeminiModel(PRESET_VALUES.includes(cfg.model) ? cfg.model : DEFAULT_GEMINI_MODEL);
      setCustomModel(cfg.model || "gpt-4o-mini");
      setEndpoint(cfg.endpoint || "");
      setServerConfigured(Boolean(serverFlag));
      setModeLabel(getChatbotModeLabel(cfg, serverFlag));
    };
    syncFromConfig();

    const unsubStore = store?.subscribe?.(() => {
      if (!alive || settingsOpen) return;
      syncFromConfig(getServerGeminiMeta().serverConfigured);
    });

    checkServerGeminiStatus(store).then((st) => {
      if (!alive) return;
      setServerConfigured(st.serverConfigured);
      setModeLabel(getChatbotModeLabel(getChatbotConfig(), st.serverConfigured));
    });

    lockScroll("chatbot");
    const t = setTimeout(() => inputRef.current?.focus(), 30);

    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      clearTimeout(t);
      unsubStore?.();
      document.removeEventListener("keydown", onKey);
      unlockScroll("chatbot");
    };
  }, [isOpen, onClose, store]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, isSending, isOpen]);

  if (!isOpen) return null;

  const composerCtx = getComposerContext?.() || null;
  const quickPrompts = composerCtx?.isOpen
    ? ["Audit kelengkapan naskah saya", "Buatkan paragraf pembuka jurnalistik", "Ringkas berita ini jadi 2 kalimat", "Saran 3 judul berita", "Buatkan teks share WA"]
    : ["Jadwal liputan aktif saat ini", "Rekap kehadiran rapat terbaru", "Siapa Pimpinan & Ketua Komisi?", "Cek status tim peliput sekarang"];

  const sendMessage = async (rawText) => {
    const text = String(rawText || "").trim();
    if (!text || isSending) return;
    const nextHistory = [...messages];
    setMessages((prev) => [...prev, { role: "user", text, actions: [] }]);
    setInput("");
    setIsSending(true);
    try {
      const res = await askRedaksiChatbot({
        message: text,
        history: nextHistory,
        store,
        composerContext: getComposerContext?.() || null
      });
      setMessages((prev) => [...prev, { role: "assistant", text: res.text, actions: res.actions || [] }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: err?.message || "Gagal memproses permintaan. Coba lagi.", actions: [] }
      ]);
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const handleAction = async (key, action) => {
    const ctx = getComposerContext?.();
    if (action.type === "copy") {
      try { await navigator.clipboard?.writeText(action.value); } catch {}
      setAppliedLabels((p) => ({ ...p, [key]: "Tersalin" }));
    } else if (action.type === "insert-html" && ctx?.insertHtml) {
      ctx.insertHtml(action.value);
      setAppliedLabels((p) => ({ ...p, [key]: "Disisipkan" }));
    } else if (action.type === "set-title" && ctx?.setTitle) {
      ctx.setTitle(action.value);
      setAppliedLabels((p) => ({ ...p, [key]: "Diterapkan" }));
    } else if (action.type === "set-summary" && ctx?.setSummary) {
      ctx.setSummary(action.value);
      setAppliedLabels((p) => ({ ...p, [key]: "Diterapkan" }));
    }
  };

  const activeModel = provider === "gemini" ? geminiModel : customModel;

  const handleSaveCfg = async () => {
    setSaving(true);
    try {
      const payload = { provider, apiKey: String(apiKey || "").trim(), model: activeModel, endpoint };
      const res = store?.saveChatbotConfig
        ? await store.saveChatbotConfig(payload)
        : { ok: true, data: saveChatbotConfig(payload) };
      const saved = res?.data || saveChatbotConfig(payload);
      setModeLabel(getChatbotModeLabel(saved, serverConfigured));
      setSettingsOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleTestCfg = async () => {
    const key = String(apiKey || "").trim();
    if (provider === "gemini" && !key && !serverConfigured) {
      setTestResult({ ok: false, text: "Masukkan API Key terlebih dahulu." });
      return;
    }
    if (provider === "openai" && !key) {
      setTestResult({ ok: false, text: "Masukkan API Key terlebih dahulu." });
      return;
    }
    setTesting(true);
    setTestResult(null);
    const payload = { provider, apiKey: key, model: activeModel, endpoint };
    const savedRes = store?.saveChatbotConfig
      ? await store.saveChatbotConfig(payload)
      : { ok: true, data: saveChatbotConfig(payload) };
    const saved = savedRes?.data || saveChatbotConfig(payload);
    setModeLabel(getChatbotModeLabel(saved, serverConfigured));
    try {
      const res = await askRedaksiChatbot({
        message: "Sebutkan jumlah anggota DPRD aktif di database dalam 1 kalimat singkat.",
        history: [],
        store,
        composerContext: null,
        cfgOverride: saved
      });
      setTestResult({
        ok: true,
        text: `Terhubung (${res.modelUsed || activeModel}): ${String(res.text || "").slice(0, 120)}`
      });
    } catch (err) {
      setTestResult({ ok: false, text: err?.message || "Gagal terhubung. Periksa API Key." });
    } finally {
      setTesting(false);
    }
  };

  return (
    <>
      <div
        id="cb-backdrop"
        onClick={onClose}
        className="fixed inset-0 z-[55] bg-zinc-950/25 backdrop-blur-[1px] transition-opacity"
        aria-hidden="true"
      />
      <aside
        id="cb-drawer"
        aria-label="Chatbot Redaksi"
        className="fixed inset-y-0 right-0 z-[56] w-full sm:w-[420px] bg-white dark:bg-[#0D1526] border-l border-[#D4DFEE] dark:border-[#22324F] shadow-modal flex flex-col"
      >
        <div className="px-4 py-3 border-b border-[#E4EAF3] dark:border-[#1E2E4A] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#0F2942] dark:bg-[#E5BE67] text-white dark:text-[#0B1120] flex items-center justify-center shrink-0">
              <MessageSquare className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#0F2942] dark:text-slate-50 leading-tight truncate">Chatbot Redaksi</h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">{modeLabel}</span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="p-1.5 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800"
              title="Pengaturan Model & API Key"
              aria-label="Pengaturan Chatbot"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMessages([INITIAL_MSG]);
                setAppliedLabels({});
              }}
              className="p-1.5 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800"
              title="Mulai Percakapan Baru"
              aria-label="Reset Percakapan"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800"
              title="Tutup (Esc)"
              aria-label="Tutup Chatbot"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {settingsOpen && (
          <div className="px-4 py-3 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 space-y-2.5 text-xs shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">Pengaturan Asisten</div>
              {provider === "gemini" && (serverConfigured || apiKey.trim().length >= 10) && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-500/35">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  <span>Terkonfigurasi</span>
                </span>
              )}
            </div>
            <select
              value={provider}
              onChange={(e) => {
                const next = e.target.value;
                setProvider(next);
                setTestResult(null);
                if (next === "openai" && (!customModel || customModel.startsWith("gemini-"))) {
                  setCustomModel("gpt-4o-mini");
                }
              }}
              className="field-input h-8 min-h-0 text-xs"
            >
              <option value="gemini">Gemini AI</option>
              <option value="openai">OpenAI / Compatible</option>
              <option value="builtin">Mode Offline</option>
            </select>

            {provider !== "builtin" && (
              <div className="space-y-2">
                <div className="space-y-1">
                  {provider === "gemini" && serverConfigured && !apiKey.trim() && (
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Aktif di server &middot; tidak perlu diisi ulang
                    </div>
                  )}
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      provider === "gemini" && serverConfigured
                        ? "Tersimpan di server — kosongkan jika tidak diganti"
                        : "Masukkan API Key"
                    }
                    className="field-input h-8 min-h-0 text-xs"
                  />
                </div>
                {provider === "gemini" ? (
                  <select value={geminiModel} onChange={(e) => setGeminiModel(e.target.value)} className="field-input h-8 min-h-0 text-xs">
                    {GEMINI_MODEL_PRESETS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                ) : (
                  <>
                    <input
                      type="text"
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                      placeholder="Model"
                      className="field-input h-8 min-h-0 text-xs"
                    />
                    <input
                      type="url"
                      value={endpoint}
                      onChange={(e) => setEndpoint(e.target.value)}
                      placeholder="Endpoint (opsional)"
                      className="field-input h-8 min-h-0 text-xs"
                    />
                  </>
                )}
                {testResult && (
                  <div className={`text-[11px] font-medium ${testResult.ok ? "text-emerald-700" : "text-red-600"}`}>
                    {testResult.text}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              {provider !== "builtin" && (
                <button type="button" disabled={testing || saving} onClick={handleTestCfg} className="btn-secondary h-7 min-h-0 px-2.5 text-xs">
                  {testing ? "Menguji..." : "Uji Koneksi"}
                </button>
              )}
              <button type="button" disabled={saving} onClick={handleSaveCfg} className="btn-primary h-7 min-h-0 px-3 text-xs">
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        )}

        <div ref={listRef} className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 bg-[#F5F8FC] dark:bg-[#0B1120]">
          {messages.map((m, idx) => {
            const isUser = m.role === "user";
            return (
              <div key={idx} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? "bg-[#0F2942] dark:bg-[#E5BE67] text-white dark:text-[#0B1120] font-medium"
                      : "bg-white dark:bg-[#111B2E] border border-[#DCE3EE] dark:border-[#22324F] text-[#0F1E33] dark:text-slate-100 shadow-panel"
                  }`}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                  {!isUser && m.actions?.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-wrap gap-1.5">
                      {m.actions.map((a, aIdx) => {
                        const k = `${idx}:${aIdx}`;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => handleAction(k, a)}
                            className="px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-900 dark:hover:bg-zinc-100 hover:text-white dark:hover:text-zinc-950 text-[11px] font-medium text-zinc-800 dark:text-zinc-100 transition-colors"
                          >
                            {appliedLabels[k] || a.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {isSending && (
            <div className="flex justify-start">
              <div className="rounded-lg px-3 py-2 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400">Menyusun jawaban dari data live...</div>
            </div>
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {quickPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendMessage(p)}
              className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 whitespace-nowrap transition-colors"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-end gap-2 shrink-0"
        >
          <textarea
            ref={inputRef}
            rows={1}
            maxLength={1200}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder="Tanyakan data DPRD, jadwal, kehadiran, atau minta susun berita..."
            className="field-input min-h-[38px] max-h-[110px] py-2 text-xs resize-none flex-1"
          />
          <button type="submit" disabled={isSending} className="btn-primary h-[38px] w-[38px] p-0 shrink-0" aria-label="Kirim">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </>
  );
}
