export function escHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function uiBadge(label, variant = "default") {
  const styles = {
    default: "bg-zinc-900 text-white border-zinc-900",
    secondary: "bg-zinc-100 text-zinc-800 border-zinc-200",
    outline: "bg-white text-zinc-700 border-zinc-300",
    success: "bg-emerald-50 text-emerald-800 border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    destructive: "bg-red-50 text-red-700 border-red-200",
    brand: "bg-brand-50 text-brand-900 border-brand-100"
  };
  const cls = styles[variant] || styles.secondary;
  return `<span class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 ${cls}">${escHtml(label)}</span>`;
}

export function uiCard({ title = "", description = "", actionsHtml = "", bodyHtml = "", className = "" } = {}) {
  const header = title || description || actionsHtml
    ? `<div class="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          ${title ? `<h2 class="text-sm font-semibold text-zinc-950 tracking-tight truncate">${escHtml(title)}</h2>` : ""}
          ${description ? `<p class="text-xs text-zinc-500 mt-0.5">${escHtml(description)}</p>` : ""}
        </div>
        ${actionsHtml ? `<div class="flex items-center gap-2 shrink-0">${actionsHtml}</div>` : ""}
      </div>`
    : "";
  return `<section class="rounded-lg border border-zinc-200 bg-white shadow-panel ${className}">${header}<div class="p-5">${bodyHtml}</div></section>`;
}

export function uiAlert(message, variant = "info") {
  const styles = {
    info: "border-zinc-200 bg-zinc-50 text-zinc-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    destructive: "border-red-200 bg-red-50 text-red-800"
  };
  const cls = styles[variant] || styles.info;
  return `<div role="alert" class="rounded-md border px-3.5 py-2.5 text-xs font-medium leading-relaxed ${cls}">${escHtml(message)}</div>`;
}

export function uiEmptyState({ iconHtml = "", title = "Belum ada data", description = "", actionHtml = "" } = {}) {
  return `
    <div class="rounded-lg border border-dashed border-zinc-300 bg-zinc-50/50 px-6 py-10 text-center">
      ${iconHtml ? `<div class="mx-auto mb-3 w-10 h-10 rounded-lg border border-zinc-200 bg-white flex items-center justify-center text-zinc-500">${iconHtml}</div>` : ""}
      <h3 class="text-sm font-semibold text-zinc-900">${escHtml(title)}</h3>
      ${description ? `<p class="mt-1 text-xs text-zinc-500 max-w-sm mx-auto">${escHtml(description)}</p>` : ""}
      ${actionHtml ? `<div class="mt-4 flex justify-center">${actionHtml}</div>` : ""}
    </div>
  `;
}

export function uiPageHeader({ title = "", description = "", actionsHtml = "" } = {}) {
  return `
    <div class="flex flex-wrap items-center justify-between gap-3 pb-1">
      <div class="min-w-0">
        <h1 class="text-xl font-semibold tracking-tight text-zinc-950 truncate">${escHtml(title)}</h1>
        ${description ? `<p class="mt-0.5 text-xs text-zinc-500">${escHtml(description)}</p>` : ""}
      </div>
      ${actionsHtml ? `<div class="flex flex-wrap items-center gap-2 shrink-0">${actionsHtml}</div>` : ""}
    </div>
  `;
}
