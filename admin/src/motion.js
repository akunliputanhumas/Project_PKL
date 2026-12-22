const REDUCED_MOTION = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let tooltipEl = null;
let activeTarget = null;
let tooltipsBound = false;

function ensureTooltipEl() {
  if (tooltipEl && tooltipEl.isConnected) return tooltipEl;
  const el = document.createElement("div");
  el.id = "admin-tooltip";
  el.setAttribute("role", "tooltip");
  el.setAttribute("aria-hidden", "true");
  document.body.appendChild(el);
  tooltipEl = el;
  return el;
}

function positionTooltip(target) {
  if (!tooltipEl || !target || !target.isConnected) return;
  const text = String(target.getAttribute("data-tip") || "").trim();
  if (!text) return hideTooltip();

  tooltipEl.textContent = text;
  tooltipEl.classList.add("is-visible");
  tooltipEl.setAttribute("aria-hidden", "false");

  const rect = target.getBoundingClientRect();
  const tipRect = tooltipEl.getBoundingClientRect();
  const margin = 10;

  let top = rect.top - tipRect.height - 9;
  if (top < margin) {
    top = rect.bottom + 9;
  }
  let left = rect.left + rect.width / 2 - tipRect.width / 2;
  left = Math.max(margin, Math.min(left, window.innerWidth - tipRect.width - margin));

  tooltipEl.style.top = `${Math.round(top)}px`;
  tooltipEl.style.left = `${Math.round(left)}px`;
}

export function hideTooltip() {
  activeTarget = null;
  if (!tooltipEl) return;
  tooltipEl.classList.remove("is-visible");
  tooltipEl.setAttribute("aria-hidden", "true");
}

export function initAdminTooltips() {
  if (tooltipsBound || typeof document === "undefined") return;
  tooltipsBound = true;
  ensureTooltipEl();

  const findTipTarget = (node) =>
    node && typeof node.closest === "function" ? node.closest("[data-tip]") : null;

  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    if (activeTarget && !activeTarget.isConnected) hideTooltip();
    const target = findTipTarget(e.target);
    if (!target) {
      if (activeTarget) hideTooltip();
      return;
    }
    if (target === activeTarget) return;
    activeTarget = target;
    positionTooltip(target);
  });

  document.addEventListener("pointerout", (e) => {
    if (!activeTarget) return;
    const leaving = findTipTarget(e.target);
    const entering = findTipTarget(e.relatedTarget);
    if (leaving === activeTarget && entering !== activeTarget) {
      hideTooltip();
    }
  });

  document.addEventListener("focusin", (e) => {
    const target = findTipTarget(e.target);
    if (!target) return;
    activeTarget = target;
    positionTooltip(target);
  });

  document.addEventListener("focusout", () => {
    hideTooltip();
  });

  document.addEventListener("click", (e) => {
    const target = findTipTarget(e.target);
    if (target && target.hasAttribute("data-tip-tap")) {
      e.preventDefault();
      e.stopPropagation();
      if (activeTarget === target) {
        hideTooltip();
      } else {
        activeTarget = target;
        positionTooltip(target);
      }
      return;
    }
    hideTooltip();
  });

  window.addEventListener("scroll", hideTooltip, true);
  window.addEventListener("resize", hideTooltip);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideTooltip();
  });
}

export function animateAdminView(root) {
  hideTooltip();
  if (!root || REDUCED_MOTION()) return;

  root.querySelectorAll("[data-motion-stagger]").forEach((group) => {
    const children = Array.from(group.children).slice(0, 14);
    children.forEach((child, idx) => {
      if (typeof child.animate !== "function") return;
      child.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" }
        ],
        {
          duration: 260,
          delay: Math.min(idx * 28, 220),
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "backwards"
        }
      );
    });
  });

  root.querySelectorAll("[data-motion-count]").forEach((el) => {
    const raw = Number(el.getAttribute("data-motion-count"));
    if (!Number.isFinite(raw) || raw <= 0) return;
    const suffix = el.getAttribute("data-motion-suffix") || "";
    const decimals = Number(el.getAttribute("data-motion-decimals") || 0);
    const useLocale = el.getAttribute("data-motion-locale") === "true";
    const start = performance.now();
    const duration = 340;
    const step = (now) => {
      if (!el.isConnected) return;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = raw * eased;
      const formatted = decimals > 0
        ? val.toFixed(decimals)
        : useLocale
          ? Math.round(val).toLocaleString("id-ID")
          : String(Math.round(val));
      el.textContent = `${formatted}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  root.querySelectorAll("[data-motion-bar]").forEach((bar, idx) => {
    if (typeof bar.animate !== "function") return;
    const finalY = Number(bar.getAttribute("y") || 0);
    const finalH = Number(bar.getAttribute("height") || 0);
    const baseY = finalY + finalH;
    bar.style.transformOrigin = `center ${baseY}px`;
    bar.animate(
      [
        { transform: "scaleY(0.05)", opacity: 0.35 },
        { transform: "scaleY(1)", opacity: 1 }
      ],
      {
        duration: 420,
        delay: Math.min(idx * 35, 280),
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "backwards"
      }
    );
  });

  root.querySelectorAll("[data-motion-progress]").forEach((el) => {
    const targetW = el.getAttribute("data-motion-progress");
    if (!targetW) return;
    el.style.width = "0%";
    requestAnimationFrame(() => {
      if (el.isConnected) el.style.width = targetW;
    });
  });
}

export function pulseElement(el) {
  if (!el || !el.isConnected) return;
  el.classList.remove("pulse-success");
  void el.offsetWidth;
  el.classList.add("pulse-success");
}
