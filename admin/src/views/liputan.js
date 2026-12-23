import { renderNewsComposerPage } from "../news-composer.js";
import { filterAndRankByQuery } from "../fuzzy.js";
import {
  CATEGORY_PALETTE,
  STAGE_STYLES,
  ABSENSI_BADGE_STYLES,
  getCategoryStyle,
  icon,
  esc,
  safeUrl,
  DAYS_ID,
  MONTHS_ID,
  MONTHS_SHORT_ID,
  parseISODate,
  formatDateFull,
  formatDateShort,
  formatPublishedDate,
  formatWeekRange,
  formatMonthKey,
  formatCheckInTime,
  getAvailableMonths,
  renderCategoryBadge,
  renderStageBadge,
  renderPeliputStatusBadge,
  renderInfoHint,
  ensureValidCategoryFilter,
  paginateRows,
  renderPaginationFooter,
  getInitials,
  computeInitials,
  normalizeIndoPhone,
  buildWhatsAppMessage,
  buildPublicArticleUrl,
  copyTextToClipboard,
  findScheduleConflicts
} from "../utils.js";
import {
  bindLiveErrorClear,
  clearFormErrors,
  setFieldError,
  applyValidationErrors,
  validateEmail,
  validatePassword,
  validateMeaningfulText,
  validateDateISO,
  validateTime24h,
  validateOptionalUrl,
  validateOptionalIndoPhone,
  validatePhotoFile
} from "../validation.js";
import { CONSTANTS } from "../store.js";
import {
  getGowaConfig,
  isGowaReady,
  getWaProviderLabel,
  sendGowaText,
  buildDailyScheduleDigest
} from "../gowa.js";

const { STAGES, toISODate, getMondayOfWeek, addDays } = CONSTANTS;

