import React, { useEffect, useRef, useState } from "react";
import { Calendar, Monitor, Moon, Newspaper, Sun, UserCheck } from "./Icons.jsx";
import { formatDateLong, getTodayISO } from "../utils.js";

export default function Header({
  activeNav,
  latestNews,
  brandingLogoUrl,
  showAgendaNav = true,
  theme = "light",
  readProgress = null,
  onToggleTheme,
  onNavigate,
  onOpenArticle
}) {
  const [logoError, setLogoError] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const headerRef = useRef(null);
  const logoSrc = brandingLogoUrl && !logoError ? brandingLogoUrl : "./logo-dprd-brebes.svg";
  const todayText = formatDateLong(getTodayISO());
  const isDark = theme === "dark";

  useEffect(() => {
    setLogoError(false);
  }, [brandingLogoUrl]);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return undefined;
    const syncHeight = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) {
        setHeaderHeight(h);
        document.documentElement.style.setProperty("--public-header-h", `${h}px`);
      }
    };
    syncHeight();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(syncHeight);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", syncHeight, { passive: true });
    return () => window.removeEventListener("resize", syncHeight);
  }, [showAgendaNav]);

  const tabs = [
    { key: "berita", label: "Berita", Icon: Newspaper },
    { key: "kehadiran", label: "Daftar Hadir", Icon: UserCheck },
    ...(showAgendaNav ? [{ key: "agenda", label: "Agenda", Icon: Calendar }] : [])
  ];

  return (
    <>
      <header
        ref={headerRef}
        id="public-fixed-header"
        className="fixed top-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0D1526]/95 backdrop-blur-md border-b border-[#DCE2EC] dark:border-[#1E2E4A] shadow-[0_1px_12px_-4px_rgba(15,41,66,0.08)] dark:shadow-[0_2px_16px_-4px_rgba(2,6,23,0.6)] transition-colors"
      >
        <div className="bg-gradient-to-r from-[#0B1F38] via-[#102A4B] to-[#0B1F38] text-slate-200 border-b border-[#C49A45]/40">
          <div className="max-w-[1220px] mx-auto px-3 sm:px-6 lg:px-8 h-7 sm:h-8 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="px-2 py-0.5 rounded-[3px] bg-[#B91C1C] text-white font-semibold uppercase tracking-[0.06em] text-[11px] leading-none shrink-0 shadow-sm">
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
                  className="truncate text-slate-100 hover:text-[#F0CF7F] transition-colors font-medium"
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
                  className="truncate text-slate-100 hover:text-[#F0CF7F] transition-colors font-medium"
                >
                  Portal Berita &amp; Informasi Publik — Divisi Humas DPRD Kabupaten Brebes
                </a>
              )}
            </div>
            <div className="hidden md:flex items-center gap-3 shrink-0 text-slate-300/85">
              <span id="topbar-today-date" className="tabular-nums">{todayText}</span>
              <span className="text-white/25" aria-hidden="true">|</span>
              <button
                type="button"
                data-nav="signage"
                onClick={() => onNavigate("signage")}
                className="text-[#F0CF7F] hover:text-white font-semibold transition-colors"
              >
                Layar Ruang Sidang
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-[1220px] mx-auto px-3 sm:px-6 lg:px-8">
          <div className="h-[52px] sm:h-[58px] md:h-[66px] flex items-center justify-between gap-2.5 sm:gap-4">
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
                alt="Lambang DPRD Kabupaten Brebes"
                onError={() => setLogoError(true)}
                className="w-8 h-8 sm:w-10 sm:h-10 object-contain shrink-0 drop-shadow-sm"
              />
              <div className="min-w-0">
                <span
                  id="public-brand-name"
                  className="block font-serif text-[16px] sm:text-[21px] font-bold tracking-[-0.02em] text-[#0F2942] dark:text-slate-50 group-hover:text-[#1A436B] dark:group-hover:text-[#F0CF7F] transition-colors truncate leading-none"
                >
                  DPRD Kabupaten Brebes
                </span>
                <span className="block text-[11px] sm:text-xs font-semibold uppercase tracking-[0.1em] text-[#64748B] dark:text-[#E5BE67] mt-0.5 sm:mt-1 truncate leading-tight">
                  Divisi Humas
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
                className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#D8E0EC] dark:border-[#243656] bg-[#F5F7FB] dark:bg-[#132038] text-[#0F2942] dark:text-[#E2E8F0] hover:bg-[#EAF0F8] dark:hover:bg-[#1B2C4B] transition-colors"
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
                className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-lg border border-[#D8E0EC] dark:border-[#243656] bg-[#F5F7FB] dark:bg-[#132038] text-[#0F2942] dark:text-[#F1F5F9] hover:bg-[#EAF0F8] dark:hover:bg-[#1B2C4B] text-xs font-semibold transition-colors"
              >
                {isDark ? <Sun className="w-4 h-4 text-[#F0CF7F]" /> : <Moon className="w-4 h-4 text-[#0F2942]" />}
                <span className="hidden sm:inline">{isDark ? "Terang" : "Gelap"}</span>
              </button>
            </div>
          </div>
        </div>

        <nav
          className="md:hidden border-t border-[#E2E8F0] dark:border-[#1E2E4A] bg-[#F5F7FB]/95 dark:bg-[#0B1324]/95 px-2.5 py-1"
          aria-label="Navigasi Mobile Portal Publik"
        >
          <div className={`grid ${tabs.length === 2 ? "grid-cols-2" : "grid-cols-3"} gap-1.5 max-w-[540px] mx-auto`}>
            {tabs.map(({ key, label, Icon }) => {
              const active = activeNav === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-nav={key}
                  aria-current={active ? "page" : "false"}
                  onClick={() => onNavigate(key)}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[#0F2942] text-white dark:bg-[#E5BE67] dark:text-[#0B1120] shadow-sm"
                      : "text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F2942] dark:hover:text-white hover:bg-white/80 dark:hover:bg-[#17253F]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {typeof readProgress === "number" && (
          <div
            id="read-progress-bar"
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-[3px] bg-[#B91C1C] dark:bg-[#E5BE67] transition-[width] duration-75 pointer-events-none"
            style={{ width: `${Math.min(100, Math.max(0, readProgress))}%` }}
          />
        )}
      </header>
      <div
        aria-hidden="true"
        className="w-full shrink-0 h-[138px] md:h-[99px]"
        style={headerHeight > 0 ? { height: `${headerHeight}px` } : undefined}
      />
    </>
  );
}
