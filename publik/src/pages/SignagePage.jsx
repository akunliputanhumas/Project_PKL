import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  compareDewanByJabatan,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  formatWibClockNow,
  getTodayISO,
  isPresentStatus
} from "../utils.js";
import { MapPin, Moon, Sun } from "../components/Icons.jsx";
import SpotlightCarousel from "../components/attendance/SpotlightCarousel.jsx";
import ResponsiveSelect from "../components/ResponsiveSelect.jsx";

export default function SignagePage({
  upcoming,
  meetings,
  dewan,
  lastUpdated,
  brandingLogoUrl = "",
  showAgendaNav = true,
  signageState,
  absensiSelectedMeetingId,
  buildMeetingAttendanceRows,
  onChangeSignage,
  onExit
}) {
  const [signageDark, setSignageDark] = useState(true);
  const isDark = signageDark;
  const activeTheme = isDark ? "dark" : "light";
  const logoSrc = brandingLogoUrl || "./logo-dprd-brebes.svg";

  const handleToggleSignageTheme = () => {
    setSignageDark((prev) => !prev);
  };

  const [clockText, setClockText] = useState(() => formatWibClockNow());
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [headerHeight, setHeaderHeight] = useState(0);
  const headerWrapRef = useRef(null);

  useEffect(() => {
    const el = headerWrapRef.current;
    if (!el) return undefined;
    const sync = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) setHeaderHeight(h);
    };
    sync();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(sync);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", sync, { passive: true });
    return () => window.removeEventListener("resize", sync);
  }, []);

  useEffect(() => {
    document.title = "Layar Ruang Sidang — DPRD Kabupaten Brebes";
    const timer = setInterval(() => setClockText(formatWibClockNow()), 1000);
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      clearInterval(timer);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, []);

  const allActiveDewan = useMemo(
    () => dewan.filter((m) => m && m.aktif !== false).sort(compareDewanByJabatan),
    [dewan]
  );

  const validSpecial = new Set(["__all_dewan__"]);
  let selectedId = signageState.selectedMeetingId;
  if (selectedId && !validSpecial.has(selectedId) && !meetings.some((m) => m.id === selectedId)) {
    selectedId = "";
  }
  if (!selectedId && !signageState.userPicked) {
    if (meetings.length > 0) {
      const preferred = absensiSelectedMeetingId && meetings.some((m) => m.id === absensiSelectedMeetingId)
        ? absensiSelectedMeetingId
        : meetings[0].id;
      selectedId = preferred;
    } else {
      selectedId = "__all_dewan__";
    }
  }
  if (!selectedId) selectedId = meetings[0]?.id || "__all_dewan__";

  const selectedMeeting = !validSpecial.has(selectedId)
    ? meetings.find((m) => m.id === selectedId) || null
    : null;
  const activeMeetingIdx = selectedMeeting ? meetings.findIndex((m) => m.id === selectedMeeting.id) : -1;

  const rows = useMemo(
    () => (selectedMeeting ? buildMeetingAttendanceRows(selectedMeeting).filter((r) => isPresentStatus(r.status)) : []),
    [selectedMeeting, buildMeetingAttendanceRows]
  );

  const allDewanRows = useMemo(
    () =>
      allActiveDewan.map((m) => ({
        dewanId: m.id,
        nama: String(m.nama || "Anggota DPRD").trim(),
        jabatan: String(m.jabatan || "Anggota DPRD").trim(),
        komisi: String(m.komisi || "").trim(),
        fraksi: String(m.fraksi || "").trim(),
        dapil: String(m.dapil || "").trim(),
        fotoUrl: m.fotoUrl || "",
        status: "Hadir"
      })),
    [allActiveDewan]
  );

  const todayLabel = formatDateLong(getTodayISO());

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleExit = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    onExit();
  };

  const renderMemberZone = (memberRows, isAttendanceMode) => {
    if (memberRows.length === 0) {
      return (
        <div
          className={`rounded-2xl border p-8 text-center text-sm ${
            isDark
              ? "border-[#22324F] bg-[#111B2E] text-slate-300"
              : "border-[#DCE2EC] bg-white text-slate-600 shadow-panel"
          }`}
        >
          {isAttendanceMode
            ? "Belum ada anggota DPRD yang tercatat hadir pada rapat ini."
            : "Belum ada data anggota DPRD tercatat."}
        </div>
      );
    }

    return (
      <SpotlightCarousel
        rows={memberRows}
        theme={activeTheme}
        komisiFilter={signageState.cylinderKomisi}
        autoPlay={signageState.autoPlay}
        clickable={false}
        isSignage
        onSelectKomisi={(komisi) => onChangeSignage({ cylinderKomisi: komisi })}
        onTogglePlay={() => onChangeSignage({ autoPlay: !signageState.autoPlay })}
      />
    );
  };

  return (
    <div
      className={`min-h-[100dvh] flex flex-col transition-colors ${
        isDark ? "bg-[#0B1120] text-slate-50" : "bg-[#F3F5F9] text-[#0F1E33]"
      }`}
    >
      <div ref={headerWrapRef} className="fixed top-0 inset-x-0 z-40">
        <div className="h-[3px] bg-gradient-to-r from-[#0F2942] via-[#C49A45] to-[#B91C1C]" aria-hidden="true" />
        <header
          id="signage-fixed-header"
          className={`${
            isDark
              ? "bg-[#0F172A]/95 border-[#22324F] text-slate-50 shadow-[0_2px_18px_-4px_rgba(2,6,23,0.75)]"
              : "bg-white/95 border-[#DCE2EC] text-[#0F1E33] shadow-sm"
          } backdrop-blur-md border-b px-3 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3`}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <img
                src={logoSrc}
                alt="Lambang DPRD Kabupaten Brebes"
                className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 drop-shadow-sm"
              />
              <div className="min-w-0">
                <div className={`text-[11px] font-bold uppercase tracking-[0.12em] truncate ${isDark ? "text-[#E5BE67]" : "text-[#B91C1C]"}`}>
                  Divisi Humas
                </div>
                <div className={`font-serif text-base sm:text-xl font-bold leading-tight truncate ${isDark ? "text-white" : "text-[#0F2942]"}`}>
                  DPRD Kabupaten Brebes
                </div>
              </div>
            </div>
            <div className="flex lg:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleSignageTheme}
                aria-label={isDark ? "Mode Terang" : "Mode Gelap"}
                className={`p-2 rounded-lg border transition-colors ${
                  isDark ? "border-[#263858] bg-[#152238] text-[#E5BE67]" : "border-[#D4DFEE] bg-[#F4F7FC] text-[#0F2942]"
                }`}
              >
                {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-[#0F2942] text-white"
                }`}
              >
                {isFullscreen ? "Normal" : "Penuh"}
              </button>
              <button
                type="button"
                onClick={handleExit}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  isDark ? "border-[#263858] hover:bg-white/10 text-slate-200" : "border-[#D4DFEE] hover:bg-slate-100 text-[#0F2942]"
                }`}
              >
                Keluar
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:justify-end min-w-0 w-full lg:w-auto">
            <div className="w-full lg:w-[340px] max-w-full">
              <ResponsiveSelect
                id="signage-meeting-select"
                ariaLabel="Pilih Agenda Rapat atau Tampilan Layar TV"
                sheetTitle="Pilih Tampilan Layar Ruang Sidang"
                forceDark={isDark}
                value={selectedId}
                onChange={(val) => onChangeSignage({ selectedMeetingId: val, userPicked: true })}
                options={[
                  ...meetings.map((m) => ({
                    group: `Agenda Rapat Dewan (${meetings.length})`,
                    value: m.id,
                    label: m.judulRapat,
                    shortLabel: `${formatDateShort(m.tanggal)} — ${m.judulRapat}`,
                    subtitle: `${formatDateShort(m.tanggal)} · ${m.jenisRapat}`
                  })),
                  {
                    group: "Tampilan Lainnya",
                    value: "__all_dewan__",
                    label: `Daftar Seluruh Anggota DPRD (${allActiveDewan.length})`
                  }
                ]}
                buttonClassName={`w-full h-9 rounded-lg border px-3 text-xs font-medium focus:outline-none ${
                  isDark
                    ? "border-[#263858] bg-[#0B1324] text-slate-100 focus:border-[#E5BE67]"
                    : "border-[#D4DFEE] bg-[#F8FAFD] text-[#0F1E33] focus:border-[#0F2942]"
                }`}
              />
            </div>

            <div className="hidden lg:block text-right shrink-0">
              <div id="signage-clock" className={`font-mono text-lg sm:text-xl font-bold tabular-nums leading-none ${isDark ? "text-[#E5BE67]" : "text-[#0F2942]"}`}>
                {clockText}
              </div>
              <div className={`text-xs mt-0.5 ${isDark ? "text-slate-400" : "text-slate-600"}`}>{todayLabel}</div>
            </div>
            <div className={`hidden lg:flex items-center gap-1.5 pl-2.5 border-l shrink-0 ${isDark ? "border-[#22324F]" : "border-[#DCE2EC]"}`}>
              <button
                type="button"
                onClick={handleToggleSignageTheme}
                aria-label={isDark ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  isDark ? "border-[#263858] bg-[#152238] text-[#E5BE67] hover:bg-[#1E3150]" : "border-[#D4DFEE] bg-[#F4F7FC] text-[#0F2942] hover:bg-[#E7EFF9]"
                }`}
              >
                {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{isDark ? "Terang" : "Gelap"}</span>
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-[#0F2942] hover:bg-[#183B5C] text-white"
                }`}
              >
                {isFullscreen ? "Keluar Penuh" : "Layar Penuh"}
              </button>
              <button
                type="button"
                onClick={handleExit}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  isDark ? "border-[#263858] hover:bg-white/10 text-slate-200" : "border-[#D4DFEE] hover:bg-slate-100 text-[#0F2942]"
                }`}
              >
                Keluar
              </button>
            </div>
          </div>
        </header>
      </div>
      <div
        aria-hidden="true"
        style={{ height: headerHeight > 0 ? `${headerHeight}px` : undefined }}
        className={headerHeight > 0 ? "shrink-0" : "h-[114px] lg:h-[67px] shrink-0"}
      />

      <div className="flex-1 p-3 sm:p-5 lg:p-6 flex flex-col gap-5 max-w-[1600px] w-full mx-auto">
        {selectedMeeting ? (
          <section className="flex flex-col gap-4 min-w-0">
            <div className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
              isDark ? "bg-[#111B2E] border-[#22324F]" : "bg-white border-[#DCE2EC] shadow-panel"
            }`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase tracking-[0.08em] ${
                    isDark ? "bg-[#E5BE67] text-[#0B1120]" : "bg-[#0F2942] text-white"
                  }`}>
                    {selectedMeeting.jenisRapat}
                  </span>
                  <span className={`font-mono text-xs tabular-nums ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                    {formatDateLong(selectedMeeting.tanggal)} · {formatTimeWib(selectedMeeting.waktu)}
                  </span>
                </div>
                <h1 className={`mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold leading-tight text-balance ${isDark ? "text-white" : "text-[#0F1E33]"}`}>
                  {selectedMeeting.judulRapat}
                </h1>
                <div className={`mt-1.5 inline-flex items-center gap-1.5 text-xs ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                  <MapPin className="w-3.5 h-3.5 text-[#E5BE67]" />
                  <span>{selectedMeeting.lokasi || "Gedung DPRD Kabupaten Brebes"}</span>
                </div>
              </div>

              {meetings.length > 1 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const prevIdx = (activeMeetingIdx - 1 + meetings.length) % meetings.length;
                      onChangeSignage({ selectedMeetingId: meetings[prevIdx].id, userPicked: true });
                    }}
                    className={`w-9 h-9 rounded-lg border text-sm font-semibold transition-colors ${
                      isDark ? "border-[#263858] bg-[#0B1324] hover:bg-white/10 text-slate-200" : "border-[#D4DFEE] bg-white hover:bg-slate-100 text-[#0F2942]"
                    }`}
                    title="Agenda rapat sebelumnya"
                  >
                    &larr;
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = (activeMeetingIdx + 1) % meetings.length;
                      onChangeSignage({ selectedMeetingId: meetings[nextIdx].id, userPicked: true });
                    }}
                    className={`w-9 h-9 rounded-lg border text-sm font-semibold transition-colors ${
                      isDark ? "border-[#263858] bg-[#0B1324] hover:bg-white/10 text-slate-200" : "border-[#D4DFEE] bg-white hover:bg-slate-100 text-[#0F2942]"
                    }`}
                    title="Agenda rapat berikutnya"
                  >
                    &rarr;
                  </button>
                </div>
              )}
            </div>
            {renderMemberZone(rows, true)}
          </section>
        ) : (
          <section className="flex flex-col gap-4 min-w-0">
            <div className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${
              isDark ? "bg-[#111B2E] border-[#22324F]" : "bg-white border-[#DCE2EC] shadow-panel"
            }`}>
              <div>
                <span className="px-2.5 py-0.5 rounded bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-[0.1em]">
                  Periode 2024–2029
                </span>
                <h1 className={`mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold leading-tight text-balance ${isDark ? "text-white" : "text-[#0F1E33]"}`}>
                  Anggota DPRD Kabupaten Brebes
                </h1>
              </div>
            </div>
            {renderMemberZone(allDewanRows, false)}
          </section>
        )}

        {showAgendaNav && (
          <section className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#111B2E] border-[#22324F]" : "bg-white border-[#DCE2EC] shadow-panel"}`}>
            <div className={`px-4 py-2.5 border-b flex items-center justify-between ${isDark ? "bg-[#0D1629] border-[#22324F]" : "bg-[#F4F7FC] border-[#DCE2EC]"}`}>
              <h2 className={`text-xs font-bold uppercase tracking-[0.1em] ${isDark ? "text-[#E5BE67]" : "text-[#0F2942]"}`}>Agenda Kedewanan Mendatang</h2>
              <span className={`font-mono text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>{upcoming.length}</span>
            </div>
            <div className={`divide-y max-h-[300px] overflow-y-auto overscroll-contain ${isDark ? "divide-[#1D2B44]" : "divide-[#E6ECF4]"}`}>
              {upcoming.length > 0 ? (
                upcoming.map((ag) => (
                  <div key={ag.id} className="px-4 py-3">
                    <div className={`flex items-center justify-between gap-2 text-xs font-mono ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                      <span>{formatDateShort(ag.tanggal)} · {formatTimeWib(ag.waktu)}</span>
                      <span className={isDark ? "text-[#E5BE67]" : "text-[#0F2942] font-semibold"}>{ag.kategori}</span>
                    </div>
                    <div className={`mt-1 text-sm font-semibold leading-snug line-clamp-2 ${isDark ? "text-white" : "text-[#0F1E33]"}`}>{ag.judul}</div>
                    <div className={`mt-0.5 text-xs truncate ${isDark ? "text-slate-400" : "text-slate-500"}`}>{ag.lokasi || "Gedung DPRD Kabupaten Brebes"}</div>
                  </div>
                ))
              ) : (
                <div className={`p-4 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>Belum ada agenda mendatang terjadwal.</div>
              )}
            </div>
          </section>
        )}
      </div>

      <footer className={`border-t px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
        isDark ? "bg-[#0F172A] border-[#22324F]" : "bg-white border-[#DCE2EC]"
      }`}>
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className={`font-semibold truncate ${isDark ? "text-slate-200" : "text-[#0F1E33]"}`}>
            Divisi Humas Sekretariat DPRD Kabupaten Brebes
          </span>
        </div>
        <div className={`font-mono text-xs shrink-0 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
          {lastUpdated
            ? `Diperbarui ${lastUpdated.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} WIB`
            : ""}
        </div>
      </footer>
    </div>
  );
}
