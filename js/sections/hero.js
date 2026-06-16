/* ============================================================
   js/sections/hero.js — Hero section behavior.
   - Master entrance timeline (after loader-out): aurora reveal,
     photo rise+scale, headline masked per-line reveal, "AI" scramble,
     status ring + lime dot ping, intro + CTA stagger, magnetic CTAs.
   - Cursor parallax / tilt on the photo (tier 1, fine pointer).
   - Scroll-exit parallax + window.__aurora.setScroll via ScrollTrigger.
   - "Reasoning Trace": pooled lime mono tokens along the cursor trail.
   All guarded on ctx.tier / ctx.reduced. transform/opacity/clip-path only.
   ============================================================ */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE, DUR, STAGGER } from '../motion/tokens.js';
import { splitLines } from '../motion/split.js';
import { scramble } from '../motion/scramble.js';

const TRACE_TOKENS = [
  'HIPAA-compliant', 'GenAI screening agent', 'eClinicalWorks',
  'CPT 99454/57/58', 'LLM risk engine', '6.5M records', '55K patients',
  '$5M cost reduction', 'voice → clinical note', 'LangChain / OpenAI',
  '0→1 product', 'Tableau cohorts',
];

export function init(ctx) {
  const root = document.querySelector('.s-hero');
  if (!root) return;

  // Tier 0 / reduced motion: markup is already visible. Enhance nothing.
  if (ctx.tier === 0 || ctx.reduced) return;

  const { gsap: g, ScrollTrigger: ST } = pickLibs(ctx);

  const photo = root.querySelector('.s-hero__photo');
  const photoImg = root.querySelector('.s-hero__photo-img');
  const ring = root.querySelector('.s-hero__photo-ring');
  const status = root.querySelector('.s-hero__status');
  const headline = root.querySelector('.s-hero__headline');
  const scrambleEl = root.querySelector('.s-hero__headline .scramble');
  const intro = root.querySelector('.s-hero__intro');
  const cta = root.querySelector('.s-hero__cta');
  const ctaItems = cta ? Array.from(cta.children) : [];
  const scrollCue = root.querySelector('.s-hero__scroll-cue');

  // ---- Pre-entrance hidden states (only on the enhance path) ----
  g.set([status, intro, scrollCue], { autoAlpha: 0, y: 18 });
  g.set(ctaItems, { autoAlpha: 0, y: 18 });
  if (photo) g.set(photo, { autoAlpha: 0, y: 40, scale: 0.94 });

  // ---- Build the master entrance once fonts are ready (split needs final line boxes). ----
  let played = false;
  const buildAndPlay = async () => {
    if (played) return;
    played = true;

    // Masked per-line headline reveal (not autoplayed — driven by the timeline).
    let lineCtl = null;
    if (headline) {
      lineCtl = await splitLines(headline, ctx, { autoplay: false });
    }

    const tl = g.timeline({ defaults: { ease: EASE.out } });

    // Aurora field reveal 0 -> 1 (guarded; may be null).
    const auroraProxy = { v: 0 };
    tl.to(auroraProxy, {
      v: 1,
      duration: DUR.hero,
      ease: EASE.out,
      onUpdate: () => {
        if (window.__aurora) window.__aurora.setReveal(auroraProxy.v);
      },
    }, 0);

    // Photo rise + scale.
    if (photo) {
      tl.to(photo, {
        autoAlpha: 1, y: 0, scale: 1,
        duration: DUR.hero, ease: EASE.out,
      }, 0.05);
    }

    // Headline lines rise from their masks.
    if (lineCtl && typeof lineCtl.animate === 'function') {
      tl.add(() => { lineCtl.animate(); }, 0.25);
    } else if (headline) {
      tl.to(headline, { autoAlpha: 1, duration: DUR.base }, 0.25);
    }

    // Scramble-decode the "AI" word, just after the line it sits on resolves.
    if (scrambleEl) {
      tl.add(() => {
        scramble(scrambleEl, 'AI', ctx, { duration: 0.9, autoplay: true });
      }, 0.6);
    }

    // Status pill (ring + lime dot ping handled by CSS .status-dot--ping).
    if (status) {
      tl.to(status, { autoAlpha: 1, y: 0, duration: DUR.base }, 0.45);
    }

    // Intro + CTA stagger.
    if (intro) {
      tl.to(intro, { autoAlpha: 1, y: 0, duration: DUR.base }, 0.7);
    }
    if (ctaItems.length) {
      tl.to(ctaItems, {
        autoAlpha: 1, y: 0, duration: DUR.base, stagger: STAGGER.base,
      }, 0.82);
    }
    if (scrollCue) {
      tl.to(scrollCue, { autoAlpha: 1, y: 0, duration: DUR.base }, 1.0);
    }

    return tl;
  };

  // Sequence the entrance to land as the loader lifts.
  waitForReady().then(buildAndPlay);

  // ---- Ongoing cursor parallax / tilt on the photo + rim-light tracking ----
  initPhotoTilt(g, root, photo, photoImg, ring);

  // ---- Scroll-exit parallax + global scroll progress to the aurora ----
  initScroll(g, ST, root, photo, root.querySelector('.s-hero__left'), root.querySelector('.s-hero__right'));

  // ---- Reasoning Trace: pooled lime mono tokens along the cursor trail ----
  initReasoningTrace(g, root);
}

