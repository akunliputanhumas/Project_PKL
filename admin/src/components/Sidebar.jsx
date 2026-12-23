import React from "react";
import {
  Archive,
  BarChart3,
  Calendar,
  Kanban,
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
  const logoSrc = branding?.logoDataUrl || "./logo-dprd-brebes.svg";

  return (
    <>
      <div
        id="sidebar-overlay"
        onClick={onClose}
        className={`fixed inset-0 z-[35] bg-[#070C18]/45 backdrop-blur-[2px] ${isOpen ? "" : "hidden "}lg:hidden transition-opacity touch-none`}
        aria-hidden="true"
      />

      <aside
        id="sidebar"
        aria-label="Navigasi Utama"
        className={`fixed inset-y-0 left-0 z-40 w-64 lg:w-60 h-[100dvh] bg-white dark:bg-[#0D1526] text-[#0F1E33] dark:text-slate-100 flex flex-col border-r border-[#DCE3EE] dark:border-[#1E2E4A] transform ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 transition-transform duration-200 ease-out`}
      >
        <div className="h-[3px] bg-gradient-to-r from-[#0F2942] via-[#C49A45] to-[#B91C1C] shrink-0" aria-hidden="true" />
        <div className="h-14 px-4 flex items-center justify-between border-b border-[#E4EAF3] dark:border-[#1E2E4A] shrink-0">
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("dashboard");
            }}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="w-9 h-9 rounded-lg bg-[#F4F7FC] dark:bg-[#152238] border border-[#D4DFEE] dark:border-[#263858] p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
              <img src={logoSrc} alt={`Logo ${branding?.orgName || "DPRD Kabupaten Brebes"}`} className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="block text-[13.5px] font-bold tracking-tight text-[#0F2942] dark:text-slate-50 truncate">
                Divisi Humas
              </span>
              <span className="block text-[10.5px] font-medium text-slate-500 dark:text-[#E5BE67] truncate">
                DPRD Kab. Brebes
              </span>
            </div>
          </a>
          <button
            id="sidebar-close-btn"
            type="button"
            onClick={onClose}
            className="lg:hidden p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#0F2942] dark:hover:text-white hover:bg-[#EEF3F9] dark:hover:bg-[#192844]"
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

          <div className="pt-3 mt-3 border-t border-[#E4EAF3] dark:border-[#1E2E4A] space-y-1">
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

        <div className="p-2.5 border-t border-[#E4EAF3] dark:border-[#1E2E4A] space-y-2 shrink-0 bg-[#F9FBFE] dark:bg-[#0B1120]/60">
          <button
            id="btn-data-backup"
            type="button"
            onClick={() => {
              onClose?.();
              onOpenSettings?.();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-[#0F2942] dark:hover:text-white hover:bg-[#EAF0F8] dark:hover:bg-[#16243D] transition-colors"
          >
            <Settings className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="flex-1 text-left truncate">Pengaturan &amp; Integrasi</span>
          </button>
          <div className="px-2.5 pb-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            <div className="font-semibold text-[#0F2942] dark:text-slate-200 truncate">{branding?.orgName || "DPRD Kabupaten Brebes"}</div>
            <div className="truncate text-slate-500 dark:text-slate-400">{branding?.subtitle || "Sekretariat DPRD"}</div>
          </div>
        </div>
      </aside>
    </>
  );
}
