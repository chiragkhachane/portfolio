/* ============================================================
   core/raf.js — single rAF loop driven by gsap.ticker.
   Drives: lenis.raf(t*1000) + an optional registered WebGL render fn.
   gsap.ticker.lagSmoothing(0). Pauses on tab hidden.
   ============================================================ */

import { gsap } from '../lib/gsap.js';

let _webglRenders = [];
let _lenis = null;
let _tickerFn = null;
let _paused = false;

/**
 * setWebglRender(fn) — register the WebGL render callback.
 * fn(time, deltaSeconds) is called every frame after Lenis raf.
 * Pass null to unregister (e.g. on dispose / demotion to tier 0).
 */
export function setWebglRender(fn) {
  // Add a render callback; multiple WebGL scenes (hero world + section artifact)
  // can share the single ticker. Passing null/non-fn clears all (tier-0 teardown).
  if (typeof fn === 'function') {
    if (!_webglRenders.includes(fn)) _webglRenders.push(fn);
  } else {
    _webglRenders = [];
  }
}

/**
 * initRaf({ lenis }) — start the single ticker loop.
 * Idempotent: a second call replaces the lenis reference but keeps one ticker.
 */
export function initRaf({ lenis } = {}) {
  _lenis = lenis || null;

  if (_tickerFn) return; // already running

  gsap.ticker.lagSmoothing(0);

  // gsap.ticker passes (time, deltaTime[ms], frame). time is in seconds.
  _tickerFn = (time, deltaMs) => {
    if (_paused) return;
    if (_lenis) _lenis.raf(time * 1000);
    if (_webglRenders.length) {
      const dt = (deltaMs || 16.67) / 1000;
      for (let i = 0; i < _webglRenders.length; i++) {
        try {
          _webglRenders[i](time, dt);
        } catch (_) {
          // A failing render must never kill scrolling.
        }
      }
    }
  };
  gsap.ticker.add(_tickerFn);

  // Pause heavy work when the tab is hidden.
  document.addEventListener('visibilitychange', () => {
    _paused = document.hidden;
    if (_paused) {
      gsap.ticker.sleep();
    } else {
      gsap.ticker.wake();
    }
  });
}

/** Update the Lenis instance the loop drives (e.g. after re-init). */
export function setLenis(lenis) {
  _lenis = lenis || null;
}
