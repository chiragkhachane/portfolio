/* ============================================================
   webgl/scene.js — dark "Aurora Field" hero background (THREE).

   Owner: WebGL/GLSL engineer.
   A single fullscreen-quad THREE.ShaderMaterial drawn on #bg-canvas:
     - orthographic camera, alpha:true, transparent clear
     - DPR cap: min(dpr, 1.5) desktop (tier 1) / 1.0 mobile (tier 2)
     - fbm octaves: 5 desktop / 2 mobile (injected #define)
   Aurora Borealis port re-paletted to Obsidian (see shaders/aurora.frag.js):
   graphite->lime curtains + cursor-following lime flare + silk domain warp,
   scroll dispersion, idle drift, vignette + grain.

   Uniforms: iTime, iResolution, iMouse, uReveal, uScroll.
   Render is registered with the foundation's single rAF loop via
   setWebglRender(import from ../core/raf.js). NOTE: main.js ALSO registers
   the returned render() — we rely on that as the canonical path, but we
   self-register too so the helper API works even if main.js's wiring shifts.

   window.__aurora = { setReveal, setScroll, setMouse, distortRegion, dispose, render }.
   Never fetch three on tier 0 (main.js gates this; we also bail defensively).
   Handles webglcontextlost/restored, falling back gracefully (hides canvas).
   ============================================================ */

import * as THREE from 'three';
import { setWebglRender } from '../core/raf.js';
import { vertexShader } from './shaders/aurora.vert.js';
import { fragmentShader } from './shaders/aurora.frag.js';

/**
 * initAurora(ctx) -> aurora API | null
 * ctx = { tier, reduced, gsap, ScrollTrigger, lenis }
 */
