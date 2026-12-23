import React, { useState } from "react";
import { getInitials, safeHttpUrl } from "../utils.js";

export default function DewanAvatar({
  fotoUrl,
  nama,
  className = "w-9 h-9 sm:w-10 sm:h-10 rounded-md",
  textClass = "text-xs font-semibold",
  dark = false,
  fit = "cover",
  draggable = true
}) {
  const [failed, setFailed] = useState(false);
  const src = safeHttpUrl(fotoUrl || "");
  const showImg = Boolean(src) && !failed;

  const boxBorder = dark
    ? "border border-zinc-700 bg-zinc-800 text-zinc-200"
    : "border border-zinc-200 bg-zinc-100 text-zinc-800";

  if (!showImg) {
    return (
      <div className={`${className} ${boxBorder} ${textClass} flex items-center justify-center shrink-0`}>
        {getInitials(nama)}
      </div>
    );
  }

  return (
    <div className={`${className} ${boxBorder} overflow-hidden shrink-0`}>
      <img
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
