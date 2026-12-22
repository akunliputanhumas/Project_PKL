import {
  esc,
  safeHttpUrl,
  safeHttpsUrl,
  getInitials,
  isPresentStatus,
  renderAttendanceBadge,
  formatCheckedIn,
  compareDewanByJabatan,
  icon
} from "../utils.js";

export function parseKomisiParts(rawKomisi) {
  const label = String(rawKomisi || "").trim() || "Lainnya";
  const m = label.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  if (m) return { full: label, title: m[1].trim(), subtitle: m[2].trim() };
  return { full: label, title: label, subtitle: "" };
}

export function getKomisiSortRank(rawKomisi) {
  const s = String(rawKomisi || "").toLowerCase();
  if (s.includes("pimpinan")) return 0;
  if (/\bkomisi\s*i\b/.test(s) && !/\bkomisi\s*i[iv]/.test(s)) return 1;
  if (/\bkomisi\s*ii\b/.test(s) && !/\bkomisi\s*iii\b/.test(s)) return 2;
  if (/\bkomisi\s*iii\b/.test(s)) return 3;
  if (/\bkomisi\s*iv\b/.test(s)) return 4;
  return 9;
}

export function groupRowsByKomisi(rows) {
  const map = new Map();
  (rows || []).forEach((row) => {
    const raw = String(row.komisi || "").trim() || "Lainnya";
    const key = raw.toLowerCase();
    if (!map.has(key)) {
      const parts = parseKomisiParts(raw);
      map.set(key, {
        key,
        full: parts.full,
        title: parts.title,
        subtitle: parts.subtitle,
        rank: getKomisiSortRank(raw),
        rows: []
      });
    }
    map.get(key).rows.push(row);
  });
  return Array.from(map.values())
    .sort((a, b) => a.rank - b.rank || a.full.localeCompare(b.full, "id"))
    .map((group) => ({
      ...group,
      rows: [...group.rows].sort(compareDewanByJabatan)
    }));
}

