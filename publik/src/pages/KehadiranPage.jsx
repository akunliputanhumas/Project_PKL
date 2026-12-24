import React, { useMemo, useRef, useState } from "react";
import { OFFICIAL_BREBES_DAPIL, OFFICIAL_BREBES_FRAKSI, OFFICIAL_BREBES_KOMISI } from "../constants.js";
import { filterAndRankByQuery } from "../fuzzy.js";
import {
  compareDewanByJabatan,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  getTodayISO,
  isPresentStatus,
  mergeReferenceOptions,
  parseKomisiParts,
  safeHttpUrl
} from "../utils.js";
import { downloadPublicAttendancePdf } from "../pdf.js";
import { Clock, FileText, MapPin, Search, SlidersHorizontal, X } from "../components/Icons.jsx";
import SpotlightCarousel from "../components/attendance/SpotlightCarousel.jsx";
import SearchSuggestPortal, { rankSuggestions } from "../components/SearchSuggestPortal.jsx";
import ResponsiveSelect from "../components/ResponsiveSelect.jsx";

export default function KehadiranPage({
  meetings,
  dewan,
  referensi,
  absensiState,
  buildMeetingAttendanceRows,
  theme = "light",
  onChangeAbsensi,
  onOpenDewan
}) {
  const inputRef = useRef(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [pdfLabel, setPdfLabel] = useState("Unduh PDF");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const suppressFocusRef = useRef(false);

  const hasMeeting = meetings.length > 0;
  const activeMeeting = useMemo(() => {
    if (!hasMeeting) return null;
    return meetings.find((m) => m.id === absensiState.selectedMeetingId) || meetings[0];
  }, [hasMeeting, meetings, absensiState.selectedMeetingId]);

  const allRows = useMemo(() => {
    if (activeMeeting) {
      return buildMeetingAttendanceRows(activeMeeting).filter((r) => isPresentStatus(r.status));
    }
    return [...dewan]
      .filter((d) => d && d.aktif !== false)
      .sort(compareDewanByJabatan)
      .map((m) => ({
        dewanId: m.id,
        nama: m.nama,
        jabatan: m.jabatan || "Anggota",
        komisi: m.komisi || "",
        fraksi: m.fraksi || "",
        dapil: m.dapil || "",
        fotoUrl: safeHttpUrl(m.fotoUrl || ""),
        status: ""
      }));
  }, [activeMeeting, dewan, buildMeetingAttendanceRows]);

  const komisiList = useMemo(
    () => mergeReferenceOptions(referensi.komisi, OFFICIAL_BREBES_KOMISI, allRows.map((r) => r.komisi)),
    [referensi.komisi, allRows]
  );
  const fraksiList = useMemo(
    () => mergeReferenceOptions(referensi.fraksi, OFFICIAL_BREBES_FRAKSI, allRows.map((r) => r.fraksi)),
    [referensi.fraksi, allRows]
  );
  const dapilList = useMemo(
    () => mergeReferenceOptions(referensi.dapil, OFFICIAL_BREBES_DAPIL, allRows.map((r) => r.dapil)),
    [referensi.dapil, allRows]
  );

  const selKomisi = komisiList.includes(absensiState.komisi) ? absensiState.komisi : "Semua";
  const selFraksi = fraksiList.includes(absensiState.fraksi) ? absensiState.fraksi : "Semua";
  const selDapil = dapilList.includes(absensiState.dapil) ? absensiState.dapil : "Semua";
  const activeDropdownCount = [selKomisi, selFraksi, selDapil].filter((v) => v !== "Semua").length;
  const q = absensiState.search.trim();

  const filteredRows = useMemo(() => {
    const byDropdown = allRows.filter((r) => {
      if (selKomisi !== "Semua" && r.komisi !== selKomisi) return false;
      if (selFraksi !== "Semua" && r.fraksi !== selFraksi) return false;
      if (selDapil !== "Semua" && r.dapil !== selDapil) return false;
      return true;
    });
    if (!q) return byDropdown;
    return filterAndRankByQuery(byDropdown, q, (r) => ({
      primary: r.nama,
      secondary: `${r.jabatan} ${r.komisi} ${r.fraksi} ${r.dapil}`
    }));
  }, [allRows, selKomisi, selFraksi, selDapil, q]);

  const suggestItems = useMemo(() => {
    if (!suggestOpen) return [];
    const candidates = allRows.map((r) => ({
      kind: "dewan",
      id: r.dewanId,
      value: r.nama,
      title: r.nama,
      subtitle: `${r.jabatan} · ${r.fraksi}${r.komisi ? ` · ${r.komisi}` : ""}`,
      badge: parseKomisiParts(r.komisi).title
    }));
    const seen = new Set();
    allRows.forEach((r) => {
      [
        { val: r.fraksi, badge: "Fraksi" },
        { val: r.komisi, badge: "Komisi" },
        { val: r.dapil, badge: "Dapil" }
      ].forEach(({ val, badge }) => {
        if (val && val !== "-" && !seen.has(`${badge}:${val}`)) {
          seen.add(`${badge}:${val}`);
          candidates.push({ kind: "filter", id: `${badge}:${val}`, value: val, title: val, subtitle: `${badge}: ${val}`, badge });
        }
      });
    });
    return rankSuggestions(candidates, absensiState.search, 7);
  }, [suggestOpen, allRows, absensiState.search]);

  if (!hasMeeting && allRows.length === 0) {
    return (
      <>
        <section className="mb-6 pb-4 border-b border-[#DCE2EC]">
          <h1 className="font-serif text-[26px] sm:text-[30px] font-bold text-[#0F1E33] tracking-tight leading-tight">
            Daftar Hadir Anggota DPRD Kabupaten Brebes
          </h1>
        </section>
        <div className="panel-card p-10 text-center">
          <div className="text-[15px] font-semibold text-slate-900">Belum ada agenda rapat dewan</div>
        </div>
      </>
    );
  }

  const handleDownloadPdf = () => {
    if (!activeMeeting) return;
    const slug = String(activeMeeting.judulRapat || "rapat")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    downloadPublicAttendancePdf(`Daftar-Hadir-${slug || "rapat"}-${activeMeeting.tanggal || getTodayISO()}.pdf`, {
      meetingTitle: activeMeeting.judulRapat,
      meetingType: activeMeeting.jenisRapat || "Rapat DPRD",
      meetingDateLabel: `${formatDateLong(activeMeeting.tanggal)} (${formatTimeWib(activeMeeting.waktu)})`,
      meetingLocation: activeMeeting.lokasi || "Gedung DPRD Kabupaten Brebes",
      exportDateLabel: formatDateLong(getTodayISO()),
      rows: allRows
    });
    setPdfLabel("Terunduh");
    setTimeout(() => setPdfLabel("Unduh PDF"), 1600);
  };

  const handleSelectSuggestion = (chosen) => {
    setSuggestOpen(false);
    setActiveIdx(-1);
    if (!chosen) return;
    if (chosen.kind === "dewan") {
      onOpenDewan(chosen.id);
    } else {
      onChangeAbsensi({ search: chosen.value });
    }
  };

  const handleKeyDown = (e) => {
    const count = suggestItems.length;
    if (e.key === "ArrowDown" && suggestOpen && count > 0) {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % count);
    } else if (e.key === "ArrowUp" && suggestOpen && count > 0) {
      e.preventDefault();
      setActiveIdx((i) => (i <= 0 ? count - 1 : i - 1));
    } else if (e.key === "Enter" && suggestOpen) {
      if (activeIdx >= 0 && count > 0) {
        e.preventDefault();
        handleSelectSuggestion(suggestItems[activeIdx]);
      } else {
        setSuggestOpen(false);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (suggestOpen) setSuggestOpen(false);
      else if (absensiState.search.trim()) onChangeAbsensi({ search: "" });
      else inputRef.current?.blur();
    }
  };

  return (
    <>
      <section data-gsap-hero className="mb-3 sm:mb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 sm:gap-4 pb-3 sm:pb-4 border-b border-[#DCE2EC] dark:border-[#1E2E4A]">
        <div>
          <h1 className="font-serif text-[20px] sm:text-[28px] font-bold text-[#0F1E33] dark:text-slate-50 tracking-tight leading-snug">
            Daftar Hadir Anggota DPRD Kabupaten Brebes
          </h1>
        </div>

        {hasMeeting && activeMeeting && (
          <div className="w-full lg:w-[460px] flex flex-row items-end gap-2">
            <div className="flex-1 min-w-0">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Agenda Rapat
              </span>
              <ResponsiveSelect
                id="meeting-selector"
                ariaLabel="Pilih Agenda Rapat"
                sheetTitle="Pilih Agenda Rapat"
                value={activeMeeting.id}
                onChange={(val) => onChangeAbsensi({ selectedMeetingId: val })}
                options={meetings.map((m) => ({
                  value: m.id,
                  label: m.judulRapat,
                  shortLabel: `${formatDateShort(m.tanggal)} — ${m.judulRapat}`,
                  subtitle: `${formatDateShort(m.tanggal)} · ${m.jenisRapat}${m.waktu ? ` · ${formatTimeWib(m.waktu)}` : ""}`
                }))}
              />
            </div>
            <button
              type="button"
              id="publik-attendance-pdf-btn"
              onClick={handleDownloadPdf}
              className="btn-secondary shrink-0 h-[38px] sm:h-[36px] px-2.5 sm:px-3 text-xs whitespace-nowrap"
              title="Unduh Daftar Hadir PDF"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{pdfLabel}</span>
              <span className="sm:hidden">{pdfLabel === "Unduh PDF" ? "PDF" : pdfLabel}</span>
            </button>
          </div>
        )}
      </section>

      {activeMeeting && (
        <section data-gsap-hero className="panel-card p-3 sm:p-4 mb-3 sm:mb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-[#0F2942] text-white dark:bg-[#E5BE67] dark:text-[#0B1120]">
                {activeMeeting.jenisRapat}
              </span>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">{formatDateLong(activeMeeting.tanggal)}</span>
            </div>
            <h2 className="font-serif text-[16px] sm:text-[21px] font-bold text-[#0F1E33] dark:text-slate-50 leading-snug line-clamp-2 sm:line-clamp-none">
              {activeMeeting.judulRapat}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#E5BE67] shrink-0" />
                {formatTimeWib(activeMeeting.waktu)}
              </span>
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#E5BE67] shrink-0" />
                <span className="truncate">{activeMeeting.lokasi || "Ruang Rapat DPRD Kabupaten Brebes"}</span>
              </span>
            </div>
          </div>
        </section>
      )}

      <section className="panel-card p-2.5 sm:p-4 mb-3 sm:mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3">
          <div className={`sm:col-span-2 lg:col-span-3 flex items-center gap-2 ${suggestOpen ? "relative z-[46]" : ""}`}>
            <div className="relative flex-1 min-w-0">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                <Search className="w-4 h-4" />
              </span>
              <input
                ref={inputRef}
                id="absensi-search"
                type="search"
                maxLength={120}
                value={absensiState.search}
                aria-expanded={suggestOpen}
                onFocus={() => {
                  if (suppressFocusRef.current) {
                    suppressFocusRef.current = false;
                    return;
                  }
                  setSuggestOpen(true);
                }}
                onClick={() => setSuggestOpen(true)}
                onChange={(e) => {
                  onChangeAbsensi({ search: e.target.value.slice(0, 120) });
                  setSuggestOpen(true);
                  setActiveIdx(-1);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Cari nama atau jabatan..."
                className="field-input pl-9 pr-9"
              />
              {absensiState.search.trim() && (
                <button
                  type="button"
                  id="absensi-search-clear"
                  aria-label="Hapus pencarian anggota dewan"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChangeAbsensi({ search: "" });
                    setSuggestOpen(false);
                    suppressFocusRef.current = true;
                    inputRef.current?.focus({ preventScroll: true });
                    suppressFocusRef.current = false;
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              id="absensi-mobile-filter-btn"
              aria-expanded={mobileFilterOpen}
              onClick={() => setMobileFilterOpen((v) => !v)}
              className={`sm:hidden inline-flex items-center gap-1.5 h-[38px] px-3 rounded-md border text-xs font-semibold shrink-0 transition-colors ${
                mobileFilterOpen || activeDropdownCount > 0
                  ? "bg-[#0F2942] border-[#0F2942] text-white dark:bg-[#E5BE67] dark:border-[#E5BE67] dark:text-[#0B1120]"
                  : "bg-white border-[#DCE2EC] text-[#0F2942] dark:bg-[#162238] dark:border-[#263858] dark:text-slate-100"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter{activeDropdownCount > 0 ? ` (${activeDropdownCount})` : ""}</span>
            </button>
          </div>
          <div className={`${mobileFilterOpen ? "block" : "hidden"} sm:block lg:col-span-3`}>
            <ResponsiveSelect
              id="absensi-komisi"
              ariaLabel="Filter Komisi"
              sheetTitle="Filter Komisi"
              value={selKomisi}
              onChange={(val) => onChangeAbsensi({ komisi: val })}
              options={komisiList.map((k) => ({ value: k, label: k === "Semua" ? "Semua Komisi" : k }))}
            />
          </div>
          <div className={`${mobileFilterOpen ? "block" : "hidden"} sm:block lg:col-span-3`}>
            <ResponsiveSelect
              id="absensi-fraksi"
              ariaLabel="Filter Fraksi"
              sheetTitle="Filter Fraksi"
              value={selFraksi}
              onChange={(val) => onChangeAbsensi({ fraksi: val })}
              options={fraksiList.map((f) => ({ value: f, label: f === "Semua" ? "Semua Fraksi" : f }))}
            />
          </div>
          <div className={`${mobileFilterOpen ? "block" : "hidden"} sm:block lg:col-span-3`}>
            <ResponsiveSelect
              id="absensi-dapil"
              ariaLabel="Filter Dapil"
              sheetTitle="Filter Daerah Pemilihan"
              value={selDapil}
              onChange={(val) => onChangeAbsensi({ dapil: val })}
              options={dapilList.map((dp) => ({ value: dp, label: dp === "Semua" ? "Semua Dapil" : dp }))}
            />
          </div>
        </div>
      </section>

      <SearchSuggestPortal
        isOpen={suggestOpen}
        anchorEl={inputRef.current}
        scopeLabel="Saran Anggota DPRD"
        query={absensiState.search}
        items={suggestItems}
        activeIndex={activeIdx}
        onSelect={handleSelectSuggestion}
        onClose={() => {
          setSuggestOpen(false);
          setActiveIdx(-1);
        }}
      />

      <div id="absensi-results-zone">
        {filteredRows.length > 0 ? (
          <SpotlightCarousel
            rows={filteredRows}
            theme={theme}
            komisiFilter={absensiState.cylinderKomisi}
            autoPlay={absensiState.autoPlay !== false}
            clickable
            onSelectKomisi={(k) => onChangeAbsensi({ cylinderKomisi: k })}
            onTogglePlay={() => onChangeAbsensi({ autoPlay: !absensiState.autoPlay })}
            onCardOpen={onOpenDewan}
          />
        ) : allRows.length === 0 ? (
          <div className="panel-card p-10 text-center">
            <div className="text-[15px] font-semibold text-slate-900">
              Belum ada anggota DPRD tercatat hadir pada agenda rapat ini
            </div>
          </div>
        ) : (
          <div className="panel-card p-10 text-center">
            <div className="text-[15px] font-semibold text-slate-900">Tidak ada anggota dewan yang sesuai</div>
            <button
              type="button"
              onClick={() => onChangeAbsensi({ search: "", komisi: "Semua", fraksi: "Semua", dapil: "Semua" })}
              className="btn-secondary mt-4"
            >
              Atur Ulang Filter
            </button>
          </div>
        )}
      </div>
    </>
  );
}
