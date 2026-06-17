/* ============================================================
   testimonials.js  ::  "In their words" pull-quote stage.

   Desktop (tier >= 1): a PINNED CROSSFADE. The section pins full-screen and,
   as you scroll, it cycles through the voices one oversized quote at a time —
   each crossfades in the same centered stage with a running index (01 / 03)
   and a dot pager. The crossfade is done with CSS transitions (toggling
   `.is-active`), driven by ScrollTrigger progress — buttery, and decoupled
   from scrub jitter. Quote 0 carries `.is-active` in the HTML and the CSS shows
   it by default, so the section is NEVER blank, even if JS/ScrollTrigger never
   run.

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
     TIER >= 1 DESKTOP: pinned crossfade. The section pins and the active
     quote advances with scroll progress; CSS crossfades between them.
     ============================================================ */
  const { gsap, ScrollTrigger } = ctx;
  const mm = gsap.matchMedia();

  mm.add('(min-width: 761px)', () => {
    root.setAttribute('data-tm-mode', 'pinned');
    setActiveState(0);

    const st = ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      // ~1.2 viewport-heights of scroll PER quote so each one holds long
      // enough to actually read before it crossfades. (Was 0.72 -> quotes
      // flew past too fast to read.)
      end: () => '+=' + Math.round(window.innerHeight * n * 1.2),
      pin: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        // Map scroll progress -> quote index. The tiny epsilon keeps the final
        // frame (progress === 1) on the last quote instead of overshooting.
        const idx = Math.min(n - 1, Math.max(0, Math.floor(self.progress * n - 1e-4)));
        setActiveState(idx);
      },
    });

    // Dots jump to a quote's slice of the pinned range.
    const handlers = dots.map((dot, i) => {
      const handler = () => {
        const target = st.start + (st.end - st.start) * ((i + 0.5) / n);
        window.scrollTo({ top: target, behavior: 'smooth' });
        setActiveState(i);
      };
      dot.addEventListener('click', handler);
      return [dot, handler];
    });

    return () => {
      st.kill();
      handlers.forEach(([dot, handler]) => dot.removeEventListener('click', handler));
      root.removeAttribute('data-tm-mode');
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
