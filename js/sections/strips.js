/* ============================================================
   js/sections/strips.js — Featured-in reel · Stats odometer ·
   Trusted marquee. Velocity-coupled GSAP marquees, pinned
   count-up. Guards on ctx.tier / ctx.reduced (markup is the
   fallback — everything is visible/usable without JS).
   ============================================================ */

import { EASE } from '../motion/tokens.js';

export function init(ctx) {
  const root = document.querySelector('.s-strips');
  if (!root) return;

  // Tier 0 / reduced motion: markup is already static + final.
  // Still run the count-up so numbers aren't stuck at 0.
  if (ctx.tier === 0 || ctx.reduced) {
    setStatsFinal(root);
    return;
  }

  const { gsap, ScrollTrigger } = ctx;

  // ---- Marquees ----------------------------------------------------------
  const featuredTrack = root.querySelector('.strips-featured__track');
  const trustedTrack = root.querySelector('.strips-trusted__track');

  if (featuredTrack) {
    buildMarquee(featuredTrack, {
      gsap,
      ScrollTrigger,
      speed: 26,           // px/sec base drift
      pauseOnHover: true,
    });
  }
  if (trustedTrack) {
    buildMarquee(trustedTrack, {
      gsap,
      ScrollTrigger,
      speed: 34,
      pauseOnHover: false,
    });
  }

  // ---- Stats odometer ----------------------------------------------------
  initStats(root, ctx);
}

/* ------------------------------------------------------------------ */
/* Marquee: clone children to fill ≥2x viewport, animate x, couple    */
/* timeScale to scroll velocity, pause on hover.                      */
/* ------------------------------------------------------------------ */
function buildMarquee(track, { gsap, ScrollTrigger, speed, pauseOnHover }) {
  const viewport = track.parentElement;

  const originals = Array.from(track.children);
  if (!originals.length) return;

  // Clone the full set until the track is at least ~2.2x the viewport,
  // so a single -50% loop never reveals an empty edge.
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

  // Animate exactly one "real set" width so the wrap is seamless.
  const setWidth = () => {
    // distance of the first `originals.length` items (one logical set)
    const last = track.children[originals.length - 1];
    if (!last) return track.scrollWidth / 2;
    const trackLeft = track.getBoundingClientRect().left;
    const r = last.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || '0') || 0;
    return (r.right - trackLeft) + gap;
  };

  let distance = setWidth();

  const tween = gsap.to(track, {
    x: -distance,
    duration: distance / speed,
    ease: 'none',
    repeat: -1,
    modifiers: {
      x: (x) => {
        const v = parseFloat(x);
        return `${(v % distance)}px`; // wrap within one set width
      },
    },
  });

  // Velocity coupling: scroll faster -> marquee speeds up (and follows
  // scroll direction). Eases back to base when idle.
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
      // base 1, add up to ~5x, sign follows scroll direction
      const boost = gsap.utils.clamp(-5, 5, 1 + v / -260);
      const ts = Math.sign(boost || 1) * Math.max(0.2, Math.abs(boost));
      if (velTo) velTo(ts);
      else tween.timeScale(ts);
      // settle back to base when scrolling stops
      clearTimeout(idleId);
      idleId = setTimeout(() => { (velTo ? velTo(1) : tween.timeScale(1)); }, 180);
    },
  });

  if (pauseOnHover) {
    const enter = () => gsap.to(tween, { timeScale: 0, duration: 0.4, ease: EASE.out, overwrite: true });
    const leave = () => gsap.to(tween, { timeScale: 1, duration: 0.5, ease: EASE.out, overwrite: true });
    viewport.addEventListener('pointerenter', enter);
    viewport.addEventListener('pointerleave', leave);
  }

  // Recompute distance on resize.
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
/* Stats: pinned odometer count-up. Desktop (tier 1) pins the row     */
/* and scrubs the count; mobile (tier 2) counts on enter, no pin.     */
/* ------------------------------------------------------------------ */
function initStats(root, ctx) {
  const { gsap, ScrollTrigger } = ctx;
  const pin = root.querySelector('.strips-stats__pin');
  const stats = Array.from(root.querySelectorAll('[data-stat]'));
  if (!pin || !stats.length) return;

  const fmt = (el, val) => {
    const n = Math.round(val);
    el.textContent = n.toLocaleString('en-US');
  };

  const playStat = (stat, prog = 1) => {
    const num = stat.querySelector('.stat__num');
    const rule = stat.querySelector('.stat__rule');
    if (num) {
      const target = parseFloat(num.dataset.target) || 0;
      fmt(num, target * prog);
    }
    if (rule) gsap.set(rule, { scaleX: prog });
  };

  // Mobile / tier 2: on-enter count, no pin.
  if (ctx.tier === 2) {
    stats.forEach((stat, i) => {
      const num = stat.querySelector('.stat__num');
      const rule = stat.querySelector('.stat__rule');
      const target = num ? (parseFloat(num.dataset.target) || 0) : 0;
      ScrollTrigger.create({
        trigger: stat,
        start: 'top 85%',
        once: true,
        onEnter: () => {
          const obj = { v: 0 };
          gsap.to(obj, {
            v: target,
            duration: 1.1,
            delay: i * 0.06,
            ease: EASE.out,
            onUpdate: () => num && fmt(num, obj.v),
          });
          if (rule) gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.6, delay: i * 0.06 + 0.2, ease: EASE.out });
        },
      });
    });
    return;
  }

  // Desktop / tier 1: pin the banner and drive the count-up + baseline
  // draw across the pinned scrub. Suffix snaps in at the end.
  gsap.set(root.querySelectorAll('.stat__suffix'), { autoAlpha: 0, yPercent: 30 });

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: pin,
      start: 'center 70%',
      end: '+=60%',
      pin: true,
      pinSpacing: true,
      scrub: 0.5,
    },
  });

  stats.forEach((stat, i) => {
    const num = stat.querySelector('.stat__num');
    const rule = stat.querySelector('.stat__rule');
    const suffix = stat.querySelector('.stat__suffix');
    const target = num ? (parseFloat(num.dataset.target) || 0) : 0;
    const obj = { v: 0 };
    const pos = i * 0.12;

    tl.to(obj, {
      v: target,
      ease: 'none',
      duration: 0.7,
      onUpdate: () => num && fmt(num, obj.v),
    }, pos);

    if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, ease: EASE.out, duration: 0.7 }, pos);
    if (suffix) tl.to(suffix, { autoAlpha: 1, yPercent: 0, ease: EASE.out, duration: 0.3 }, pos + 0.6);
  });

  // Safety: if the user blasts past, ensure final values are set.
  ScrollTrigger.create({
    trigger: pin,
    start: 'top top',
    onLeave: () => stats.forEach((s) => playStat(s, 1)),
    onLeaveBack: () => stats.forEach((s) => playStat(s, 0)),
  });
}

/* Set numbers to their final value (tier 0 / reduced motion). */
function setStatsFinal(root) {
  root.querySelectorAll('.stat__num').forEach((num) => {
    const target = parseFloat(num.dataset.target) || 0;
    num.textContent = target.toLocaleString('en-US');
  });
}
