/* ============================================================
   testimonials.js  ::  "In their words" pull-quote stage.

  Desktop (tier >= 1): a PINNED HORIZONTAL SCROLL. The section pins and each
  quote slides to the left margin, holds, then hands over to the next, with a
  running index and pager. Quote 0 carries `.is-active` in
  the HTML and the CSS shows it by default, so the section is NEVER blank,
  even if JS/ScrollTrigger never run.

   Tier 0 / reduced / mobile: native scroll-snap carousel (markup already
   visible); dots + scroll-spy keep the active state in sync.

   Animates opacity/transform only. No layout thrash.
   ============================================================ */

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

  /* ---- Avatar fallback: monogram if a remote img 404s ---------- */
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
  const pager = root.querySelector('[data-tm-pager]');
  const indexEl = document.createElement('span');
  indexEl.className = 's-testimonials__index';
  indexEl.setAttribute('aria-hidden', 'true');
  if (pager) pager.appendChild(indexEl);
  const setIndex = (idx) => { indexEl.innerHTML = `<b>${pad2(idx + 1)}</b> / ${pad2(n)}`; };

  /* ---- Shared active-state setter (quotes + dots + index) ----- */
  let current = -1;
  const setActiveState = (idx) => {
    if (idx === current) return;
    current = idx;
    quotes.forEach((q, i) => q.classList.toggle('is-active', i === idx));
    dots.forEach((d, i) => {
      const on = i === idx;
      d.classList.toggle('is-active', on);
      if (on) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
    });
    setIndex(idx);
  };
  setActiveState(0);

  // As a native carousel the track scrolls, so it must be keyboard reachable.
  // The pinned desktop mode removes this again.
  track.setAttribute('tabindex', '0');
  track.setAttribute('aria-label', 'Testimonials, scrollable');

  /* ============================================================
     TIER 0 / reduced / no-GSAP: dots + scroll-spy switch quotes.
     On mobile the track is a scroll-snap carousel (CSS); on a reduced-motion
     desktop the quotes are crossfade-stacked and dots flip the active one.
     ============================================================ */
  if (flow.lowMotion(ctx) || !ctx.gsap || !ctx.ScrollTrigger) {
    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const target = quotes[i];
        if (target) target.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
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
     TIER >= 1 DESKTOP: pinned horizontal scroll. The section pins and the
     active quote advances as each panel crosses the center of the stage.
     ============================================================ */
  const { gsap } = ctx;
  const mm = gsap.matchMedia();

  mm.add('(min-width: 761px)', () => {
    // Pin only when the whole section fits; otherwise authors and pager would
    // sit below the fold while the quotes advance.
    root.setAttribute('data-tm-mode', 'horizontal');
    if (root.offsetHeight > window.innerHeight + 2) {
      root.removeAttribute('data-tm-mode');
      return carousel();
    }
    track.scrollLeft = 0;
    track.removeAttribute('tabindex');

    // Each quote comes to rest flush with the left margin and holds there; the
    // next one waits at the right edge. No quote ever rests half cut off.
    const state = { pos: 0 };
    const apply = () => {
      const { pos } = state;
      const i = Math.min(n - 1, Math.floor(pos));
      const j = Math.min(n - 1, i + 1);
      const x = gsap.utils.interpolate(quotes[i].offsetLeft, quotes[j].offsetLeft, pos - i);
      gsap.set(track, { x: -x });
      quotes.forEach((quote, k) => {
        const near = 1 - Math.min(1, Math.abs(pos - k));
        gsap.set(quote, { opacity: 0.7 + near * 0.3 });
      });
      setActiveState(Math.round(pos));
    };

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: root,
        start: 'top top',
        end: () => '+=' + Math.round(window.innerHeight * 0.75 * (n - 1) + window.innerHeight * 0.3),
        pin: true,
        scrub: 0.6,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: apply,
      },
    });
    tl.addLabel('q0').to({}, { duration: 0.3 });
    for (let i = 1; i < n; i++) {
      tl.to(state, { pos: i, duration: 0.8, ease: 'power2.inOut', onUpdate: apply })
        .addLabel('q' + i)
        .to({}, { duration: 0.35 });
    }
    apply();

    const handlers = dots.map((dot, i) => {
      const handler = () => {
        window.scrollTo({ top: tl.scrollTrigger.labelToScroll('q' + i) + 2, behavior: 'smooth' });
      };
      dot.addEventListener('click', handler);
      return [dot, handler];
    });

    return () => {
      tl.scrollTrigger.kill();
      tl.kill();
      handlers.forEach(([dot, handler]) => dot.removeEventListener('click', handler));
      root.removeAttribute('data-tm-mode');
      gsap.set(track, { clearProps: 'transform' });
      gsap.set(quotes, { clearProps: 'opacity' });
    };
  });

  mm.add('(max-width: 760px)', carousel);

  // Native scroll-snap carousel: wire scroll-spy + dots.
  function carousel() {
    track.setAttribute('tabindex', '0');
    setActiveState(0);
    const left = (q) => q.offsetLeft - quotes[0].offsetLeft;
    const handlers = dots.map((dot, i) => {
      const handler = () => track.scrollTo({ left: left(quotes[i]), behavior: 'smooth' });
      dot.addEventListener('click', handler);
      return [dot, handler];
    });
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
        const gaps = quotes.map((q) => Math.abs(left(q) - track.scrollLeft));
        setActiveState(atEnd ? n - 1 : gaps.indexOf(Math.min(...gaps)));
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      handlers.forEach(([dot, handler]) => dot.removeEventListener('click', handler));
      track.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }
}
