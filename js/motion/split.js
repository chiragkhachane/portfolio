/* ============================================================
   motion/split.js — SplitText wrapper for masked line reveals.
   ALWAYS gate on document.fonts.ready (split must run post-font-load
   to avoid wrong line boxes -> CLS). Returns a timeline or null.
   Tier 0 / reduced: no split, element simply shown.
   ============================================================ */

import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { EASE, DUR, STAGGER } from './tokens.js';

gsap.registerPlugin(SplitText);

/**
 * splitLines(el, { tier, reduced }, opts) -> Promise<{ split, tl } | null>
 * Masked per-line reveal. Resolves after fonts are ready.
 * opts: { trigger (ScrollTrigger config or null), autoplay (bool), delay }
 */
export async function splitLines(el, ctx = {}, opts = {}) {
  if (!el) return null;

  if (ctx.tier === 0 || ctx.reduced) {
    el.style.opacity = '1';
    el.style.transform = 'none';
    return null;
  }

  // Critical: wait for fonts so line breaks are final.
  if (document.fonts && document.fonts.ready) {
    try { await document.fonts.ready; } catch (_) {}
  }

  let split;
  try {
    split = new SplitText(el, {
      type: 'lines',
      linesClass: 'split-line',
    });
  } catch (_) {
    el.style.opacity = '1';
    return null;
  }

  // Wrap each line in a clipping mask so the line rises from behind it.
  split.lines.forEach((line) => {
    const wrap = document.createElement('span');
    wrap.className = 'split-mask';
    wrap.style.display = 'block';
    wrap.style.overflow = 'hidden';
    line.parentNode.insertBefore(wrap, line);
    wrap.appendChild(line);
    line.style.display = 'block';
    line.style.willChange = 'transform';
  });

  el.style.opacity = '1';
  gsap.set(split.lines, { yPercent: 110 });

  const animate = () =>
    gsap.to(split.lines, {
      yPercent: 0,
      duration: DUR.slow,
      ease: EASE.out,
      stagger: STAGGER.lines,
      delay: opts.delay || 0,
    });

  let tl = null;
  if (opts.autoplay) {
    tl = animate();
  }

  return { split, animate, lines: split.lines, tl };
}
