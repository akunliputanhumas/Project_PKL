import React from "react";

export default function Footer({ lastUpdated, onNavigate }) {
  const updatedText = lastUpdated
    ? `Diperbarui ${String(lastUpdated.getHours()).padStart(2, "0")}:${String(lastUpdated.getMinutes()).padStart(2, "0")} WIB`
    : "";

  return (
    <footer className="mt-auto bg-zinc-950 text-zinc-300 border-t border-zinc-800">
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="./favicon.svg"
            alt="Lambang DPRD Kabupaten Brebes"
            className="w-9 h-9 rounded bg-zinc-900 border border-zinc-800 p-1 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-serif text-[17px] font-bold text-white leading-tight truncate">
              Warta Parlemen — DPRD Kabupaten Brebes
            </div>
            <div id="public-brand-subtitle" className="text-xs text-zinc-400 mt-0.5 truncate">
              Portal Publikasi Berita Resmi Sekretariat DPRD Kabupaten Brebes
            </div>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium" aria-label="Navigasi Footer">
          <button type="button" data-nav="berita" onClick={() => onNavigate("berita")} className="text-zinc-300 hover:text-white transition-colors">
            Berita
          </button>
          <button type="button" data-nav="kehadiran" onClick={() => onNavigate("kehadiran")} className="text-zinc-300 hover:text-white transition-colors">
            Daftar Hadir
          </button>
          <button type="button" data-nav="agenda" onClick={() => onNavigate("agenda")} className="text-zinc-300 hover:text-white transition-colors">
            Agenda
          </button>
          <button type="button" data-nav="signage" onClick={() => onNavigate("signage")} className="text-zinc-300 hover:text-white transition-colors">
            Layar Ruang Sidang
          </button>
        </nav>
      </div>

      <div className="border-t border-zinc-900 bg-black/40">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
          <div>&copy; 2026 Sekretariat DPRD Kabupaten Brebes</div>
          <div id="footer-updated-at" className="text-zinc-500 tabular-nums">{updatedText}</div>
        </div>
      </div>
    </footer>
  );
}
