/* ============================================================
   core/lenis-scroll.js — Lenis smooth scroll wiring.
   Tier 0 = native scroll (returns null). Tiers 1/2 = Lenis with
   ScrollTrigger sync + anchor-link routing through Lenis.
   Lenis is driven by the single gsap.ticker rAF in raf.js
   (autoRaf:false) — do NOT start its own loop here.
   ============================================================ */

import Lenis from 'lenis';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let _lenis = null;

/**
 * initLenis(tier) -> Lenis | null
 * Returns null on tier 0 (native scrolling).
 */
export function initLenis(tier) {
  if (tier === 0) {
    _lenis = null;
    routeAnchors(null);
    return null;
  }

  _lenis = new Lenis({
    autoRaf: false,
    lerp: tier === 2 ? 0.12 : 0.085,
    wheelMultiplier: 1,
    smoothWheel: true,
    syncTouch: false, // let native touch scroll on mobile
  });

  // Keep ScrollTrigger in sync with Lenis scroll position.
  _lenis.on('scroll', ScrollTrigger.update);

  routeAnchors(_lenis);
  return _lenis;
}

export function getLenis() {
  return _lenis;
}

/* Route in-page anchor clicks through Lenis (or native fallback). */
function routeAnchors(lenis) {
  // Guard against double-binding across re-inits.
  if (routeAnchors._bound) return;
  routeAnchors._bound = true;

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href === '#' || href.length < 2) return;
    // Skip if the anchor is a JS-handler-only link.
    let target;
    try { target = document.querySelector(href); } catch (_) { return; }
    if (!target) return;

    e.preventDefault();
    const current = getLenis();
    if (current) {
      current.scrollTo(target, { offset: 0, duration: 1.1 });
    } else {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    // Move focus for a11y after the scroll begins.
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    history.pushState(null, '', href);
  });
}
