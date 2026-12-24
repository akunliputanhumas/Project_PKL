import React from "react";
import { LogOut, Menu, MessageSquare, Moon, Search, Sun, X } from "lucide-react";

export default function Topbar({
  branding,
  operatorEmail,
  searchPlaceholder,
  theme = "light",
  onToggleTheme,
  onOpenSidebar,
  onToggleChatbot,
  onOpenSettings,
  onLogout
}) {
  const isDark = theme === "dark";
  const logoSrc = branding?.logoDataUrl || "./logo-dprd-brebes.svg";

  return (
    <header
      id="topbar"
      className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#0D1526]/95 backdrop-blur border-b border-[#DCE3EE] dark:border-[#1E2E4A] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5 sm:gap-4 transition-colors"
    >
      <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
        <button
          id="sidebar-open-btn"
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden p-1.5 -ml-1 rounded-lg text-[#0F2942] dark:text-slate-200 hover:bg-[#EEF3F9] dark:hover:bg-[#192844] min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="relative flex-1 max-w-xl">
          <label htmlFor="global-search-input" className="sr-only">Pencarian cepat</label>
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="global-search-input"
            type="text"
            autoComplete="off"
            placeholder={searchPlaceholder || "Cari jadwal liputan, agenda, lokasi, atau anggota dewan..."}
            className="w-full h-9 pl-9 pr-9 py-1.5 rounded-lg border border-[#D4DFEE] dark:border-[#243656] bg-[#F5F8FC] dark:bg-[#132038] focus:bg-white dark:focus:bg-[#15243E] text-[13px] text-[#0F1E33] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:border-[#0F2942] dark:focus:border-[#E5BE67] focus:ring-2 focus:ring-[#0F2942]/15 dark:focus:ring-[#E5BE67]/20 focus:outline-none"
          />
          <span
            id="global-search-shortcut"
            className="hidden sm:inline-flex items-center justify-center px-1.5 h-5 rounded border border-[#D4DFEE] dark:border-[#263858] bg-white dark:bg-[#0D1526] text-[11px] font-mono text-slate-400 dark:text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            /
          </span>
          <button
            id="global-search-clear"
            type="button"
            className="hidden absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-slate-400 hover:text-[#0F2942] dark:hover:text-white hover:bg-[#EEF3F9] dark:hover:bg-[#1D2E4C]"
            aria-label="Hapus pencarian"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <div
            id="global-search-popover"
            className="hidden fixed sm:absolute left-3 right-3 sm:left-0 sm:right-0 top-[62px] sm:top-full sm:mt-1.5 bg-white dark:bg-[#111B2E] border border-[#D4DFEE] dark:border-[#243656] rounded-xl shadow-elevated z-40 overflow-hidden overscroll-contain"
            role="region"
            aria-label="Hasil pencarian cepat"
          />
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          id="admin-theme-toggle"
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-lg border border-[#D4DFEE] dark:border-[#243656] bg-white dark:bg-[#152238] hover:bg-[#EEF3F9] dark:hover:bg-[#1D2F4E] text-[#0F2942] dark:text-[#E5BE67] transition-colors"
          aria-label={isDark ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
          title={isDark ? "Mode Terang" : "Mode Gelap"}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          id="topbar-chatbot-btn"
          type="button"
          onClick={onToggleChatbot}
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-9 px-2.5 rounded-lg border border-[#D4DFEE] dark:border-[#243656] bg-white dark:bg-[#152238] hover:bg-[#EEF3F9] dark:hover:bg-[#1D2F4E] text-xs font-semibold text-[#0F2942] dark:text-slate-100 transition-colors"
          aria-label="Buka Asisten Humas"
          title="Buka Asisten Humas"
        >
          <MessageSquare className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#0F2942] dark:text-[#E5BE67]" />
          <span className="hidden sm:inline">Chatbot</span>
        </button>

        <button
          id="btn-org-settings"
          type="button"
          onClick={onOpenSettings}
          className="flex items-center gap-2 min-h-[40px] sm:min-h-0 px-1.5 sm:px-2 py-1 rounded-lg hover:bg-[#EEF3F9] dark:hover:bg-[#152238] transition-colors text-left"
          aria-label="Pengaturan Instansi"
        >
          <div className="w-7 h-7 rounded-lg bg-[#F4F7FC] dark:bg-[#152238] border border-[#D4DFEE] dark:border-[#263858] p-0.5 flex items-center justify-center overflow-hidden shrink-0" aria-hidden="true">
            <img src={logoSrc} alt="Logo" className="w-full h-full object-contain" />
          </div>
          <span className="hidden md:inline text-xs font-semibold text-[#0F2942] dark:text-slate-200 max-w-[160px] truncate">
            {operatorEmail || branding?.roleLabel || "Pengaturan"}
          </span>
        </button>

        <button
          id="topbar-logout-btn"
          type="button"
          onClick={onLogout}
          className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors"
          aria-label="Keluar dari akun admin"
          title="Keluar"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
