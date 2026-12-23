import React, { useEffect, useMemo, useRef } from "react";
import { ChevronDown } from "../Icons.jsx";
import DewanAvatar from "../DewanAvatar.jsx";
import { AttendanceBadge } from "../Badges.jsx";
import { compareDewanByJabatan } from "../../utils.js";

export function parseKomisiParts(rawKomisi) {
  const label = String(rawKomisi || "").trim() || "Lainnya";
  const m = label.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  if (m) return { full: label, title: m[1].trim(), subtitle: m[2].trim() };
  return { full: label, title: label, subtitle: "" };
}

export function getKomisiSortRank(rawKomisi) {
  const s = String(rawKomisi || "").toLowerCase();
  if (s.includes("pimpinan")) return 0;
  if (/\bkomisi\s*i\b/.test(s) && !/\bkomisi\s*i[iv]/.test(s)) return 1;
  if (/\bkomisi\s*ii\b/.test(s) && !/\bkomisi\s*iii\b/.test(s)) return 2;
  if (/\bkomisi\s*iii\b/.test(s)) return 3;
  if (/\bkomisi\s*iv\b/.test(s)) return 4;
  return 9;
}

export function groupRowsByKomisi(rows) {
  const map = new Map();
  (rows || []).forEach((row) => {
    const raw = String(row.komisi || "").trim() || "Lainnya";
    const key = raw.toLowerCase();
    if (!map.has(key)) {
      const parts = parseKomisiParts(raw);
      map.set(key, {
        key,
        full: parts.full,
        title: parts.title,
        subtitle: parts.subtitle,
        rank: getKomisiSortRank(raw),
        rows: []
      });
    }
    map.get(key).rows.push(row);
  });
  return Array.from(map.values())
    .sort((a, b) => a.rank - b.rank || a.full.localeCompare(b.full, "id"))
    .map((group) => ({
      ...group,
      rows: [...group.rows].sort(compareDewanByJabatan)
    }));
}

