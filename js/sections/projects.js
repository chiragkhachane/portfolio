/* ============================================================
   js/sections/projects.js - "Operating Theatre"
  Pinned horizontal gallery of 4 flagships (desktop, tier>=1),
   vertical stack on mobile/reduced-motion. Count-up metrics,
   generative canvas placeholders, lazy iframes, build-log
   spotlight. All enhancement only; markup is visible without JS.

   CLIPPING FIX: each .case is sized to the EXACT measured viewport
   width and the track translates by whole-panel increments, so a
   centred panel always lands fully on-screen. ScrollTrigger snap
   keeps it from resting mid-transition. Panels also carry their own
   inner gutters in CSS, so the body never sits flush against the
   clipped edge. When the pinned gallery is NOT active the CSS turns
   the track into a native scroll-snap carousel (still no clipping).
   ============================================================ */

import * as flow from '../motion/flow.js';

export function init(ctx) {
  const { gsap, ScrollTrigger } = ctx;
  const root = document.querySelector('.s-projects');
  if (!root) return;

  const reduced = ctx.reduced || ctx.tier === 0;

  // -------- 1. lazy-load iframes (all tiers, when in view) --------
  initLazyFrames(root, reduced);

  // -------- 2. generative canvas placeholders --------
  // On reduced/tier-0 we still draw one static frame (no rAF loop).
  initCanvases(root, ctx, reduced);

  // -------- 3. count-up metrics (IntersectionObserver-gated) --------
  initCountUps(root, gsap, reduced);

  // -------- 4. build-log spotlight (tier 1 pointer only) --------
  if (!reduced && ctx.tier === 1) initSpotlight(root);

  // -------- 4b. gentle layered parallax on the build-log grid --------
  // Subtle, scrub-linked drift so the tail of the section flows with scroll.
  if (!reduced) {
    const grid = root.querySelector('.buildlog__grid');
    flow.parallax(grid, { from: 8, to: -8, ctx });
  }

  // -------- 5. theatre: pinned h-scroll vs. native snap stack --------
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
   ============================================================ */
function setupPinnedGallery(root, ctx) {
  const { gsap } = ctx;
  window.__projectsGalleryVersion = 'native-fixed-loop-v2';
  const theatre = root.querySelector('[data-theatre]');
  const rail = root.querySelector('[data-rail]');
  const viewport = root.querySelector('[data-viewport]');
  const track = root.querySelector('[data-track]');
  const panels = gsap.utils.toArray('.case', track);
  const segs = gsap.utils.toArray('.rail__seg', root);
  if (!theatre || !rail || !viewport || !track || panels.length === 0) return;

  const n = panels.length;

  theatre.setAttribute('data-native-pin', '');
  viewport.setAttribute('data-pinned', '');

  let sticky = theatre.querySelector('.s-projects__sticky');
  const createdSticky = !sticky;
  if (!sticky) {
    sticky = document.createElement('div');
    sticky.className = 's-projects__sticky';
    theatre.insertBefore(sticky, rail);
    sticky.appendChild(rail);
    sticky.appendChild(viewport);
  }

  // Track travel = (n - 1) full panel widths. Whole-panel increments
  // guarantee each panel rests dead-centre in the viewport.
  const distance = () => viewport.clientWidth * (n - 1);

  // Gentle layered parallax INSIDE each panel: the device frame drifts a
  // touch slower than the body as a panel crosses the viewport, giving the
  // pinned track a sense of depth. Driven off native scroll progress.
  const frames = panels.map((p) => p.querySelector('.case__frame'));
  const bodies = panels.map((p) => p.querySelector('.case__body'));

  let activeIdx = -1;
  const setActive = (idx) => {
    if (idx === activeIdx) return;
    activeIdx = idx;
    segs.forEach((s, i) => {
      const on = i === idx;
      s.classList.toggle('is-active', on);
      if (on) s.setAttribute('aria-current', 'true');
      else s.removeAttribute('aria-current');
    });
  };

  const update = () => {
    const travel = distance();
    const start = theatre.getBoundingClientRect().top + window.scrollY;
    const end = start + travel;
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const theatreRect = theatre.getBoundingClientRect();
    const progress = travel > 0
      ? gsap.utils.clamp(0, 1, (y - start) / travel)
      : 0;
    const pos = progress * (n - 1);
    const idx = Math.round(pos);

    if (y < start) {
      window.__projectsGalleryState = { y, start, end, progress, mode: 'before' };
      sticky.classList.remove('is-fixed', 'is-after');
      sticky.style.left = '';
      sticky.style.width = '';
    } else if (y <= end) {
      window.__projectsGalleryState = { y, start, end, progress, mode: 'fixed' };
      sticky.classList.add('is-fixed');
      sticky.classList.remove('is-after');
      sticky.style.left = theatreRect.left + 'px';
      sticky.style.width = theatreRect.width + 'px';
    } else {
      window.__projectsGalleryState = { y, start, end, progress, mode: 'after' };
      sticky.classList.remove('is-fixed');
      sticky.classList.add('is-after');
      sticky.style.left = '';
      sticky.style.width = '';
    }

    track.style.transform = `translate3d(${-progress * travel}px, 0, 0)`;
    setActive(Math.min(n - 1, Math.max(0, idx)));

    segs.forEach((s, i) => {
      const fill = s.querySelector('.rail__fill');
      if (!fill) return;
      const p = Math.max(0, Math.min(1, pos - i + 1));
      fill.style.width = (p * 100).toFixed(2) + '%';
    });

    panels.forEach((panel, i) => {
      const near = 1 - Math.min(1, Math.abs(pos - i));
      const overlay = panel.querySelector('.case__canvas:not(.case__canvas--full)');
      if (overlay) overlay.style.opacity = (near * 0.5).toFixed(3);
      const off = Math.min(1, Math.abs(pos - i));
      const fr = frames[i];
      const bd = bodies[i];
      if (fr) gsap.set(fr, { yPercent: off * -4, force3D: true });
      if (bd) gsap.set(bd, { yPercent: off * 3, force3D: true });
      gsap.set(panel, { opacity: 0.4 + near * 0.6 });
    });
  };

  const sizePanels = () => {
    const vw = viewport.clientWidth;
    panels.forEach((p) => p.style.setProperty('--case-w', vw + 'px'));
    theatre.style.height = (sticky.offsetHeight + distance()) + 'px';
    update();
  };

  sizePanels();
  window.__projectsGalleryUpdate = update;

  setActive(0);

  // --- navigation: scroll the page so the pin lands on a given panel ---
  const goTo = (idx) => {
    const clamped = Math.max(0, Math.min(n - 1, idx));
    const target = n > 1 ? clamped / (n - 1) : 0; // panel-centre progress
    const start = theatre.getBoundingClientRect().top + window.scrollY;
    const scrollY = start + distance() * target;
    window.scrollTo({ top: scrollY, behavior: 'smooth' });
  };

  // clickable segments (still real anchors for no-JS / crawl)
  const segHandlers = [];
  segs.forEach((s, i) => {
    const h = (e) => { e.preventDefault(); goTo(i); };
    s.addEventListener('click', h);
    segHandlers.push([s, h]);
  });

  // arrow-key nav when the theatre region is focused (no scroll trap:
  // up/down and tab still scroll/navigate normally)
  const onKey = (e) => {
    const r = theatre.getBoundingClientRect();
    const active = r.top <= 1 && r.bottom >= window.innerHeight;
    if (!active) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(activeIdx + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(activeIdx - 1); }
  };
  theatre.addEventListener('keydown', onKey);
  theatre.setAttribute('tabindex', '0');

  let raf = 0;
  let loop = 0;
  const onScroll = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      try { update(); }
      catch (err) { window.__projectsGalleryError = String(err && err.message ? err.message : err); }
    });
  };

  // keep panel sizing exact on resize
  const onResize = () => {
    sizePanels();
    update();
  };
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('scroll', update, true);
  window.addEventListener('wheel', update, { passive: true });
  window.addEventListener('touchmove', update, { passive: true });
  const interval = setInterval(update, 80);
  const tick = () => {
    try { update(); }
    catch (err) { window.__projectsGalleryError = String(err && err.message ? err.message : err); }
    loop = requestAnimationFrame(tick);
  };
  loop = requestAnimationFrame(tick);
  requestAnimationFrame(() => {
    sizePanels();
    update();
  });

  return () => {
    segHandlers.forEach(([s, h]) => s.removeEventListener('click', h));
    theatre.removeEventListener('keydown', onKey);
    theatre.removeAttribute('tabindex');
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('scroll', update, true);
    window.removeEventListener('wheel', update);
    window.removeEventListener('touchmove', update);
    clearInterval(interval);
    if (raf) cancelAnimationFrame(raf);
    if (loop) cancelAnimationFrame(loop);
    theatre.removeAttribute('data-native-pin');
    theatre.style.height = '';
    sticky.classList.remove('is-fixed', 'is-after');
    sticky.style.left = '';
    sticky.style.width = '';
    if (createdSticky) {
      theatre.insertBefore(rail, sticky);
      theatre.insertBefore(viewport, rail.nextSibling);
      sticky.remove();
    }
    viewport.removeAttribute('data-pinned');
    panels.forEach((p) => p.style.removeProperty('--case-w'));
    gsap.set(track, { clearProps: 'transform' });
    gsap.set(panels, { clearProps: 'opacity' });
    frames.forEach((f) => f && gsap.set(f, { clearProps: 'transform' }));
    bodies.forEach((b) => b && gsap.set(b, { clearProps: 'transform' }));
  };
}

/* ============================================================
   LAZY IFRAMES: only set src when the frame nears the viewport
   ============================================================ */
function initLazyFrames(root, reduced) {
  const frames = root.querySelectorAll('iframe[data-lazyframe]');
  if (!frames.length) return;

  const load = (f) => {
    if (f.dataset.loaded) return;
    // On reduced-motion the figma iframe is hidden (poster shown), skip it.
    if (reduced && f.classList.contains('case__iframe--figma')) return;
    const src = f.getAttribute('data-src');
    if (src) f.src = src;
    f.dataset.loaded = '1';
  };

  if (!('IntersectionObserver' in window)) {
    frames.forEach(load);
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { load(en.target); io.unobserve(en.target); }
    });
  }, { rootMargin: '300px' });
  frames.forEach((f) => io.observe(f));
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
        duration: 1.8,
        ease: 'expo.out', // long luxurious settle to match the flow north star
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
