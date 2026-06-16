/* ============================================================
   js/sections/about.js — About section enhancements.
   init(ctx): why-me index injection + icon stroke-draw, Times
   Square billboard power-on clip-sweep, and a kinetic stack
   row-wave reveal. All tier/reduced guarded. Animates only
   transform / opacity / clip-path / stroke.
   ============================================================ */

import { EASE, DUR, STAGGER } from '../motion/tokens.js';

export function init(ctx) {
  // Markup is already visible (reveal.js + global tier-0/reduced reset).
  // Enhance only on tier >= 1 with motion allowed.
  if (!ctx || ctx.tier === 0 || ctx.reduced) return;

  const { gsap, ScrollTrigger } = ctx;
  const root = document.querySelector('.s-about');
  if (!root) return;

  /* ---- 1. Why-Me: inject index numerals + stroke-draw icons ---- */
  const tiles = gsap.utils.toArray('.s-about .whyme-tile');
  tiles.forEach((tile, i) => {
    // Inject the editorial index number if not already present.
    if (!tile.querySelector('.whyme-tile__index')) {
      const idx = document.createElement('span');
      idx.className = 'whyme-tile__index';
      idx.setAttribute('aria-hidden', 'true');
      idx.textContent = String(i + 1).padStart(2, '0');
      tile.insertBefore(idx, tile.firstChild);
    }

    const icon = tile.querySelector('.whyme-svg');
    if (!icon) return;
    const strokes = icon.querySelectorAll('path, line, polyline, circle, rect');
    if (!strokes.length) return;

    strokes.forEach((s) => {
      let len = 0;
      try { len = s.getTotalLength ? s.getTotalLength() : 0; } catch (_) { len = 0; }
      if (!len || !isFinite(len)) len = 48; // fallback for shapes w/o getTotalLength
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

  /* ---- 2. Times Square billboard power-on sweep ------------ */
  const billboard = root.querySelector('.hl-card__media--billboard .hl-card__img');
  if (billboard) {
    gsap.set(billboard, {
      clipPath: 'inset(0 100% 0 0)',
      filter: 'grayscale(1) brightness(0.35)',
    });
    ScrollTrigger.create({
      trigger: billboard,
      start: 'top 82%',
      once: true,
      onEnter: () => {
        const tl = gsap.timeline();
        tl.to(billboard, {
          clipPath: 'inset(0 0% 0 0)',
          duration: 0.75,
          ease: EASE.out,
        }).to(billboard, {
          // settle toward its resting (CSS-controlled) duotone, then
          // hand the filter back to CSS so hover full-color works.
          filter: 'grayscale(1) contrast(1.05) brightness(0.78)',
          duration: 0.5,
          ease: EASE.out,
          onComplete: () => { billboard.style.filter = ''; },
        }, '-=0.15');
      },
    });
  }

  /* ---- 3. Key Highlights tiles ----------------------------- */
  // The .hl-card elements carry data-reveal="up"; reveal.js owns their
  // entrance (opacity/y). Do NOT double-animate them here. The billboard
  // image clip-sweep (above) targets the <img>, not the [data-reveal]
  // card, so the two never collide.

  /* ---- 4. Kinetic Stack: row-wave reveal ------------------- */
  const chips = gsap.utils.toArray('.s-about .skill-chip');
  if (chips.length) {
    gsap.set(chips, { opacity: 0, y: 18, scale: 0.96 });
    ScrollTrigger.create({
      trigger: '.s-about .skill-row',
      start: 'top 88%',
      once: true,
      onEnter: () => {
        gsap.to(chips, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: DUR.base,
          ease: EASE.out,
          stagger: { each: STAGGER.tight, from: 'start' },
        });
      },
    });
  }
}
