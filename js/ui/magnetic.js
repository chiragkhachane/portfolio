/* ============================================================
   ui/magnetic.js — magnetic attraction for [data-magnetic].
   Element drifts toward the pointer within its bounds, snaps back
   on leave. Tier 1 + fine pointer only. Animates transform only.
   Optional [data-magnetic-strength="0.4"] per element.
   ============================================================ */

import { gsap } from '../lib/gsap.js';

let _bound = false;

/**
 * initMagnetic(tier) — bind all current [data-magnetic] targets.
 */
export function initMagnetic(tier) {
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  if (tier !== 1 || !fine) return;
  if (_bound) return;
  _bound = true;

  const targets = gsap.utils.toArray('[data-magnetic]');
  targets.forEach((el) => bind(el));
}

function bind(el) {
  const strength = parseFloat(el.getAttribute('data-magnetic-strength')) || 0.35;
  const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'elastic.out(1,0.4)' });
  const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'elastic.out(1,0.4)' });

  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    const relX = e.clientX - (r.left + r.width / 2);
    const relY = e.clientY - (r.top + r.height / 2);
    xTo(relX * strength);
    yTo(relY * strength);
  });

  el.addEventListener('pointerleave', () => {
    xTo(0);
    yTo(0);
  });
}
