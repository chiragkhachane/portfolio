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
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { Flip } from 'gsap/Flip';

import { detectTier, reduced, startFpsSampler } from './core/tier.js';
import { initRaf, setWebglRender } from './core/raf.js';
import { initReveal } from './motion/reveal.js';
import { initMagnetic } from './ui/magnetic.js';
// Custom cursor removed by direction (native cursor only). js/ui/cursor.js
// remains on disk but is no longer imported.

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, DrawSVGPlugin, Flip);

// Shared "flow" eases (GSAP-demo conventions: long, smooth, no twitch).
// Registered once so every section + flow.js can reference them by name.
if (!CustomEase.get('flow')) CustomEase.create('flow', 'M0,0 C0.22,1 0.36,1 1,1');        // expo-like settle
if (!CustomEase.get('flowInOut')) CustomEase.create('flowInOut', 'M0,0 C0.65,0 0.35,1 1,1'); // symmetric smooth
ScrollTrigger.config({ ignoreMobileResize: true });

// Section module names, in DOM order.
const SECTIONS = ['nav', 'hero', 'strips', 'about', 'experience', 'projects', 'testimonials', 'contact', 'footer'];
const SECTION_MODULE_VERSION = '12';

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
  safe('section-transitions', () => initSectionTransitions(ctx));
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
    import(`./sections/${name}.js?v=${SECTION_MODULE_VERSION}`)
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

/**
 * Draw-a-path loader. The CK signature strokes draw themselves (DrawSVGPlugin),
 * then the whole loader wipes away (clip-path) — buttery, no twitch.
 * Reduced-motion / tier 0: signature is already shown via CSS; dismiss fast.
 * The 6s failsafe in index.html still guarantees the page is never trapped.
 */
function dismissLoader() {
  const loader = document.getElementById('pageLoader');
  if (!loader) return;
  const paths = loader.querySelectorAll('[data-loader-path]');
  const lowMotion = ctx ? (ctx.tier === 0 || ctx.reduced) : false;

  // The actual dismissal: GSAP wipe on tier>=1, instant attr fallback otherwise.
  const wipeOut = () => {
    if (loader.getAttribute('data-done') === 'true') return;
    if (lowMotion || !gsap) {
      loader.setAttribute('data-done', 'true');
      return;
    }
    gsap.to(loader, {
      clipPath: 'inset(0% 0% 100% 0%)',
      duration: 0.9,
      ease: 'flow',
      onComplete: () => loader.setAttribute('data-done', 'true'),
    });
  };

  const run = () => {
    if (lowMotion || !gsap || !paths.length) {
      // No-motion: brief hold so the static mark is seen, then dismiss.
      setTimeout(wipeOut, 200);
      return;
    }
    // Draw the strokes, then wipe. Long ease, staggered, scrubless and smooth.
    gsap.set(paths, { drawSVG: '0%' });
    gsap.timeline({ onComplete: () => setTimeout(wipeOut, 180) })
      .to(paths, {
        drawSVG: '100%',
        duration: 1.05,
        ease: 'flow',
        stagger: 0.16,
      });
  };

  if (document.readyState === 'complete') {
    setTimeout(run, 80);
  } else {
    window.addEventListener('load', () => setTimeout(run, 80), { once: true });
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

/** Cinematic section boundary shutter. Keeps the page feeling authored without
 * ever owning section visibility or hiding content on anchor jumps. */
function initSectionTransitions(ctx) {
  if (!ctx || ctx.tier === 0 || ctx.reduced || !ctx.gsap || !ctx.ScrollTrigger) return;
  const sections = Array.from(document.querySelectorAll('.s-strips, .s-exp, .s-projects, .s-testimonials, .s-contact'));
  if (!sections.length) return;

  const shutter = document.createElement('span');
  shutter.className = 'section-cinema-shutter';
  shutter.setAttribute('aria-hidden', 'true');
  document.body.appendChild(shutter);
  ctx.gsap.set(shutter, { autoAlpha: 0, yPercent: -120 });

  const play = () => {
    ctx.gsap.timeline({ overwrite: true })
      .set(shutter, { autoAlpha: 1, yPercent: -120 })
      .to(shutter, { yPercent: 0, duration: 0.34, ease: 'flow' })
      .to(shutter, { yPercent: 120, duration: 0.46, ease: 'flow', delay: 0.03 })
      .set(shutter, { autoAlpha: 0 });
  };

  sections.forEach((section) => {
    ctx.ScrollTrigger.create({
      trigger: section,
      start: 'top 58%',
      onEnter: play,
      onEnterBack: play,
    });
  });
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
