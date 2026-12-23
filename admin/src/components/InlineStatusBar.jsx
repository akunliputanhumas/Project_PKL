import React from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

const TONES = {
  success: {
    box: "bg-emerald-50 border-emerald-300 text-emerald-950",
    bar: "bg-emerald-600/75",
    Icon: CheckCircle2
  },
  error: {
    box: "bg-red-50 border-red-300 text-red-950",
    bar: "bg-red-600/75",
    Icon: AlertTriangle
  },
  warning: {
    box: "bg-amber-50 border-amber-300 text-amber-950",
    bar: "bg-amber-600/75",
    Icon: AlertTriangle
  },
  info: {
    box: "bg-parliament-50 border-[#B9CEE9] text-parliament-950",
    bar: "bg-zinc-900/70",
    Icon: Info
  }
};

export default function InlineStatusBar({ notice, onClose }) {
  if (!notice?.message) return null;
  const t = TONES[notice.tone] || TONES.info;
  const IconComp = t.Icon;

  return (
    <div
      key={notice.key}
      id="inline-status-bar"
      role="status"
      aria-live="polite"
      className={`no-print relative overflow-hidden border-b px-4 sm:px-6 lg:px-8 py-2.5 text-xs font-medium inline-bar-enter ${t.box}`}
    >
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <IconComp className="w-4 h-4 shrink-0" />
          <span className="leading-snug">{notice.message}</span>
        </div>
        <button type="button" onClick={onClose} className="p-1 rounded hover:bg-black/5 shrink-0" aria-label="Tutup pemberitahuan">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {notice.autoHideMs > 0 && (
        <div className="notice-progress-track">
          <div className={`notice-progress-bar ${t.bar}`} style={{ "--notice-ms": `${notice.autoHideMs}ms` }} />
        </div>
      )}
    </div>
  );
}
