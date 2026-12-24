import React, { useEffect, useState } from "react";
import { ArrowLeft, Download, X } from "./Icons.jsx";
import { downloadOriginalImage } from "../share.js";
import { stopSmoothScroll, startSmoothScroll } from "../motion.js";

export default function PhotoLightbox({ isOpen, src, alt, caption, downloadName, onClose }) {
  const [dlLabel, setDlLabel] = useState("Unduh Foto");
  const [downloading, setDownloading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    document.documentElement.classList.add("scroll-locked");
    document.body.classList.add("scroll-locked");
    stopSmoothScroll();

    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("scroll-locked");
      document.body.classList.remove("scroll-locked");
      startSmoothScroll();
    };
  }, [isOpen, onClose]);

  if (!isOpen || !src) return null;

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setDlLabel("Mengunduh...");
    try {
      await downloadOriginalImage(src, downloadName || "foto-dprd-brebes");
      setDlLabel("Terunduh");
      setTimeout(() => setDlLabel("Unduh Foto"), 1800);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      id="photo-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={alt || "Pratinjau foto penuh"}
      className="fixed inset-0 z-[70] bg-[#070C18]/92 backdrop-blur-md flex flex-col"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0B1120]/85 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C49A45] hover:bg-[#D4AD5C] text-[#0B1120] text-xs font-bold transition-colors disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{dlLabel}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau foto"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        className="flex-1 min-h-0 p-4 sm:p-8 flex items-center justify-center overflow-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        {imgFailed ? (
          <div className="rounded-xl border border-white/15 bg-white/5 px-6 py-8 text-center text-sm text-slate-200 max-w-sm">
            Foto tidak dapat dimuat saat ini.
          </div>
        ) : (
          <img
            src={src}
            alt={alt || "Foto dokumentasi DPRD Kabupaten Brebes"}
            onError={() => setImgFailed(true)}
            className="max-w-full max-h-[78dvh] w-auto h-auto object-contain rounded-lg shadow-2xl border border-white/10 bg-black/40"
          />
        )}
      </div>

      {caption && (
        <div className="px-4 sm:px-6 py-3 border-t border-white/10 bg-[#0B1120]/90 text-center text-xs text-slate-300 shrink-0">
          {caption}
        </div>
      )}
    </div>
  );
}
