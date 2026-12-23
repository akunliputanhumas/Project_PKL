import React, { useEffect, useState } from "react";

export default function Footer({ lastUpdated, brandingLogoUrl = "", showAgendaNav = true, onNavigate }) {
  const [logoError, setLogoError] = useState(false);
  useEffect(() => {
    setLogoError(false);
  }, [brandingLogoUrl]);
  const logoSrc = brandingLogoUrl && !logoError ? brandingLogoUrl : "./logo-dprd-brebes.svg";
  const updatedText = lastUpdated
    ? `Diperbarui ${String(lastUpdated.getHours()).padStart(2, "0")}:${String(lastUpdated.getMinutes()).padStart(2, "0")} WIB`
    : "";

  return (
    <footer className="mt-auto bg-gradient-to-b from-[#0C1D35] to-[#081325] text-slate-300 border-t-2 border-[#C49A45]/60">
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={logoSrc}
            alt="Lambang DPRD Kabupaten Brebes"
            onError={() => setLogoError(true)}
            className="w-10 h-10 object-contain shrink-0 drop-shadow"
          />
          <div className="min-w-0">
            <div className="font-serif text-[18px] font-bold text-white leading-tight truncate">
              DPRD Kabupaten Brebes
            </div>
            <div id="public-brand-subtitle" className="text-xs text-slate-300/80 mt-0.5 truncate">
              Divisi Humas Sekretariat DPRD Kabupaten Brebes
            </div>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium" aria-label="Navigasi Footer">
          <button type="button" data-nav="berita" onClick={() => onNavigate("berita")} className="text-slate-200 hover:text-[#F0CF7F] transition-colors">
            Berita
          </button>
          <button type="button" data-nav="kehadiran" onClick={() => onNavigate("kehadiran")} className="text-slate-200 hover:text-[#F0CF7F] transition-colors">
            Daftar Hadir
          </button>
          {showAgendaNav && (
            <button type="button" data-nav="agenda" onClick={() => onNavigate("agenda")} className="text-slate-200 hover:text-[#F0CF7F] transition-colors">
              Agenda
            </button>
          )}
          <button type="button" data-nav="signage" onClick={() => onNavigate("signage")} className="text-[#F0CF7F] hover:text-white font-semibold transition-colors">
            Layar Ruang Sidang
          </button>
        </nav>
      </div>

      <div className="border-t border-white/10 bg-[#060E1C]/70">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
          <div>&copy; 2026 Divisi Humas Sekretariat DPRD Kabupaten Brebes</div>
          <div id="footer-updated-at" className="text-slate-400 tabular-nums">{updatedText}</div>
        </div>
      </div>
    </footer>
  );
}
