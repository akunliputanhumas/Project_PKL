import React, { useEffect, useRef, useState } from "react";
import { getInitials, safeHttpUrl } from "../utils.js";
import { User } from "./Icons.jsx";

export default function DewanAvatar({
  fotoUrl,
  nama,
  className = "w-9 h-9 sm:w-10 sm:h-10 rounded-md",
  textClass = "text-xs font-semibold",
  dark = false,
  fit = "cover",
  draggable = true,
  largeFallback = false
}) {
  const src = safeHttpUrl(fotoUrl || "");
  const [failed, setFailed] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setFailed(true);
    }
  }, [src]);

  const showImg = Boolean(src) && !failed;
  const initials = getInitials(nama);

  const fallbackBg = dark
    ? "border border-[#263858] bg-gradient-to-b from-[#1A2A47] to-[#101A2E] text-[#E5BE67]"
    : "border border-[#D4DFEE] bg-gradient-to-b from-[#EFF4FB] to-[#DCE6F4] text-[#0F2942]";

  const imgBox = dark
    ? "border border-zinc-700 bg-[#0B1324]"
    : "border border-zinc-200 bg-[#E9EEF6]";

  if (!showImg) {
    return (
      <div
        role="img"
        aria-label={nama ? `Inisial ${nama}` : "Anggota DPRD"}
        className={`${className} ${fallbackBg} flex flex-col items-center justify-center gap-1.5 shrink-0 select-none overflow-hidden`}
      >
        {largeFallback && (
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center border ${
              dark ? "bg-[#0F1B31]/80 border-[#E5BE67]/30 text-[#E5BE67]/85" : "bg-white/80 border-[#0F2942]/15 text-[#0F2942]/75"
            }`}
            aria-hidden="true"
          >
            <User className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
        )}
        <span className={`${textClass} leading-none tracking-tight`}>{initials}</span>
        {largeFallback && (
          <span
            className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
              dark ? "text-slate-400" : "text-slate-500"
            }`}
          >
            DPRD Brebes
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`${className} ${imgBox} overflow-hidden shrink-0`}>
      <img
        ref={imgRef}
        src={src}
        alt={nama || "Anggota DPRD"}
        loading="lazy"
        draggable={draggable}
        data-dewan-img="true"
        onError={() => setFailed(true)}
        className={`w-full h-full ${fit === "contain" ? "object-contain" : "object-cover object-top"}${draggable ? "" : " pointer-events-none"}`}
      />
    </div>
  );
}
