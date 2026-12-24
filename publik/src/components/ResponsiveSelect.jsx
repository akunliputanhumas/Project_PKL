import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "./Icons.jsx";
import { stopSmoothScroll, startSmoothScroll } from "../motion.js";

export default function ResponsiveSelect({
  id,
  value,
  options = [],
  onChange,
  ariaLabel,
  sheetTitle,
  placeholder = "Pilih...",
  className = "",
  buttonClassName = "",
  forceDark = false
}) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [desktopPos, setDesktopPos] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listboxId = useId();

  const normalized = useMemo(
    () =>
      (options || []).map((opt, idx) =>
        typeof opt === "string"
          ? { value: opt, label: opt, _flatIdx: idx }
          : { ...opt, _flatIdx: idx }
      ),
    [options]
  );

  const selectedIdx = useMemo(
    () => normalized.findIndex((o) => String(o.value) === String(value)),
    [normalized, value]
  );

  const selected = selectedIdx >= 0 ? normalized[selectedIdx] : (normalized[0] || null);

  const grouped = useMemo(() => {
    const groups = [];
    const indexByGroup = new Map();
    for (const opt of normalized) {
      const g = opt.group || "";
      if (!indexByGroup.has(g)) {
        indexByGroup.set(g, groups.length);
        groups.push({ group: g, items: [] });
      }
      groups[indexByGroup.get(g)].items.push(opt);
    }
    return groups;
  }, [normalized]);

  const handleSelect = useCallback(
    (nextVal) => {
      setOpen(false);
      if (String(nextVal) !== String(value)) {
        onChange?.(nextVal);
      }
      triggerRef.current?.focus({ preventScroll: true });
    },
    [onChange, value]
  );

  const openMenu = useCallback(
    (initialIndex) => {
      const fallback = selectedIdx >= 0 ? selectedIdx : 0;
      const target =
        typeof initialIndex === "number" && initialIndex >= 0 && initialIndex < normalized.length
          ? initialIndex
          : fallback;
      setActiveIdx(normalized.length > 0 ? target : -1);
      setOpen(true);
    },
    [normalized.length, selectedIdx]
  );

  useEffect(() => {
    if (!open) return undefined;
    const isDesktop = () => window.matchMedia("(min-width: 640px)").matches;

    if (!isDesktop()) {
      document.documentElement.classList.add("scroll-locked");
      document.body.classList.add("scroll-locked");
      stopSmoothScroll();
    }

    const updateDesktopPos = () => {
      if (!isDesktop() || !triggerRef.current) {
        setDesktopPos(null);
        return;
      }
      const rect = triggerRef.current.getBoundingClientRect();
      const maxW = Math.max(220, window.innerWidth - 24);
      const width = Math.min(Math.max(rect.width, 240), Math.min(440, maxW));
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
      const spaceBelow = window.innerHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;
      if (spaceBelow < 220 && spaceAbove > spaceBelow) {
        setDesktopPos({
          width: `${Math.round(width)}px`,
          left: `${Math.round(left)}px`,
          bottom: `${Math.round(window.innerHeight - rect.top + 6)}px`,
          top: "auto",
          maxHeight: `${Math.min(340, Math.max(160, Math.round(spaceAbove)))}px`
        });
      } else {
        setDesktopPos({
          width: `${Math.round(width)}px`,
          left: `${Math.round(left)}px`,
          top: `${Math.round(rect.bottom + 6)}px`,
          bottom: "auto",
          maxHeight: `${Math.min(340, Math.max(160, Math.round(spaceBelow)))}px`
        });
      }
    };

    updateDesktopPos();

    const focusRaf = requestAnimationFrame(() => {
      const targetIdx = selectedIdx >= 0 ? selectedIdx : 0;
      const btn = menuRef.current?.querySelector(`[data-opt-idx="${targetIdx}"]`);
      if (btn) {
        btn.focus({ preventScroll: true });
        btn.scrollIntoView({ block: "nearest" });
      }
    });

    const onKey = (e) => {
      const total = normalized.length;
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
        return;
      }
      if (total === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((prev) => {
          const next = prev < 0 ? 0 : (prev + 1) % total;
          const el = menuRef.current?.querySelector(`[data-opt-idx="${next}"]`);
          el?.focus({ preventScroll: true });
          el?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((prev) => {
          const next = prev <= 0 ? total - 1 : prev - 1;
          const el = menuRef.current?.querySelector(`[data-opt-idx="${next}"]`);
          el?.focus({ preventScroll: true });
          el?.scrollIntoView({ block: "nearest" });
          return next;
        });
      } else if (e.key === "Home") {
        e.preventDefault();
        setActiveIdx(0);
        const el = menuRef.current?.querySelector('[data-opt-idx="0"]');
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "End") {
        e.preventDefault();
        const last = total - 1;
        setActiveIdx(last);
        const el = menuRef.current?.querySelector(`[data-opt-idx="${last}"]`);
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: "nearest" });
      }
    };

    const onDocPointer = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener("resize", updateDesktopPos, { passive: true });
    window.addEventListener("scroll", updateDesktopPos, { passive: true, capture: true });
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDocPointer);

    return () => {
      cancelAnimationFrame(focusRaf);
      document.documentElement.classList.remove("scroll-locked");
      document.body.classList.remove("scroll-locked");
      startSmoothScroll();
      window.removeEventListener("resize", updateDesktopPos);
      window.removeEventListener("scroll", updateDesktopPos, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocPointer);
    };
  }, [open, normalized.length, selectedIdx]);

  const handleTriggerKeyDown = (e) => {
    if (open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      openMenu(selectedIdx >= 0 ? selectedIdx : 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      openMenu(selectedIdx >= 0 ? selectedIdx : Math.max(0, normalized.length - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      openMenu(0);
    } else if (e.key === "End") {
      e.preventDefault();
      openMenu(Math.max(0, normalized.length - 1));
    }
  };

  const title = sheetTitle || ariaLabel || "Pilih Opsi";

  const sheetSurfaceCls = forceDark
    ? "bg-[#0F172A] border-[#263858] text-slate-100"
    : "bg-white dark:bg-[#0F172A] border-[#D4DFEE] dark:border-[#243656] text-[#0F1E33] dark:text-slate-100";

  const optionList = (
    <div className="overflow-y-auto overscroll-contain py-1.5 divide-y divide-slate-100/80 dark:divide-[#1E2E4A]/70">
      {grouped.map((g, gi) => (
        <div key={g.group || `g-${gi}`} className="py-0.5 first:pt-0 last:pb-0">
          {g.group && (
            <div
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide ${
                forceDark ? "text-[#E5BE67]/90" : "text-slate-500 dark:text-[#E5BE67]"
              }`}
            >
              {g.group}
            </div>
          )}
          {g.items.map((opt) => {
            const active = String(opt.value) === String(value);
            const focused = opt._flatIdx === activeIdx;
            return (
              <button
                key={String(opt.value)}
                id={`${listboxId}-opt-${opt._flatIdx}`}
                data-opt-idx={opt._flatIdx}
                type="button"
                role="option"
                aria-selected={active ? "true" : "false"}
                onMouseEnter={() => setActiveIdx(opt._flatIdx)}
                onClick={() => handleSelect(opt.value)}
                className={`w-full text-left px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] flex items-center justify-between gap-3 transition-colors focus:outline-none ${
                  active
                    ? forceDark
                      ? "bg-[#1A2B49] text-[#F0CF7F] font-semibold"
                      : "bg-[#EEF4FC] dark:bg-[#192844] text-[#0F2942] dark:text-[#F0CF7F] font-semibold"
                    : forceDark
                      ? "text-slate-100 hover:bg-[#16233B]"
                      : "text-[#0F1E33] dark:text-slate-100 hover:bg-[#F5F8FC] dark:hover:bg-[#152238]"
                } ${
                  focused
                    ? forceDark
                      ? "ring-2 ring-inset ring-[#E5BE67]/60"
                      : "ring-2 ring-inset ring-[#0F2942]/35 dark:ring-[#E5BE67]/60"
                    : ""
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] leading-snug break-words">{opt.label}</div>
                  {opt.subtitle && (
                    <div
                      className={`mt-0.5 text-xs leading-snug break-words ${
                        forceDark ? "text-slate-400" : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {opt.subtitle}
                    </div>
                  )}
                </div>
                {active && (
                  <Check
                    className={`w-4 h-4 shrink-0 ${
                      forceDark ? "text-[#E5BE67]" : "text-[#0F2942] dark:text-[#E5BE67]"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div className={`relative w-full min-w-0 ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && activeIdx >= 0 ? `${listboxId}-opt-${activeIdx}` : undefined}
        aria-expanded={open ? "true" : "false"}
        aria-label={ariaLabel || title}
        onKeyDown={handleTriggerKeyDown}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className={`w-full max-w-full min-w-0 flex items-center justify-between gap-2 text-left transition-colors ${
          buttonClassName || "field-input h-[38px] sm:h-[36px] font-medium"
        }`}
      >
        <span className="truncate min-w-0 flex-1">
          {selected?.shortLabel || selected?.label || placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          } ${forceDark ? "text-slate-400" : "text-slate-500 dark:text-slate-400"}`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-[68] bg-[#070C18]/45 sm:bg-transparent backdrop-blur-[2px] sm:backdrop-blur-0 transition-opacity"
              aria-hidden="true"
            />

            {desktopPos ? (
              <div
                ref={menuRef}
                id={listboxId}
                role="listbox"
                aria-label={title}
                style={{
                  width: desktopPos.width,
                  left: desktopPos.left,
                  top: desktopPos.top,
                  bottom: desktopPos.bottom
                }}
                className={`fixed z-[70] rounded-xl border shadow-[0_18px_42px_-12px_rgba(15,23,42,0.28)] overflow-hidden flex flex-col ${sheetSurfaceCls}`}
              >
                <div style={{ maxHeight: desktopPos.maxHeight }} className="flex flex-col min-h-0">
                  {optionList}
                </div>
              </div>
            ) : (
              <div
                ref={menuRef}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`fixed inset-x-0 bottom-0 z-[70] max-h-[72dvh] rounded-t-2xl border-t border-x shadow-[0_-12px_40px_-8px_rgba(2,6,23,0.45)] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] ${sheetSurfaceCls}`}
              >
                <div className="pt-2 pb-1 flex justify-center shrink-0" aria-hidden="true">
                  <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
                </div>
                <div
                  className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${
                    forceDark ? "border-[#1E2E4A]" : "border-[#E4EAF3] dark:border-[#1E2E4A]"
                  }`}
                >
                  <span className="text-sm font-bold truncate">{title}</span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Tutup daftar pilihan"
                    className={`w-10 h-10 inline-flex items-center justify-center rounded-lg transition-colors ${
                      forceDark
                        ? "text-slate-300 hover:bg-[#192844]"
                        : "text-slate-600 dark:text-slate-300 hover:bg-[#EEF3FA] dark:hover:bg-[#192844]"
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div id={listboxId} role="listbox" aria-label={title} className="flex-1 min-h-0 flex flex-col">
                  {optionList}
                </div>
              </div>
            )}
          </>,
          document.body
        )}
    </div>
  );
}
