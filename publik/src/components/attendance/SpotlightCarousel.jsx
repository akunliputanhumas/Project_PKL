import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "../Icons.jsx";
import DewanAvatar from "../DewanAvatar.jsx";
import { AttendanceBadge } from "../Badges.jsx";
import { groupRowsByKomisi, isPresentStatus, parseKomisiParts } from "../../utils.js";

const AUTO_INTERVAL_MS = 2800;

function getStageMetrics(stageWidth, isSignage) {
  if (stageWidth < 460) {
    return { stride: Math.max(152, Math.round(stageWidth * 0.48)), showOuter: false, isNarrow: true };
  }
  if (stageWidth < 760) {
    return { stride: Math.round(stageWidth * 0.36), showOuter: false, isNarrow: false };
  }
  if (isSignage) {
    return { stride: Math.min(312, Math.round(stageWidth * 0.25)), showOuter: stageWidth >= 1024, isNarrow: false };
  }
  return { stride: Math.min(278, Math.round(stageWidth * 0.27)), showOuter: stageWidth >= 980, isNarrow: false };
}

function buildRelativeSlots(count) {
  if (count <= 0) return [];
  if (count === 1) return [0];
  if (count === 2) return [1, 0];
  if (count === 3) return [1, 0, -1];
  if (count === 4) return [2, 1, 0, -1];
  return [2, 1, 0, -1, -2];
}

