let bound = false;

export function initInspectProtection() {
  if (!import.meta.env.PROD || bound) return;
  bound = true;

  const isEditableTarget = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    return Boolean(el.closest('[contenteditable="true"]'));
  };

  document.addEventListener("contextmenu", (e) => {
    if (isEditableTarget(e.target)) return;
    e.preventDefault();
  });

  document.addEventListener("keydown", (e) => {
    const key = String(e.key || "").toUpperCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    if (key === "F12") {
      e.preventDefault();
      return;
    }
    if (ctrlOrMeta && e.shiftKey && (key === "I" || key === "J" || key === "C" || key === "K")) {
      e.preventDefault();
      return;
    }
    if (ctrlOrMeta && key === "U") {
      e.preventDefault();
    }
  });
}
