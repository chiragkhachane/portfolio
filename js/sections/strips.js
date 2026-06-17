/* ============================================================
   strips.js  ::  Featured-in reel . Stats count-up . Trusted marquee.

   Two velocity-coupled GSAP text/logo marquees (pause on hover for
   the credit reel) and a staggered editorial count-up that fires on
   enter with a short settle, drawing an accent baseline rule under
   each numeral. Guards on ctx.tier / ctx.reduced; the markup is the
   fallback so everything is visible and usable without JS.
   ============================================================ */

import { EASE } from '../motion/tokens.js';
import * as flow from '../motion/flow.js';

export function init(ctx) {
  const root = document.querySelector('.s-strips');
  if (!root) return;

  // Tier 0 / reduced motion: markup is static + rules drawn (CSS).
  // Still resolve the numbers so they are not stuck at 0.
  if (!ctx || ctx.tier === 0 || ctx.reduced || !ctx.gsap) {
    setStatsFinal(root);
    return;
  }

  const { gsap, ScrollTrigger } = ctx;

  // ---- Marquees ----------------------------------------------------------
  const featuredTrack = root.querySelector('.strips-featured__track');
  const trustedTrack  = root.querySelector('.strips-trusted__track');

  if (featuredTrack) {
    buildMarquee(featuredTrack, { gsap, ScrollTrigger, speed: 56, pauseOnHover: false, velocityCoupled: false });
  }
  if (trustedTrack) {
    buildMarquee(trustedTrack, { gsap, ScrollTrigger, speed: 42, pauseOnHover: false, velocityCoupled: false });
  }

  // ---- Subtle layered parallax (the three beats drift at slightly
  //       different rates as the band scrolls through). Scrub-linked,
  //       gentle, never twitchy. ----------------------------------------
  const featured = root.querySelector('.strips-featured');
  const stats    = root.querySelector('.strips-stats');
  const trusted  = root.querySelector('.strips-trusted');
  if (featured) flow.parallax(featured, { from: 6, to: -6, ctx });
  if (stats)    flow.parallax(stats,    { from: 4, to: -4, ctx });
  if (trusted)  flow.parallax(trusted,  { from: 7, to: -7, ctx });

  // ---- Stats count-up ----------------------------------------------------
  initStats(root, ctx);
}