export function createLiputanViews(ctx) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const requestLeaveForm = (...a) => ctx.requestLeaveForm(...a);
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const bindCommonItemButtons = (...a) => ctx.bindCommonItemButtons(...a);
  const openDetailPage = (...a) => ctx.openDetailPage(...a);
  const openScheduleFormPage = (...a) => ctx.openScheduleFormPage(...a);
  const openWhatsAppPage = (...a) => ctx.openWhatsAppPage(...a);
  const openRapatFormPage = (...a) => ctx.openRapatFormPage(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildJadwalSuggestions = (...a) => ctx.buildJadwalSuggestions(...a);
  const renderArsipBodyOnly = (...a) => ctx.renderArsipBodyOnly(...a);

  function renderDashboard() {
    const items = store.getItems();
    const stats = store.getStats();
    const today = new Date();
    const todayISO = toISODate(today);
    const currentMonday = addDays(getMondayOfWeek(today), state.weekOffset * 7);

    const days = Array.from({ length: 7 }, (_, i) => {
      const dateObj = addDays(currentMonday, i);
      const iso = toISODate(dateObj);
      const dayItems = items
        .filter((it) => it.tanggal === iso)
        .sort((a, b) => (a.waktu || "").localeCompare(b.waktu || ""));
      return {
        name: DAYS_ID[dateObj.getDay()],
        dayNumber: dateObj.getDate(),
        monthShort: MONTHS_SHORT_ID[dateObj.getMonth()],
        iso,
        isToday: iso === todayISO,
        items: dayItems
      };
    });

    const weekCategories = [];
    const seenWeekCat = new Set();
    days.forEach((d) => d.items.forEach((it) => {
      const key = it.kategori.toLowerCase();
      if (!seenWeekCat.has(key)) {
        seenWeekCat.add(key);
        weekCategories.push(it.kategori);
      }
    }));
    const legendCategories = weekCategories.length > 0
      ? weekCategories.slice(0, 5)
      : store.getCategories().slice(0, 5);

    const recentPipeline = [...items]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5);

    dom.main.innerHTML = `
      <div class="space-y-6">
        <!-- Page Title Bar -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
            <p class="mt-0.5 text-[13px] text-slate-500">${esc(formatDateFull(todayISO))}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" id="dash-write-news-btn" class="btn-secondary">
              ${icon("edit", "w-4 h-4")}
              <span>Tulis Berita</span>
            </button>
            <button type="button" id="dash-add-btn" class="btn-primary">
              ${icon("plus", "w-4 h-4")}
              <span>Tambah Jadwal</span>
            </button>
          </div>
        </div>

        <section aria-label="Statistik Operasional" class="border border-slate-200 rounded-lg overflow-hidden bg-white">
          <div class="grid grid-cols-2 xl:grid-cols-4" data-motion-stagger>
            <button type="button" data-kpi-nav="jadwal" data-kpi-status="Terjadwal" data-tip="Klik untuk melihat seluruh agenda liputan yang masih menunggu publikasi berita." class="px-5 py-4 text-left hover:bg-slate-50 transition-colors border-b border-r xl:border-b-0 border-slate-200">
              <div class="text-xs font-medium text-slate-500">Terjadwal</div>
              <div class="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-slate-900 tabular-nums" data-motion-count="${stats.terjadwal}">${stats.terjadwal}</div>
              <p class="mt-1.5 text-xs text-slate-500">Menunggu publikasi berita</p>
            </button>

            <button type="button" data-kpi-nav="arsip" data-tip="Klik untuk mengelola berita yang sudah tayang di Portal Publik." class="px-5 py-4 text-left hover:bg-slate-50 transition-colors border-b xl:border-b-0 xl:border-r border-slate-200">
              <div class="text-xs font-medium text-slate-500">Berita Terbit</div>
              <div class="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-slate-900 tabular-nums" data-motion-count="${stats.publikasi}">${stats.publikasi}</div>
              <p class="mt-1.5 text-xs text-slate-500">Tayang di portal publik</p>
            </button>

            <button type="button" data-kpi-nav="produksi" data-tip="Klik untuk membuka papan Kanban Produksi Konten (Terjadwal → Publikasi)." class="px-5 py-4 text-left hover:bg-slate-50 transition-colors border-r border-slate-200">
              <div class="text-xs font-medium text-slate-500">Total Agenda</div>
              <div class="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-slate-900 tabular-nums" data-motion-count="${stats.total}">${stats.total}</div>
              <p class="mt-1.5 text-xs text-slate-500 tabular-nums">${stats.total > 0 ? Math.round((stats.publikasi / stats.total) * 100) : 0}% terpublikasi</p>
            </button>

            <button type="button" data-kpi-nav="dewan" data-tip="Klik untuk mengelola agenda rapat dewan dan daftar hadir anggota DPRD." class="px-5 py-4 text-left hover:bg-slate-50 transition-colors">
              <div class="text-xs font-medium text-slate-500">Agenda Rapat Dewan</div>
              <div class="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-slate-900 tabular-nums" data-motion-count="${store.getRapat().length}">${store.getRapat().length}</div>
              <p class="mt-1.5 text-xs text-slate-500 tabular-nums">${store.getDewan().length} anggota terdaftar</p>
            </button>
          </div>
        </section>

        <!-- Interactive Weekly Calendar (Senin - Minggu) -->
        <section aria-label="Kalender Mingguan Interaktif" class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 class="text-sm font-semibold text-slate-900">Kalender Liputan Mingguan</h2>
              <span class="text-[13px] text-slate-500 tabular-nums">${esc(formatWeekRange(currentMonday, addDays))}</span>
            </div>
            <div class="flex flex-wrap items-center justify-between lg:justify-end gap-3">
              <div class="hidden sm:flex flex-wrap items-center gap-3 text-xs text-slate-500">
                ${legendCategories.map((cat) => `
                  <span class="inline-flex items-center gap-1.5">
                    <span class="w-1.5 h-1.5 rounded-full" style="background-color:${getCategoryStyle(cat).dot}" aria-hidden="true"></span>
                    <span>${esc(cat)}</span>
                  </span>
                `).join("")}
              </div>

              <div class="inline-flex items-center rounded-md border border-slate-200 bg-white overflow-hidden divide-x divide-slate-200">
                <button type="button" id="cal-prev-week" class="px-2 py-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900" aria-label="Minggu sebelumnya">
                  ${icon("chevronLeft", "w-4 h-4")}
                </button>
                <button type="button" id="cal-this-week" class="px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 ${state.weekOffset === 0 ? "bg-slate-50" : ""}">
                  Minggu Ini
                </button>
                <button type="button" id="cal-next-week" class="px-2 py-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900" aria-label="Minggu berikutnya">
                  ${icon("chevronRight", "w-4 h-4")}
                </button>
              </div>
              <button type="button" id="dash-wa-digest-btn" data-tip="Susun rangkuman jadwal liputan hari ini untuk disalin atau dikirim ke Grup WA Tim Humas." class="btn-secondary text-xs py-1.5 px-2.5 min-h-[32px] text-emerald-800 border-emerald-300 hover:bg-emerald-50">
                ${icon("message", "w-3.5 h-3.5")}
                <span>Rekap WA Hari Ini</span>
              </button>
            </div>
          </div>

          <div id="dash-wa-digest-panel" class="hidden px-4 sm:px-5 py-4 border-b border-zinc-200 bg-zinc-50 space-y-3 inline-bar-enter">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-xs font-semibold text-zinc-950">Rekap Jadwal Liputan Hari Ini (${esc(formatDateShort(todayISO))})</div>
              <button type="button" id="dash-wa-digest-close" class="btn-ghost text-xs py-1 px-2">Tutup</button>
            </div>
            <div id="dash-wa-digest-status" class="hidden rounded-md border px-3 py-2 text-xs font-medium" role="status"></div>
            <textarea id="dash-wa-digest-text" rows="6" class="field-input font-mono text-xs bg-white leading-relaxed">${esc(buildDailyScheduleDigest(items, todayISO))}</textarea>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <input id="dash-wa-digest-target" type="text" value="${esc(getGowaConfig().defaultGroupJid || "")}" placeholder="Nomor WA / ID Grup (@g.us)..." class="field-input text-xs font-mono flex-1 min-w-0 w-full sm:w-auto" />
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" id="dash-wa-remind-btn" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px]">
                  ${icon("clock", "w-3.5 h-3.5")}
                  <span>Pengingat H-1 Jam</span>
                </button>
                <button type="button" id="dash-wa-digest-copy" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px]">
                  ${icon("copy", "w-3.5 h-3.5")}
                  <span>Salin Rekap</span>
                </button>
                <a id="dash-wa-digest-manual" href="https://wa.me/?text=${encodeURIComponent(buildDailyScheduleDigest(items, todayISO))}" target="_blank" rel="noopener noreferrer" class="btn-secondary text-xs py-1.5 px-3 min-h-[34px] text-emerald-800 border-emerald-300 hover:bg-emerald-50">
                  <span>Buka WA</span>
                </a>
                ${isGowaReady() ? `
                  <button type="button" id="dash-wa-digest-gowa" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-md text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors">
                    ${icon("send", "w-3.5 h-3.5")}
                    <span>Kirim (${esc(getWaProviderLabel())})</span>
                  </button>
                ` : ""}
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-7 gap-px bg-slate-200">
            ${days.map((day) => `
              <div class="flex flex-col min-h-[120px] xl:min-h-[235px] ${day.isToday ? "bg-parliament-50" : "bg-white"}">
                <div class="px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-1 ${day.isToday ? "bg-parliament-100/80" : "bg-slate-100/90"}">
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-semibold ${day.isToday ? "text-parliament-900" : "text-slate-700"}">${esc(day.name)}</span>
                    <span class="text-xs font-semibold tabular-nums ${day.isToday ? "px-1.5 py-0.5 rounded bg-parliament-900 text-white leading-none" : "text-slate-600"}">${day.dayNumber}</span>
                  </div>
                  <button
                    type="button"
                    data-quick-add-date="${esc(day.iso)}"
                    class="p-1 rounded text-slate-400 hover:text-slate-900 hover:bg-white transition-colors"
                    title="Tambah agenda pada ${esc(formatDateShort(day.iso))}"
                    aria-label="Tambah agenda pada ${esc(day.name)} ${day.dayNumber} ${esc(day.monthShort)}"
                  >
                    ${icon("plus", "w-3.5 h-3.5")}
                  </button>
                </div>

                <div class="p-2 space-y-1.5 flex-1">
                  ${day.items.length === 0 ? `
                    <div class="h-full min-h-[60px] flex items-center justify-center">
                      <span class="text-xs text-slate-500">—</span>
                    </div>
                  ` : day.items.map((item) => {
                    const cStyle = getCategoryStyle(item.kategori);
                    return `
                      <button
                        type="button"
                        data-open-detail="${esc(item.id)}"
                        class="w-full text-left p-2 rounded-md border transition-colors duration-150 ${cStyle.chipClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1 overflow-hidden"
                      >
                        <div class="flex items-center justify-between gap-1.5">
                          <span class="inline-flex items-center gap-1.5 text-[11.5px] font-medium tabular-nums text-slate-700">
                            <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color:${cStyle.dot}" aria-hidden="true"></span>
                            ${esc(item.waktu)}
                          </span>
                          <span class="text-[11px] font-medium text-slate-500 shrink-0">${esc(item.status)}</span>
                        </div>
                        <div class="mt-1 text-xs font-medium leading-snug line-clamp-2 text-slate-900">${esc(item.judul)}</div>
                        <div class="mt-1.5 text-[11px] text-slate-500 truncate">${esc(item.pic)}</div>
                      </button>
                    `;
                  }).join("")}
                </div>
              </div>
            `).join("")}
          </div>
        </section>

        <!-- Ringkasan Alur Produksi Terbaru -->
        <section aria-label="Ringkasan Alur Produksi Terbaru" class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-slate-900">Alur Produksi Terbaru</h2>
            <button type="button" id="dash-to-produksi" class="btn-ghost text-xs self-start sm:self-auto">
              <span>Lihat semua</span>
              ${icon("arrowRight", "w-3.5 h-3.5")}
            </button>
          </div>

          ${recentPipeline.length === 0 ? `
            <div class="p-8 text-center text-[13px] text-slate-500">
              Belum ada kegiatan tercatat.
            </div>
          ` : `
            <div class="divide-y divide-slate-200">
              ${recentPipeline.map((item) => {
                const canAdvance = item.status !== "Publikasi";
                const nextStage = canAdvance ? STAGES[STAGES.indexOf(item.status) + 1] : null;
                return `
                  <div class="px-4 sm:px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-2">
                        ${renderCategoryBadge(item.kategori)}
                        ${renderStageBadge(item.status)}
                        ${item.status === "Terjadwal" ? renderPeliputStatusBadge(item.peliputStatus) : ""}
                        <span class="text-xs text-slate-500 tabular-nums">${esc(formatDateShort(item.tanggal))} · ${esc(item.waktu)} WIB</span>
                      </div>
                      <button type="button" data-open-detail="${esc(item.id)}" class="mt-1.5 block text-left text-[13.5px] font-medium text-slate-900 hover:underline transition-colors truncate max-w-full">
                        ${esc(item.judul)}
                      </button>
                      <div class="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span class="inline-flex items-center gap-1">${icon("users", "w-3.5 h-3.5 text-slate-400")} ${esc(item.pic)}</span>
                        <span class="inline-flex items-center gap-1">${icon("mapPin", "w-3.5 h-3.5 text-slate-400")} ${esc(item.lokasi)}</span>
                      </div>
                    </div>

                    <div class="flex items-center gap-1.5 shrink-0">
                      ${item.status === "Terjadwal" ? `
                        <button type="button" data-open-wa="${esc(item.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]" title="Kirim Info WhatsApp">
                          ${icon("message", "w-3.5 h-3.5 text-emerald-700")}
                          <span>Info WA</span>
                        </button>
                        <button type="button" data-open-composer="${esc(item.id)}" class="btn-primary text-xs py-1 px-2.5 min-h-[30px]">
                          ${icon("edit", "w-3.5 h-3.5")}
                          <span>Tulis Berita</span>
                        </button>
                      ` : `
                        <button type="button" data-open-composer="${esc(item.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]">
                          ${icon("edit", "w-3.5 h-3.5")}
                          <span>Sunting</span>
                        </button>
                        <button type="button" data-open-preview="${esc(item.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]">
                          <span>Pratinjau</span>
                        </button>
                      `}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `}
        </section>
      </div>
    `;

    dom.main.querySelector("#dash-write-news-btn")?.addEventListener("click", () => openNewsComposer(null));
    dom.main.querySelector("#dash-add-btn")?.addEventListener("click", () => openScheduleFormPage());
    dom.main.querySelector("#dash-to-produksi")?.addEventListener("click", () => navigate("produksi"));
    dom.main.querySelectorAll("[data-kpi-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-kpi-nav");
        const st = btn.getAttribute("data-kpi-status");
        navigate(target, st ? { status: st } : {});
      });
    });
    dom.main.querySelector("#cal-prev-week")?.addEventListener("click", () => {
      state.weekOffset -= 1;
      preserveScroll(() => renderDashboard());
    });
    dom.main.querySelector("#cal-this-week")?.addEventListener("click", () => {
      state.weekOffset = 0;
      preserveScroll(() => renderDashboard());
    });
    dom.main.querySelector("#cal-next-week")?.addEventListener("click", () => {
      state.weekOffset += 1;
      preserveScroll(() => renderDashboard());
    });
    dom.main.querySelectorAll("[data-quick-add-date]").forEach((btn) => {
      btn.addEventListener("click", () => openScheduleFormPage(null, btn.getAttribute("data-quick-add-date")));
    });

    const digestPanel = dom.main.querySelector("#dash-wa-digest-panel");
    const digestTextEl = dom.main.querySelector("#dash-wa-digest-text");
    const digestTargetEl = dom.main.querySelector("#dash-wa-digest-target");
    const digestManualEl = dom.main.querySelector("#dash-wa-digest-manual");
    const digestStatusEl = dom.main.querySelector("#dash-wa-digest-status");

    dom.main.querySelector("#dash-wa-digest-btn")?.addEventListener("click", () => {
      digestPanel?.classList.toggle("hidden");
    });
    dom.main.querySelector("#dash-wa-digest-close")?.addEventListener("click", () => {
      digestPanel?.classList.add("hidden");
    });
    digestTextEl?.addEventListener("input", () => {
      if (digestManualEl) {
        digestManualEl.href = `https://wa.me/?text=${encodeURIComponent(digestTextEl.value)}`;
      }
    });
    dom.main.querySelector("#dash-wa-digest-copy")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      if (await copyTextToClipboard(digestTextEl?.value || "")) {
        const span = btn.querySelector("span");
        if (span) {
          span.textContent = "Tersalin";
          setTimeout(() => { if (span.isConnected) span.textContent = "Salin Rekap"; }, 1600);
        }
      }
    });
    dom.main.querySelector("#dash-wa-digest-gowa")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const target = String(digestTargetEl?.value || "").trim();
      const message = String(digestTextEl?.value || "").trim();
      if (!target) {
        if (digestStatusEl) {
          digestStatusEl.className = "rounded-md border px-3 py-2 text-xs font-medium bg-amber-50 border-amber-300 text-amber-900";
          digestStatusEl.textContent = "Masukkan nomor WA atau JID grup tujuan (contoh: 120363...@g.us).";
        }
        digestTargetEl?.focus();
        return;
      }
      btn.disabled = true;
      try {
        const authToken = await store.getOperatorAuthToken();
        const providerName = getWaProviderLabel();
        await sendGowaText({ target, message, authToken });
        store.logActivity({
          aksi: "gowa_send",
          modul: "Rekap WA Harian",
          targetLabel: formatDateShort(todayISO),
          detail: `Rekap jadwal harian dikirim via ${providerName} ke ${target}`
        });
        if (digestStatusEl) {
          digestStatusEl.className = "rounded-md border px-3 py-2 text-xs font-medium bg-emerald-50 border-emerald-200 text-emerald-900";
          digestStatusEl.textContent = `Rekap jadwal harian berhasil dikirim via ${providerName}.`;
        }
      } catch (err) {
        if (digestStatusEl) {
          digestStatusEl.className = "rounded-md border px-3 py-2 text-xs font-medium bg-red-50 border-red-300 text-red-900";
          digestStatusEl.textContent = err?.message || `Gagal mengirim rekap jadwal via ${getWaProviderLabel()}.`;
        }
      } finally {
        btn.disabled = false;
      }
    });

    dom.main.querySelector("#dash-wa-remind-btn")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const todayScheduled = store.getItems().filter((it) => it.status === "Terjadwal" && it.tanggal === todayISO);
      const parseMin = (w) => {
        const m = String(w || "").match(/^(\d{1,2}):(\d{2})/);
        return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
      };
      let due = todayScheduled.filter((it) => {
        if (it.reminderSentAt) return false;
        const diff = parseMin(it.waktu) - nowMin;
        return diff >= 0 && diff <= 90;
      });
      if (!due.length) {
        due = todayScheduled.filter((it) => !it.reminderSentAt);
      }
      if (!due.length) {
        if (digestStatusEl) {
          digestStatusEl.className = "rounded-md border px-3 py-2 text-xs font-medium bg-amber-50 border-amber-300 text-amber-900";
          digestStatusEl.textContent = todayScheduled.length
            ? "Semua jadwal liputan hari ini sudah menerima pengingat."
            : "Tidak ada jadwal liputan terjadwal untuk hari ini.";
        }
        return;
      }

      const reminderLines = due.map((it) => [
        `*PENGINGAT LIPUTAN — HUMAS DPRD KAB. BREBES*`,
        `Kegiatan : ${it.judul}`,
        `Waktu    : ${formatDateShort(it.tanggal)}, ${it.waktu} WIB`,
        `Lokasi   : ${it.lokasi || "Gedung DPRD Kabupaten Brebes"}`,
        `Peliput  : ${it.pic || "-"}`,
        it.dresscode ? `Pakaian  : ${it.dresscode}` : "",
        `Balas *SIAP* / *OTW* / *KENDALA* untuk konfirmasi.`
      ].filter(Boolean).join("\n"));

      if (isGowaReady()) {
        btn.disabled = true;
        try {
          const authToken = await store.getOperatorAuthToken();
          const gCfg = getGowaConfig();
          const fallbackTarget = String(digestTargetEl?.value || gCfg.defaultGroupJid || "").trim();
          let okCount = 0;
          for (let i = 0; i < due.length; i += 1) {
            const it = due[i];
            const pic = store.findPeliputByName(it.pic);
            const target = pic?.noWa || fallbackTarget;
            if (!target) continue;
            await sendGowaText({ target, message: reminderLines[i], authToken, cfgInput: gCfg });
            store.markReminderSent(it.id);
            okCount += 1;
          }
          const providerName = getWaProviderLabel(gCfg);
          if (okCount > 0) {
            store.logActivity({
              aksi: "gowa_send",
              modul: "Pengingat H-1 Jam",
              targetLabel: `${okCount} jadwal`,
              detail: `Pengingat liputan dikirim via ${providerName} (${okCount}/${due.length} agenda)`
            });
          }
          if (digestStatusEl) {
            digestStatusEl.className = okCount > 0
              ? "rounded-md border px-3 py-2 text-xs font-medium bg-emerald-50 border-emerald-200 text-emerald-900"
              : "rounded-md border px-3 py-2 text-xs font-medium bg-amber-50 border-amber-300 text-amber-900";
            digestStatusEl.textContent = okCount > 0
              ? `Pengingat terkirim via ${providerName} untuk ${okCount} jadwal liputan hari ini.`
              : "Nomor WA peliput maupun ID grup default belum diisi.";
          }
        } catch (err) {
          if (digestStatusEl) {
            digestStatusEl.className = "rounded-md border px-3 py-2 text-xs font-medium bg-red-50 border-red-300 text-red-900";
            digestStatusEl.textContent = err?.message || "Gagal mengirim pengingat via GOWA.";
          }
        } finally {
          btn.disabled = false;
        }
      } else {
        const combined = reminderLines.join("\n\n---\n\n");
        if (digestTextEl) digestTextEl.value = combined;
        if (digestManualEl) digestManualEl.href = `https://wa.me/?text=${encodeURIComponent(combined)}`;
        const copied = await copyTextToClipboard(combined);
        if (digestStatusEl) {
          digestStatusEl.className = "rounded-md border px-3 py-2 text-xs font-medium bg-emerald-50 border-emerald-200 text-emerald-900";
          digestStatusEl.textContent = copied
            ? `Teks pengingat untuk ${due.length} jadwal hari ini disiapkan & disalin. Klik "Buka WA" atau aktifkan GOWA di Pengaturan.`
            : `Teks pengingat untuk ${due.length} jadwal hari ini siap dikirim di kotak teks di atas.`;
        }
      }
    });

    bindCommonItemButtons(dom.main);
  }

  
  function getFilteredJadwalItems() {
    const q = state.jadwal.search.trim();
    const todayIso = toISODate(new Date());
    const scope = state.jadwal.scope || "semua";
    const base = store.getItems()
      .filter((item) => {
        if (scope === "mendatang") {
          if (item.status === "Publikasi") return false;
          if ((item.tanggal || "") < todayIso) return false;
        } else if (scope === "riwayat") {
          if (item.status !== "Publikasi" && (item.tanggal || "") >= todayIso) return false;
        }
        if (state.jadwal.category !== "Semua" && item.kategori.toLowerCase() !== state.jadwal.category.toLowerCase()) return false;
        if (state.jadwal.status !== "Semua" && item.status !== state.jadwal.status) return false;
        return true;
      })
      .sort((a, b) => {
        if (scope === "mendatang") {
          const cmp = (a.tanggal || "").localeCompare(b.tanggal || "");
          if (cmp !== 0) return cmp;
          return (a.waktu || "").localeCompare(b.waktu || "");
        }
        const cmp = (b.tanggal || "").localeCompare(a.tanggal || "");
        if (cmp !== 0) return cmp;
        return (b.waktu || "").localeCompare(a.waktu || "");
      });
    if (!q) return base;
    return filterAndRankByQuery(base, q, (item) => ({
      primary: item.judul,
      secondary: `${item.kategori} ${item.lokasi} ${item.pic} ${item.penulis || ""} ${item.dresscode || ""} ${item.catatan}`
    }));
  }

  function renderJadwal() {
    const allItems = store.getItems();
    const todayIso = toISODate(new Date());
    const upcomingCount = allItems.filter((it) => it.status !== "Publikasi" && (it.tanggal || "") >= todayIso).length;
    const historyCount = allItems.length - upcomingCount;
    const categories = store.getCategories();
    state.jadwal.category = ensureValidCategoryFilter(state.jadwal.category, categories);

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Jadwal Liputan</h1>
            <p class="mt-0.5 text-xs text-slate-500">Daftar penugasan liputan Humas, pengiriman Info WA, dan akses cepat ke penyusunan berita.</p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="jadwal-to-peliput" class="btn-secondary">
              ${icon("users", "w-4 h-4")}
              <span>Tim Peliput</span>
            </button>
            <button type="button" id="jadwal-add-btn" class="btn-primary">
              ${icon("plus", "w-4 h-4")}
              <span>Tambah Jadwal</span>
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" data-jadwal-scope="semua" class="pill-chip ${state.jadwal.scope === "semua" ? "is-active" : ""}">
            Semua (${allItems.length})
          </button>
          <button type="button" data-jadwal-scope="mendatang" class="pill-chip ${state.jadwal.scope === "mendatang" ? "is-active" : ""}">
            Mendatang (${upcomingCount})
          </button>
          <button type="button" data-jadwal-scope="riwayat" class="pill-chip ${state.jadwal.scope === "riwayat" ? "is-active" : ""}">
            Riwayat / Terbit (${historyCount})
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div class="relative md:col-span-6">
            ${icon("search", "w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
            <input
              id="jadwal-search-input"
              type="text"
              value="${esc(state.jadwal.search)}"
              placeholder="Cari kegiatan, lokasi, dresscode, atau peliput..."
              class="field-input pl-9"
            />
          </div>
          <div class="md:col-span-3">
            <label for="jadwal-category-filter" class="sr-only">Filter Kategori</label>
            <select id="jadwal-category-filter" class="field-input">
              <option value="Semua" ${state.jadwal.category === "Semua" ? "selected" : ""}>Semua Kategori</option>
              ${categories.map((cat) => `<option value="${esc(cat)}" ${state.jadwal.category === cat ? "selected" : ""}>${esc(cat)}</option>`).join("")}
            </select>
          </div>
          <div class="md:col-span-3">
            <label for="jadwal-status-filter" class="sr-only">Filter Tahap</label>
            <select id="jadwal-status-filter" class="field-input">
              <option value="Semua" ${state.jadwal.status === "Semua" ? "selected" : ""}>Semua Tahap</option>
              ${STAGES.map((stg) => `<option value="${esc(stg)}" ${state.jadwal.status === stg ? "selected" : ""}>${esc(stg)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div id="jadwal-list-container"></div>
      </div>
    `;

    dom.main.querySelector("#jadwal-add-btn")?.addEventListener("click", () => openScheduleFormPage());
    dom.main.querySelector("#jadwal-to-peliput")?.addEventListener("click", () => navigate("peliput"));
    dom.main.querySelectorAll("[data-jadwal-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.jadwal.scope = btn.getAttribute("data-jadwal-scope") || "semua";
        state.jadwal.page = 1;
        state.jadwal.confirmDeleteId = null;
        renderJadwal();
      });
    });
    const jadwalSearchEl = dom.main.querySelector("#jadwal-search-input");
    jadwalSearchEl?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.jadwal.search = e.target.value;
      state.jadwal.page = 1;
      state.jadwal.confirmDeleteId = null;
      renderJadwalListOnly();
    });
    if (jadwalSearchEl) {
      attachSearchSuggestions(jadwalSearchEl, {
        scopeLabel: "Saran Jadwal Liputan",
        getSuggestions: (q) => buildJadwalSuggestions(q, { onlyPublished: false }),
        onSelect: (item) => {
          state.jadwal.search = item.value;
          state.jadwal.page = 1;
          state.jadwal.confirmDeleteId = null;
          renderJadwalListOnly();
        }
      });
    }
    dom.main.querySelector("#jadwal-category-filter")?.addEventListener("change", (e) => {
      state.jadwal.category = e.target.value;
      state.jadwal.page = 1;
      state.jadwal.confirmDeleteId = null;
      renderJadwalListOnly();
    });
    dom.main.querySelector("#jadwal-status-filter")?.addEventListener("change", (e) => {
      state.jadwal.status = e.target.value;
      state.jadwal.page = 1;
      state.jadwal.confirmDeleteId = null;
      renderJadwalListOnly();
    });

    renderJadwalListOnly();
  }

  function renderJadwalListOnly() {
    const container = document.getElementById("jadwal-list-container");
    if (!container) return;

    const filtered = getFilteredJadwalItems();

    if (filtered.length === 0) {
      const hasFilter = state.jadwal.search.trim() || state.jadwal.category !== "Semua" || state.jadwal.status !== "Semua";
      container.innerHTML = `
        <div class="border border-slate-300 rounded-lg bg-white shadow-panel px-6 py-12 text-center">
          <div class="w-9 h-9 rounded-md border border-slate-200 bg-slate-50 text-slate-500 mx-auto flex items-center justify-center">
            ${icon("calendar", "w-4 h-4")}
          </div>
          <h2 class="mt-3 text-sm font-semibold text-slate-900">Tidak ada jadwal yang sesuai</h2>
          <p class="mt-1 text-[13px] text-slate-500 max-w-sm mx-auto">
            ${hasFilter ? "Ubah kata kunci pencarian atau reset filter." : "Belum ada jadwal liputan tersimpan."}
          </p>
          <div class="mt-4 flex items-center justify-center gap-2">
            ${hasFilter ? `<button type="button" id="jadwal-reset-filters" class="btn-secondary">Reset Filter</button>` : ""}
            <button type="button" id="jadwal-empty-add" class="btn-primary">${icon("plus", "w-4 h-4")}<span>Tambah Jadwal</span></button>
          </div>
        </div>
      `;
      container.querySelector("#jadwal-reset-filters")?.addEventListener("click", () => {
        state.jadwal = { ...state.jadwal, search: "", category: "Semua", status: "Semua", page: 1, confirmDeleteId: null };
        renderJadwal();
      });
      container.querySelector("#jadwal-empty-add")?.addEventListener("click", () => openScheduleFormPage());
      return;
    }

    const pg = paginateRows(filtered, state.jadwal.page, state.jadwal.pageSize);
    state.jadwal.page = pg.page;

    const renderActionCluster = (item, isMobile = false) => {
      if (state.jadwal.confirmDeleteId === item.id) {
        return `
          <div class="inline-flex items-center gap-1.5 ${isMobile ? "w-full justify-end" : ""}">
            <span class="text-xs font-semibold text-red-700 mr-1">Hapus jadwal ini?</span>
            <button type="button" data-confirm-delete-item="${esc(item.id)}" class="btn-danger">Ya, Hapus</button>
            <button type="button" data-cancel-delete-item class="btn-secondary text-xs py-1.5 px-2.5 min-h-[34px]">Batal</button>
          </div>
        `;
      }

      if (isMobile) {
        return `
          ${item.status === "Terjadwal" ? `
            <button type="button" data-open-wa="${esc(item.id)}" class="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              ${icon("message", "w-3.5 h-3.5")}
              <span>Info WA</span>
            </button>
            <button type="button" data-open-composer="${esc(item.id)}" class="btn-secondary text-xs py-1.5 px-2.5 min-h-[34px]">
              ${icon("edit", "w-3.5 h-3.5")}
              <span>Tulis Berita</span>
            </button>
          ` : `
            <button type="button" data-open-composer="${esc(item.id)}" class="btn-secondary text-xs py-1.5 px-2.5 min-h-[34px]">
              ${icon("edit", "w-3.5 h-3.5")}
              <span>Sunting Berita</span>
            </button>
          `}
          <button type="button" data-edit-id="${esc(item.id)}" class="btn-ghost text-xs ml-auto">Edit</button>
          <button type="button" data-ask-delete-item="${esc(item.id)}" class="btn-ghost text-xs text-red-700 hover:bg-red-50">Hapus</button>
        `;
      }

      return `
        <div class="inline-flex items-center justify-end gap-1.5">
          ${item.status === "Terjadwal" ? `
            <button type="button" data-open-wa="${esc(item.id)}" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[32px] rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors" title="Kirim Info Penugasan WhatsApp">
              ${icon("message", "w-3.5 h-3.5")}
              <span>Info WA</span>
            </button>
            <button type="button" data-open-composer="${esc(item.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[32px]">
              ${icon("edit", "w-3.5 h-3.5")}
              <span>Tulis Berita</span>
            </button>
          ` : `
            <button type="button" data-open-preview="${esc(item.id)}" class="btn-ghost text-xs py-1 px-2 min-h-[32px]">
              <span>Pratinjau</span>
            </button>
          `}
          <button type="button" data-edit-id="${esc(item.id)}" class="p-1.5 rounded-md text-slate-600 hover:text-parliament-900 hover:bg-slate-100" title="Edit jadwal" aria-label="Edit jadwal">
            ${icon("pencil", "w-4 h-4")}
          </button>
          <button type="button" data-ask-delete-item="${esc(item.id)}" class="p-1.5 rounded-md text-slate-600 hover:text-red-700 hover:bg-red-50" title="Hapus jadwal" aria-label="Hapus jadwal">
            ${icon("trash", "w-4 h-4")}
          </button>
        </div>
      `;
    };

    container.innerHTML = `
      <div class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
        <!-- Desktop Table -->
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-100 border-b border-slate-300 text-xs font-semibold text-slate-600">
                <th class="py-3 px-4 whitespace-nowrap">Tanggal &amp; Jam</th>
                <th class="py-3 px-4">Kegiatan &amp; Lokasi</th>
                <th class="py-3 px-4 whitespace-nowrap">Kategori</th>
                <th class="py-3 px-4">Tim Peliput</th>
                <th class="py-3 px-4 whitespace-nowrap">Tahap</th>
                <th class="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 text-sm">
              ${pg.slice.map((item) => `
                <tr class="${state.jadwal.confirmDeleteId === item.id ? "bg-red-50/50" : "hover:bg-slate-50/70"} transition-colors">
                  <td class="py-3.5 px-4 align-top whitespace-nowrap">
                    <div class="font-semibold text-parliament-900 tabular-nums">${esc(formatDateShort(item.tanggal))}</div>
                    <div class="text-xs text-slate-600 tabular-nums mt-0.5">${esc(item.waktu)} WIB</div>
                  </td>
                  <td class="py-3.5 px-4 align-top max-w-md">
                    <button type="button" data-open-detail="${esc(item.id)}" class="text-left font-semibold text-parliament-900 hover:text-parliament-700 leading-snug">
                      ${esc(item.judul)}
                    </button>
                    <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span class="inline-flex items-center gap-1.5">
                        ${icon("mapPin", "w-3.5 h-3.5 text-slate-500")}
                        <span>${esc(item.lokasi)}</span>
                      </span>
                      ${item.dresscode ? `
                        <span class="inline-flex items-center gap-1 text-parliament-800 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md font-medium">
                          ${icon("shirt", "w-3 h-3 text-parliament-700")}
                          <span>${esc(item.dresscode)}</span>
                        </span>
                      ` : ""}
                    </div>
                  </td>
                  <td class="py-3.5 px-4 align-top whitespace-nowrap">${renderCategoryBadge(item.kategori)}</td>
                  <td class="py-3.5 px-4 align-top text-xs font-medium text-slate-800">${esc(item.pic)}</td>
                  <td class="py-3.5 px-4 align-top whitespace-nowrap">
                    <div class="flex flex-col items-start gap-1.5">
                      ${renderStageBadge(item.status)}
                      ${item.status === "Terjadwal" ? `
                        <button
                          type="button"
                          data-toggle-publik="${esc(item.id)}"
                          data-tip="${item.tampilPublik !== false ? "Tampil di Portal Publik — klik untuk sembunyikan" : "Disembunyikan dari Portal Publik — klik untuk tampilkan"}"
                          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold border transition-colors ${
                            item.tampilPublik !== false
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              : "border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }"
                        >
                          <span class="w-1.5 h-1.5 rounded-full ${item.tampilPublik !== false ? "bg-emerald-600" : "bg-slate-400"}"></span>
                          <span>${item.tampilPublik !== false ? "Publik" : "Internal"}</span>
                        </button>
                      ` : ""}
                    </div>
                  </td>
                  <td class="py-3.5 px-4 align-top text-right whitespace-nowrap">
                    ${renderActionCluster(item, false)}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        <!-- Mobile List View -->
        <div class="md:hidden divide-y divide-slate-200">
          ${pg.slice.map((item) => `
            <div class="p-4 space-y-2.5 ${state.jadwal.confirmDeleteId === item.id ? "bg-red-50/50" : ""}">
              <div class="flex flex-wrap items-center justify-between gap-2">
                ${renderCategoryBadge(item.kategori)}
                <div class="flex items-center gap-1.5">
                  ${item.status === "Terjadwal" ? `
                    <button
                      type="button"
                      data-toggle-publik="${esc(item.id)}"
                      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold border ${
                        item.tampilPublik !== false
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-300 bg-slate-100 text-slate-600"
                      }"
                    >
                      <span class="w-1.5 h-1.5 rounded-full ${item.tampilPublik !== false ? "bg-emerald-600" : "bg-slate-400"}"></span>
                      <span>${item.tampilPublik !== false ? "Publik" : "Internal"}</span>
                    </button>
                  ` : ""}
                  ${renderStageBadge(item.status)}
                </div>
              </div>
              <button type="button" data-open-detail="${esc(item.id)}" class="block text-left text-sm font-bold text-parliament-900 leading-snug">
                ${esc(item.judul)}
              </button>
              <div class="space-y-1 text-xs text-slate-600">
                <div class="flex items-center gap-1.5 tabular-nums">${icon("clock", "w-3.5 h-3.5 text-slate-500")} ${esc(formatDateShort(item.tanggal))} · ${esc(item.waktu)} WIB</div>
                <div class="flex items-center gap-1.5">${icon("mapPin", "w-3.5 h-3.5 text-slate-500")} ${esc(item.lokasi)}</div>
                <div class="flex items-center gap-1.5">${icon("users", "w-3.5 h-3.5 text-slate-500")} ${esc(item.pic)}</div>
                ${item.dresscode ? `<div class="flex items-center gap-1.5 text-parliament-800 font-medium">${icon("shirt", "w-3.5 h-3.5 text-parliament-700")} ${esc(item.dresscode)}</div>` : ""}
              </div>
              <div class="pt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100">
                ${renderActionCluster(item, true)}
              </div>
            </div>
          `).join("")}
        </div>

        ${renderPaginationFooter({ ...pg, pageSize: state.jadwal.pageSize, prefix: "jadwal" })}
      </div>
    `;

    container.querySelectorAll("[data-toggle-publik]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-toggle-publik");
        const target = id ? store.getById(id) : null;
        if (!target) return;
        const nextVal = target.tampilPublik === false;
        store.updateItem(id, { tampilPublik: nextVal });
        setInlineNotice(
          nextVal
            ? `Agenda "${target.judul}" kini ditampilkan di Portal Publik.`
            : `Agenda "${target.judul}" disembunyikan dari Portal Publik (khusus internal).`,
          { tone: "info", autoHideMs: 2800 }
        );
      });
    });

    // Inline delete confirmation bindings (zero modal popup)
    container.querySelectorAll("[data-ask-delete-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.jadwal.confirmDeleteId = btn.getAttribute("data-ask-delete-item");
        renderJadwalListOnly();
      });
    });
    container.querySelectorAll("[data-cancel-delete-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.jadwal.confirmDeleteId = null;
        renderJadwalListOnly();
      });
    });
    container.querySelectorAll("[data-confirm-delete-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-confirm-delete-item");
        state.jadwal.confirmDeleteId = null;
        if (store.deleteItem(id)) {
          setInlineNotice("Jadwal liputan berhasil dihapus.", { tone: "info", autoHideMs: 3000 });
        }
      });
    });

    // Pagination bindings
    container.querySelector("#jadwal-prev-page")?.addEventListener("click", () => {
      state.jadwal.page = Math.max(1, state.jadwal.page - 1);
      renderJadwalListOnly();
    });
    container.querySelector("#jadwal-next-page")?.addEventListener("click", () => {
      state.jadwal.page += 1;
      renderJadwalListOnly();
    });
    container.querySelector("#jadwal-page-size")?.addEventListener("change", (e) => {
      state.jadwal.pageSize = Number(e.target.value) || 10;
      state.jadwal.page = 1;
      renderJadwalListOnly();
    });

    container.querySelectorAll("[data-unpublish-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-unpublish-id");
        if (!id) return;
        store.moveStage(id, "Terjadwal");
      });
    });
    container.querySelectorAll("[data-arsip-ask-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.confirmDeleteId = btn.getAttribute("data-arsip-ask-del");
        renderArsipBodyOnly();
      });
    });
    container.querySelectorAll("[data-arsip-cancel-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.arsip.confirmDeleteId = null;
        renderArsipBodyOnly();
      });
    });
    container.querySelectorAll("[data-arsip-confirm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-arsip-confirm-del");
        state.arsip.confirmDeleteId = null;
        store.deleteItem(id);
      });
    });

    bindCommonItemButtons(container);
  }

  
  function renderProduksi() {
    const allItems = store.getItems();
    const categories = store.getCategories();
    state.produksi.category = ensureValidCategoryFilter(state.produksi.category, categories);

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Produksi Konten</h1>
            <p class="mt-0.5 text-xs text-slate-500">Seret kartu antar kolom atau klik tombol aksi untuk memproses liputan menjadi berita terbit.</p>
          </div>
          <button type="button" id="kanban-add-btn" class="btn-primary shrink-0">
            ${icon("plus", "w-4 h-4")}
            <span>Tambah Jadwal</span>
          </button>
        </div>

        <!-- Inline Filter Toolbar -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div class="relative md:col-span-6">
            ${icon("search", "w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
            <input
              id="kanban-search-input"
              type="text"
              value="${esc(state.produksi.search)}"
              placeholder="Cari kegiatan, peliput, atau lokasi..."
              class="field-input pl-9"
            />
          </div>
          <div class="md:col-span-4">
            <label for="kanban-category-filter" class="sr-only">Filter Kategori</label>
            <select id="kanban-category-filter" class="field-input">
              <option value="Semua" ${state.produksi.category === "Semua" ? "selected" : ""}>Semua Kategori (${allItems.length})</option>
              ${categories.map((cat) => {
                const cnt = allItems.filter((i) => i.kategori.toLowerCase() === cat.toLowerCase()).length;
                return `<option value="${esc(cat)}" ${state.produksi.category === cat ? "selected" : ""}>${esc(cat)} (${cnt})</option>`;
              }).join("")}
            </select>
          </div>
          <div id="kanban-active-count" class="md:col-span-2 text-xs text-slate-500 md:text-right tabular-nums"></div>
        </div>

        <!-- 2-Column Kanban Board -->
        <div id="kanban-board-container"></div>
      </div>
    `;

    dom.main.querySelector("#kanban-add-btn")?.addEventListener("click", () => openScheduleFormPage());
    const searchInput = dom.main.querySelector("#kanban-search-input");
    searchInput?.addEventListener("input", (e) => {
      if (e.target.value.length > 120) e.target.value = e.target.value.slice(0, 120);
      state.produksi.search = e.target.value;
      renderProduksiBoardOnly();
    });
    if (searchInput) {
      attachSearchSuggestions(searchInput, {
        scopeLabel: "Saran Produksi & Jadwal Liputan",
        getSuggestions: (q) => buildJadwalSuggestions(q, { onlyPublished: false }),
        onSelect: (item) => {
          state.produksi.search = item.value;
          renderProduksiBoardOnly();
        }
      });
    }
    dom.main.querySelector("#kanban-category-filter")?.addEventListener("change", (e) => {
      state.produksi.category = e.target.value;
      renderProduksiBoardOnly();
    });

    renderProduksiBoardOnly();
  }

  function renderProduksiBoardOnly() {
    const boardContainer = document.getElementById("kanban-board-container");
    if (!boardContainer) return;

    const allItems = store.getItems();
    const q = state.produksi.search.trim();
    const byCat = allItems.filter((item) =>
      state.produksi.category === "Semua" || item.kategori.toLowerCase() === state.produksi.category.toLowerCase()
    );
    const filtered = q
      ? filterAndRankByQuery(byCat, q, (item) => ({
          primary: item.judul,
          secondary: `${item.kategori} ${item.lokasi} ${item.pic} ${item.dresscode || ""}`
        }))
      : byCat;

    const countEl = document.getElementById("kanban-active-count");
    if (countEl) {
      countEl.innerHTML = `<strong class="text-parliament-900">${filtered.length}</strong> kartu aktif`;
    }

    boardContainer.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        ${STAGES.map((stage) => {
          const stageItems = filtered
            .filter((it) => it.status === stage)
            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
          const sStyle = STAGE_STYLES[stage];
          const isPublikasi = stage === "Publikasi";

          return `
            <section
              class="kanban-lane"
              data-kanban-lane="${esc(stage)}"
              aria-label="Kolom tahap ${esc(stage)}"
            >
              <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${sStyle.dot}" aria-hidden="true"></span>
                  <h2 class="text-sm font-semibold text-slate-900 truncate">${esc(stage)}</h2>
                  ${renderInfoHint(sStyle.hint)}
                </div>
                <span class="tabular-nums text-xs font-semibold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full shrink-0">
                  ${stageItems.length}
                </span>
              </div>

              <div class="kanban-lane-body">
                ${stageItems.length === 0 ? `
                  <div class="rounded-md border border-dashed border-slate-300/80 bg-white/50 p-6 text-center text-xs text-slate-500">
                    Belum ada agenda pada tahap ${esc(stage)}.
                  </div>
                ` : stageItems.map((item) => {
                  const pulseClass = state.produksi.justPublishedId === item.id ? "just-published" : "";
                  return `
                    <article
                      class="kanban-card ${pulseClass} overflow-hidden"
                      draggable="true"
                      data-card-id="${esc(item.id)}"
                    >
                      ${item.thumbnailUrl ? `
                        <button
                          type="button"
                          data-open-detail="${esc(item.id)}"
                          class="mb-2.5 block w-full aspect-[16/9] rounded-md overflow-hidden border border-slate-200 bg-slate-100"
                          title="Lihat detail kegiatan"
                        >
                          <img src="${esc(safeUrl(item.thumbnailUrl))}" alt="${esc(item.judul)}" loading="lazy" class="w-full h-full object-cover" />
                        </button>
                      ` : ""}

                      <div class="flex items-center justify-between gap-2 min-w-0">
                        <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <div class="min-w-0 truncate">${renderCategoryBadge(item.kategori)}</div>
                          ${!isPublikasi ? renderPeliputStatusBadge(item.peliputStatus) : ""}
                          ${isPublikasi && !item.thumbnailUrl ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 shrink-0">Perlu Foto</span>` : ""}
                        </div>
                        <span class="text-[11px] text-slate-500 tabular-nums shrink-0">${esc(formatDateShort(item.tanggal))} · ${esc(item.waktu)} WIB</span>
                      </div>

                      <button
                        type="button"
                        data-open-detail="${esc(item.id)}"
                        class="mt-2 block w-full text-left text-[14px] font-semibold text-slate-900 hover:text-parliament-900 hover:underline leading-snug line-clamp-2"
                      >
                        ${esc(item.judul)}
                      </button>

                      <div class="mt-2 space-y-1 text-xs text-slate-500">
                        <div class="flex items-center gap-1.5 min-w-0">
                          ${icon("users", "w-3.5 h-3.5 text-slate-400 shrink-0")}
                          <span class="truncate">${esc(item.pic)}</span>
                        </div>
                        <div class="flex items-center gap-1.5 min-w-0">
                          ${icon("mapPin", "w-3.5 h-3.5 text-slate-400 shrink-0")}
                          <span class="truncate">${esc(item.lokasi)}</span>
                        </div>
                        ${item.dresscode ? `
                          <div class="flex items-center gap-1.5 min-w-0 text-slate-700 font-medium">
                            ${icon("shirt", "w-3.5 h-3.5 text-slate-500 shrink-0")}
                            <span class="truncate">${esc(item.dresscode)}</span>
                          </div>
                        ` : ""}
                      </div>

                      <div class="mt-3 pt-2.5 border-t border-slate-100 space-y-2">
                        <div class="flex items-center justify-between gap-1.5">
                          <div class="flex items-center gap-1 min-w-0">
                            ${!isPublikasi ? `
                              <button
                                type="button"
                                data-open-wa="${esc(item.id)}"
                                class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                                title="Kirim Info Penugasan WhatsApp"
                              >
                                ${icon("message", "w-3.5 h-3.5 shrink-0")}
                                <span>Info WA</span>
                              </button>
                            ` : `
                              <button
                                type="button"
                                data-copy-public-link="${esc(item.id)}"
                                class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-medium text-parliament-900 hover:bg-slate-100 transition-colors"
                                title="Salin tautan Portal Publik"
                              >
                                ${icon("link", "w-3.5 h-3.5 shrink-0")}
                                <span>Salin Link</span>
                              </button>
                            `}
                          </div>
                          <button
                            type="button"
                            data-open-detail="${esc(item.id)}"
                            class="px-2 py-1 rounded-md text-[11.5px] font-medium text-slate-600 hover:text-parliament-900 hover:bg-slate-100 transition-colors shrink-0"
                          >
                            Detail
                          </button>
                        </div>

                        ${isPublikasi ? `
                          <div class="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              data-open-composer="${esc(item.id)}"
                              class="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11.5px] font-semibold text-parliament-900 bg-parliament-50 hover:bg-parliament-100 border border-[#C6D8EF] transition-colors"
                            >
                              ${icon("edit", "w-3.5 h-3.5 shrink-0")}
                              <span class="truncate">Sunting</span>
                            </button>
                            <button
                              type="button"
                              data-open-preview="${esc(item.id)}"
                              class="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11.5px] font-medium bg-[#F0FAF3] text-[#14532D] border border-[#C6E8D0] hover:bg-[#E2F5E8] transition-colors"
                              title="Pratinjau Berita"
                            >
                              ${icon("eye", "w-3.5 h-3.5 shrink-0")}
                              <span>Lihat</span>
                            </button>
                          </div>
                        ` : `
                          <div class="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              data-open-composer="${esc(item.id)}"
                              class="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11.5px] font-semibold text-parliament-900 bg-parliament-50 hover:bg-parliament-100 border border-[#C6D8EF] transition-colors"
                            >
                              ${icon("edit", "w-3.5 h-3.5 shrink-0")}
                              <span class="truncate">Tulis Berita</span>
                            </button>
                            <button
                              type="button"
                              data-advance-id="${esc(item.id)}"
                              class="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11.5px] font-semibold text-white bg-parliament-900 hover:bg-parliament-800 transition-colors"
                              title="Pratinjau & Publikasikan"
                            >
                              <span class="truncate">Publikasikan</span>
                              ${icon("arrowRight", "w-3.5 h-3.5 shrink-0")}
                            </button>
                          </div>
                        `}
                      </div>
                    </article>
                  `;
                }).join("")}
              </div>
            </section>
          `;
        }).join("")}
      </div>
    `;

    if (state.produksi.justPublishedId) {
      setTimeout(() => {
        state.produksi.justPublishedId = null;
      }, 950);
    }

    // Drag & Drop Handlers
    boardContainer.querySelectorAll("[data-card-id]").forEach((card) => {
      card.addEventListener("dragstart", (e) => {
        const id = card.getAttribute("data-card-id");
        state.produksi.draggedId = id;
        card.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", id);
        }
      });

      card.addEventListener("dragend", () => {
        card.classList.remove("is-dragging");
        state.produksi.draggedId = null;
        boardContainer.querySelectorAll(".kanban-lane").forEach((lane) => lane.classList.remove("is-drag-over"));
      });
    });

    boardContainer.querySelectorAll("[data-kanban-lane]").forEach((lane) => {
      lane.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        lane.classList.add("is-drag-over");
      });

      lane.addEventListener("dragleave", (e) => {
        if (!lane.contains(e.relatedTarget)) lane.classList.remove("is-drag-over");
      });

      lane.addEventListener("drop", (e) => {
        e.preventDefault();
        lane.classList.remove("is-drag-over");
        const targetStage = lane.getAttribute("data-kanban-lane");
        const id = (e.dataTransfer && e.dataTransfer.getData("text/plain")) || state.produksi.draggedId;
        if (!id || !targetStage || !STAGES.includes(targetStage)) return;

        const current = store.getById(id);
        if (!current || current.status === targetStage) return;
        handleMoveItemStage(id, targetStage);
      });
    });

    bindCommonItemButtons(boardContainer);
  }

  function handleMoveItemStage(id, targetStage) {
    if (targetStage === "Publikasi") {
      const current = store.getById(id);
      if (current && current.status !== "Publikasi") {
        openNewsComposer(id, { startInPreview: true });
        return;
      }
    }
    const res = store.moveStage(id, targetStage);
    if (!res) return;

    if (res.newlyPublished) {
      state.produksi.justPublishedId = id;
      setInlineNotice(`"${res.item.judul}" berhasil dipublikasikan ke Portal Publik.`, { tone: "success", autoHideMs: 3600 });
    } else {
      setInlineNotice(`Status "${res.item.judul}" diperbarui ke ${targetStage}.`, { tone: "info", autoHideMs: 3000 });
    }
  }

  function openNewsComposer(itemId = null, opts = {}) {
    state.editor = {
      itemId: itemId || null,
      startInPreview: Boolean(opts.startInPreview),
      returnView: state.view && state.view !== "editor" ? state.view : "arsip"
    };
    navigate("editor");
  }

  function renderEditorBeritaView() {
    const item = state.editor.itemId ? store.getById(state.editor.itemId) : null;
    renderNewsComposerPage({
      container: dom.main,
      item,
      store,
      startInPreview: state.editor.startInPreview,
      onDirtyChange: (dirty) => {
        state.dirtyForm = Boolean(dirty);
      },
      onPublished: (savedItem, wasEdit) => {
        state.produksi.justPublishedId = savedItem.id;
        setInlineNotice(
          wasEdit
            ? `Pembaruan berita "${savedItem.judul}" berhasil dipublikasikan ke Portal Publik.`
            : `Berita "${savedItem.judul}" berhasil dipublikasikan ke Portal Publik.`,
          { tone: "success", autoHideMs: 4200 }
        );
      },
      onDraftSaved: (savedItem) => {
        setInlineNotice(`Draf berita "${savedItem.judul}" tersimpan sementara di tahap Terjadwal.`, { tone: "success", autoHideMs: 3200 });
      },
      onBack: (skipGuard = false) => {
        const leave = () => navigate(state.editor.returnView || "arsip");
        if (skipGuard) {
          state.dirtyForm = false;
          leave();
        } else {
          requestLeaveForm(leave);
        }
      }
    });
  }


  return {
    renderDashboard,
    renderJadwal,
    renderJadwalListOnly,
    renderProduksi,
    renderProduksiBoardOnly,
    handleMoveItemStage,
    openNewsComposer,
    renderEditorBeritaView
  };
}
