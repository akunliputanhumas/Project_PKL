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
import { Grid2x2, Layers, MapPin, Orbit, Pause, Play } from "../components/Icons.jsx";
import KomisiBoxes from "../components/attendance/KomisiBoxes.jsx";
import Cylinder3D from "../components/attendance/Cylinder3D.jsx";
import AttendanceGrid from "../components/attendance/AttendanceGrid.jsx";

export default function SignagePage({
  allNews,
  upcoming,
  meetings,
  dewan,
  lastUpdated,
  signageState,
  absensiSelectedMeetingId,
  buildMeetingAttendanceRows,
  onChangeSignage,
  onExit
}) {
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
  const tickerItem = allNews[0] || upcoming[0] || null;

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

  const toggleKomisiCollapse = (key) => {
    const prev = signageState.collapsedKomisi || {};
    onChangeSignage({ collapsedKomisi: { ...prev, [key]: !Boolean(prev[key]) } });
  };

  const renderModeBar = () => (
    <div className="flex flex-wrap items-center gap-1.5 max-w-full">
      <div className="inline-flex flex-wrap items-center rounded-md border border-zinc-800 bg-zinc-950 p-0.5 max-w-full" role="tablist" aria-label="Mode tampilan layar ruang sidang">
        <button
          type="button"
          data-signage-mode="komisi"
          onClick={() => onChangeSignage({ displayMode: "komisi" })}
          className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors ${
            signageState.displayMode === "komisi" ? "bg-white text-zinc-950" : "text-zinc-300 hover:text-white"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Per Komisi</span>
        </button>
        <button
          type="button"
          data-signage-mode="cylinder"
          onClick={() => onChangeSignage({ displayMode: "cylinder" })}
          className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors ${
            signageState.displayMode === "cylinder" ? "bg-white text-zinc-950" : "text-zinc-300 hover:text-white"
          }`}
        >
          <Orbit className="w-3.5 h-3.5" />
          <span>Silinder 3D</span>
        </button>
        <button
          type="button"
          data-signage-mode="grid"
          onClick={() => onChangeSignage({ displayMode: "grid" })}
          className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors ${
            signageState.displayMode === "grid" ? "bg-white text-zinc-950" : "text-zinc-300 hover:text-white"
          }`}
        >
          <Grid2x2 className="w-3.5 h-3.5" />
          <span>Grid</span>
        </button>
      </div>
      {signageState.displayMode === "komisi" && (
        <button
          type="button"
          id="signage-toggle-autoplay"
          onClick={() => onChangeSignage({ autoPlay: !signageState.autoPlay })}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] sm:text-xs font-medium text-zinc-200 transition-colors shrink-0"
        >
          {signageState.autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{signageState.autoPlay ? "Auto-Jalan" : "Dijeda"}</span>
        </button>
      )}
    </div>
  );

  const renderMemberZone = (targetRows, showStatus) => {
    if (!targetRows.length) {
      return (
        <div className="rounded-lg bg-zinc-900 border border-white/10 p-8 text-center text-sm text-slate-300">
          {showStatus
            ? "Menunggu pencatatan kehadiran anggota dewan pada agenda ini."
            : "Belum ada data anggota DPRD tercatat."}
        </div>
      );
    }
    if (signageState.displayMode === "komisi") {
      return (
        <KomisiBoxes
          rows={targetRows}
          theme="dark"
          mode="columns"
          collapsedMap={signageState.collapsedKomisi}
          autoPlay={signageState.autoPlay !== false}
          clickable={false}
          showStatus={showStatus}
          onToggleKomisi={toggleKomisiCollapse}
        />
      );
    }
    if (signageState.displayMode === "cylinder") {
      return (
        <Cylinder3D
          rows={targetRows}
          theme="dark"
          komisiFilter={signageState.cylinderKomisi}
          batchIndex={signageState.cylinderBatch}
          autoPlay={signageState.autoPlay !== false}
          clickable={false}
          showStatus={showStatus}
          isSignage
          onSelectKomisi={(k) => onChangeSignage({ cylinderKomisi: k, cylinderBatch: 0 })}
          onBatchStep={(delta) => onChangeSignage({ cylinderBatch: (signageState.cylinderBatch || 0) + delta })}
          onTogglePlay={() => onChangeSignage({ autoPlay: !signageState.autoPlay })}
        />
      );
    }
    return <AttendanceGrid rows={targetRows} theme="dark" showStatus={showStatus} />;
  };

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-white flex flex-col">
      <header className="bg-zinc-900 border-b-2 border-zinc-700 px-3 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img src="./favicon.svg" alt="Lambang DPRD" className="w-8 h-8 sm:w-10 sm:h-10 rounded-md shrink-0" />
            <div className="min-w-0">
              <div className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-[#E8C97E] truncate">
                Layar Informasi Resmi
              </div>
              <div className="font-serif text-base sm:text-xl font-bold text-white leading-tight truncate">
                DPRD Kabupaten Brebes
              </div>
            </div>
          </div>
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <button type="button" onClick={toggleFullscreen} className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors">
              {isFullscreen ? "Normal" : "Penuh"}
            </button>
            <button type="button" onClick={handleExit} className="px-2.5 py-1.5 rounded border border-white/20 hover:bg-white/10 text-[11px] font-semibold text-slate-200 transition-colors">
              Keluar
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:justify-end min-w-0 w-full lg:w-auto">
          <div className="w-full lg:w-[320px] max-w-full">
            <label htmlFor="signage-meeting-select" className="sr-only">
              Pilih Agenda Rapat atau Tampilan Layar TV
            </label>
            <select
              id="signage-meeting-select"
              value={selectedId}
              onChange={(e) => onChangeSignage({ selectedMeetingId: e.target.value, userPicked: true })}
              className="w-full h-9 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-xs font-medium text-white focus:outline-none focus:border-zinc-400 cursor-pointer"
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
                <option value="__berita__">Berita &amp; Agenda Mendatang</option>
              </optgroup>
            </select>
          </div>

          <div className="hidden lg:block text-right shrink-0">
            <div id="signage-clock" className="font-mono text-lg sm:text-xl font-bold text-zinc-300 tabular-nums leading-none">
              {clockText}
            </div>
            <div className="text-[10.5px] text-slate-300 mt-0.5">{todayLabel}</div>
          </div>
          <div className="hidden lg:flex items-center gap-1.5 pl-2 border-l border-white/15 shrink-0">
            <button type="button" id="signage-fullscreen-btn" onClick={toggleFullscreen} className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors">
              {isFullscreen ? "Keluar Penuh" : "Layar Penuh"}
            </button>
            <button type="button" id="signage-exit-btn" onClick={handleExit} className="px-3 py-1.5 rounded border border-white/20 hover:bg-white/10 text-xs font-semibold text-slate-200 transition-colors">
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 p-3 sm:p-5 space-y-4">
        {activeMeeting ? (
          <section className="flex flex-col gap-4 min-w-0">
            <div className="rounded-lg bg-zinc-900 border border-zinc-700/40 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-red-700 text-white text-[11px] font-bold uppercase tracking-[0.12em]">
                    {activeMeeting.jenisRapat || "Rapat DPRD"}
                  </span>
                  <span className="font-mono text-xs text-[#E8C97E] tabular-nums">
                    {formatDateLong(activeMeeting.tanggal)} · {formatTimeWib(activeMeeting.waktu)}
                  </span>
                </div>
                <h1 className="mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight">
                  {activeMeeting.judulRapat}
                </h1>
                <div className="mt-1.5 text-xs text-slate-300 inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#DFB864] shrink-0" />
                  <span>{activeMeeting.lokasi || "Gedung DPRD Kabupaten Brebes"}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {renderModeBar()}
                {meetings.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => cycleMeeting(-1)} className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors" aria-label="Agenda sebelumnya">
                      &larr;
                    </button>
                    <button type="button" onClick={() => cycleMeeting(1)} className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors" aria-label="Agenda berikutnya">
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
            <div className="rounded-lg bg-zinc-900 border border-zinc-700/40 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="px-2.5 py-0.5 rounded bg-red-700 text-white text-[11px] font-bold uppercase tracking-[0.12em]">
                  Periode 2024–2029
                </span>
                <h1 className="mt-2 font-serif text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight">
                  Anggota DPRD Kabupaten Brebes
                </h1>
                <p className="mt-1 text-xs text-slate-300">
                  {meetings.length > 0
                    ? "Pilih agenda rapat di bagian atas untuk menampilkan status kehadiran rapat."
                    : "Belum ada agenda rapat aktif tercatat — menampilkan seluruh anggota dewan urut jabatan."}
                </p>
              </div>
              {renderModeBar()}
            </div>
            {renderMemberZone(allDewanRows, false)}
          </section>
        ) : (
          <section className="flex flex-col gap-4 min-w-0">
            {allNews[0] ? (
              <article className="rounded-lg bg-zinc-900 border border-zinc-700/40 overflow-hidden flex flex-col lg:flex-row">
                {safeHttpsUrl(allNews[0].thumbnailUrl) && (
                  <div className="lg:w-1/2 aspect-[16/10] lg:aspect-auto bg-zinc-950">
                    <img src={safeHttpsUrl(allNews[0].thumbnailUrl)} alt={allNews[0].judul} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="p-6 flex-1 flex flex-col justify-center">
                  <span className="inline-flex w-fit px-2.5 py-0.5 rounded bg-red-700 text-white text-[10.5px] font-bold uppercase tracking-[0.12em]">
                    {allNews[0].kategori}
                  </span>
                  <h1 className="mt-3 font-serif text-2xl sm:text-3xl font-bold text-white leading-tight">{allNews[0].judul}</h1>
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed line-clamp-3">{buildArticleExcerpt(allNews[0])}</p>
                  <div className="mt-4 font-mono text-xs text-[#E8C97E]">
                    {formatDateLong(allNews[0].publishedAt || allNews[0].tanggal)} · {allNews[0].lokasi || "DPRD Kabupaten Brebes"}
                  </div>
                </div>
              </article>
            ) : (
              <div className="rounded-lg bg-zinc-900 border border-white/10 p-10 text-center text-slate-300">
                Menunggu publikasi berita atau agenda rapat DPRD Kabupaten Brebes.
              </div>
            )}
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <section className="rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-4 py-2.5 bg-zinc-950/60 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-200">Agenda Kedewanan Mendatang</h2>
              <span className="font-mono text-xs text-zinc-400">{upcoming.length}</span>
            </div>
            <div className="divide-y divide-zinc-800 max-h-[320px] overflow-y-auto overscroll-contain">
              {upcoming.length > 0 ? (
                upcoming.map((ag) => (
                  <div key={ag.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                      <span>{formatDateShort(ag.tanggal)} · {formatTimeWib(ag.waktu)}</span>
                      <span className="text-zinc-300">{ag.kategori}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white leading-snug line-clamp-2">{ag.judul}</div>
                    <div className="mt-0.5 text-xs text-zinc-400 truncate">{ag.lokasi || "Gedung DPRD Kabupaten Brebes"}</div>
                  </div>
                ))
              ) : (
                <div className="p-4 text-xs text-zinc-400">Belum ada agenda mendatang terjadwal.</div>
              )}
            </div>
          </section>

          <section className="rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div className="px-4 py-2.5 bg-zinc-950/60 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-zinc-200">Publikasi Berita Terbaru</h2>
              <span className="font-mono text-xs text-zinc-400">{allNews.length}</span>
            </div>
            <div className="divide-y divide-zinc-800 max-h-[320px] overflow-y-auto overscroll-contain">
              {allNews.length > 0 ? (
                allNews.slice(0, 12).map((n) => (
                  <div key={n.id} className="px-4 py-3">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-zinc-400">
                      {n.kategori} · {formatDateShort(n.publishedAt || n.tanggal)}
                    </div>
                    <div className="mt-1 font-serif text-sm font-bold text-white leading-snug line-clamp-2">{n.judul}</div>
                  </div>
                ))
              ) : (
                <div className="p-4 text-xs text-zinc-400">Belum ada berita terbaru.</div>
              )}
            </div>
          </section>
        </div>
      </div>

      <footer className="bg-zinc-900 border-t border-zinc-700/40 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="px-2 py-0.5 rounded bg-red-700 text-white text-[10px] font-extrabold uppercase tracking-[0.12em] shrink-0">
            Terkini
          </span>
          <span className="text-slate-200 font-medium truncate">
            {tickerItem ? tickerItem.judul : "Sekretariat DPRD Kabupaten Brebes — Data tersinkron otomatis secara langsung"}
          </span>
        </div>
        <div className="font-mono text-[11px] text-slate-400 shrink-0">
          {lastUpdated
            ? `Sinkron ${lastUpdated.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} WIB`
            : "Menyambung..."}
        </div>
      </footer>
    </div>
  );
}
