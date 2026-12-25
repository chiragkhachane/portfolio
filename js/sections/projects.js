/* ============================================================
   js/sections/projects.js - "Operating Theatre"
   Four flagship case studies: a sticky horizontal gallery on desktops
   tall enough to show one whole, a plain stack everywhere else. Plus
   count-up metrics, generative canvases and the build-log spotlight.
   All enhancement only; the markup is complete without JS.
   ============================================================ */

import * as flow from '../motion/flow.js';

export function init(ctx) {
  const { gsap, ScrollTrigger } = ctx;
  const root = document.querySelector('.s-projects');
  if (!root) return;

  const reduced = ctx.reduced || ctx.tier === 0;

  // -------- 1. generative canvas placeholders --------
  // On reduced/tier-0 we still draw one static frame (no rAF loop).
  initCanvases(root, ctx, reduced);

  // -------- 2. count-up metrics (IntersectionObserver-gated) --------
  initCountUps(root, gsap, reduced);

  // -------- 3. build-log spotlight (tier 1 pointer only) --------
  if (!reduced && ctx.tier === 1) initSpotlight(root);

  // -------- 3b. gentle layered parallax on the build-log grid --------
  // Subtle, scrub-linked drift so the tail of the section flows with scroll.
  if (!reduced) {
    const grid = root.querySelector('.buildlog__grid');
    flow.parallax(grid, { from: 8, to: -8, ctx });
  }

  // -------- 4. theatre: pinned h-scroll vs. native snap stack --------
  // gsap.matchMedia handles the desktop/mobile + reduced-motion split.
  if (!gsap || !ScrollTrigger) return;

  const mm = gsap.matchMedia();

  // Desktop, motion-OK, tier >= 1: pinned scrub gallery.
  mm.add(
    '(min-width: 901px) and (prefers-reduced-motion: no-preference)',
    () => {
      if (ctx.tier === 0) return; // extra guard
      return setupPinnedGallery(root, ctx);
    }
  );

  // Mobile / reduced-motion: CSS stacks the panels; nothing to do.
}

/* ============================================================
   PINNED HORIZONTAL GALLERY
   Sticky shell + a track driven by scroll position. It only turns on when the
   tallest case fits the window; otherwise the CSS stack stays, so no button or
   link can end up below the fold with no way to reach it.
   ============================================================ */
const HOLD = 0.22; // share of each step where a case rests before moving on

