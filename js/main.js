/* ============================================================
   main.js — module entry / boot orchestrator.
   Owner: Foundation/Integration. Builds the shared ctx, boots core
   systems, then each section module, then the WebGL layer on approach.
   Idempotent: boots once.
   ============================================================ */

import { gsap, ScrollTrigger, CustomEase, DrawSVGPlugin } from './lib/gsap.js';

import { detectTier, reduced, startFpsSampler } from './core/tier.js';
import { initRaf } from './core/raf.js';
import { initReveal } from './motion/reveal.js';
import { initMagnetic } from './ui/magnetic.js';

import { init as nav } from './sections/nav.js';
import { init as hero } from './sections/hero.js';
import { init as strips } from './sections/strips.js';
import { init as about } from './sections/about.js';
import { init as experience } from './sections/experience.js';
import { init as projects } from './sections/projects.js';
import { init as testimonials } from './sections/testimonials.js';
import { init as contact } from './sections/contact.js';
import { init as footer } from './sections/footer.js';

gsap.registerPlugin(ScrollTrigger, CustomEase, DrawSVGPlugin);

// Shared "flow" eases (GSAP-demo conventions: long, smooth, no twitch).
// Registered once so every section + flow.js can reference them by name.
if (!CustomEase.get('flow')) CustomEase.create('flow', 'M0,0 C0.22,1 0.36,1 1,1');        // expo-like settle
if (!CustomEase.get('flowInOut')) CustomEase.create('flowInOut', 'M0,0 C0.65,0 0.35,1 1,1'); // symmetric smooth
ScrollTrigger.config({ ignoreMobileResize: true });

// DOM order matters: sections that pin or change page height must set up before
// the ScrollTriggers below them, or every later trigger fires too early.
const SECTIONS = { nav, hero, strips, about, experience, projects, testimonials, contact, footer };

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

  // ---- Intro: resolves when the page is (about to be) visible ----
  ctx.hasIntro = document.documentElement.classList.contains('has-intro');
  ctx.intro = playIntro();

  // ---- Sections, top to bottom, each isolated ----
  Object.entries(SECTIONS).forEach(([name, init]) => safe(name, () => init(ctx)));
  safe('section-transitions', () => initSectionTransitions(ctx));
  safe('artifact', () => initArtifact(ctx));

  // ---- Motion preference changed mid-visit: start over in the right mode ----
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());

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

/** The quiet point field behind Experience. Its module (and three.js) is only
 *  fetched when that section is about to scroll into view. */
function initArtifact(ctx) {
  const canvas = document.querySelector('[data-artifact3d]');
  if (!canvas || ctx.tier === 0 || ctx.reduced || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    if (ctx.tier === 0) return;
    import('./webgl/section-artifact.js')
      .then((m) => { ctx.artifact = m.init(ctx, canvas); })
      .catch(() => { /* additive: the page is complete without it */ });
  }, { rootMargin: '800px 0px' });
  io.observe(canvas);
}

/** Runtime tier demotion from the FPS sampler. */
function demote(newTier) {
  if (!ctx || newTier >= ctx.tier) return;
  ctx.tier = newTier;
  document.documentElement.dataset.tier = String(newTier);
  if (newTier === 0) {
    try { ctx.artifact && ctx.artifact.dispose(); } catch (_) {}
    ctx.artifact = null;
  }
}

/**
 * Draw-a-path intro. The CK strokes draw, then the panel wipes away. Plays once
 * per session (see the inline script in <head>); never waits on window load.
 * Returns a promise that resolves as the wipe starts, so the hero can enter.
 */
function playIntro() {
  const loader = document.getElementById('pageLoader');
  if (!loader || !document.documentElement.classList.contains('has-intro')) return Promise.resolve();
  const done = () => loader.setAttribute('data-done', 'true');
  const paths = loader.querySelectorAll('[data-loader-path]');
  if (ctx.tier === 0 || ctx.reduced || !paths.length) { done(); return Promise.resolve(); }

  return new Promise((resolve) => {
    gsap.set(paths, { drawSVG: '0%' });
    gsap.timeline()
      .to(paths, { drawSVG: '100%', duration: 0.4, ease: 'flow', stagger: 0.05 })
      .add(resolve)
      .to(loader, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.4, ease: 'flow', onComplete: done }, '<');
  });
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
