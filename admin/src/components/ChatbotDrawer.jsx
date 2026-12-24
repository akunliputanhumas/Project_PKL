import React, { useEffect, useRef, useState } from "react";
import { MessageSquare, RefreshCw, Send, X } from "lucide-react";
import { clearLegacyChatbotStorage } from "../chatbot/config.js";
import { askRedaksiChatbot } from "../chatbot/engine.js";
import { lockScroll, unlockScroll } from "../scrollLock.js";

const INITIAL_MSG = {
  role: "assistant",
  text: "Halo. Saya Asisten Redaksi Divisi Humas DPRD Kabupaten Brebes. Ada yang bisa dibantu terkait berita, jadwal liputan, agenda rapat, atau data kehadiran dewan?",
  actions: []
};

export default function ChatbotDrawer({ isOpen, onClose, store, getComposerContext }) {
  const [messages, setMessages] = useState([INITIAL_MSG]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [appliedLabels, setAppliedLabels] = useState({});
  const [mobileSheetStyle, setMobileSheetStyle] = useState({});

  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    clearLegacyChatbotStorage();
    lockScroll("chatbot");

    const isDesktop = () => window.matchMedia("(min-width: 640px)").matches;
    const t = setTimeout(() => {
      if (isDesktop()) inputRef.current?.focus();
    }, 40);

    const syncViewport = () => {
      if (isDesktop()) {
        setMobileSheetStyle({});
        return;
      }
      const vv = window.visualViewport;
      const vh = vv ? vv.height : window.innerHeight;
      const offsetBottom = vv ? Math.max(0, window.innerHeight - (vv.height + vv.offsetTop)) : 0;
      const maxH = Math.max(280, Math.min(Math.round(vh * 0.8), Math.round(vh - 56)));
      setMobileSheetStyle({
        height: `${maxH}px`,
        maxHeight: `${Math.max(280, Math.round(vh - 48))}px`,
        bottom: `${Math.round(offsetBottom)}px`
      });
    };

    syncViewport();
    window.addEventListener("resize", syncViewport, { passive: true });
    window.visualViewport?.addEventListener("resize", syncViewport, { passive: true });
    window.visualViewport?.addEventListener("scroll", syncViewport, { passive: true });

    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", syncViewport);
      window.visualViewport?.removeEventListener("resize", syncViewport);
      window.visualViewport?.removeEventListener("scroll", syncViewport);
      setMobileSheetStyle({});
      unlockScroll("chatbot");
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, isSending, isOpen]);

  if (!isOpen) return null;

  const composerCtx = getComposerContext?.() || null;
  const quickPrompts = composerCtx?.isOpen
    ? ["Audit kelengkapan naskah berita ini", "Buatkan paragraf pembuka jurnalistik", "Ringkas berita ini jadi 2 kalimat", "Saran 3 judul berita resmi", "Buatkan teks share WA berita ini"]
    : ["Jadwal liputan aktif saat ini", "Rekap kehadiran rapat terbaru", "Siapa Pimpinan & Ketua Komisi DPRD?", "Cek berita terbaru & status publikasi"];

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
      if (window.matchMedia("(min-width: 640px)").matches) {
        inputRef.current?.focus();
      }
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
        className="fixed inset-0 z-[55] bg-[#070C18]/45 backdrop-blur-[2px] transition-opacity"
        aria-hidden="true"
      />
      <aside
        id="cb-drawer"
        aria-label="Chatbot Redaksi"
        style={mobileSheetStyle}
        className="fixed inset-x-0 bottom-0 sm:inset-y-0 sm:left-auto sm:right-0 z-[56] w-full sm:w-[420px] h-[78dvh] max-h-[calc(100dvh-56px)] sm:h-[100dvh] sm:max-h-[100dvh] rounded-t-2xl sm:rounded-none bg-white dark:bg-[#0D1526] border-t border-x sm:border-t-0 sm:border-r-0 sm:border-l border-[#D4DFEE] dark:border-[#22324F] shadow-modal flex flex-col overflow-hidden"
      >
        <div className="sm:hidden pt-2 pb-1 flex justify-center shrink-0 bg-white dark:bg-[#0D1526]" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        <div className="px-4 py-2.5 sm:py-3 border-b border-[#E4EAF3] dark:border-[#1E2E4A] flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-[#0D1526]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#0F2942] dark:bg-[#E5BE67] text-white dark:text-[#0B1120] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#0F2942] dark:text-slate-50 leading-tight truncate">Chatbot Redaksi</h2>
              <span className="text-xs text-slate-600 dark:text-slate-400 block truncate">Khusus Redaksi &amp; Data DPRD</span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMessages([INITIAL_MSG]);
                setAppliedLabels({});
              }}
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#0F2942] dark:hover:text-white hover:bg-[#EEF3FA] dark:hover:bg-[#192844] transition-colors"
              title="Mulai Percakapan Baru"
              aria-label="Reset Percakapan"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#0F2942] dark:hover:text-white hover:bg-[#EEF3FA] dark:hover:bg-[#192844] transition-colors"
              title="Tutup (Esc)"
              aria-label="Tutup Chatbot"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-3 bg-[#F5F8FC] dark:bg-[#0B1120]">
          {messages.map((m, idx) => {
            const isUser = m.role === "user";
            return (
              <div key={idx} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed break-words ${
                    isUser
                      ? "bg-[#0F2942] dark:bg-[#E5BE67] text-white dark:text-[#0B1120] font-medium"
                      : "bg-white dark:bg-[#111B2E] border border-[#DCE3EE] dark:border-[#22324F] text-[#0F1E33] dark:text-slate-100 shadow-panel"
                  }`}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                  {!isUser && m.actions?.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-[#22324F] flex flex-wrap gap-1.5">
                      {m.actions.map((a, aIdx) => {
                        const k = `${idx}:${aIdx}`;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => handleAction(k, a)}
                            className="px-2.5 py-1.5 rounded-md border border-[#D4DFEE] dark:border-[#2A3F63] bg-white dark:bg-[#152238] hover:bg-[#0F2942] dark:hover:bg-[#E5BE67] hover:text-white dark:hover:text-[#0B1120] text-xs font-medium text-[#0F2942] dark:text-slate-100 transition-colors"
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
              <div className="rounded-xl px-3.5 py-2.5 text-xs bg-white dark:bg-[#111B2E] border border-[#DCE3EE] dark:border-[#22324F] text-slate-600 dark:text-slate-300">
                Menyusun jawaban...
              </div>
            </div>
          )}
        </div>

        <div className="px-3 py-2 border-t border-[#E4EAF3] dark:border-[#1E2E4A] bg-white dark:bg-[#0D1526] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {quickPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendMessage(p)}
              className="px-2.5 py-1.5 rounded-lg border border-[#D4DFEE] dark:border-[#243656] bg-[#F5F8FC] dark:bg-[#132038] hover:bg-[#EAF0F8] dark:hover:bg-[#1B2C4B] text-xs font-medium text-[#0F2942] dark:text-slate-100 whitespace-nowrap transition-colors shrink-0"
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
          className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E4EAF3] dark:border-[#1E2E4A] bg-white dark:bg-[#0D1526] flex items-end gap-2 shrink-0"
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
            placeholder="Tanyakan data DPRD, jadwal, atau minta susun berita..."
            className="field-input min-h-[40px] max-h-[104px] py-2 text-[16px] sm:text-[13px] resize-none flex-1"
          />
          <button type="submit" disabled={isSending} className="btn-primary h-[40px] w-[40px] p-0 shrink-0" aria-label="Kirim">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </>
  );
}
