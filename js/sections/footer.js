/* ============================================================
   footer.js  ::  oversized wordmark line-rise on reveal + sticky
   mobile hire bar toggle.

   The wordmark rises out of its clip box on enter; on tier >= 1 each
   word is split into per-letter spans for a kinetic stagger (with a
   whole-line fallback if splitting is unavailable). The hire bar
   appears once the hero is scrolled past and hides near contact.
   Tier / reduced guarded; transform/opacity only.
   ============================================================ */

import { STAGGER } from '../motion/tokens.js';
import * as flow from '../motion/flow.js';

export function init(ctx) {
  const gsap          = ctx && ctx.gsap;
  const ScrollTrigger = ctx && ctx.ScrollTrigger;
  const tier          = ctx ? ctx.tier : 0;
  const reduced       = ctx ? ctx.reduced : false;
  const motion        = tier !== 0 && !reduced && !!gsap;

  initHireBar();

  if (!motion) return;

  const footer = document.querySelector('.s-footer');
  if (!footer) return;

  const lineInners = Array.from(footer.querySelectorAll('.s-footer__line > span'));
  if (!lineInners.length) return;

  // Try a per-letter split for a kinetic rise; fall back to whole lines.
  let targets = [];
  let perLetter = true;
  lineInners.forEach((inner) => {
    const text = inner.textContent;
    if (!text) { perLetter = false; return; }
    inner.textContent = '';
    const letters = [];
    for (const ch of text) {
      const span = document.createElement('span');
      span.style.display = 'inline-block';
      span.style.willChange = 'transform';
      span.textContent = ch;
      inner.appendChild(span);
      letters.push(span);
    }
    targets.push(...letters);
  });

  if (!perLetter || !targets.length) {
    // restore + use the line spans directly
    targets = lineInners;
  }

  gsap.set(targets, { yPercent: 115 });

  ScrollTrigger.create({
    trigger: footer,
    start: 'top 85%',
    once: true,
    onEnter: () => {
      // Long flow-eased rise so the wordmark glides up out of its clip box
      // rather than popping. Per-letter cascade reads as one smooth wave.
      gsap.to(targets, {
        yPercent: 0,
        duration: 1.3,
        ease: flow.EASE.flow,
        stagger: perLetter ? STAGGER.tight : STAGGER.base,
      });
    },
  });

  // Gentle layered parallax on the tagline against the wordmark for depth.
  flow.parallax(footer.querySelector('.s-footer__tagline'),
    { from: 8, to: -6, start: 'top bottom', end: 'bottom bottom', ctx });
}

/* ============================================================
   Shown between the hero and the contact section. inert (not just off-screen)
   while hidden, so its link can't be tabbed to.
   ============================================================ */
function initHireBar() {
  const bar = document.querySelector('[data-hirebar]');
  const hero = document.getElementById('home');
  const contact = document.getElementById('contact');
  if (!bar || !hero || !contact) return;

  let raf = 0;
  const update = () => {
    raf = 0;
    const show = hero.getBoundingClientRect().bottom < 60
      && contact.getBoundingClientRect().top > window.innerHeight * 0.8;
    bar.classList.toggle('is-visible', show);
    bar.inert = !show;
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  update();
}
