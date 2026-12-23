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

export function renderArticlePreview(previewArticleEl, data, { onOpenPhoto = null } = {}) {
  if (!previewArticleEl) return;
  const thumb = safeHttpsUrl(data.thumbnailUrl);
  const caption = data.thumbnailCaption || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes";
  const cleanHtml = sanitizeRichHtml(data.isiBeritaHtml) || `<p>${esc(data.ringkasan || "Belum ada isi naskah.")}</p>`;

  previewArticleEl.innerHTML = `
    <div class="px-6 py-8 sm:px-10 sm:py-10 max-w-[740px] mx-auto">
      <header class="pb-5 border-b border-slate-200">
        <h2 class="font-serif text-[28px] sm:text-[36px] font-bold text-slate-900 leading-[1.15] tracking-[-0.02em] break-words">
          ${esc(data.judul)}
        </h2>
        ${data.subJudul ? `<p class="mt-2.5 text-[16px] text-slate-600 leading-relaxed break-words">${esc(data.subJudul)}</p>` : ""}
        <div class="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500">
          <span class="font-bold text-[#B91C1C]">${esc(data.kategori)}</span>
          <span aria-hidden="true">&middot;</span>
          <time class="tabular-nums">${esc(formatDateLong(data.tanggal))}, ${esc(data.waktu)} WIB</time>
          ${data.lokasi ? `<span aria-hidden="true">&middot;</span><span>${esc(data.lokasi)}</span>` : ""}
        </div>
      </header>

      ${
        thumb
          ? `<figure class="mt-6 mb-8">
              <button type="button" data-preview-photo-open class="w-full block bg-[#0B1120] rounded-xl border border-slate-200 overflow-hidden cursor-zoom-in" title="Klik untuk melihat foto ukuran penuh">
                <img src="${esc(thumb)}" alt="${esc(data.judul)}" class="w-full h-auto max-h-[520px] object-contain mx-auto" />
              </button>
              <figcaption class="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500 border-b border-slate-200 pb-2.5">
                <span><strong class="font-semibold text-slate-700">Foto:</strong> ${esc(caption)}</span>
                <button type="button" data-preview-photo-open class="text-slate-700 font-semibold hover:underline shrink-0">Lihat penuh</button>
              </figcaption>
            </figure>`
          : `<div class="mt-6"></div>`
      }

      <div class="article-prose">${cleanHtml}</div>

      <footer class="mt-9 pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-500">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Penulis: <strong class="font-semibold text-slate-900">${esc(data.penulis || data.pic || "—")}</strong></span>
          <span>Editor: <strong class="font-semibold text-slate-900">${esc(data.editor || "—")}</strong></span>
        </div>
        <div>${esc(data.publisher || DEFAULT_PUBLISHER)}</div>
      </footer>
    </div>
  `;

  if (thumb && typeof onOpenPhoto === "function") {
    previewArticleEl.querySelectorAll("[data-preview-photo-open]").forEach((btn) => {
      btn.addEventListener("click", () => onOpenPhoto(thumb, caption));
    });
  }
}
