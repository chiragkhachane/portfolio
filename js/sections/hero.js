/* ============================================================
   hero.js — Swiss hero entrance.
   One orchestrated page-load reveal + a restrained scroll parallax.
   No WebGL, no scramble, no trace. Tier/reduced-motion guarded.
   Content is visible by default; we only translate it in, so a missed
   animation never ships a blank hero.
   ============================================================ */

export function init(ctx) {
  const root = document.querySelector('.s-hero');
  if (!root) return;

  const g = ctx && ctx.gsap;
  const ST = ctx && ctx.ScrollTrigger;
  const reduced = !ctx || ctx.tier === 0 || ctx.reduced;

  const meta = root.querySelector('.s-hero__meta');
  const headline = root.querySelector('.s-hero__headline');
  const lines = root.querySelectorAll('.s-hero__line');
  const photo = root.querySelector('.s-hero__photo');
  const photoImg = root.querySelector('.s-hero__photo-img');
  const intro = root.querySelector('.s-hero__intro');
  const scroll = root.querySelector('.s-hero__scroll');

  if (reduced || !g) return;

  if (headline) headline.style.overflow = 'hidden';

  const tl = g.timeline({ defaults: { ease: 'expo.out' }, delay: 0.15 });

  if (meta) tl.from(meta, { y: 16, autoAlpha: 0, duration: 0.7 }, 0);
  if (lines.length) tl.from(lines, { yPercent: 110, duration: 1.0, stagger: 0.08 }, 0.1);
  if (photo) {
    tl.from(photo, { clipPath: 'inset(0 0 100% 0)', duration: 1.0 }, 0.25);
    if (photoImg) tl.from(photoImg, { scale: 1.12, duration: 1.4 }, 0.25);
  }
  if (intro) tl.from(intro.children, { y: 20, autoAlpha: 0, duration: 0.7, stagger: 0.1 }, 0.5);
  if (scroll) tl.from(scroll, { autoAlpha: 0, duration: 0.6 }, 0.8);

  tl.add(() => { if (headline) headline.style.overflow = 'visible'; });

  if (ST && ctx.tier >= 1 && photo) {
    g.to(photo, {
      yPercent: -8,
      ease: 'none',
      scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: 0.6 },
    });
  }
}

export default { init };
