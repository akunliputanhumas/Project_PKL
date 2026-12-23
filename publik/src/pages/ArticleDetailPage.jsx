import React, { useEffect, useState } from "react";
import { copyTextReliable, downloadOriginalImage } from "../share.js";
import { scrollToElementSmooth } from "../motion.js";
import {
  buildArticleBodyHtml,
  estimateReadMinutes,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  getArticleShareUrl,
  getEditorLabel,
  getPenulisLabel,
  getPublisherLabel,
  safeHttpsUrl,
  trackPublicArticleView
} from "../utils.js";
import { ArrowLeft, Copy, Download, MapPin, Share2, WhatsAppIcon } from "../components/Icons.jsx";
import SidebarWidgets from "../components/SidebarWidgets.jsx";
import PhotoLightbox from "../components/PhotoLightbox.jsx";

export default function ArticleDetailPage({
  articleId,
  jadwal,
  allNews,
  upcoming,
  dewan,
  loadedJadwal,
  syncStatus,
  showAgendaNav = true,
  onOpenArticle,
  onOpenAgenda,
  onOpenDewan,
  onNavigate
}) {
  const [readPct, setReadPct] = useState(0);
  const [shareStatus, setShareStatus] = useState("");
  const [dlLabel, setDlLabel] = useState("Unduh foto");
  const [downloading, setDownloading] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const item = jadwal.find((j) => j.id === articleId && String(j.status || "") === "Publikasi");

  useEffect(() => {
    if (item) trackPublicArticleView(item.id);
  }, [item]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
      setReadPct(Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100))));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!item) {
    const stillLoading = !loadedJadwal && syncStatus === "syncing";
    return (
      <div className="py-16 px-6 text-center max-w-lg mx-auto">
        <h1 className="font-serif text-2xl font-bold text-slate-900">
          {stillLoading ? "Memuat halaman berita..." : "Berita tidak ditemukan"}
        </h1>
        <p className="mt-2 text-sm text-slate-500 leading-relaxed">
          {stillLoading
            ? "Mengambil naskah berita dari server."
            : "Tautan berita yang Anda buka tidak tersedia atau belum dipublikasikan."}
        </p>
        <a
          href="#berita"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("berita");
          }}
          className="btn-primary mt-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Berita
        </a>
      </div>
    );
  }

  const thumbUrl = safeHttpsUrl(item.thumbnailUrl);
  const bodyHtml = buildArticleBodyHtml(item);
  const shareUrl = getArticleShareUrl(item.id);
  const waHref = `https://wa.me/?text=${encodeURIComponent(`${item.judul}\n${shareUrl}`)}`;
  const related = allNews.filter((n) => n.id !== item.id).slice(0, 3);

  const handleCopyLink = async () => {
    const ok = await copyTextReliable(shareUrl);
    setShareStatus(ok ? "Tautan berita berhasil disalin." : "Tidak dapat menyalin otomatis. Salin alamat URL dari bilah browser.");
    setTimeout(() => setShareStatus(""), 3200);
  };

  const handleDownloadPhoto = async () => {
    if (!thumbUrl || downloading) return;
    setDownloading(true);
    setDlLabel("Mengunduh...");
    try {
      await downloadOriginalImage(thumbUrl, `berita-${item.id || "dprd-brebes"}`);
      setDlLabel("Terunduh");
      setTimeout(() => setDlLabel("Unduh foto"), 1600);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div id="read-progress-bar" className="fixed top-0 left-0 z-50 h-[3px] bg-red-700 transition-[width] duration-75" style={{ width: `${readPct}%` }} />

      <div className="news-sheet p-4 sm:p-7 lg:p-9">
        <div className="mb-5 pb-3 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5">
            <a href="#berita" onClick={(e) => { e.preventDefault(); onNavigate("berita"); }} className="hover:text-zinc-950 font-medium transition-colors">
              Beranda
            </a>
            <span aria-hidden="true">/</span>
            <a href="#berita" onClick={(e) => { e.preventDefault(); onNavigate("berita"); }} className="hover:text-zinc-950 font-medium transition-colors">
              Berita
            </a>
            <span aria-hidden="true">/</span>
            <span className="font-bold text-red-700">{item.kategori}</span>
          </nav>
          <a
            href="#berita"
            onClick={(e) => { e.preventDefault(); onNavigate("berita"); }}
            className="inline-flex items-center gap-1 font-semibold text-[#3C3A36] hover:text-zinc-950 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Indeks Berita</span>
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-8 min-w-0">
            <article>
              <header className="pb-5 border-b border-zinc-200">
                <h1 className="font-serif text-[28px] sm:text-[36px] lg:text-[42px] font-bold text-zinc-950 leading-[1.13] tracking-[-0.02em] text-balance">
                  {item.judul}
                </h1>
                {item.subJudul && (
                  <p className="mt-3.5 text-[16px] sm:text-[18px] text-[#3C3A36] leading-[1.6] text-pretty">
                    {item.subJudul}
                  </p>
                )}

                <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-slate-600">
                    <span className="font-bold uppercase tracking-[0.06em] text-red-700">{item.kategori}</span>
                    <span aria-hidden="true">&middot;</span>
                    <time className="font-mono text-xs tabular-nums text-slate-700">
                      {formatDateLong(item.tanggal)}, {formatTimeWib(item.waktu)}
                    </time>
                    <span aria-hidden="true">&middot;</span>
                    <span className="font-mono text-xs tabular-nums">{estimateReadMinutes(item)} mnt baca</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11.5px] font-semibold transition-colors"
                    >
                      <WhatsAppIcon className="w-3 h-3 text-emerald-700" />
                      <span>WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => scrollToElementSmooth(document.getElementById("article-share-section"))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-slate-200 bg-slate-50 hover:border-zinc-900 text-slate-700 text-[11.5px] font-semibold transition-colors"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>Bagikan</span>
                    </button>
                  </div>
                </div>
                {item.lokasi && (
                  <div className="mt-2 text-xs text-slate-500 inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-red-700 shrink-0" />
                    <span>{item.lokasi}</span>
                  </div>
                )}
              </header>

              {thumbUrl ? (
                <figure className="mt-6 mb-8 overflow-hidden border border-[#DCE2EC] bg-[#F4F7FC] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="block w-full cursor-zoom-in focus:outline-none"
                    title="Klik untuk melihat foto ukuran penuh"
                  >
                    <img src={thumbUrl} alt={item.judul} className="w-full h-auto max-h-[540px] object-contain mx-auto" />
                  </button>
                  <figcaption className="px-4 py-2.5 bg-[#F8FAFD] border-t border-[#DCE2EC] flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-600">
                    <span>
                      <strong className="font-semibold text-[#0F1E33]">Foto:</strong>{" "}
                      {item.thumbnailCaption || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes"}
                    </span>
                    <div className="flex items-center gap-3.5 shrink-0">
                      <button
                        type="button"
                        disabled={downloading}
                        onClick={handleDownloadPhoto}
                        className="inline-flex items-center gap-1 text-[#0F2942] font-semibold hover:underline transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{dlLabel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0F2942] font-medium hover:underline transition-colors"
                      >
                        <span>Lihat penuh</span>
                      </button>
                    </div>
                  </figcaption>
                </figure>
              ) : (
                <div className="mt-6" />
              )}

              <div className="article-prose" dangerouslySetInnerHTML={{ __html: bodyHtml }} />

              <footer className="mt-10 rounded-[2px] bg-slate-50 border border-slate-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[13px] text-slate-600">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                  <span>Penulis: <strong className="font-semibold text-slate-900">{getPenulisLabel(item)}</strong></span>
                  <span>Editor: <strong className="font-semibold text-slate-900">{getEditorLabel(item)}</strong></span>
                </div>
                <div className="text-xs font-medium text-slate-500">{getPublisherLabel(item)}</div>
              </footer>

              <section id="article-share-section" className="mt-6 pt-5 border-t border-zinc-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold uppercase tracking-[0.06em] text-[#3C3A36]">Bagikan Berita</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-[2px] border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold transition-colors"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-700" />
                      <span>WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-[2px] border border-zinc-300 bg-white hover:border-zinc-900 text-[#14161A] text-xs font-semibold transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Tautan</span>
                    </button>
                  </div>
                </div>
                {shareStatus && (
                  <div className="rounded-[2px] bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-900">
                    {shareStatus}
                  </div>
                )}
              </section>
            </article>

            {related.length > 0 && (
              <section className="mt-12 space-y-5">
                <div className="news-section-head">
                  <h2 className="news-section-title">Berita Terkait</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {related.map((rel) => {
                    const relThumb = safeHttpsUrl(rel.thumbnailUrl);
                    return (
                      <article key={rel.id} className="group card-interactive flex flex-col">
                        {relThumb && (
                          <a
                            href={`#berita/${encodeURIComponent(rel.id)}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onOpenArticle(rel.id);
                            }}
                            className="news-photo-frame block w-full aspect-[16/10]"
                          >
                            <img src={relThumb} alt={rel.judul} loading="lazy" />
                            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-[2px] bg-red-700 text-white text-[9.5px] font-bold uppercase tracking-[0.08em]">
                              {rel.kategori}
                            </span>
                          </a>
                        )}
                        <div className="mt-2.5 flex-1">
                          <div className="font-mono text-[11px] text-[#57534E] tabular-nums">
                            {formatDateShort(rel.publishedAt || rel.tanggal)}
                          </div>
                          <h3 className="mt-1 font-serif text-[16px] font-bold text-[#14161A] leading-snug line-clamp-3">
                            <a
                              href={`#berita/${encodeURIComponent(rel.id)}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onOpenArticle(rel.id);
                              }}
                              className="group-hover:text-red-700 transition-colors"
                            >
                              {rel.judul}
                            </a>
                          </h3>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          <SidebarWidgets
            allNews={allNews}
            upcoming={upcoming}
            dewan={dewan}
            excludeArticleId={item.id}
            showAgendaNav={showAgendaNav}
            onOpenArticle={onOpenArticle}
            onOpenAgenda={onOpenAgenda}
            onOpenDewan={onOpenDewan}
            onNavigate={onNavigate}
          />
        </div>
      </div>

      <PhotoLightbox
        isOpen={lightboxOpen}
        src={thumbUrl}
        alt={item.judul}
        caption={item.thumbnailCaption || "Dokumentasi Humas Sekretariat DPRD Kabupaten Brebes"}
        downloadName={`berita-${item.id || "dprd-brebes"}`}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  );
}
