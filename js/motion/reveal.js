/* ============================================================
   motion/reveal.js — declarative scroll-reveal grammar.
   Markup: <el data-reveal="up|fade|scale|line|split" [data-reveal-delay="0.1"]>
   Uses ScrollTrigger.batch (start 'top 85%') with stagger.
   Tier 0 / reduced motion: everything visible instantly.
   Only transform / opacity / clip-path are animated.
   ============================================================ */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE, DUR, STAGGER, DISTANCE } from './tokens.js';

/**
 * initReveal(ctx) — wire all [data-reveal] elements.
 * ctx = { tier, reduced, gsap, ScrollTrigger, lenis }
 */
export function initReveal(ctx) {
  const els = gsap.utils.toArray('[data-reveal]');
  if (!els.length) return;

  const instant = !ctx || ctx.tier === 0 || ctx.reduced;

  if (instant) {
    // Make sure nothing is left hidden.
    gsap.set(els, { clearProps: 'all' });
    els.forEach((el) => { el.style.opacity = '1'; el.style.transform = 'none'; });
    return;
  }

  // Group by type so each batch shares a from-state + animation.
  const byType = { up: [], fade: [], scale: [], line: [], split: [] };
  els.forEach((el) => {
    const t = el.getAttribute('data-reveal');
    (byType[t] || byType.up).push(el);
  });

  // ----- set initial hidden states -----
  if (byType.up.length)    gsap.set(byType.up,    { opacity: 0, y: DISTANCE.up });
  if (byType.fade.length)  gsap.set(byType.fade,  { opacity: 0 });
  if (byType.scale.length) gsap.set(byType.scale, { opacity: 0, scale: DISTANCE.scale });
  if (byType.line.length)  gsap.set(byType.line,  { opacity: 0, clipPath: 'inset(0 0 100% 0)' });
  // 'split' elements are handled by split.js; here we just ensure they're not
  // left invisible if SplitText hasn't run. We set a base fade fallback.
  if (byType.split.length) gsap.set(byType.split, { opacity: 0, y: DISTANCE.up });

  const start = 'top 85%';

  const batch = (nodes, animator) => {
    if (!nodes.length) return;
    ScrollTrigger.batch(nodes, {
      start,
      once: true,
      onEnter: (els) => animator(els),
    });
  };

  batch(byType.up, (b) => gsap.to(b, {
    opacity: 1, y: 0, duration: DUR.slow, ease: EASE.out, stagger: STAGGER.base,
  }));

  batch(byType.fade, (b) => gsap.to(b, {
    opacity: 1, duration: DUR.slow, ease: EASE.out, stagger: STAGGER.base,
  }));

  batch(byType.scale, (b) => gsap.to(b, {
    opacity: 1, scale: 1, duration: DUR.slow, ease: EASE.out, stagger: STAGGER.base,
  }));

  batch(byType.line, (b) => gsap.to(b, {
    opacity: 1, clipPath: 'inset(0 0 0% 0)', duration: DUR.slow, ease: EASE.out, stagger: STAGGER.lines,
  }));

  // 'split' fallback (real per-line split handled in split.js if invoked).
  batch(byType.split, (b) => gsap.to(b, {
    opacity: 1, y: 0, duration: DUR.slow, ease: EASE.out, stagger: STAGGER.base,
  }));
}