export function initAurora(ctx) {
  // Defensive: never run WebGL on tier 0 / reduced motion.
  if (!ctx || ctx.tier === 0 || ctx.reduced) return null;

  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return null;

  const isMobile = ctx.tier >= 2;
  const OCTAVES = isMobile ? 2 : 5;
  const DPR_CAP = isMobile ? 1.0 : 1.5;

  // ---- Renderer ----------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: isMobile ? 'low-power' : 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });
  } catch (_) {
    return null; // No context — let the page render without the field.
  }

  renderer.setClearColor(0x000000, 0); // transparent clear
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));

  // ---- Scene + ortho camera + fullscreen quad ----------------------------
  const scene = new THREE.Scene();
  // Vertex shader writes clip-space directly, so the camera is nominal.
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const geometry = new THREE.PlaneGeometry(2, 2);

  const uniforms = {
    iTime: { value: 0 },
    iResolution: { value: new THREE.Vector2(1, 1) },
    iMouse: { value: new THREE.Vector2(-1, -1) }, // <0 => "untouched", shader uses idle drift
    uReveal: { value: 0 },
    uScroll: { value: 0 },
  };

  // Inject the tier-specific octave count at the top of the fragment source.
  const fragSrc = `#define AURORA_OCTAVES ${OCTAVES}\n` + fragmentShader;

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: fragSrc,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // Lighten/screen-like compositing so the field glows over the dark page
    // without darkening the document background.
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  // ---- State -------------------------------------------------------------
  let alive = true;
  let contextLost = false;
  let elapsed = 0;

  // Smoothed mouse (so the flare eases, not jumps). Target in 0..1, y up.
  const targetMouse = { x: -1, y: -1, has: false };
  const smoothMouse = { x: 0.5, y: 0.5 };

  // Reveal / scroll targets are lerped toward for buttery transitions.
  let targetReveal = 0;
  let targetScroll = 0;

  // ---- Sizing ------------------------------------------------------------
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
    renderer.setSize(w, h, false);
    const dpr = renderer.getPixelRatio();
    uniforms.iResolution.value.set(w * dpr, h * dpr);
  }
  resize();

  let resizeRaf = 0;
  function onResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      if (alive && !contextLost) resize();
    });
  }
  window.addEventListener('resize', onResize, { passive: true });

  // ---- Pointer (the foundation cursor layer may also track; we read raw
  // events directly so the flare works regardless of UI wiring). -----------
  function onPointerMove(e) {
    const x = e.clientX / Math.max(window.innerWidth, 1);
    // y up: invert so shader-space matches screen visual.
    const y = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
    targetMouse.x = x;
    targetMouse.y = y;
    targetMouse.has = true;
  }
  function onPointerLeave() {
    targetMouse.has = false; // shader falls back to idle drift
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('blur', onPointerLeave, { passive: true });

  // ---- distortRegion: lightweight slice / RGB-shift pulse ----------------
  // The projects gallery can call this with a DOMRect to "glitch" a region.
  // We translate it into a transient flare + scroll-energy bump localised to
  // that region's center. Kept intentionally cheap (a decaying pulse the
  // render loop consumes); never throws, safe to call any time.
  const distortPulses = [];
  function distortRegion(rect) {
    if (!alive || contextLost) return;
    if (!rect || typeof rect.left !== 'number') return;
    const cx = (rect.left + rect.width * 0.5) / Math.max(window.innerWidth, 1);
    const cyTop = (rect.top + rect.height * 0.5) / Math.max(window.innerHeight, 1);
    const cy = 1.0 - cyTop; // y up
    distortPulses.push({ x: cx, y: cy, life: 1.0 });
    // Cap so a spammy caller can't grow the array unbounded.
    if (distortPulses.length > 6) distortPulses.shift();
  }

  // ---- Public setters ----------------------------------------------------
  function setReveal(v) {
    targetReveal = clamp01(v);
  }
  function setScroll(p) {
    targetScroll = clamp01(p);
  }
  function setMouse(x, y) {
    // Accept 0..1 inputs (y up). Used by the foundation cursor layer if it wants.
    if (typeof x === 'number' && typeof y === 'number') {
      targetMouse.x = clamp01(x);
      targetMouse.y = clamp01(y);
      targetMouse.has = true;
    }
  }

  // ---- Render (driven by the single foundation rAF loop) -----------------
  function render(time, dt) {
    if (!alive || contextLost) return;

    const d = Number.isFinite(dt) ? Math.min(dt, 0.05) : 0.0167;
    elapsed += d;
    uniforms.iTime.value = elapsed;

    // Frame-rate-independent smoothing factors.
    const kMouse = 1 - Math.pow(0.0001, d); // snappy-ish flare follow
    const kSlow = 1 - Math.pow(0.02, d);     // gentle reveal/scroll ease

    // Mouse: lerp toward target if present; otherwise hand idle to the shader.
    if (targetMouse.has) {
      smoothMouse.x += (targetMouse.x - smoothMouse.x) * kMouse;
      smoothMouse.y += (targetMouse.y - smoothMouse.y) * kMouse;
      uniforms.iMouse.value.set(smoothMouse.x, smoothMouse.y);
    } else {
      uniforms.iMouse.value.set(-1, -1); // shader idle drift
    }

    // distortRegion pulses: temporarily steer the flare toward a region and
    // add scroll energy, decaying out. Cheap stand-in for a true slice pass.
    let scrollBoost = 0;
    if (distortPulses.length) {
      const pulse = distortPulses[distortPulses.length - 1];
      pulse.life -= d * 2.2;
      if (pulse.life <= 0) {
        distortPulses.pop();
      } else {
        const w = pulse.life;
        // Bias the flare toward the distorted region for the pulse duration.
        const mx = uniforms.iMouse.value.x < 0 ? pulse.x : uniforms.iMouse.value.x;
        const my = uniforms.iMouse.value.y < 0 ? pulse.y : uniforms.iMouse.value.y;
        uniforms.iMouse.value.set(
          mx + (pulse.x - mx) * w,
          my + (pulse.y - my) * w
        );
        scrollBoost = w * 0.12;
      }
    }

    uniforms.uReveal.value += (targetReveal - uniforms.uReveal.value) * kSlow;
    const scrollTarget = clamp01(targetScroll + scrollBoost);
    uniforms.uScroll.value += (scrollTarget - uniforms.uScroll.value) * kSlow;

    renderer.render(scene, camera);
  }

  // ---- Context loss / restore -------------------------------------------
  function onContextLost(e) {
    e.preventDefault();
    contextLost = true;
    // Hide gracefully; the page is fully readable without the field.
    canvas.style.opacity = '0';
  }
  function onContextRestored() {
    contextLost = false;
    canvas.style.opacity = '';
    try {
      resize();
    } catch (_) {}
  }
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // ---- Self-register render with the foundation rAF loop -----------------
  // main.js also calls setWebglRender(aurora.render); registering the same fn
  // twice is harmless (raf.js stores a single callback).
  try {
    setWebglRender(render);
  } catch (_) {}

  // ---- Dispose -----------------------------------------------------------
  function dispose() {
    if (!alive) return;
    alive = false;
    try { setWebglRender(null); } catch (_) {}
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerMove);
    document.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('blur', onPointerLeave);
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    try { geometry.dispose(); } catch (_) {}
    try { material.dispose(); } catch (_) {}
    try { renderer.dispose(); } catch (_) {}
    try { renderer.forceContextLoss(); } catch (_) {}
    canvas.style.opacity = '';
  }

  // ---- API ---------------------------------------------------------------
  const api = {
    setReveal,
    setScroll,
    setMouse,
    distortRegion,
    dispose,
    render,
  };

  // Auto-reveal if nobody drives setReveal (hero may; this is a safe default).
  setReveal(1);

  return api;
}

function clamp01(v) {
  v = +v;
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
