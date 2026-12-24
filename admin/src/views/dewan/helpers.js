import { esc, getInitials } from "../../utils.js";

export function renderDewanAvatar(nama, fotoUrl, sizeCls = "w-11 h-11") {
  const initials = esc(getInitials(nama));
  const url = String(fotoUrl || "").trim();
  const isValidPhoto = url && (/^https?:\/\//i.test(url) || /^data:image\//i.test(url));
  if (isValidPhoto) {
    return `
      <div class="${sizeCls} rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0 relative">
        <img
          src="${esc(url)}"
          alt="Foto ${esc(nama)}"
          loading="lazy"
          data-avatar-img="true"
          class="w-full h-full object-cover"
        />
        <div class="hidden w-full h-full bg-slate-100 text-slate-700 items-center justify-center text-xs font-semibold">${initials}</div>
      </div>
    `;
  }
  return `
    <div class="${sizeCls} rounded-md bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center text-xs font-semibold shrink-0" aria-hidden="true">
      ${initials}
    </div>
  `;
}