function setupPinnedGallery(root, ctx) {
  const { gsap, ScrollTrigger } = ctx;
  const theatre = root.querySelector('[data-theatre]');
  const sticky = root.querySelector('[data-sticky]');
  const viewport = root.querySelector('[data-viewport]');
  const track = root.querySelector('[data-track]');
  const rail = root.querySelector('[data-rail]');
  const panels = gsap.utils.toArray('.case', track);
  const segs = gsap.utils.toArray('.rail__seg', root);
  if (!theatre || !sticky || !viewport || !track || !rail || panels.length < 2) return undefined;

  const steps = panels.length - 1;
  const overlays = panels.map((p) => p.querySelector('.case__canvas:not(.case__canvas--full)'));
  let pinned = false;
  let travel = 0;
  let panelW = 0;
  let active = -1;
  let raf = 0;
  let disposed = false;

  // Scroll progress -> panel position, with a rest at every whole panel.
  const position = (progress) => {
    const raw = progress * steps;
    const i = Math.min(steps - 1, Math.floor(raw));
    const f = gsap.utils.clamp(0, 1, (raw - i - HOLD) / (1 - 2 * HOLD));
    return i + f * f * (3 - 2 * f);
  };

  const update = () => {
    raf = 0;
    if (!pinned) return;
    const pos = position(gsap.utils.clamp(0, 1, -theatre.getBoundingClientRect().top / travel));
    track.style.transform = `translate3d(${(-pos * panelW).toFixed(1)}px, 0, 0)`;
    panels.forEach((panel, i) => {
      const near = 1 - Math.min(1, Math.abs(pos - i));
      // dim only while a case is sliding; fully off-screen ones keep full contrast
      panel.style.opacity = near === 0 ? '1' : (0.35 + near * 0.65).toFixed(3);
      if (overlays[i]) overlays[i].style.opacity = (near * 0.5).toFixed(3);
    });
    segs.forEach((seg, i) => {
      seg.querySelector('.rail__fill').style.width = `${gsap.utils.clamp(0, 1, pos - i + 1) * 100}%`;
    });
    const idx = Math.round(pos);
    if (idx !== active) {
      active = idx;
      segs.forEach((seg, i) => {
        seg.classList.toggle('is-active', i === idx);
        if (i === idx) seg.setAttribute('aria-current', 'true');
        else seg.removeAttribute('aria-current');
      });
    }
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(update); };

  const unpin = () => {
    pinned = false;
    active = -1;
    theatre.removeAttribute('data-pinned');
    theatre.style.height = '';
    track.style.transform = '';
    panels.forEach((p) => { p.style.opacity = ''; p.style.removeProperty('--case-w'); });
  };

  const measure = () => {
    unpin();
    theatre.setAttribute('data-pinned', '');
    panelW = viewport.clientWidth;
    panels.forEach((p) => p.style.setProperty('--case-w', `${panelW}px`));
    const cs = getComputedStyle(sticky);
    const room = window.innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - rail.offsetHeight;
    const tallest = Math.max(...panels.map((p) => p.offsetHeight));
    if (tallest > room) { unpin(); return; }
    travel = steps * Math.min(panelW, window.innerHeight * 1.1);
    theatre.style.height = `${window.innerHeight + travel}px`;
    pinned = true;
    update();
  };

  const goTo = (idx, behavior = 'smooth') => {
    const i = gsap.utils.clamp(0, steps, idx);
    const top = theatre.getBoundingClientRect().top + window.scrollY + (travel * i) / steps;
    window.scrollTo({ top, behavior });
  };

  const cleanups = [];
  const on = (el, type, fn, opts) => {
    el.addEventListener(type, fn, opts);
    cleanups.push(() => el.removeEventListener(type, fn, opts));
  };
  segs.forEach((seg, i) => on(seg, 'click', (e) => {
    if (!pinned) return;
    e.preventDefault();
    history.replaceState(null, '', seg.getAttribute('href'));
    goTo(i);
  }));
  // Tabbing into an off-screen case brings that case into view.
  panels.forEach((panel, i) => on(panel, 'focusin', () => {
    if (pinned && i !== active) goTo(i, 'instant');
  }));
  on(rail, 'keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!pinned || !dir) return;
    e.preventDefault();
    const next = gsap.utils.clamp(0, steps, segs.indexOf(document.activeElement) + dir);
    segs[next].focus({ preventScroll: true });
    goTo(next);
  });
  on(window, 'scroll', queue, { passive: true });

  let lastW = window.innerWidth;
  let lastH = window.innerHeight;
  let timer = 0;
  on(window, 'resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (window.innerWidth === lastW && window.innerHeight === lastH) return;
      lastW = window.innerWidth;
      lastH = window.innerHeight;
      measure();
      ScrollTrigger.refresh();
    }, 120);
  }, { passive: true });

  // Pinned cases share one scroll position, so #case-... links need help.
  const followHash = () => {
    const i = panels.findIndex((p) => `#${p.id}` === location.hash);
    if (pinned && i >= 0) goTo(i, 'instant');
  };
  on(window, 'hashchange', followHash);

  measure();
  requestAnimationFrame(followHash);
  // Text wraps differently once the webfont is in, which can change what fits.
  if (document.fonts && document.fonts.status !== 'loaded') {
    document.fonts.ready.then(() => {
      if (disposed) return;
      measure();
      ScrollTrigger.refresh();
      followHash();
    });
  }

  return () => {
    disposed = true;
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    cleanups.forEach((fn) => fn());
    unpin();
  };
}

/* ============================================================
   COUNT-UP METRICS
   ============================================================ */
function initCountUps(root, gsap, reduced) {
  const els = gsap.utils.toArray('[data-countup]', root);
  els.forEach((el) => {
    // static metrics (e.g. "0→1") just stay as authored
    if (el.dataset.static) return;

    const from = parseFloat(el.dataset.from || '0');
    const to = parseFloat(el.dataset.to || '0');
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const fmt = (v) => prefix + v.toFixed(decimals) + suffix;

    if (reduced || !gsap) {
      el.textContent = fmt(to); // final value, no animation
      return;
    }

    el.textContent = fmt(from);
    const obj = { v: from };
    let played = false;
    const run = () => {
      if (played) return;
      played = true;
      gsap.to(obj, {
        v: to,
        duration: 1.4,
        ease: 'power3.out', // settles without lingering on the second-to-last number
        onUpdate: () => { el.textContent = fmt(obj.v); },
      });
    };

    if (!('IntersectionObserver' in window)) { run(); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { run(); io.disconnect(); }
      });
    }, { threshold: 0.4 });
    io.observe(el);
  });
}

/* ============================================================
   BUILD-LOG SPOTLIGHT (radial follows pointer; no blur)
   ============================================================ */
function initSpotlight(root) {
  const tiles = root.querySelectorAll('[data-spotlight]');
  tiles.forEach((tile) => {
    tile.addEventListener('pointermove', (e) => {
      const r = tile.getBoundingClientRect();
      tile.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
      tile.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
    });
  });
}

/* ============================================================
   GENERATIVE CANVAS PLACEHOLDERS
   waveform (Vantrexia) · constellation (MyTreks) · scatter (Risk)
   Token-colored, transform/opacity-free, rAF-throttled, paused
   off-screen. Reduced-motion: single static frame.
   ============================================================ */
