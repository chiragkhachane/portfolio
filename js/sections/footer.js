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

  initHireBar(ScrollTrigger);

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

/* ============================================================ */
function initHireBar(ScrollTrigger) {
  const bar = document.querySelector('[data-hirebar]');
  if (!bar) return;

  bar.hidden = false;

  const show = () => { bar.classList.add('is-visible'); bar.setAttribute('aria-hidden', 'false'); };
  const hide = () => { bar.classList.remove('is-visible'); bar.setAttribute('aria-hidden', 'true'); };

  const hero    = document.getElementById('home');
  const contact = document.getElementById('contact');

  if (ScrollTrigger && hero) {
    ScrollTrigger.create({
      trigger: hero,
      start: 'bottom top+=60',
      onEnter: show,
      onLeaveBack: hide,
    });
    if (contact) {
      ScrollTrigger.create({
        trigger: contact,
        start: 'top 80%',
        onEnter: hide,
        onLeaveBack: show,
      });
    }
  } else {
    const onScroll = () => {
      const y = window.scrollY || window.pageYOffset || 0;
      const vh = window.innerHeight || 800;
      const contactTop = contact ? contact.getBoundingClientRect().top : Infinity;
      if (y > vh * 0.8 && contactTop > vh * 0.8) show();
      else hide();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
}
