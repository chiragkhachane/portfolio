/* ============================================================
   core/tier.js — capability detection + runtime FPS sampler.
   Tier is decided ONCE at boot, frozen, passed to every module.
     0 = reduced-motion / save-data / no-WebGL  -> no WebGL, instant reveals, native scroll
     1 = desktop, fine pointer, capable GPU     -> full WebGL + cursor physics
     2 = mobile / coarse / low-power            -> lighter shader, damped interactions
   ============================================================ */

/** True if the user requests reduced motion. */
export function reduced() {
  return typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Returns true if a WebGL (1 or 2) context is creatable. */
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (c.getContext('webgl') || c.getContext('experimental-webgl') || c.getContext('webgl2'))
    );
  } catch (_) {
    return false;
  }
}

/**
 * detectTier() -> 0 | 1 | 2
 * Allows a URL override: ?tier=0|1|2 (useful for weak projector GPUs at events).
 */
export function detectTier() {
  // Explicit override for event safety.
  try {
    const q = new URLSearchParams(location.search).get('tier');
    if (q === '0' || q === '1' || q === '2') return Number(q);
  } catch (_) {}

  const conn = navigator.connection || navigator.webkitConnection || navigator.mozConnection;
  const saveData = !!(conn && conn.saveData);

  // Tier 0: any hard accessibility / data / capability blocker.
  if (reduced() || saveData || !hasWebGL()) return 0;

  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const small = typeof matchMedia === 'function' && matchMedia('(max-width: 768px)').matches;
  const lowCores = typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4;

  // Tier 2: mobile-ish / low-power.
  if (coarse || small || lowCores) return 2;

  // Tier 1: full experience.
  return 1;
}

/**
 * startFpsSampler(getTier, onDemote)
 * Samples FPS over rolling 3s windows. Demotes T1->T2 (<50fps), T2->T0 (<25fps).
 * getTier()  -> current tier number
 * onDemote(newTier) -> called once per demotion
 * Returns a stop() function.
 */
export function startFpsSampler(getTier, onDemote) {
  if (typeof getTier !== 'function' || typeof onDemote !== 'function') return () => {};
  if (getTier() === 0) return () => {};

  let frames = 0;
  let windowStart = performance.now();
  let rafId = 0;
  let stopped = false;
  const WINDOW = 3000;

  // rAF stops in a hidden tab. Without this reset, coming back to the page reads
  // as ~0 fps and demotes a perfectly capable machine.
  const restart = () => { frames = 0; windowStart = performance.now(); };
  document.addEventListener('visibilitychange', restart);

  function tick(now) {
    if (stopped) return;
    frames++;
    const elapsed = now - windowStart;
    if (elapsed >= WINDOW) {
      const fps = (frames * 1000) / elapsed;
      const tier = getTier();
      if (tier === 1 && fps < 50) {
        onDemote(2);
      } else if (tier === 2 && fps < 25) {
        onDemote(0);
        stopped = true;
        document.removeEventListener('visibilitychange', restart);
        return;
      }
      frames = 0;
      windowStart = now;
    }
    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  return function stop() {
    stopped = true;
    document.removeEventListener('visibilitychange', restart);
    cancelAnimationFrame(rafId);
  };
}
