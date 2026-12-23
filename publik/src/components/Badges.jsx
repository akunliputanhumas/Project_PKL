import React from "react";
import { ATTENDANCE_BADGE } from "../constants.js";
import { getCategoryStyle, isPresentStatus } from "../utils.js";

export function AttendanceBadge({ status, dark = false }) {
  const present = isPresentStatus(status);
  if (dark) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border shrink-0 ${
          present
            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
            : "bg-zinc-800 text-zinc-300 border-zinc-700"
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${present ? "bg-emerald-400" : "bg-zinc-400"}`} />
        {present ? "Hadir" : "Tidak Hadir"}
      </span>
    );
  }

  const key = present ? "Hadir" : "Tidak Hadir";
  const b = ATTENDANCE_BADGE[key] || ATTENDANCE_BADGE["Tidak Hadir"];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0"
      style={{ background: b.bg, color: b.text, borderColor: b.border }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: b.dot }} />
      {key}
    </span>
  );
}

export function CategoryPill({ category }) {
  const label = String(category || "Umum").trim() || "Umum";
  const c = getCategoryStyle(label);
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border"
      style={{ background: c.bg, color: c.text, borderColor: c.border }}
    >
      {label}
    </span>
  );
}
