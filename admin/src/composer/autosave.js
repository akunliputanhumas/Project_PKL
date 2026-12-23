import { htmlToPlainText } from "../editor/sanitize.js";
import { esc } from "./template.js";

export function createComposerAutosave(itemId, { getPayload, onRestore, onSaved = null }) {
  const key = `dprd_news_autosave_v1_${itemId || "new"}`;
  let timer = null;

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const payload = getPayload();
        if (payload.judul || htmlToPlainText(payload.isiBeritaHtml).length > 10) {
          const now = new Date();
          window.localStorage.setItem(key, JSON.stringify({ ...payload, savedAt: now.toISOString() }));
          const timeStr = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
          onSaved?.(timeStr);
        }
      } catch {}
    }, 1600);
  };

  const clear = () => {
    clearTimeout(timer);
    try { window.localStorage.removeItem(key); } catch {}
  };

  const mountRecoveryIfAvailable = (anchorEl, currentPlainText) => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw || !anchorEl) return;
      const parsed = JSON.parse(raw);
      const savedPlain = htmlToPlainText(parsed?.isiBeritaHtml || "");
      if (!parsed || !savedPlain || savedPlain === currentPlainText) return;

      const dt = parsed.savedAt ? new Date(parsed.savedAt) : null;
      const timeStr = dt && !Number.isNaN(dt.getTime())
        ? dt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
        : "baru saja";

      const bar = document.createElement("div");
      bar.className = "rounded-lg border border-[#C5D6EC] dark:border-[#2B436B] bg-[#EEF4FC] dark:bg-[#14233C] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0F2942] dark:text-sky-100 shadow-panel";
      bar.innerHTML = `
        <span>Ada draf lokal tersimpan otomatis (<strong>${esc(timeStr)} WIB</strong>).</span>
        <div class="flex items-center gap-2">
          <button type="button" data-act="restore" class="btn-primary h-7 min-h-0 px-2.5 text-xs">Pulihkan</button>
          <button type="button" data-act="discard" class="btn-ghost h-7 min-h-0 px-2 text-xs">Abaikan</button>
        </div>
      `;
      anchorEl.insertAdjacentElement("afterend", bar);
      bar.querySelector('[data-act="restore"]')?.addEventListener("click", () => {
        onRestore(parsed);
        bar.remove();
      });
      bar.querySelector('[data-act="discard"]')?.addEventListener("click", () => {
        clear();
        bar.remove();
      });
    } catch {}
  };

  return { schedule, clear, mountRecoveryIfAvailable };
}
