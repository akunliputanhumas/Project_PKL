import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  buildArticleExcerpt,
  compareDewanByJabatan,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  formatWibClockNow,
  getTodayISO,
  isPresentStatus,
  safeHttpsUrl
} from "../utils.js";
import { MapPin, Moon, Sun } from "../components/Icons.jsx";
import SpotlightCarousel from "../components/attendance/SpotlightCarousel.jsx";
import ResponsiveSelect from "../components/ResponsiveSelect.jsx";

export default function SignagePage({
  allNews,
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
    setSignageDark((v) => !v);
  };

  const [clockText, setClockText] = useState(() => formatWibClockNow());
  const [headerHeight, setHeaderHeight] = useState(0);
  const headerWrapRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== "undefined" && Boolean(document.fullscreenElement)
  );

  useEffect(() => {
    const el = headerWrapRef.current;
    if (!el) return undefined;
    const syncH = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) setHeaderHeight(h);
    };
    syncH();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(syncH);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", syncH, { passive: true });
    return () => window.removeEventListener("resize", syncH);
  }, []);

  useEffect(() => {
    document.title = "Layar TV Informasi — DPRD Kabupaten Brebes";
    const t = setInterval(() => setClockText(formatWibClockNow()), 1000);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      clearInterval(t);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  const allActiveDewan = useMemo(
    () => [...dewan].filter((d) => d && d.aktif !== false).sort(compareDewanByJabatan),
    [dewan]
  );

  const selectedId = useMemo(() => {
    if (!signageState.userPicked && meetings.length > 0 && (!signageState.selectedMeetingId || signageState.selectedMeetingId === "__all_dewan__")) {
      return meetings.some((m) => m.id === absensiSelectedMeetingId) ? absensiSelectedMeetingId : meetings[0].id;
    }
    if (!signageState.selectedMeetingId) return meetings.length > 0 ? meetings[0].id : "__all_dewan__";
    if (
      signageState.selectedMeetingId !== "__all_dewan__" &&
      signageState.selectedMeetingId !== "__berita__" &&
      !meetings.some((m) => m.id === signageState.selectedMeetingId)
    ) {
      return meetings.length > 0 ? meetings[0].id : "__all_dewan__";
    }
    return signageState.selectedMeetingId;
  }, [signageState.userPicked, signageState.selectedMeetingId, meetings, absensiSelectedMeetingId]);

  const activeMeeting = useMemo(() => {
    if (selectedId === "__all_dewan__" || selectedId === "__berita__") return null;
    return meetings.find((m) => m.id === selectedId) || null;
  }, [selectedId, meetings]);

  const rows = useMemo(
    () => (activeMeeting ? buildMeetingAttendanceRows(activeMeeting).filter((r) => isPresentStatus(r.status)) : []),
    [activeMeeting, buildMeetingAttendanceRows]
  );

  const allDewanRows = useMemo(
    () =>
      allActiveDewan.map((m) => ({
        dewanId: m.id,
        nama: m.nama,
        jabatan: m.jabatan,
        komisi: m.komisi,
        fraksi: m.fraksi,
        dapil: m.dapil,
        fotoUrl: m.fotoUrl || "",
        status: ""
      })),
    [allActiveDewan]
  );

  const todayLabel = formatDateLong(getTodayISO());
  const tickerItem = allNews[0] || (showAgendaNav ? upcoming[0] : null) || null;

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const handleExit = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    onExit?.();
  };

  const cycleMeeting = (delta) => {
    if (meetings.length < 2) return;
    const idx = meetings.findIndex((m) => m.id === selectedId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + meetings.length) % meetings.length;
    onChangeSignage({ selectedMeetingId: meetings[nextIdx].id, userPicked: true });
  };

  const renderMemberZone = (targetRows, isMeetingMode) => {
    if (!targetRows.length) {
      return (
        <div className={`rounded-2xl border p-8 text-center text-sm ${
          isDark ? "bg-[#111B2E] border-[#22324F] text-slate-300" : "bg-white border-[#DCE2EC] text-slate-600"
        }`}>
          {isMeetingMode
            ? "Belum ada anggota DPRD tercatat hadir pada agenda rapat ini."
            : "Belum ada data anggota DPRD tercatat."}
        </div>
      );
    }
    return (
      <SpotlightCarousel
        rows={targetRows}
        theme={activeTheme}
        komisiFilter={signageState.cylinderKomisi}
        autoPlay={signageState.autoPlay !== false}
        clickable={false}
        isSignage
        onSelectKomisi={(k) => onChangeSignage({ cylinderKomisi: k })}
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
          <div className="w-full lg:w-[330px] max-w-full">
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
                },
                {
                  group: "Tampilan Lainnya",
                  value: "__berita__",
                  label: showAgendaNav ? "Berita & Agenda Mendatang" : "Sorotan Berita Terbaru"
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
              id="signage-fullscreen-btn"
              onClick={toggleFullscreen}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-[#0F2942] hover:bg-[#16385A] text-white"
              }`}
            >
              {isFullscreen ? "Keluar Penuh" : "Layar Penuh"}
            </button>
            <button
              type="button"
              id="signage-exit-btn"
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
        className="w-full shrink-0 h-[112px] lg:h-[68px]"
        style={headerHeight > 0 ? { height: `${headerHeight}px` } : undefined}
      />

      <div className="flex-1 p-3 sm:p-5 space-y-4">
        {activeMeeting ? (
          <section className="flex flex-col gap-4 min-w-0">
            <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
              isDark ? "bg-[#111B2E] border-[#22324F]" : "bg-white border-[#DCE2EC] shadow-panel"
            }`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-[#B91C1C] text-white text-[11px] font-bold uppercase tracking-[0.12em]">
                    {activeMeeting.jenisRapat || "Rapat DPRD"}
                  </span>
                  <span className={`font-mono text-xs tabular-nums ${isDark ? "text-[#E5BE67]" : "text-slate-600"}`}>
                    {formatDateLong(activeMeeting.tanggal)} · {formatTimeWib(activeMeeting.waktu)}
                  </span>
                </div>
                <h1 className={`mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold leading-tight ${isDark ? "text-white" : "text-[#0F1E33]"}`}>
                  {activeMeeting.judulRapat}
                </h1>
                <div className={`mt-1.5 text-xs inline-flex items-center gap-1.5 ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                  <MapPin className={`w-3.5 h-3.5 shrink-0 ${isDark ? "text-[#E5BE67]" : "text-[#B91C1C]"}`} />
                  <span>{activeMeeting.lokasi || "Gedung DPRD Kabupaten Brebes"}</span>
                </div>
              </div>
              {meetings.length > 1 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => cycleMeeting(-1)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isDark ? "bg-[#152238] border border-[#263858] hover:bg-[#1E3150] text-white" : "border border-[#D4DFEE] bg-white hover:bg-slate-50 text-[#0F2942]"
                    }`}
                    aria-label="Agenda sebelumnya"
                  >
                    &larr;
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleMeeting(1)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isDark ? "bg-[#152238] border border-[#263858] hover:bg-[#1E3150] text-white" : "border border-[#D4DFEE] bg-white hover:bg-slate-50 text-[#0F2942]"
                    }`}
                    aria-label="Agenda berikutnya"
                  >
                    &rarr;
                  </button>
                </div>
              )}
            </div>
            {renderMemberZone(rows, true)}
          </section>
        ) : selectedId === "__all_dewan__" ? (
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
        ) : (
          <section className="flex flex-col gap-4 min-w-0">
            {allNews[0] ? (
              <article className={`rounded-2xl border overflow-hidden flex flex-col lg:flex-row ${
                isDark ? "bg-[#111B2E] border-[#22324F]" : "bg-white border-[#DCE2EC] shadow-panel"
              }`}>
                {safeHttpsUrl(allNews[0].thumbnailUrl) && (
                  <div className="lg:w-1/2 aspect-[16/10] lg:aspect-auto bg-[#070C18]">
                    <img src={safeHttpsUrl(allNews[0].thumbnailUrl)} alt={allNews[0].judul} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="p-6 flex-1 flex flex-col justify-center">
                  <span className="inline-flex w-fit px-2.5 py-0.5 rounded bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-[0.1em]">
                    {allNews[0].kategori}
                  </span>
                  <h1 className={`mt-3 font-serif text-2xl sm:text-3xl font-bold leading-tight ${isDark ? "text-white" : "text-[#0F1E33]"}`}>{allNews[0].judul}</h1>
                  <p className={`mt-3 text-sm leading-relaxed line-clamp-3 ${isDark ? "text-slate-300" : "text-slate-600"}`}>{buildArticleExcerpt(allNews[0])}</p>
                  <div className={`mt-4 font-mono text-xs ${isDark ? "text-[#E5BE67]" : "text-slate-500"}`}>
                    {formatDateLong(allNews[0].publishedAt || allNews[0].tanggal)} · {allNews[0].lokasi || "DPRD Kabupaten Brebes"}
                  </div>
                </div>
              </article>
            ) : (
              <div className={`rounded-2xl border p-10 text-center ${
                isDark ? "bg-[#111B2E] border-[#22324F] text-slate-300" : "bg-white border-[#DCE2EC] text-slate-600"
              }`}>
                Belum ada publikasi berita DPRD Kabupaten Brebes.
              </div>
            )}
          </section>
        )}

        <div className={`grid grid-cols-1 ${showAgendaNav ? "lg:grid-cols-2" : ""} gap-4 items-start`}>
          {showAgendaNav && (
            <section className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#111B2E] border-[#22324F]" : "bg-white border-[#DCE2EC] shadow-panel"}`}>
              <div className={`px-4 py-2.5 border-b flex items-center justify-between ${isDark ? "bg-[#0D1629] border-[#22324F]" : "bg-[#F4F7FC] border-[#DCE2EC]"}`}>
                <h2 className={`text-xs font-bold uppercase tracking-[0.1em] ${isDark ? "text-[#E5BE67]" : "text-[#0F2942]"}`}>Agenda Kedewanan Mendatang</h2>
                <span className={`font-mono text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>{upcoming.length}</span>
              </div>
              <div className={`divide-y max-h-[320px] overflow-y-auto overscroll-contain ${isDark ? "divide-[#1D2B44]" : "divide-[#E6ECF4]"}`}>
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

          <section className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#111B2E] border-[#22324F]" : "bg-white border-[#DCE2EC] shadow-panel"}`}>
            <div className={`px-4 py-2.5 border-b flex items-center justify-between ${isDark ? "bg-[#0D1629] border-[#22324F]" : "bg-[#F4F7FC] border-[#DCE2EC]"}`}>
              <h2 className={`text-xs font-bold uppercase tracking-[0.1em] ${isDark ? "text-[#E5BE67]" : "text-[#0F2942]"}`}>Publikasi Berita Terbaru</h2>
              <span className={`font-mono text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>{allNews.length}</span>
            </div>
            <div className={`divide-y max-h-[320px] overflow-y-auto overscroll-contain ${isDark ? "divide-[#1D2B44]" : "divide-[#E6ECF4]"}`}>
              {allNews.length > 0 ? (
                allNews.slice(0, 12).map((n) => (
                  <div key={n.id} className="px-4 py-3">
                    <div className={`text-xs font-semibold uppercase tracking-[0.06em] ${isDark ? "text-[#E5BE67]" : "text-[#B91C1C]"}`}>
                      {n.kategori} · {formatDateShort(n.publishedAt || n.tanggal)}
                    </div>
                    <div className={`mt-1 font-serif text-sm font-bold leading-snug line-clamp-2 ${isDark ? "text-white" : "text-[#0F1E33]"}`}>{n.judul}</div>
                  </div>
                ))
              ) : (
                <div className={`p-4 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>Belum ada berita terbaru.</div>
              )}
            </div>
          </section>
        </div>
      </div>

      <footer className={`border-t px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
        isDark ? "bg-[#0F172A] border-[#22324F]" : "bg-white border-[#DCE2EC]"
      }`}>
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="px-2 py-0.5 rounded bg-[#B91C1C] text-white text-[11px] font-bold uppercase tracking-[0.1em] shrink-0">
            Terkini
          </span>
          <span className={`font-medium truncate ${isDark ? "text-slate-200" : "text-[#0F1E33]"}`}>
            {tickerItem ? tickerItem.judul : "Divisi Humas Sekretariat DPRD Kabupaten Brebes"}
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
