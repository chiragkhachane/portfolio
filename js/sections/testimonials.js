/* ============================================================
   js/sections/testimonials.js — "In their words".
   Desktop (tier >= 1): pinned crossfade stage, scroll-driven
   active index, word-by-word reveal of the active quote, dot
   pager + keyboard. Tier 0 / reduced / mobile: native scroll-snap
   carousel (markup already visible) — dots scroll into view.
   Animates only transform/opacity. No layout thrash.
   ============================================================ */

import { EASE, DUR, STAGGER } from '../motion/tokens.js';

export function init(ctx) {
  const root = document.querySelector('.s-testimonials');
  if (!root) return;

  const stage  = root.querySelector('[data-tm-stage]');
  const track  = root.querySelector('[data-tm-track]');
  const quotes = Array.from(root.querySelectorAll('[data-tm-quote]'));
  const dots   = Array.from(root.querySelectorAll('[data-tm-dot]'));
  if (!stage || !track || !quotes.length) return;

  /* ---- Avatar fallback: ringed monogram if remote img 404s --- */
  root.querySelectorAll('.tm-quote__avatar img').forEach((img) => {
    const onErr = () => {
      const wrap = img.parentElement;
      if (!wrap) return;
      const name = (img.getAttribute('alt') || '?').trim();
      const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
      img.remove();
      wrap.classList.add('tm-quote__avatar--fallback');
      wrap.style.display = 'flex';
      wrap.style.alignItems = 'center';
      wrap.style.justifyContent = 'center';
      wrap.style.color = 'var(--metal)';
      wrap.style.fontFamily = 'var(--font-mono)';
      wrap.style.fontSize = '1rem';
      wrap.textContent = initials;
    };
    if (img.complete && img.naturalWidth === 0) onErr();
    else img.addEventListener('error', onErr, { once: true });
  });

  /* ---- Dot pager always works (mobile carousel + desktop) ----- */
  const setActiveState = (idx) => {
    quotes.forEach((q, i) => q.classList.toggle('is-active', i === idx));
    dots.forEach((d, i) => {
      const on = i === idx;
      d.classList.toggle('is-active', on);
      d.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  };

  /* ============================================================
     TIER 0 / reduced / no-GSAP: native scroll-snap carousel.
     Markup is fully visible. Dots scroll the target into view.
     ============================================================ */
  if (!ctx || ctx.tier === 0 || ctx.reduced || !ctx.gsap || !ctx.ScrollTrigger) {
    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const target = quotes[i];
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
        setActiveState(i);
      });
    });
    // Reflect scroll position back into the dots on mobile swipe.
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
     TIER >= 1: pinned crossfade stage with scroll-driven index
     and word-by-word reveal of the active quote.
     ============================================================ */
  const { gsap, ScrollTrigger } = ctx;
  const mm = gsap.matchMedia();

  // Only run the pinned/fade enhancement on wider viewports; on
  // narrow viewports the CSS scroll-snap carousel handles it.
  mm.add('(min-width: 761px)', () => {
    stage.setAttribute('data-tm-mode', 'fade');

    // Pre-split each quote into word spans (preserve spacing).
    const wordSets = quotes.map((q) => {
      const p = q.querySelector('[data-tm-text]');
      if (!p || p.dataset.tmSplit === '1') {
        return p ? Array.from(p.querySelectorAll('.tm-word')) : [];
      }
      const text = p.textContent;
      p.textContent = '';
      const frag = document.createDocumentFragment();
      const parts = text.split(/(\s+)/); // keep whitespace tokens
      const words = [];
      parts.forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const span = document.createElement('span');
          span.className = 'tm-word';
          span.textContent = part;
          frag.appendChild(span);
          words.push(span);
        }
      });
      p.appendChild(frag);
      p.dataset.tmSplit = '1';
      return words;
    });

    let current = -1;
    let revealTween = null;

    const showQuote = (idx) => {
      if (idx === current) return;
      const words = wordSets[idx] || [];
      // hide all non-active word sets (so re-entry replays cleanly)
      wordSets.forEach((set, i) => {
        if (i !== idx) gsap.set(set, { opacity: 0, y: 0 });
      });
      setActiveState(idx);
      current = idx;

      if (revealTween) revealTween.kill();
      gsap.set(words, { opacity: 0.12, y: '0.35em' });
      revealTween = gsap.to(words, {
        opacity: 1,
        y: '0em',
        duration: DUR.base,
        ease: EASE.out,
        stagger: STAGGER.tight,
        overwrite: true,
      });
    };

    // Initial paint of the first quote.
    showQuote(0);

    // Pin the stage and map scroll progress -> active index.
    const n = quotes.length;
    const st = ScrollTrigger.create({
      trigger: stage,
      start: 'center center',
      end: () => '+=' + (window.innerHeight * (n - 0.4)),
      pin: true,
      pinSpacing: true,
      anticipatePin: 1,
      onUpdate: (self) => {
        const idx = Math.max(0, Math.min(n - 1, Math.floor(self.progress * n)));
        showQuote(idx);
      },
    });

    // Dots: clicking scrolls to the slice of the pin that shows quote i.
    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const start = st.start;
        const end = st.end;
        const target = start + ((i + 0.5) / n) * (end - start);
        if (ctx.lenis && typeof ctx.lenis.scrollTo === 'function') {
          ctx.lenis.scrollTo(target);
        } else {
          window.scrollTo({ top: target, behavior: 'smooth' });
        }
      });
    });

    return () => {
      if (revealTween) revealTween.kill();
      st.kill();
      stage.removeAttribute('data-tm-mode');
      current = -1;
    };
  });

  /* ---- Design card: arrow nudge + region distortion on enter -- */
  const protoFrame = root.querySelector('.tm-proto__frame');
  if (protoFrame && window.__aurora) {
    ScrollTrigger.create({
      trigger: protoFrame,
      start: 'top 80%',
      once: true,
      onEnter: () => {
        try { window.__aurora?.distortRegion?.(protoFrame.getBoundingClientRect()); } catch (_) {}
      },
    });
  }
}
