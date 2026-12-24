import React, { useMemo, useRef, useState } from "react";
import { filterAndRankByQuery } from "../fuzzy.js";
import {
  formatDateLong,
  formatDateShort,
  formatTimeWib,
  getPublicAgendaStatus,
  getTodayISO,
  isPresentStatus
} from "../utils.js";
import { downloadPublicAttendancePdf } from "../pdf.js";
import { FileText, Search, UserCheck, X } from "../components/Icons.jsx";
import { AgendaStatusPill, CategoryPill } from "../components/Badges.jsx";
import SearchSuggestPortal, { rankSuggestions } from "../components/SearchSuggestPortal.jsx";

export default function AgendaPage({
  agendas = [],
  agendaState,
  buildMeetingAttendanceRows,
  onChangeAgenda,
  onOpenAgenda,
  onOpenAttendance
}) {
  const inputRef = useRef(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [downloadingId, setDownloadingId] = useState("");
  const suppressFocusRef = useRef(false);

  const stageFilters = ["Semua", "Hari Ini", "Mendatang", "Ada Daftar Hadir"];
  const activeStatus = stageFilters.includes(agendaState.status) ? agendaState.status : "Semua";
  const q = agendaState.search.trim();

  const filtered = useMemo(() => {
    const byStatus = agendas.filter((item) => {
      if (activeStatus === "Semua") return true;
      if (activeStatus === "Ada Daftar Hadir") return Boolean(item.linkedMeeting);
      return getPublicAgendaStatus(item) === activeStatus;
    });
    if (!q) return byStatus;
    return filterAndRankByQuery(byStatus, q, (item) => ({
      primary: item.judul || "",
      secondary: `${item.kategori || ""} ${item.lokasi || ""}`
    }));
  }, [agendas, activeStatus, q]);

  const suggestItems = useMemo(() => {
    if (!suggestOpen) return [];
    const candidates = agendas.map((ag) => ({
      kind: "agenda",
      id: ag.id,
      value: ag.judul,
      title: ag.judul,
      subtitle: `${formatDateShort(ag.tanggal)} · ${formatTimeWib(ag.waktu)}${ag.lokasi ? ` · ${ag.lokasi}` : ""}`,
      badge: ag.kategori || "Agenda"
    }));
    return rankSuggestions(candidates, agendaState.search, 7);
  }, [suggestOpen, agendas, agendaState.search]);

  const handleSelectSuggestion = (chosen) => {
    setSuggestOpen(false);
    setActiveIdx(-1);
    if (!chosen) return;
    if (chosen.kind === "agenda") onOpenAgenda(chosen.id);
    else onChangeAgenda({ search: chosen.value });
  };

  const handleDownloadPdf = (e, item) => {
    e.stopPropagation();
    const meeting = item?.linkedMeeting;
    if (!meeting) return;
    const hadirRows = buildMeetingAttendanceRows(meeting).filter((r) => isPresentStatus(r.status));
    const safeSlug = String(meeting.id || meeting.judulRapat || "rapat")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50);
    downloadPublicAttendancePdf(`daftar-hadir-${safeSlug || "dprd-brebes"}-${meeting.tanggal || getTodayISO()}.pdf`, {
      meetingTitle: meeting.judulRapat,
      meetingType: meeting.jenisRapat,
      meetingDateLabel: `${formatDateLong(meeting.tanggal)}${meeting.waktu ? `, ${formatTimeWib(meeting.waktu)}` : ""}`,
      meetingLocation: meeting.lokasi || "Gedung DPRD Kabupaten Brebes",
      exportDateLabel: formatDateLong(getTodayISO()),
      rows: hadirRows
    });
    setDownloadingId(item.id);
    setTimeout(() => setDownloadingId(""), 1800);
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
      else if (agendaState.search.trim()) onChangeAgenda({ search: "" });
      else inputRef.current?.blur();
    }
  };

  return (
    <>
      <section className="mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-[#DCE2EC] dark:border-[#1E2E4A]">
        <h1 className="font-serif text-[20px] sm:text-[28px] font-bold text-[#0F1E33] dark:text-slate-50 tracking-tight leading-snug">
          Agenda Kegiatan DPRD Kabupaten Brebes
        </h1>
      </section>

      <section className="panel-card p-3 sm:p-4 mb-4 sm:mb-5">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className={`relative flex-1 ${suggestOpen ? "z-[46]" : ""}`}>
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
              <Search className="w-4 h-4" />
            </span>
            <input
              ref={inputRef}
              id="agenda-search"
              type="search"
              maxLength={120}
              value={agendaState.search}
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
                onChangeAgenda({ search: e.target.value.slice(0, 120) });
                setSuggestOpen(true);
                setActiveIdx(-1);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Cari agenda kegiatan, kategori, atau lokasi..."
              className="field-input pl-9 pr-9"
            />
            {agendaState.search.trim() && (
              <button
                type="button"
                id="agenda-search-clear"
                aria-label="Hapus pencarian agenda"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChangeAgenda({ search: "" });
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
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {stageFilters.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onChangeAgenda({ status: st })}
                className={`pill-filter ${st === activeStatus ? "is-active" : ""}`}
              >
                {st === "Semua" ? "Semua Agenda" : st}
              </button>
            ))}
          </div>
        </div>
      </section>

      <SearchSuggestPortal
        isOpen={suggestOpen}
        anchorEl={inputRef.current}
        scopeLabel="Saran Agenda Kegiatan"
        query={agendaState.search}
        items={suggestItems}
        activeIndex={activeIdx}
        onSelect={handleSelectSuggestion}
        onClose={() => {
          setSuggestOpen(false);
          setActiveIdx(-1);
        }}
      />

      <div id="agenda-results-zone">
        {filtered.length > 0 ? (
          <div className="panel-card overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-[#132038] border-b border-slate-200 dark:border-[#22324F] text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4 w-44">Tanggal &amp; Jam</th>
                    <th className="py-3 px-4">Kegiatan</th>
                    <th className="py-3 px-4 w-56">Lokasi</th>
                    <th className="py-3 px-4 w-32">Status</th>
                    <th className="py-3 px-4 w-52 text-right">Daftar Hadir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1E2E4A] text-[13px]">
                  {filtered.map((item) => {
                    const agendaStatus = getPublicAgendaStatus(item);
                    const meeting = item.linkedMeeting;
                    const hadirCount = meeting
                      ? buildMeetingAttendanceRows(meeting).filter((r) => isPresentStatus(r.status)).length
                      : 0;
                    return (
                      <tr
                        key={item.id}
                        tabIndex={0}
                        onClick={() => onOpenAgenda(item.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onOpenAgenda(item.id);
                          }
                        }}
                        className="hover:bg-slate-50 dark:hover:bg-[#152238]/70 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 align-top tabular-nums">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{formatDateShort(item.tanggal)}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{formatTimeWib(item.waktu)}</div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="mb-1"><CategoryPill category={item.kategori} /></div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">{item.judul}</div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-slate-700 dark:text-slate-300">{item.lokasi || "Gedung DPRD Kabupaten Brebes"}</td>
                        <td className="py-3.5 px-4 align-top">
                          <AgendaStatusPill status={agendaStatus} />
                        </td>
                        <td className="py-3.5 px-4 align-top text-right">
                          {meeting ? (
                            <div className="inline-flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => onOpenAttendance(meeting.id)}
                                className="btn-secondary text-xs py-1.5 px-2.5"
                                title="Lihat Daftar Hadir"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{hadirCount} Hadir</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDownloadPdf(e, item)}
                                className="btn-primary text-xs py-1.5 px-2.5"
                                title="Unduh Daftar Hadir PDF"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>{downloadingId === item.id ? "Terunduh" : "PDF"}</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="md:hidden divide-y divide-slate-200 dark:divide-[#1E2E4A]">
              {filtered.map((item) => {
                const agendaStatus = getPublicAgendaStatus(item);
                const meeting = item.linkedMeeting;
                const hadirCount = meeting
                  ? buildMeetingAttendanceRows(meeting).filter((r) => isPresentStatus(r.status)).length
                  : 0;
                return (
                  <article
                    key={item.id}
                    tabIndex={0}
                    onClick={() => onOpenAgenda(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenAgenda(item.id);
                      }
                    }}
                    className="p-4 space-y-2.5 hover:bg-slate-50 dark:hover:bg-[#152238]/70 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CategoryPill category={item.kategori} />
                      <AgendaStatusPill status={agendaStatus} />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">{item.judul}</h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      <span>{formatDateShort(item.tanggal)} · {formatTimeWib(item.waktu)}</span>
                      <span>{item.lokasi || "Gedung DPRD Kabupaten Brebes"}</span>
                    </div>
                    {meeting && (
                      <div className="pt-1 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onOpenAttendance(meeting.id)}
                          className="btn-secondary text-xs py-1.5 px-3"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Lihat Daftar Hadir ({hadirCount})</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDownloadPdf(e, item)}
                          className="btn-primary text-xs py-1.5 px-3"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{downloadingId === item.id ? "PDF Terunduh" : "Unduh PDF"}</span>
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="panel-card p-10 text-center">
            <div className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">Belum ada agenda terjadwal</div>
            <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">Agenda kegiatan DPRD Kabupaten Brebes akan tampil di halaman ini.</p>
          </div>
        )}
      </div>
    </>
  );
}
