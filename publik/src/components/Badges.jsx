import React from "react";
import { isPresentStatus } from "../utils.js";

const CATEGORY_CLASS_MAP = {
  Paripurna: "bg-[#E6EEF9] text-[#1B3B6F] border-[#B9CEE9] dark:bg-sky-500/15 dark:text-sky-200 dark:border-sky-400/30",
  "Komisi I": "bg-[#E5F6F4] text-[#0F766E] border-[#B2DFDB] dark:bg-teal-500/15 dark:text-teal-200 dark:border-teal-400/30",
  "Komisi II": "bg-[#E6F7EC] text-[#14532D] border-[#A7DFBA] dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-400/30",
  "Komisi III": "bg-[#FEF3DC] text-[#92400E] border-[#F4D092] dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/30",
  "Komisi IV": "bg-[#EFEBF9] text-[#5B3E96] border-[#CFC3EA] dark:bg-violet-500/15 dark:text-violet-200 dark:border-violet-400/30",
  Komisi: "bg-[#E5F6F4] text-[#0F766E] border-[#B2DFDB] dark:bg-teal-500/15 dark:text-teal-200 dark:border-teal-400/30",
  Kunjungan: "bg-[#FEF3DC] text-[#92400E] border-[#F4D092] dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/30",
  "Kunjungan Kerja": "bg-[#FEF3DC] text-[#92400E] border-[#F4D092] dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/30",
  Banggar: "bg-[#EFEBF9] text-[#5B3E96] border-[#CFC3EA] dark:bg-violet-500/15 dark:text-violet-200 dark:border-violet-400/30",
  Bamus: "bg-[#E6F0FA] text-[#1B4F8A] border-[#B7D0EC] dark:bg-blue-500/15 dark:text-blue-200 dark:border-blue-400/30",
  Bapemperda: "bg-[#E6F0FA] text-[#1B4F8A] border-[#B7D0EC] dark:bg-indigo-500/15 dark:text-indigo-200 dark:border-indigo-400/30",
  Reses: "bg-[#FEF3DC] text-[#92400E] border-[#F4D092] dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/30",
  Audiensi: "bg-[#E5F6F4] text-[#0F766E] border-[#B2DFDB] dark:bg-cyan-500/15 dark:text-cyan-200 dark:border-cyan-400/30",
  Default: "bg-[#EEF2F6] text-[#334155] border-[#CBD5E1] dark:bg-slate-700/40 dark:text-slate-200 dark:border-slate-500/40"
};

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

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0 ${
        present
          ? "bg-[#E6F7EC] text-[#14532D] border-[#A7DFBA] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35"
          : "bg-[#F4F4F5] text-[#475569] border-[#CBD5E1] dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600"
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${present ? "bg-[#15803D] dark:bg-emerald-400" : "bg-[#94A3B8]"}`} />
      {present ? "Hadir" : "Tidak Hadir"}
    </span>
  );
}

export function CategoryPill({ category }) {
  const label = String(category || "Umum").trim() || "Umum";
  const cls = CATEGORY_CLASS_MAP[label] || CATEGORY_CLASS_MAP.Default;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${cls}`}>
      {label}
    </span>
  );
}

export function AgendaStatusPill({ status }) {
  const clean = String(status || "").trim();
  const isToday = clean === "Hari Ini";
  const isPast = clean === "Selesai";
  const cls = isToday
    ? "bg-[#E6F7EC] text-[#14532D] border-[#A7DFBA] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35"
    : isPast
      ? "bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-slate-700/40 dark:text-slate-300 dark:border-slate-600/50"
      : "bg-[#E6EEF9] text-[#1B3B6F] border-[#B9CEE9] dark:bg-sky-500/15 dark:text-sky-200 dark:border-sky-400/30";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${cls}`}>
      {isToday ? "Hari Ini" : isPast ? "Selesai" : "Mendatang"}
    </span>
  );
}
