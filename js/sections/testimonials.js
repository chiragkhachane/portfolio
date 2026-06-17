/* ============================================================
   testimonials.js  ::  "In their words" pull-quote stage.

   Desktop (tier >= 1): a pinned crossfade stage. Scroll progress
   drives the active voice; each quote reveals LINE BY LINE with a
   masked rise (SplitText lines + clip mask), long-eased and gentle.
   Splitting by LINES (not raw words/chars) keeps every space intact,
   so quotes never collapse to "thereportingaroundit". A running index
   numeral (01 / 03) updates with the active quote. Dot pager + keyboard.
   Tier 0 / reduced / mobile: native scroll-snap carousel (markup is
   already visible); dots scroll the target into view.

   Animates transform/opacity only. No layout thrash.
   ============================================================ */

import { SplitText } from 'gsap/SplitText';
import * as flow from '../motion/flow.js';

export function init(ctx) {
  const root = document.querySelector('.s-testimonials');
  if (!root) return;

  const stage  = root.querySelector('[data-tm-stage]');
  const track  = root.querySelector('[data-tm-track]');
  const quotes = Array.from(root.querySelectorAll('[data-tm-quote]'));
  const dots   = Array.from(root.querySelectorAll('[data-tm-dot]'));
  if (!stage || !track || !quotes.length) return;

  const n = quotes.length;
  const pad2 = (v) => String(v).padStart(2, '0');

  /* ---- Avatar fallback: monogram if remote img 404s ----------- */
  root.querySelectorAll('.tm-quote__avatar img').forEach((img) => {
    const onErr = () => {
      const wrap = img.parentElement;
      if (!wrap) return;
      const name = (img.getAttribute('alt') || '?').trim();
      const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
      img.remove();
      wrap.classList.add('is-fallback');
      wrap.textContent = initials;
    };
    if (img.complete && img.naturalWidth === 0) onErr();
    else img.addEventListener('error', onErr, { once: true });
  });

  /* ---- Running index numeral (decorative, aria-hidden) -------- */
  let indexEl = stage.querySelector('.s-testimonials__index');
  if (!indexEl) {
    indexEl = document.createElement('span');
    indexEl.className = 's-testimonials__index';
    indexEl.setAttribute('aria-hidden', 'true');
    stage.insertBefore(indexEl, track);
  }
  const setIndex = (idx) => {
    indexEl.innerHTML = `<b>${pad2(idx + 1)}</b> / ${pad2(n)}`;
  };
  setIndex(0);

  /* ---- Shared active-state setter (dots + quotes + index) ----- */
  const setActiveState = (idx) => {
    quotes.forEach((q, i) => q.classList.toggle('is-active', i === idx));
    dots.forEach((d, i) => {
      const on = i === idx;
      d.classList.toggle('is-active', on);
      d.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    setIndex(idx);
  };

  /* ============================================================
     TIER 0 / reduced / no-GSAP: native scroll-snap carousel.
     Markup is already visible; just wire dots + scroll-spy.
     ============================================================ */
  if (flow.lowMotion(ctx) || !ctx.gsap || !ctx.ScrollTrigger) {
    indexEl.style.display = 'none';
    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const target = quotes[i];
        if (target) target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        setActiveState(i);
      });
    });
    let raf = 0;
    track.addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const center = track.scrollLeft + track.clientWidth / 2;
        let nearest = 0, best = Infinity;
        quotes.forEach((q, i) => {
          const c = q.offsetLeft + q.offsetWidth / 2;
          const d = Math.abs(c - center);
          if (d < best) { best = d; nearest = i; }
        });
        setActiveState(nearest);
      });
    }, { passive: true });
    return;
  }

  /* ============================================================
     TIER >= 1: pinned crossfade stage, scroll-driven index, and a
     masked LINE-BY-LINE reveal of the active quote (spaces intact).
     ============================================================ */
  const { gsap, ScrollTrigger } = ctx;
  const mm = gsap.matchMedia();

  mm.add('(min-width: 761px)', () => {
    // Stacked editorial quotes. Visible BY DEFAULT (CSS); each gently rises in
    // on scroll-enter via an `.is-in` class. No pin, no word-split — whole
    // quotes keep their spaces intact and a section never ships blank even if
    // a trigger fails to fire. Reliable on every device.
    indexEl.style.display = 'none';
    root.setAttribute('data-reveal-ready', '');

    const sts = quotes.map((q, i) =>
      ScrollTrigger.create({
        trigger: q,
        start: 'top 82%',
        once: true,
        onEnter: () => { q.classList.add('is-in'); setActiveState(i); },
      })
    );
    // Anything already on-screen at load reveals immediately (no wait).
    quotes.forEach((q) => {
      if (q.getBoundingClientRect().top < window.innerHeight * 0.92) q.classList.add('is-in');
    });

    // Dots jump to a quote.
    const dotHandlers = dots.map((dot, i) => {
      const handler = () => {
        const t = quotes[i];
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setActiveState(i);
      };
      dot.addEventListener('click', handler);
      return [dot, handler];
    });

    return () => {
      sts.forEach((s) => s.kill());
      dotHandlers.forEach(([dot, handler]) => dot.removeEventListener('click', handler));
      root.removeAttribute('data-reveal-ready');
      quotes.forEach((q) => q.classList.remove('is-in'));
    };
  });
}
