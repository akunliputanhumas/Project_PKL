import { CONSTANTS } from "./store.js";
import { buildPublicArticleUrl, renderInfoHint } from "./utils.js";
import {
  getGowaConfig,
  isGowaReady,
  sendGowaImage,
  buildPublishedNewsWhatsApp
} from "./gowa.js";
import { generateNewsDraftWithCopilot } from "./ai-copilot.js";
import {
  createRichEditor,
  sanitizeRichHtml,
  htmlToPlainText,
  plainTextToHtml
} from "./editor.js";
import {
  bindLiveErrorClear,
  clearFormErrors,
  applyValidationErrors,
  sanitizePlainInput,
  validateMeaningfulText,
  validateOptionalText,
  validateDateISO,
  validateTime24h,
  validatePhotoFileDeep,
  validateOnlineForAction
} from "./validation.js";

const DEFAULT_PUBLISHER = "Humas Sekretariat DPRD Kabupaten Brebes";
const BREBES_RUBRICS = CONSTANTS.DEFAULT_CATEGORY_SUGGESTIONS;

const ID_DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const ID_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

function formatDateLong(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso || "—";
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${ID_DAYS[dt.getDay()]}, ${dt.getDate()} ${ID_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

function buildAutoLead(html, fallback) {
  const plain = htmlToPlainText(html) || String(fallback || "").trim();
  if (!plain) return "";
  if (plain.length <= 240) return plain;
  return `${plain.slice(0, 237).trim()}...`;
}

function estimateMinutes(html) {
  const words = htmlToPlainText(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export function renderNewsComposerPage({
  container,
  item = null,
  store,
  onBack,
  onDirtyChange,
  onPublished,
  onDraftSaved,
  startInPreview = false
}) {
  if (!container) return;

  const isEdit = Boolean(item?.id);
  const todayIso = CONSTANTS.toISODate(new Date());
  const peliputNames = store.getPeliput().map((p) => p.nama).filter(Boolean);
  const categories = store.getCategorySuggestions();

  const initialHtml = item?.isiBeritaHtml
    ? sanitizeRichHtml(item.isiBeritaHtml)
    : plainTextToHtml(item?.catatan || "");

  const initialThumbUrl = safeHttpsUrl(item?.thumbnailUrl || "");
  let uploadedThumbUrl = initialThumbUrl;
  let isUploadingPhoto = false;
  let isSaving = false;
  let dirtyNotified = false;
  let currentMode = "edit";

  const markDirty = () => {
    if (!dirtyNotified) {
      dirtyNotified = true;
      onDirtyChange?.(true);
    }
  };

  const cleanupOrphanThumb = () => {
    if (uploadedThumbUrl && uploadedThumbUrl !== initialThumbUrl) {
      store.removePhotoByUrl(uploadedThumbUrl).catch(() => {});
      uploadedThumbUrl = initialThumbUrl;
    }
  };

  const draftState = {
    judul: item?.judul || "",
    subJudul: item?.subJudul || "",
    kategori: item?.kategori || "Paripurna",
    tanggal: item?.tanggal || todayIso,
    waktu: item?.waktu || "09:00",
    lokasi: item?.lokasi || "Gedung DPRD Kabupaten Brebes",
    dresscode: item?.dresscode || "",
    penulis: item?.penulis || item?.pic || peliputNames[0] || "",
    editor: item?.editor || peliputNames[0] || "",
    publisher: item?.publisher || DEFAULT_PUBLISHER,
    thumbnailCaption: item?.thumbnailCaption || "",
    ringkasan: item?.ringkasan || "",
    isiBeritaHtml: initialHtml
  };

  container.innerHTML = `
    <div class="space-y-4">
      <div class="sticky top-16 z-10 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-[#F4F2EC]/95 backdrop-blur border-b border-slate-300/80 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <button type="button" id="nc-back-list" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px] shrink-0">
            &larr; Kembali
          </button>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h1 class="text-base sm:text-lg font-bold tracking-tight text-[#0B1F3A] truncate">
                ${isEdit ? "Sunting Berita" : "Tulis Berita"}
              </h1>
              <span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border shrink-0 ${
                item?.status === "Publikasi"
                  ? "bg-[#E6F7EC] text-[#14532D] border-[#A7DFBA]"
                  : "bg-slate-100 text-slate-700 border-slate-300"
              }">
                ${esc(item?.status === "Publikasi" ? "Terpublikasi" : "Terjadwal")}
              </span>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <span id="nc-readiness-pill" data-tip="4 syarat wajib sebelum berita dapat dipublikasikan: Judul, Foto Utama, Tim Redaksi, dan Isi Naskah." class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11.5px] font-semibold border border-amber-300 bg-amber-50 text-amber-900 tabular-nums">
            0/4 Siap Terbit
          </span>

          <div class="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5" role="tablist" aria-label="Mode Editor Berita">
            <button type="button" id="nc-tab-edit" role="tab" aria-selected="true" class="px-3 py-1 rounded text-xs font-semibold bg-white text-parliament-900 shadow-control">
              Naskah
            </button>
            <button type="button" id="nc-tab-preview" role="tab" aria-selected="false" class="px-3 py-1 rounded text-xs font-medium text-slate-600 hover:text-slate-900">
              Pratinjau
            </button>
          </div>

          <button type="button" id="nc-top-draft-btn" data-tip="Simpan tulisan sebagai draf Terjadwal tanpa menayangkannya ke Portal Publik." class="btn-secondary text-xs py-1.5 px-3 min-h-[34px]">
            Simpan Sementara
          </button>
          <button type="button" id="nc-top-primary-btn" data-tip="Lihat pratinjau tampilan akhir artikel di Portal Publik sebelum menerbitkannya." class="btn-primary text-xs py-1.5 px-3.5 min-h-[34px]">
            Pratinjau &rarr;
          </button>
        </div>
      </div>

      <div id="nc-inline-status" class="hidden rounded-md border px-3.5 py-2.5 text-xs font-medium inline-bar-enter" role="status"></div>

      <form id="news-composer-form" novalidate class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div class="xl:col-span-8 space-y-5 min-w-0">
          <section class="bg-white border border-slate-300/90 rounded-lg shadow-panel p-5 sm:p-6 space-y-4">
            <div data-field-group>
              <div class="flex items-center justify-between gap-2 mb-1">
                <label for="nc-judul" class="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">Judul Berita <span class="text-red-700">*</span></label>
                <span id="nc-judul-count" class="font-mono text-[11px] text-slate-400 tabular-nums">0/300</span>
              </div>
              <textarea
                id="nc-judul"
                name="judul"
                rows="2"
                maxlength="300"
                placeholder="Tulis judul berita resmi yang jelas dan informatif..."
                class="w-full rounded-md border border-slate-200 bg-[#FAF8F4]/60 px-3.5 py-2.5 font-serif text-[22px] sm:text-[26px] font-bold leading-[1.22] tracking-[-0.015em] text-[#0B1F3A] placeholder:text-slate-400 placeholder:font-normal focus:bg-white focus:border-parliament-900 focus:outline-none focus:ring-2 focus:ring-parliament-900/15 resize-none break-words"
              >${esc(draftState.judul)}</textarea>
            </div>

            <div data-field-group>
              <label for="nc-subjudul" class="sr-only">Subjudul</label>
              <input
                id="nc-subjudul"
                name="subJudul"
                type="text"
                maxlength="300"
                value="${esc(draftState.subJudul)}"
                placeholder="Subjudul atau pengantar singkat (opsional)..."
                class="w-full rounded-md border border-transparent hover:border-slate-200 focus:border-parliament-900 bg-transparent focus:bg-white px-3.5 py-2 font-serif italic text-[15.5px] text-slate-600 placeholder:text-slate-400 focus:outline-none transition-colors"
              />
            </div>

            <div class="pt-3 border-t border-slate-200 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="text-xs font-bold uppercase tracking-[0.08em] text-[#0B1F3A]">
                  Foto Utama <span class="text-red-700">*</span>
                  <span class="ml-1 font-normal normal-case tracking-normal text-slate-500">(Wajib untuk publikasi)</span>
                </h2>
                <div class="flex items-center gap-2">
                  <input id="nc-thumb-file" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" />
                  <button type="button" id="nc-thumb-upload-btn" class="btn-secondary text-xs py-1.5 px-3 min-h-[32px]">
                    ${uploadedThumbUrl ? "Ganti Foto" : "Upload Foto"}
                  </button>
                  <button type="button" id="nc-thumb-clear-btn" class="${uploadedThumbUrl ? "" : "hidden"} btn-ghost text-xs py-1.5 px-2.5 min-h-[32px] text-red-700 hover:bg-red-50">
                    Hapus Foto
                  </button>
                </div>
              </div>

              <div id="nc-dropzone" class="${uploadedThumbUrl ? "hidden" : ""} rounded-md border-2 border-dashed border-slate-300 bg-[#FAF8F4] hover:border-parliament-900 hover:bg-parliament-50/40 transition-colors px-5 py-7 text-center cursor-pointer">
                <div class="text-sm font-semibold text-[#0B1F3A]">Seret &amp; lepas foto berita di sini, atau klik untuk memilih</div>
                <p class="mt-1 text-xs text-slate-500">Format JPG, PNG, atau WebP · Maks. 5 MB · Disarankan rasio lanskap (16:9)</p>
              </div>

              <div id="nc-thumb-preview-wrap" class="${uploadedThumbUrl ? "" : "hidden"}">
                <a id="nc-thumb-preview-link" href="${esc(uploadedThumbUrl || "#")}" target="_blank" rel="noopener noreferrer" class="rounded-md border border-slate-200 bg-[#0E1622] p-1.5 flex items-center justify-center overflow-hidden" title="Buka foto asli di tab baru">
                  <img id="nc-thumb-preview-img" src="${esc(uploadedThumbUrl)}" alt="Foto utama berita" class="w-full max-h-[360px] object-contain rounded-[3px]" />
                </a>
              </div>
              <p id="nc-thumb-error" class="field-error hidden" role="alert"></p>

              <div data-field-group>
                <label for="nc-thumb-caption" class="sr-only">Keterangan Foto</label>
                <input
                  id="nc-thumb-caption"
                  name="thumbnailCaption"
                  type="text"
                  maxlength="300"
                  value="${esc(draftState.thumbnailCaption)}"
                  placeholder="Keterangan / kredit foto (contoh: Suasana Rapat Paripurna DPRD Kab. Brebes — Dok. Humas)"
                  class="field-input text-xs italic bg-[#FAF8F4]/70"
                />
              </div>
            </div>
          </section>

          <section class="bg-white border border-slate-300/90 rounded-lg shadow-panel p-4 sm:p-5 space-y-3 min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-xs font-bold uppercase tracking-[0.08em] text-[#0B1F3A]">Isi Naskah Berita <span class="text-red-700">*</span></label>
              <button type="button" id="nc-toggle-copilot" data-tip="Bantu susun draf awal berita piramida terbalik (5W+1H) dari poin fakta lapangan." class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#C99D44] bg-[#FAF8F4] hover:bg-[#F3ECE0] text-[11.5px] font-bold text-[#0B1F3A] transition-colors">
                <span>Asisten Draf (5W+1H)</span>
              </button>
            </div>

            <div id="nc-copilot-panel" class="hidden rounded-md border border-[#C99D44]/70 bg-[#FAF8F4] p-4 space-y-3 inline-bar-enter">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="text-xs font-bold text-[#0B1F3A]">Asisten Penyusun Draf Berita (5W+1H)</div>
                  <p class="text-[11px] text-slate-600">Masukkan poin fakta lapangan — sistem menyusun draf piramida terbalik (Gemini AI / Template Redaksi) untuk dipoles Editor.</p>
                </div>
                <button type="button" id="nc-copilot-close" class="btn-ghost text-xs py-1 px-2">Tutup</button>
              </div>
              <div id="nc-copilot-error" class="hidden text-xs font-medium text-red-700"></div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="sm:col-span-2">
                  <label for="nc-cp-points" class="field-label text-[11px]">Poin Utama / Hasil Kegiatan (1 poin per baris) *</label>
                  <textarea id="nc-cp-points" rows="3" maxlength="2500" placeholder="Contoh:&#10;Rapat paripurna menyetujui Raperda APBD Perubahan 2026&#10;Prioritas anggaran diarahkan ke perbaikan jalan dan layanan kesehatan" class="field-input text-xs bg-white"></textarea>
                </div>
                <div>
                  <label for="nc-cp-speaker" class="field-label text-[11px]">Narasumber / Pimpinan Hadir</label>
                  <input id="nc-cp-speaker" type="text" maxlength="400" placeholder="Ketua DPRD Kab. Brebes, Komisi III, Sekda" class="field-input text-xs bg-white" />
                </div>
                <div>
                  <label for="nc-cp-followup" class="field-label text-[11px]">Tindak Lanjut (Opsional)</label>
                  <input id="nc-cp-followup" type="text" maxlength="400" placeholder="Hasil pembahasan diteruskan ke rapat paripurna" class="field-input text-xs bg-white" />
                </div>
                <div class="sm:col-span-2">
                  <label for="nc-cp-quote" class="field-label text-[11px]">Kutipan Langsung Narasumber (Opsional)</label>
                  <input id="nc-cp-quote" type="text" maxlength="800" placeholder="Kami mendorong agar setiap program tepat sasaran dan transparan." class="field-input text-xs bg-white" />
                </div>
              </div>
              <div class="flex flex-wrap items-center justify-end gap-2">
                <button type="button" id="nc-copilot-generate" class="btn-primary text-xs py-1.5 px-3.5 min-h-[34px]">
                  Susun Draf Berita
                </button>
              </div>
            </div>

            <div id="nc-editor-mount"></div>
            <p id="nc-body-error" class="field-error hidden mt-1.5" role="alert"></p>
          </section>

          <div class="bg-white border border-slate-300/90 rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <button type="button" id="nc-cancel-btn" class="btn-secondary text-xs">Batal</button>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" id="nc-save-draft-btn" class="btn-secondary text-xs">
                Simpan Sementara
              </button>
              <button type="submit" id="nc-open-preview-btn" class="btn-primary text-xs">
                Pratinjau &rarr;
              </button>
            </div>
          </div>
        </div>

        <aside class="xl:col-span-4 space-y-4 xl:sticky xl:top-[132px] min-w-0">
          <section class="bg-white border border-slate-300/90 rounded-lg shadow-panel overflow-hidden">
            <div class="bg-slate-50 text-slate-900 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <h2 class="text-xs font-semibold text-slate-900">Kelengkapan Publikasi</h2>
                ${renderInfoHint("Daftar 4 syarat wajib sebelum berita dapat diterbitkan. Klik salah satu item untuk langsung melompat ke kolomnya.", "Penjelasan Kelengkapan Publikasi")}
              </div>
              <span id="nc-check-ratio" class="text-xs font-semibold text-slate-600 tabular-nums">0/4</span>
            </div>
            <ul class="divide-y divide-slate-100 text-xs">
              <li>
                <button type="button" data-check-jump="judul" class="w-full px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 text-left transition-colors">
                  <span id="nc-chk-judul-text" class="text-slate-700">Judul berita (min. 8 karakter)</span>
                  <span id="nc-chk-judul-dot" class="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0"></span>
                </button>
              </li>
              <li>
                <button type="button" data-check-jump="foto" class="w-full px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 text-left transition-colors">
                  <span id="nc-chk-foto-text" class="text-slate-700">Foto utama terpasang</span>
                  <span id="nc-chk-foto-dot" class="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0"></span>
                </button>
              </li>
              <li>
                <button type="button" data-check-jump="redaksi" class="w-full px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 text-left transition-colors">
                  <span id="nc-chk-redaksi-text" class="text-slate-700">Penulis, Editor &amp; Publisher</span>
                  <span id="nc-chk-redaksi-dot" class="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0"></span>
                </button>
              </li>
              <li>
                <button type="button" data-check-jump="isi" class="w-full px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 text-left transition-colors">
                  <span id="nc-chk-isi-text" class="text-slate-700">Isi naskah (min. 20 karakter)</span>
                  <span id="nc-chk-isi-dot" class="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0"></span>
                </button>
              </li>
            </ul>
          </section>

          <section class="bg-white border border-slate-300/90 rounded-lg shadow-panel p-4 space-y-3">
            <h2 class="text-xs font-bold uppercase tracking-[0.08em] text-[#0B1F3A] pb-2 border-b border-slate-200">Rubrik &amp; Kegiatan</h2>
            <div data-field-group>
              <label for="nc-kategori" class="field-label">Rubrik <span class="text-red-700">*</span></label>
              <select id="nc-kategori" name="kategori" class="field-input">
                ${categories.map((c) => `<option value="${esc(c)}" ${c === draftState.kategori ? "selected" : ""}>${esc(c)}</option>`).join("")}
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div data-field-group>
                <label for="nc-tanggal" class="field-label">Tanggal <span class="text-red-700">*</span></label>
                <input id="nc-tanggal" name="tanggal" type="date" value="${esc(draftState.tanggal)}" class="field-input tabular-nums" />
              </div>
              <div data-field-group>
                <label for="nc-waktu" class="field-label">Jam WIB <span class="text-red-700">*</span></label>
                <input id="nc-waktu" name="waktu" type="time" value="${esc(draftState.waktu)}" class="field-input tabular-nums" />
              </div>
            </div>
            <div data-field-group>
              <label for="nc-lokasi" class="field-label">Lokasi <span class="text-red-700">*</span></label>
              <input id="nc-lokasi" name="lokasi" type="text" maxlength="300" value="${esc(draftState.lokasi)}" placeholder="Gedung DPRD Kabupaten Brebes" class="field-input" />
            </div>
            <div data-field-group>
              <label for="nc-dresscode" class="field-label">Dresscode</label>
              <input id="nc-dresscode" name="dresscode" type="text" maxlength="200" value="${esc(draftState.dresscode)}" placeholder="Opsional" class="field-input" />
            </div>
          </section>

          <section class="bg-white border border-slate-300/90 rounded-lg shadow-panel p-4 space-y-3">
            <h2 class="text-xs font-bold uppercase tracking-[0.08em] text-[#0B1F3A] pb-2 border-b border-slate-200">Tim Redaksi</h2>
            <div data-field-group>
              <label for="nc-penulis" class="field-label">Penulis <span class="text-red-700">*</span></label>
              <input id="nc-penulis" name="penulis" type="text" maxlength="150" list="nc-peliput-list" value="${esc(draftState.penulis)}" placeholder="Nama penulis" class="field-input" />
            </div>
            <div data-field-group>
              <label for="nc-editor" class="field-label">Editor <span class="text-red-700">*</span></label>
              <input id="nc-editor" name="editor" type="text" maxlength="150" list="nc-peliput-list" value="${esc(draftState.editor)}" placeholder="Nama editor" class="field-input" />
            </div>
            <div data-field-group>
              <label for="nc-publisher" class="field-label">Publisher <span class="text-red-700">*</span></label>
              <input id="nc-publisher" name="publisher" type="text" maxlength="150" value="${esc(draftState.publisher)}" placeholder="Humas Sekretariat DPRD Kabupaten Brebes" class="field-input" />
            </div>
            <datalist id="nc-peliput-list">
              ${peliputNames.map((n) => `<option value="${esc(n)}"></option>`).join("")}
            </datalist>
          </section>

          <section class="bg-white border border-slate-300/90 rounded-lg shadow-panel p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <label for="nc-ringkasan" class="text-xs font-bold uppercase tracking-[0.08em] text-[#0B1F3A]">Ringkasan Berita</label>
              <span id="nc-ringkasan-count" class="font-mono text-[11px] text-slate-400 tabular-nums">0/1200</span>
            </div>
            <div data-field-group>
              <textarea id="nc-ringkasan" name="ringkasan" rows="3" maxlength="1200" placeholder="Kosongkan untuk mengambil otomatis dari paragraf pertama..." class="field-input text-xs leading-relaxed">${esc(draftState.ringkasan)}</textarea>
            </div>
          </section>
        </aside>
      </form>

      <div id="news-preview-pane" class="hidden space-y-4">
        <div class="rounded-lg border border-slate-300 bg-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="font-bold text-sm text-[#0B1F3A]">Pratinjau Tampilan Portal Publik</span>
            <span class="ml-2 text-xs text-slate-500 hidden sm:inline">Periksa judul, foto, warna, dan tata letak sebelum dipublikasikan</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="nc-back-to-edit-top" class="btn-secondary text-xs">&larr; Kembali Sunting</button>
            <button type="button" id="nc-confirm-publish-top" class="inline-flex items-center justify-center px-3.5 py-2 rounded-md text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] transition-colors">
              Publikasikan
            </button>
          </div>
        </div>

        <div id="nc-preview-article" class="rounded-lg border border-slate-300 bg-white overflow-hidden shadow-panel"></div>

        <div class="bg-white border border-slate-300 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-2.5">
          <button type="button" id="nc-back-to-edit-btn" class="btn-secondary">
            &larr; Kembali Sunting
          </button>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="nc-preview-draft-btn" class="btn-secondary">
              Simpan Sementara
            </button>
            <button type="button" id="nc-confirm-publish-btn" class="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-md text-[13px] font-semibold text-white bg-[#15803D] hover:bg-[#166534] transition-colors">
              Publikasikan Berita
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  const formEl = container.querySelector("#news-composer-form");
  const previewPane = container.querySelector("#news-preview-pane");
  const previewArticleEl = container.querySelector("#nc-preview-article");
  const tabEditBtn = container.querySelector("#nc-tab-edit");
  const tabPreviewBtn = container.querySelector("#nc-tab-preview");
  const topDraftBtn = container.querySelector("#nc-top-draft-btn");
  const topPrimaryBtn = container.querySelector("#nc-top-primary-btn");
  const readinessPill = container.querySelector("#nc-readiness-pill");
  const checkRatioEl = container.querySelector("#nc-check-ratio");
  const judulInput = container.querySelector("#nc-judul");
  const judulCountEl = container.querySelector("#nc-judul-count");
  const ringkasanInput = container.querySelector("#nc-ringkasan");
  const ringkasanCountEl = container.querySelector("#nc-ringkasan-count");
  const bodyErrorEl = container.querySelector("#nc-body-error");

  const autoResizeJudul = () => {
    if (!judulInput) return;
    judulInput.style.height = "auto";
    judulInput.style.height = `${Math.max(70, judulInput.scrollHeight)}px`;
    if (judulCountEl) judulCountEl.textContent = `${judulInput.value.length}/300`;
  };

  const updateRingkasanCount = () => {
    if (ringkasanCountEl && ringkasanInput) {
      ringkasanCountEl.textContent = `${ringkasanInput.value.length}/1200`;
    }
  };

  const editorMount = container.querySelector("#nc-editor-mount");
  const autosaveKey = `dprd_news_autosave_v1_${item?.id || "new"}`;
  let autosaveTimer = null;

  const scheduleLocalAutosave = () => {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      try {
        const payload = {
          judul: sanitizePlainInput(judulInput?.value),
          subJudul: sanitizePlainInput(container.querySelector("#nc-subjudul")?.value),
          ringkasan: sanitizePlainInput(ringkasanInput?.value),
          isiBeritaHtml: richEditor.getHtml(),
          savedAt: new Date().toISOString()
        };
        if (payload.judul || htmlToPlainText(payload.isiBeritaHtml).length > 10) {
          window.localStorage.setItem(autosaveKey, JSON.stringify(payload));
        }
      } catch {}
    }, 1800);
  };

  const clearLocalAutosave = () => {
    clearTimeout(autosaveTimer);
    try { window.localStorage.removeItem(autosaveKey); } catch {}
  };

  const richEditor = createRichEditor(editorMount, {
    initialHtml: draftState.isiBeritaHtml,
    placeholder: "Mulai tulis isi berita lengkap di sini...",
    dewanList: store.getDewan(),
    onUploadInlineImage: async (file) => {
      const offlineErr = validateOnlineForAction("mengunggah foto dokumentasi");
      if (offlineErr) throw new Error(offlineErr);
      const err = await validatePhotoFileDeep(file);
      if (err) throw new Error(err);
      const baseTitle = sanitizePlainInput(judulInput?.value) || "dokumentasi-berita";
      return store.uploadBeritaThumbnail(file, `${baseTitle}-isi`);
    },
    onChange: () => {
      bodyErrorEl?.classList.add("hidden");
      markDirty();
      updateReadiness();
      scheduleLocalAutosave();
    }
  });

  try {
    const rawSaved = window.localStorage.getItem(autosaveKey);
    if (rawSaved) {
      const parsed = JSON.parse(rawSaved);
      const savedPlain = htmlToPlainText(parsed?.isiBeritaHtml || "");
      const currentPlain = richEditor.getPlainText();
      if (parsed && savedPlain && savedPlain !== currentPlain) {
        const dt = parsed.savedAt ? new Date(parsed.savedAt) : null;
        const timeStr = dt && !Number.isNaN(dt.getTime())
          ? dt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
          : "baru saja";
        const recoveryBar = document.createElement("div");
        recoveryBar.className = "rounded-md border border-parliament-200 bg-parliament-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-parliament-900";
        recoveryBar.innerHTML = `
          <span>Ditemukan draf otomatis yang belum tersimpan ke server (<strong>${esc(timeStr)} WIB</strong>).</span>
          <div class="flex items-center gap-2">
            <button type="button" data-act="restore" class="btn-primary h-7 min-h-0 px-2.5 text-xs">Pulihkan Draf</button>
            <button type="button" data-act="discard" class="btn-ghost h-7 min-h-0 px-2 text-xs">Abaikan</button>
          </div>
        `;
        container.querySelector("#nc-inline-status")?.insertAdjacentElement("afterend", recoveryBar);
        recoveryBar.querySelector('[data-act="restore"]')?.addEventListener("click", () => {
          if (parsed.judul && judulInput) {
            judulInput.value = parsed.judul;
            autoResizeJudul();
          }
          const subEl = container.querySelector("#nc-subjudul");
          if (parsed.subJudul && subEl) subEl.value = parsed.subJudul;
          if (parsed.ringkasan && ringkasanInput) {
            ringkasanInput.value = parsed.ringkasan;
            updateRingkasanCount();
          }
          if (parsed.isiBeritaHtml) richEditor.setHtml(parsed.isiBeritaHtml);
          markDirty();
          updateReadiness();
          recoveryBar.remove();
          setComposerNotice("Draf otomatis berhasil dipulihkan.", "success");
        });
        recoveryBar.querySelector('[data-act="discard"]')?.addEventListener("click", () => {
          clearLocalAutosave();
          recoveryBar.remove();
        });
      }
    }
  } catch {}

  const copilotPanel = container.querySelector("#nc-copilot-panel");
  const copilotErrEl = container.querySelector("#nc-copilot-error");
  const copilotGenBtn = container.querySelector("#nc-copilot-generate");
  container.querySelector("#nc-toggle-copilot")?.addEventListener("click", () => {
    copilotPanel?.classList.toggle("hidden");
  });
  container.querySelector("#nc-copilot-close")?.addEventListener("click", () => {
    copilotPanel?.classList.add("hidden");
  });
  copilotGenBtn?.addEventListener("click", async () => {
    const poinUtama = sanitizePlainInput(container.querySelector("#nc-cp-points")?.value);
    if (poinUtama.length < 15) {
      if (copilotErrEl) {
        copilotErrEl.textContent = "Masukkan poin utama kegiatan minimal 15 karakter agar draf dapat disusun.";
        copilotErrEl.classList.remove("hidden");
      }
      container.querySelector("#nc-cp-points")?.focus();
      return;
    }
    copilotErrEl?.classList.add("hidden");
    copilotGenBtn.disabled = true;
    copilotGenBtn.textContent = "Menyusun Draf...";
    try {
      const authToken = await store.getOperatorAuthToken();
      const res = await generateNewsDraftWithCopilot(
        {
          poinUtama,
          narasumber: sanitizePlainInput(container.querySelector("#nc-cp-speaker")?.value),
          kutipan: sanitizePlainInput(container.querySelector("#nc-cp-quote")?.value),
          tindakLanjut: sanitizePlainInput(container.querySelector("#nc-cp-followup")?.value),
          rubrik: sanitizePlainInput(container.querySelector("#nc-kategori")?.value),
          lokasi: sanitizePlainInput(container.querySelector("#nc-lokasi")?.value),
          tanggal: sanitizePlainInput(container.querySelector("#nc-tanggal")?.value),
          existingJudul: sanitizePlainInput(judulInput?.value)
        },
        { authToken }
      );
      const d = res?.draft;
      if (d) {
        if (judulInput && sanitizePlainInput(judulInput.value).length < 8 && d.judul) {
          judulInput.value = d.judul;
          autoResizeJudul();
        }
        const subEl = container.querySelector("#nc-subjudul");
        if (subEl && !sanitizePlainInput(subEl.value) && d.subJudul) {
          subEl.value = d.subJudul;
        }
        if (ringkasanInput && !sanitizePlainInput(ringkasanInput.value) && d.ringkasan) {
          ringkasanInput.value = d.ringkasan;
          updateRingkasanCount();
        }
        if (d.isiBeritaHtml) {
          richEditor.setHtml(d.isiBeritaHtml);
        }
        markDirty();
        updateReadiness();
        store.logActivity({
          aksi: "ai_draft",
          modul: "Editor Berita",
          targetId: item?.id || "draf-baru",
          targetLabel: judulInput?.value || "Draf Berita",
          detail: res.source === "gemini" ? "Draf disusun menggunakan Gemini AI" : "Draf disusun menggunakan Asisten Template 5W+1H"
        });
        copilotPanel?.classList.add("hidden");
        setComposerNotice(
          res.source === "gemini"
            ? "Draf berita berhasil disusun oleh Gemini AI. Periksa fakta & lengkapi Foto Utama sebelum publikasi."
            : "Draf berita piramida terbalik (5W+1H) berhasil disusun. Silakan sunting & lengkapi Foto Utama.",
          "success"
        );
      }
    } finally {
      copilotGenBtn.disabled = false;
      copilotGenBtn.textContent = "Susun Draf Berita";
    }
  });

  bindLiveErrorClear(formEl);

  const thumbFileInput = container.querySelector("#nc-thumb-file");
  const thumbUploadBtn = container.querySelector("#nc-thumb-upload-btn");
  const thumbClearBtn = container.querySelector("#nc-thumb-clear-btn");
  const thumbDropzone = container.querySelector("#nc-dropzone");
  const thumbPreviewWrap = container.querySelector("#nc-thumb-preview-wrap");
  const thumbPreviewLink = container.querySelector("#nc-thumb-preview-link");
  const thumbPreviewImg = container.querySelector("#nc-thumb-preview-img");
  const thumbErrorEl = container.querySelector("#nc-thumb-error");

  const clearThumbError = () => {
    if (thumbErrorEl) {
      thumbErrorEl.textContent = "";
      thumbErrorEl.classList.add("hidden");
    }
    thumbDropzone?.classList.remove("border-red-500", "bg-red-50/40");
    thumbDropzone?.classList.add("border-slate-300", "bg-[#FAF8F4]");
  };

  const showThumbError = (msg) => {
    if (thumbErrorEl) {
      thumbErrorEl.textContent = msg;
      thumbErrorEl.classList.remove("hidden");
    }
    thumbDropzone?.classList.remove("border-slate-300", "bg-[#FAF8F4]");
    thumbDropzone?.classList.add("border-red-500", "bg-red-50/40");
  };

  const setCheckItem = (key, ok) => {
    const dot = container.querySelector(`#nc-chk-${key}-dot`);
    const txt = container.querySelector(`#nc-chk-${key}-text`);
    if (dot) {
      dot.className = ok
        ? "w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0"
        : "w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0";
    }
    if (txt) {
      txt.className = ok ? "text-emerald-900 font-medium" : "text-slate-700";
    }
  };

  const updateReadiness = () => {
    const judulOk = sanitizePlainInput(judulInput?.value).length >= 8;
    const fotoOk = Boolean(safeHttpsUrl(uploadedThumbUrl));
    const penulisOk = sanitizePlainInput(container.querySelector("#nc-penulis")?.value).length >= 2;
    const editorOk = sanitizePlainInput(container.querySelector("#nc-editor")?.value).length >= 2;
    const pubOk = sanitizePlainInput(container.querySelector("#nc-publisher")?.value).length >= 3;
    const redaksiOk = penulisOk && editorOk && pubOk;
    const isiOk = richEditor.getPlainText().length >= 20;

    setCheckItem("judul", judulOk);
    setCheckItem("foto", fotoOk);
    setCheckItem("redaksi", redaksiOk);
    setCheckItem("isi", isiOk);

    const passed = [judulOk, fotoOk, redaksiOk, isiOk].filter(Boolean).length;
    if (checkRatioEl) checkRatioEl.textContent = `${passed}/4`;
    if (readinessPill) {
      if (passed === 4) {
        readinessPill.className = "hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11.5px] font-semibold border border-emerald-300 bg-emerald-50 text-emerald-900 tabular-nums";
        readinessPill.textContent = "Siap Publikasi (4/4)";
      } else {
        readinessPill.className = "hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11.5px] font-semibold border border-amber-300 bg-amber-50 text-amber-900 tabular-nums";
        readinessPill.textContent = `Lengkapi (${passed}/4)`;
      }
    }
  };

  const refreshThumbPreview = () => {
    if (uploadedThumbUrl && thumbPreviewImg && thumbPreviewWrap) {
      clearThumbError();
      thumbPreviewImg.src = uploadedThumbUrl;
      if (thumbPreviewLink) thumbPreviewLink.href = uploadedThumbUrl;
      thumbPreviewWrap.classList.remove("hidden");
      thumbDropzone?.classList.add("hidden");
      thumbClearBtn?.classList.remove("hidden");
      if (thumbUploadBtn) thumbUploadBtn.textContent = "Ganti Foto";
    } else {
      thumbPreviewWrap?.classList.add("hidden");
      thumbDropzone?.classList.remove("hidden");
      thumbClearBtn?.classList.add("hidden");
      if (thumbUploadBtn) thumbUploadBtn.textContent = "Upload Foto";
    }
    updateReadiness();
  };

  autoResizeJudul();
  updateRingkasanCount();
  updateReadiness();

  judulInput?.addEventListener("input", () => {
    autoResizeJudul();
    markDirty();
    updateReadiness();
    scheduleLocalAutosave();
  });
  ringkasanInput?.addEventListener("input", () => {
    updateRingkasanCount();
    markDirty();
    scheduleLocalAutosave();
  });
  formEl?.addEventListener("input", () => {
    markDirty();
    updateReadiness();
  });
  formEl?.addEventListener("change", () => {
    markDirty();
    updateReadiness();
  });

  container.querySelectorAll("[data-check-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-check-jump");
      if (target === "judul") {
        judulInput?.scrollIntoView({ behavior: "smooth", block: "center" });
        judulInput?.focus();
      } else if (target === "foto") {
        const el = uploadedThumbUrl ? thumbPreviewWrap : thumbDropzone;
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        thumbUploadBtn?.focus();
      } else if (target === "redaksi") {
        const p = container.querySelector("#nc-penulis");
        const e = container.querySelector("#nc-editor");
        const pub = container.querySelector("#nc-publisher");
        const firstEmpty = [p, e, pub].find((x) => x && sanitizePlainInput(x.value).length < 2) || p;
        firstEmpty?.scrollIntoView({ behavior: "smooth", block: "center" });
        firstEmpty?.focus();
      } else if (target === "isi") {
        editorMount?.scrollIntoView({ behavior: "smooth", block: "center" });
        richEditor.focus();
      }
    });
  });

  const inlineStatusEl = container.querySelector("#nc-inline-status");
  let inlineStatusTimer = null;
  const setComposerNotice = (msg, tone = "info") => {
    if (!inlineStatusEl) return;
    clearTimeout(inlineStatusTimer);
    if (!msg) {
      inlineStatusEl.classList.add("hidden");
      inlineStatusEl.textContent = "";
      return;
    }
    const toneCls = tone === "warning"
      ? "bg-amber-50 border-amber-300 text-amber-900"
      : tone === "success"
        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
        : "bg-parliament-50 border-[#B9CEE9] text-parliament-900";
    inlineStatusEl.className = `rounded-md border px-3.5 py-2.5 text-xs font-medium inline-bar-enter ${toneCls}`;
    inlineStatusEl.textContent = msg;
    inlineStatusTimer = setTimeout(() => {
      inlineStatusEl.classList.add("hidden");
    }, 3600);
  };

  const handlePhotoFile = async (file) => {
    if (!file || isUploadingPhoto) return;
    const offlineErr = validateOnlineForAction("mengunggah foto berita");
    if (offlineErr) {
      if (thumbFileInput) thumbFileInput.value = "";
      showThumbError(offlineErr);
      return;
    }
    const err = await validatePhotoFileDeep(file);
    if (err) {
      if (thumbFileInput) thumbFileInput.value = "";
      showThumbError(err);
      return;
    }
    clearThumbError();
    isUploadingPhoto = true;
    thumbUploadBtn.disabled = true;
    thumbUploadBtn.textContent = "Mengunggah...";
    try {
      const judul = judulInput?.value.trim() || "berita-dprd";
      const prevReplaceable = uploadedThumbUrl && uploadedThumbUrl !== initialThumbUrl ? uploadedThumbUrl : "";
      const uploaded = await store.uploadBeritaThumbnail(file, judul, prevReplaceable);
      uploadedThumbUrl = uploaded.fotoUrl;
      markDirty();
      refreshThumbPreview();
      setComposerNotice("Foto utama berita berhasil dipasang.", "success");
    } catch (uploadErr) {
      showThumbError(uploadErr?.message || "Gagal mengunggah foto berita.");
    } finally {
      isUploadingPhoto = false;
      thumbUploadBtn.disabled = false;
      refreshThumbPreview();
      if (thumbFileInput) thumbFileInput.value = "";
    }
  };

  thumbUploadBtn?.addEventListener("click", () => thumbFileInput?.click());
  thumbDropzone?.addEventListener("click", () => thumbFileInput?.click());
  thumbDropzone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    thumbDropzone.classList.add("border-parliament-900", "bg-parliament-50");
  });
  thumbDropzone?.addEventListener("dragleave", () => {
    thumbDropzone.classList.remove("border-parliament-900", "bg-parliament-50");
  });
  thumbDropzone?.addEventListener("drop", (e) => {
    e.preventDefault();
    thumbDropzone.classList.remove("border-parliament-900", "bg-parliament-50");
    const file = e.dataTransfer?.files?.[0];
    if (file) handlePhotoFile(file);
  });
  thumbClearBtn?.addEventListener("click", () => {
    if (uploadedThumbUrl && uploadedThumbUrl !== initialThumbUrl) {
      store.removePhotoByUrl(uploadedThumbUrl).catch(() => {});
    }
    uploadedThumbUrl = "";
    markDirty();
    if (thumbFileInput) thumbFileInput.value = "";
    refreshThumbPreview();
  });

  thumbFileInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handlePhotoFile(file);
  });

  const collectFormData = () => {
    const fd = new FormData(formEl);
    const isiBeritaHtml = richEditor.getHtml();
    const plainBody = htmlToPlainText(isiBeritaHtml);
    const ringkasanInputVal = sanitizePlainInput(fd.get("ringkasan"));
    const ringkasan = ringkasanInputVal || buildAutoLead(isiBeritaHtml, plainBody);
    const penulis = sanitizePlainInput(fd.get("penulis"));
    return {
      judul: sanitizePlainInput(fd.get("judul")),
      subJudul: sanitizePlainInput(fd.get("subJudul")),
      kategori: sanitizePlainInput(fd.get("kategori")),
      tanggal: sanitizePlainInput(fd.get("tanggal")),
      waktu: sanitizePlainInput(fd.get("waktu")),
      lokasi: sanitizePlainInput(fd.get("lokasi")),
      dresscode: sanitizePlainInput(fd.get("dresscode")),
      driveLink: "",
      penulis,
      editor: sanitizePlainInput(fd.get("editor")),
      publisher: sanitizePlainInput(fd.get("publisher")),
      thumbnailUrl: uploadedThumbUrl,
      thumbnailCaption: sanitizePlainInput(fd.get("thumbnailCaption")),
      ringkasan,
      _ringkasanInput: ringkasanInputVal,
      isiBeritaHtml,
      catatan: isEdit && item?.catatan ? item.catatan : plainBody.slice(0, 4800),
      pic: isEdit && item?.pic ? item.pic : penulis,
      _penulisCheck: penulis
    };
  };

  const validateComposer = (forPublish) => {
    clearFormErrors(formEl);
    clearThumbError();
    bodyErrorEl?.classList.add("hidden");
    const data = collectFormData();

    const duplicateNews = store.getItems().find(
      (it) =>
        it.id !== item?.id &&
        String(it.judul || "").trim().toLowerCase() === data.judul.toLowerCase() &&
        it.tanggal === data.tanggal
    );

    const errors = {
      "#nc-judul": validateMeaningfulText(data.judul, "Judul berita", { min: 8, max: 300 })
        || (duplicateNews ? "Berita dengan judul dan tanggal yang sama sudah ada. Gunakan judul lain atau sunting berita tersebut." : ""),
      "#nc-subjudul": validateOptionalText(data.subJudul, "Subjudul", { min: 2, max: 300 }),
      "#nc-kategori": validateMeaningfulText(data.kategori, "Rubrik / kategori", { min: 2, max: 120 }),
      "#nc-tanggal": validateDateISO(data.tanggal, "Tanggal kegiatan"),
      "#nc-waktu": validateTime24h(data.waktu, "Jam kegiatan"),
      "#nc-dresscode": validateOptionalText(data.dresscode, "Dresscode", { min: 2, max: 200 }),
      "#nc-lokasi": validateMeaningfulText(data.lokasi, "Lokasi kegiatan", { min: 3, max: 300 }),
      "#nc-thumb-caption": validateOptionalText(data.thumbnailCaption, "Keterangan foto", { min: 2, max: 300 }),
      "#nc-ringkasan": validateOptionalText(data._ringkasanInput, "Ringkasan berita", { min: 5, max: 1200 })
    };

    if (forPublish) {
      errors["#nc-penulis"] = validateMeaningfulText(data._penulisCheck, "Nama Penulis", { min: 2, max: 150 });
      errors["#nc-editor"] = validateMeaningfulText(data.editor, "Nama Editor", { min: 2, max: 150 });
      errors["#nc-publisher"] = validateMeaningfulText(data.publisher, "Nama Publisher", { min: 3, max: 150 });
    } else {
      errors["#nc-penulis"] = validateOptionalText(data._penulisCheck, "Nama Penulis", { min: 2, max: 150, requireLetter: true });
      errors["#nc-editor"] = validateOptionalText(data.editor, "Nama Editor", { min: 2, max: 150, requireLetter: true });
      errors["#nc-publisher"] = validateOptionalText(data.publisher, "Nama Publisher", { min: 3, max: 150, requireLetter: true });
    }

    let ok = applyValidationErrors(formEl, errors);

    if (forPublish && !safeHttpsUrl(data.thumbnailUrl)) {
      showThumbError("Foto utama berita wajib diunggah sebelum pratinjau atau publikasi.");
      if (ok) {
        thumbDropzone?.scrollIntoView({ behavior: "smooth", block: "center" });
        thumbUploadBtn?.focus();
      }
      ok = false;
    }

    const bodyText = htmlToPlainText(data.isiBeritaHtml);
    if (data.isiBeritaHtml.length > 38000) {
      bodyErrorEl.textContent = "Isi berita melebihi batas maksimal server (38.000 karakter HTML). Ringkas naskah atau hapus format berlebih.";
      bodyErrorEl.classList.remove("hidden");
      if (ok) richEditor.focus();
      ok = false;
    } else if (forPublish && bodyText.length < 20) {
      bodyErrorEl.textContent = "Isi naskah berita minimal 20 karakter sebelum pratinjau publikasi.";
      bodyErrorEl.classList.remove("hidden");
      if (ok) richEditor.focus();
      ok = false;
    }

    return { ok, data };
  };

  const renderPreview = (data) => {
    const thumb = safeHttpsUrl(data.thumbnailUrl);
    const cleanHtml = sanitizeRichHtml(data.isiBeritaHtml) || `<p>${esc(data.ringkasan || "Belum ada isi naskah.")}</p>`;

    previewArticleEl.innerHTML = `
      <div class="px-6 py-8 sm:px-10 sm:py-10 max-w-[740px] mx-auto">
        <header class="pb-5 border-b border-slate-200">
          <h2 class="font-serif text-[28px] sm:text-[36px] font-bold text-slate-950 leading-[1.15] tracking-[-0.02em] break-words">
            ${esc(data.judul)}
          </h2>
          ${data.subJudul ? `<p class="mt-2.5 text-[16px] text-slate-600 leading-relaxed break-words">${esc(data.subJudul)}</p>` : ""}
          <div class="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500">
            <span class="font-semibold text-[#8C1D24]">${esc(data.kategori)}</span>
            <span aria-hidden="true">&middot;</span>
            <time class="tabular-nums">${esc(formatDateLong(data.tanggal))}, ${esc(data.waktu)} WIB</time>
            ${data.lokasi ? `<span aria-hidden="true">&middot;</span><span>${esc(data.lokasi)}</span>` : ""}
          </div>
        </header>

        ${
          thumb
            ? `<figure class="mt-6 mb-8">
                <a href="${esc(thumb)}" target="_blank" rel="noopener noreferrer" class="block bg-slate-900 rounded-[2px] border border-slate-200/80 overflow-hidden" title="Buka gambar asli di tab baru">
                  <img src="${esc(thumb)}" alt="${esc(data.judul)}" class="w-full h-auto max-h-[520px] object-contain mx-auto" />
                </a>
                <figcaption class="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500 border-b border-slate-100 pb-2.5">
                  <span><strong class="font-semibold text-slate-700">Foto:</strong> ${esc(data.thumbnailCaption || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes")}</span>
                  <a href="${esc(thumb)}" target="_blank" rel="noopener noreferrer" class="text-slate-700 font-medium hover:text-[#0B1F3A] hover:underline shrink-0">Lihat ukuran penuh</a>
                </figcaption>
              </figure>`
            : `<div class="mt-6"></div>`
        }

        <div class="article-prose">${cleanHtml}</div>

        <footer class="mt-9 pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-500">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Penulis: <strong class="font-semibold text-slate-800">${esc(data.penulis || data.pic || "—")}</strong></span>
            <span>Editor: <strong class="font-semibold text-slate-800">${esc(data.editor || "—")}</strong></span>
          </div>
          <div>${esc(data.publisher || DEFAULT_PUBLISHER)}</div>
        </footer>
      </div>
    `;
  };

  const setMode = (mode) => {
    currentMode = mode;
    const isPrev = mode === "preview";
    richEditor.exitFocusMode?.();
    formEl.classList.toggle("hidden", isPrev);
    previewPane.classList.toggle("hidden", !isPrev);

    tabEditBtn.className = isPrev
      ? "px-3 py-1 rounded text-xs font-medium text-slate-600 hover:text-slate-900"
      : "px-3 py-1 rounded text-xs font-semibold bg-white text-parliament-900 shadow-control";
    tabPreviewBtn.className = isPrev
      ? "px-3 py-1 rounded text-xs font-semibold bg-white text-parliament-900 shadow-control"
      : "px-3 py-1 rounded text-xs font-medium text-slate-600 hover:text-slate-900";
    tabEditBtn.setAttribute("aria-selected", String(!isPrev));
    tabPreviewBtn.setAttribute("aria-selected", String(isPrev));

    if (topPrimaryBtn) {
      if (isPrev) {
        topPrimaryBtn.className = "inline-flex items-center justify-center px-3.5 py-1.5 min-h-[34px] rounded-md text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] transition-colors";
        topPrimaryBtn.textContent = "Publikasikan Berita";
        topPrimaryBtn.setAttribute("data-tip", "Terbitkan artikel sekarang agar langsung tayang di Portal Publik.");
      } else {
        topPrimaryBtn.className = "btn-primary text-xs py-1.5 px-3.5 min-h-[34px]";
        topPrimaryBtn.textContent = "Pratinjau →";
        topPrimaryBtn.setAttribute("data-tip", "Lihat pratinjau tampilan akhir artikel di Portal Publik sebelum menerbitkannya.");
      }
    }
  };

  const saveButtons = [
    topDraftBtn,
    topPrimaryBtn,
    container.querySelector("#nc-save-draft-btn"),
    container.querySelector("#nc-preview-draft-btn"),
    container.querySelector("#nc-confirm-publish-btn"),
    container.querySelector("#nc-confirm-publish-top")
  ].filter(Boolean);

  const saveArticle = async (targetStatus) => {
    if (isSaving) return;
    if (isUploadingPhoto) {
      setComposerNotice("Tunggu hingga unggahan foto utama selesai sebelum menyimpan.", "warning");
      return;
    }
    const offlineErr = validateOnlineForAction("menyimpan berita ke server");
    if (offlineErr) {
      setComposerNotice(offlineErr, "warning");
      return;
    }
    const isPub = targetStatus === "Publikasi";
    const { ok, data } = validateComposer(isPub);
    if (!ok) {
      setMode("edit");
      return;
    }

    const { _penulisCheck, _ringkasanInput, ...cleanData } = data;
    const payload = { ...cleanData, status: targetStatus };

    isSaving = true;
    saveButtons.forEach((b) => { b.disabled = true; });
    try {
      let saved = null;
      if (isEdit) {
        saved = store.updateItem(item.id, payload);
      } else {
        saved = store.addItem(payload);
      }
      if (!saved) return;

      const syncRes = await store.waitForLastSync();
      if (!syncRes.ok) return;

      if (initialThumbUrl && initialThumbUrl !== uploadedThumbUrl) {
        store.removePhotoByUrl(initialThumbUrl).catch(() => {});
      }

      richEditor.exitFocusMode?.();
      clearLocalAutosave();
      dirtyNotified = false;
      onDirtyChange?.(false);

      if (isPub && saved) {
        const gowaCfg = getGowaConfig();
        if (isGowaReady(gowaCfg) && gowaCfg.autoBroadcastOnPublish && gowaCfg.defaultGroupJid) {
          const publicUrl = buildPublicArticleUrl(saved.id, store.getBranding()?.publicPortalUrl || "");
          const caption = buildPublishedNewsWhatsApp(saved, publicUrl);
          store.getOperatorAuthToken()
            .then((authToken) => sendGowaImage({
              target: gowaCfg.defaultGroupJid,
              imageUrl: saved.thumbnailUrl,
              caption,
              authToken,
              cfgInput: gowaCfg
            }))
            .catch(() => {});
        }
        if (typeof onPublished === "function") {
          onPublished(saved, isEdit);
        }
      } else if (saved && typeof onDraftSaved === "function") {
        onDraftSaved(saved, isEdit);
      }
      onBack?.(true);
    } finally {
      isSaving = false;
      saveButtons.forEach((b) => { b.disabled = false; });
    }
  };

  const openPreview = () => {
    if (isUploadingPhoto) {
      setComposerNotice("Tunggu hingga unggahan foto selesai sebelum membuka pratinjau.", "warning");
      return;
    }
    const { ok, data } = validateComposer(true);
    if (!ok) return;
    renderPreview(data);
    setMode("preview");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    openPreview();
  });

  const handleLeave = () => {
    richEditor.exitFocusMode?.();
    if (!dirtyNotified) cleanupOrphanThumb();
    onBack?.();
  };

  container.querySelector("#nc-back-list")?.addEventListener("click", handleLeave);
  container.querySelector("#nc-cancel-btn")?.addEventListener("click", handleLeave);
  tabEditBtn?.addEventListener("click", () => setMode("edit"));
  tabPreviewBtn?.addEventListener("click", openPreview);
  topDraftBtn?.addEventListener("click", () => saveArticle("Terjadwal"));
  topPrimaryBtn?.addEventListener("click", () => {
    if (currentMode === "preview") saveArticle("Publikasi");
    else openPreview();
  });
  container.querySelector("#nc-save-draft-btn")?.addEventListener("click", () => saveArticle("Terjadwal"));
  container.querySelector("#nc-back-to-edit-btn")?.addEventListener("click", () => setMode("edit"));
  container.querySelector("#nc-back-to-edit-top")?.addEventListener("click", () => setMode("edit"));
  container.querySelector("#nc-preview-draft-btn")?.addEventListener("click", () => saveArticle("Terjadwal"));
  container.querySelector("#nc-confirm-publish-btn")?.addEventListener("click", () => saveArticle("Publikasi"));
  container.querySelector("#nc-confirm-publish-top")?.addEventListener("click", () => saveArticle("Publikasi"));

  if (startInPreview) {
    const { ok, data } = validateComposer(true);
    if (ok) {
      renderPreview(data);
      setMode("preview");
    } else {
      setComposerNotice("Lengkapi Foto Utama, Penulis, Editor, Publisher, dan isi naskah sebelum pratinjau publikasi.", "warning");
    }
  }
}
