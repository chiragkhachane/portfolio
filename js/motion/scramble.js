/* ============================================================
   motion/scramble.js — text scramble-decode effect.
   Pre-sizes the element to the final text width to avoid reflow/CLS.
   Tier 0 / reduced: sets final text instantly.
   Usage: scramble(el, 'AI', { tier, reduced }, { duration, autoplay })
   ============================================================ */

const GLYPHS = '!<>-_\\/[]{}—=+*^?#01';

/**
 * scramble(el, finalText, ctx, opts) -> { play() }
 * el       : target element (its textContent is replaced)
 * finalText: string to resolve to (defaults to el's data-text or textContent)
 * ctx      : { tier, reduced }
 * opts     : { duration (s, default .9), autoplay (bool, default true) }
 */
export function scramble(el, finalText, ctx = {}, opts = {}) {
  if (!el) return { play() {} };

  const target = finalText != null
    ? String(finalText)
    : (el.getAttribute('data-text') || el.textContent || '');

  // Pre-size: reserve final width so decoding doesn't shift layout.
  el.style.display = el.style.display || 'inline-block';
  el.style.minWidth = el.getBoundingClientRect().width
    ? `${Math.ceil(el.getBoundingClientRect().width)}px`
    : `${target.length}ch`;

  const instant = ctx.tier === 0 || ctx.reduced;
  if (instant) {
    el.textContent = target;
    return { play() { el.textContent = target; } };
  }

  const duration = (opts.duration != null ? opts.duration : 0.9) * 1000;

  function play() {
    const start = performance.now();
    const chars = target.split('');
    // per-char resolve time, slightly staggered
    const resolveAt = chars.map((_, i) =>
      duration * 0.35 + (i / Math.max(1, chars.length)) * duration * 0.65
    );

    function frame(now) {
      const t = now - start;
      let out = '';
      let done = true;
      for (let i = 0; i < chars.length; i++) {
        if (t >= resolveAt[i]) {
          out += chars[i];
        } else {
          done = false;
          out += chars[i] === ' '
            ? ' '
            : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
      }
      el.textContent = out;
      if (!done) requestAnimationFrame(frame);
      else el.textContent = target;
    }
    requestAnimationFrame(frame);
  }

  if (opts.autoplay !== false) play();
  return { play };
}
