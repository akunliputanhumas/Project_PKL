import {
  icon, esc, formatDateFull,
  renderCategoryBadge, renderPeliputStatusBadge,
  downloadCalendarIcs
} from "../utils.js";

export function createDetailView(ctx) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const flashButtonLabel = (...a) => ctx.flashButtonLabel(...a);
  const openScheduleFormPage = (...a) => ctx.openScheduleFormPage(...a);
  const openWhatsAppPage = (...a) => ctx.openWhatsAppPage(...a);
  const openDewanAttendance = (...a) => ctx.openDewanAttendance?.(...a);
  const activateAttendanceForItem = (...a) => ctx.activateAttendanceForItem?.(...a);
  const downloadMeetingPdfById = (...a) => ctx.downloadMeetingPdfById?.(...a);

  function openDetailPage(id) {
    if (!id) return;
    state.detail = {
      itemId: id,
      returnView: state.view && state.view !== "detail" && state.view !== "jadwal-form" && state.view !== "wa"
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
          <h1 class="text-lg font-bold text-slate-900">Data jadwal kegiatan tidak ditemukan</h1>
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

    const linked = store.findLinkedRapatForItem(item);
    const attSum = linked ? store.getAttendanceSummary(linked.id) : null;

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
              ${renderPeliputStatusBadge(item.peliputStatus)}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="detail-wa-btn" class="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors">
              ${icon("message", "w-3.5 h-3.5")}
              <span>Info WA</span>
            </button>
            <button type="button" id="detail-ics-btn" class="btn-secondary text-xs py-2 px-3 min-h-[36px]">
              ${icon("calendar", "w-3.5 h-3.5")}
              <span>Kalender (.ics)</span>
            </button>
            <button type="button" id="detail-edit-btn" class="btn-primary text-xs py-2 px-3.5 min-h-[36px]">
              ${icon("pencil", "w-3.5 h-3.5")}
              <span>Edit Jadwal</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <article class="lg:col-span-7 bg-white border border-slate-300 rounded-lg shadow-panel p-6 sm:p-8 space-y-5">
            <header class="pb-4 border-b border-slate-200">
              <h1 class="font-serif text-2xl sm:text-[28px] font-bold text-slate-950 leading-tight">${esc(item.judul)}</h1>
              <div class="mt-2.5 text-xs text-slate-600 tabular-nums">
                ${esc(formatDateFull(item.tanggal))}, ${esc(item.waktu)} WIB &middot; ${esc(item.lokasi)}
              </div>
            </header>

            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div>
                <dt class="text-slate-500 font-medium">Tim Peliput (PIC)</dt>
                <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(item.pic || "—")}</dd>
              </div>
              <div>
                <dt class="text-slate-500 font-medium">Kategori</dt>
                <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(item.kategori || "—")}</dd>
              </div>
              <div>
                <dt class="text-slate-500 font-medium">Dresscode / Pakaian</dt>
                <dd class="mt-1 text-sm font-semibold text-slate-900">${esc(item.dresscode || "—")}</dd>
              </div>
              <div>
                <dt class="text-slate-500 font-medium">Tampilan Publik</dt>
                <dd class="mt-1 text-sm font-semibold text-slate-900">${item.tampilPublik !== false ? "Tampil di Portal Publik" : "Khusus Internal"}</dd>
              </div>
            </dl>

            ${item.catatan ? `
              <div class="rounded-lg bg-slate-50 border border-slate-200 p-4">
                <h2 class="text-xs font-semibold text-slate-600 mb-1.5">Catatan Penugasan</h2>
                <p class="text-sm text-slate-800 leading-relaxed whitespace-pre-line">${esc(item.catatan)}</p>
              </div>
            ` : ""}
          </article>

          <aside class="lg:col-span-5 bg-white border border-slate-300 rounded-lg shadow-panel p-5 sm:p-6 space-y-4">
            <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <h2 class="text-sm font-bold text-slate-900">Daftar Hadir Anggota DPRD</h2>
              ${linked ? `<span class="px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">Terhubung</span>` : `<span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">Belum Aktif</span>`}
            </div>

            ${linked ? `
              <div class="grid grid-cols-2 gap-2.5 text-center">
                <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div class="text-xs text-slate-500">Hadir (Kuorum)</div>
                  <div class="mt-1 text-xl font-bold text-emerald-700 tabular-nums">${attSum.hadir}/${attSum.total} <span class="text-xs font-medium">(${attSum.quorumPct}%)</span></div>
                </div>
                <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div class="text-xs text-slate-500">Izin / Sakit / Belum</div>
                  <div class="mt-1 text-xl font-bold text-slate-800 tabular-nums">${attSum.izin + attSum.sakit} / ${attSum.belumHadir}</div>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 pt-1">
                <button type="button" id="detail-open-attendance" class="btn-primary text-xs flex-1">
                  ${icon("userCheck", "w-3.5 h-3.5")}
                  <span>Kelola Daftar Hadir</span>
                </button>
                <button type="button" id="detail-download-pdf" class="btn-secondary text-xs">
                  ${icon("fileText", "w-3.5 h-3.5")}
                  <span>Unduh PDF</span>
                </button>
              </div>
            ` : `
              <p class="text-xs text-slate-600 leading-relaxed">
                Agenda ini belum memiliki daftar hadir dewan. Aktifkan untuk mencatat kehadiran 50 anggota DPRD dan mengunduh PDF daftar hadir per agenda.
              </p>
              <button type="button" id="detail-activate-attendance" class="btn-primary text-xs w-full">
                ${icon("userPlus", "w-4 h-4")}
                <span>Aktifkan Daftar Hadir Dewan</span>
              </button>
            `}
          </aside>
        </div>
      </div>
    `;

    dom.main.querySelector("#detail-back-btn")?.addEventListener("click", () => navigate(state.detail.returnView || "jadwal"));
    dom.main.querySelector("#detail-wa-btn")?.addEventListener("click", () => openWhatsAppPage(item.id));
    dom.main.querySelector("#detail-edit-btn")?.addEventListener("click", () => openScheduleFormPage(item.id));
    dom.main.querySelector("#detail-ics-btn")?.addEventListener("click", (ev) => {
      if (downloadCalendarIcs(item)) flashButtonLabel(ev.currentTarget, "Tersimpan");
    });
    dom.main.querySelector("#detail-open-attendance")?.addEventListener("click", () => {
      if (linked) openDewanAttendance(linked.id);
    });
    dom.main.querySelector("#detail-download-pdf")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      if (!linked || btn.disabled) return;
      btn.disabled = true;
      try {
        if (await downloadMeetingPdfById(linked.id)) flashButtonLabel(btn, "PDF Terunduh");
      } finally {
        btn.disabled = false;
      }
    });
    dom.main.querySelector("#detail-activate-attendance")?.addEventListener("click", () => {
      activateAttendanceForItem(item.id, { openAfter: true });
    });
  }

  return { openDetailPage, renderDetailPageView };
}
