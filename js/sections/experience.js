/* ============================================================
   sections/experience.js — cinematic timeline.
   A lime progress filament draws via stroke-dashoffset synced to
   scroll. As the draw-head passes each node it ignites (back.out
   ping) and its card slides in. Current nodes get a slow infinite
   CSS ping once lit.

   Tier 0 / reduced-motion: spine pre-drawn, all nodes lit, cards
   visible (CSS only paints hidden states when [data-exp-anim] is
   present, which JS only sets on motion-capable tiers).
   ============================================================ */

import { EASE, DUR } from '../motion/tokens.js';

export function init(ctx) {
  const { gsap, ScrollTrigger } = ctx;

  const root = document.querySelector('.s-exp');
  if (!root) return;

  const timeline = root.querySelector('[data-exp-timeline]');
  const filament = root.querySelector('[data-exp-filament]');
  const track = root.querySelector('[data-exp-track]');
  const spine = root.querySelector('[data-exp-spine]');
  const rows = Array.from(root.querySelectorAll('[data-exp-row]'));
  const nodes = rows.map((r) => r.querySelector('[data-exp-node]'));
  if (!timeline || !filament || rows.length === 0) return;

  // ---- Tier 0 / reduced motion: everything lit + visible, no scrub. ----
  if (ctx.tier === 0 || ctx.reduced) {
    lightAll(nodes);
    return;
  }

  // Compute spine geometry from real layout. The viewBox height is
  // normalized to the SVG's pixel height via vector-effect, so we
  // drive draw with a fixed dash length tied to that geometry.
  let drawLen = 0;

  const sizeSpine = () => {
    const h = timeline.offsetHeight;
    if (h <= 0) return;
    // Make the path span the measured height in viewBox units.
    const d = `M2,0 L2,${h}`;
    track.setAttribute('d', d);
    filament.setAttribute('d', d);
    spine.setAttribute('viewBox', `0 0 4 ${h}`);
    drawLen = filament.getTotalLength();
    filament.style.strokeDasharray = `${drawLen}`;
    // current offset preserved by progress setter below
  };

  // Each node's center as a fraction (0..1) of timeline height, used
  // to decide ignition as the draw-head passes.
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

  const igniteNode = (i) => {
    const n = nodes[i];
    if (!n || n.classList.contains('is-lit')) return;
    n.classList.add('is-lit');
    gsap.fromTo(
      n,
      { scale: 0.4 },
      { scale: 1, duration: DUR.base * 1.4, ease: 'back.out(3)', overwrite: true }
    );
  };

  const setProgress = (p) => {
    // p: 0..1 draw progress of the filament
    filament.style.strokeDashoffset = `${drawLen * (1 - p)}`;
    for (let i = 0; i < fractions.length; i++) {
      if (p >= fractions[i] - 0.002) igniteNode(i);
    }
  };

  // Mark animatable so CSS applies pre-reveal hidden card states.
  timeline.setAttribute('data-exp-anim', '');

  // Reveal each card when its row enters the viewport (slide + fade).
  rows.forEach((row) => {
    const card = row.querySelector('.exp-card');
    if (!card) return;
    gsap.to(card, {
      opacity: 1,
      x: 0,
      y: 0,
      duration: DUR.slow,
      ease: EASE.out,
      scrollTrigger: {
        trigger: row,
        start: 'top 82%',
        once: true,
      },
    });
  });

  // Spine draw + node ignition, scrubbed across the whole timeline.
  // Desktop (tier 1): pinless scrub tied to the timeline's scroll
  // span. Mobile (tier 2): same plain scrub (cheaper, no pin).
  const st = ScrollTrigger.create({
    trigger: timeline,
    start: 'top 75%',
    end: 'bottom 60%',
    scrub: ctx.tier === 2 ? true : 0.6,
    onRefresh: () => {
      sizeSpine();
      fractions = nodeFractions();
    },
    onUpdate: (self) => setProgress(self.progress),
  });

  // Initialize geometry now; ScrollTrigger.onRefresh re-runs after
  // fonts/images settle (main.js refreshes centrally).
  sizeSpine();
  fractions = nodeFractions();
  setProgress(0);

  // If layout shifts from late images, nudge a refresh.
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => ScrollTrigger.refresh());
    ro.observe(timeline);
  }

  return st;
}

function lightAll(nodes) {
  nodes.forEach((n) => n && n.classList.add('is-lit'));
}
