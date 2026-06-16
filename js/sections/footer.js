/* ============================================================
   footer.js — serif wordmark line-rise on reveal + sticky mobile
   hire bar toggle. The hire bar is shown once the user has scrolled
   past the hero and hidden again near the contact/footer. Tier/
   reduced guarded; transform/opacity only.
   ============================================================ */

import { EASE, DUR, STAGGER } from '../motion/tokens.js';

export function init(ctx) {
  const gsap = ctx && ctx.gsap;
  const ScrollTrigger = ctx && ctx.ScrollTrigger;
  const tier = ctx ? ctx.tier : 0;
  const reduced = ctx ? ctx.reduced : false;
  const motion = tier !== 0 && !reduced && !!gsap;

  initHireBar(ScrollTrigger);

  if (!motion) return;

  /* ---- Wordmark line-rise --------------------------------- */
  const footer = document.querySelector('.s-footer');
  if (footer) {
    const lines = footer.querySelectorAll('.s-footer__line > span');
    if (lines.length) {
      gsap.set(lines, { yPercent: 110 });
      ScrollTrigger.create({
        trigger: footer,
        start: 'top 85%',
        once: true,
        onEnter: () => {
          gsap.to(lines, {
            yPercent: 0,
            duration: DUR.slow,
            ease: EASE.out,
            stagger: STAGGER.base,
          });
        },
      });
    }
  }
}

/* ============================================================ */
function initHireBar(ScrollTrigger) {
  const bar = document.querySelector('[data-hirebar]');
  if (!bar) return;

  // Make the bar available to the layout (CSS handles transform-in).
  bar.hidden = false;

  const show = () => { bar.classList.add('is-visible'); bar.setAttribute('aria-hidden', 'false'); };
  const hide = () => { bar.classList.remove('is-visible'); bar.setAttribute('aria-hidden', 'true'); };

  const hero = document.getElementById('home');
  const contact = document.getElementById('contact');

  if (ScrollTrigger && hero) {
    // Visible after the hero scrolls out of view.
    ScrollTrigger.create({
      trigger: hero,
      start: 'bottom top+=60',
      onEnter: show,
      onLeaveBack: hide,
    });
    // Hide again once the contact section is on screen (CTA redundant there).
    if (contact) {
      ScrollTrigger.create({
        trigger: contact,
        start: 'top 80%',
        onEnter: hide,
        onLeaveBack: show,
      });
    }
  } else {
    // Tier 0 / no ScrollTrigger: simple scroll-position fallback.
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
