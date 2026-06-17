/* ============================================================
   sections/experience.js — calm, flowing timeline.

   A signal-red filament DRAWS down the spine, scrub-linked to scroll
   with a long lag (buttery, never snappy). As the draw-head reaches
   each node it ignites GENTLY (a soft CSS glow fade, no scale pop, no
   flash). Cards reveal with a long-eased slide + fade and carry a
   subtle layered parallax drift. Current roles keep a slow CSS ping.

   Motion conventions (the GSAP-demo north star): scrub everything
   that tracks scroll (numeric scrub, not `true`), long eases, gentle
   parallax, nothing twitchy or distracting.

   Tier 0 / reduced-motion: spine pre-drawn (full), all nodes lit,
   cards visible. CSS only paints hidden states when [data-exp-anim]
   is present, which JS only sets on motion-capable tiers.
   ============================================================ */

import * as flow from '../motion/flow.js';

export function init(ctx) {
  const { gsap } = ctx;

  const root = document.querySelector('.s-exp');
  if (!root) return;

  const timeline = root.querySelector('[data-exp-timeline]');
  const filament = root.querySelector('[data-exp-filament]');
  const track = root.querySelector('[data-exp-track]');
  const spine = root.querySelector('[data-exp-spine]');
  const rows = Array.from(root.querySelectorAll('[data-exp-row]'));
  const nodes = rows.map((r) => r.querySelector('[data-exp-node]'));
  if (!timeline || !filament || rows.length === 0) return;

  // ---- Tier 0 / reduced motion: spine fully drawn, all nodes lit. ----
  if (flow.lowMotion(ctx)) {
    lightAll(nodes);
    return;
  }

  // ---- Spine geometry, recomputed on every refresh. ----
  let drawLen = 0;

  const sizeSpine = () => {
    const h = timeline.offsetHeight;
    if (h <= 0) return;
    const d = `M2,0 L2,${h}`;
    track.setAttribute('d', d);
    filament.setAttribute('d', d);
    spine.setAttribute('viewBox', `0 0 4 ${h}`);
    drawLen = filament.getTotalLength();
    filament.style.strokeDasharray = `${drawLen}`;
  };

  // Each node center as a fraction (0..1) of timeline height — used to
  // decide when the draw-head has reached it.
  const nodeFractions = () => {
    const top = timeline.getBoundingClientRect().top + window.scrollY;
    const h = timeline.offsetHeight || 1;
    return nodes.map((n) => {
      if (!n) return 1;
      const r = n.getBoundingClientRect();
      const center = r.top + window.scrollY - top + r.height / 2;
      return Math.min(1, Math.max(0, center / h));
    });
  };

  let fractions = [];

  // Gentle ignition: just toggle the lit class. The 0.7s/0.9s CSS
  // transitions do the soft glow fade. No GSAP scale pop, no flash.
  const igniteNode = (i, lit) => {
    const n = nodes[i];
    if (!n) return;
    if (lit) n.classList.add('is-lit');
    else n.classList.remove('is-lit');
  };

  // Draw progress 0..1 -> dashoffset + node ignition (reversible so a
  // scrub-up gently un-lights nodes, keeping the head and content in sync).
  const setProgress = (p) => {
    filament.style.strokeDashoffset = `${drawLen * (1 - p)}`;
    for (let i = 0; i < fractions.length; i++) {
      igniteNode(i, p >= fractions[i] - 0.01);
    }
  };

  // Mark animatable so CSS applies the pre-reveal hidden card states.
  timeline.setAttribute('data-exp-anim', '');

  // ---- Cards: calm long-eased slide + fade, one-shot on enter. ----
  // The slide offset is set in JS (gsap.from) on the x/y channel; the
  // scrub parallax below uses yPercent — distinct transform channels,
  // so they compose without fighting. Desktop slides in from its side;
  // mobile rises.
  const isMobile = window.matchMedia('(max-width: 900px)').matches;
  rows.forEach((row) => {
    const card = row.querySelector('.exp-card');
    if (!card) return;

    const fromVars = isMobile
      ? { opacity: 0, y: 28 }
      : { opacity: 0, x: row.classList.contains('exp-row--right') ? 32 : -32 };

    // fromTo (not from): CSS pre-paints opacity:0, so the resting END
    // state must be set explicitly or GSAP would animate 0 -> 0.
    gsap.fromTo(card, fromVars, {
      opacity: 1,
      x: 0,
      y: 0,
      duration: 1.3,
      ease: flow.EASE.flow,
      scrollTrigger: { trigger: row, start: 'top 86%', once: true },
    });

    // Subtle layered parallax — small, scrub-linked drift (separate channel).
    flow.parallax(card, {
      from: 5,
      to: -5,
      start: 'top bottom',
      end: 'bottom top',
      ctx,
    });
  });

  // ---- Spine draw + node ignition, scrubbed across the timeline. ----
  // Numeric scrub on BOTH tiers (never `true`) so the head lags the
  // scrollbar and feels buttery rather than locked to the wheel.
  const scrub = ctx.tier === 2 ? 0.8 : flow.SCRUB;

  const st = ctx.ScrollTrigger.create({
    trigger: timeline,
    start: 'top 72%',
    end: 'bottom 62%',
    scrub,
    invalidateOnRefresh: true,
    onRefresh: () => {
      sizeSpine();
      fractions = nodeFractions();
    },
    onUpdate: (self) => setProgress(self.progress),
  });

  // Initialize now; main.js refreshes ScrollTrigger after fonts/images.
  sizeSpine();
  fractions = nodeFractions();
  setProgress(0);

  // Late-loading logos can shift layout — nudge a refresh (debounced).
  if (typeof ResizeObserver !== 'undefined') {
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => ctx.ScrollTrigger.refresh());
    });
    ro.observe(timeline);
  }

  return st;
}

function lightAll(nodes) {
  nodes.forEach((n) => n && n.classList.add('is-lit'));
}
