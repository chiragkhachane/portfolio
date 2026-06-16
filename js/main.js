/* ============================================================
   main.js — module entry / boot orchestrator.
   Owner: Foundation/Integration. Builds the shared ctx, boots core
   systems, then lazy-loads each section module and the WebGL scene.
   Idempotent: boots once on DOMContentLoaded.
   ============================================================ */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';

import { detectTier, reduced, startFpsSampler } from './core/tier.js';
import { initRaf, setWebglRender } from './core/raf.js';
import { initReveal } from './motion/reveal.js';
import { initMagnetic } from './ui/magnetic.js';
// Custom cursor removed by direction (native cursor only). js/ui/cursor.js
// remains on disk but is no longer imported.

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
ScrollTrigger.config({ ignoreMobileResize: true });

// Section module names, in DOM order.
const SECTIONS = ['nav', 'hero', 'strips', 'about', 'experience', 'projects', 'testimonials', 'contact', 'footer'];

let _booted = false;
let ctx = null;

function boot() {
  if (_booted) return;
  _booted = true;

  // ---- Tier ----
  let tier = detectTier();
  const isReduced = reduced();
  document.documentElement.dataset.tier = String(tier);

  // ---- Core systems ----
  // Native scroll. Smooth-scroll libraries (Lenis) were producing broken/janky
  // scrolling; ScrollTrigger drives all scroll animation natively instead.
  const lenis = null;
  initRaf({ lenis });

  // ---- Shared context handed to every section + WebGL ----
  ctx = {
    tier,
    reduced: isReduced,
    gsap,
    ScrollTrigger,
    lenis,
  };

  // ---- Motion + UI core ----
  safe('reveal', () => initReveal(ctx));
  safe('magnetic', () => initMagnetic(tier));

  // ---- Loader dismissal helper ----
  dismissLoader();

  // ---- After window load: sections + WebGL ----
  if (document.readyState === 'complete') {
    afterLoad();
  } else {
    window.addEventListener('load', afterLoad, { once: true });
  }

  // ---- FPS sampler: runtime demotion ----
  startFpsSampler(() => ctx.tier, demote);

  // ---- Refresh ScrollTrigger after fonts + hero image ----
  whenStable(() => ScrollTrigger.refresh());

  // ---- Sleep ticker when hidden (raf.js also handles this) ----
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) gsap.ticker.sleep();
    else gsap.ticker.wake();
  });
}

function afterLoad() {
  // Section modules — each in its own try/catch so one failure is isolated.
  SECTIONS.forEach((name) => {
    import(`./sections/${name}.js`)
      .then((m) => { if (m && typeof m.init === 'function') safe(name, () => m.init(ctx)); })
      .catch(() => { /* section not present yet (empty slot) — graceful */ });
  });

  // Hero 3D world — tier-gated (>=1), reduced-motion-gated, lazy-loaded so it
  // never blocks first paint. Mounts on the hero-local canvas (.hero-canvas /
  // [data-hero3d]); the world agent owns what renders. Its render(time, dt) is
  // registered into the single rAF loop. Exposed as window.__hero3d.
  if (ctx.tier >= 1 && !ctx.reduced) {
    const heroCanvas = document.querySelector('[data-hero3d]');
    if (heroCanvas) {
      import('./webgl/hero-world.js')
        .then((m) => {
          if (!m || typeof m.init !== 'function') return;
          safe('hero3d', () => {
            const world = m.init(ctx, heroCanvas);
            if (world) {
              window.__hero3d = world;
              if (typeof world.render === 'function') setWebglRender(world.render);
            }
          });
        })
        .catch(() => { /* 3D is an enhancement — page renders without it */ });
    }

    // Secondary 3D artifact (wireframe icosahedron in a dark band). Additive,
    // same gating + graceful degradation as the hero world.
    const artifactCanvas = document.querySelector('[data-artifact3d]');
    if (artifactCanvas) {
      import('./webgl/section-artifact.js')
        .then((m) => {
          if (!m || typeof m.init !== 'function') return;
          safe('artifact3d', () => {
            const art = m.init(ctx, artifactCanvas);
            if (art && typeof art.render === 'function') setWebglRender(art.render);
          });
        })
        .catch(() => { /* additive — page is fine without it */ });
    }
  }

  // Refresh once more after sections mount.
  requestAnimationFrame(() => ScrollTrigger.refresh());
}

/** Runtime tier demotion from the FPS sampler. */
function demote(newTier) {
  if (!ctx || newTier >= ctx.tier) return;
  ctx.tier = newTier;
  document.documentElement.dataset.tier = String(newTier);
  if (newTier === 0) {
    // Tear down the hero 3D world and unregister its render.
    try { window.__hero3d && window.__hero3d.dispose && window.__hero3d.dispose(); } catch (_) {}
    setWebglRender(null);
    window.__hero3d = null;
  }
}

/** Hide the page loader once the first frame is ready. */
function dismissLoader() {
  const loader = document.getElementById('pageLoader');
  if (!loader) return;
  const fill = loader.querySelector('.loader-bar__fill');
  if (fill) fill.style.width = '30%';

  const done = () => {
    if (fill) fill.style.width = '100%';
    setTimeout(() => loader.setAttribute('data-done', 'true'), 220);
  };
  if (document.readyState === 'complete') {
    setTimeout(done, 120);
  } else {
    window.addEventListener('load', () => setTimeout(done, 120), { once: true });
  }
}

/** Run after fonts ready + hero image load (whichever resolves), for layout-true refresh. */
function whenStable(cb) {
  const tasks = [];
  if (document.fonts && document.fonts.ready) tasks.push(document.fonts.ready.catch(() => {}));
  const heroImg = document.querySelector('.s-hero img, #home img');
  if (heroImg && !heroImg.complete) {
    tasks.push(new Promise((res) => {
      heroImg.addEventListener('load', res, { once: true });
      heroImg.addEventListener('error', res, { once: true });
    }));
  }
  Promise.all(tasks).then(() => { try { cb(); } catch (_) {} });
}

/** Wrap an init in try/catch so one section can't break the page. */
function safe(label, fn) {
  try { fn(); }
  catch (err) { console.warn(`[init:${label}]`, err); }
}

// Idempotent boot.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export { ctx };