/* ---- Resolve libs (prefer ctx singletons, fall back to imports) ---- */
function pickLibs(ctx) {
  return {
    gsap: ctx.gsap || gsap,
    ScrollTrigger: ctx.ScrollTrigger || ScrollTrigger,
  };
}

/* ---- Wait for fonts ready + loader dismissal (data-done) ---- */
function waitForReady() {
  const tasks = [];
  if (document.fonts && document.fonts.ready) {
    tasks.push(document.fonts.ready.catch(() => {}));
  }
  tasks.push(loaderGone());
  return Promise.all(tasks);
}

function loaderGone() {
  const loader = document.getElementById('pageLoader');
  if (!loader) return Promise.resolve();
  if (loader.getAttribute('data-done') === 'true') return Promise.resolve();
  return new Promise((resolve) => {
    const obs = new MutationObserver(() => {
      if (loader.getAttribute('data-done') === 'true') {
        obs.disconnect();
        resolve();
      }
    });
    obs.observe(loader, { attributes: true, attributeFilter: ['data-done'] });
    // Safety: never wait forever.
    setTimeout(() => { obs.disconnect(); resolve(); }, 2600);
  });
}

/* ---- Photo tilt + lime rim-light tracking the cursor (tier 1, fine pointer) ---- */
function initPhotoTilt(g, root, photo, photoImg, ring) {
  if (!photo) return;
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  if (!fine) return;

  const rotX = g.quickTo(photo, 'rotationX', { duration: 0.6, ease: 'power3.out' });
  const rotY = g.quickTo(photo, 'rotationY', { duration: 0.6, ease: 'power3.out' });
  const ringX = ring ? g.quickTo(ring, 'x', { duration: 0.9, ease: 'power3.out' }) : null;
  const ringY = ring ? g.quickTo(ring, 'y', { duration: 0.9, ease: 'power3.out' }) : null;

  g.set(photo, { transformPerspective: 900 });

  const rim = photo.querySelector('.s-hero__photo-rim');

  const onMove = (e) => {
    const r = photo.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = (e.clientX - cx) / (r.width / 2);   // -1..1
    const dy = (e.clientY - cy) / (r.height / 2);  // -1..1
    rotY(gsap.utils.clamp(-1, 1, dx) * 7);
    rotX(gsap.utils.clamp(-1, 1, dy) * -7);
    if (ringX) ringX(dx * 8);
    if (ringY) ringY(dy * 8);
    if (rim) {
      const lx = ((e.clientX - r.left) / r.width) * 100;
      const ly = ((e.clientY - r.top) / r.height) * 100;
      rim.style.setProperty('--rx', `${lx}%`);
      rim.style.setProperty('--ry', `${ly}%`);
    }
  };

  const reset = () => {
    rotX(0); rotY(0);
    if (ringX) ringX(0);
    if (ringY) ringY(0);
  };

  // Track within the whole hero so the tilt feels alive without forcing a hover on the photo.
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerleave', reset);
}

