import { lucideIcon } from "../ui/icons.js";

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildComposerHtml({
  isEdit,
  item,
  draftState,
  uploadedThumbUrl,
  categories,
  peliputNames
}) {
  return `
    <div class="space-y-4">
      <div id="nc-composer-bar" class="sticky top-14 z-10 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 bg-[#F3F6FB]/95 backdrop-blur border-b border-[#DCE3EE] flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <button type="button" id="nc-back-list" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px] shrink-0">
            ${lucideIcon("arrowLeft", "w-3.5 h-3.5")}
            <span>Kembali</span>
          </button>
          <div class="flex items-center gap-2 min-w-0">
            <h1 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
              ${isEdit ? "Sunting Berita" : "Tulis Berita"}
            </h1>
            <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0 ${
              item?.status === "Publikasi"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-500/35"
                : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#182742] dark:text-slate-200 dark:border-[#263858]"
            }">
              ${esc(item?.status === "Publikasi" ? "Terpublikasi" : "Terjadwal")}
            </span>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0">
          <span id="nc-readiness-pill" class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-amber-300 bg-amber-50 text-amber-900 tabular-nums">
            Kelengkapan 0/4
          </span>

          <div class="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5" role="tablist" aria-label="Mode Editor Berita">
            <button type="button" id="nc-tab-edit" role="tab" aria-selected="true" class="px-3 py-1 rounded-md text-xs font-semibold bg-[#0F2942] text-white shadow-control">
              Naskah
            </button>
            <button type="button" id="nc-tab-preview" role="tab" aria-selected="false" class="px-3 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900">
              Pratinjau
            </button>
          </div>

          <button type="button" id="nc-top-draft-btn" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px]">
            Simpan Draf
          </button>
          <button type="button" id="nc-top-primary-btn" class="btn-primary text-xs py-1.5 px-3.5 min-h-[34px]">
            Pratinjau &rarr;
          </button>
        </div>
      </div>

      <div id="nc-inline-status" class="hidden rounded-lg border px-4 py-3 text-xs font-medium inline-bar-enter" role="alert"></div>

      <form id="news-composer-form" novalidate class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div class="xl:col-span-8 space-y-5 min-w-0">
          <section class="bg-white border border-slate-200 rounded-xl shadow-panel p-5 sm:p-6 space-y-4">
            <div data-field-group>
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <label for="nc-judul" class="field-label mb-0">Judul Berita <span class="text-red-600">*</span></label>
                <span id="nc-judul-count" class="font-mono text-[11px] text-slate-500 tabular-nums">0/300</span>
              </div>
              <textarea
                id="nc-judul"
                name="judul"
                rows="2"
                maxlength="300"
                placeholder="Tulis judul berita yang jelas dan informatif..."
                class="field-input px-3.5 py-2.5 font-serif text-[22px] sm:text-[26px] font-bold leading-[1.22] tracking-[-0.015em] placeholder:font-normal resize-none break-words"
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
                class="field-input font-serif italic text-[15px] py-2"
              />
            </div>

            <div class="pt-4 border-t border-slate-200 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="text-xs font-bold text-slate-900">
                  Foto Utama <span class="text-red-600">*</span>
                </h2>
                <div class="flex items-center gap-2">
                  <input id="nc-thumb-file" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" class="hidden" />
                  <button type="button" id="nc-thumb-upload-btn" class="btn-secondary text-xs py-1.5 px-3 min-h-[32px]">
                    ${lucideIcon("upload", "w-3.5 h-3.5")}
                    <span>${uploadedThumbUrl ? "Ganti Foto" : "Unggah Foto"}</span>
                  </button>
                  <button type="button" id="nc-thumb-zoom-btn" class="${uploadedThumbUrl ? "" : "hidden"} btn-secondary text-xs py-1.5 px-2.5 min-h-[32px]">
                    Lihat Penuh
                  </button>
                  <button type="button" id="nc-thumb-clear-btn" class="${uploadedThumbUrl ? "" : "hidden"} btn-ghost text-xs py-1.5 px-2.5 min-h-[32px] text-red-600 hover:bg-red-50">
                    Hapus
                  </button>
                </div>
              </div>

              <div id="nc-dropzone" class="${uploadedThumbUrl ? "hidden" : ""} rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:border-[#0F2942] hover:bg-slate-100/70 transition-colors px-5 py-8 text-center cursor-pointer">
                <div class="text-sm font-semibold text-slate-900">Pilih atau jatuhkan foto berita di sini</div>
                <p class="mt-1 text-xs text-slate-500">JPG, PNG, WebP, atau HEIC · Otomatis disimpan ke WebP</p>
              </div>

              <div id="nc-thumb-preview-wrap" class="${uploadedThumbUrl ? "" : "hidden"}">
                <button
                  type="button"
                  id="nc-thumb-preview-btn"
                  class="w-full rounded-xl border border-slate-200 bg-[#0B1120] p-1.5 flex items-center justify-center overflow-hidden cursor-zoom-in group"
                  title="Klik untuk melihat foto ukuran penuh"
                >
                  <img id="nc-thumb-preview-img" src="${esc(uploadedThumbUrl)}" alt="Foto utama berita" class="w-full max-h-[360px] object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.01]" />
                </button>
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
                  placeholder="Keterangan foto (contoh: Suasana Rapat Paripurna DPRD Kab. Brebes — Dok. Humas)"
                  class="field-input text-xs"
                />
              </div>
            </div>
          </section>

          <section class="bg-white border border-slate-200 rounded-xl shadow-panel p-4 sm:p-5 space-y-3 min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <label class="text-xs font-bold text-slate-900">Isi Naskah Berita <span class="text-red-600">*</span></label>
                <span id="nc-autosave-pill" class="text-[11px] font-medium text-slate-500 tabular-nums">Simpan otomatis aktif</span>
              </div>
              <button type="button" id="nc-open-chatbot" class="btn-secondary h-8 min-h-0 px-2.5 text-xs">
                ${lucideIcon("messageSquare", "w-3.5 h-3.5")}
                <span>Chatbot Redaksi</span>
              </button>
            </div>
            <div id="nc-editor-mount" class="rounded-lg transition-shadow"></div>
            <p id="nc-body-error" class="field-error hidden mt-1.5" role="alert"></p>
          </section>

          <div class="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <button type="button" id="nc-cancel-btn" class="btn-secondary text-xs">Batal</button>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" id="nc-save-draft-btn" class="btn-secondary text-xs">Simpan Draf</button>
              <button type="submit" id="nc-open-preview-btn" class="btn-primary text-xs">Pratinjau &rarr;</button>
            </div>
          </div>
        </div>

        <aside class="xl:col-span-4 space-y-4 xl:sticky xl:top-[126px] min-w-0">
          <section class="bg-white border border-slate-200 rounded-xl shadow-panel overflow-hidden">
            <div class="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <h2 class="text-xs font-bold text-slate-900">Kelengkapan Publikasi</h2>
              <span id="nc-check-ratio" class="text-xs font-mono font-bold text-slate-600 tabular-nums">0/4</span>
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
                  <span id="nc-chk-foto-text" class="text-slate-700">Foto utama berita</span>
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

          <section class="bg-white border border-slate-200 rounded-xl shadow-panel p-4 space-y-3">
            <h2 class="text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">Rubrik &amp; Kegiatan</h2>
            <div data-field-group>
              <label for="nc-kategori" class="field-label">Rubrik <span class="text-red-600">*</span></label>
              <select id="nc-kategori" name="kategori" class="field-input">
                ${categories.map((c) => `<option value="${esc(c)}" ${c === draftState.kategori ? "selected" : ""}>${esc(c)}</option>`).join("")}
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div data-field-group>
                <label for="nc-tanggal" class="field-label">Tanggal <span class="text-red-600">*</span></label>
                <input id="nc-tanggal" name="tanggal" type="date" value="${esc(draftState.tanggal)}" class="field-input tabular-nums" />
              </div>
              <div data-field-group>
                <label for="nc-waktu" class="field-label">Jam WIB <span class="text-red-600">*</span></label>
                <input id="nc-waktu" name="waktu" type="time" value="${esc(draftState.waktu)}" class="field-input tabular-nums" />
              </div>
            </div>
            <div data-field-group>
              <label for="nc-lokasi" class="field-label">Lokasi <span class="text-red-600">*</span></label>
              <input id="nc-lokasi" name="lokasi" type="text" maxlength="300" value="${esc(draftState.lokasi)}" placeholder="Gedung DPRD Kabupaten Brebes" class="field-input" />
            </div>
            <div data-field-group>
              <label for="nc-dresscode" class="field-label">Dresscode</label>
              <input id="nc-dresscode" name="dresscode" type="text" maxlength="200" value="${esc(draftState.dresscode)}" placeholder="Opsional" class="field-input" />
            </div>
          </section>

          <section class="bg-white border border-slate-200 rounded-xl shadow-panel p-4 space-y-3">
            <h2 class="text-xs font-bold text-slate-900 pb-2 border-b border-slate-200">Tim Redaksi</h2>
            <div data-field-group>
              <label for="nc-penulis" class="field-label">Penulis <span class="text-red-600">*</span></label>
              <input id="nc-penulis" name="penulis" type="text" maxlength="150" list="nc-peliput-list" value="${esc(draftState.penulis)}" placeholder="Nama penulis" class="field-input" />
            </div>
            <div data-field-group>
              <label for="nc-editor" class="field-label">Editor <span class="text-red-600">*</span></label>
              <input id="nc-editor" name="editor" type="text" maxlength="150" list="nc-peliput-list" value="${esc(draftState.editor)}" placeholder="Nama editor" class="field-input" />
            </div>
            <div data-field-group>
              <label for="nc-publisher" class="field-label">Publisher <span class="text-red-600">*</span></label>
              <input id="nc-publisher" name="publisher" type="text" maxlength="150" value="${esc(draftState.publisher)}" placeholder="Humas Sekretariat DPRD Kabupaten Brebes" class="field-input" />
            </div>
            <datalist id="nc-peliput-list">
              ${peliputNames.map((n) => `<option value="${esc(n)}"></option>`).join("")}
            </datalist>
          </section>

          <section class="bg-white border border-slate-200 rounded-xl shadow-panel p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <label for="nc-ringkasan" class="text-xs font-bold text-slate-900">Ringkasan</label>
              <span id="nc-ringkasan-count" class="font-mono text-[11px] text-slate-500 tabular-nums">0/1200</span>
            </div>
            <div data-field-group>
              <textarea id="nc-ringkasan" name="ringkasan" rows="3" maxlength="1200" placeholder="Kosongkan untuk mengisi otomatis dari paragraf awal..." class="field-input text-xs leading-relaxed">${esc(draftState.ringkasan)}</textarea>
            </div>
          </section>
        </aside>
      </form>

      <div id="news-preview-pane" class="hidden space-y-4">
        <div class="rounded-xl border border-slate-200 bg-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="font-bold text-sm text-slate-900">Pratinjau Artikel</span>
            <span class="ml-2 text-xs text-slate-500 hidden sm:inline">Tampilan akhir sebelum tayang di Portal Publik</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="nc-back-to-edit-top" class="btn-secondary text-xs">&larr; Kembali Sunting</button>
            <button type="button" id="nc-confirm-publish-top" class="inline-flex items-center justify-center px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors">
              Publikasikan
            </button>
          </div>
        </div>

        <div id="nc-preview-article" class="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-panel"></div>

        <div class="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-2.5">
          <button type="button" id="nc-back-to-edit-btn" class="btn-secondary">&larr; Kembali Sunting</button>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="nc-preview-draft-btn" class="btn-secondary">Simpan Draf</button>
            <button type="button" id="nc-confirm-publish-btn" class="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-lg text-[13px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors">
              Publikasikan Berita
            </button>
          </div>
        </div>
      </div>

      <div id="nc-photo-lightbox" class="hidden fixed inset-0 z-[75] bg-[#070C18]/92 backdrop-blur-md flex flex-col" role="dialog" aria-modal="true" aria-label="Pratinjau Foto Penuh">
        <div class="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0B1120]/90 flex items-center justify-between gap-3 shrink-0">
          <button type="button" id="nc-lb-close" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors">
            ${lucideIcon("arrowLeft", "w-3.5 h-3.5")}
            <span>Kembali</span>
          </button>
          <a id="nc-lb-download" href="#" download="foto-berita-dprd.webp" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5BE67] hover:bg-[#F0CE82] text-[#0B1120] text-xs font-bold transition-colors">
            <span>Unduh Foto</span>
          </a>
        </div>
        <div id="nc-lb-stage" class="flex-1 min-h-0 p-4 sm:p-8 flex items-center justify-center overflow-auto">
          <img id="nc-lb-img" src="" alt="Foto penuh" class="max-w-full max-h-[78dvh] w-auto h-auto object-contain rounded-lg shadow-2xl border border-white/10 bg-black/40" />
        </div>
        <div id="nc-lb-caption" class="px-4 sm:px-6 py-3 border-t border-white/10 bg-[#0B1120]/90 text-center text-xs text-slate-300 shrink-0"></div>
      </div>
    </div>
  `;
}
