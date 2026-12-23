import { ID_MONTHS, ID_MONTHS_SHORT } from "../constants.js";
import { filterAndRankByQuery, highlightSmartMatch } from "../fuzzy.js";
import { SHARE_ICONS } from "../share.js";
import {
  esc,
  safeHttpUrl,
  safeHttpsUrl,
  parseISODate,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  getInitials,
  getNewsCategoryList,
  buildArticleExcerpt,
  buildArticleBodyHtml,
  getPenulisLabel,
  getEditorLabel,
  getPublisherLabel,
  estimateReadMinutes,
  trackPublicArticleView,
  getArticleShareUrl,
  compareDewanByJabatan,
  icon
} from "../utils.js";

export function createBeritaViews(ctx) {
  const {
    state,
    getPublishedNews,
    getUpcomingAgendas,
    getSortedMeetings,
    renderErrorBanner,
    updateDocumentMeta
  } = ctx;

function getFeaturedCouncilMembers() {
  const active = state.dewan.filter((d) => d && d.aktif !== false);
  return [...active].sort(compareDewanByJabatan).slice(0, 4);
}

function renderSidebarWidgets(allNews, upcoming, _meetings, excludeArticleId = "") {
  const popularSource = allNews.filter((it) => it.id !== excludeArticleId);
  const popularFive = [...popularSource]
    .sort((a, b) => (Number(b.viewCount) || 0) - (Number(a.viewCount) || 0) || String(b.publishedAt || b.tanggal || "").localeCompare(String(a.publishedAt || a.tanggal || "")))
    .slice(0, 5);
  const nextThree = upcoming.slice(0, 3);
  const featuredDewan = getFeaturedCouncilMembers();

  let dewanWidgetHtml = "";
  if (featuredDewan.length > 0) {
    dewanWidgetHtml = `
      <section class="space-y-2.5">
        <div class="news-section-head">
          <h2 class="news-section-title">Pimpinan DPRD</h2>
          <button type="button" data-nav-jump="kehadiran" class="text-xs font-semibold text-red-700 hover:underline">Daftar Hadir &rarr;</button>
        </div>
        <div class="divide-y divide-slate-200/80">
          ${featuredDewan
            .map((m) => {
              const photo = safeHttpUrl(m.fotoUrl);
              return `
                <button type="button" data-dewan-detail="${esc(m.id)}" class="group w-full text-left py-2.5 flex items-center gap-3 hover:opacity-90 transition-opacity">
                  ${
                    photo
                      ? `<div class="w-10 h-11 rounded-[2px] overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                          <img src="${esc(photo)}" alt="${esc(m.nama)}" loading="lazy" data-dewan-img="true" class="w-full h-full object-cover object-top" />
                          <div class="hidden w-full h-full bg-slate-100 text-zinc-950 font-bold text-xs items-center justify-center">${esc(getInitials(m.nama))}</div>
                        </div>`
                      : `<div class="w-10 h-11 rounded-[2px] bg-slate-100 text-zinc-950 border border-slate-200 font-bold text-xs flex items-center justify-center shrink-0">${esc(getInitials(m.nama))}</div>`
                  }
                  <div class="min-w-0 flex-1">
                    <div class="text-[13px] font-semibold text-slate-900 group-hover:text-red-700 transition-colors truncate">${esc(m.nama)}</div>
                    <div class="text-xs text-slate-500 truncate">${esc(m.jabatan || "Anggota DPRD")}</div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      </section>
    `;
  }

  return `
    <aside class="lg:col-span-4 lg:pl-7 lg:border-l lg:border-slate-200 space-y-8" aria-label="Informasi Lainnya">
      <section class="space-y-1">
        <div class="news-section-head">
          <h2 class="news-section-title">${excludeArticleId ? "Berita Lainnya" : "Terpopuler"}</h2>
        </div>
        ${
          popularFive.length
            ? `<ol class="divide-y divide-slate-200/80">
                ${popularFive
                  .map((it, idx) => `
                    <li class="py-3 first:pt-2.5">
                      <a href="#berita/${esc(encodeURIComponent(it.id))}" data-open-article="${esc(it.id)}" class="group flex items-start gap-3">
                        <span class="font-serif text-[26px] font-bold leading-none tabular-nums w-7 shrink-0 ${idx < 3 ? "text-red-700" : "text-slate-300"} pt-0.5">
                          ${String(idx + 1).padStart(2, "0")}
                        </span>
                        <div class="min-w-0 flex-1">
                          <div class="font-serif text-[15.5px] font-bold text-slate-900 group-hover:text-red-700 transition-colors leading-[1.32] line-clamp-2">
                            ${esc(it.judul)}
                          </div>
                          <div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span class="font-bold uppercase tracking-wide text-red-700">${esc(it.kategori)}</span>
                            <span aria-hidden="true">&middot;</span>
                            <span class="font-mono tabular-nums">${esc(formatDateShort(it.publishedAt || it.tanggal))}</span>
                          </div>
                        </div>
                      </a>
                    </li>
                  `)
                  .join("")}
              </ol>`
            : `<p class="py-3 text-xs text-slate-500">Belum ada berita lainnya.</p>`
        }
      </section>

      <section class="space-y-2">
        <div class="news-section-head">
          <h2 class="news-section-title">Agenda Mendatang</h2>
          ${upcoming.length ? `<button type="button" data-nav-jump="agenda" class="text-xs font-semibold text-red-700 hover:underline">Semua &rarr;</button>` : ""}
        </div>
        ${
          nextThree.length
            ? `<div class="divide-y divide-slate-200/80">
                ${nextThree
                  .map((ag) => {
                    const dt = parseISODate(ag.tanggal);
                    const dayNum = dt ? String(dt.getDate()).padStart(2, "0") : "—";
                    const monthShort = dt ? ID_MONTHS_SHORT[dt.getMonth()] : "";
                    return `
                      <button type="button" data-open-agenda="${esc(ag.id)}" class="group w-full text-left py-3 flex items-start gap-3">
                        <div class="w-11 shrink-0 rounded-[2px] bg-zinc-900 text-white py-1.5 text-center">
                          <div class="text-sm font-bold leading-none tabular-nums">${esc(dayNum)}</div>
                          <div class="mt-0.5 text-[9.5px] font-bold uppercase tracking-wider text-zinc-300">${esc(monthShort)}</div>
                        </div>
                        <div class="min-w-0 flex-1">
                          <div class="text-[13px] font-semibold text-slate-900 group-hover:text-red-700 transition-colors leading-snug line-clamp-2">${esc(ag.judul)}</div>
                          <div class="mt-0.5 text-xs text-slate-500 truncate tabular-nums">${esc(formatTimeWib(ag.waktu))} &middot; ${esc(ag.lokasi || "Gedung DPRD")}</div>
                        </div>
                      </button>
                    `;
                  })
                  .join("")}
              </div>`
            : `<p class="py-3 text-xs text-slate-500 leading-relaxed">Belum ada agenda mendatang.</p>`
        }
      </section>

      ${dewanWidgetHtml}
    </aside>
  `;
}

function renderArticlePageView() {
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();
  const item = state.jadwal.find((j) => j.id === state.articleId && String(j.status || "") === "Publikasi");

  if (!item) {
    updateDocumentMeta(null);
    const stillLoading = !state.loaded.jadwal && state.syncStatus === "syncing";
    return `
      ${renderErrorBanner()}
      <div class="py-16 px-6 text-center max-w-lg mx-auto">
        <h1 class="font-serif text-2xl font-bold text-slate-900">
          ${stillLoading ? "Memuat halaman berita..." : "Berita tidak ditemukan"}
        </h1>
        <p class="mt-2 text-sm text-slate-500 leading-relaxed">
          ${stillLoading ? "Mengambil naskah berita dari server." : "Tautan berita yang Anda buka tidak tersedia atau belum dipublikasikan."}
        </p>
        <a href="#berita" data-nav-jump="berita" class="btn-primary mt-6">
          ${icon("arrowLeft", "w-4 h-4")}
          Kembali ke Berita
        </a>
      </div>
    `;
  }

  updateDocumentMeta(item);

  const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
  const bodyHtml = buildArticleBodyHtml(item);
  const penulisName = getPenulisLabel(item);
  const editorName = getEditorLabel(item);
  const publisherName = getPublisherLabel(item);
  const shareUrl = getArticleShareUrl(item.id);
  const shareSummary = `${item.judul}\n${shareUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareSummary)}`;
  const related = allNews.filter((n) => n.id !== item.id).slice(0, 3);
  const readMins = estimateReadMinutes(item);

  return `
    <div id="read-progress-bar" class="fixed top-0 left-0 z-50 h-[3px] bg-red-700 transition-[width] duration-75" style="width:0%;"></div>
    ${renderErrorBanner()}

    <div class="news-sheet p-4 sm:p-7 lg:p-9">
      <div class="mb-5 pb-3 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
        <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5">
          <a href="#berita" data-nav-jump="berita" class="hover:text-zinc-950 font-medium transition-colors">Beranda</a>
          <span aria-hidden="true">/</span>
          <a href="#berita" data-nav-jump="berita" class="hover:text-zinc-950 font-medium transition-colors">Berita</a>
          <span aria-hidden="true">/</span>
          <span class="font-bold text-red-700">${esc(item.kategori)}</span>
        </nav>
        <a href="#berita" data-nav-jump="berita" class="inline-flex items-center gap-1 font-semibold text-[#3C3A36] hover:text-zinc-950 transition-colors">
          ${icon("arrowLeft", "w-3.5 h-3.5")}
          <span>Indeks Berita</span>
        </a>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div class="lg:col-span-8 min-w-0">
          <article>
            <header class="pb-5 border-b border-zinc-200">
              <h1 class="font-serif text-[28px] sm:text-[36px] lg:text-[42px] font-bold text-zinc-950 leading-[1.13] tracking-[-0.02em] text-balance">
                ${esc(item.judul)}
              </h1>

              ${item.subJudul ? `<p class="mt-3.5 text-[16px] sm:text-[18px] text-[#3C3A36] leading-[1.6] text-pretty">${esc(item.subJudul)}</p>` : ""}

              <div class="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-slate-600">
                  <span class="font-bold uppercase tracking-[0.06em] text-red-700">${esc(item.kategori)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <time class="font-mono text-xs tabular-nums text-slate-700">${esc(formatDateLong(item.tanggal))}, ${esc(formatTimeWib(item.waktu))}</time>
                  <span aria-hidden="true">&middot;</span>
                  <span class="font-mono text-xs tabular-nums">${readMins} mnt baca</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11.5px] font-semibold transition-colors">
                    <span class="w-3 h-3 flex items-center justify-center text-emerald-700 [&>svg]:w-3 [&>svg]:h-3">${SHARE_ICONS.whatsapp}</span>
                    <span>WhatsApp</span>
                  </a>
                  <button type="button" id="article-jump-share" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-slate-200 bg-slate-50 hover:border-zinc-900 text-slate-700 text-[11.5px] font-semibold transition-colors">
                    ${icon("share", "w-3 h-3")}
                    <span>Bagikan</span>
                  </button>
                </div>
              </div>
              ${item.lokasi ? `<div class="mt-2 text-xs text-slate-500 inline-flex items-center gap-1.5">${icon("pin", "w-3.5 h-3.5 text-red-700 shrink-0")}<span>${esc(item.lokasi)}</span></div>` : ""}
            </header>

            ${
              thumbUrl
                ? `<figure class="mt-6 mb-8 overflow-hidden border border-slate-200 bg-slate-50 rounded-[2px]">
                    <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="block" title="Buka gambar asli di tab baru">
                      <img
                        src="${esc(thumbUrl)}"
                        alt="${esc(item.judul)}"
                        class="w-full h-auto max-h-[540px] object-contain mx-auto"
                      />
                    </a>
                    <figcaption class="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-600">
                      <span><strong class="font-semibold text-slate-900">Foto:</strong> ${esc(item.thumbnailCaption || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes")}</span>
                      <div class="flex items-center gap-3.5 shrink-0">
                        <button type="button" id="article-download-photo" class="inline-flex items-center gap-1 text-zinc-950 font-semibold hover:underline transition-colors">
                          ${icon("download", "w-3.5 h-3.5")}
                          <span>Unduh foto</span>
                        </button>
                        <a href="${esc(thumbUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 hover:underline transition-colors">
                          <span>Lihat penuh</span>
                        </a>
                      </div>
                    </figcaption>
                  </figure>`
                : `<div class="mt-6"></div>`
            }

            <div class="article-prose">
              ${bodyHtml}
            </div>

            <footer class="mt-10 rounded-[2px] bg-slate-50 border border-slate-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[13px] text-slate-600">
              <div class="flex flex-wrap items-center gap-x-5 gap-y-1">
                <span>Penulis: <strong class="font-semibold text-slate-900">${esc(penulisName)}</strong></span>
                <span>Editor: <strong class="font-semibold text-slate-900">${esc(editorName)}</strong></span>
              </div>
              <div class="text-xs font-medium text-slate-500">${esc(publisherName)}</div>
            </footer>

            <section id="article-share-section" class="mt-6 pt-5 border-t border-zinc-200 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <span class="text-xs font-bold uppercase tracking-[0.06em] text-[#3C3A36]">Bagikan Berita</span>
                <div class="flex flex-wrap items-center gap-2">
                  <a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-[2px] border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold transition-colors">
                    <span class="w-3.5 h-3.5 flex items-center justify-center text-emerald-700 [&>svg]:w-3.5 [&>svg]:h-3.5">${SHARE_ICONS.whatsapp}</span>
                    <span>WhatsApp</span>
                  </a>
                  <button type="button" id="article-copy-link" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-[2px] border border-zinc-300 bg-white hover:border-zinc-900 text-[#14161A] text-xs font-semibold transition-colors">
                    ${icon("copy", "w-3.5 h-3.5")}
                    <span>Salin Tautan</span>
                  </button>
                </div>
              </div>
              <div id="article-share-status" class="hidden rounded-[2px] bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-900"></div>
            </section>
          </article>

          ${
            related.length
              ? `<section class="mt-12 space-y-5">
                  <div class="news-section-head">
                    <h2 class="news-section-title">Berita Terkait</h2>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    ${related
                      .map((rel) => {
                        const relThumb = safeHttpsUrl(rel.thumbnailUrl);
                        return `
                          <article class="group card-interactive flex flex-col">
                            ${
                              relThumb
                                ? `<a href="#berita/${esc(encodeURIComponent(rel.id))}" data-open-article="${esc(rel.id)}" class="news-photo-frame block w-full aspect-[16/10]">
                                    <img src="${esc(relThumb)}" alt="${esc(rel.judul)}" loading="lazy" />
                                    <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-red-700 text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">${esc(rel.kategori)}</span>
                                  </a>`
                                : ""
                            }
                            <div class="mt-2.5 flex-1">
                              <div class="font-mono text-[11px] text-[#57534E] tabular-nums">${esc(formatDateShort(rel.publishedAt || rel.tanggal))}</div>
                              <h3 class="mt-1 font-serif text-[16px] font-bold text-[#14161A] leading-snug line-clamp-3">
                                <a href="#berita/${esc(encodeURIComponent(rel.id))}" data-open-article="${esc(rel.id)}" class="group-hover:text-red-700 transition-colors">
                                  ${esc(rel.judul)}
                                </a>
                              </h3>
                            </div>
                          </article>
                        `;
                      })
                      .join("")}
                  </div>
                </section>`
              : ""
          }
        </div>

        ${renderSidebarWidgets(allNews, upcoming, meetings, item.id)}
      </div>
    </div>
  `;
}

function renderBeritaView() {
  updateDocumentMeta(null);
  const allNews = getPublishedNews();
  const upcoming = getUpcomingAgendas();
  const meetings = getSortedMeetings();

  const categories = ["Semua", ...getNewsCategoryList(allNews, state.referensi.kategori)];
  const months = ["Semua", ...Array.from(new Set(allNews.map((n) => String(n.tanggal || "").slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)))).sort().reverse()];

  if (!categories.includes(state.berita.category)) state.berita.category = "Semua";
  if (!months.includes(state.berita.month)) state.berita.month = "Semua";

  const q = state.berita.search.trim();
  const byDropdown = allNews.filter((item) => {
    if (state.berita.category !== "Semua" && String(item.kategori || "").trim() !== state.berita.category) return false;
    if (state.berita.month !== "Semua" && !String(item.tanggal || "").startsWith(state.berita.month)) return false;
    return true;
  });
  const filtered = q
    ? filterAndRankByQuery(byDropdown, q, (item) => ({
        primary: item.judul || "",
        secondary: `${item.subJudul || ""} ${item.kategori || ""} ${item.lokasi || ""} ${item.penulis || ""} ${item.editor || ""} ${item.publisher || ""} ${item.ringkasan || ""}`
      }))
    : byDropdown;

  const totalPages = Math.max(1, Math.ceil(filtered.length / state.berita.pageSize));
  state.berita.page = Math.min(Math.max(1, state.berita.page), totalPages);
  const startIdx = (state.berita.page - 1) * state.berita.pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + state.berita.pageSize);
  const hasActiveFilter = Boolean(q || state.berita.category !== "Semua" || state.berita.month !== "Semua");
  const showFrontComplex = state.berita.page === 1 && !hasActiveFilter && pageItems.length > 0;
  const lead = showFrontComplex
    ? (pageItems.find((it) => Boolean(safeHttpsUrl(it.thumbnailUrl))) || pageItems[0])
    : null;
  const nonLeadItems = lead ? pageItems.filter((it) => it.id !== lead.id) : pageItems;
  const subLeads = showFrontComplex ? nonLeadItems.slice(0, 2) : [];
  const spotlight = showFrontComplex ? nonLeadItems.slice(2, 6) : [];
  const fokusItems = showFrontComplex && allNews.length >= 6
    ? allNews.slice(3, 7)
    : [];
  const streamItems = showFrontComplex
    ? (nonLeadItems.length > 4 ? allNews.slice(1) : nonLeadItems)
    : pageItems;

  const formatMonthOpt = (ym) => {
    if (ym === "Semua") return "Semua Bulan";
    const [y, m] = ym.split("-");
    const idx = Number(m) - 1;
    return `${ID_MONTHS[idx] || m} ${y}`;
  };

  let frontComplexHtml = "";
  if (lead) {
    const thumbUrl = safeHttpsUrl(lead.thumbnailUrl);
    const pubDate = formatDateLong(lead.publishedAt || lead.tanggal);
    const excerpt = buildArticleExcerpt(lead);
    const leadReadMins = estimateReadMinutes(lead);

    frontComplexHtml = `
      <section aria-label="Headline Utama" class="news-sheet p-4 sm:p-6 mb-6">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
          <div class="${spotlight.length ? "lg:col-span-8" : "lg:col-span-12"} min-w-0">
            <article class="group card-interactive relative rounded-[2px] overflow-hidden bg-zinc-900 flex flex-col sm:block sm:aspect-[16/9]">
              ${
                thumbUrl
                  ? `<a href="#berita/${esc(encodeURIComponent(lead.id))}" data-open-article="${esc(lead.id)}" class="news-hero-media block relative aspect-[16/10] sm:aspect-auto sm:absolute sm:inset-0 overflow-hidden bg-zinc-900">
                      <img src="${esc(thumbUrl)}" alt="${esc(lead.judul)}" />
                      <div class="hidden sm:block hero-scrim absolute inset-0" aria-hidden="true"></div>
                    </a>`
                  : `<div class="h-44 sm:h-auto sm:absolute sm:inset-0 bg-gradient-to-br from-[#0B1F3A] to-[#132D52]" aria-hidden="true"></div>`
              }
              <div class="relative sm:absolute sm:inset-x-0 sm:bottom-0 z-10 p-4 sm:p-7 bg-zinc-900 sm:bg-transparent pointer-events-none">
                <div class="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                  <span class="px-2.5 py-0.5 rounded-[2px] bg-red-700 text-white font-bold uppercase tracking-[0.1em] text-[10px]">${esc(lead.kategori)}</span>
                  <span class="font-mono text-[11px] tabular-nums">${esc(pubDate)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span class="font-mono text-[11px] tabular-nums">${leadReadMins} mnt baca</span>
                </div>

                <h1 class="mt-2 font-serif text-[21px] sm:text-[31px] font-bold leading-[1.16] tracking-[-0.02em] text-white text-balance">
                  <a href="#berita/${esc(encodeURIComponent(lead.id))}" data-open-article="${esc(lead.id)}" class="pointer-events-auto hover:text-zinc-300 transition-colors">
                    ${esc(lead.judul)}
                  </a>
                </h1>

                <p class="mt-2 text-[13.5px] sm:text-[14.5px] text-slate-200/90 leading-[1.58] line-clamp-2 max-w-2xl">
                  ${esc(excerpt)}
                </p>
              </div>
            </article>

            ${
              subLeads.length
                ? `<div class="mt-5 pt-5 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-5">
                    ${subLeads
                      .map((sub) => {
                        const subThumb = safeHttpsUrl(sub.thumbnailUrl);
                        return `
                          <article data-gsap-hero class="group card-interactive flex flex-col">
                            ${
                              subThumb
                                ? `<a href="#berita/${esc(encodeURIComponent(sub.id))}" data-open-article="${esc(sub.id)}" class="news-photo-frame block w-full aspect-[16/10]">
                                    <img src="${esc(subThumb)}" alt="${esc(sub.judul)}" loading="lazy" />
                                    <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-zinc-900/90 text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">${esc(sub.kategori)}</span>
                                  </a>`
                                : ""
                            }
                            <div class="mt-3">
                              <div class="font-mono text-[11px] text-[#57534E] tabular-nums">${esc(formatDateShort(sub.publishedAt || sub.tanggal))} &middot; ${estimateReadMinutes(sub)} mnt baca</div>
                              <h2 class="mt-1 font-serif text-[18px] font-bold text-zinc-950 leading-[1.26] tracking-[-0.015em] line-clamp-2">
                                <a href="#berita/${esc(encodeURIComponent(sub.id))}" data-open-article="${esc(sub.id)}" class="group-hover:text-red-700 transition-colors">
                                  ${esc(sub.judul)}
                                </a>
                              </h2>
                              <p class="mt-1.5 text-[13px] text-[#57534E] leading-[1.55] line-clamp-2">
                                ${esc(buildArticleExcerpt(sub))}
                              </p>
                            </div>
                          </article>
                        `;
                      })
                      .join("")}
                  </div>`
                : ""
            }
          </div>

          ${
            spotlight.length
              ? `<div data-gsap-hero class="lg:col-span-4 lg:pl-6 lg:border-l lg:border-zinc-200 flex flex-col">
                  <div class="news-section-head">
                    <h2 class="news-section-title">Sorotan Utama</h2>
                  </div>
                  <div class="divide-y divide-zinc-200">
                    ${spotlight
                      .map((sp) => {
                        const spThumb = safeHttpsUrl(sp.thumbnailUrl);
                        return `
                          <article class="group card-interactive py-3.5 first:pt-3 last:pb-1 flex items-start gap-3">
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center gap-1.5 text-[11px] text-zinc-500">
                                <span class="font-bold uppercase tracking-wide text-red-700">${esc(sp.kategori)}</span>
                                <span aria-hidden="true">&middot;</span>
                                <span class="font-mono tabular-nums">${esc(formatDateShort(sp.publishedAt || sp.tanggal))}</span>
                              </div>
                              <h3 class="mt-1 font-serif text-[15px] sm:text-[15.5px] font-bold text-zinc-950 leading-[1.3] line-clamp-3">
                                <a href="#berita/${esc(encodeURIComponent(sp.id))}" data-open-article="${esc(sp.id)}" class="group-hover:text-red-700 transition-colors">
                                  ${esc(sp.judul)}
                                </a>
                              </h3>
                            </div>
                            ${
                              spThumb
                                ? `<a href="#berita/${esc(encodeURIComponent(sp.id))}" data-open-article="${esc(sp.id)}" class="news-photo-frame block w-[86px] sm:w-[104px] aspect-[4/3] shrink-0 mt-0.5">
                                    <img src="${esc(spThumb)}" alt="${esc(sp.judul)}" loading="lazy" />
                                  </a>`
                                : ""
                            }
                          </article>
                        `;
                      })
                      .join("")}
                  </div>
                </div>`
              : ""
          }
        </div>
      </section>
    `;
  }

  const fokusBandHtml = fokusItems.length
    ? `
      <section aria-label="Fokus Kegiatan Dewan" class="mb-6 bg-zinc-900 border-t-2 border-zinc-800 rounded-md p-4 sm:p-6 text-white">
        <div class="pb-3 mb-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="w-1.5 h-4 rounded-[1px] bg-red-600 shrink-0" aria-hidden="true"></span>
            <h2 class="text-xs font-bold uppercase tracking-[0.1em] text-zinc-100">Fokus Kegiatan Dewan</h2>
          </div>
          <span class="font-mono text-[11px] text-zinc-400">Pilihan Redaksi</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          ${fokusItems
            .map((fk) => {
              const fkThumb = safeHttpsUrl(fk.thumbnailUrl);
              return `
                <article class="group card-interactive flex flex-col">
                  ${
                    fkThumb
                      ? `<a href="#berita/${esc(encodeURIComponent(fk.id))}" data-open-article="${esc(fk.id)}" class="news-photo-frame block w-full aspect-[16/10] bg-[#132D52]">
                          <img src="${esc(fkThumb)}" alt="${esc(fk.judul)}" loading="lazy" />
                          <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-red-700 text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">${esc(fk.kategori)}</span>
                        </a>`
                      : ""
                  }
                  <div class="mt-3">
                    <div class="font-mono text-[11px] text-slate-300/80 tabular-nums">${esc(formatDateShort(fk.publishedAt || fk.tanggal))}</div>
                    <h3 class="mt-1 font-serif text-[16px] font-bold text-white leading-[1.3] line-clamp-3">
                      <a href="#berita/${esc(encodeURIComponent(fk.id))}" data-open-article="${esc(fk.id)}" class="group-hover:text-zinc-300 transition-colors">
                        ${esc(fk.judul)}
                      </a>
                    </h3>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      </section>
    `
    : "";

  const feedHtml = streamItems.length
    ? `
      <div>
        <div class="news-section-head mb-2">
          <h2 class="news-section-title">${state.berita.category === "Semua" ? "Berita Terkini" : esc(state.berita.category)}</h2>
          <span class="font-mono text-xs text-[#57534E] tabular-nums">${filtered.length} artikel</span>
        </div>

        <div class="divide-y divide-zinc-200 stagger-grid">
          ${streamItems
            .map((item) => {
              const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
              const excerpt = buildArticleExcerpt(item);
              const readMins = estimateReadMinutes(item);
              return `
                <article class="group card-interactive py-5 first:pt-4 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start">
                  ${
                    thumbUrl
                      ? `<a href="#berita/${esc(encodeURIComponent(item.id))}" data-open-article="${esc(item.id)}" class="news-photo-frame block w-full sm:w-[235px] aspect-[16/10] shrink-0">
                          <img src="${esc(thumbUrl)}" alt="${esc(item.judul)}" loading="lazy" />
                        </a>`
                      : ""
                  }
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#57534E]">
                      <span class="font-bold uppercase tracking-wide text-red-700">${esc(item.kategori)}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span class="font-mono tabular-nums">${esc(formatDateShort(item.publishedAt || item.tanggal))}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span class="font-mono tabular-nums">${readMins} mnt baca</span>
                    </div>

                    <h3 class="mt-1.5 font-serif text-[20px] sm:text-[21px] font-bold text-zinc-950 leading-[1.26] tracking-[-0.015em] line-clamp-2 text-balance">
                      <a href="#berita/${esc(encodeURIComponent(item.id))}" data-open-article="${esc(item.id)}" class="group-hover:text-red-700 transition-colors">
                        ${esc(item.judul)}
                      </a>
                    </h3>

                    <p class="mt-2 text-[13.5px] text-[#3C3A36] leading-[1.6] line-clamp-2 text-pretty">
                      ${esc(excerpt)}
                    </p>

                    ${item.lokasi ? `
                      <div class="mt-2 text-[11.5px] text-[#57534E] truncate">
                        ${esc(item.lokasi)}
                      </div>
                    ` : ""}
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      </div>
    `
    : "";

  const emptyHtml = !filtered.length
    ? `
      <div class="py-16 px-6 text-center border border-zinc-200 rounded-[2px] bg-zinc-50">
        <div class="font-serif text-xl font-bold text-[#14161A]">
          ${allNews.length ? "Tidak ada berita yang sesuai pencarian" : "Belum ada publikasi berita"}
        </div>
        <p class="mt-1.5 text-sm text-[#57534E] leading-relaxed max-w-md mx-auto">
          ${
            allNews.length
              ? "Ubah kata kunci pencarian atau pilih rubrik lainnya."
              : "Berita yang telah diterbitkan akan ditampilkan di halaman ini."
          }
        </p>
        ${
          allNews.length
            ? `<button type="button" id="berita-reset-filter" class="btn-secondary mt-4">Reset Filter</button>`
            : ""
        }
      </div>
    `
    : "";

  const paginationHtml = totalPages > 1
    ? `
      <nav aria-label="Navigasi Halaman Berita" class="mt-6 pt-4 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span class="text-[#57534E] tabular-nums">
          Menampilkan <strong class="text-[#14161A]">${startIdx + 1}–${Math.min(startIdx + pageItems.length, filtered.length)}</strong> dari <strong class="text-[#14161A]">${filtered.length}</strong> artikel
        </span>
        <div class="flex items-center gap-2">
          <button type="button" id="berita-prev-page" class="btn-secondary text-xs py-1.5 px-3" ${state.berita.page <= 1 ? "disabled" : ""}>
            ${icon("arrowLeft", "w-3.5 h-3.5")}
            Sebelumnya
          </button>
          <span class="text-[#3C3A36] font-semibold px-1 tabular-nums">${state.berita.page} / ${totalPages}</span>
          <button type="button" id="berita-next-page" class="btn-secondary text-xs py-1.5 px-3" ${state.berita.page >= totalPages ? "disabled" : ""}>
            Berikutnya
            ${icon("arrowRight", "w-3.5 h-3.5")}
          </button>
        </div>
      </nav>
    `
    : "";

  return `
    ${renderErrorBanner()}

    <section aria-label="Kanal Rubrik dan Pencarian Berita" class="news-sheet px-3.5 sm:px-5 mb-5">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-4">
        <div class="relative min-w-0 flex-1 border-b lg:border-b-0 border-zinc-200">
          <div class="flex items-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar pr-8">
            ${categories
              .map((cat) => `
                <button type="button" data-berita-cat="${esc(cat)}" class="rubric-tab ${cat === state.berita.category ? "is-active" : ""}">
                  ${esc(cat === "Semua" ? "Berita Utama" : cat)}
                </button>
              `)
              .join("")}
          </div>
          <div class="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white via-white/80 to-transparent" aria-hidden="true"></div>
        </div>

        <div class="flex flex-col min-[420px]:flex-row items-stretch min-[420px]:items-center gap-2 py-2 lg:py-1.5 shrink-0 w-full lg:w-auto">
          <div class="relative flex-1 lg:w-[225px] min-w-0">
            <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none">${icon("search", "w-3.5 h-3.5")}</span>
            <input id="berita-search" type="search" maxlength="120" value="${esc(state.berita.search)}" placeholder="Cari berita..." class="w-full h-9 rounded-md border border-zinc-200 bg-zinc-50 pl-8 pr-8 text-xs text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-zinc-900 transition-colors" />
            <button type="button" id="berita-search-clear" aria-label="Hapus pencarian berita" class="${state.berita.search.trim() ? "" : "hidden "}absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-400 hover:text-zinc-900">
              ${icon("x", "w-3.5 h-3.5")}
            </button>
          </div>
          <select id="berita-month" aria-label="Filter Bulan" class="w-full min-[420px]:w-auto h-9 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-700 focus:outline-none focus:bg-white focus:border-zinc-900 transition-colors shrink-0">
            ${months.map((m) => `<option value="${esc(m)}" ${m === state.berita.month ? "selected" : ""}>${esc(formatMonthOpt(m))}</option>`).join("")}
          </select>
        </div>
      </div>
    </section>

    <div id="berita-results-zone">
      ${frontComplexHtml}
      ${fokusBandHtml}

      <section class="news-sheet p-4 sm:p-6 lg:p-7">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div class="lg:col-span-8 min-w-0">
            ${feedHtml}
            ${paginationHtml}
            ${emptyHtml}
          </div>

          ${renderSidebarWidgets(allNews, upcoming, meetings)}
        </div>
      </section>
    </div>
  `;
}


  return { renderSidebarWidgets, renderArticlePageView, renderBeritaView };
}
