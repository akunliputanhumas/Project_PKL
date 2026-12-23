const activeLocks = new Set();

export function lockScroll(key) {
  if (!key) return;
  activeLocks.add(key);
  document.documentElement.classList.add("scroll-locked");
  document.body.classList.add("scroll-locked");
}

export function unlockScroll(key) {
  if (key) activeLocks.delete(key);
  else activeLocks.clear();
  if (activeLocks.size === 0) {
    document.documentElement.classList.remove("scroll-locked");
    document.body.classList.remove("scroll-locked");
  }
}
