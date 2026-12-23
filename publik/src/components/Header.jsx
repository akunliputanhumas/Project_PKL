import React, { useState } from "react";
import { Calendar, Monitor, Moon, Newspaper, Sun, UserCheck } from "./Icons.jsx";
import { formatDateLong, getTodayISO } from "../utils.js";

export default function Header({
  activeNav,
  latestNews,
  brandingLogoUrl,
  theme = "light",
  onToggleTheme,
  onNavigate,
  onOpenArticle
}) {
  const [logoError, setLogoError] = useState(false);
  const logoSrc = brandingLogoUrl && !logoError ? brandingLogoUrl : "./favicon.svg";
  const todayText = formatDateLong(getTodayISO());
  const isDark = theme === "dark";

  const tabs = [
    { key: "berita", label: "Berita", Icon: Newspaper },
    { key: "kehadiran", label: "Daftar Hadir", Icon: UserCheck },
    { key: "agenda", label: "Agenda", Icon: Calendar }
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 transition-colors">
      <div className="bg-zinc-950 dark:bg-zinc-900 text-zinc-200 border-b border-zinc-800">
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
        <div className="h-14 md:h-[64px] flex items-center justify-between gap-2.5 sm:gap-4">
          <a
            href="#berita"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("berita");
            }}
            className="flex items-center gap-2.5 sm:gap-3 min-w-0 group"
          >
            <img
              id="public-brand-logo"
              src={logoSrc}
              alt="Lambang DPRD"
              onError={() => setLogoError(true)}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded object-contain shrink-0"
            />
            <div className="min-w-0">
              <span
                id="public-brand-name"
                className="block font-serif text-[17px] sm:text-[22px] font-bold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50 group-hover:text-parliament-900 dark:group-hover:text-white transition-colors truncate leading-none"
              >
                Warta Parlemen
              </span>
              <span className="block text-[10px] sm:text-[10.5px] font-medium uppercase tracking-[0.11em] text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                DPRD Kabupaten Brebes
              </span>
            </div>
          </a>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 h-full">
            <nav className="hidden md:flex items-stretch h-full gap-1.5 mr-1" aria-label="Navigasi Portal Publik">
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

            <button
              type="button"
              data-nav="signage"
              onClick={() => onNavigate("signage")}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              aria-label="Buka Layar Ruang Sidang"
              title="Layar Ruang Sidang"
            >
              <Monitor className="w-4 h-4" />
            </button>

            <button
              id="public-theme-toggle"
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
              title={isDark ? "Mode Terang" : "Mode Gelap"}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-700" />}
              <span className="hidden sm:inline">{isDark ? "Terang" : "Gelap"}</span>
            </button>
          </div>
        </div>
      </div>

      <nav
        className="md:hidden border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/95 dark:bg-zinc-900/95 px-2.5 py-1.5"
        aria-label="Navigasi Mobile Portal Publik"
      >
        <div className="grid grid-cols-3 gap-1.5 max-w-[540px] mx-auto">
          {tabs.map(({ key, label, Icon }) => {
            const active = activeNav === key;
            return (
              <button
                key={key}
                type="button"
                data-nav={key}
                aria-current={active ? "page" : "false"}
                onClick={() => onNavigate(key)}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 shadow-sm"
                    : "text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
