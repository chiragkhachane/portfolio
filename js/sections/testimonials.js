/* ============================================================
   testimonials.js  ::  "In their words" pull-quote stage.

   Desktop (tier >= 1): a pinned crossfade stage. Scroll progress
   drives the active voice; each quote reveals word-by-word with a
   masked rise (clip box + inner translate). A running index numeral
   (01 / 03) updates with the active quote. Dot pager + keyboard.
   Tier 0 / reduced / mobile: native scroll-snap carousel (markup is
   already visible); dots scroll the target into view.

   Animates transform/opacity only. No layout thrash.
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

  const n = quotes.length;
  const pad2 = (v) => String(v).padStart(2, '0');

  /* ---- Avatar fallback: ringed monogram if remote img 404s --- */
  root.querySelectorAll('.tm-quote__avatar img').forEach((img) => {
    const onErr = () => {
      const wrap = img.parentElement;
      if (!wrap) return;
      const name = (img.getAttribute('alt') || '?').trim();
      const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
      img.remove();
      wrap.style.display = 'flex';
      wrap.style.alignItems = 'center';
      wrap.style.justifyContent = 'center';
      wrap.style.color = 'var(--text-dim)';
      wrap.style.fontFamily = 'var(--font-mono)';
      wrap.style.fontSize = '1rem';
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
     ============================================================ */
  if (!ctx || ctx.tier === 0 || ctx.reduced || !ctx.gsap || !ctx.ScrollTrigger) {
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
     masked word-by-word reveal of the active quote.
     ============================================================ */
  const { gsap, ScrollTrigger } = ctx;
  const mm = gsap.matchMedia();

  mm.add('(min-width: 761px)', () => {
    stage.setAttribute('data-tm-mode', 'fade');

    // Wrap each word in a clip box (.tm-word) with an inner span that
    // translates. Preserve the original whitespace between words.
    const wordSets = quotes.map((q) => {
      const p = q.querySelector('[data-tm-text]');
      if (!p) return [];
      if (p.dataset.tmSplit === '1') return Array.from(p.querySelectorAll('.tm-word > span'));

      const text = p.textContent;
      p.textContent = '';
      const frag = document.createDocumentFragment();
      const inners = [];
      text.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const box = document.createElement('span');
          box.className = 'tm-word';
          const inner = document.createElement('span');
          inner.textContent = part;
          box.appendChild(inner);
          frag.appendChild(box);
          inners.push(inner);
        }
      });
      p.appendChild(frag);
      p.dataset.tmSplit = '1';
      return inners;
    });

    let current = -1;
    let revealTween = null;

    const showQuote = (idx) => {
      if (idx === current) return;
      const words = wordSets[idx] || [];
      // park other word-sets below their clip so re-entry replays clean
      wordSets.forEach((set, i) => { if (i !== idx) gsap.set(set, { yPercent: 110 }); });
      setActiveState(idx);
      current = idx;

      if (revealTween) revealTween.kill();
      gsap.set(words, { yPercent: 110 });
      revealTween = gsap.to(words, {
        yPercent: 0,
        duration: DUR.slow,
        ease: EASE.out,
        stagger: STAGGER.tight,
        overwrite: true,
      });
    };

    showQuote(0);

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

    // Dots scroll to the slice of the pin that shows quote i.
    const dotHandlers = dots.map((dot, i) => {
      const handler = () => {
        const target = st.start + ((i + 0.5) / n) * (st.end - st.start);
        window.scrollTo({ top: target, behavior: 'smooth' });
      };
      dot.addEventListener('click', handler);
      return [dot, handler];
    });

    return () => {
      if (revealTween) revealTween.kill();
      st.kill();
      dotHandlers.forEach(([dot, handler]) => dot.removeEventListener('click', handler));
      stage.removeAttribute('data-tm-mode');
      wordSets.forEach((set) => gsap.set(set, { clearProps: 'transform' }));
      current = -1;
    };
  });
}