/* ------------------------------------------------------------------ */
/* Marquee: clone children to fill >=2x viewport, animate x, couple   */
/* timeScale to scroll velocity (direction-aware), pause on hover.    */
/* ------------------------------------------------------------------ */
function buildMarquee(track, { gsap, ScrollTrigger, speed, pauseOnHover, velocityCoupled = true }) {
  const viewport = track.parentElement;
  const originals = Array.from(track.children);
  if (!originals.length) return;

  // Clone the full set until the track is at least ~2.2x the viewport,
  // so a single set-width loop never reveals an empty edge.
  const ensureWidth = () => {
    const target = (viewport.offsetWidth || window.innerWidth) * 2.2;
    let safety = 0;
    while (track.scrollWidth < target && safety < 40) {
      originals.forEach((node) => {
        const clone = node.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
      safety += 1;
    }
  };
  ensureWidth();

  // Distance of one logical set (first `originals.length` items + the gap).
  const setWidth = () => {
    const last = track.children[originals.length - 1];
    if (!last) return track.scrollWidth / 2;
    const trackLeft = track.getBoundingClientRect().left;
    const r = last.getBoundingClientRect();
    const cs = getComputedStyle(track);
    const gap = parseFloat(cs.columnGap || cs.gap || '0') || 0;
    return (r.right - trackLeft) + gap;
  };

  let distance = setWidth();

  const tween = gsap.to(track, {
    x: -distance,
    duration: distance / speed,
    ease: 'none',
    repeat: -1,
    modifiers: { x: (x) => `${parseFloat(x) % distance}px` },
  });

  if (velocityCoupled && ScrollTrigger) {
    // Velocity coupling is opt-in. For brand marquees, an even cinematic crawl
    // reads more premium than direction changes tied to wheel momentum.
    let velTo = null;
    try {
      velTo = gsap.quickTo(tween, 'timeScale', { duration: 0.5, ease: 'power3.out' });
    } catch (_) { velTo = null; }

    let idleId;
    ScrollTrigger.create({
      trigger: track,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        const v = self.getVelocity();
        const boost = gsap.utils.clamp(-5, 5, 1 + v / -260);
        const ts = Math.sign(boost || 1) * Math.max(0.2, Math.abs(boost));
        if (velTo) velTo(ts); else tween.timeScale(ts);
        clearTimeout(idleId);
        idleId = setTimeout(() => { (velTo ? velTo(1) : tween.timeScale(1)); }, 180);
      },
    });
  }

  if (pauseOnHover) {
    const enter = () => gsap.to(tween, { timeScale: 0, duration: 0.4, ease: EASE.out, overwrite: true });
    const leave = () => gsap.to(tween, { timeScale: 1, duration: 0.5, ease: EASE.out, overwrite: true });
    viewport.addEventListener('pointerenter', enter);
    viewport.addEventListener('pointerleave', leave);
  }

  // Recompute on resize.
  let rid;
  window.addEventListener('resize', () => {
    clearTimeout(rid);
    rid = setTimeout(() => {
      ensureWidth();
      const next = setWidth();
      if (next && Math.abs(next - distance) > 1) {
        distance = next;
        tween.vars.x = -distance;
        tween.duration(distance / speed);
        tween.invalidate();
      }
    }, 200);
  });
}

/* ------------------------------------------------------------------ */
/* Stats: staggered count-up on enter with a short settle, then draw  */
/* the accent baseline rule and snap the suffix up. No pinning; the   */
/* numerals are oversized so the motion reads as editorial, not SaaS. */
/* ------------------------------------------------------------------ */
function initStats(root, ctx) {
  const { gsap, ScrollTrigger } = ctx;
  const stats = Array.from(root.querySelectorAll('[data-stat]'));
  if (!stats.length) return;

  const grid = root.querySelector('.strips-stats__grid') || root.querySelector('.strips-stats');

  const fmt = (el, val) => {
    el.textContent = Math.round(val).toLocaleString('en-US');
  };

  // Suffix starts low + transparent; rule starts collapsed (CSS).
  gsap.set(root.querySelectorAll('.stat__suffix'), { autoAlpha: 0, yPercent: 40 });

  ScrollTrigger.create({
    trigger: grid || stats[0],
    start: 'top 80%',
    once: true,
    onEnter: () => {
      stats.forEach((stat, i) => {
        const num    = stat.querySelector('.stat__num');
        const rule   = stat.querySelector('.stat__rule');
        const suffix = stat.querySelector('.stat__suffix');
        const target = num ? (parseFloat(num.dataset.target) || 0) : 0;
        const delay  = i * 0.1;

        if (num) {
          const obj = { v: 0 };
          // long, eased settle (power3.out) so the numerals glide to
          // their value instead of snapping. Buttery, not SaaS-ticky.
          gsap.to(obj, {
            v: target,
            duration: 1.9,
            delay,
            ease: 'power3.out',
            onUpdate: () => fmt(num, obj.v),
            onComplete: () => fmt(num, target),
          });
        }
        if (rule) {
          gsap.fromTo(rule,
            { scaleX: 0 },
            { scaleX: 1, duration: 1.0, delay: delay + 0.2, ease: 'power3.out' });
        }
        if (suffix) {
          gsap.to(suffix, {
            autoAlpha: 1, yPercent: 0,
            duration: 0.7, delay: delay + 1.0, ease: 'power3.out',
          });
        }
      });
    },
  });
}

/* Set numbers + rules to their final value (tier 0 / reduced motion). */
function setStatsFinal(root) {
  root.querySelectorAll('.stat__num').forEach((num) => {
    const target = parseFloat(num.dataset.target) || 0;
    num.textContent = target.toLocaleString('en-US');
  });
}