/* ---- Scroll-exit parallax + aurora scroll progress ---- */
function initScroll(g, ST, root, photo, left, right) {
  // Per-element exit parallax as the hero scrolls away.
  ST.create({
    trigger: root,
    start: 'top top',
    end: 'bottom top',
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      if (window.__aurora) window.__aurora.setScroll(p);
    },
  });

  const exit = g.timeline({
    scrollTrigger: {
      trigger: root,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
    },
  });
  if (photo) exit.to(photo, { yPercent: -14, autoAlpha: 0.35, ease: 'none' }, 0);
  if (left) exit.to(left, { yPercent: -22, autoAlpha: 0, ease: 'none' }, 0);
  if (right) exit.to(right, { yPercent: -10, autoAlpha: 0, ease: 'none' }, 0);
}

/* ---- Reasoning Trace: pooled lime mono tokens along the cursor trail ---- */
function initReasoningTrace(g, root) {
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  if (!fine) return;

  const layer = root.querySelector('.s-hero__trace');
  if (!layer) return;

  const POOL = 12;
  const pool = [];
  for (let i = 0; i < POOL; i++) {
    const el = document.createElement('span');
    el.className = 's-hero__trace-token';
    layer.appendChild(el);
    pool.push({ el, busy: false });
  }

  let cursor = 0;            // round-robin index
  let tokenIdx = 0;          // which phrase next
  let lastSpawn = 0;
  const MIN_GAP = 140;       // ms between spawns
  const MIN_DIST = 90;       // px moved before another spawn
  let lastX = 0, lastY = 0;

  const spawn = (clientX, clientY) => {
    const rect = layer.getBoundingClientRect();
    // Only spawn when the pointer is over the hero.
    if (
      clientX < rect.left || clientX > rect.right ||
      clientY < rect.top || clientY > rect.bottom
    ) return;

    // Find a free slot (round-robin; reuse busy ones if all taken).
    let slot = null;
    for (let i = 0; i < POOL; i++) {
      const idx = (cursor + i) % POOL;
      if (!pool[idx].busy) { slot = pool[idx]; cursor = (idx + 1) % POOL; break; }
    }
    if (!slot) { slot = pool[cursor]; cursor = (cursor + 1) % POOL; }

    const { el } = slot;
    slot.busy = true;
    el.textContent = TRACE_TOKENS[tokenIdx % TRACE_TOKENS.length];
    tokenIdx++;

    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const drift = (Math.random() - 0.5) * 26;

    g.killTweensOf(el);
    g.set(el, { x, y, autoAlpha: 0, scale: 0.92 });
    g.timeline({ onComplete: () => { slot.busy = false; } })
      .to(el, { autoAlpha: 0.85, scale: 1, duration: DUR.fast, ease: EASE.out }, 0)
      .to(el, { y: y - 28, x: x + drift, duration: 1.1, ease: 'power1.out' }, 0)
      .to(el, { autoAlpha: 0, duration: DUR.base, ease: 'power1.in' }, 0.5);
  };

  layer.parentElement.addEventListener('pointermove', (e) => {
    const now = performance.now();
    const moved = Math.hypot(e.clientX - lastX, e.clientY - lastY);
    if (now - lastSpawn < MIN_GAP || moved < MIN_DIST) return;
    lastSpawn = now;
    lastX = e.clientX;
    lastY = e.clientY;
    spawn(e.clientX, e.clientY);
  });
}
