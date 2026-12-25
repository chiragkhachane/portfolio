/* ============================================================
   js/sections/about.js — About section motion.

   KEY HIGHLIGHTS = a SCRUBBED BENTO GALLERY (ref demo:
   scrubbed-bento-gallery). The tiles enter on a single scrub-linked
   timeline: they rise + scale + de-skew, staggered, while the media
   inside each tile parallaxes at a different rate. The billboard
   photo runs one clip-sweep "power-on" as it enters.
   Everything is scrub-linked (buttery, never twitchy).

   Plus a smooth row-wave reveal for the Stack chips.

   All tier/reduced guarded. Animates only transform / opacity /
   clip-path / filter / stroke.
   ============================================================ */

import * as flow from '../motion/flow.js';
import { EASE } from '../motion/tokens.js';

export function init(ctx) {
  // Markup is already visible (reveal.js + global tier-0/reduced reset).
  if (!ctx || flow.lowMotion(ctx)) return;

  const { gsap, ScrollTrigger } = ctx;
  const root = document.querySelector('.s-about');
  if (!root) return;

  /* ---- 1. SCRUBBED BENTO GALLERY -------------------------- */
  const grid = root.querySelector('.hl-grid');
  const cards = grid ? gsap.utils.toArray('.hl-card', grid) : [];

  if (grid && cards.length) {
    // The .hl-card elements may carry data-reveal; the bento timeline
    // owns their entrance, so neutralize any reveal pre-hide and take
    // control here. Clear so reveal.js doesn't fight us.
    cards.forEach((c) => c.removeAttribute('data-reveal'));
    gsap.set(cards, { clearProps: 'opacity,transform' });

    // Resting state for each tile, set just before the scrub plays in.
    gsap.set(cards, {
      opacity: 0,
      yPercent: 14,
      scale: 0.92,
      transformOrigin: '50% 100%',
      force3D: true,
    });

    // One scrub-linked timeline drives the whole grid. start/end give
    // the choreography room to play out smoothly across the scroll.
    const tl = flow.scrubTimeline(grid, {
      start: 'top 88%',
      end: 'top 42%',
      scrub: flow.SCRUB,
      ctx,
    });

    if (tl) {
      // Staggered, choreographed rise. Center (billboard) leads, the
      // two founder tiles settle in around it. ease 'none' because the
      // scrollbar itself supplies the easing via the scrub lag.
      cards.forEach((card, i) => {
        const isBillboard = card.classList.contains('hl-card--billboard');
        // billboard starts slightly earlier and travels a touch less
        const at = isBillboard ? 0 : 0.12 + i * 0.06;
        tl.to(card, {
          opacity: 1,
          yPercent: 0,
          scale: 1,
          duration: 0.6,
        }, at);
      });
    }

    // Per-tile media parallax: the image drifts inside its frame at a
    // gentler rate than the page, layering depth. Scrub-linked.
    cards.forEach((card) => {
      const img = card.querySelector('.hl-card__img');
      if (!img) return;
      const isBillboard = card.classList.contains('hl-card--billboard');
      // logo tiles are object-fit:contain — keep their drift tiny so the
      // mark never clips out of its padded plate.
      const drift = isBillboard ? 8 : 4;
      gsap.fromTo(img,
        { yPercent: -drift },
        {
          yPercent: drift,
          ease: 'none',
          force3D: true,
          scrollTrigger: {
            trigger: card,
            start: 'top bottom',
            end: 'bottom top',
            scrub: flow.SCRUB,
            invalidateOnRefresh: true,
          },
        });
    });

    // Billboard "power-on": one clip-sweep as the photo enters. One-shot, not
    // scrubbed, so stopping mid-scroll can never leave a half-black frame.
    const billboard = grid.querySelector('.hl-card__media--billboard .hl-card__img');
    if (billboard) {
      gsap.fromTo(billboard, { clipPath: 'inset(0 100% 0 0)' }, {
        clipPath: 'inset(0 0% 0 0)',
        duration: 1.1,
        ease: flow.EASE.flow,
        scrollTrigger: { trigger: billboard, start: 'top 92%', once: true },
      });
    }
  }

  /* ---- 2. About body parallax (subtle, layered) ----------- */
  const aboutText = root.querySelector('.about-body__text');
  if (aboutText) {
    flow.parallax(aboutText, { from: 6, to: -6, ctx });
  }

  /* ---- 3. Stack: smooth one-shot row-wave reveal ----------
     One-shot (not scrubbed) so the wall always resolves to its
     legible end state regardless of scroll speed or list height.
     Long ease + grid-aware stagger gives the gentle row-wave feel
     without the twitch of a scrub on a tall multi-row block. */
  const row = root.querySelector('.skill-row');
  const chips = row ? gsap.utils.toArray('.skill-chip', row) : [];
  if (chips.length) {
    gsap.set(chips, { opacity: 0, yPercent: 36, scale: 0.96, force3D: true });
    ScrollTrigger.create({
      trigger: row,
      start: 'top 88%',
      once: true,
      onEnter: () => {
        gsap.to(chips, {
          opacity: 1,
          yPercent: 0,
          scale: 1,
          duration: 0.9,
          ease: EASE.out,
          stagger: { each: 0.05, from: 'start', grid: 'auto' },
        });
      },
    });
  }
}
