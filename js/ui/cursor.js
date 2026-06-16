/* ============================================================
   ui/cursor.js — custom "instrument pointer": ring + dot.
   mix-blend-difference, gsap.quickTo follow. Tier 1 ONLY
   (hidden on coarse pointer / tier 0 / tier 2). Elements:
   .cursor-ring + .cursor-dot exist in index.html.
   ============================================================ */

import { gsap } from 'gsap';

let _bound = false;

/**
 * initCursor(tier) — enable custom cursor on tier 1 with a fine pointer.
 */
export function initCursor(tier) {
  const ring = document.querySelector('.cursor-ring');
  const dot = document.querySelector('.cursor-dot');
  if (!ring || !dot) return;

  const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  if (tier !== 1 || !fine) {
    document.documentElement.removeAttribute('data-cursor');
    return;
  }
  if (_bound) return;
  _bound = true;

  document.documentElement.setAttribute('data-cursor', 'on');

  const ringX = gsap.quickTo(ring, 'x', { duration: 0.4, ease: 'power3' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.4, ease: 'power3' });
  const dotX = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power3' });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power3' });

  window.addEventListener('pointermove', (e) => {
    ringX(e.clientX); ringY(e.clientY);
    dotX(e.clientX); dotY(e.clientY);
  }, { passive: true });

  // Grow the ring over interactive / [data-cursor] targets.
  const interactive = 'a, button, [data-cursor], [data-magnetic], input, textarea, select, summary';
  document.addEventListener('pointerover', (e) => {
    if (e.target.closest && e.target.closest(interactive)) {
      gsap.to(ring, { scale: 1.8, duration: 0.25, ease: 'power3' });
    }
  });
  document.addEventListener('pointerout', (e) => {
    if (e.target.closest && e.target.closest(interactive)) {
      gsap.to(ring, { scale: 1, duration: 0.25, ease: 'power3' });
    }
  });

  // Hide when leaving the window.
  document.addEventListener('mouseleave', () => {
    gsap.to([ring, dot], { opacity: 0, duration: 0.2 });
  });
  document.addEventListener('mouseenter', () => {
    gsap.to([ring, dot], { opacity: 1, duration: 0.2 });
  });
}
