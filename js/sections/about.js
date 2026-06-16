/* ============================================================
   js/sections/about.js — About section enhancements.
   init(ctx): icon stroke-draw, cursor spotlight, billboard
   power-on, skill row-wave stagger. All tier/reduced guarded.
   Animates transform/opacity/clip-path/stroke only.
   ============================================================ */

import { EASE, DUR, STAGGER } from '../motion/tokens.js';

export function init(ctx) {
  // Markup is already visible (reveal.js + global tier-0/reduced reset).
  // Enhance only on tier >= 1 with motion allowed.
  if (!ctx || ctx.tier === 0 || ctx.reduced) return;

  const { gsap, ScrollTrigger } = ctx;
  const root = document.querySelector('.s-about');
  if (!root) return;

  /* ---- 1. Why-Me icon stroke-draw on reveal ---------------- */
  const tiles = gsap.utils.toArray('.s-about .whyme-tile');
  tiles.forEach((tile) => {
    const icon = tile.querySelector('.whyme-svg');
    if (!icon) return;
    const strokes = icon.querySelectorAll('path, line, polyline, circle, rect');
    if (!strokes.length) return;

    strokes.forEach((s) => {
      let len = 0;
      try { len = s.getTotalLength ? s.getTotalLength() : 0; } catch (_) { len = 0; }
      if (!len || !isFinite(len)) len = 48; // fallback for shapes without getTotalLength
      gsap.set(s, { strokeDasharray: len, strokeDashoffset: len });
    });

    ScrollTrigger.create({
      trigger: tile,
      start: 'top 85%',
      once: true,
      onEnter: () => {
        gsap.to(strokes, {
          strokeDashoffset: 0,
          duration: DUR.slow,
          ease: EASE.out,
          stagger: STAGGER.tight,
        });
      },
    });
  });

  /* ---- 2. Cursor spotlight (CSS --mx/--my) ----------------- */
  tiles.forEach((tile) => {
    const onMove = (e) => {
      const r = tile.getBoundingClientRect();
      const mx = ((e.clientX - r.left) / r.width) * 100;
      const my = ((e.clientY - r.top) / r.height) * 100;
      tile.style.setProperty('--mx', mx + '%');
      tile.style.setProperty('--my', my + '%');
    };
    tile.addEventListener('pointermove', onMove);
  });

  /* ---- 3. Times Square billboard power-on sweep ------------ */
  const billboard = root.querySelector('.hl-card__media--billboard .hl-card__img');
  if (billboard) {
    gsap.set(billboard, { clipPath: 'inset(0 100% 0 0)', filter: 'grayscale(1) brightness(0.4)' });
    ScrollTrigger.create({
      trigger: billboard,
      start: 'top 82%',
      once: true,
      onEnter: () => {
        const tl = gsap.timeline();
        tl.to(billboard, {
          clipPath: 'inset(0 0% 0 0)',
          duration: 0.7,
          ease: EASE.out,
        }).to(billboard, {
          // flicker power-on toward its resting (CSS-controlled) duotone
          filter: 'grayscale(1) contrast(1.04) brightness(0.92)',
          duration: 0.5,
          ease: EASE.out,
          onComplete: () => { billboard.style.filter = ''; }, // hand back to CSS hover
        }, '-=0.15');
      },
    });
  }

  /* ---- 4. Skills row-wave stagger -------------------------- */
  const chips = gsap.utils.toArray('.s-about .skill-chip');
  if (chips.length) {
    gsap.set(chips, { opacity: 0, y: 16 });
    ScrollTrigger.create({
      trigger: '.s-about .skill-row',
      start: 'top 88%',
      once: true,
      onEnter: () => {
        gsap.to(chips, {
          opacity: 1,
          y: 0,
          duration: DUR.base,
          ease: EASE.out,
          stagger: { each: STAGGER.tight, from: 'start' },
        });
      },
    });
  }
}
