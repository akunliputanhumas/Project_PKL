import React from "react";
import { LogOut, Menu, MessageSquare, Search, X } from "lucide-react";
import { computeInitials } from "../utils.js";

export default function Topbar({
  branding,
  operatorEmail,
  searchPlaceholder,
  onOpenSidebar,
  onToggleChatbot,
  onOpenSettings,
  onLogout
}) {
  return (
    <header id="topbar" className="sticky top-0 z-30 h-14 bg-white border-b border-zinc-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-4">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          id="sidebar-open-btn"
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden p-1.5 -ml-1 rounded-md text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 min-w-[36px] min-h-[36px] flex items-center justify-center shrink-0"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="relative flex-1 max-w-xl">
          <label htmlFor="global-search-input" className="sr-only">Pencarian cepat</label>
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="global-search-input"
            type="text"
            autoComplete="off"
            placeholder={searchPlaceholder || "Cari jadwal, berita, lokasi, atau anggota dewan..."}
            className="w-full h-9 pl-9 pr-9 py-1.5 rounded-md border border-zinc-200 bg-zinc-50 focus:bg-white text-[13px] text-zinc-950 placeholder:text-zinc-400 transition-colors focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 focus:outline-none"
          />
          <span
            id="global-search-shortcut"
            className="hidden sm:inline-flex items-center justify-center px-1.5 h-5 rounded border border-zinc-200 bg-white text-[11px] font-mono text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            /
          </span>
          <button
            id="global-search-clear"
            type="button"
            className="hidden absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100"
            aria-label="Hapus pencarian"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <div
            id="global-search-popover"
            className="hidden fixed sm:absolute left-4 right-4 sm:left-0 sm:right-0 top-[62px] sm:top-full sm:mt-1.5 bg-white border border-zinc-200 rounded-lg shadow-elevated z-40 overflow-hidden overscroll-contain"
            role="region"
            aria-label="Hasil pencarian cepat"
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          id="topbar-chatbot-btn"
          type="button"
          onClick={onToggleChatbot}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 text-xs font-medium text-zinc-800 transition-colors"
          title="Buka Chatbot Redaksi"
        >
          <MessageSquare className="w-3.5 h-3.5 text-zinc-700" />
          <span className="hidden sm:inline">Chatbot</span>
        </button>

        <button
          id="btn-org-settings"
          type="button"
          onClick={onOpenSettings}
          className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-zinc-100 transition-colors text-left"
        >
          <div className="w-7 h-7 rounded-md bg-zinc-900 text-white flex items-center justify-center text-[11px] font-semibold tracking-tight overflow-hidden shrink-0" aria-hidden="true">
            {branding?.logoDataUrl ? (
              <img src={branding.logoDataUrl} alt="Logo" className="w-full h-full object-contain p-0.5 bg-white" />
            ) : (
              computeInitials(branding?.orgName || "HD")
            )}
          </div>
          <span className="hidden md:inline text-xs font-medium text-zinc-700 max-w-[160px] truncate">
            {operatorEmail || branding?.roleLabel || "Pengaturan"}
          </span>
        </button>

        <button
          id="topbar-logout-btn"
          type="button"
          onClick={onLogout}
          className="p-2 rounded-md text-zinc-500 hover:text-red-700 hover:bg-red-50 transition-colors"
          aria-label="Keluar dari akun admin"
          title="Keluar"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
