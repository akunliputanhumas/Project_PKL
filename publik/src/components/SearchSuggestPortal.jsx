import React, { useEffect, useState, useRef } from "react";
import { scoreSmartMatch, getSmartHighlightSegments } from "../fuzzy.js";
import { stopSmoothScroll, startSmoothScroll } from "../motion.js";

function HighlightedText({ text, query }) {
  const segments = getSmartHighlightSegments(text, query);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.match ? (
          <mark
            key={idx}
            className="bg-amber-100 text-[#0B1F3A] rounded px-0.5 font-semibold"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
}

export function rankSuggestions(candidates, query, limit = 7) {
  const q = String(query || "").trim();
  const seen = new Set();
  const unique = [];
  candidates.forEach((item) => {
    const key = `${item.kind || ""}::${String(item.id || item.value || "").toLowerCase()}`;
    if (!item.title || seen.has(key)) return;
    seen.add(key);
    unique.push(item);
  });
  if (!q) return unique.slice(0, Math.min(6, limit));
  const scored = [];
  unique.forEach((item) => {
    const score = scoreSmartMatch(q, {
      primary: item.title || "",
      secondary: `${item.subtitle || ""} ${item.badge || ""}`
    });
    if (score > 0) scored.push({ item, score });
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

export default function SearchSuggestPortal({
  isOpen,
  anchorEl,
  scopeLabel,
  query,
  items,
  activeIndex,
  onSelect,
  onClose
}) {
  const portalRef = useRef(null);
  const [style, setStyle] = useState({});

  useEffect(() => {
    if (!isOpen) return undefined;
    document.documentElement.classList.add("scroll-locked");
    document.body.classList.add("scroll-locked");
    stopSmoothScroll();
    return () => {
      document.documentElement.classList.remove("scroll-locked");
      document.body.classList.remove("scroll-locked");
      startSmoothScroll();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !anchorEl) return undefined;
    const updatePos = () => {
      const rect = anchorEl.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        onClose?.();
        return;
      }
      const maxW = Math.max(240, window.innerWidth - 16);
      const width = Math.min(Math.max(rect.width, 280), maxW);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const spaceBelow = window.innerHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      if (spaceBelow < 200 && spaceAbove > spaceBelow) {
        setStyle({
          width: `${Math.round(width)}px`,
          left: `${Math.round(left)}px`,
          top: "auto",
          bottom: `${Math.round(window.innerHeight - rect.top + 6)}px`
        });
      } else {
        setStyle({
          width: `${Math.round(width)}px`,
          left: `${Math.round(left)}px`,
          bottom: "auto",
          top: `${Math.round(rect.bottom + 6)}px`
        });
      }
    };
    updatePos();
    window.addEventListener("resize", updatePos);
    return () => window.removeEventListener("resize", updatePos);
  }, [isOpen, anchorEl, onClose, items.length, query]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    const el = portalRef.current?.querySelector(`[data-pub-suggest-idx="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeIndex]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onDocClick = (e) => {
      if (
        portalRef.current &&
        !portalRef.current.contains(e.target) &&
        e.target !== anchorEl &&
        !(anchorEl?.parentElement && anchorEl.parentElement.contains(e.target))
      ) {
        onClose?.();
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [isOpen, anchorEl, onClose]);

  if (!isOpen || (items.length === 0 && !String(query || "").trim())) return null;

  return (
    <>
      <div
        id="public-search-backdrop"
        onClick={() => {
          onClose?.();
          anchorEl?.blur();
        }}
        className="fixed inset-0 z-[42] bg-zinc-950/20 backdrop-blur-[1px] transition-opacity touch-none"
        aria-hidden="true"
      />
      <div
        ref={portalRef}
        id="public-search-portal"
        role="listbox"
        aria-label="Saran pencarian"
        style={style}
        className="fixed z-[48] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-lg shadow-xl overflow-hidden overscroll-contain"
      >
        <div className="px-3.5 py-2 bg-slate-100 dark:bg-zinc-800/80 border-b border-slate-200 dark:border-zinc-700 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-zinc-300">
          <span className="font-semibold text-zinc-950 dark:text-zinc-50 truncate">{scopeLabel}</span>
          <span className="tabular-nums shrink-0">{items.length} saran</span>
        </div>
        {items.length === 0 ? (
          <div className="px-3.5 py-3 text-xs text-slate-600 dark:text-zinc-300">
            Tidak ditemukan saran untuk &ldquo;<span className="font-semibold text-zinc-950 dark:text-zinc-50">{query}</span>&rdquo;.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800 max-h-[min(18rem,52dvh)] overflow-y-auto overscroll-contain">
            {items.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={`${item.kind}-${item.id}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isActive ? "true" : "false"}
                  data-pub-suggest-idx={idx}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelect?.(item);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 ${
                    isActive ? "bg-slate-100 dark:bg-zinc-800" : "hover:bg-slate-50 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-950 dark:text-zinc-50 truncate">
                      <HighlightedText text={item.title} query={query} />
                    </div>
                    {item.subtitle && (
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400 truncate">
                        <HighlightedText text={item.subtitle} query={query} />
                      </div>
                    )}
                  </div>
                  {item.badge && (
                    <span className="shrink-0 px-2 py-0.5 rounded text-[11px] font-medium border bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
