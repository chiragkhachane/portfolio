/* ============================================================
   motion/tokens.js — JS mirror of the CSS motion vars so GSAP
   and CSS feel identical. Registers CustomEase 'ckOut'.
   ============================================================ */

import { gsap } from '../lib/gsap.js';
import { CustomEase } from '../lib/gsap.js';

gsap.registerPlugin(CustomEase);

// 'ckOut' mirrors --ease-out cubic-bezier(.16,1,.30,1).
// Guard against double-registration across hot module re-imports.
if (!CustomEase.get || !CustomEase.get('ckOut')) {
  try { CustomEase.create('ckOut', 'M0,0 C0.16,1 0.3,1 1,1'); } catch (_) {}
}

/** Easing curves (strings = CSS-equivalent cubic beziers; 'ckOut' = registered CustomEase). */
export const EASE = {
  out:   'ckOut',                       // primary reveal ease (= --ease-out)
  inOut: 'power2.inOut',                // ~ --ease-inout cubic-bezier(.65,0,.35,1)
  outRaw: 'cubic-bezier(0.16,1,0.30,1)',
};

/** Durations in SECONDS (GSAP uses seconds; CSS vars are in s too). */
export const DUR = {
  fast: 0.18,   // --dur-fast
  base: 0.32,   // --dur-base
  slow: 0.6,    // --dur-slow
  hero: 1.1,    // master hero beats
};

/** Stagger presets (seconds between items). */
export const STAGGER = {
  tight: 0.05,
  base:  0.08,
  loose: 0.12,
  lines: 0.07,   // per-line masked reveals
};

/** Default travel distances (px) for reveal types. */
export const DISTANCE = {
  up:    40,
  line:  '110%',  // mask translate for line reveals
  scale: 0.94,    // initial scale for scale reveals
};

export { gsap, CustomEase };
