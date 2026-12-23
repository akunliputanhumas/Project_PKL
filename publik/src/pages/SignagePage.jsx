import React, { useEffect, useMemo, useState } from "react";
import {
  buildArticleExcerpt,
  compareDewanByJabatan,
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  formatWibClockNow,
  getTodayISO,
  safeHttpsUrl
} from "../utils.js";
import { GalleryHorizontal, Grid2x2, MapPin, Moon, Sun } from "../components/Icons.jsx";
import SpotlightCarousel from "../components/attendance/SpotlightCarousel.jsx";
import AttendanceGrid from "../components/attendance/AttendanceGrid.jsx";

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
  onToggleTheme,
  onChangeSignage,
  onExit
}) {
  const [signageDark, setSignageDark] = useState(true);
  const isDark = signageDark;
  const activeTheme = isDark ? "dark" : "light";
  const displayMode = signageState.displayMode === "grid" ? "grid" : "spotlight";
  const logoSrc = brandingLogoUrl || "./logo-dprd-brebes.svg";

  const handleToggleSignageTheme = () => {
    setSignageDark((v) => !v);
  };

  const [clockText, setClockText] = useState(() => formatWibClockNow());
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== "undefined" && Boolean(document.fullscreenElement)
  );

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
    () => (activeMeeting ? buildMeetingAttendanceRows(activeMeeting) : []),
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

  const renderModeBar = () => (
    <div
      className={`inline-flex items-center rounded-lg border p-0.5 ${
        isDark ? "border-[#243656] bg-[#0B1324]" : "border-[#D4DFEE] bg-[#EEF3F9]"
      }`}
      role="tablist"
      aria-label="Mode tampilan layar ruang sidang"
    >
      {[
        { key: "spotlight", label: "Sorotan", Icon: GalleryHorizontal },
        { key: "grid", label: "Grid", Icon: Grid2x2 }
      ].map(({ key, label, Icon }) => {
        const active = displayMode === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            data-signage-mode={key}
            onClick={() => onChangeSignage({ displayMode: key })}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              active
                ? isDark
                  ? "bg-[#E5BE67] text-[#0B1120]"
                  : "bg-[#0F2942] text-white"
                : isDark
                  ? "text-slate-300 hover:text-white"
                  : "text-slate-600 hover:text-[#0F2942]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );

  const renderMemberZone = (targetRows, showStatus) => {
    if (!targetRows.length) {
      return (
        <div className={`rounded-2xl border p-8 text-center text-sm ${
          isDark ? "bg-[#111B2E] border-[#22324F] text-slate-300" : "bg-white border-[#DCE2EC] text-slate-600"
        }`}>
          {showStatus
            ? "Menunggu pencatatan kehadiran anggota dewan pada agenda ini."
            : "Belum ada data anggota DPRD tercatat."}
        </div>
      );
    }
    if (displayMode === "spotlight") {
      return (
        <SpotlightCarousel
          rows={targetRows}
          theme={activeTheme}
          komisiFilter={signageState.cylinderKomisi}
          autoPlay={signageState.autoPlay !== false}
          clickable={false}
          showStatus={showStatus}
          isSignage
          onSelectKomisi={(k) => onChangeSignage({ cylinderKomisi: k })}
          onTogglePlay={() => onChangeSignage({ autoPlay: !signageState.autoPlay })}
        />
      );
    }
    return <AttendanceGrid rows={targetRows} theme={activeTheme} showStatus={showStatus} isSignage />;
  };

  return (
    <div
      className={`min-h-[100dvh] flex flex-col transition-colors ${
        isDark ? "bg-[#0B1120] text-slate-50" : "bg-[#F3F5F9] text-[#0F1E33]"
      }`}
    >
      <div className="h-[3px] bg-gradient-to-r from-[#0F2942] via-[#C49A45] to-[#B91C1C]" aria-hidden="true" />
      <header
        className={`${
          isDark
            ? "bg-[#0F172A]/95 border-[#22324F] text-slate-50"
            : "bg-white border-[#DCE2EC] text-[#0F1E33] shadow-sm"
        } border-b px-3 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3`}
      >
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src={logoSrc}
              alt="Lambang DPRD Kabupaten Brebes"
              className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 drop-shadow-sm"
            />
            <div className="min-w-0">
              <div className={`text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.14em] truncate ${isDark ? "text-[#E5BE67]" : "text-[#B91C1C]"}`}>
                Layar Informasi Resmi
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
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-[#0F2942] text-white"
              }`}
            >
              {isFullscreen ? "Normal" : "Penuh"}
            </button>
            <button
              type="button"
              onClick={handleExit}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                isDark ? "border-[#263858] hover:bg-white/10 text-slate-200" : "border-[#D4DFEE] hover:bg-slate-100 text-[#0F2942]"
              }`}
            >
              Keluar
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:justify-end min-w-0 w-full lg:w-auto">
          <div className="w-full lg:w-[330px] max-w-full">
            <label htmlFor="signage-meeting-select" className="sr-only">
              Pilih Agenda Rapat atau Tampilan Layar TV
            </label>
            <select
              id="signage-meeting-select"
              value={selectedId}
              onChange={(e) => onChangeSignage({ selectedMeetingId: e.target.value, userPicked: true })}
              className={`w-full h-9 rounded-lg border px-3 text-xs font-medium focus:outline-none cursor-pointer ${
                isDark
                  ? "border-[#263858] bg-[#0B1324] text-slate-100 focus:border-[#E5BE67]"
                  : "border-[#D4DFEE] bg-[#F8FAFD] text-[#0F1E33] focus:border-[#0F2942]"
              }`}
            >
              {meetings.length > 0 && (
                <optgroup label={`Agenda Rapat Dewan (${meetings.length})`}>
                  {meetings.map((m) => (
                    <option key={m.id} value={m.id}>
                      {formatDateShort(m.tanggal)} — {m.judulRapat} ({m.jenisRapat})
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Tampilan Lainnya">
                <option value="__all_dewan__">Daftar Seluruh Anggota DPRD ({allActiveDewan.length})</option>
                <option value="__berita__">{showAgendaNav ? "Berita & Agenda Mendatang" : "Sorotan Berita Terbaru"}</option>
              </optgroup>
            </select>
          </div>

          <div className="hidden lg:block text-right shrink-0">
            <div id="signage-clock" className={`font-mono text-lg sm:text-xl font-bold tabular-nums leading-none ${isDark ? "text-[#E5BE67]" : "text-[#0F2942]"}`}>
              {clockText}
            </div>
            <div className={`text-[10.5px] mt-0.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>{todayLabel}</div>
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
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {renderModeBar()}
                {meetings.length > 1 && (
                  <div className="flex items-center gap-1.5">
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
            </div>
            {renderMemberZone(rows, true)}
          </section>
        ) : selectedId === "__all_dewan__" ? (
          <section className="flex flex-col gap-4 min-w-0">
            <div className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${
              isDark ? "bg-[#111B2E] border-[#22324F]" : "bg-white border-[#DCE2EC] shadow-panel"
            }`}>
              <div>
                <span className="px-2.5 py-0.5 rounded bg-[#B91C1C] text-white text-[11px] font-bold uppercase tracking-[0.12em]">
                  Periode 2024–2029
                </span>
                <h1 className={`mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold leading-tight ${isDark ? "text-white" : "text-[#0F1E33]"}`}>
                  Anggota DPRD Kabupaten Brebes
                </h1>
                <p className={`mt-1 text-xs ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                  {meetings.length > 0
                    ? "Pilih agenda rapat di bagian atas untuk menampilkan status kehadiran rapat."
                    : "Menampilkan seluruh anggota DPRD Kabupaten Brebes urut jabatan."}
                </p>
              </div>
              {renderModeBar()}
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
                  <span className="inline-flex w-fit px-2.5 py-0.5 rounded bg-[#B91C1C] text-white text-[10.5px] font-bold uppercase tracking-[0.12em]">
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
                Menunggu publikasi berita atau agenda rapat DPRD Kabupaten Brebes.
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
                      <div className={`flex items-center justify-between gap-2 text-[11px] font-mono ${isDark ? "text-slate-400" : "text-slate-500"}`}>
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
                    <div className={`text-[10.5px] font-semibold uppercase tracking-[0.06em] ${isDark ? "text-[#E5BE67]" : "text-[#B91C1C]"}`}>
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
          <span className="px-2 py-0.5 rounded bg-[#B91C1C] text-white text-[10px] font-extrabold uppercase tracking-[0.12em] shrink-0">
            Terkini
          </span>
          <span className={`font-medium truncate ${isDark ? "text-slate-200" : "text-[#0F1E33]"}`}>
            {tickerItem ? tickerItem.judul : "Sekretariat DPRD Kabupaten Brebes — Data tersinkron otomatis secara langsung"}
          </span>
        </div>
        <div className={`font-mono text-[11px] shrink-0 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
          {lastUpdated
            ? `Sinkron ${lastUpdated.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} WIB`
            : "Menyambung..."}
        </div>
      </footer>
    </div>
  );
}
