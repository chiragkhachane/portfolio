/* ============================================================
   flow.js — shared smooth-flow motion helpers.
   Owner: Foundation. Imported by section modules for CONSISTENT,
   awe-inspiring, scrubbed/eased motion (the GSAP-demo conventions:
   scrub everything, long eases, gentle parallax, NEVER twitchy).

   Import (section modules): import * as flow from '../motion/flow.js';
   All helpers are tier/reduced-motion safe: pass ctx and they no-op
   when ctx.tier === 0 || ctx.reduced (returning null), so callers can
   stay terse without guarding every line.

   Animate ONLY transform / opacity / clip-path / filter.
   ============================================================ */

import { gsap } from '../lib/gsap.js';
import { ScrollTrigger } from '../lib/gsap.js';

/** Default scrub value. A number (not `true`) lags the tween behind the
 *  scrollbar by ~N seconds — this is what makes motion feel buttery, not
 *  snappy. 1 to 1.5 is the sweet spot from the reference demos. */
export const SCRUB = 1.2;

/** Long, smooth eases. Prefer these over default power eases for reveals. */
export const EASE = {
  out: 'power3.out',     // entrance settle
  inOut: 'power2.inOut', // symmetric
  expo: 'expo.out',      // long, luxurious tail
  // Registered in main.js via CustomEase; safe to reference by name.
  flow: 'flow',
  flowInOut: 'flowInOut',
};

/** True when motion should be skipped entirely. */
export function lowMotion(ctx) {
  return !ctx || ctx.tier === 0 || ctx.reduced;
}

/**
 * Layered, subtle PARALLAX. Drifts an element on scroll, scrub-linked.
 * Use small values (yPercent -8..8) across sections for a calm, layered feel.
 *
 * @param {Element} el
 * @param {Object} [opts]
 * @param {number} [opts.from=0]    starting yPercent
 * @param {number} [opts.to=-12]    ending yPercent (negative = drifts up)
 * @param {number|boolean} [opts.scrub=SCRUB]  ScrollTrigger scrub (number = smoothing lag)
 * @param {string} [opts.start='top bottom']
 * @param {string} [opts.end='bottom top']
 * @param {string} [opts.prop='yPercent']  transform channel (xPercent for horizontal)
 * @param {Object} [opts.ctx]       pass ctx to auto-skip on low motion
 * @returns {gsap.core.Tween|null}
 */
export function parallax(el, opts = {}) {
  if (!el) return null;
  const { from = 0, to = -12, scrub = SCRUB, start = 'top bottom',
          end = 'bottom top', prop = 'yPercent', ctx } = opts;
  if (lowMotion(ctx)) return null;
  return gsap.fromTo(el,
    { [prop]: from },
    {
      [prop]: to,
      ease: 'none',
      force3D: true,
      scrollTrigger: { trigger: el, start, end, scrub, invalidateOnRefresh: true },
    });
}

/**
 * A long-eased entrance reveal (not scrubbed) — fires once when the element
 * scrolls in. For varied reveals beyond the global [data-reveal] system.
 *
 * @param {Element|Element[]} targets
 * @param {Object} [opts]
 * @param {Object} [opts.from]   gsap.from vars (default: rise + fade)
 * @param {number} [opts.duration=1.1]
 * @param {string} [opts.ease=EASE.flow]
 * @param {number} [opts.stagger=0.08]
 * @param {string} [opts.start='top 80%']
 * @param {Element} [opts.trigger] defaults to first target
 * @param {Object} [opts.ctx]
 * @returns {gsap.core.Tween|null}
 */
export function reveal(targets, opts = {}) {
  if (!targets) return null;
  const list = Array.isArray(targets) ? targets : [targets];
  if (!list.length) return null;
  const { from = { y: 32, opacity: 0 }, duration = 1.1, ease = EASE.flow,
          stagger = 0.08, start = 'top 80%', trigger, ctx } = opts;
  if (lowMotion(ctx)) { gsap.set(list, { clearProps: 'all' }); return null; }
  return gsap.from(list, {
    ...from,
    duration,
    ease,
    stagger,
    scrollTrigger: { trigger: trigger || list[0], start, once: true },
  });
}

/**
 * A scrub-linked timeline factory. Returns a paused timeline already wired to
 * a ScrollTrigger so callers can `.to(...)`/`.from(...)` choreography that
 * plays as the user scrolls — the core "scrubbed bento" feel.
 *
 * @param {Element} trigger
 * @param {Object} [opts]
 * @param {string} [opts.start='top 75%']
 * @param {string} [opts.end='bottom 60%']
 * @param {number|boolean} [opts.scrub=SCRUB]
 * @param {boolean} [opts.pin=false]
 * @param {Object} [opts.ctx]
 * @returns {gsap.core.Timeline|null}
 */
export function scrubTimeline(trigger, opts = {}) {
  if (!trigger) return null;
  const { start = 'top 75%', end = 'bottom 60%', scrub = SCRUB, pin = false, ctx } = opts;
  if (lowMotion(ctx)) return null;
  return gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger, start, end, scrub, pin, invalidateOnRefresh: true },
  });
}

/** Convenience: register a quick refresh-safe ScrollTrigger and return it. */
export function onScroll(trigger, vars = {}) {
  if (!trigger) return null;
  return ScrollTrigger.create({ trigger, ...vars });
}

export default { SCRUB, EASE, lowMotion, parallax, reveal, scrubTimeline, onScroll };
