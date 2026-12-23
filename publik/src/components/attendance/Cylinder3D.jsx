import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "../Icons.jsx";
import DewanAvatar from "../DewanAvatar.jsx";
import { AttendanceBadge } from "../Badges.jsx";
import { isPresentStatus } from "../../utils.js";
import { groupRowsByKomisi, parseKomisiParts } from "./KomisiBoxes.jsx";

function getResponsiveSlotSize(vw) {
  if (vw < 480) return 6;
  if (vw < 768) return 8;
  if (vw < 1024) return 10;
  return 12;
}

export default function Cylinder3D({
  rows,
  theme = "light",
  komisiFilter = "Semua",
  batchIndex = 0,
  autoPlay = true,
  clickable = true,
  showStatus = true,
  isSignage = false,
  onSelectKomisi,
  onBatchStep,
  onTogglePlay,
  onCardOpen
}) {
  const isDark = theme === "dark";
  const [slotSize, setSlotSize] = useState(() =>
    typeof window !== "undefined" ? getResponsiveSlotSize(window.innerWidth) : 12
  );

  useEffect(() => {
    const syncSlot = () => setSlotSize(getResponsiveSlotSize(window.innerWidth));
    window.addEventListener("resize", syncSlot, { passive: true });
    return () => window.removeEventListener("resize", syncSlot);
  }, []);

  const groups = useMemo(() => groupRowsByKomisi(rows), [rows]);
  const komisiChoices = useMemo(() => ["Semua", ...groups.map((g) => g.full)], [groups]);
  const activeKomisi = komisiChoices.includes(komisiFilter) ? komisiFilter : "Semua";
  const scopedRows = useMemo(
    () => (activeKomisi === "Semua" ? rows : groups.find((g) => g.full === activeKomisi)?.rows || rows),
    [activeKomisi, groups, rows]
  );

  const totalBatches = Math.max(1, Math.ceil(scopedRows.length / slotSize));
  const safeBatch = ((batchIndex % totalBatches) + totalBatches) % totalBatches;
  const ringRows = useMemo(
    () => scopedRows.slice(safeBatch * slotSize, safeBatch * slotSize + slotSize),
    [scopedRows, safeBatch, slotSize]
  );
  const firstRow = ringRows[0] || null;

  const stageRef = useRef(null);
  const ringRef = useRef(null);
  const spotNameRef = useRef(null);
  const spotMetaRef = useRef(null);
  const spotStatusRef = useRef(null);
  const stateRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    const ring = ringRef.current;
    if (!stage || !ring || ringRows.length === 0) return undefined;
    const cards = Array.from(ring.querySelectorAll("[data-cyl-card]"));
    if (!cards.length) return undefined;

    const count = cards.length;
    const stepDeg = 360 / Math.max(count, 1);
    const cyl = {
      angle: 0,
      targetAngle: null,
      accumulatedDeg: 0,
      paused: false,
      dragging: false,
      dragStartX: 0,
      dragStartAngle: 0,
      dragMoved: false,
      radius: 240,
      depthOffset: 280,
      stepDeg,
      count
    };
    stateRef.current = cyl;

    const computeRadius = () => {
      const stageW = stage.clientWidth || 340;
      const cardW = cards[0]?.offsetWidth || 136;
      const isNarrow = stageW < 640;
      const minGap = isNarrow ? 44 : 28;
      const nonOverlapRadius =
        count <= 1
          ? 0
          : count === 2
            ? Math.round(cardW * 0.95)
            : Math.round((cardW + minGap) / (2 * Math.sin(Math.PI / count)));

      if (isNarrow) {
        cyl.radius = count <= 1 ? 0 : Math.max(175, Math.min(310, nonOverlapRadius));
        cyl.depthOffset = cyl.radius + Math.round(cardW * 0.65);
      } else {
        const idealTan =
          count <= 2
            ? Math.round(cardW * 0.95)
            : Math.round((cardW + minGap) / (2 * Math.tan(Math.PI / count)));
        const maxFit = Math.max(220, Math.round(stageW * (isSignage ? 0.44 : 0.41)));
        cyl.radius = count <= 1 ? 0 : Math.max(nonOverlapRadius, Math.min(440, Math.min(idealTan, maxFit)));
        cyl.depthOffset = cyl.radius + 24;
      }
    };

    const paint = () => {
      const r = cyl.radius;
      const zPull = cyl.depthOffset;
      const isNarrow = (stage.clientWidth || 360) < 640;
      ring.style.transform = `translateZ(${-zPull}px) rotateY(${-cyl.angle}deg)`;
      let bestCos = -2;
      let frontCard = cards[0];
      cards.forEach((card, i) => {
        const cardDeg = i * cyl.stepDeg;
        const relRad = ((cardDeg - cyl.angle) * Math.PI) / 180;
        const cosVal = Math.cos(relRad);
        const opacity = isNarrow
          ? (cosVal >= 0.2 ? 0.55 + cosVal * 0.45 : Math.max(0.14, 0.35 + cosVal * 0.3))
          : (cosVal >= 0 ? 0.62 + cosVal * 0.38 : Math.max(0.2, 0.62 + cosVal * 0.42));
        const scale = isNarrow
          ? 0.78 + (cosVal + 1) * 0.11
          : 0.84 + (cosVal + 1) * 0.08;
        card.style.transform = `rotateY(${cardDeg}deg) translateZ(${r}px) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = String(Math.round((cosVal + 1) * 50));
        if (cosVal > bestCos) {
          bestCos = cosVal;
          frontCard = card;
        }
      });
      if (frontCard && spotNameRef.current) {
        spotNameRef.current.textContent = frontCard.getAttribute("data-cyl-name") || "";
        if (spotMetaRef.current) {
          spotMetaRef.current.textContent = [
            frontCard.getAttribute("data-cyl-jabatan"),
            frontCard.getAttribute("data-cyl-komisi"),
            frontCard.getAttribute("data-cyl-fraksi")
          ]
            .filter(Boolean)
            .join(" · ");
        }
        if (spotStatusRef.current) {
          spotStatusRef.current.textContent = frontCard.getAttribute("data-cyl-status") || "";
        }
      }
    };

    computeRadius();
    paint();

    const onResize = () => {
      computeRadius();
      paint();
    };
    const onPointerDown = (e) => {
      cyl.dragging = true;
      cyl.dragStartX = e.clientX;
      cyl.dragStartAngle = cyl.angle;
      cyl.dragMoved = false;
      cyl.targetAngle = null;
    };
    const onPointerMove = (e) => {
      if (!cyl.dragging) return;
      const dx = e.clientX - cyl.dragStartX;
      if (Math.abs(dx) > 6) cyl.dragMoved = true;
      cyl.angle = cyl.dragStartAngle - dx * 0.36;
      paint();
    };
    const onPointerUp = () => { cyl.dragging = false; };
    const onEnter = () => { cyl.paused = true; };
    const onLeave = () => { cyl.paused = false; cyl.dragging = false; };

    window.addEventListener("resize", onResize, { passive: true });
    stage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    stage.addEventListener("mouseenter", onEnter);
    stage.addEventListener("mouseleave", onLeave);

    let rafId = null;
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.06, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      let changed = false;
      if (cyl.targetAngle !== null && !cyl.dragging) {
        const diff = cyl.targetAngle - cyl.angle;
        if (Math.abs(diff) < 0.15) {
          cyl.angle = cyl.targetAngle;
          cyl.targetAngle = null;
        } else {
          cyl.angle += diff * Math.min(1, dt * 8);
        }
        changed = true;
      } else if (autoPlay && !cyl.paused && !cyl.dragging && cyl.count > 1) {
        const delta = dt * (isSignage ? 15 : 13);
        cyl.angle += delta;
        cyl.accumulatedDeg += delta;
        changed = true;
        if (totalBatches > 1 && cyl.accumulatedDeg >= 360) {
          cyl.accumulatedDeg = 0;
          onBatchStep?.(1);
          return;
        }
      }
      if (changed) paint();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      stage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      stage.removeEventListener("mouseenter", onEnter);
      stage.removeEventListener("mouseleave", onLeave);
    };
  }, [ringRows, autoPlay, isSignage, totalBatches, onBatchStep]);

  const stepRotate = (dir) => {
    const cyl = stateRef.current;
    if (!cyl) return;
    const base = cyl.targetAngle !== null ? cyl.targetAngle : cyl.angle;
    cyl.targetAngle = Math.round(base / cyl.stepDeg) * cyl.stepDeg + dir * cyl.stepDeg;
  };

  const handleCardClick = (idx, dewanId) => {
    const cyl = stateRef.current;
    if (!cyl || cyl.dragMoved) return;
    const cardDeg = idx * cyl.stepDeg;
    const diff = ((((cardDeg - cyl.angle) % 360) + 540) % 360) - 180;
    if (Math.abs(diff) < Math.max(18, cyl.stepDeg * 0.55)) {
      if (clickable && dewanId) onCardOpen?.(dewanId);
    } else {
      cyl.targetAngle = cyl.angle + diff;
    }
  };

  const panelCls = isDark
    ? "rounded-xl bg-gradient-to-b from-zinc-900 via-zinc-950 to-zinc-900 border border-zinc-800 p-3.5 sm:p-5 space-y-3.5"
    : "rounded-xl bg-gradient-to-b from-zinc-50 via-zinc-100/80 to-zinc-50 border border-zinc-200 p-3.5 sm:p-5 space-y-3.5";

  const pillCls = (active) => {
    if (isDark) {
      return active
        ? "bg-white text-zinc-950 border-white font-semibold"
        : "bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-zinc-500";
    }
    return active
      ? "bg-zinc-900 text-white border-zinc-900 font-semibold"
      : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400";
  };

  return (
    <section aria-label="Tampilan Silinder 3D Kehadiran Dewan" className={panelCls} data-cylinder-root>
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap max-w-full">
          {komisiChoices.map((k) => {
            const label = k === "Semua" ? "Semua Komisi" : parseKomisiParts(k).title;
            return (
              <button
                key={k}
                type="button"
                onClick={() => onSelectKomisi?.(k)}
                className={`px-2.5 py-1.5 rounded-md text-xs border transition-colors whitespace-nowrap shrink-0 ${pillCls(
                  k === activeKomisi
                )}`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 shrink-0">
          {totalBatches > 1 && (
            <div className="inline-flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={() => onBatchStep?.(-1)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border ${
                  isDark ? "border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                }`}
                aria-label="Kelompok sebelumnya"
              >
                &laquo;
              </button>
              <span className={`text-[11px] font-mono tabular-nums px-1.5 ${isDark ? "text-zinc-300" : "text-zinc-600"}`}>
                {safeBatch + 1}/{totalBatches}
              </span>
              <button
                type="button"
                onClick={() => onBatchStep?.(1)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border ${
                  isDark ? "border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                }`}
                aria-label="Kelompok berikutnya"
              >
                &raquo;
              </button>
            </div>
          )}
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepRotate(-1)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium border ${
                isDark ? "border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
              }`}
              aria-label="Putar kiri"
            >
              &larr;
            </button>
            <button
              type="button"
              onClick={() => onTogglePlay?.()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border ${
                isDark ? "border-zinc-700 bg-zinc-800 text-white hover:bg-zinc-700" : "border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800"
              }`}
            >
              {autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{autoPlay ? "Jeda" : "Putar 3D"}</span>
            </button>
            <button
              type="button"
              onClick={() => stepRotate(1)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium border ${
                isDark ? "border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
              }`}
              aria-label="Putar kanan"
            >
              &rarr;
            </button>
          </div>
        </div>
      </div>

      <div ref={stageRef} className={`cyl-stage ${isDark ? "is-tv" : ""}`}>
        <div ref={ringRef} className="cyl-ring">
          {ringRows.map((row, idx) => {
            const present = isPresentStatus(row.status);
            const cardBorder = isDark
              ? present && showStatus
                ? "border-emerald-500/60 bg-zinc-900"
                : "border-zinc-700 bg-zinc-900"
              : present && showStatus
                ? "border-emerald-500/60 bg-white"
                : "border-zinc-200 bg-white";

            return (
              <article
                key={row.dewanId || idx}
                onClick={() => handleCardClick(idx, row.dewanId)}
                className={`cyl-card rounded-xl border-2 shadow-lg overflow-hidden flex flex-col ${cardBorder} ${
                  clickable ? "cursor-pointer" : ""
                }`}
                data-cyl-card={idx}
                data-cyl-name={row.nama}
                data-cyl-jabatan={row.jabatan || "Anggota"}
                data-cyl-komisi={parseKomisiParts(row.komisi).title}
                data-cyl-fraksi={row.fraksi || ""}
                data-cyl-status={showStatus ? (present ? "Hadir" : "Tidak Hadir") : ""}
              >
                <div className={`relative flex-1 min-h-0 ${isDark ? "bg-zinc-800" : "bg-zinc-100"} overflow-hidden`}>
                  <DewanAvatar
                    fotoUrl={row.fotoUrl}
                    nama={row.nama}
                    dark={isDark}
                    draggable={false}
                    className="w-full h-full border-0 rounded-none"
                    textClass="font-serif text-3xl font-bold"
                  />
                  {showStatus && (
                    <div className="absolute top-2 right-2 shadow-sm">
                      <AttendanceBadge status={row.status} dark={isDark} />
                    </div>
                  )}
                </div>
                <div className={`p-2 sm:p-3 ${isDark ? "bg-zinc-900 border-t border-zinc-800" : "bg-white border-t border-zinc-200"}`}>
                  <div className={`text-[11.5px] sm:text-[13px] font-semibold ${isDark ? "text-white" : "text-zinc-950"} leading-snug line-clamp-2`}>
                    {row.nama}
                  </div>
                  <div className={`mt-0.5 text-[10px] sm:text-[10.5px] font-medium ${isDark ? "text-amber-300" : "text-red-700"} truncate`}>
                    {row.jabatan || "Anggota"}
                  </div>
                  <div className={`text-[9.5px] sm:text-[10px] ${isDark ? "text-zinc-400" : "text-zinc-500"} truncate`}>
                    {row.fraksi || parseKomisiParts(row.komisi).title}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {firstRow && (
        <div
          className={`rounded-lg border ${
            isDark ? "border-zinc-800 bg-zinc-950 text-white" : "border-zinc-200 bg-white text-zinc-950"
          } px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs`}
        >
          <div className="min-w-0">
            <span ref={spotNameRef} className="font-semibold">{firstRow.nama}</span>
            <span className="text-zinc-400 mx-1.5">&middot;</span>
            <span ref={spotMetaRef} className={isDark ? "text-zinc-400" : "text-zinc-600"}>
              {[firstRow.jabatan, parseKomisiParts(firstRow.komisi).title, firstRow.fraksi].filter(Boolean).join(" · ")}
            </span>
          </div>
          <span ref={spotStatusRef} className={`font-semibold ${isDark ? "text-zinc-200" : "text-zinc-950"} shrink-0`}>
            {showStatus ? (isPresentStatus(firstRow.status) ? "Hadir" : "Tidak Hadir") : ""}
          </span>
        </div>
      )}
    </section>
  );
}
