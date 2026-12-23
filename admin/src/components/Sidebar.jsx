import React from "react";
import {
  Archive,
  BarChart3,
  Calendar,
  Kanban,
  Landmark,
  LayoutDashboard,
  Settings,
  UserCheck,
  Users,
  X
} from "lucide-react";

const PRIMARY_ITEMS = [
  { key: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { key: "jadwal", label: "Jadwal Liputan", Icon: Calendar, badgeKey: "jadwal" },
  { key: "produksi", label: "Produksi Konten", Icon: Kanban, badgeKey: "produksi" },
  { key: "arsip", label: "Berita & Publikasi", Icon: Archive, badgeKey: "arsip" },
  { key: "laporan", label: "Analitik & Laporan", Icon: BarChart3 }
];

const SECONDARY_ITEMS = [
  { key: "dewan", label: "Kehadiran Dewan", Icon: UserCheck, badgeKey: "dewan" },
  { key: "peliput", label: "Tim Peliput", Icon: Users, badgeKey: "peliput" }
];

export default function Sidebar({
  isOpen,
  activeNav,
  badges,
  branding,
  onNavigate,
  onOpenSettings,
  onClose
}) {
  return (
    <>
      <div
        id="sidebar-overlay"
        onClick={onClose}
        className={`fixed inset-0 z-[35] bg-zinc-950/35 backdrop-blur-[1px] ${isOpen ? "" : "hidden "}lg:hidden transition-opacity touch-none`}
        aria-hidden="true"
      />

      <aside
        id="sidebar"
        aria-label="Navigasi Utama"
        className={`fixed inset-y-0 left-0 z-40 w-64 lg:w-60 h-[100dvh] bg-[#FAFAFA] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col border-r border-zinc-200 dark:border-zinc-800 transform ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 transition-transform duration-200 ease-out`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("dashboard");
            }}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="w-8 h-8 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border border-zinc-900 dark:border-zinc-700 flex items-center justify-center shrink-0 overflow-hidden">
              {branding?.logoDataUrl ? (
                <img src={branding.logoDataUrl} alt={`Logo ${branding.orgName || "DPRD"}`} className="w-full h-full object-contain p-1 bg-white" />
              ) : (
                <Landmark className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 leading-tight">
              <span className="block text-[13.5px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 truncate">
                Panel Humas
              </span>
            </div>
          </a>
          <button
            id="sidebar-close-btn"
            type="button"
            onClick={onClose}
            className="lg:hidden p-2 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
            aria-label="Tutup menu navigasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto overscroll-contain" aria-label="Menu Modul">
          {PRIMARY_ITEMS.map(({ key, label, Icon, badgeKey }) => {
            const active = activeNav === key;
            return (
              <button
                key={key}
                type="button"
                data-nav={key}
                aria-current={active ? "page" : undefined}
                onClick={() => onNavigate(key)}
                className={`nav-item ${active ? "is-active" : ""}`}
              >
                <Icon className="nav-icon w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">{label}</span>
                {badgeKey && <span className="nav-count">{badges?.[badgeKey] ?? 0}</span>}
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1">
            {SECONDARY_ITEMS.map(({ key, label, Icon, badgeKey }) => {
              const active = activeNav === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-nav={key}
                  aria-current={active ? "page" : undefined}
                  onClick={() => onNavigate(key)}
                  className={`nav-item ${active ? "is-active" : ""}`}
                >
                  <Icon className="nav-icon w-4 h-4 shrink-0" />
                  <span className="flex-1 truncate">{label}</span>
                  {badgeKey && <span className="nav-count">{badges?.[badgeKey] ?? 0}</span>}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="p-2.5 border-t border-zinc-200 dark:border-zinc-800 space-y-2 shrink-0">
          <button
            id="btn-data-backup"
            type="button"
            onClick={() => {
              onClose?.();
              onOpenSettings?.();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors"
          >
            <Settings className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
            <span className="flex-1 text-left truncate">Pengaturan &amp; Integrasi</span>
          </button>
          <div className="px-2.5 pb-1 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
            <div className="font-medium text-zinc-700 dark:text-zinc-200 truncate">{branding?.orgName || "DPRD Kabupaten Brebes"}</div>
            <div className="truncate text-zinc-500 dark:text-zinc-400">{branding?.subtitle || "Sekretariat DPRD"}</div>
          </div>
        </div>
      </aside>
    </>
  );
}
