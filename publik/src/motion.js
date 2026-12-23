import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate, hover, press } from "motion";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

let lenisInstance = null;
let tickerBound = false;
let gsapCtx = null;
let motionCleanups = [];

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function initSmoothScroll() {
  if (typeof window === "undefined" || prefersReducedMotion()) return null;
  if (lenisInstance) return lenisInstance;

  lenisInstance = new Lenis({
    duration: 1.05,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 0.95,
    touchMultiplier: 1.35,
    anchors: false
  });

  lenisInstance.on("scroll", ScrollTrigger.update);

  if (!tickerBound) {
    tickerBound = true;
    gsap.ticker.add((time) => {
      lenisInstance?.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
  }

  return lenisInstance;
}

export function stopSmoothScroll() {
  lenisInstance?.stop();
}

export function startSmoothScroll() {
  lenisInstance?.start();
}

export function scrollToTopSmooth(instant = true) {
  if (lenisInstance) {
    lenisInstance.scrollTo(0, { immediate: Boolean(instant) });
    return;
  }
  window.scrollTo({ top: 0, behavior: instant ? "instant" : "smooth" });
}

export function scrollToElementSmooth(el) {
  if (!el) return;
  const headerH = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--public-header-h"), 10) || 112;
  if (lenisInstance) {
    lenisInstance.scrollTo(el, { offset: -(headerH + 14), duration: 0.85 });
    return;
  }
  el.scrollIntoView({ behavior: "smooth", block: "center" });
}

function clearMotionBindings() {
  while (motionCleanups.length > 0) {
    const stop = motionCleanups.pop();
    try {
      if (typeof stop === "function") stop();
    } catch {}
  }
  if (gsapCtx) {
    try { gsapCtx.revert(); } catch {}
    gsapCtx = null;
  }
}

export function refreshPageMotion(rootEl, { isRouteChange = true, isFilterUpdate = false } = {}) {
  clearMotionBindings();
  if (!rootEl || prefersReducedMotion()) return;

  if (!isFilterUpdate) {
    gsapCtx = gsap.context(() => {
      const heroTargets = rootEl.querySelectorAll("[data-gsap-hero]");
      if (heroTargets.length && isRouteChange) {
        gsap.fromTo(
          heroTargets,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.56,
            stagger: 0.08,
            ease: "power3.out",
            clearProps: "transform,opacity"
          }
        );
      }

      const heroParallax = rootEl.querySelector("[data-gsap-parallax]");
      if (heroParallax) {
        const triggerEl = heroParallax.closest("article") || heroParallax.parentElement;
        gsap.fromTo(
          heroParallax,
          { yPercent: -3, scale: 1.04 },
          {
            yPercent: 6,
            scale: 1.04,
            ease: "none",
            scrollTrigger: {
              trigger: triggerEl,
              start: "top bottom",
              end: "bottom top",
              scrub: true
            }
          }
        );
      }

      const revealItems = Array.from(rootEl.querySelectorAll("[data-gsap-reveal]"));
      if (revealItems.length) {
        const viewportH = window.innerHeight || 900;
        const belowFold = [];
        const aboveFold = [];

        revealItems.forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top > viewportH * 0.96) {
            belowFold.push(el);
          } else {
            aboveFold.push(el);
          }
        });

        if (aboveFold.length && isRouteChange) {
          gsap.fromTo(
            aboveFold,
            { opacity: 0, y: 14 },
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              stagger: 0.045,
              ease: "power2.out",
              clearProps: "transform,opacity"
            }
          );
        }

        if (belowFold.length) {
          gsap.set(belowFold, { opacity: 0, y: 22 });
          ScrollTrigger.batch(belowFold, {
            start: "top 93%",
            once: true,
            onEnter: (batch) => {
              gsap.to(batch, {
                opacity: 1,
                y: 0,
                duration: 0.52,
                stagger: 0.06,
                ease: "power3.out",
                overwrite: true,
                clearProps: "transform,opacity"
              });
            }
          });
        }
      }
    }, rootEl);

    ScrollTrigger.refresh();
  }

  const tickerEl = rootEl.querySelector("[data-motion-ticker]");
  if (tickerEl && isRouteChange) {
    animate(
      tickerEl,
      { opacity: [0.2, 1], x: [-12, 0] },
      { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
    );
  }

  rootEl.querySelectorAll("[data-motion-card]").forEach((card) => {
    const stopHover = hover(card, () => {
      animate(card, { y: -3 }, { type: "spring", stiffness: 360, damping: 26 });
      const mediaImg = card.querySelector(".card-media img");
      if (mediaImg) {
        animate(mediaImg, { scale: 1.045 }, { duration: 0.38, ease: [0.22, 1, 0.36, 1] });
      }
      return () => {
        animate(card, { y: 0 }, { type: "spring", stiffness: 360, damping: 28 });
        if (mediaImg) {
          animate(mediaImg, { scale: 1 }, { duration: 0.34, ease: [0.22, 1, 0.36, 1] });
        }
      };
    });
    const stopPress = press(card, () => {
      animate(card, { scale: 0.988 }, { type: "spring", stiffness: 520, damping: 30 });
      return () => {
        animate(card, { scale: 1 }, { type: "spring", stiffness: 460, damping: 28 });
      };
    });
    motionCleanups.push(stopHover, stopPress);
  });

  rootEl.querySelectorAll(".btn-primary, .btn-secondary, .pill-filter, .rubric-tab").forEach((btn) => {
    const stopPress = press(btn, () => {
      animate(btn, { scale: 0.96 }, { type: "spring", stiffness: 600, damping: 32 });
      return () => {
        animate(btn, { scale: 1 }, { type: "spring", stiffness: 500, damping: 28 });
      };
    });
    motionCleanups.push(stopPress);
  });
}

export function bindStaticHeaderMotion() {
  if (typeof document === "undefined" || prefersReducedMotion()) return;
  document.querySelectorAll("header .nav-tab").forEach((tab) => {
    press(tab, () => {
      animate(tab, { scale: 0.965 }, { type: "spring", stiffness: 560, damping: 30 });
      return () => {
        animate(tab, { scale: 1 }, { type: "spring", stiffness: 480, damping: 28 });
      };
    });
  });
}