function KomisiViewport({ grp, isOpen, isDark, isColumns, autoPlay, clickable, showStatus, onCardOpen }) {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);

  useEffect(() => {
    const el = viewportRef.current;
    const track = trackRef.current;
    if (!el || !track) return undefined;

    if (!isOpen) {
      el.scrollTop = 0;
      el.querySelector("[data-komisi-clone]")?.remove();
      return undefined;
    }

    const box = {
      el,
      track,
      clone: el.querySelector("[data-komisi-clone]"),
      loopHeight: 0,
      paused: false,
      pauseUntil: 0,
      pos: el.scrollTop || 0
    };

    const ensureLoop = () => {
      if (el.clientHeight <= 0) return;
      const baseHeight = track.offsetHeight;
      if (baseHeight <= el.clientHeight + 4) {
        box.loopHeight = 0;
        if (box.clone) {
          box.clone.remove();
          box.clone = null;
        }
        return;
      }
      if (!box.clone) {
        const clone = track.cloneNode(true);
        clone.removeAttribute("data-komisi-track");
        clone.setAttribute("data-komisi-clone", "true");
        clone.setAttribute("aria-hidden", "true");
        if (track.classList.contains("divide-y")) {
          clone.classList.add("border-t", "border-zinc-800/90");
        }
        clone.querySelectorAll("[tabindex]").forEach((n) => n.setAttribute("tabindex", "-1"));
        el.appendChild(clone);
        box.clone = clone;
      }
      const measured = box.clone.offsetTop - track.offsetTop;
      box.loopHeight = measured > 10 ? measured : baseHeight;
    };

    const pause = () => { box.paused = true; };
    const resume = () => {
      box.pos = box.loopHeight > 0 ? el.scrollTop % box.loopHeight : el.scrollTop;
      box.paused = false;
      box.pauseUntil = performance.now() + 650;
    };
    const onWheel = () => {
      box.pos = box.loopHeight > 0 ? el.scrollTop % box.loopHeight : el.scrollTop;
      box.pauseUntil = performance.now() + 2000;
    };
    const onCloneClick = (e) => {
      if (typeof onCardOpen !== "function") return;
      const card = e.target?.closest?.("[data-komisi-clone] [data-dewan-detail]");
      if (card) {
        const id = card.getAttribute("data-dewan-detail");
        if (id) onCardOpen(id);
      }
    };
    const onResize = () => ensureLoop();

    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("touchstart", pause, { passive: true });
    el.addEventListener("touchend", resume, { passive: true });
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", resume);
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("click", onCloneClick);
    window.addEventListener("resize", onResize, { passive: true });

    let rafId = null;
    let lastTs = performance.now();
    const speed = isColumns ? 28 : 26;

    const tick = (now) => {
      const dt = Math.min(0.06, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      if (autoPlay && !box.paused && now >= box.pauseUntil && el.isConnected) {
        ensureLoop();
        if (box.loopHeight > 0) {
          box.pos += dt * speed;
          if (box.pos >= box.loopHeight) box.pos -= box.loopHeight;
          el.scrollTop = box.pos;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", resume);
      el.removeEventListener("touchstart", pause);
      el.removeEventListener("touchend", resume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", resume);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("click", onCloneClick);
      window.removeEventListener("resize", onResize);
      if (box.clone) box.clone.remove();
    };
  }, [isOpen, autoPlay, isColumns, grp.rows.length, onCardOpen]);

  const bodyH = isColumns ? "h-[430px]" : "max-h-[256px]";
  const trackCls = isColumns
    ? "flex flex-col divide-y divide-zinc-800/90"
    : "grid grid-cols-1 sm:grid-cols-2 gap-2 px-2.5 sm:px-3 py-1";

  return (
    <div
      ref={viewportRef}
      data-komisi-autoscroll={grp.key}
      className={`${isOpen ? "" : "hidden "}komisi-scroll-viewport ${bodyH} ${
        isDark ? "bg-zinc-950/60" : "bg-zinc-50/60 border-t border-zinc-200"
      }`}
    >
      <div ref={trackRef} data-komisi-track className={trackCls}>
        {grp.rows.map((row) => {
          const cardCls = isColumns
            ? `px-3 py-2.5 flex items-center gap-2.5 min-w-0 ${
                clickable
                  ? isDark
                    ? "hover:bg-zinc-800/50 cursor-pointer"
                    : "hover:bg-zinc-100/80 cursor-pointer"
                  : ""
              } transition-colors`
            : isDark
              ? `rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 flex items-center gap-2.5 min-w-0 ${clickable ? "hover:border-zinc-600 cursor-pointer" : ""} transition-colors`
              : `rounded-md border border-zinc-200 bg-white px-3 py-2 flex items-center gap-2.5 min-w-0 ${clickable ? "hover:border-zinc-400 cursor-pointer" : ""} transition-colors`;

          return (
            <article
              key={row.dewanId || row.nama}
              role={clickable && row.dewanId ? "button" : undefined}
              tabIndex={clickable && row.dewanId ? 0 : undefined}
              data-dewan-detail={clickable && row.dewanId ? row.dewanId : undefined}
              onClick={() => {
                if (clickable && row.dewanId) onCardOpen?.(row.dewanId);
              }}
              onKeyDown={(e) => {
                if (clickable && row.dewanId && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onCardOpen?.(row.dewanId);
                }
              }}
              className={cardCls}
            >
              <DewanAvatar fotoUrl={row.fotoUrl} nama={row.nama} dark={isDark} />
              <div className="min-w-0 flex-1">
                <div className={`text-[12.5px] font-semibold ${isDark ? "text-zinc-100" : "text-zinc-950"} leading-snug line-clamp-2`}>
                  {row.nama}
                </div>
                <div className={`mt-0.5 text-[11px] font-medium ${isDark ? "text-zinc-300" : "text-zinc-700"} truncate`}>
                  {row.jabatan || "Anggota"}
                </div>
                <div className="text-[10.5px] text-zinc-500 truncate">{row.fraksi || ""}</div>
              </div>
              {showStatus && <AttendanceBadge status={row.status} dark={isDark} />}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default function KomisiBoxes({
  rows,
  theme = "light",
  mode = "accordion",
  openKomisi = null,
  collapsedMap = {},
  autoPlay = true,
  clickable = true,
  showStatus = true,
  onToggleKomisi,
  onCardOpen
}) {
  const groups = useMemo(() => groupRowsByKomisi(rows), [rows]);
  const isDark = theme === "dark";
  const isColumns = mode === "columns";
  const activeOpenKey = !isColumns && openKomisi && groups.some((g) => g.key === openKomisi) ? openKomisi : null;

  const containerCls = isColumns
    ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-start"
    : "space-y-2";

  return (
    <section aria-label="Daftar Kehadiran Per Komisi" className={containerCls}>
      {groups.map((grp) => {
        const isOpen = isColumns ? !Boolean(collapsedMap[grp.key]) : activeOpenKey === grp.key;
        const boxCls = isDark
          ? "rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden flex flex-col"
          : "rounded-lg bg-white border border-zinc-200 overflow-hidden shadow-panel";
        const headCls = isDark
          ? `w-full px-3.5 py-2.5 ${isOpen ? "bg-zinc-800/90 border-b border-zinc-800" : "bg-zinc-900 hover:bg-zinc-800/70"} flex items-center justify-between gap-2 text-left transition-colors`
          : `w-full px-3.5 sm:px-4 py-2.5 ${isOpen ? "bg-zinc-900 text-white" : "bg-white hover:bg-zinc-50 text-zinc-950"} flex items-center justify-between gap-2 text-left transition-colors`;

        return (
          <div key={grp.key} className={`komisi-box ${isOpen ? "" : "is-collapsed"} ${boxCls}`} data-komisi-box={grp.key}>
            <button
              type="button"
              data-komisi-toggle={grp.key}
              aria-expanded={isOpen}
              onClick={() => onToggleKomisi?.(grp.key)}
              className={headCls}
            >
              <div className={`min-w-0 flex-1 ${isColumns ? "" : "flex flex-col sm:flex-row sm:items-baseline sm:gap-2"}`}>
                <span className="block text-[13px] font-semibold tracking-tight truncate">{grp.title}</span>
                {grp.subtitle && (
                  <span className={`block text-[11px] ${isDark ? "text-zinc-400" : isOpen ? "text-zinc-300" : "text-zinc-500"} truncate`}>
                    {grp.subtitle}
                  </span>
                )}
              </div>
              <span
                className={`komisi-chevron w-6 h-6 rounded ${
                  isDark ? "bg-zinc-800 text-zinc-300" : isOpen ? "bg-white/15 text-white" : "bg-zinc-100 text-zinc-600"
                } flex items-center justify-center shrink-0`}
                aria-hidden="true"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </span>
            </button>

            <KomisiViewport
              grp={grp}
              isOpen={isOpen}
              isDark={isDark}
              isColumns={isColumns}
              autoPlay={autoPlay}
              clickable={clickable}
              showStatus={showStatus}
              onCardOpen={onCardOpen}
            />
          </div>
        );
      })}
    </section>
  );
}
