import { sanitizeRichHtml } from "../editor/sanitize.js";
import { esc } from "./template.js";

const DEFAULT_PUBLISHER = "Humas Sekretariat DPRD Kabupaten Brebes";
const ID_DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const ID_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

function formatDateLong(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso || "—";
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${ID_DAYS[dt.getDay()]}, ${dt.getDate()} ${ID_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

function safeHttpsUrl(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "https:") return u.href;
  } catch {}
  return "";
}

export function renderArticlePreview(previewArticleEl, data) {
  if (!previewArticleEl) return;
  const thumb = safeHttpsUrl(data.thumbnailUrl);
  const cleanHtml = sanitizeRichHtml(data.isiBeritaHtml) || `<p>${esc(data.ringkasan || "Belum ada isi naskah.")}</p>`;

  previewArticleEl.innerHTML = `
    <div class="px-6 py-8 sm:px-10 sm:py-10 max-w-[740px] mx-auto">
      <header class="pb-5 border-b border-zinc-200">
        <h2 class="font-serif text-[28px] sm:text-[36px] font-bold text-zinc-950 leading-[1.15] tracking-[-0.02em] break-words">
          ${esc(data.judul)}
        </h2>
        ${data.subJudul ? `<p class="mt-2.5 text-[16px] text-zinc-600 leading-relaxed break-words">${esc(data.subJudul)}</p>` : ""}
        <div class="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-zinc-500">
          <span class="font-semibold text-red-700">${esc(data.kategori)}</span>
          <span aria-hidden="true">&middot;</span>
          <time class="tabular-nums">${esc(formatDateLong(data.tanggal))}, ${esc(data.waktu)} WIB</time>
          ${data.lokasi ? `<span aria-hidden="true">&middot;</span><span>${esc(data.lokasi)}</span>` : ""}
        </div>
      </header>

      ${
        thumb
          ? `<figure class="mt-6 mb-8">
              <a href="${esc(thumb)}" target="_blank" rel="noopener noreferrer" class="block bg-zinc-950 rounded-md border border-zinc-200 overflow-hidden" title="Buka foto asli">
                <img src="${esc(thumb)}" alt="${esc(data.judul)}" class="w-full h-auto max-h-[520px] object-contain mx-auto" />
              </a>
              <figcaption class="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs text-zinc-500 border-b border-zinc-100 pb-2.5">
                <span><strong class="font-medium text-zinc-700">Foto:</strong> ${esc(data.thumbnailCaption || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes")}</span>
                <a href="${esc(thumb)}" target="_blank" rel="noopener noreferrer" class="text-zinc-700 font-medium hover:text-zinc-950 hover:underline shrink-0">Ukuran penuh</a>
              </figcaption>
            </figure>`
          : `<div class="mt-6"></div>`
      }

      <div class="article-prose">${cleanHtml}</div>

      <footer class="mt-9 pt-5 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-zinc-500">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Penulis: <strong class="font-medium text-zinc-900">${esc(data.penulis || data.pic || "—")}</strong></span>
          <span>Editor: <strong class="font-medium text-zinc-900">${esc(data.editor || "—")}</strong></span>
        </div>
        <div>${esc(data.publisher || DEFAULT_PUBLISHER)}</div>
      </footer>
    </div>
  `;
}
