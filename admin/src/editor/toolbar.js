import { lucideIcon } from "../ui/icons.js";
import {
  EDITOR_FONT_GROUPS,
  EDITOR_SIZE_OPTIONS,
  LINE_HEIGHT_OPTIONS,
  LETTER_SPACING_OPTIONS,
  TEXT_COLOR_SWATCHES,
  HIGHLIGHT_SWATCHES,
  NEWS_TEMPLATES,
  SPECIAL_SYMBOLS
} from "./constants.js";

export function buildEditorShellHtml({
  placeholder = "Mulai tulis naskah berita di sini...",
  activeTextColor = "#0F2942",
  activeHiliteColor = "#FEF08A"
} = {}) {
  const fontOptGroups = EDITOR_FONT_GROUPS.map(
    (grp) => `<optgroup label="${grp.group}">${grp.fonts.map((f) => `<option value="${f.value}" style="font-family:${f.stack};">${f.label}</option>`).join("")}</optgroup>`
  ).join("");

  return `
    <div data-role="editor-shell" class="editor-shell rounded-lg border border-zinc-200 bg-white min-w-0 flex flex-col shadow-panel">
      <div data-role="toolbar" class="lg:sticky lg:top-[116px] z-10 bg-zinc-50 border-b border-zinc-200 px-2.5 sm:px-3 py-2 space-y-1.5 rounded-t-lg" role="toolbar" aria-label="Format Naskah">
        <div class="flex flex-wrap items-center gap-1">
          <div class="editor-tool-group">
            <button type="button" data-cmd="undo" class="editor-tool-btn" title="Urungkan (Ctrl+Z)" aria-label="Urungkan">${lucideIcon("undo", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="redo" class="editor-tool-btn" title="Ulangi (Ctrl+Y)" aria-label="Ulangi">${lucideIcon("redo", "w-3.5 h-3.5")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <select data-role="block-style" aria-label="Gaya Paragraf" title="Gaya Paragraf" class="editor-tool-select">
              <option value="P">Paragraf</option>
              <option value="H2">Judul Bagian (H2)</option>
              <option value="H3">Subjudul (H3)</option>
              <option value="H4">Sub-Subjudul (H4)</option>
              <option value="BLOCKQUOTE">Kutipan</option>
              <option value="PRE">Blok Teks / Kutipan Data</option>
            </select>
            <select data-role="font-family" aria-label="Jenis Huruf" title="Jenis Huruf (21 Font)" class="editor-tool-select w-[124px] sm:w-[148px]">
              ${fontOptGroups}
            </select>
            <div class="inline-flex items-center rounded-md border border-zinc-200 bg-white overflow-hidden">
              <button type="button" data-action="size-dec" class="inline-flex items-center justify-center w-[24px] h-[28px] text-[11px] font-semibold text-zinc-600 hover:bg-zinc-100 border-r border-zinc-200" title="Perkecil Huruf" aria-label="Perkecil Huruf">A-</button>
              <select data-role="font-size" aria-label="Ukuran Huruf" title="Ukuran Huruf (px)" class="h-[28px] bg-white px-1 text-xs font-medium text-zinc-800 focus:outline-none tabular-nums w-[46px]">
                ${EDITOR_SIZE_OPTIONS.map((s) => `<option value="${s.value}" ${s.value === "15px" ? "selected" : ""}>${s.label}</option>`).join("")}
              </select>
              <button type="button" data-action="size-inc" class="inline-flex items-center justify-center w-[24px] h-[28px] text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 border-l border-zinc-200" title="Perbesar Huruf" aria-label="Perbesar Huruf">A+</button>
            </div>
            <select data-role="line-height" aria-label="Spasi Baris" title="Spasi Baris" class="editor-tool-select w-[64px] tabular-nums">
              ${LINE_HEIGHT_OPTIONS.map((o) => `<option value="${o.value}" ${o.value === "1.75" ? "selected" : ""}>${o.label}</option>`).join("")}
            </select>
            <select data-role="letter-spacing" aria-label="Spasi Huruf" title="Jarak Antar Huruf" class="editor-tool-select w-[98px] hidden md:inline-block">
              ${LETTER_SPACING_OPTIONS.map((o) => `<option value="${o.value}">${o.label}</option>`).join("")}
            </select>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-cmd="bold" class="editor-tool-btn" title="Tebal (Ctrl+B)" aria-label="Tebal">${lucideIcon("bold", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="italic" class="editor-tool-btn" title="Miring (Ctrl+I)" aria-label="Miring">${lucideIcon("italic", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="underline" class="editor-tool-btn" title="Garis Bawah (Ctrl+U)" aria-label="Garis Bawah">${lucideIcon("underline", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="strikeThrough" class="editor-tool-btn" title="Coret" aria-label="Coret">${lucideIcon("strikethrough", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="subscript" class="editor-tool-btn" title="Subskrip" aria-label="Subskrip">${lucideIcon("subscript", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="superscript" class="editor-tool-btn" title="Superskrip" aria-label="Superskrip">${lucideIcon("superscript", "w-3.5 h-3.5")}</button>
            <button type="button" data-action="cycle-case" class="editor-tool-btn text-[11.5px] font-semibold" title="Ubah Kapitalisasi (BESAR / kecil / Judul)" aria-label="Ubah Kapitalisasi">Aa</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group relative">
            <div class="inline-flex items-center rounded-md border border-zinc-200 bg-white overflow-hidden">
              <button type="button" data-action="apply-active-fore" class="inline-flex flex-col items-center justify-center w-[28px] h-[28px] hover:bg-zinc-100 text-zinc-900 transition-colors" title="Terapkan Warna Teks" aria-label="Terapkan Warna Teks">
                <span class="font-bold text-[12.5px] leading-none">A</span>
                <span data-role="fore-indicator" class="w-4 h-[3px] mt-0.5 rounded-[1px]" style="background-color:${activeTextColor};"></span>
              </button>
              <button type="button" data-action="toggle-fore-menu" class="inline-flex items-center justify-center w-[18px] h-[28px] border-l border-zinc-200 hover:bg-zinc-100 text-zinc-600 transition-colors" title="Pilih Warna Teks (40 Warna + Kustom)" aria-label="Pilih Warna Teks" aria-expanded="false">
                ${lucideIcon("chevronDown", "w-3 h-3")}
              </button>
            </div>

            <div data-role="fore-menu" class="hidden fixed inset-x-3 bottom-3 sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-[36px] z-[60] sm:z-30 w-auto sm:w-[264px] max-w-[calc(100vw-24px)] rounded-2xl sm:rounded-lg border border-zinc-200 dark:border-[#243656] bg-white dark:bg-[#111B2E] shadow-elevated p-3.5 sm:p-3 space-y-2.5 overscroll-contain">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-zinc-700">Warna Teks</span>
                <button type="button" data-action="reset-fore" class="text-[11px] font-medium text-zinc-600 hover:text-zinc-950 px-1.5 py-0.5 rounded hover:bg-zinc-100">Otomatis</button>
              </div>
              <div class="grid grid-cols-8 gap-1">
                ${TEXT_COLOR_SWATCHES.map((sw) => `
                  <button
                    type="button"
                    data-fore-swatch="${sw.value}"
                    title="${sw.label} (${sw.value})"
                    aria-label="Warna teks ${sw.label}"
                    class="w-6 h-6 rounded border border-zinc-300/80 hover:scale-110 transition-transform focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    style="background-color:${sw.value};"
                  ></button>
                `).join("")}
              </div>
              <div data-role="recent-fore-wrap" class="hidden pt-2 border-t border-zinc-100 space-y-1">
                <div class="text-[10.5px] font-medium text-zinc-500">Terakhir dipakai</div>
                <div data-role="recent-fore-list" class="flex flex-wrap gap-1"></div>
              </div>
              <div class="pt-2 border-t border-zinc-200 flex items-center justify-between gap-2">
                <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-700 cursor-pointer">
                  <input type="color" data-role="fore-custom" value="${activeTextColor}" class="w-6 h-6 p-0 border border-zinc-300 rounded cursor-pointer bg-transparent" />
                  <span>Warna Kustom</span>
                </label>
                <span data-role="fore-hex-label" class="font-mono text-[10.5px] text-zinc-500 uppercase">${activeTextColor}</span>
              </div>
            </div>

            <div class="inline-flex items-center rounded-md border border-zinc-200 bg-white overflow-hidden ml-1">
              <button type="button" data-action="apply-active-hilite" class="inline-flex flex-col items-center justify-center w-[28px] h-[28px] hover:bg-zinc-100 text-zinc-900 transition-colors" title="Terapkan Stabilo" aria-label="Terapkan Stabilo">
                ${lucideIcon("highlighter", "w-3.5 h-3.5")}
                <span data-role="hilite-indicator" class="w-4 h-[3px] mt-0.5 rounded-[1px]" style="background-color:${activeHiliteColor};"></span>
              </button>
              <button type="button" data-action="toggle-hilite-menu" class="inline-flex items-center justify-center w-[18px] h-[28px] border-l border-zinc-200 hover:bg-zinc-100 text-zinc-600 transition-colors" title="Pilih Warna Stabilo (16 Warna + Kustom)" aria-label="Pilih Warna Stabilo" aria-expanded="false">
                ${lucideIcon("chevronDown", "w-3 h-3")}
              </button>
            </div>

            <div data-role="hilite-menu" class="hidden fixed inset-x-3 bottom-3 sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-auto sm:right-0 sm:top-[36px] z-[60] sm:z-30 w-auto sm:w-[256px] max-w-[calc(100vw-24px)] rounded-2xl sm:rounded-lg border border-zinc-200 dark:border-[#243656] bg-white dark:bg-[#111B2E] shadow-elevated p-3.5 sm:p-3 space-y-2.5 overscroll-contain">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-zinc-700">Warna Stabilo</span>
                <button type="button" data-action="clear-hilite" class="text-[11px] font-medium text-red-600 hover:bg-red-50 px-1.5 py-0.5 rounded">Hapus</button>
              </div>
              <div class="grid grid-cols-8 gap-1">
                ${HIGHLIGHT_SWATCHES.map((sw) => `
                  <button
                    type="button"
                    data-hilite-swatch="${sw.value}"
                    title="${sw.label}"
                    aria-label="Stabilo ${sw.label}"
                    class="w-6 h-6 rounded border border-zinc-300/80 hover:scale-110 transition-transform focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    style="background-color:${sw.value};"
                  ></button>
                `).join("")}
              </div>
              <div class="pt-2 border-t border-zinc-200 flex items-center justify-between gap-2">
                <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-700 cursor-pointer">
                  <input type="color" data-role="hilite-custom" value="${activeHiliteColor}" class="w-6 h-6 p-0 border border-zinc-300 rounded cursor-pointer bg-transparent" />
                  <span>Stabilo Kustom</span>
                </label>
                <span data-role="hilite-hex-label" class="font-mono text-[10.5px] text-zinc-500 uppercase">${activeHiliteColor}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="pt-1.5 border-t border-zinc-200 flex flex-wrap items-center gap-1">
          <div class="editor-tool-group">
            <button type="button" data-cmd="justifyLeft" class="editor-tool-btn" title="Rata Kiri" aria-label="Rata Kiri">${lucideIcon("alignLeft", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="justifyCenter" class="editor-tool-btn" title="Rata Tengah" aria-label="Rata Tengah">${lucideIcon("alignCenter", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="justifyRight" class="editor-tool-btn" title="Rata Kanan" aria-label="Rata Kanan">${lucideIcon("alignRight", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="justifyFull" class="editor-tool-btn" title="Rata Kanan-Kiri" aria-label="Rata Kanan-Kiri">${lucideIcon("alignJustify", "w-3.5 h-3.5")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-cmd="insertUnorderedList" class="editor-tool-btn" title="Daftar Poin" aria-label="Daftar Poin">${lucideIcon("listUl", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="insertOrderedList" class="editor-tool-btn" title="Daftar Bernomor" aria-label="Daftar Bernomor">${lucideIcon("listOl", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="outdent" class="editor-tool-btn" title="Kurangi Indentasi" aria-label="Kurangi Indentasi">${lucideIcon("outdent", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="indent" class="editor-tool-btn" title="Tambah Indentasi" aria-label="Tambah Indentasi">${lucideIcon("indent", "w-3.5 h-3.5")}</button>
            <button type="button" data-action="toggle-first-indent" class="editor-tool-btn" title="Indentasi Baris Pertama Paragraf" aria-label="Indentasi Paragraf">${lucideIcon("pilcrow", "w-3.5 h-3.5")}</button>
            <button type="button" data-action="quote" class="editor-tool-btn" title="Kutipan" aria-label="Kutipan">${lucideIcon("quote", "w-3.5 h-3.5")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-panel-toggle="image-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-medium" title="Sisipkan Foto Dokumentasi" aria-label="Sisipkan Foto">${lucideIcon("image", "w-3.5 h-3.5")}<span class="hidden sm:inline">Foto</span></button>
            <button type="button" data-panel-toggle="table-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-medium" title="Sisipkan / Atur Tabel Data" aria-label="Tabel Data">${lucideIcon("table", "w-3.5 h-3.5")}<span class="hidden sm:inline">Tabel</span></button>
            <button type="button" data-panel-toggle="callout-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-medium" title="Sisipkan Kotak Info" aria-label="Kotak Info">${lucideIcon("info", "w-3.5 h-3.5")}<span class="hidden md:inline">Kotak Info</span></button>
            <button type="button" data-action="toggle-link" class="editor-tool-btn" title="Sisipkan / Sunting Tautan" aria-label="Tautan">${lucideIcon("link", "w-3.5 h-3.5")}</button>
            <button type="button" data-cmd="insertHorizontalRule" class="editor-tool-btn" title="Garis Pemisah" aria-label="Garis Pemisah">${lucideIcon("hr", "w-3.5 h-3.5")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-panel-toggle="dewan-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-medium" title="Sisipkan Nama Anggota DPRD dari Database" aria-label="Nama Dewan">${lucideIcon("users", "w-3.5 h-3.5")}<span class="hidden sm:inline">Nama Dewan</span></button>
            <button type="button" data-panel-toggle="template-bar" class="editor-tool-btn gap-1 px-2 text-[11.5px] font-medium" title="Sisipkan Kerangka Berita" aria-label="Template">${lucideIcon("fileText", "w-3.5 h-3.5")}<span class="hidden md:inline">Template</span></button>
            <button type="button" data-panel-toggle="symbol-bar" class="editor-tool-btn" title="Simbol & Dateline" aria-label="Simbol">${lucideIcon("omega", "w-3.5 h-3.5")}</button>
            <button type="button" data-panel-toggle="find-bar" class="editor-tool-btn" title="Cari & Ganti (Ctrl+H)" aria-label="Cari dan Ganti">${lucideIcon("search", "w-3.5 h-3.5")}</button>
          </div>

          <span class="editor-tool-sep" aria-hidden="true"></span>

          <div class="editor-tool-group">
            <button type="button" data-cmd="removeFormat" class="editor-tool-btn" title="Hapus Format Teks" aria-label="Hapus Format">${lucideIcon("eraser", "w-3.5 h-3.5")}</button>
            <button type="button" data-action="copy-plain" class="editor-tool-btn" title="Salin Teks Polos" aria-label="Salin Naskah">${lucideIcon("copy", "w-3.5 h-3.5")}</button>
            <button type="button" data-action="toggle-source" class="editor-tool-btn" title="Lihat / Edit Kode HTML" aria-label="Kode HTML">${lucideIcon("code", "w-3.5 h-3.5")}</button>
          </div>

          <div class="editor-tool-group ml-auto">
            <button type="button" data-action="toggle-focus" class="editor-tool-btn gap-1.5 px-2 text-xs font-medium" title="Mode Fokus (Esc untuk keluar)" aria-label="Mode Fokus">
              <span data-role="focus-icon">${lucideIcon("maximize", "w-3.5 h-3.5")}</span>
              <span data-role="focus-label" class="hidden sm:inline">Fokus</span>
            </button>
          </div>
        </div>
      </div>

      <div data-role="link-bar" data-resource-bar class="hidden bg-zinc-50 border-b border-zinc-200 px-3 py-2 flex flex-wrap items-center gap-2">
        <input type="url" data-role="link-input" placeholder="https://dprd.brebeskab.go.id/..." class="field-input flex-1 min-w-0 w-full sm:w-auto h-8 min-h-0 text-xs" />
        <button type="button" data-action="apply-link" class="btn-primary h-8 min-h-0 px-3 text-xs">Pasang</button>
        <button type="button" data-action="unlink" class="hidden btn-ghost h-8 min-h-0 px-2.5 text-xs text-red-600 hover:bg-red-50">Hapus Tautan</button>
        <button type="button" data-action="cancel-link" class="btn-secondary h-8 min-h-0 px-2.5 text-xs">Batal</button>
        <span data-role="link-error" class="w-full text-xs text-red-600 hidden"></span>
      </div>

      <div data-role="image-bar" data-resource-bar class="hidden bg-zinc-50 border-b border-zinc-200 px-3 py-2.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-semibold text-zinc-900">Sisipkan Foto dalam Naskah</span>
          <div class="flex items-center gap-2">
            <input type="file" data-role="inline-img-file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" class="hidden" />
            <button type="button" data-action="upload-inline-img" class="btn-primary h-8 min-h-0 px-3 text-xs">Unggah Foto</button>
            <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs">Tutup</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <input type="url" data-role="inline-img-url" placeholder="Atau tautan https://..." class="field-input h-8 min-h-0 text-xs sm:col-span-2" />
          <input type="text" data-role="inline-img-caption" maxlength="250" placeholder="Keterangan foto..." class="field-input h-8 min-h-0 text-xs sm:col-span-2" />
          <select data-role="inline-img-size" aria-label="Ukuran foto" class="field-input h-8 min-h-0 text-xs">
            <option value="full" selected>Ukuran: Lebar Penuh</option>
            <option value="lg">Ukuran: Besar (660px)</option>
            <option value="md">Ukuran: Sedang (520px)</option>
            <option value="sm">Ukuran: Kecil (360px)</option>
          </select>
          <select data-role="inline-img-align" aria-label="Posisi foto" class="field-input h-8 min-h-0 text-xs">
            <option value="center" selected>Posisi: Tengah</option>
            <option value="left">Posisi: Kiri</option>
            <option value="right">Posisi: Kanan</option>
          </select>
          <div class="sm:col-span-2 flex items-center justify-end gap-2">
            <button type="button" data-action="insert-inline-img" class="btn-secondary h-8 min-h-0 px-3 text-xs">Sisipkan ke Naskah</button>
          </div>
        </div>
        <div data-role="inline-img-status" class="text-xs text-zinc-500">JPG, PNG, WebP, atau HEIC (otomatis ke WebP) atau tautan HTTPS.</div>
      </div>

      <div data-role="table-bar" data-resource-bar class="hidden bg-zinc-50 border-b border-zinc-200 px-3 py-2.5 space-y-2">
        <div class="flex flex-wrap items-center gap-2.5">
          <span class="text-xs font-semibold text-zinc-900">Buat Tabel:</span>
          <label class="inline-flex items-center gap-1.5 text-xs text-zinc-700">
            <span>Baris</span>
            <input type="number" data-role="tbl-rows" min="2" max="15" value="3" class="field-input h-8 min-h-0 w-16 text-xs text-center tabular-nums" />
          </label>
          <label class="inline-flex items-center gap-1.5 text-xs text-zinc-700">
            <span>Kolom</span>
            <input type="number" data-role="tbl-cols" min="2" max="8" value="3" class="field-input h-8 min-h-0 w-16 text-xs text-center tabular-nums" />
          </label>
          <label class="inline-flex items-center gap-1.5 text-xs text-zinc-700 cursor-pointer">
            <input type="checkbox" data-role="tbl-header" checked class="rounded border-zinc-300 text-zinc-900" />
            <span>Baris Judul</span>
          </label>
          <button type="button" data-action="insert-table" class="btn-primary h-8 min-h-0 px-3 text-xs">Sisipkan</button>
          <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs ml-auto">Tutup</button>
        </div>
        <div class="pt-2 border-t border-zinc-200 flex flex-wrap items-center gap-1.5 text-xs">
          <span class="text-zinc-500 mr-1">Edit tabel aktif:</span>
          <button type="button" data-tbl-op="add-row" class="btn-secondary h-7 min-h-0 px-2 text-[11px]">+ Baris</button>
          <button type="button" data-tbl-op="del-row" class="btn-secondary h-7 min-h-0 px-2 text-[11px]">- Baris</button>
          <button type="button" data-tbl-op="add-col" class="btn-secondary h-7 min-h-0 px-2 text-[11px]">+ Kolom</button>
          <button type="button" data-tbl-op="del-col" class="btn-secondary h-7 min-h-0 px-2 text-[11px]">- Kolom</button>
          <button type="button" data-tbl-op="del-table" class="btn-ghost h-7 min-h-0 px-2 text-[11px] text-red-600 hover:bg-red-50">Hapus Tabel</button>
        </div>
      </div>

      <div data-role="callout-bar" data-resource-bar class="hidden bg-zinc-50 border-b border-zinc-200 px-3 py-2.5 flex flex-wrap items-center gap-2">
        <span class="text-xs font-semibold text-zinc-900">Jenis Kotak:</span>
        <button type="button" data-insert-callout="info" class="btn-secondary h-8 min-h-0 px-3 text-xs gap-2"><span class="w-2 h-2 rounded-full bg-zinc-900 shrink-0" aria-hidden="true"></span><span>Info Resmi</span></button>
        <button type="button" data-insert-callout="fact" class="btn-secondary h-8 min-h-0 px-3 text-xs gap-2"><span class="w-2 h-2 rounded-full bg-[#0F2942] shrink-0" aria-hidden="true"></span><span>Fakta &amp; Angka</span></button>
        <button type="button" data-insert-callout="quote" class="btn-secondary h-8 min-h-0 px-3 text-xs gap-2"><span class="w-2 h-2 rounded-full bg-red-700 shrink-0" aria-hidden="true"></span><span>Sorotan Pernyataan</span></button>
        <button type="button" data-insert-callout="note" class="btn-secondary h-8 min-h-0 px-3 text-xs gap-2"><span class="w-2 h-2 rounded-full bg-amber-600 shrink-0" aria-hidden="true"></span><span>Catatan Redaksi</span></button>
        <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs ml-auto">Tutup</button>
      </div>

      <div data-role="dewan-bar" data-resource-bar class="hidden bg-zinc-50 border-b border-zinc-200 px-3 py-2.5 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <input type="search" data-role="dewan-search" placeholder="Cari nama anggota/pimpinan DPRD, komisi, atau fraksi..." class="field-input h-8 min-h-0 text-xs flex-1 min-w-0 w-full sm:w-auto" />
          <label class="inline-flex items-center gap-1.5 text-xs text-zinc-700 cursor-pointer shrink-0">
            <input type="checkbox" data-role="dewan-with-role" checked class="rounded border-zinc-300 text-zinc-900" />
            <span>Sertakan Jabatan</span>
          </label>
          <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs">Tutup</button>
        </div>
        <div data-role="dewan-results" class="flex flex-wrap gap-1.5 max-h-[120px] overflow-y-auto overscroll-contain"></div>
      </div>

      <div data-role="template-bar" data-resource-bar class="hidden bg-zinc-50 border-b border-zinc-200 px-3 py-2.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-semibold text-zinc-900">Kerangka Berita Standar DPRD:</span>
          <button type="button" data-close-bars class="btn-ghost h-7 min-h-0 px-2 text-xs">Tutup</button>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          ${NEWS_TEMPLATES.map((tpl) => `<button type="button" data-insert-tpl="${tpl.id}" class="btn-secondary h-8 min-h-0 px-3 text-xs">${tpl.label}</button>`).join("")}
        </div>
      </div>

      <div data-role="symbol-bar" data-resource-bar class="hidden bg-zinc-50 border-b border-zinc-200 px-3 py-2 flex flex-wrap items-center gap-1.5">
        <span class="text-xs font-semibold text-zinc-900 mr-1">Simbol &amp; Dateline:</span>
        ${SPECIAL_SYMBOLS.map((s, idx) => `<button type="button" data-insert-sym="${idx}" title="${s.title}" class="px-2 py-1 rounded border border-zinc-200 bg-white hover:border-zinc-900 hover:text-zinc-950 text-xs font-medium text-zinc-800">${s.label}</button>`).join("")}
        <button type="button" data-close-bars class="btn-ghost h-7 min-h-0 px-2 text-xs ml-auto">Tutup</button>
      </div>

      <div data-role="find-bar" data-resource-bar class="hidden bg-zinc-50 border-b border-zinc-200 px-3 py-2.5 flex flex-wrap items-center gap-2">
        <input type="text" data-role="find-query" placeholder="Cari kata..." class="field-input h-8 min-h-0 text-xs w-full sm:w-44" />
        <input type="text" data-role="replace-query" placeholder="Ganti dengan..." class="field-input h-8 min-h-0 text-xs w-full sm:w-44" />
        <button type="button" data-action="replace-one" class="btn-secondary h-8 min-h-0 px-2.5 text-xs">Ganti Satu</button>
        <button type="button" data-action="replace-all" class="btn-primary h-8 min-h-0 px-2.5 text-xs">Ganti Semua</button>
        <span data-role="find-status" class="text-xs text-zinc-600 tabular-nums"></span>
        <button type="button" data-close-bars class="btn-ghost h-8 min-h-0 px-2 text-xs ml-auto">Tutup</button>
      </div>

      <div data-role="sheet-wrap" class="bg-zinc-100/80 p-3 sm:p-6 overflow-x-hidden min-w-0 flex-1">
        <div
          data-role="canvas"
          contenteditable="true"
          role="textbox"
          aria-multiline="true"
          aria-label="Isi naskah berita"
          data-placeholder="${placeholder.replace(/"/g, "&quot;")}"
          class="editor-page article-prose mx-auto bg-white border border-zinc-200 shadow-panel rounded-md min-h-[340px] sm:min-h-[460px] px-3.5 sm:px-10 py-5 sm:py-9 focus:outline-none focus:border-zinc-400"
        ></div>
        <textarea
          data-role="source-textarea"
          aria-label="Kode HTML Naskah"
          spellcheck="false"
          class="hidden mx-auto w-full max-w-[760px] min-h-[420px] rounded-md border border-zinc-300 bg-zinc-950 text-zinc-100 font-mono text-xs leading-relaxed p-4 focus:outline-none focus:border-zinc-500"
        ></textarea>
      </div>

      <div class="bg-zinc-50 border-t border-zinc-200 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 rounded-b-lg">
        <span data-role="format-readout" class="font-medium text-zinc-600">IBM Plex Sans &middot; 15px</span>
        <span data-role="stats-readout" class="tabular-nums font-mono">0 kata &middot; 0 karakter &middot; 1 mnt baca</span>
      </div>
    </div>
  `;
}
