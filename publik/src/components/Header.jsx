import React, { useState } from "react";
import { formatDateLong, getTodayISO } from "../utils.js";

export default function Header({ activeNav, latestNews, brandingLogoUrl, onNavigate, onOpenArticle }) {
  const [logoError, setLogoError] = useState(false);
  const logoSrc = brandingLogoUrl && !logoError ? brandingLogoUrl : "./favicon.svg";
  const todayText = formatDateLong(getTodayISO());

  const tabs = [
    { key: "berita", label: "Berita" },
    { key: "kehadiran", label: "Daftar Hadir" },
    { key: "agenda", label: "Agenda" }
  ];

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-zinc-200">
      <div className="bg-zinc-950 text-zinc-200 border-b border-zinc-800">
        <div className="max-w-[1220px] mx-auto px-3 sm:px-6 lg:px-8 h-8 flex items-center justify-between gap-3 text-[11px]">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="px-1.5 py-0.5 rounded-[2px] bg-red-700 text-white font-semibold uppercase tracking-[0.06em] text-[10px] shrink-0">
              Terkini
            </span>
            {latestNews ? (
              <a
                id="topbar-breaking-link"
                href={`#berita/${encodeURIComponent(latestNews.id)}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenArticle(latestNews.id);
                }}
                className="truncate text-zinc-200 hover:text-white transition-colors font-medium"
              >
                {latestNews.judul}
              </a>
            ) : (
              <a
                id="topbar-breaking-link"
                href="#berita"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("berita");
                }}
                className="truncate text-zinc-200 hover:text-white transition-colors font-medium"
              >
                Portal Berita Resmi &amp; Informasi Kedewanan DPRD Kabupaten Brebes
              </a>
            )}
          </div>
          <div className="hidden md:flex items-center gap-3 shrink-0 text-zinc-400">
            <span id="topbar-today-date" className="tabular-nums">{todayText}</span>
            <span className="text-zinc-700" aria-hidden="true">|</span>
            <button
              type="button"
              data-nav="signage"
              onClick={() => onNavigate("signage")}
              className="text-zinc-200 hover:text-white font-medium transition-colors"
            >
              Layar Ruang Sidang
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1220px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="h-14 sm:h-[64px] flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="#berita"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("berita");
            }}
            className="flex items-center gap-2 sm:gap-3 min-w-0 group"
          >
            <img
              id="public-brand-logo"
              src={logoSrc}
              alt="Lambang DPRD"
              onError={() => setLogoError(true)}
              className="w-7 h-7 sm:w-9 sm:h-9 rounded object-contain shrink-0"
            />
            <div className="min-w-0">
              <span
                id="public-brand-name"
                className="block font-serif text-[15px] sm:text-[23px] font-bold tracking-[-0.02em] text-zinc-950 group-hover:text-parliament-900 transition-colors truncate leading-none"
              >
                Warta Parlemen
              </span>
              <span className="hidden sm:block text-[10.5px] font-medium uppercase tracking-[0.12em] text-zinc-500 mt-1 truncate">
                DPRD Kabupaten Brebes
              </span>
            </div>
          </a>

          <nav className="flex items-stretch h-full gap-0.5 sm:gap-1.5 shrink-0" aria-label="Navigasi Portal Publik">
            {tabs.map((tab) => {
              const active = activeNav === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-nav={tab.key}
                  aria-current={active ? "page" : "false"}
                  onClick={() => onNavigate(tab.key)}
                  className={`nav-tab ${active ? "is-active" : ""}`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
