import React, { useEffect, useRef, useState } from "react";
import { MessageSquare, RefreshCw, Send, X } from "lucide-react";
import { clearLegacyChatbotStorage } from "../chatbot/config.js";
import { askRedaksiChatbot } from "../chatbot/engine.js";
import { lockScroll, unlockScroll } from "../scrollLock.js";

const INITIAL_MSG = {
  role: "assistant",
  text: "Halo. Ada yang bisa dibantu untuk penyusunan naskah berita atau pengecekan agenda?",
  actions: []
};

export default function ChatbotDrawer({ isOpen, onClose, store, getComposerContext }) {
  const [messages, setMessages] = useState([INITIAL_MSG]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [appliedLabels, setAppliedLabels] = useState({});

  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    clearLegacyChatbotStorage();
    lockScroll("chatbot");
    const t = setTimeout(() => inputRef.current?.focus(), 30);

    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      unlockScroll("chatbot");
    };
  }, [isOpen, onClose]);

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
        { role: "assistant", text: err?.message || "Layanan asisten sedang mengalami gangguan sementara.", actions: [] }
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
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">Asisten Data &amp; Naskah</span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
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
              <div className="rounded-lg px-3 py-2 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400">Menyusun jawaban...</div>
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
