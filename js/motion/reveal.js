/* ============================================================
   motion/reveal.js — declarative scroll-reveal grammar.
   Markup: <el data-reveal="up|fade|scale|line|split" [data-reveal-delay="0.1"]>

   Driven by a SCROLL-POSITION SWEEP (not ScrollTrigger.batch, not IO). On every
   scroll frame (rAF-throttled) it reveals any not-yet-shown element whose top is
   within the viewport. This is bulletproof:
     - immune to pinned-section refresh math (what was leaving sections blank);
     - immune to IntersectionObserver coalescing under fast/fling scrolling
       (which was leaving the about-body stuck hidden);
     - jumping to any scroll position reveals everything at/above it at once.
   Once everything is shown the listeners detach. Content can NEVER stay hidden.

   Tier 0 / reduced motion: everything visible instantly.
   Only transform / opacity / clip-path are animated.
   ============================================================ */

import { gsap } from '../lib/gsap.js';
import { EASE, DUR, DISTANCE } from './tokens.js';

const HIDDEN = {
  up:    { opacity: 0, y: DISTANCE.up },
  fade:  { opacity: 0 },
  scale: { opacity: 0, scale: DISTANCE.scale },
  line:  { opacity: 0, clipPath: 'inset(0 0 100% 0)' },
  split: { opacity: 0, y: DISTANCE.up },
};
const SHOWN = {
  up:    { opacity: 1, y: 0 },
  fade:  { opacity: 1 },
  scale: { opacity: 1, scale: 1 },
  line:  { opacity: 1, clipPath: 'inset(0 0 0% 0)' },
  split: { opacity: 1, y: 0 },
};
const typeOf = (el) => {
  const t = el.getAttribute('data-reveal');
  return HIDDEN[t] ? t : 'up';
};
const now = () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : 0);

/**
 * initReveal(ctx) — wire all [data-reveal] elements.
 * ctx = { tier, reduced, gsap, ScrollTrigger, lenis }
 */
export function initReveal(ctx) {
  const els = gsap.utils.toArray('[data-reveal]');
  if (!els.length) return;

  const instant = !ctx || ctx.tier === 0 || ctx.reduced;
  if (instant) {
    els.forEach((el) => { gsap.set(el, { clearProps: 'all' }); el.style.opacity = '1'; });
    return;
  }

  // Hidden start states.
  els.forEach((el) => gsap.set(el, HIDDEN[typeOf(el)]));

  let pending = els.slice();
  let raf = 0;
  let lastT = -1e9, stag = 0;

  const reveal = (el) => {
    const t = typeOf(el);
    const tnow = now();
    stag = (tnow - lastT < 120) ? Math.min(stag + 0.05, 0.4) : 0;
    lastT = tnow;
    const delay = (parseFloat(el.getAttribute('data-reveal-delay')) || 0) + stag;
    gsap.to(el, { ...SHOWN[t], duration: DUR.slow, ease: EASE.out, delay, overwrite: 'auto' });
  };

  const sweep = () => {
    raf = 0;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const keep = [];
    for (let i = 0; i < pending.length; i++) {
      const el = pending[i];
      // top < 90% of viewport == in view OR already scrolled past (top < 0).
      if (el.getBoundingClientRect().top < vh * 0.9) reveal(el);
      else keep.push(el);
    }
    pending = keep;
    if (!pending.length) {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    }
  };

  const onScroll = () => { if (!raf) raf = requestAnimationFrame(sweep); };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  // Reveal whatever is on screen at load, then again after fonts/layout settle.
  sweep();
  requestAnimationFrame(sweep);
  setTimeout(() => { if (pending.length) sweep(); }, 600);
}