export function renderAttendanceKomisiBoxes(rows, { theme = "light", collapsedMap = {}, clickable = true, showStatus = true } = {}) {
  const groups = groupRowsByKomisi(rows);
  const isDark = theme === "dark";
  const gridCls = isDark
    ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-start"
    : "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start";

  return `
    <section aria-label="Daftar Kehadiran Per Komisi" class="${gridCls}">
      ${groups.map((grp) => {
        const isCollapsed = Boolean(collapsedMap[grp.key]);
        const boxCls = isDark
          ? "rounded-lg bg-zinc-900 border border-zinc-700/35 overflow-hidden flex flex-col"
          : "panel-card overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(11,31,58,0.04)]";
        const headCls = isDark
          ? "w-full px-3.5 py-3 bg-[#10294C] hover:bg-[#14335E] border-b border-zinc-700/30 flex items-center justify-between gap-2 text-left transition-colors"
          : "w-full px-4 py-3 bg-zinc-900 hover:bg-[#132D52] text-white flex items-center justify-between gap-2 text-left transition-colors";
        const bodyH = isDark ? "h-[430px]" : "max-h-[340px]";

        return `
          <div class="komisi-box ${isCollapsed ? "is-collapsed" : ""} ${boxCls}" data-komisi-box="${esc(grp.key)}">
            <button type="button" data-komisi-toggle="${esc(grp.key)}" aria-expanded="${!isCollapsed}" class="${headCls}">
              <div class="min-w-0">
                <div class="text-xs sm:text-[13px] font-bold tracking-tight ${isDark ? "text-zinc-300" : "text-white"} truncate">${esc(grp.title)}</div>
                ${grp.subtitle ? `<div class="text-[10.5px] ${isDark ? "text-slate-300" : "text-slate-300"} truncate mt-0.5">${esc(grp.subtitle)}</div>` : ""}
              </div>
              <span class="komisi-chevron w-7 h-7 rounded-md ${isDark ? "bg-white/10 text-zinc-300" : "bg-white/10 text-white"} flex items-center justify-center shrink-0" aria-hidden="true">
                ${icon("chevronDown", "w-4 h-4")}
              </span>
            </button>

            <div class="${isCollapsed ? "hidden " : ""}komisi-scroll-viewport ${bodyH} ${isDark ? "divide-y divide-white/10 bg-[#091A31]" : "divide-y divide-slate-200/80 bg-white"}" data-komisi-autoscroll="${esc(grp.key)}">
              ${grp.rows.map((row) => {
                const present = isPresentStatus(row.status);
                const photo = safeHttpUrl(row.fotoUrl || "");
                const avatar = photo
                  ? `<div class="w-10 h-10 rounded-md overflow-hidden border ${isDark ? "border-white/15 bg-[#132D52]" : "border-slate-200 bg-parliament-100"} shrink-0">
                      <img src="${esc(photo)}" alt="${esc(row.nama)}" loading="lazy" data-dewan-img="true" class="w-full h-full object-cover object-top" />
                      <div class="hidden w-full h-full ${isDark ? "bg-[#132D52] text-[#E8C97E]" : "bg-parliament-100 text-parliament-900"} font-bold text-xs items-center justify-center">${esc(getInitials(row.nama))}</div>
                    </div>`
                  : `<div class="w-10 h-10 rounded-md ${isDark ? "bg-[#132D52] text-[#E8C97E] border border-zinc-700/30" : "bg-parliament-100 text-parliament-900 border border-[#C6D8EF]"} font-bold text-xs flex items-center justify-center shrink-0">${esc(getInitials(row.nama))}</div>`;

                const statusBadge = showStatus
                  ? (isDark
                    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${present ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40" : "bg-slate-800/80 text-slate-300 border-slate-600/60"}"><span class="w-1.5 h-1.5 rounded-full ${present ? "bg-emerald-400" : "bg-slate-400"}"></span>${present ? "Hadir" : "Tidak Hadir"}</span>`
                    : renderAttendanceBadge(row.status))
                  : "";

                const rowAttrs = clickable && row.dewanId
                  ? `role="button" tabindex="0" data-dewan-detail="${esc(row.dewanId)}"`
                  : "";
                const rowHover = clickable
                  ? (isDark ? "hover:bg-white/5 cursor-pointer" : "hover:bg-slate-50 cursor-pointer")
                  : "";

                return `
                  <article ${rowAttrs} class="px-3.5 py-2.5 flex items-center gap-3 transition-colors ${rowHover}">
                    ${avatar}
                    <div class="min-w-0 flex-1">
                      <div class="text-[13px] font-semibold ${isDark ? "text-white" : "text-slate-900"} leading-snug line-clamp-2">${esc(row.nama)}</div>
                      <div class="mt-0.5 text-[11px] font-medium ${isDark ? "text-[#E8C97E]" : "text-zinc-950"} truncate">${esc(row.jabatan || "Anggota")}</div>
                      <div class="text-[10.5px] ${isDark ? "text-slate-400" : "text-slate-500"} truncate">${esc(row.fraksi || "")}</div>
                    </div>
                    ${statusBadge}
                  </article>
                `;
              }).join("")}
            </div>
          </div>
        `;
      }).join("")}
    </section>
  `;
}

export function renderAttendanceCylinder3D(rows, { theme = "light", komisiFilter = "Semua", batchIndex = 0, autoPlay = true, clickable = true, showStatus = true } = {}) {
  const isDark = theme === "dark";
  const groups = groupRowsByKomisi(rows);
  const komisiChoices = ["Semua", ...groups.map((g) => g.full)];
  const activeKomisi = komisiChoices.includes(komisiFilter) ? komisiFilter : "Semua";
  const scopedRows = activeKomisi === "Semua"
    ? rows
    : (groups.find((g) => g.full === activeKomisi)?.rows || rows);

  const slotSize = 12;
  const totalBatches = Math.max(1, Math.ceil(scopedRows.length / slotSize));
  const safeBatch = ((batchIndex % totalBatches) + totalBatches) % totalBatches;
  const ringRows = scopedRows.slice(safeBatch * slotSize, safeBatch * slotSize + slotSize);
  const firstRow = ringRows[0] || null;

  const panelCls = isDark
    ? "rounded-xl bg-gradient-to-b from-[#0B1F3A] via-[#08172C] to-[#0B1F3A] border border-zinc-700/35 p-4 sm:p-5 space-y-4"
    : "rounded-xl bg-gradient-to-b from-[#F8FAFC] via-[#EEF2F7] to-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-4";

  const pillCls = (active) => {
    if (isDark) {
      return active
        ? "bg-[#C99D44] text-[#071426] border-zinc-700 font-bold"
        : "bg-[#10294C] text-slate-200 border-white/15 hover:border-zinc-700/60";
    }
    return active
      ? "bg-zinc-900 text-white border-zinc-900 font-bold"
      : "bg-white text-slate-700 border-slate-300 hover:border-zinc-900";
  };

  return `
    <section aria-label="Tampilan Silinder 3D Kehadiran Dewan" class="${panelCls}" data-cylinder-root data-cylinder-total-batches="${totalBatches}" data-cylinder-batch="${safeBatch}" data-cylinder-theme="${theme}">
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex flex-wrap items-center gap-1.5 max-w-full">
          ${komisiChoices.map((k) => {
            const label = k === "Semua" ? "Semua Komisi" : parseKomisiParts(k).title;
            return `<button type="button" data-cyl-komisi="${esc(k)}" class="px-2.5 py-1 rounded-md text-[11.5px] sm:text-xs border transition-colors whitespace-nowrap ${pillCls(k === activeKomisi)}">${esc(label)}</button>`;
          }).join("")}
        </div>

        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          ${totalBatches > 1 ? `
            <div class="inline-flex items-center gap-1 mr-1">
              <button type="button" data-cyl-batch-step="-1" class="px-2 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-white/15 bg-white/5 text-white hover:bg-white/15" : "border-slate-300 bg-white text-slate-700 hover:border-zinc-900"}" aria-label="Kelompok sebelumnya">&laquo;</button>
              <span class="text-[11px] font-mono tabular-nums px-1.5 ${isDark ? "text-[#E8C97E]" : "text-slate-600"}">Bagian ${safeBatch + 1}/${totalBatches}</span>
              <button type="button" data-cyl-batch-step="1" class="px-2 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-white/15 bg-white/5 text-white hover:bg-white/15" : "border-slate-300 bg-white text-slate-700 hover:border-zinc-900"}" aria-label="Kelompok berikutnya">&raquo;</button>
            </div>
          ` : ""}
          <button type="button" data-cyl-step="-1" class="px-2.5 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-white/15 bg-white/10 text-white hover:bg-white/20" : "border-slate-300 bg-white text-slate-700 hover:border-zinc-900"}" aria-label="Putar kiri">&larr;</button>
          <button type="button" data-cyl-toggle-play class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-zinc-700/50 bg-[#10294C] text-zinc-300 hover:bg-[#173866]" : "border-zinc-900 bg-zinc-900 text-white hover:bg-[#132D52]"}">
            ${icon(autoPlay ? "pause" : "play", "w-3 h-3")}
            <span>${autoPlay ? "Jeda Putar" : "Putar 3D"}</span>
          </button>
          <button type="button" data-cyl-step="1" class="px-2.5 py-1 rounded-md text-xs font-semibold border ${isDark ? "border-white/15 bg-white/10 text-white hover:bg-white/20" : "border-slate-300 bg-white text-slate-700 hover:border-zinc-900"}" aria-label="Putar kanan">&rarr;</button>
        </div>
      </div>

      <div class="cyl-stage ${isDark ? "is-tv" : ""}" data-cyl-stage>
        <div class="cyl-ring" data-cyl-ring data-cyl-count="${ringRows.length}">
          ${ringRows.map((row, idx) => {
            const present = isPresentStatus(row.status);
            const photo = safeHttpUrl(row.fotoUrl || "");
            const cardBorder = isDark
              ? (present && showStatus ? "border-emerald-400/60 bg-[#0D2444]" : "border-zinc-700/35 bg-zinc-900")
              : (present && showStatus ? "border-emerald-500/60 bg-white" : "border-slate-300 bg-white");
            const badgeHtml = showStatus
              ? (isDark
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${present ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/50" : "bg-slate-900/80 text-slate-200 border-slate-500/60"}"><span class="w-1.5 h-1.5 rounded-full ${present ? "bg-emerald-400" : "bg-slate-400"}"></span>${present ? "Hadir" : "Tidak Hadir"}</span>`
                : renderAttendanceBadge(row.status))
              : "";

            return `
              <article
                class="cyl-card rounded-xl border-2 shadow-lg overflow-hidden flex flex-col ${cardBorder} ${clickable ? "cursor-pointer" : ""}"
                data-cyl-card="${idx}"
                data-cyl-name="${esc(row.nama)}"
                data-cyl-jabatan="${esc(row.jabatan || "Anggota")}"
                data-cyl-komisi="${esc(parseKomisiParts(row.komisi).title)}"
                data-cyl-fraksi="${esc(row.fraksi || "")}"
                data-cyl-status="${showStatus ? (present ? "Hadir" : "Tidak Hadir") : ""}"
                ${clickable && row.dewanId ? `data-cyl-dewan-id="${esc(row.dewanId)}"` : ""}
              >
                <div class="relative flex-1 min-h-0 ${isDark ? "bg-[#132D52]" : "bg-slate-100"} overflow-hidden">
                  ${photo
                    ? `<img src="${esc(photo)}" alt="${esc(row.nama)}" draggable="false" data-dewan-img="true" class="w-full h-full object-cover object-top pointer-events-none" />
                       <div class="hidden w-full h-full ${isDark ? "bg-[#132D52] text-zinc-300" : "bg-[#E8EEF7] text-zinc-950"} font-serif text-3xl font-bold items-center justify-center">${esc(getInitials(row.nama))}</div>`
                    : `<div class="w-full h-full ${isDark ? "bg-gradient-to-br from-[#132D52] to-[#08172C] text-zinc-300" : "bg-gradient-to-br from-[#E8EEF7] to-[#D6E2F2] text-zinc-950"} font-serif text-3xl font-bold flex items-center justify-center">${esc(getInitials(row.nama))}</div>`}
                  ${badgeHtml ? `<div class="absolute top-2 right-2 shadow-sm">${badgeHtml}</div>` : ""}
                </div>
                <div class="p-2.5 sm:p-3 ${isDark ? "bg-zinc-900 border-t border-white/10" : "bg-white border-t border-slate-200"}">
                  <div class="text-xs sm:text-[13px] font-bold ${isDark ? "text-white" : "text-slate-900"} leading-snug line-clamp-2">${esc(row.nama)}</div>
                  <div class="mt-0.5 text-[10.5px] font-semibold ${isDark ? "text-[#E8C97E]" : "text-red-700"} truncate">${esc(row.jabatan || "Anggota")}</div>
                  <div class="text-[10px] ${isDark ? "text-slate-400" : "text-slate-500"} truncate">${esc(row.fraksi || parseKomisiParts(row.komisi).title)}</div>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      </div>

      ${firstRow ? `
        <div data-cyl-spotlight class="rounded-lg border ${isDark ? "border-white/10 bg-zinc-950/80 text-white" : "border-slate-200 bg-white text-slate-900"} px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="min-w-0">
            <span data-cyl-spot-name class="font-bold">${esc(firstRow.nama)}</span>
            <span class="${isDark ? "text-slate-400" : "text-slate-400"} mx-1.5">&middot;</span>
            <span data-cyl-spot-meta class="${isDark ? "text-slate-300" : "text-slate-600"}">${esc([firstRow.jabatan, parseKomisiParts(firstRow.komisi).title, firstRow.fraksi].filter(Boolean).join(" · "))}</span>
          </div>
          <span data-cyl-spot-status class="font-semibold ${isDark ? "text-zinc-300" : "text-zinc-950"} shrink-0">
            ${showStatus ? (isPresentStatus(firstRow.status) ? "Hadir" : "Tidak Hadir") : ""}
          </span>
        </div>
      ` : ""}
    </section>
  `;
}

let attendanceAnimRaf = null;
let attendanceAnimCleanup = [];

export function stopAttendanceAnimations() {
  if (attendanceAnimRaf) {
    cancelAnimationFrame(attendanceAnimRaf);
    attendanceAnimRaf = null;
  }
  attendanceAnimCleanup.forEach((fn) => {
    try { fn(); } catch {}
  });
  attendanceAnimCleanup = [];
}

export function initAttendanceAnimations(root, { autoPlay = true, isSignage = false, onAutoNextBatch = null, onCardOpen = null } = {}) {
  stopAttendanceAnimations();
  if (!root) return;

  const prefersReduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scrollBoxes = Array.from(root.querySelectorAll("[data-komisi-autoscroll]")).map((el) => {
    const item = { el, paused: false, pauseUntil: 0, pos: el.scrollTop || 0 };
    const pause = () => { item.paused = true; };
    const resume = () => {
      item.pos = el.scrollTop;
      item.paused = false;
      item.pauseUntil = performance.now() + 900;
    };
    const onWheel = () => {
      item.pos = el.scrollTop;
      item.pauseUntil = performance.now() + 2600;
    };
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("touchstart", pause, { passive: true });
    el.addEventListener("touchend", resume, { passive: true });
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", resume);
    el.addEventListener("wheel", onWheel, { passive: true });
    attendanceAnimCleanup.push(() => {
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", resume);
      el.removeEventListener("touchstart", pause);
      el.removeEventListener("touchend", resume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", resume);
      el.removeEventListener("wheel", onWheel);
    });
    return item;
  });

  const cylRoot = root.querySelector("[data-cylinder-root]");
  const cylStage = cylRoot?.querySelector("[data-cyl-stage]");
  const cylRing = cylRoot?.querySelector("[data-cyl-ring]");
  const cylCards = cylRing ? Array.from(cylRing.querySelectorAll("[data-cyl-card]")) : [];

  let cylState = null;
  if (cylStage && cylRing && cylCards.length > 0) {
    const count = cylCards.length;
    const stepDeg = 360 / Math.max(count, 1);
    const totalBatches = Number(cylRoot.getAttribute("data-cylinder-total-batches") || "1");
    cylState = {
      angle: 0,
      targetAngle: null,
      accumulatedDeg: 0,
      paused: false,
      dragging: false,
      dragStartX: 0,
      dragStartAngle: 0,
      dragMoved: false,
      radius: 260,
      stepDeg,
      count,
      totalBatches
    };

    const computeRadius = () => {
      const stageW = cylStage.clientWidth || 640;
      const cardW = cylCards[0]?.offsetWidth || 160;
      const ideal = count <= 2
        ? Math.round(cardW * 0.85)
        : Math.round((cardW + 24) / (2 * Math.tan(Math.PI / count)));
      const maxFit = stageW < 460
        ? Math.max(150, Math.round(stageW * 0.56))
        : Math.max(185, Math.round(stageW * (isSignage ? 0.42 : 0.39)));
      cylState.radius = Math.max(145, Math.min(430, Math.min(ideal, maxFit)));
    };
    computeRadius();

    const spotName = cylRoot.querySelector("[data-cyl-spot-name]");
    const spotMeta = cylRoot.querySelector("[data-cyl-spot-meta]");
    const spotStatus = cylRoot.querySelector("[data-cyl-spot-status]");

    const paintCylinder = () => {
      const r = cylState.radius;
      cylRing.style.transform = `translateZ(${-r}px) rotateY(${-cylState.angle}deg)`;
      let bestCos = -2;
      let frontCard = cylCards[0];

      cylCards.forEach((card, i) => {
        const cardDeg = i * cylState.stepDeg;
        const relRad = ((cardDeg - cylState.angle) * Math.PI) / 180;
        const cosVal = Math.cos(relRad);
        const opacity = cosVal >= 0
          ? 0.62 + cosVal * 0.38
          : Math.max(0.2, 0.62 + cosVal * 0.42);
        const scale = 0.84 + ((cosVal + 1) * 0.08);
        card.style.transform = `rotateY(${cardDeg}deg) translateZ(${r}px) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = String(Math.round((cosVal + 1) * 50));
        if (cosVal > bestCos) {
          bestCos = cosVal;
          frontCard = card;
        }
      });

      if (frontCard && spotName) {
        spotName.textContent = frontCard.getAttribute("data-cyl-name") || "";
        if (spotMeta) {
          spotMeta.textContent = [
            frontCard.getAttribute("data-cyl-jabatan"),
            frontCard.getAttribute("data-cyl-komisi"),
            frontCard.getAttribute("data-cyl-fraksi")
          ].filter(Boolean).join(" · ");
        }
        if (spotStatus) {
          spotStatus.textContent = frontCard.getAttribute("data-cyl-status") || "";
        }
      }
    };

    paintCylinder();

    const onResize = () => {
      computeRadius();
      paintCylinder();
    };
    window.addEventListener("resize", onResize, { passive: true });

    const onPointerDown = (e) => {
      cylState.dragging = true;
      cylState.dragStartX = e.clientX;
      cylState.dragStartAngle = cylState.angle;
      cylState.dragMoved = false;
      cylState.targetAngle = null;
    };
    const onPointerMove = (e) => {
      if (!cylState.dragging) return;
      const dx = e.clientX - cylState.dragStartX;
      if (Math.abs(dx) > 6) cylState.dragMoved = true;
      cylState.angle = cylState.dragStartAngle - dx * 0.32;
      paintCylinder();
    };
    const onPointerUp = () => {
      cylState.dragging = false;
    };
    const onEnter = () => { cylState.paused = true; };
    const onLeave = () => { cylState.paused = false; cylState.dragging = false; };

    cylStage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    cylStage.addEventListener("mouseenter", onEnter);
    cylStage.addEventListener("mouseleave", onLeave);

    cylCards.forEach((card, idx) => {
      const onCardClick = () => {
        if (cylState.dragMoved) return;
        const cardDeg = idx * cylState.stepDeg;
        const diff = ((((cardDeg - cylState.angle) % 360) + 540) % 360) - 180;
        if (Math.abs(diff) < Math.max(18, cylState.stepDeg * 0.55)) {
          const dewanId = card.getAttribute("data-cyl-dewan-id");
          if (dewanId && typeof onCardOpen === "function") onCardOpen(dewanId);
        } else {
          cylState.targetAngle = cylState.angle + diff;
        }
      };
      card.addEventListener("click", onCardClick);
      attendanceAnimCleanup.push(() => card.removeEventListener("click", onCardClick));
    });

    cylRoot.querySelectorAll("[data-cyl-step]").forEach((btn) => {
      const handler = () => {
        const dir = Number(btn.getAttribute("data-cyl-step") || "1");
        const base = cylState.targetAngle !== null ? cylState.targetAngle : cylState.angle;
        cylState.targetAngle = Math.round(base / cylState.stepDeg) * cylState.stepDeg + dir * cylState.stepDeg;
      };
      btn.addEventListener("click", handler);
      attendanceAnimCleanup.push(() => btn.removeEventListener("click", handler));
    });

    attendanceAnimCleanup.push(() => {
      window.removeEventListener("resize", onResize);
      cylStage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      cylStage.removeEventListener("mouseenter", onEnter);
      cylStage.removeEventListener("mouseleave", onLeave);
    });

    cylState.paint = paintCylinder;
  }

  if (scrollBoxes.length === 0 && !cylState) return;

  let lastTs = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.06, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;

    if (autoPlay && !prefersReduced && scrollBoxes.length > 0) {
      scrollBoxes.forEach((box) => {
        if (box.paused || now < box.pauseUntil || !box.el.isConnected) return;
        const maxScroll = box.el.scrollHeight - box.el.clientHeight;
        if (maxScroll <= 6) return;
        box.pos += dt * (isSignage ? 26 : 22);
        if (box.pos >= maxScroll) {
          box.el.scrollTop = maxScroll;
          box.pos = 0;
          box.pauseUntil = now + 2200;
          setTimeout(() => {
            if (box.el.isConnected && !box.paused) {
              box.el.scrollTo({ top: 0, behavior: "smooth" });
            }
          }, 1600);
        } else {
          box.el.scrollTop = box.pos;
        }
      });
    }

    if (cylState && cylRing.isConnected) {
      let changed = false;
      if (cylState.targetAngle !== null && !cylState.dragging) {
        const diff = cylState.targetAngle - cylState.angle;
        if (Math.abs(diff) < 0.15) {
          cylState.angle = cylState.targetAngle;
          cylState.targetAngle = null;
        } else {
          cylState.angle += diff * Math.min(1, dt * 8);
        }
        changed = true;
      } else if (autoPlay && !prefersReduced && !cylState.paused && !cylState.dragging && cylState.count > 1) {
        const delta = dt * (isSignage ? 15 : 13);
        cylState.angle += delta;
        cylState.accumulatedDeg += delta;
        changed = true;
        if (cylState.totalBatches > 1 && cylState.accumulatedDeg >= 360 && typeof onAutoNextBatch === "function") {
          cylState.accumulatedDeg = 0;
          onAutoNextBatch();
          return;
        }
      }
      if (changed) cylState.paint();
    }

    attendanceAnimRaf = requestAnimationFrame(tick);
  };

  attendanceAnimRaf = requestAnimationFrame(tick);
}

