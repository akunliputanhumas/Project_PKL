import React, { useMemo, useRef, useState } from "react";
import { ID_MONTHS } from "../constants.js";
import { filterAndRankByQuery } from "../fuzzy.js";
import {
  buildArticleExcerpt,
  estimateReadMinutes,
  formatDateLong,
  formatDateShort,
  getNewsCategoryList,
  safeHttpsUrl
} from "../utils.js";
import { ArrowLeft, ArrowRight, Search, X } from "../components/Icons.jsx";
import SidebarWidgets from "../components/SidebarWidgets.jsx";
import SearchSuggestPortal, { rankSuggestions } from "../components/SearchSuggestPortal.jsx";
import ResponsiveSelect from "../components/ResponsiveSelect.jsx";
import { scrollToTopSmooth } from "../motion.js";

export default function BeritaPage({
  allNews,
  upcoming,
  dewan,
  remoteCategories,
  filterState,
  showAgendaNav = true,
  onChangeFilter,
  onOpenArticle,
  onOpenAgenda,
  onOpenDewan,
  onNavigate
}) {
  const inputRef = useRef(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const suppressFocusRef = useRef(false);

  const categories = useMemo(
    () => ["Semua", ...getNewsCategoryList(allNews, remoteCategories)],
    [allNews, remoteCategories]
  );

  const months = useMemo(() => {
    const set = Array.from(
      new Set(allNews.map((n) => String(n.tanggal || "").slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)))
    )
      .sort()
      .reverse();
    return ["Semua", ...set];
  }, [allNews]);

  const activeCategory = categories.includes(filterState.category) ? filterState.category : "Semua";
  const activeMonth = months.includes(filterState.month) ? filterState.month : "Semua";
  const q = filterState.search.trim();

  const filtered = useMemo(() => {
    const byDropdown = allNews.filter((item) => {
      if (activeCategory !== "Semua" && String(item.kategori || "").trim() !== activeCategory) return false;
      if (activeMonth !== "Semua" && !String(item.tanggal || "").startsWith(activeMonth)) return false;
      return true;
    });
    if (!q) return byDropdown;
    return filterAndRankByQuery(byDropdown, q, (item) => ({
      primary: item.judul || "",
      secondary: `${item.subJudul || ""} ${item.kategori || ""} ${item.lokasi || ""} ${item.penulis || ""} ${item.editor || ""} ${item.publisher || ""} ${item.ringkasan || ""}`
    }));
  }, [allNews, activeCategory, activeMonth, q]);

  const suggestItems = useMemo(() => {
    if (!suggestOpen) return [];
    const candidates = allNews.map((n) => ({
      kind: "article",
      id: n.id,
      value: n.judul,
      title: n.judul,
      subtitle: `${formatDateShort(n.publishedAt || n.tanggal)}${n.lokasi ? ` · ${n.lokasi}` : ""}`,
      badge: n.kategori || "Berita"
    }));
    getNewsCategoryList(allNews, remoteCategories).forEach((cat) => {
      candidates.push({
        kind: "category",
        id: `cat:${cat}`,
        value: cat,
        title: cat,
        subtitle: "Saring berita berdasarkan rubrik ini",
        badge: "Rubrik"
      });
    });
    return rankSuggestions(candidates, filterState.search, 7);
  }, [suggestOpen, allNews, remoteCategories, filterState.search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / filterState.pageSize));
  const safePage = Math.min(Math.max(1, filterState.page), totalPages);
  const startIdx = (safePage - 1) * filterState.pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + filterState.pageSize);
  const hasActiveFilter = Boolean(q || activeCategory !== "Semua" || activeMonth !== "Semua");
  const showFrontComplex = safePage === 1 && !hasActiveFilter && pageItems.length > 0;
  const lead = showFrontComplex
    ? pageItems.find((it) => Boolean(safeHttpsUrl(it.thumbnailUrl))) || pageItems[0]
    : null;
  const nonLeadItems = lead ? pageItems.filter((it) => it.id !== lead.id) : pageItems;
  const subLeads = showFrontComplex ? nonLeadItems.slice(0, 2) : [];
  const spotlight = showFrontComplex ? nonLeadItems.slice(2, 6) : [];
  const fokusItems = showFrontComplex && allNews.length >= 6 ? allNews.slice(3, 7) : [];
  const streamItems = showFrontComplex ? (nonLeadItems.length > 4 ? allNews.slice(1) : nonLeadItems) : pageItems;

  const formatMonthOpt = (ym) => {
    if (ym === "Semua") return "Semua Bulan";
    const [y, m] = ym.split("-");
    return `${ID_MONTHS[Number(m) - 1] || m} ${y}`;
  };

  const handleSelectSuggestion = (chosen) => {
    setSuggestOpen(false);
    setActiveIdx(-1);
    if (!chosen) return;
    if (chosen.kind === "article") {
      onOpenArticle(chosen.id);
    } else if (chosen.kind === "category") {
      onChangeFilter({ category: chosen.value, search: "", page: 1 });
    } else {
      onChangeFilter({ search: chosen.value, page: 1 });
    }
  };

  const handleKeyDown = (e) => {
    const count = suggestItems.length;
    if (e.key === "ArrowDown" && suggestOpen && count > 0) {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % count);
    } else if (e.key === "ArrowUp" && suggestOpen && count > 0) {
      e.preventDefault();
      setActiveIdx((i) => (i <= 0 ? count - 1 : i - 1));
    } else if (e.key === "Enter" && suggestOpen) {
      if (activeIdx >= 0 && count > 0) {
        e.preventDefault();
        handleSelectSuggestion(suggestItems[activeIdx]);
      } else {
        setSuggestOpen(false);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (suggestOpen) {
        setSuggestOpen(false);
      } else if (filterState.search.trim()) {
        onChangeFilter({ search: "", page: 1 });
      } else {
        inputRef.current?.blur();
      }
    }
  };

  const leadThumb = lead ? safeHttpsUrl(lead.thumbnailUrl) : "";

  return (
    <>
      <section aria-label="Kanal Rubrik dan Pencarian Berita" className="news-sheet px-3.5 sm:px-5 mb-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-4">
          <div className="relative min-w-0 flex-1 border-b lg:border-b-0 border-zinc-200">
            <div className="flex items-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar pr-8">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  data-berita-cat={cat}
                  onClick={() => onChangeFilter({ category: cat, page: 1 })}
                  className={`rubric-tab ${cat === activeCategory ? "is-active" : ""}`}
                >
                  {cat === "Semua" ? "Berita Utama" : cat}
                </button>
              ))}
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white via-white/80 to-transparent" aria-hidden="true" />
          </div>

          <div className="flex flex-col min-[420px]:flex-row items-stretch min-[420px]:items-center gap-2 py-2 lg:py-1.5 shrink-0 w-full lg:w-auto">
            <div className={`relative flex-1 lg:w-[225px] min-w-0 ${suggestOpen ? "z-[46]" : ""}`}>
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none">
                <Search className="w-3.5 h-3.5" />
              </span>
              <input
                ref={inputRef}
                id="berita-search"
                type="search"
                maxLength={120}
                value={filterState.search}
                aria-expanded={suggestOpen}
                onFocus={() => {
                  if (suppressFocusRef.current) {
                    suppressFocusRef.current = false;
                    return;
                  }
                  setSuggestOpen(true);
                }}
                onClick={() => setSuggestOpen(true)}
                onChange={(e) => {
                  onChangeFilter({ search: e.target.value.slice(0, 120), page: 1 });
                  setSuggestOpen(true);
                  setActiveIdx(-1);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Cari berita..."
                className="w-full h-9 rounded-md border border-zinc-200 dark:border-[#243656] bg-zinc-50 dark:bg-[#132038] pl-8 pr-8 text-[15px] sm:text-xs text-zinc-950 dark:text-slate-100 placeholder:text-[#64748B] dark:placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-[#15243E] focus:border-zinc-900 dark:focus:border-[#E5BE67] transition-colors"
              />
              {filterState.search.trim() && (
                <button
                  type="button"
                  id="berita-search-clear"
                  aria-label="Hapus pencarian berita"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChangeFilter({ search: "", page: 1 });
                    setSuggestOpen(false);
                    suppressFocusRef.current = true;
                    inputRef.current?.focus({ preventScroll: true });
                    suppressFocusRef.current = false;
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-500 hover:text-zinc-900"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <ResponsiveSelect
              id="berita-month"
              ariaLabel="Filter Bulan"
              sheetTitle="Filter Bulan Publikasi"
              value={activeMonth}
              onChange={(val) => onChangeFilter({ month: val, page: 1 })}
              options={months.map((m) => ({ value: m, label: formatMonthOpt(m) }))}
              className="w-full min-[420px]:w-[156px] shrink-0"
              buttonClassName="h-9 rounded-md border border-zinc-200 dark:border-[#243656] bg-zinc-50 dark:bg-[#132038] px-2.5 text-xs font-medium text-zinc-800 dark:text-slate-100 hover:bg-white dark:hover:bg-[#182844] focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5BE67]"
            />
          </div>
        </div>
      </section>

      <SearchSuggestPortal
        isOpen={suggestOpen}
        anchorEl={inputRef.current}
        scopeLabel="Saran Berita & Rubrik"
        query={filterState.search}
        items={suggestItems}
        activeIndex={activeIdx}
        onSelect={handleSelectSuggestion}
        onClose={() => {
          setSuggestOpen(false);
          setActiveIdx(-1);
        }}
      />

      <div id="berita-results-zone">
        {lead && (
          <section aria-label="Headline Utama" className="news-sheet p-4 sm:p-6 mb-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
              <div className={`${spotlight.length ? "lg:col-span-8" : "lg:col-span-12"} min-w-0`}>
                <article className="group card-interactive relative rounded-[2px] overflow-hidden bg-zinc-900 flex flex-col sm:block sm:aspect-[16/9]">
                  {leadThumb ? (
                    <a
                      href={`#berita/${encodeURIComponent(lead.id)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenArticle(lead.id);
                      }}
                      className="news-hero-media block relative aspect-[16/10] sm:aspect-auto sm:absolute sm:inset-0 overflow-hidden bg-zinc-900"
                    >
                      <img src={leadThumb} alt={lead.judul} />
                      <div className="hidden sm:block hero-scrim absolute inset-0" aria-hidden="true" />
                    </a>
                  ) : (
                    <div className="h-44 sm:h-auto sm:absolute sm:inset-0 bg-gradient-to-br from-[#0B1F3A] to-[#132D52]" aria-hidden="true" />
                  )}
                  <div className="relative sm:absolute sm:inset-x-0 sm:bottom-0 z-10 p-4 sm:p-7 bg-zinc-900 sm:bg-transparent pointer-events-none">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                      <span className="px-2.5 py-0.5 rounded-[2px] bg-red-700 text-white font-bold uppercase tracking-[0.1em] text-[10px]">
                        {lead.kategori}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums">{formatDateLong(lead.publishedAt || lead.tanggal)}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="font-mono text-[11px] tabular-nums">{estimateReadMinutes(lead)} mnt baca</span>
                    </div>
                    <h1 className="mt-2 font-serif text-[21px] sm:text-[31px] font-bold leading-[1.16] tracking-[-0.02em] text-white text-balance">
                      <a
                        href={`#berita/${encodeURIComponent(lead.id)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenArticle(lead.id);
                        }}
                        className="pointer-events-auto hover:text-zinc-300 transition-colors"
                      >
                        {lead.judul}
                      </a>
                    </h1>
                    <p className="mt-2 text-[13.5px] sm:text-[14.5px] text-slate-200/90 leading-[1.58] line-clamp-2 max-w-2xl">
                      {buildArticleExcerpt(lead)}
                    </p>
                  </div>
                </article>

                {subLeads.length > 0 && (
                  <div className="mt-5 pt-5 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {subLeads.map((sub) => {
                      const subThumb = safeHttpsUrl(sub.thumbnailUrl);
                      return (
                        <article key={sub.id} data-gsap-hero className="group card-interactive flex flex-col">
                          {subThumb && (
                            <a
                              href={`#berita/${encodeURIComponent(sub.id)}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onOpenArticle(sub.id);
                              }}
                              className="news-photo-frame block w-full aspect-[16/10]"
                            >
                              <img src={subThumb} alt={sub.judul} loading="lazy" />
                              <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-zinc-900/90 text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">
                                {sub.kategori}
                              </span>
                            </a>
                          )}
                          <div className="mt-3">
                            <div className="font-mono text-[11px] text-[#57534E] tabular-nums">
                              {formatDateShort(sub.publishedAt || sub.tanggal)} &middot; {estimateReadMinutes(sub)} mnt baca
                            </div>
                            <h2 className="mt-1 font-serif text-[18px] font-bold text-zinc-950 leading-[1.26] tracking-[-0.015em] line-clamp-2">
                              <a
                                href={`#berita/${encodeURIComponent(sub.id)}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onOpenArticle(sub.id);
                                }}
                                className="group-hover:text-red-700 transition-colors"
                              >
                                {sub.judul}
                              </a>
                            </h2>
                            <p className="mt-1.5 text-[13px] text-[#57534E] leading-[1.55] line-clamp-2">
                              {buildArticleExcerpt(sub)}
                            </p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {spotlight.length > 0 && (
                <div data-gsap-hero className="lg:col-span-4 lg:pl-6 lg:border-l lg:border-zinc-200 flex flex-col">
                  <div className="news-section-head">
                    <h2 className="news-section-title">Sorotan Utama</h2>
                  </div>
                  <div className="divide-y divide-zinc-200">
                    {spotlight.map((sp) => {
                      const spThumb = safeHttpsUrl(sp.thumbnailUrl);
                      return (
                        <article key={sp.id} className="group card-interactive py-3.5 first:pt-3 last:pb-1 flex items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                              <span className="font-bold uppercase tracking-wide text-red-700">{sp.kategori}</span>
                              <span aria-hidden="true">&middot;</span>
                              <span className="font-mono tabular-nums">{formatDateShort(sp.publishedAt || sp.tanggal)}</span>
                            </div>
                            <h3 className="mt-1 font-serif text-[15px] sm:text-[15.5px] font-bold text-zinc-950 leading-[1.3] line-clamp-3">
                              <a
                                href={`#berita/${encodeURIComponent(sp.id)}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onOpenArticle(sp.id);
                                }}
                                className="group-hover:text-red-700 transition-colors"
                              >
                                {sp.judul}
                              </a>
                            </h3>
                          </div>
                          {spThumb && (
                            <a
                              href={`#berita/${encodeURIComponent(sp.id)}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onOpenArticle(sp.id);
                              }}
                              className="news-photo-frame block w-[86px] sm:w-[104px] aspect-[4/3] shrink-0 mt-0.5"
                            >
                              <img src={spThumb} alt={sp.judul} loading="lazy" />
                            </a>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {fokusItems.length > 0 && (
          <section aria-label="Fokus Kegiatan Dewan" className="mb-6 bg-gradient-to-br from-[#0B1E38] via-[#102A4C] to-[#0B182C] border border-[#1E3B63] border-t-2 border-t-[#C49A45] rounded-2xl p-4 sm:p-6 text-white shadow-lg">
            <div className="pb-3 mb-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-4 rounded-[1px] bg-[#E5BE67] shrink-0" aria-hidden="true" />
                <h2 className="text-xs font-bold uppercase tracking-[0.1em] text-slate-100">Fokus Kegiatan Dewan</h2>
              </div>
              <span className="font-mono text-[11px] text-[#E5BE67]">Pilihan Redaksi</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {fokusItems.map((fk) => {
                const fkThumb = safeHttpsUrl(fk.thumbnailUrl);
                return (
                  <article key={fk.id} className="group card-interactive flex flex-col">
                    {fkThumb && (
                      <a
                        href={`#berita/${encodeURIComponent(fk.id)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenArticle(fk.id);
                        }}
                        className="news-photo-frame block w-full aspect-[16/10] bg-[#132D52]"
                      >
                        <img src={fkThumb} alt={fk.judul} loading="lazy" />
                        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-red-700 text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">
                          {fk.kategori}
                        </span>
                      </a>
                    )}
                    <div className="mt-3">
                      <div className="font-mono text-[11px] text-slate-300/80 tabular-nums">
                        {formatDateShort(fk.publishedAt || fk.tanggal)}
                      </div>
                      <h3 className="mt-1 font-serif text-[16px] font-bold text-white leading-[1.3] line-clamp-3">
                        <a
                          href={`#berita/${encodeURIComponent(fk.id)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenArticle(fk.id);
                          }}
                          className="group-hover:text-zinc-300 transition-colors"
                        >
                          {fk.judul}
                        </a>
                      </h3>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <section className="news-sheet p-4 sm:p-6 lg:p-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-8 min-w-0">
              {streamItems.length > 0 ? (
                <div>
                  <div className="news-section-head mb-2">
                    <h2 className="news-section-title">{activeCategory === "Semua" ? "Berita Terkini" : activeCategory}</h2>
                    <span className="font-mono text-xs text-[#57534E] tabular-nums">{filtered.length} artikel</span>
                  </div>
                  <div className="divide-y divide-zinc-200 stagger-grid">
                    {streamItems.map((item) => {
                      const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
                      return (
                        <article key={item.id} className="group card-interactive py-5 first:pt-4 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start">
                          {thumbUrl && (
                            <a
                              href={`#berita/${encodeURIComponent(item.id)}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onOpenArticle(item.id);
                              }}
                              className="news-photo-frame block w-full sm:w-[235px] aspect-[16/10] shrink-0"
                            >
                              <img src={thumbUrl} alt={item.judul} loading="lazy" />
                            </a>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#57534E]">
                              <span className="font-bold uppercase tracking-wide text-red-700">{item.kategori}</span>
                              <span aria-hidden="true">&middot;</span>
                              <span className="font-mono tabular-nums">{formatDateShort(item.publishedAt || item.tanggal)}</span>
                              <span aria-hidden="true">&middot;</span>
                              <span className="font-mono tabular-nums">{estimateReadMinutes(item)} mnt baca</span>
                            </div>
                            <h3 className="mt-1.5 font-serif text-[20px] sm:text-[21px] font-bold text-zinc-950 leading-[1.26] tracking-[-0.015em] line-clamp-2 text-balance">
                              <a
                                href={`#berita/${encodeURIComponent(item.id)}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onOpenArticle(item.id);
                                }}
                                className="group-hover:text-red-700 transition-colors"
                              >
                                {item.judul}
                              </a>
                            </h3>
                            <p className="mt-2 text-[13.5px] text-[#3C3A36] leading-[1.6] line-clamp-2 text-pretty">
                              {buildArticleExcerpt(item)}
                            </p>
                            {item.lokasi && <div className="mt-2 text-[11.5px] text-[#57534E] truncate">{item.lokasi}</div>}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="py-16 px-6 text-center border border-zinc-200 rounded-[2px] bg-zinc-50">
                  <div className="font-serif text-xl font-bold text-[#14161A]">
                    {allNews.length ? "Tidak ada berita yang sesuai pencarian" : "Belum ada publikasi berita"}
                  </div>
                  <p className="mt-1.5 text-sm text-[#57534E] leading-relaxed max-w-md mx-auto">
                    {allNews.length
                      ? "Ubah kata kunci pencarian atau pilih rubrik lainnya."
                      : "Berita yang telah diterbitkan akan ditampilkan di halaman ini."}
                  </p>
                  {allNews.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChangeFilter({ search: "", category: "Semua", month: "Semua", page: 1 })}
                      className="btn-secondary mt-4"
                    >
                      Reset Filter
                    </button>
                  )}
                </div>
              )}

              {totalPages > 1 && (
                <nav aria-label="Navigasi Halaman Berita" className="mt-6 pt-4 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-[#57534E] tabular-nums">
                    Menampilkan <strong className="text-[#14161A]">{startIdx + 1}–{Math.min(startIdx + pageItems.length, filtered.length)}</strong> dari{" "}
                    <strong className="text-[#14161A]">{filtered.length}</strong> artikel
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        onChangeFilter({ page: Math.max(1, safePage - 1) });
                        scrollToTopSmooth(false);
                      }}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Sebelumnya
                    </button>
                    <span className="text-[#3C3A36] font-semibold px-1 tabular-nums">{safePage} / {totalPages}</span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        onChangeFilter({ page: safePage + 1 });
                        scrollToTopSmooth(false);
                      }}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      Berikutnya
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </nav>
              )}
            </div>

            <SidebarWidgets
              allNews={allNews}
              upcoming={upcoming}
              dewan={dewan}
              showAgendaNav={showAgendaNav}
              onOpenArticle={onOpenArticle}
              onOpenAgenda={onOpenAgenda}
              onOpenDewan={onOpenDewan}
              onNavigate={onNavigate}
            />
          </div>
        </section>
      </div>
    </>
  );
}
