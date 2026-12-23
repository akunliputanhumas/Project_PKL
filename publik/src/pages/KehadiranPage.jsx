import React, { useMemo, useRef, useState } from "react";
import { OFFICIAL_BREBES_DAPIL, OFFICIAL_BREBES_FRAKSI, OFFICIAL_BREBES_KOMISI } from "../constants.js";
import { filterAndRankByQuery } from "../fuzzy.js";
import {
  compareDewanByJabatan,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  getPublicPresenceLabel,
  mergeReferenceOptions,
  safeHttpUrl
} from "../utils.js";
import { Clock, Grid2x2, Layers, MapPin, Orbit, Pause, Play, Search, X } from "../components/Icons.jsx";
import KomisiBoxes, { parseKomisiParts } from "../components/attendance/KomisiBoxes.jsx";
import Cylinder3D from "../components/attendance/Cylinder3D.jsx";
import AttendanceGrid from "../components/attendance/AttendanceGrid.jsx";
import SearchSuggestPortal, { rankSuggestions } from "../components/SearchSuggestPortal.jsx";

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
  const suppressFocusRef = useRef(false);

  const hasMeeting = meetings.length > 0;
  const activeMeeting = useMemo(() => {
    if (!hasMeeting) return null;
    return meetings.find((m) => m.id === absensiState.selectedMeetingId) || meetings[0];
  }, [hasMeeting, meetings, absensiState.selectedMeetingId]);

  const allRows = useMemo(() => {
    if (activeMeeting) return buildMeetingAttendanceRows(activeMeeting);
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
  const selStatus = hasMeeting && ["Semua", "Hadir", "Tidak Hadir"].includes(absensiState.status) ? absensiState.status : "Semua";
  const q = absensiState.search.trim();

  const filteredRows = useMemo(() => {
    const byDropdown = allRows.filter((r) => {
      if (hasMeeting && selStatus !== "Semua" && getPublicPresenceLabel(r.status) !== selStatus) return false;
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
  }, [allRows, hasMeeting, selStatus, selKomisi, selFraksi, selDapil, q]);

  const suggestItems = useMemo(() => {
    if (!suggestOpen) return [];
    const candidates = allRows.map((r) => ({
      kind: "dewan",
      id: r.dewanId,
      value: r.nama,
      title: r.nama,
      subtitle: `${r.jabatan} · ${r.fraksi}${r.komisi ? ` · ${r.komisi}` : ""}`,
      badge: r.status ? getPublicPresenceLabel(r.status) : parseKomisiParts(r.komisi).title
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
          candidates.push({ kind: "filter", id: `${badge}:${val}`, value: val, title: val, subtitle: `Cari anggota dari ${val}`, badge });
        }
      });
    });
    return rankSuggestions(candidates, absensiState.search, 7);
  }, [suggestOpen, allRows, absensiState.search]);

  if (!hasMeeting && allRows.length === 0) {
    return (
      <>
        <section className="mb-6 pb-4 border-b border-slate-200">
          <h1 className="font-serif text-[26px] sm:text-[30px] font-bold text-slate-900 tracking-tight leading-tight">
            Daftar Hadir Anggota DPRD Kabupaten Brebes
          </h1>
        </section>
        <div className="panel-card p-10 text-center">
          <div className="text-[15px] font-semibold text-slate-900">Belum ada agenda rapat dewan</div>
          <p className="mt-1 text-[13px] text-slate-500">
            Daftar kehadiran rapat akan muncul otomatis setelah dicatat oleh Sekretariat DPRD Kabupaten Brebes.
          </p>
        </div>
      </>
    );
  }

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

  const statusTabs = [
    { key: "Semua", label: "Semua" },
    { key: "Hadir", label: "Hadir" },
    { key: "Tidak Hadir", label: "Tidak Hadir" }
  ];

  return (
    <>
      <section data-gsap-hero className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="font-serif text-[26px] sm:text-[30px] font-bold text-zinc-950 tracking-tight leading-tight">
            Daftar Hadir Anggota DPRD Kabupaten Brebes
          </h1>
          {!hasMeeting && (
            <p className="mt-1 text-xs text-slate-500">
              Menunggu pencatatan agenda rapat aktif — menampilkan seluruh anggota DPRD berdasarkan komisi.
            </p>
          )}
        </div>

        {hasMeeting && activeMeeting && (
          <div className="w-full lg:w-[420px]">
            <label htmlFor="meeting-selector" className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Pilih Agenda Rapat
            </label>
            <select
              id="meeting-selector"
              value={activeMeeting.id}
              onChange={(e) => onChangeAbsensi({ selectedMeetingId: e.target.value })}
              className="field-input font-medium"
            >
              {meetings.map((m) => (
                <option key={m.id} value={m.id}>
                  {formatDateShort(m.tanggal)} — {m.judulRapat} ({m.jenisRapat})
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {activeMeeting && (
        <section data-gsap-hero className="panel-card p-5 mb-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold bg-zinc-900 text-white">
                {activeMeeting.jenisRapat}
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">{formatDateLong(activeMeeting.tanggal)}</span>
            </div>
            <h2 className="font-serif text-[20px] sm:text-[22px] font-bold text-zinc-950 leading-snug">
              {activeMeeting.judulRapat}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-red-700" />
                {formatTimeWib(activeMeeting.waktu)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-red-700" />
                {activeMeeting.lokasi || "Ruang Rapat DPRD Kabupaten Brebes"}
              </span>
            </div>
          </div>
        </section>
      )}

      <section className="panel-card p-3.5 sm:p-4 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3">
          <div className={`lg:col-span-3 relative ${suggestOpen ? "z-[46]" : ""}`}>
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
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
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="lg:col-span-3">
            <select
              id="absensi-komisi"
              aria-label="Filter Komisi"
              value={selKomisi}
              onChange={(e) => onChangeAbsensi({ komisi: e.target.value })}
              className="field-input"
            >
              {komisiList.map((k) => (
                <option key={k} value={k}>{k === "Semua" ? "Semua Komisi" : k}</option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3">
            <select
              id="absensi-fraksi"
              aria-label="Filter Fraksi"
              value={selFraksi}
              onChange={(e) => onChangeAbsensi({ fraksi: e.target.value })}
              className="field-input"
            >
              {fraksiList.map((f) => (
                <option key={f} value={f}>{f === "Semua" ? "Semua Fraksi" : f}</option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3">
            <select
              id="absensi-dapil"
              aria-label="Filter Dapil"
              value={selDapil}
              onChange={(e) => onChangeAbsensi({ dapil: e.target.value })}
              className="field-input"
            >
              {dapilList.map((dp) => (
                <option key={dp} value={dp}>{dp === "Semua" ? "Semua Dapil" : dp}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
          {hasMeeting ? (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {statusTabs.map((st) => (
                <button
                  key={st.key}
                  type="button"
                  data-absensi-status={st.key}
                  onClick={() => onChangeAbsensi({ status: st.key })}
                  className={`pill-filter ${st.key === selStatus ? "is-active" : ""}`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          ) : (
            <div />
          )}

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5">
            <div className="inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 p-0.5" role="tablist" aria-label="Mode tampilan daftar hadir">
              <button
                type="button"
                role="tab"
                aria-selected={absensiState.viewMode === "komisi"}
                data-absensi-mode="komisi"
                onClick={() => onChangeAbsensi({ viewMode: "komisi" })}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${
                  absensiState.viewMode === "komisi" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950" : "text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Per Komisi</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={absensiState.viewMode === "cylinder"}
                data-absensi-mode="cylinder"
                onClick={() => onChangeAbsensi({ viewMode: "cylinder" })}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${
                  absensiState.viewMode === "cylinder" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950" : "text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
                }`}
              >
                <Orbit className="w-3.5 h-3.5" />
                <span>Silinder 3D</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={absensiState.viewMode === "grid"}
                data-absensi-mode="grid"
                onClick={() => onChangeAbsensi({ viewMode: "grid" })}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${
                  absensiState.viewMode === "grid" ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950" : "text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
                }`}
              >
                <Grid2x2 className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
            </div>
            {absensiState.viewMode === "komisi" && (
              <button
                type="button"
                id="absensi-toggle-autoplay"
                onClick={() => onChangeAbsensi({ autoPlay: !absensiState.autoPlay })}
                className={`pill-filter ${absensiState.autoPlay ? "is-active" : ""}`}
              >
                {absensiState.autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{absensiState.autoPlay ? "Auto-Jalan" : "Dijeda"}</span>
              </button>
            )}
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
          absensiState.viewMode === "komisi" ? (
            <KomisiBoxes
              rows={filteredRows}
              theme={theme}
              mode="accordion"
              openKomisi={absensiState.openKomisi}
              autoPlay={absensiState.autoPlay !== false}
              clickable
              showStatus={hasMeeting}
              onToggleKomisi={(key) =>
                onChangeAbsensi({ openKomisi: absensiState.openKomisi === key ? null : key })
              }
              onCardOpen={onOpenDewan}
            />
          ) : absensiState.viewMode === "cylinder" ? (
            <Cylinder3D
              rows={filteredRows}
              theme={theme}
              komisiFilter={absensiState.cylinderKomisi}
              batchIndex={absensiState.cylinderBatch}
              autoPlay={absensiState.autoPlay !== false}
              clickable
              showStatus={hasMeeting}
              onSelectKomisi={(k) => onChangeAbsensi({ cylinderKomisi: k, cylinderBatch: 0 })}
              onBatchStep={(delta) => onChangeAbsensi({ cylinderBatch: (absensiState.cylinderBatch || 0) + delta })}
              onTogglePlay={() => onChangeAbsensi({ autoPlay: !absensiState.autoPlay })}
              onCardOpen={onOpenDewan}
            />
          ) : (
            <AttendanceGrid rows={filteredRows} theme={theme} showStatus={hasMeeting} onCardOpen={onOpenDewan} />
          )
        ) : allRows.length === 0 ? (
          <div className="panel-card p-10 text-center">
            <div className="text-[15px] font-semibold text-slate-900">Belum ada peserta terdaftar pada rapat ini</div>
            <p className="mt-1 text-[13px] text-slate-500">Daftar peserta kehadiran sedang disiapkan oleh Sekretariat DPRD Kabupaten Brebes.</p>
          </div>
        ) : (
          <div className="panel-card p-10 text-center">
            <div className="text-[15px] font-semibold text-slate-900">Tidak ada anggota dewan yang sesuai</div>
            <p className="mt-1 text-[13px] text-slate-500">Ubah pencarian atau atur ulang filter status, komisi, dan fraksi.</p>
            <button
              type="button"
              onClick={() => onChangeAbsensi({ search: "", status: "Semua", komisi: "Semua", fraksi: "Semua", dapil: "Semua" })}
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
