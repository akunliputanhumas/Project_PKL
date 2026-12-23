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

export function renderAttendanceKomisiBoxes(rows, {
  theme = "light",
  mode = "accordion",
  openKomisi = null,
  collapsedMap = {},
  clickable = true,
  showStatus = true
} = {}) {
  const groups = groupRowsByKomisi(rows);
  const isDark = theme === "dark";
  const isColumns = mode === "columns";
  const activeOpenKey = !isColumns && openKomisi && groups.some((g) => g.key === openKomisi) ? openKomisi : null;

  const containerCls = isColumns
    ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-start"
    : "space-y-2";

  return `
    <section aria-label="Daftar Kehadiran Per Komisi" class="${containerCls}">
      ${groups.map((grp) => {
        const isOpen = isColumns ? !Boolean(collapsedMap[grp.key]) : activeOpenKey === grp.key;
        const isCollapsed = !isOpen;
        const boxCls = isDark
          ? "rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden flex flex-col"
          : "rounded-lg bg-white border border-zinc-200 overflow-hidden shadow-panel";
        const headCls = isDark
          ? `w-full px-3.5 py-2.5 ${isOpen ? "bg-zinc-800/90 border-b border-zinc-800" : "bg-zinc-900 hover:bg-zinc-800/70"} flex items-center justify-between gap-2 text-left transition-colors`
          : `w-full px-3.5 sm:px-4 py-2.5 ${isOpen ? "bg-zinc-900 text-white" : "bg-white hover:bg-zinc-50 text-zinc-950"} flex items-center justify-between gap-2 text-left transition-colors`;
        const bodyH = isColumns ? "h-[430px]" : "max-h-[256px]";
        const trackCls = isColumns
          ? "flex flex-col divide-y divide-zinc-800/90"
          : "grid grid-cols-1 sm:grid-cols-2 gap-2 px-2.5 sm:px-3 py-1";

        const cardsHtml = grp.rows.map((row) => {
          const present = isPresentStatus(row.status);
          const photo = safeHttpUrl(row.fotoUrl || "");
          const avatar = photo
            ? `<div class="w-9 h-9 sm:w-10 sm:h-10 rounded-md overflow-hidden border ${isDark ? "border-zinc-700 bg-zinc-800" : "border-zinc-200 bg-zinc-100"} shrink-0">
                <img src="${esc(photo)}" alt="${esc(row.nama)}" loading="lazy" data-dewan-img="true" class="w-full h-full object-cover object-top" />
                <div class="hidden w-full h-full ${isDark ? "bg-zinc-800 text-zinc-200" : "bg-zinc-100 text-zinc-800"} font-semibold text-xs items-center justify-center">${esc(getInitials(row.nama))}</div>
              </div>`
            : `<div class="w-9 h-9 sm:w-10 sm:h-10 rounded-md ${isDark ? "bg-zinc-800 text-zinc-200 border border-zinc-700" : "bg-zinc-100 text-zinc-800 border border-zinc-200"} font-semibold text-xs flex items-center justify-center shrink-0">${esc(getInitials(row.nama))}</div>`;

          const statusBadge = showStatus
            ? (isDark
              ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border shrink-0 ${present ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" : "bg-zinc-800 text-zinc-300 border-zinc-700"}"><span class="w-1.5 h-1.5 rounded-full ${present ? "bg-emerald-400" : "bg-zinc-400"}"></span>${present ? "Hadir" : "Tidak Hadir"}</span>`
              : renderAttendanceBadge(row.status))
            : "";

          const rowAttrs = clickable && row.dewanId
            ? `role="button" tabindex="0" data-dewan-detail="${esc(row.dewanId)}"`
            : "";
          const cardCls = isColumns
            ? `px-3 py-2.5 flex items-center gap-2.5 min-w-0 ${clickable ? "hover:bg-zinc-800/50 cursor-pointer" : ""} transition-colors`
            : `rounded-md border border-zinc-200 bg-white px-3 py-2 flex items-center gap-2.5 min-w-0 ${clickable ? "hover:border-zinc-400 cursor-pointer" : ""} transition-colors`;

          return `
            <article ${rowAttrs} class="${cardCls}">
              ${avatar}
              <div class="min-w-0 flex-1">
                <div class="text-[12.5px] font-semibold ${isDark ? "text-zinc-100" : "text-zinc-950"} leading-snug line-clamp-2">${esc(row.nama)}</div>
                <div class="mt-0.5 text-[11px] font-medium ${isDark ? "text-zinc-300" : "text-zinc-700"} truncate">${esc(row.jabatan || "Anggota")}</div>
                <div class="text-[10.5px] text-zinc-500 truncate">${esc(row.fraksi || "")}</div>
              </div>
              ${statusBadge}
            </article>
          `;
        }).join("");

        return `
          <div class="komisi-box ${isCollapsed ? "is-collapsed" : ""} ${boxCls}" data-komisi-box="${esc(grp.key)}">
            <button type="button" data-komisi-toggle="${esc(grp.key)}" aria-expanded="${isOpen}" class="${headCls}">
              <div class="min-w-0 flex-1 ${isColumns ? "" : "flex flex-col sm:flex-row sm:items-baseline sm:gap-2"}">
                <span class="block text-[13px] font-semibold tracking-tight truncate">${esc(grp.title)}</span>
                ${grp.subtitle ? `<span class="block text-[11px] ${isDark ? "text-zinc-400" : (isOpen ? "text-zinc-300" : "text-zinc-500")} truncate">${esc(grp.subtitle)}</span>` : ""}
              </div>
              <span class="komisi-chevron w-6 h-6 rounded ${isDark ? "bg-zinc-800 text-zinc-300" : (isOpen ? "bg-white/15 text-white" : "bg-zinc-100 text-zinc-600")} flex items-center justify-center shrink-0" aria-hidden="true">
                ${icon("chevronDown", "w-3.5 h-3.5")}
              </span>
            </button>

            <div class="${isCollapsed ? "hidden " : ""}komisi-scroll-viewport ${bodyH} ${isDark ? "bg-zinc-950/60" : "bg-zinc-50/60 border-t border-zinc-200"}" data-komisi-autoscroll="${esc(grp.key)}">
              <div data-komisi-track class="${trackCls}">${cardsHtml}</div>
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
    ? "rounded-xl bg-gradient-to-b from-zinc-900 via-zinc-950 to-zinc-900 border border-zinc-800 p-3.5 sm:p-5 space-y-3.5"
    : "rounded-xl bg-gradient-to-b from-zinc-50 via-zinc-100/80 to-zinc-50 border border-zinc-200 p-3.5 sm:p-5 space-y-3.5";

  const pillCls = (active) => {
    if (isDark) {
      return active
        ? "bg-white text-zinc-950 border-white font-semibold"
        : "bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-zinc-500";
    }
    return active
      ? "bg-zinc-900 text-white border-zinc-900 font-semibold"
      : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400";
  };

  return `
    <section aria-label="Tampilan Silinder 3D Kehadiran Dewan" class="${panelCls}" data-cylinder-root data-cylinder-total-batches="${totalBatches}" data-cylinder-batch="${safeBatch}" data-cylinder-theme="${theme}">
      <div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap max-w-full">
          ${komisiChoices.map((k) => {
            const label = k === "Semua" ? "Semua Komisi" : parseKomisiParts(k).title;
            return `<button type="button" data-cyl-komisi="${esc(k)}" class="px-2.5 py-1 rounded-md text-[11.5px] sm:text-xs border transition-colors whitespace-nowrap shrink-0 ${pillCls(k === activeKomisi)}">${esc(label)}</button>`;
          }).join("")}
        </div>

        <div class="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 shrink-0">
          ${totalBatches > 1 ? `
            <div class="inline-flex items-center gap-1 mr-1">
              <button type="button" data-cyl-batch-step="-1" class="px-2 py-1 rounded-md text-xs font-medium border ${isDark ? "border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"}" aria-label="Kelompok sebelumnya">&laquo;</button>
              <span class="text-[11px] font-mono tabular-nums px-1.5 ${isDark ? "text-zinc-300" : "text-zinc-600"}">Bagian ${safeBatch + 1}/${totalBatches}</span>
              <button type="button" data-cyl-batch-step="1" class="px-2 py-1 rounded-md text-xs font-medium border ${isDark ? "border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"}" aria-label="Kelompok berikutnya">&raquo;</button>
            </div>
          ` : ""}
          <div class="inline-flex items-center gap-1.5">
            <button type="button" data-cyl-step="-1" class="px-2.5 py-1 rounded-md text-xs font-medium border ${isDark ? "border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"}" aria-label="Putar kiri">&larr;</button>
            <button type="button" data-cyl-toggle-play class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border ${isDark ? "border-zinc-700 bg-zinc-800 text-white hover:bg-zinc-700" : "border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800"}">
              ${icon(autoPlay ? "pause" : "play", "w-3 h-3")}
              <span>${autoPlay ? "Jeda" : "Putar 3D"}</span>
            </button>
            <button type="button" data-cyl-step="1" class="px-2.5 py-1 rounded-md text-xs font-medium border ${isDark ? "border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"}" aria-label="Putar kanan">&rarr;</button>
          </div>
        </div>
      </div>

      <div class="cyl-stage ${isDark ? "is-tv" : ""}" data-cyl-stage>
        <div class="cyl-ring" data-cyl-ring data-cyl-count="${ringRows.length}">
          ${ringRows.map((row, idx) => {
            const present = isPresentStatus(row.status);
            const photo = safeHttpUrl(row.fotoUrl || "");
            const cardBorder = isDark
              ? (present && showStatus ? "border-emerald-500/50 bg-zinc-900" : "border-zinc-700 bg-zinc-900")
              : (present && showStatus ? "border-emerald-500/60 bg-white" : "border-zinc-200 bg-white");
            const badgeHtml = showStatus
              ? (isDark
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${present ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/40" : "bg-zinc-900/90 text-zinc-200 border-zinc-700"}"><span class="w-1.5 h-1.5 rounded-full ${present ? "bg-emerald-400" : "bg-zinc-400"}"></span>${present ? "Hadir" : "Tidak Hadir"}</span>`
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
                <div class="relative flex-1 min-h-0 ${isDark ? "bg-zinc-800" : "bg-zinc-100"} overflow-hidden">
                  ${photo
                    ? `<img src="${esc(photo)}" alt="${esc(row.nama)}" draggable="false" data-dewan-img="true" class="w-full h-full object-cover object-top pointer-events-none" />
                       <div class="hidden w-full h-full ${isDark ? "bg-zinc-800 text-zinc-200" : "bg-zinc-100 text-zinc-800"} font-serif text-3xl font-bold items-center justify-center">${esc(getInitials(row.nama))}</div>`
                    : `<div class="w-full h-full ${isDark ? "bg-zinc-800 text-zinc-200" : "bg-zinc-100 text-zinc-800"} font-serif text-3xl font-bold flex items-center justify-center">${esc(getInitials(row.nama))}</div>`}
                  ${badgeHtml ? `<div class="absolute top-2 right-2 shadow-sm">${badgeHtml}</div>` : ""}
                </div>
                <div class="p-2.5 sm:p-3 ${isDark ? "bg-zinc-900 border-t border-zinc-800" : "bg-white border-t border-zinc-200"}">
                  <div class="text-xs sm:text-[13px] font-semibold ${isDark ? "text-white" : "text-zinc-950"} leading-snug line-clamp-2">${esc(row.nama)}</div>
                  <div class="mt-0.5 text-[10.5px] font-medium ${isDark ? "text-zinc-300" : "text-red-700"} truncate">${esc(row.jabatan || "Anggota")}</div>
                  <div class="text-[10px] ${isDark ? "text-zinc-400" : "text-zinc-500"} truncate">${esc(row.fraksi || parseKomisiParts(row.komisi).title)}</div>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      </div>

      ${firstRow ? `
        <div data-cyl-spotlight class="rounded-lg border ${isDark ? "border-zinc-800 bg-zinc-950 text-white" : "border-zinc-200 bg-white text-zinc-950"} px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="min-w-0">
            <span data-cyl-spot-name class="font-semibold">${esc(firstRow.nama)}</span>
            <span class="text-zinc-400 mx-1.5">&middot;</span>
            <span data-cyl-spot-meta class="${isDark ? "text-zinc-400" : "text-zinc-600"}">${esc([firstRow.jabatan, parseKomisiParts(firstRow.komisi).title, firstRow.fraksi].filter(Boolean).join(" · "))}</span>
          </div>
          <span data-cyl-spot-status class="font-semibold ${isDark ? "text-zinc-200" : "text-zinc-950"} shrink-0">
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

  const scrollBoxes = Array.from(root.querySelectorAll("[data-komisi-autoscroll]")).map((el) => {
    const item = {
      el,
      track: el.querySelector("[data-komisi-track]"),
      clone: el.querySelector("[data-komisi-clone]"),
      loopHeight: 0,
      paused: false,
      pauseUntil: 0,
      pos: el.scrollTop || 0
    };
    const pause = () => { item.paused = true; };
    const resume = () => {
      item.pos = item.loopHeight > 0 ? (el.scrollTop % item.loopHeight) : el.scrollTop;
      item.paused = false;
      item.pauseUntil = performance.now() + 650;
    };
    const onWheel = () => {
      item.pos = item.loopHeight > 0 ? (el.scrollTop % item.loopHeight) : el.scrollTop;
      item.pauseUntil = performance.now() + 2000;
    };
    const onCloneClick = (e) => {
      if (typeof onCardOpen !== "function") return;
      const card = e.target?.closest?.("[data-komisi-clone] [data-dewan-detail]");
      if (card) {
        const id = card.getAttribute("data-dewan-detail");
        if (id) onCardOpen(id);
      }
    };
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", resume);
    el.addEventListener("touchstart", pause, { passive: true });
    el.addEventListener("touchend", resume, { passive: true });
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", resume);
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("click", onCloneClick);
    attendanceAnimCleanup.push(() => {
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", resume);
      el.removeEventListener("touchstart", pause);
      el.removeEventListener("touchend", resume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", resume);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("click", onCloneClick);
    });
    return item;
  });

  const ensureInfiniteLoop = (box) => {
    if (!box.track || box.el.classList.contains("hidden") || box.el.clientHeight <= 0) return;
    const baseHeight = box.track.offsetHeight;
    if (baseHeight <= box.el.clientHeight + 4) {
      box.loopHeight = 0;
      if (box.clone) {
        box.clone.remove();
        box.clone = null;
      }
      return;
    }
    if (!box.clone) {
      const clone = box.track.cloneNode(true);
      clone.removeAttribute("data-komisi-track");
      clone.setAttribute("data-komisi-clone", "true");
      clone.setAttribute("aria-hidden", "true");
      if (box.track.classList.contains("divide-y")) {
        clone.classList.add("border-t", "border-zinc-800/90");
      }
      clone.querySelectorAll("[tabindex]").forEach((n) => n.setAttribute("tabindex", "-1"));
      box.el.appendChild(clone);
      box.clone = clone;
    }
    const measured = box.clone.offsetTop - box.track.offsetTop;
    box.loopHeight = measured > 10 ? measured : baseHeight;
  };

  if (scrollBoxes.length > 0) {
    const onBoxResize = () => {
      scrollBoxes.forEach((b) => {
        if (!b.el.classList.contains("hidden")) ensureInfiniteLoop(b);
      });
    };
    window.addEventListener("resize", onBoxResize, { passive: true });
    attendanceAnimCleanup.push(() => window.removeEventListener("resize", onBoxResize));
  }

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

    if (autoPlay && scrollBoxes.length > 0) {
      scrollBoxes.forEach((box) => {
        if (box.el.classList.contains("hidden")) { box.pos = 0; return; }
        if (box.paused || now < box.pauseUntil || !box.el.isConnected) return;
        ensureInfiniteLoop(box);
        if (!box.loopHeight || box.loopHeight <= 0) return;
        box.pos += dt * (isSignage ? 28 : 26);
        if (box.pos >= box.loopHeight) {
          box.pos -= box.loopHeight;
        }
        box.el.scrollTop = box.pos;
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
      } else if (autoPlay && !cylState.paused && !cylState.dragging && cylState.count > 1) {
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