function initCanvases(root, ctx, reduced) {
  const canvases = root.querySelectorAll('canvas[data-canvas]');
  if (!canvases.length) return;

  // resolve tokens once (read from the section root so theme-scoped
  // aliases resolve to whatever data-theme this section carries)
  const cs = getComputedStyle(root);
  const accent = (cs.getPropertyValue('--accent') || '#E5484D').trim();
  const ink = (cs.getPropertyValue('--text-soft') || '#8A8FA3').trim();
  const line = (cs.getPropertyValue('--line') || '#26262E').trim();
  const dim = (cs.getPropertyValue('--text-dim') || '#5A5E6B').trim();

  canvases.forEach((cv) => {
    const kind = cv.dataset.canvas;
    const cx = cv.getContext('2d');
    if (!cx) return;

    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return;
      w = r.width; h = r.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // seeded data for stable layout across frames
    const rng = mulberry32(kind === 'scatter' ? 7 : kind === 'constellation' ? 13 : 21);
    let stars = [];
    if (kind === 'constellation' || kind === 'scatter') {
      const count = kind === 'scatter' ? 90 : 26;
      for (let i = 0; i < count; i++) {
        stars.push({ x: rng(), y: rng(), r: rng(), hi: rng() > (kind === 'scatter' ? 0.9 : 0.75) });
      }
    }

    const draw = (t) => {
      if (!w || !h) { resize(); if (!w || !h) return; }
      cx.clearRect(0, 0, w, h);

      if (kind === 'waveform') {
        cx.lineWidth = 1.5;
        cx.strokeStyle = accent;
        cx.globalAlpha = 0.85;
        cx.beginPath();
        const mid = h * 0.5;
        for (let x = 0; x <= w; x += 2) {
          const k = x / w;
          // PPG-like double-bump pulse, scrolling
          const phase = (k * 6.2832 * 2) - t * 0.0018;
          const env = Math.exp(-Math.pow(((k * 3 % 1) - 0.45) * 3.5, 2));
          const y = mid - env * h * 0.32 * Math.sin(phase) - Math.sin(phase * 0.5) * 4;
          if (x === 0) cx.moveTo(x, y); else cx.lineTo(x, y);
        }
        cx.stroke();
        // baseline
        cx.globalAlpha = 0.3;
        cx.strokeStyle = line;
        cx.lineWidth = 1;
        cx.beginPath(); cx.moveTo(0, mid); cx.lineTo(w, mid); cx.stroke();
        cx.globalAlpha = 1;
      }

      else if (kind === 'constellation') {
        // path-finding constellation: nodes + nearest links
        const pts = stars.map((s) => ({ x: s.x * w, y: s.y * h, hi: s.hi }));
        cx.strokeStyle = line; cx.lineWidth = 1; cx.globalAlpha = 0.5;
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y;
            const d = Math.hypot(dx, dy);
            if (d < w * 0.16) {
              cx.globalAlpha = 0.4 * (1 - d / (w * 0.16));
              cx.beginPath(); cx.moveTo(pts[i].x, pts[i].y); cx.lineTo(pts[j].x, pts[j].y); cx.stroke();
            }
          }
        }
        cx.globalAlpha = 1;
        const pulse = reduced ? 0.6 : (0.5 + 0.5 * Math.sin(t * 0.0015));
        pts.forEach((p) => {
          cx.fillStyle = p.hi ? accent : ink;
          cx.globalAlpha = p.hi ? (0.7 + pulse * 0.3) : 0.55;
          cx.beginPath(); cx.arc(p.x, p.y, p.hi ? 3 : 1.6, 0, 6.2832); cx.fill();
        });
        cx.globalAlpha = 1;
      }

      else if (kind === 'scatter') {
        // risk-cohort scatter: axes + points, top decile accent
        cx.strokeStyle = line; cx.lineWidth = 1; cx.globalAlpha = 0.6;
        cx.beginPath();
        cx.moveTo(w * 0.08, h * 0.1); cx.lineTo(w * 0.08, h * 0.9); cx.lineTo(w * 0.94, h * 0.9);
        cx.stroke();
        cx.globalAlpha = 1;
        const px = w * 0.08, py = h * 0.9, pw = w * 0.86, ph = h * 0.8;
        stars.forEach((s, i) => {
          // correlated cloud: risk rises with utilization
          const ux = s.x;
          const uy = Math.min(1, s.y * 0.6 + ux * 0.5);
          const x = px + ux * pw;
          const y = py - uy * ph;
          const hi = uy > 0.78;
          cx.fillStyle = hi ? accent : dim;
          cx.globalAlpha = hi ? 0.95 : 0.5;
          const wob = reduced ? 0 : Math.sin(t * 0.0012 + i) * 1.2;
          cx.beginPath(); cx.arc(x + wob, y, hi ? 3.2 : 2, 0, 6.2832); cx.fill();
        });
        cx.globalAlpha = 1;
      }
    };

    // reduced-motion / tier-0: single static frame, no loop
    if (reduced) {
      requestAnimationFrame(() => { resize(); draw(0); });
      window.addEventListener('resize', () => { resize(); draw(0); }, { passive: true });
      return;
    }

    // animated loop, paused when off-screen
    let raf = 0, visible = false, start = performance.now();
    const loop = (now) => {
      raf = 0;
      if (!visible) return;
      draw(now - start);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        visible = en.isIntersecting;
        if (visible && !raf) raf = requestAnimationFrame(loop);
      });
    }, { threshold: 0.05 });
    io.observe(cv);
    window.addEventListener('resize', resize, { passive: true });
  });
}

/* small seeded PRNG so canvas layouts are stable per kind */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