export default function SpotlightCarousel({
  rows,
  theme = "light",
  komisiFilter = "Semua",
  autoPlay = true,
  clickable = true,
  showStatus = true,
  isSignage = false,
  onSelectKomisi,
  onTogglePlay,
  onCardOpen
}) {
  const isDark = theme === "dark";
  const groups = useMemo(() => groupRowsByKomisi(rows), [rows]);
  const komisiChoices = useMemo(() => ["Semua", ...groups.map((g) => g.full)], [groups]);
  const activeKomisi = komisiChoices.includes(komisiFilter) ? komisiFilter : "Semua";
  const scopedRows = useMemo(
    () => (activeKomisi === "Semua" ? rows : groups.find((g) => g.full === activeKomisi)?.rows || rows),
    [activeKomisi, groups, rows]
  );

  const count = scopedRows.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragPx, setDragPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [stageWidth, setStageWidth] = useState(() =>
    typeof window !== "undefined" ? Math.min(window.innerWidth, 1200) : 960
  );

  const stageRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, moved: false, lockedAxis: null });

  useEffect(() => {
    setActiveIndex(0);
  }, [activeKomisi, count]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const measure = () => {
      if (el.clientWidth > 0) setStageWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure, { passive: true });
    return () => window.removeEventListener("resize", measure);
  }, []);

  const stepBy = useCallback(
    (delta) => {
      if (count <= 1) return;
      setActiveIndex((prev) => ((prev + delta) % count + count) % count);
    },
    [count]
  );

  useEffect(() => {
    if (!autoPlay || paused || isDragging || count <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [autoPlay, paused, isDragging, count, activeIndex]);

  const metrics = useMemo(() => getStageMetrics(stageWidth, isSignage), [stageWidth, isSignage]);
  const safeActive = count > 0 ? ((activeIndex % count) + count) % count : 0;
  const activeRow = scopedRows[safeActive] || null;

  const visibleItems = useMemo(() => {
    const slots = buildRelativeSlots(count);
    return slots.map((rel) => {
      const idx = ((safeActive + rel) % count + count) % count;
      return { rel, idx, row: scopedRows[idx] };
    });
  }, [scopedRows, safeActive, count]);

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      lockedAxis: null
    };
    setPaused(true);
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.lockedAxis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      d.lockedAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
    }
    if (d.lockedAxis !== "x") return;
    d.moved = true;
    setIsDragging(true);
    setDragPx(Math.max(-metrics.stride * 1.15, Math.min(metrics.stride * 1.15, dx)));
  };

  const finishDrag = useCallback(() => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    const threshold = Math.min(54, Math.max(36, metrics.stride * 0.22));
    setDragPx((currentDrag) => {
      if (currentDrag > threshold) stepBy(1);
      else if (currentDrag < -threshold) stepBy(-1);
      return 0;
    });
    setIsDragging(false);
    setPaused(false);
    setTimeout(() => {
      dragRef.current.moved = false;
    }, 60);
  }, [metrics.stride, stepBy]);

  useEffect(() => {
    const onMove = (e) => handlePointerMove(e);
    const onUp = () => finishDrag();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  });

  const handleCardClick = (rel, row) => {
    if (dragRef.current.moved) return;
    if (rel === 0) {
      if (clickable && row?.dewanId) onCardOpen?.(row.dewanId);
    } else if (rel === 1 || rel === 2) {
      stepBy(1);
    } else if (rel === -1 || rel === -2) {
      stepBy(-1);
    }
  };

  const panelCls = isDark
    ? "rounded-2xl bg-gradient-to-b from-[#131F36] via-[#0D1629] to-[#101A2E] border border-[#243656] shadow-2xl p-3.5 sm:p-5 space-y-3.5"
    : "rounded-2xl bg-gradient-to-b from-[#F9FBFE] via-[#EEF3FA]/80 to-[#F7F9FC] border border-[#D4DFEE] shadow-panel p-3.5 sm:p-5 space-y-3.5";

  const pillCls = (active) => {
    if (isDark) {
      return active
        ? "bg-[#E5BE67] text-[#0B1120] border-[#E5BE67] font-semibold shadow-sm"
        : "bg-[#152238] text-slate-300 border-[#263858] hover:border-[#415D8C] hover:text-white";
    }
    return active
      ? "bg-[#0F2942] text-white border-[#0F2942] font-semibold shadow-sm"
      : "bg-white text-slate-700 border-[#D4DFEE] hover:border-[#0F2942]/45 hover:text-[#0F2942]";
  };

  const isRunning = autoPlay && !paused && !isDragging && count > 1;

  return (
    <section
      aria-label="Sorotan Kehadiran Anggota Dewan"
      className={panelCls}
      data-spotlight-root
    >
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap max-w-full">
          {komisiChoices.map((k) => {
            const label = k === "Semua" ? "Semua Komisi" : parseKomisiParts(k).title;
            return (
              <button
                key={k}
                type="button"
                onClick={() => onSelectKomisi?.(k)}
                className={`px-3 py-1.5 rounded-lg text-xs border transition-colors whitespace-nowrap shrink-0 ${pillCls(
                  k === activeKomisi
                )}`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
          <span className={`text-[11px] font-mono tabular-nums px-1.5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
            {count > 0 ? `${String(safeActive + 1).padStart(2, "0")} / ${String(count).padStart(2, "0")}` : "00 / 00"}
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepBy(-1)}
              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors ${
                isDark
                  ? "border-[#263858] bg-[#152238] text-slate-100 hover:bg-[#1E3150]"
                  : "border-[#D4DFEE] bg-white text-[#0F2942] hover:border-[#0F2942]/50"
              }`}
              aria-label="Anggota sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onTogglePlay?.()}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                isDark
                  ? "border-[#E5BE67]/50 bg-[#E5BE67] text-[#0B1120] hover:bg-[#F0CE82]"
                  : "border-[#0F2942] bg-[#0F2942] text-white hover:bg-[#16385A]"
              }`}
            >
              {autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{autoPlay ? "Jeda" : "Putar"}</span>
            </button>
            <button
              type="button"
              onClick={() => stepBy(1)}
              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors ${
                isDark
                  ? "border-[#263858] bg-[#152238] text-slate-100 hover:bg-[#1E3150]"
                  : "border-[#D4DFEE] bg-white text-[#0F2942] hover:border-[#0F2942]/50"
              }`}
              aria-label="Anggota berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => {
          if (!dragRef.current.active) setPaused(false);
        }}
        className={`spotlight-stage ${isSignage ? "is-tv" : ""} ${isDark ? "is-dark" : "is-light"}`}
      >
        {visibleItems.map(({ rel, idx, row }) => {
          if (!row) return null;
          const present = isPresentStatus(row.status);
          const normDrag = metrics.stride > 0 ? dragPx / metrics.stride : 0;
          const visualPos = -rel + normDrag;
          const absPos = Math.abs(visualPos);
          const isCenter = rel === 0 && Math.abs(normDrag) < 0.35;

          const tx = visualPos * metrics.stride;
          const scale = Math.max(0.66, 1 - absPos * 0.16);
          const blurPx = absPos <= 0.08 ? 0 : Math.min(8, Math.pow(absPos, 1.15) * (metrics.isNarrow ? 3.8 : 3.4));
          const opacity =
            absPos > 1.45
              ? metrics.showOuter
                ? Math.max(0, 0.24 - (absPos - 1.45) * 0.35)
                : 0
              : Math.max(0.32, 1 - absPos * 0.42);
          const zIndex = Math.round(40 - absPos * 12);

          const cardSurface = isDark
            ? isCenter
              ? present && showStatus
                ? "border-emerald-400/80 bg-[#132038] shadow-2xl ring-1 ring-emerald-400/30"
                : "border-[#E5BE67]/80 bg-[#132038] shadow-2xl ring-1 ring-[#E5BE67]/25"
              : "border-[#243656] bg-[#111B2E]/95 shadow-lg"
            : isCenter
              ? present && showStatus
                ? "border-emerald-600/80 bg-white shadow-2xl ring-2 ring-emerald-500/15"
                : "border-[#0F2942] bg-white shadow-2xl ring-2 ring-[#0F2942]/15"
              : "border-[#D4DFEE] bg-white/95 shadow-md";

          return (
            <article
              key={row.dewanId || `member-${idx}`}
              data-spotlight-card={rel}
              data-spotlight-active={rel === 0 ? "true" : "false"}
              onClick={() => handleCardClick(rel, row)}
              style={{
                transform: `translate3d(calc(-50% + ${tx.toFixed(1)}px), -50%, 0) scale(${scale.toFixed(3)})`,
                opacity: opacity.toFixed(3),
                filter: blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : "none",
                zIndex,
                transition: isDragging
                  ? "none"
                  : "transform 640ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease, filter 520ms ease",
                pointerEvents: absPos > 1.45 ? "none" : "auto"
              }}
              className={`spotlight-card rounded-2xl border-2 overflow-hidden flex flex-col select-none ${cardSurface} ${
                clickable || rel !== 0 ? "cursor-pointer" : ""
              }`}
            >
              <div className={`relative flex-1 min-h-0 ${isDark ? "bg-[#0B1324]" : "bg-[#E9EEF6]"} overflow-hidden`}>
                <DewanAvatar
                  fotoUrl={row.fotoUrl}
                  nama={row.nama}
                  dark={isDark}
                  draggable={false}
                  className="w-full h-full border-0 rounded-none"
                  textClass="font-serif text-4xl font-bold"
                />
                {showStatus && (
                  <div className="absolute top-2.5 right-2.5 shadow-sm">
                    <AttendanceBadge status={row.status} dark={isDark} />
                  </div>
                )}
              </div>
              <div className={`p-3 sm:p-3.5 text-center ${isDark ? "bg-[#132038] border-t border-[#243656]" : "bg-white border-t border-[#E4EAF3]"}`}>
                <div className={`text-[13px] sm:text-sm font-bold leading-snug line-clamp-2 ${isDark ? "text-slate-50" : "text-[#0F1E33]"}`}>
                  {row.nama}
                </div>
                <div className={`mt-0.5 text-[11px] font-semibold truncate ${isDark ? "text-[#E5BE67]" : "text-[#B91C1C]"}`}>
                  {row.jabatan || "Anggota"}
                </div>
                <div className={`text-[10.5px] truncate ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  {[parseKomisiParts(row.komisi).title, row.fraksi].filter(Boolean).join(" · ")}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {activeRow && (
        <div
          className={`relative overflow-hidden rounded-xl border ${
            isDark
              ? "border-[#243656] bg-[#0B1324]/90 text-slate-50"
              : "border-[#D4DFEE] bg-white text-[#0F1E33]"
          } px-3.5 py-2.5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="font-bold">{activeRow.nama}</span>
              <span className="text-slate-400 mx-1.5">&middot;</span>
              <span className={isDark ? "text-slate-300" : "text-slate-600"}>
                {[activeRow.jabatan, parseKomisiParts(activeRow.komisi).title, activeRow.fraksi]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            {showStatus && (
              <div className="shrink-0">
                <AttendanceBadge status={activeRow.status} dark={isDark} />
              </div>
            )}
          </div>
          {isRunning && (
            <div className="absolute inset-x-0 bottom-0 h-[2.5px] bg-transparent">
              <div
                key={`${activeKomisi}-${safeActive}`}
                className={`h-full spotlight-progress-bar ${isDark ? "bg-[#E5BE67]" : "bg-[#0F2942]"}`}
                style={{ "--spot-ms": `${AUTO_INTERVAL_MS}ms` }}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
