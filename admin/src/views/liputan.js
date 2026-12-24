import { filterAndRankByQuery } from "../fuzzy.js";
import {
  getCategoryStyle,
  icon,
  esc,
  DAYS_ID,
  MONTHS_SHORT_ID,
  formatDateFull,
  formatDateShort,
  formatWeekRange,
  renderCategoryBadge,
  renderPeliputStatusBadge,
  ensureValidCategoryFilter,
  paginateRows,
  renderPaginationFooter,
  copyTextToClipboard
} from "../utils.js";
import { CONSTANTS } from "../store.js";
import {
  getGowaConfig,
  isGowaReady,
  getWaProviderLabel,
  sendGowaText,
  buildDailyScheduleDigest
} from "../gowa.js";

const { toISODate, getMondayOfWeek, addDays } = CONSTANTS;

export function createLiputanViews(ctx) {
  const { store, state, dom } = ctx;
  const navigate = (...a) => ctx.navigate(...a);
  const preserveScroll = (...a) => (ctx.preserveScroll ? ctx.preserveScroll(...a) : a[0]?.());
  const setInlineNotice = (...a) => ctx.setInlineNotice(...a);
  const bindCommonItemButtons = (...a) => ctx.bindCommonItemButtons(...a);
  const openScheduleFormPage = (...a) => ctx.openScheduleFormPage(...a);
  const openRapatFormPage = (...a) => ctx.openRapatFormPage(...a);
  const attachSearchSuggestions = (...a) => ctx.attachSearchSuggestions(...a);
  const buildJadwalSuggestions = (...a) => ctx.buildJadwalSuggestions(...a);

  function renderDashboard() {
    const items = store.getItems();
    const meetings = store.getRapat();
    const dewanCount = store.getDewan().length;
    const peliputCount = store.getPeliput().length;
    const today = new Date();
    const todayISO = toISODate(today);
    const upcomingCount = items.filter((it) => (it.tanggal || "") >= todayISO).length;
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

    const upcomingItems = [...items]
      .sort((a, b) => {
        const aUp = (a.tanggal || "") >= todayISO ? 0 : 1;
        const bUp = (b.tanggal || "") >= todayISO ? 0 : 1;
        if (aUp !== bUp) return aUp - bUp;
        if (aUp === 0) return `${a.tanggal} ${a.waktu}`.localeCompare(`${b.tanggal} ${b.waktu}`);
        return `${b.tanggal} ${b.waktu}`.localeCompare(`${a.tanggal} ${a.waktu}`);
      })
      .slice(0, 6);

    dom.main.innerHTML = `
      <div class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
            <p class="mt-0.5 text-[13px] text-slate-500">${esc(formatDateFull(todayISO))}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" id="dash-add-rapat-btn" class="btn-secondary">
              ${icon("userCheck", "w-4 h-4")}
              <span>Buat Agenda Rapat</span>
            </button>
            <button type="button" id="dash-add-btn" class="btn-primary">
              ${icon("plus", "w-4 h-4")}
              <span>Tambah Jadwal</span>
            </button>
          </div>
        </div>

        <section aria-label="Statistik Operasional" class="border border-slate-200 rounded-lg overflow-hidden bg-white">
          <div class="grid grid-cols-2 xl:grid-cols-4" data-motion-stagger>
            <button type="button" data-kpi-nav="jadwal" data-kpi-scope="mendatang" class="px-5 py-4 text-left hover:bg-slate-50 transition-colors border-b border-r xl:border-b-0 border-slate-200">
              <div class="text-xs font-medium text-slate-500">Jadwal Mendatang</div>
              <div class="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-slate-900 tabular-nums" data-motion-count="${upcomingCount}">${upcomingCount}</div>
              <p class="mt-1.5 text-xs text-slate-500">Agenda aktif &amp; hari ini</p>
            </button>

            <button type="button" data-kpi-nav="jadwal" class="px-5 py-4 text-left hover:bg-slate-50 transition-colors border-b xl:border-b-0 xl:border-r border-slate-200">
              <div class="text-xs font-medium text-slate-500">Total Jadwal Liputan</div>
              <div class="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-slate-900 tabular-nums" data-motion-count="${items.length}">${items.length}</div>
              <p class="mt-1.5 text-xs text-slate-500">Tercatat di sistem</p>
            </button>

            <button type="button" data-kpi-nav="dewan" class="px-5 py-4 text-left hover:bg-slate-50 transition-colors border-r border-slate-200">
              <div class="text-xs font-medium text-slate-500">Agenda Rapat &amp; Absensi</div>
              <div class="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-slate-900 tabular-nums" data-motion-count="${meetings.length}">${meetings.length}</div>
              <p class="mt-1.5 text-xs text-slate-500 tabular-nums">${dewanCount} anggota DPRD</p>
            </button>

            <button type="button" data-kpi-nav="peliput" class="px-5 py-4 text-left hover:bg-slate-50 transition-colors">
              <div class="text-xs font-medium text-slate-500">Tim Peliput Humas</div>
              <div class="mt-1.5 text-[28px] leading-none font-semibold tracking-[-0.03em] text-slate-900 tabular-nums" data-motion-count="${peliputCount}">${peliputCount}</div>
              <p class="mt-1.5 text-xs text-slate-500">Siap ditugaskan</p>
            </button>
          </div>
        </section>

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
              <button type="button" id="dash-wa-digest-btn" class="btn-secondary text-xs py-1.5 px-2.5 min-h-[32px] text-emerald-800 border-emerald-300 hover:bg-emerald-50">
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
                    const linked = store.findLinkedRapatForItem(item);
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
                          ${linked ? `<span class="text-[10.5px] font-semibold text-emerald-800 shrink-0">Absensi</span>` : ""}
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

        <section aria-label="Agenda Liputan & Kehadiran Terdekat" class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
          <div class="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-slate-900">Agenda Liputan &amp; Daftar Hadir Terdekat</h2>
            <button type="button" id="dash-to-jadwal" class="btn-ghost text-xs self-start sm:self-auto">
              <span>Lihat semua jadwal</span>
              ${icon("arrowRight", "w-3.5 h-3.5")}
            </button>
          </div>

          ${upcomingItems.length === 0 ? `
            <div class="p-8 text-center text-[13px] text-slate-500">
              Belum ada jadwal liputan tercatat.
            </div>
          ` : `
            <div class="divide-y divide-slate-200">
              ${upcomingItems.map((item) => {
                const linked = store.findLinkedRapatForItem(item);
                const attSum = linked ? store.getAttendanceSummary(linked.id) : null;
                return `
                  <div class="px-4 sm:px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-2">
                        ${renderCategoryBadge(item.kategori)}
                        ${renderPeliputStatusBadge(item.peliputStatus)}
                        ${linked ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">Hadir ${attSum.hadir}/${attSum.total}</span>` : ""}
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

                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button type="button" data-open-wa="${esc(item.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]" title="Kirim Info WhatsApp">
                        ${icon("message", "w-3.5 h-3.5 text-emerald-700")}
                        <span>Info WA</span>
                      </button>
                      ${linked ? `
                        <button type="button" data-open-attendance="${esc(linked.id)}" class="btn-primary text-xs py-1 px-2.5 min-h-[30px]">
                          ${icon("userCheck", "w-3.5 h-3.5")}
                          <span>Daftar Hadir</span>
                        </button>
                        <button type="button" data-download-meeting-pdf="${esc(linked.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]" title="Unduh PDF Daftar Hadir">
                          ${icon("fileText", "w-3.5 h-3.5")}
                          <span>PDF</span>
                        </button>
                      ` : `
                        <button type="button" data-activate-attendance="${esc(item.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]">
                          ${icon("userPlus", "w-3.5 h-3.5")}
                          <span>Aktifkan Absensi</span>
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

    dom.main.querySelector("#dash-add-rapat-btn")?.addEventListener("click", () => openRapatFormPage());
    dom.main.querySelector("#dash-add-btn")?.addEventListener("click", () => openScheduleFormPage());
    dom.main.querySelector("#dash-to-jadwal")?.addEventListener("click", () => navigate("jadwal"));
    dom.main.querySelectorAll("[data-kpi-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-kpi-nav");
        const sc = btn.getAttribute("data-kpi-scope");
        navigate(target, sc ? { scope: sc } : {});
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
      const todayScheduled = store.getItems().filter((it) => it.tanggal === todayISO);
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
            digestStatusEl.textContent = err?.message || "Gagal mengirim pengingat WA.";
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
            ? `Teks pengingat untuk ${due.length} jadwal hari ini disiapkan & disalin. Klik "Buka WA".`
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
        if (scope === "mendatang" && (item.tanggal || "") < todayIso) return false;
        if (scope === "riwayat" && (item.tanggal || "") >= todayIso) return false;
        if (state.jadwal.category !== "Semua" && item.kategori.toLowerCase() !== state.jadwal.category.toLowerCase()) return false;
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
      secondary: `${item.kategori} ${item.lokasi} ${item.pic} ${item.dresscode || ""} ${item.catatan}`
    }));
  }

  function renderJadwal() {
    const allItems = store.getItems();
    const todayIso = toISODate(new Date());
    const upcomingCount = allItems.filter((it) => (it.tanggal || "") >= todayIso).length;
    const historyCount = allItems.length - upcomingCount;
    const categories = store.getCategories();
    state.jadwal.category = ensureValidCategoryFilter(state.jadwal.category, categories);

    dom.main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-semibold tracking-tight text-slate-900">Jadwal Liputan &amp; Agenda</h1>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" id="jadwal-to-dewan" class="btn-secondary">
              ${icon("userCheck", "w-4 h-4")}
              <span>Kehadiran Dewan</span>
            </button>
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
            Riwayat (${historyCount})
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div class="relative md:col-span-8">
            ${icon("search", "w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none")}
            <input
              id="jadwal-search-input"
              type="text"
              value="${esc(state.jadwal.search)}"
              placeholder="Cari kegiatan, lokasi, dresscode, atau peliput..."
              class="field-input pl-9"
            />
          </div>
          <div class="md:col-span-4">
            <label for="jadwal-category-filter" class="sr-only">Filter Kategori</label>
            <select id="jadwal-category-filter" class="field-input">
              <option value="Semua" ${state.jadwal.category === "Semua" ? "selected" : ""}>Semua Kategori</option>
              ${categories.map((cat) => `<option value="${esc(cat)}" ${state.jadwal.category === cat ? "selected" : ""}>${esc(cat)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div id="jadwal-list-container"></div>
      </div>
    `;

    dom.main.querySelector("#jadwal-add-btn")?.addEventListener("click", () => openScheduleFormPage());
    dom.main.querySelector("#jadwal-to-dewan")?.addEventListener("click", () => navigate("dewan"));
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
        getSuggestions: (q) => buildJadwalSuggestions(q),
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

    renderJadwalListOnly();
  }

  function renderJadwalListOnly() {
    const container = document.getElementById("jadwal-list-container");
    if (!container) return;

    const filtered = getFilteredJadwalItems();

    if (filtered.length === 0) {
      const hasFilter = state.jadwal.search.trim() || state.jadwal.category !== "Semua";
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
        state.jadwal = { ...state.jadwal, search: "", category: "Semua", page: 1, confirmDeleteId: null };
        renderJadwal();
      });
      container.querySelector("#jadwal-empty-add")?.addEventListener("click", () => openScheduleFormPage());
      return;
    }

    const pg = paginateRows(filtered, state.jadwal.page, state.jadwal.pageSize);
    state.jadwal.page = pg.page;

    const renderCardFooter = (item, linked) => {
      if (state.jadwal.confirmDeleteId === item.id) {
        return `
          <div class="w-full flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-red-700">Hapus jadwal ini?</span>
            <div class="inline-flex items-center gap-1.5">
              <button type="button" data-confirm-delete-item="${esc(item.id)}" class="btn-danger text-xs py-1 px-2.5 min-h-[30px]">Ya, Hapus</button>
              <button type="button" data-cancel-delete-item class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]">Batal</button>
            </div>
          </div>
        `;
      }

      return `
        <div class="flex flex-wrap items-center gap-1.5 min-w-0">
          <button type="button" data-open-wa="${esc(item.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors" title="Kirim Info Penugasan WhatsApp">
            ${icon("message", "w-3.5 h-3.5")}
            <span>Info WA</span>
          </button>
          ${linked ? `
            <button type="button" data-open-attendance="${esc(linked.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]">
              ${icon("userCheck", "w-3.5 h-3.5")}
              <span>Hadir</span>
            </button>
            <button type="button" data-download-meeting-pdf="${esc(linked.id)}" class="btn-ghost text-xs py-1 px-2 min-h-[30px]" title="Unduh Daftar Hadir PDF">
              ${icon("fileText", "w-3.5 h-3.5")}
              <span>PDF</span>
            </button>
          ` : `
            <button type="button" data-activate-attendance="${esc(item.id)}" class="btn-secondary text-xs py-1 px-2.5 min-h-[30px]" title="Aktifkan daftar hadir anggota DPRD untuk agenda ini">
              ${icon("userPlus", "w-3.5 h-3.5")}
              <span>+ Absensi</span>
            </button>
          `}
        </div>
        <div class="inline-flex items-center gap-1 shrink-0">
          <button type="button" data-edit-id="${esc(item.id)}" class="p-1.5 rounded-md text-slate-600 hover:text-parliament-900 hover:bg-slate-200/70 transition-colors" title="Edit jadwal" aria-label="Edit jadwal">
            ${icon("pencil", "w-3.5 h-3.5")}
          </button>
          <button type="button" data-ask-delete-item="${esc(item.id)}" class="p-1.5 rounded-md text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors" title="Hapus jadwal" aria-label="Hapus jadwal">
            ${icon("trash", "w-3.5 h-3.5")}
          </button>
        </div>
      `;
    };

    container.innerHTML = `
      <div class="bg-white border border-slate-300 rounded-lg shadow-panel overflow-hidden">
        <div data-motion-stagger class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-4">
          ${pg.slice.map((item) => {
            const cStyle = getCategoryStyle(item.kategori);
            const isConfirmDel = state.jadwal.confirmDeleteId === item.id;
            const linked = store.findLinkedRapatForItem(item);
            const attSum = linked ? store.getAttendanceSummary(linked.id) : null;
            return `
              <article class="card-elevate rounded-xl border ${isConfirmDel ? "border-red-300 bg-red-50/40" : "border-slate-200 bg-white"} overflow-hidden flex flex-col justify-between transition-colors">
                <div>
                  <div class="h-1 w-full" style="background-color:${cStyle.dot}" aria-hidden="true"></div>
                  <div class="p-4 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                        ${renderCategoryBadge(item.kategori)}
                        ${renderPeliputStatusBadge(item.peliputStatus)}
                      </div>
                      <button
                        type="button"
                        data-toggle-publik="${esc(item.id)}"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors shrink-0 ${
                          item.tampilPublik !== false
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            : "border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }"
                      >
                        <span class="w-1.5 h-1.5 rounded-full ${item.tampilPublik !== false ? "bg-emerald-600" : "bg-slate-400"}"></span>
                        <span>${item.tampilPublik !== false ? "Publik" : "Internal"}</span>
                      </button>
                    </div>

                    <div class="flex items-center justify-between gap-2 text-xs font-semibold text-parliament-900 tabular-nums">
                      <span class="inline-flex items-center gap-1.5">
                        ${icon("clock", "w-3.5 h-3.5 text-slate-500 shrink-0")}
                        <span>${esc(formatDateShort(item.tanggal))} · ${esc(item.waktu)} WIB</span>
                      </span>
                      ${linked ? `<span class="text-[11px] font-semibold text-emerald-700 shrink-0">Hadir ${attSum.hadir}/${attSum.total}</span>` : ""}
                    </div>

                    <button type="button" data-open-detail="${esc(item.id)}" class="block w-full text-left text-[14.5px] font-bold text-parliament-900 hover:text-parliament-700 hover:underline leading-snug line-clamp-2">
                      ${esc(item.judul)}
                    </button>

                    <div class="pt-0.5 space-y-1.5 text-xs text-slate-600">
                      <div class="flex items-start gap-1.5 min-w-0">
                        ${icon("mapPin", "w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5")}
                        <span class="line-clamp-2">${esc(item.lokasi)}</span>
                      </div>
                      <div class="flex items-center gap-1.5 min-w-0">
                        ${icon("users", "w-3.5 h-3.5 text-slate-400 shrink-0")}
                        <span class="truncate font-medium text-slate-800">${esc(item.pic)}</span>
                      </div>
                      ${item.dresscode ? `
                        <div class="inline-flex items-center gap-1 text-parliament-800 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-md font-medium max-w-full">
                          ${icon("shirt", "w-3 h-3 text-parliament-700 shrink-0")}
                          <span class="truncate">${esc(item.dresscode)}</span>
                        </div>
                      ` : ""}
                    </div>
                  </div>
                </div>

                <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                  ${renderCardFooter(item, linked)}
                </div>
              </article>
            `;
          }).join("")}
        </div>

        ${renderPaginationFooter({ ...pg, pageSize: state.jadwal.pageSize, prefix: "jadwal", pageSizeOptions: [6, 9, 12, 18] })}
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

    container.querySelector("#jadwal-prev-page")?.addEventListener("click", () => {
      state.jadwal.page = Math.max(1, state.jadwal.page - 1);
      renderJadwalListOnly();
    });
    container.querySelector("#jadwal-next-page")?.addEventListener("click", () => {
      state.jadwal.page += 1;
      renderJadwalListOnly();
    });
    container.querySelector("#jadwal-page-size")?.addEventListener("change", (e) => {
      state.jadwal.pageSize = Number(e.target.value) || 9;
      state.jadwal.page = 1;
      renderJadwalListOnly();
    });

    bindCommonItemButtons(container);
  }

  return {
    renderDashboard,
    renderJadwal,
    renderJadwalListOnly
  };
}
