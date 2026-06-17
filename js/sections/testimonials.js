/* ============================================================
   testimonials.js  ::  "In their words" pull-quote stage.

  Desktop (tier >= 1): a PINNED HORIZONTAL SCROLL. The section pins and the
  testimonials pass like a film strip; the centered quote scales/fades into
  focus with a running index and dot pager. Quote 0 carries `.is-active` in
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
  let indexEl = stage.querySelector('.s-testimonials__index');
  if (!indexEl) {
    indexEl = document.createElement('span');
    indexEl.className = 's-testimonials__index';
    indexEl.setAttribute('aria-hidden', 'true');
    stage.insertBefore(indexEl, track);
  }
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
      d.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    setIndex(idx);
  };
  setActiveState(0);

  /* ============================================================
     TIER 0 / reduced / no-GSAP: dots + scroll-spy switch quotes.
     On mobile the track is a scroll-snap carousel (CSS); on a reduced-motion
     desktop the quotes are crossfade-stacked and dots flip the active one.
     ============================================================ */
  if (flow.lowMotion(ctx) || !ctx.gsap || !ctx.ScrollTrigger) {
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
     TIER >= 1 DESKTOP: pinned horizontal scroll. The section pins and the
     active quote advances as each panel crosses the center of the stage.
     ============================================================ */
  const { gsap, ScrollTrigger } = ctx;
  const mm = gsap.matchMedia();

  mm.add('(min-width: 761px)', () => {
    root.setAttribute('data-tm-mode', 'horizontal');
    setActiveState(0);

    const measure = () => Math.max(0, track.scrollWidth - stage.clientWidth);
    const setQuoteFocus = (pos) => {
      quotes.forEach((quote, i) => {
        const near = 1 - Math.min(1, Math.abs(pos - i));
        gsap.set(quote, {
          opacity: 0.28 + near * 0.72,
          scale: 0.94 + near * 0.06,
          y: (1 - near) * 18,
          force3D: true,
        });
      });
    };

    setQuoteFocus(0);

    const tween = gsap.to(track, {
      x: () => -measure(),
      ease: 'none',
    });

    const st = ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: () => '+=' + Math.round(measure() + window.innerHeight * 0.65),
      pin: true,
      scrub: 0.9,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      animation: tween,
      onUpdate: (self) => {
        const pos = self.progress * (n - 1);
        const idx = Math.min(n - 1, Math.max(0, Math.round(pos)));
        setActiveState(idx);
        setQuoteFocus(pos);
      },
    });

    // Dots jump to a quote's horizontal slice.
    const handlers = dots.map((dot, i) => {
      const handler = () => {
        const target = st.start + (st.end - st.start) * (n > 1 ? i / (n - 1) : 0);
        window.scrollTo({ top: target, behavior: 'smooth' });
        setActiveState(i);
        setQuoteFocus(i);
      };
      dot.addEventListener('click', handler);
      return [dot, handler];
    });

    return () => {
      st.kill();
      tween.kill();
      handlers.forEach(([dot, handler]) => dot.removeEventListener('click', handler));
      root.removeAttribute('data-tm-mode');
      gsap.set(track, { clearProps: 'transform' });
      gsap.set(quotes, { clearProps: 'opacity,scale,y,transform' });
    };
  });

  // MOBILE (<=760): native scroll-snap carousel — wire scroll-spy + dots.
  mm.add('(max-width: 760px)', () => {
    setActiveState(0);
    const handlers = dots.map((dot, i) => {
      const handler = () => {
        const t = quotes[i];
        if (t) t.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        setActiveState(i);
      };
      dot.addEventListener('click', handler);
      return [dot, handler];
    });
    let raf = 0;
    const onScroll = () => {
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
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      handlers.forEach(([dot, handler]) => dot.removeEventListener('click', handler));
      track.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  });
}
