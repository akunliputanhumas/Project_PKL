import { lucideIcon } from "../ui/icons.js";
import { getChatbotConfig, saveChatbotConfig, getChatbotModeLabel } from "./config.js";
import { askRedaksiChatbot } from "./engine.js";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMessageBody(text) {
  return esc(text).replace(/\n/g, "<br>");
}

export function initChatbotDrawer({ rootEl, store, getComposerContext }) {
  if (!rootEl) return { open: () => {}, close: () => {}, toggle: () => {} };

  let isOpen = false;
  let isSending = false;
  let settingsOpen = false;
  const messages = [
    {
      role: "assistant",
      text: "Halo. Ada yang bisa dibantu untuk naskah berita, pencarian anggota DPRD, atau cek jadwal liputan?",
      actions: []
    }
  ];

  rootEl.innerHTML = `
    <div id="cb-backdrop" class="hidden fixed inset-0 z-[55] bg-zinc-950/25 backdrop-blur-[1px] transition-opacity" aria-hidden="true"></div>
    <aside id="cb-drawer" aria-label="Chatbot Redaksi" class="hidden fixed inset-y-0 right-0 z-[56] w-full sm:w-[410px] bg-white border-l border-zinc-200 shadow-modal flex flex-col">
      <div class="px-4 py-3 border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-7 h-7 rounded-md bg-zinc-900 text-white flex items-center justify-center shrink-0">${lucideIcon("messageSquare", "w-3.5 h-3.5")}</span>
          <div class="min-w-0">
            <h2 class="text-sm font-semibold text-zinc-950 leading-tight truncate">Chatbot Redaksi</h2>
            <span id="cb-mode-badge" class="text-[11px] text-zinc-500 block truncate">${esc(getChatbotModeLabel())}</span>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" id="cb-settings-btn" class="p-1.5 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100" title="Atur Koneksi AI (Opsional)" aria-label="Pengaturan Chatbot">${lucideIcon("settings", "w-4 h-4")}</button>
          <button type="button" id="cb-reset-btn" class="p-1.5 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100" title="Mulai Percakapan Baru" aria-label="Reset Percakapan">${lucideIcon("refresh", "w-4 h-4")}</button>
          <button type="button" id="cb-close-btn" class="p-1.5 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100" title="Tutup (Esc)" aria-label="Tutup Chatbot">${lucideIcon("x", "w-4 h-4")}</button>
        </div>
      </div>

      <div id="cb-settings-panel" class="hidden px-4 py-3 bg-zinc-50 border-b border-zinc-200 space-y-2.5 text-xs shrink-0">
        <div class="font-semibold text-zinc-900">Mode Mesin Chatbot</div>
        <select id="cb-provider" class="field-input h-8 min-h-0 text-xs">
          <option value="builtin">Kontekstual Lokal (Database &amp; Naskah Aktif)</option>
          <option value="gemini">Google Gemini API (Butuh API Key)</option>
          <option value="openai">OpenAI / Compatible API (Butuh API Key)</option>
        </select>
        <div id="cb-remote-fields" class="hidden space-y-2">
          <div id="cb-gemini-hint" class="rounded-md border border-zinc-200 bg-white px-2.5 py-2 text-[11px] text-zinc-600 leading-relaxed">
            <span class="font-medium text-zinc-900">Gratis (Free Tier):</span> buat API Key gratis tanpa kartu kredit di
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" class="text-brand-900 font-semibold underline">Google AI Studio</a>, lalu tempel di bawah.
          </div>
          <input id="cb-apikey" type="password" placeholder="Tempel API Key (tersimpan lokal di browser ini)" class="field-input h-8 min-h-0 text-xs" />
          <select id="cb-gemini-model-preset" class="field-input h-8 min-h-0 text-xs">
            <option value="gemini-2.5-flash">gemini-2.5-flash (Gratis · Disarankan)</option>
            <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite (Gratis · Paling Cepat)</option>
            <option value="gemini-2.0-flash">gemini-2.0-flash (Gratis · Alternatif)</option>
          </select>
          <input id="cb-model" type="text" placeholder="Model (mis: gpt-4o-mini)" class="field-input h-8 min-h-0 text-xs hidden" />
          <input id="cb-endpoint" type="url" placeholder="Endpoint khusus (opsional, untuk OpenAI-compatible)" class="field-input h-8 min-h-0 text-xs hidden" />
          <div id="cb-test-status" class="hidden text-[11px] font-medium"></div>
        </div>
        <div class="flex items-center justify-end gap-2">
          <button type="button" id="cb-test-cfg" class="hidden btn-secondary h-7 min-h-0 px-2.5 text-xs">Uji Koneksi</button>
          <button type="button" id="cb-save-cfg" class="btn-primary h-7 min-h-0 px-3 text-xs">Simpan</button>
        </div>
      </div>

      <div id="cb-messages" class="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 bg-zinc-50/50"></div>

      <div id="cb-quick-prompts" class="px-3.5 py-2 border-t border-zinc-200 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"></div>

      <form id="cb-form" class="p-3 border-t border-zinc-200 bg-white flex items-end gap-2 shrink-0">
        <textarea id="cb-input" rows="1" maxlength="1200" placeholder="Tulis pertanyaan atau instruksi..." class="field-input min-h-[38px] max-h-[110px] py-2 text-xs resize-none flex-1"></textarea>
        <button type="submit" id="cb-send-btn" class="btn-primary h-[38px] w-[38px] p-0 shrink-0" aria-label="Kirim">${lucideIcon("send", "w-4 h-4")}</button>
      </form>
    </aside>
  `;

  const backdrop = rootEl.querySelector("#cb-backdrop");
  const drawer = rootEl.querySelector("#cb-drawer");
  const msgListEl = rootEl.querySelector("#cb-messages");
  const quickEl = rootEl.querySelector("#cb-quick-prompts");
  const formEl = rootEl.querySelector("#cb-form");
  const inputEl = rootEl.querySelector("#cb-input");
  const sendBtn = rootEl.querySelector("#cb-send-btn");
  const modeBadge = rootEl.querySelector("#cb-mode-badge");
  const settingsPanel = rootEl.querySelector("#cb-settings-panel");
  const providerSel = rootEl.querySelector("#cb-provider");
  const apiKeyIn = rootEl.querySelector("#cb-apikey");
  const geminiHint = rootEl.querySelector("#cb-gemini-hint");
  const geminiPreset = rootEl.querySelector("#cb-gemini-model-preset");
  const modelIn = rootEl.querySelector("#cb-model");
  const endpointIn = rootEl.querySelector("#cb-endpoint");
  const remoteFields = rootEl.querySelector("#cb-remote-fields");
  const testCfgBtn = rootEl.querySelector("#cb-test-cfg");
  const testStatus = rootEl.querySelector("#cb-test-status");

  const syncProviderFields = (p) => {
    if (remoteFields) remoteFields.classList.toggle("hidden", p === "builtin");
    if (testCfgBtn) testCfgBtn.classList.toggle("hidden", p === "builtin");
    if (geminiHint) geminiHint.classList.toggle("hidden", p !== "gemini");
    if (geminiPreset) geminiPreset.classList.toggle("hidden", p !== "gemini");
    if (modelIn) modelIn.classList.toggle("hidden", p !== "openai");
    if (endpointIn) endpointIn.classList.toggle("hidden", p !== "openai");
  };

  const syncSettingsUI = () => {
    const cfg = getChatbotConfig();
    if (providerSel) providerSel.value = cfg.provider;
    if (apiKeyIn) apiKeyIn.value = cfg.apiKey;
    if (modelIn) modelIn.value = cfg.model;
    if (geminiPreset) {
      geminiPreset.value = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"].includes(cfg.model)
        ? cfg.model
        : "gemini-2.5-flash";
    }
    if (endpointIn) endpointIn.value = cfg.endpoint;
    syncProviderFields(cfg.provider);
    if (modeBadge) modeBadge.textContent = getChatbotModeLabel(cfg);
  };

  const renderQuickPrompts = () => {
    const ctx = getComposerContext?.();
    const prompts = ctx?.isOpen
      ? ["Cek kelengkapan naskah", "Buat paragraf pembuka", "Buat ringkasan", "Saran judul", "Buat pesan WA"]
      : ["Jadwal liputan terdekat", "Siapa Pimpinan DPRD?", "Daftar Komisi III", "Rekap data database"];
    quickEl.innerHTML = prompts
      .map((p) => `<button type="button" data-cb-prompt="${esc(p)}" class="px-2.5 py-1 rounded-md border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 hover:border-zinc-300 text-[11px] font-medium text-zinc-700 whitespace-nowrap transition-colors">${esc(p)}</button>`)
      .join("");
    quickEl.querySelectorAll("[data-cb-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => sendMessage(btn.getAttribute("data-cb-prompt")));
    });
  };

  const renderMessages = () => {
    msgListEl.innerHTML = messages
      .map((m, idx) => {
        const isUser = m.role === "user";
        const actionHtml = !isUser && m.actions?.length
          ? `<div class="mt-2 pt-2 border-t border-zinc-200/80 flex flex-wrap gap-1.5">
              ${m.actions.map((a, aIdx) => `<button type="button" data-cb-act="${idx}:${aIdx}" class="px-2 py-1 rounded border border-zinc-200 bg-white hover:bg-zinc-900 hover:text-white hover:border-zinc-900 text-[11px] font-medium text-zinc-800 transition-colors">${esc(a.label)}</button>`).join("")}
            </div>`
          : "";
        return `
          <div class="flex ${isUser ? "justify-end" : "justify-start"}">
            <div class="max-w-[88%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
              isUser
                ? "bg-zinc-900 text-white"
                : "bg-white border border-zinc-200 text-zinc-800 shadow-panel"
            }">
              <div>${formatMessageBody(m.text)}</div>
              ${actionHtml}
            </div>
          </div>
        `;
      })
      .join("");

    if (isSending) {
      msgListEl.insertAdjacentHTML("beforeend", `<div class="flex justify-start"><div class="rounded-lg px-3 py-2 text-xs bg-white border border-zinc-200 text-zinc-500">Mengetik...</div></div>`);
    }

    msgListEl.querySelectorAll("[data-cb-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const [mIdx, aIdx] = btn.getAttribute("data-cb-act").split(":").map(Number);
        const action = messages[mIdx]?.actions?.[aIdx];
        if (!action) return;
        const ctx = getComposerContext?.();
        if (action.type === "copy") {
          try { await navigator.clipboard?.writeText(action.value); } catch {}
          btn.textContent = "Tersalin";
          return;
        }
        if (action.type === "insert-html" && ctx?.insertHtml) {
          ctx.insertHtml(action.value);
          btn.textContent = "Disisipkan";
        } else if (action.type === "set-title" && ctx?.setTitle) {
          ctx.setTitle(action.value);
          btn.textContent = "Diterapkan";
        } else if (action.type === "set-summary" && ctx?.setSummary) {
          ctx.setSummary(action.value);
          btn.textContent = "Diterapkan";
        }
      });
    });

    msgListEl.scrollTop = msgListEl.scrollHeight;
  };

  const sendMessage = async (rawText) => {
    const text = String(rawText || "").trim();
    if (!text || isSending) return;
    messages.push({ role: "user", text, actions: [] });
    if (inputEl) inputEl.value = "";
    isSending = true;
    sendBtn.disabled = true;
    renderMessages();
    try {
      const res = await askRedaksiChatbot({
        message: text,
        history: messages.slice(0, -1),
        store,
        composerContext: getComposerContext?.() || null
      });
      messages.push({ role: "assistant", text: res.text, actions: res.actions || [] });
    } catch (err) {
      messages.push({ role: "assistant", text: err?.message || "Gagal memproses permintaan. Coba lagi.", actions: [] });
    } finally {
      isSending = false;
      sendBtn.disabled = false;
      renderMessages();
      inputEl?.focus();
    }
  };

  const setOpen = (next) => {
    isOpen = Boolean(next);
    backdrop.classList.toggle("hidden", !isOpen);
    drawer.classList.toggle("hidden", !isOpen);
    document.documentElement.classList.toggle("scroll-locked", isOpen);
    document.body.classList.toggle("scroll-locked", isOpen);
    if (isOpen) {
      syncSettingsUI();
      renderQuickPrompts();
      renderMessages();
      inputEl?.focus();
    }
  };

  backdrop.addEventListener("click", () => setOpen(false));
  rootEl.querySelector("#cb-close-btn")?.addEventListener("click", () => setOpen(false));
  rootEl.querySelector("#cb-settings-btn")?.addEventListener("click", () => {
    settingsOpen = !settingsOpen;
    settingsPanel.classList.toggle("hidden", !settingsOpen);
    syncSettingsUI();
  });
  providerSel?.addEventListener("change", () => {
    const p = providerSel.value;
    syncProviderFields(p);
    if (testStatus) testStatus.classList.add("hidden");
    if (p === "openai" && (!modelIn.value || modelIn.value.startsWith("gemini-"))) modelIn.value = "gpt-4o-mini";
  });
  const readActiveModel = () => (providerSel.value === "gemini" ? geminiPreset.value : modelIn.value);
  testCfgBtn?.addEventListener("click", async () => {
    const key = String(apiKeyIn.value || "").trim();
    if (!key) {
      if (testStatus) { testStatus.textContent = "Tempel API Key terlebih dahulu."; testStatus.className = "text-[11px] font-medium text-red-600"; }
      apiKeyIn?.focus();
      return;
    }
    testCfgBtn.disabled = true;
    testCfgBtn.textContent = "Menguji...";
    saveChatbotConfig({ provider: providerSel.value, apiKey: key, model: readActiveModel(), endpoint: endpointIn.value });
    try {
      await askRedaksiChatbot({ message: "Balas singkat: OK", history: [], store, composerContext: null });
      if (testStatus) { testStatus.textContent = "Terhubung. API Key aktif dan siap digunakan."; testStatus.className = "text-[11px] font-medium text-emerald-700"; }
      syncSettingsUI();
    } catch (err) {
      if (testStatus) { testStatus.textContent = err?.message || "Gagal terhubung. Periksa API Key."; testStatus.className = "text-[11px] font-medium text-red-600"; }
    } finally {
      testCfgBtn.disabled = false;
      testCfgBtn.textContent = "Uji Koneksi";
    }
  });
  rootEl.querySelector("#cb-save-cfg")?.addEventListener("click", () => {
    saveChatbotConfig({
      provider: providerSel.value,
      apiKey: apiKeyIn.value,
      model: readActiveModel(),
      endpoint: endpointIn.value
    });
    settingsOpen = false;
    settingsPanel.classList.add("hidden");
    syncSettingsUI();
  });
  rootEl.querySelector("#cb-reset-btn")?.addEventListener("click", () => {
    messages.splice(1);
    renderMessages();
  });
  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage(inputEl.value);
  });
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputEl.value);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen) setOpen(false);
  });

  syncSettingsUI();
  return {
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!isOpen)
  };
}
