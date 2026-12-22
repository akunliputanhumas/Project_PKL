import { sanitizeRichHtml } from "../editor.js";
import {
  icon, esc, safeUrl, formatDateFull, formatPublishedDate,
  renderCategoryBadge, renderStageBadge, renderPeliputStatusBadge,
  buildPublicArticleUrl, downloadCalendarIcs, renderInfoHint
} from "../utils.js";
import { validateOnlineForAction } from "../validation.js";
import { CONSTANTS } from "../store.js";

const { STAGES } = CONSTANTS;

export function createDetailView(ctx) {
  const { store, state, dom, DEFAULT_CREST_SVG } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const openNewsComposer = (...a) => ctx.openNewsComposer(...a);
  const handleMoveItemStage = (...a) => ctx.handleMoveItemStage(...a);
  const copyPublicArticleLink = (...a) => ctx.copyPublicArticleLink(...a);
  const openScheduleFormPage = (...a) => ctx.openScheduleFormPage(...a);
  const openWhatsAppPage = (...a) => ctx.openWhatsAppPage(...a);

  function openDetailPage(id) {
    if (!id) return;
    state.detail = {
      itemId: id,
      returnView: state.view && state.view !== "detail" && state.view !== "jadwal-form" && state.view !== "wa" && state.view !== "editor"
        ? state.view
        : (state.detail.returnView || "jadwal")
    };
    navigate("detail");
  }

  function renderDetailPageView() {
    const item = state.detail.itemId ? store.getById(state.detail.itemId) : null;
    if (!item) {
      dom.main.innerHTML = `
        <div class="max-w-2xl mx-auto bg-white border border-slate-300 rounded-lg shadow-panel p-8 text-center space-y-3">
          <h1 class="text-lg font-bold text-slate-900">Data kegiatan atau berita tidak ditemukan</h1>
          <div>
            <button type="button" id="detail-missing-back" class="btn-primary">Kembali</button>
          </div>
        </div>
      `;
      dom.main.querySelector("#detail-missing-back")?.addEventListener("click", () => {
        navigate(state.detail.returnView || "jadwal");
      });
      return;
    }

    const canAdvance = item.status !== "Publikasi";
    const nextStage = canAdvance ? STAGES[STAGES.indexOf(item.status) + 1] : null;
    const thumbUrl = safeUrl(item.thumbnailUrl || "");
    const cleanBodyHtml = item.isiBeritaHtml ? sanitizeRichHtml(item.isiBeritaHtml) : "";

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="detail-back-btn" class="btn-secondary text-xs py-1.5 px-3 min-h-[36px] shrink-0">
              ${icon("arrowLeft", "w-4 h-4")}
              <span>Kembali</span>
            </button>
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              ${renderCategoryBadge(item.kategori)}
              ${renderStageBadge(item.status)}
              ${item.status === "Terjadwal" ? renderPeliputStatusBadge(item.peliputStatus) : ""}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${item.status === "Terjadwal" ? `
              <button type="button" id="detail-wa-btn" class="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors">
                ${icon("message", "w-3.5 h-3.5")}
                <span>Info WA</span>
              </button>
            ` : ""}
            <button type="button" id="detail-edit-btn" class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
              ${icon("pencil", "w-3.5 h-3.5")}
              <span>Edit Jadwal</span>
            </button>
            <button type="button" id="detail-composer-btn" class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
              ${icon("edit", "w-3.5 h-3.5")}
              <span>${item.status === "Publikasi" ? "Sunting Berita" : "Tulis Berita"}</span>
            </button>
            ${canAdvance ? `
              <button type="button" id="detail-advance-btn" class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
                <span>Pratinjau &amp; Publish</span>
                ${icon("arrowRight", "w-3.5 h-3.5")}
              </button>
            ` : `
              <button type="button" id="detail-copy-link-btn" data-tip="Salin tautan artikel di Portal Publik untuk dibagikan." class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
                ${icon("link", "w-3.5 h-3.5")}
                <span>Salin Link Publik</span>
              </button>
              <button type="button" id="detail-unpublish-btn" data-tip="Tarik berita dari Portal Publik dan kembalikan ke tahap Terjadwal." class="btn-ghost text-xs py-2 px-2.5 text-amber-800 hover:bg-amber-50">
                Tarik ke Terjadwal
              </button>
              <button type="button" id="detail-preview-btn" class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
                <span>Pratinjau</span>
              </button>
            `}
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <article class="lg:col-span-8 bg-white border border-slate-300 rounded-lg shadow-panel p-6 sm:p-8 space-y-6">
            <header class="pb-4 border-b border-slate-200">
              <h1 class="font-serif text-2xl sm:text-[30px] font-bold text-slate-950 leading-tight tracking-[-0.015em]">${esc(item.judul)}</h1>
              ${item.subJudul ? `<p class="mt-2 text-sm text-slate-600 leading-relaxed">${esc(item.subJudul)}</p>` : ""}
              <div class="mt-3 text-xs text-slate-500 tabular-nums">
                ${esc(formatDateFull(item.tanggal))}, ${esc(item.waktu)} WIB &middot; ${esc(item.lokasi)}
              </div>
            </header>

            ${thumbUrl ? `
              <figure class="space-y-2">
                <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="block w-full rounded-[2px] border border-slate-200/80 bg-slate-50 overflow-hidden hover:border-slate-300 transition-colors" title="Buka foto ukuran penuh di tab baru">
                  <img src="${esc(thumbUrl)}" alt="${esc(item.judul)}" class="w-full max-h-[440px] object-contain mx-auto" />
                </a>
                <figcaption class="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500">
                  <span>${esc(item.thumbnailCaption || "")}</span>
                  <div class="flex items-center gap-3 shrink-0">
                    <button type="button" id="detail-download-photo" class="inline-flex items-center gap-1 text-parliament-900 font-semibold hover:underline">
                      ${icon("download", "w-3.5 h-3.5")}
                      <span>Unduh Foto</span>
                    </button>
                    <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-slate-600 font-medium hover:text-parliament-900 hover:underline">
                      Lihat Penuh
                      ${icon("externalLink", "w-3.5 h-3.5")}
                    </a>
                  </div>
                </figcaption>
              </figure>
            ` : ""}

            ${cleanBodyHtml ? `
              <div class="article-prose">
                ${cleanBodyHtml}
              </div>
            ` : item.ringkasan || item.catatan ? `
              <div class="rounded-lg bg-slate-50 border border-slate-200 p-4">
                <h2 class="text-xs font-semibold text-slate-600 mb-1.5">${item.ringkasan ? "Ringkasan Berita" : "Catatan Penugasan"}</h2>
                <p class="text-sm text-slate-800 leading-relaxed">${esc(item.ringkasan || item.catatan)}</p>
              </div>
            ` : ""}

            ${item.penulis || item.editor || item.publisher || item.status === "Publikasi" ? `
              <footer class="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>Penulis: <strong class="font-semibold text-slate-800">${esc(item.penulis || item.pic || "—")}</strong></span>
                  <span>Editor: <strong class="font-semibold text-slate-800">${esc(item.editor || "—")}</strong></span>
                </div>
                <div>${esc(item.publisher || "Humas Sekretariat DPRD Kabupaten Brebes")}</div>
              </footer>
            ` : ""}
          </article>

          <aside class="lg:col-span-4 space-y-4">
            <div class="bg-white border border-slate-300 rounded-lg shadow-panel p-5">
              <h2 class="text-sm font-bold text-slate-900 pb-3 border-b border-slate-200">Informasi Kegiatan</h2>
              <dl class="mt-3.5 space-y-3 text-sm">
                <div>
                  <dt class="text-xs font-medium text-slate-500">Hari &amp; Tanggal</dt>
                  <dd class="mt-0.5 font-semibold text-slate-900 tabular-nums">${esc(formatDateFull(item.tanggal))}</dd>
                </div>
                <div>
                  <dt class="text-xs font-medium text-slate-500">Waktu Pelaksanaan</dt>
                  <dd class="mt-0.5 font-semibold text-slate-900 tabular-nums">${esc(item.waktu)} WIB</dd>
                </div>
                <div>
                  <dt class="text-xs font-medium text-slate-500">Lokasi</dt>
                  <dd class="mt-0.5 font-medium text-slate-800">${esc(item.lokasi)}</dd>
                </div>
                <div>
                  <dt class="text-xs font-medium text-slate-500">Tim Peliput (PIC)</dt>
                  <dd class="mt-0.5 font-medium text-slate-800">${esc(item.pic || "—")}</dd>
                </div>
                ${item.dresscode ? `
                  <div class="pt-2.5 border-t border-slate-200">
                    <dt class="text-xs font-medium text-slate-500">Dresscode / Pakaian</dt>
                    <dd class="mt-1 inline-flex items-center gap-1.5 font-semibold text-parliament-900">
                      ${icon("shirt", "w-4 h-4 text-parliament-700")}
                      <span>${esc(item.dresscode)}</span>
                    </dd>
                  </div>
                ` : ""}
                ${item.publishedAt ? `
                  <div class="pt-2.5 border-t border-slate-200">
                    <dt class="text-xs font-medium text-emerald-700">Terpublikasi pada</dt>
                    <dd class="mt-0.5 font-semibold text-emerald-900 tabular-nums">${esc(formatPublishedDate(item.publishedAt))}</dd>
                  </div>
                ` : ""}
                <div class="pt-3 border-t border-slate-200">
                  <button type="button" id="detail-download-ics-btn" data-tip="Unduh berkas kalender (.ics) agar jadwal ini bisa ditambahkan ke Google Calendar atau Outlook." class="w-full btn-secondary text-xs py-2 justify-center">
                    ${icon("calendar", "w-3.5 h-3.5")}
                    <span>Simpan ke Kalender (.ics)</span>
                  </button>
                </div>
              </dl>
            </div>

            ${item.status === "Terjadwal" ? `
              <div class="bg-white border border-slate-300 rounded-lg shadow-panel p-5 space-y-3">
                <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                  <div class="flex items-center gap-1.5">
                    <h2 class="text-sm font-bold text-slate-900">Konfirmasi Peliput</h2>
                    ${renderInfoHint("Status kesiapan petugas liputan. Terisi otomatis saat peliput membalas pesan WA (SIAP/OTW/SELESAI/KENDALA), atau bisa diubah manual.", "Apa itu Konfirmasi Peliput")}
                  </div>
                  ${item.peliputStatus
                    ? renderPeliputStatusBadge(item.peliputStatus)
                    : `<span class="text-[11px] font-medium text-slate-500">Menunggu balasan</span>`}
                </div>
                <p class="text-xs text-slate-600 leading-relaxed">
                  Diperbarui otomatis saat peliput membalas <strong>SIAP</strong>, <strong>OTW</strong>, <strong>SELESAI</strong>, atau <strong>KENDALA</strong> via WhatsApp, atau ubah manual:
                </p>
                <div class="flex flex-wrap gap-1.5">
                  ${["", "SIAP", "OTW", "SELESAI", "KENDALA"].map((st) => {
                    const active = String(item.peliputStatus || "").toUpperCase() === st;
                    const label = st || "Menunggu";
                    return `
                      <button type="button" data-set-peliput-status="${esc(st)}" class="px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${active ? "bg-zinc-900 text-white border-zinc-900" : "bg-white text-slate-700 border-slate-300 hover:border-zinc-900"}">
                        ${esc(label)}
                      </button>
                    `;
                  }).join("")}
                </div>
                ${item.peliputStatusAt ? `<div class="text-[11px] text-slate-500 tabular-nums">Pembaruan terakhir: ${esc(formatPublishedDate(item.peliputStatusAt))}</div>` : ""}
                ${item.peliputStatusNote ? `<div class="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950">Catatan peliput: ${esc(item.peliputStatusNote)}</div>` : ""}
              </div>
            ` : ""}
          </aside>
        </div>
      </div>
    `;

    dom.main.querySelector("#detail-back-btn")?.addEventListener("click", () => {
      navigate(state.detail.returnView || "jadwal");
    });
    dom.main.querySelector("#detail-copy-link-btn")?.addEventListener("click", (e) => copyPublicArticleLink(item.id, e.currentTarget));
    dom.main.querySelector("#detail-download-photo")?.addEventListener("click", async (e) => {
      if (!thumbUrl) return;
      const btn = e.currentTarget;
      const offlineErr = validateOnlineForAction("mengunduh foto");
      if (offlineErr) {
        setInlineNotice(offlineErr, { tone: "warning", autoHideMs: 4000 });
        return;
      }
      btn.disabled = true;
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 20000) : null;
      try {
        const res = await fetch(thumbUrl, { mode: "cors", cache: "no-store", ...(controller ? { signal: controller.signal } : {}) });
        if (res.ok) {
          const blob = await res.blob();
          if (blob && blob.size > 0 && (!blob.type || blob.type.startsWith("image/"))) {
            const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
            const dlUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = dlUrl;
            a.download = `foto-${item.id || "berita-dprd"}.${ext}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
            flashButtonLabel(btn, "Terunduh");
            return;
          }
        }
        window.open(thumbUrl, "_blank", "noopener,noreferrer");
      } catch {
        window.open(thumbUrl, "_blank", "noopener,noreferrer");
      } finally {
        if (timer) clearTimeout(timer);
        btn.disabled = false;
      }
    });
    dom.main.querySelector("#detail-wa-btn")?.addEventListener("click", () => openWhatsAppPage(item.id));
    dom.main.querySelector("#detail-download-ics-btn")?.addEventListener("click", (e) => {
      if (downloadCalendarIcs(item)) {
        flashButtonLabel(e.currentTarget, "Tersimpan (.ics)");
        setInlineNotice(`Agenda "${item.judul}" berhasil diunduh ke format kalender (.ics).`, { tone: "success", autoHideMs: 3000 });
      }
    });
    dom.main.querySelector("#detail-edit-btn")?.addEventListener("click", () => openScheduleFormPage(item.id));
    dom.main.querySelector("#detail-composer-btn")?.addEventListener("click", () => {
      openNewsComposer(item.id);
    });
    dom.main.querySelector("#detail-preview-btn")?.addEventListener("click", () => {
      openNewsComposer(item.id, { startInPreview: true });
    });
    dom.main.querySelector("#detail-unpublish-btn")?.addEventListener("click", () => {
      store.moveStage(item.id, "Terjadwal");
      setInlineNotice(`"${item.judul}" ditarik dari Portal Publik dan dikembalikan ke tahap Terjadwal.`, { tone: "info", autoHideMs: 3400 });
    });
    dom.main.querySelector("#detail-advance-btn")?.addEventListener("click", () => {
      handleMoveItemStage(item.id, nextStage);
    });
    dom.main.querySelectorAll("[data-set-peliput-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextSt = btn.getAttribute("data-set-peliput-status") || "";
        store.setPeliputStatus(item.id, nextSt);
        setInlineNotice(`Konfirmasi peliput diperbarui menjadi "${nextSt || "Menunggu"}".`, { tone: "success", autoHideMs: 2800 });
        preserveScroll(() => renderDetailPageView());
      });
    });
  }

  return { openDetailPage, renderDetailPageView };
}
