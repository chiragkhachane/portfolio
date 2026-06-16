/* ============================================================
   webgl/section-artifact.js — the SECOND, smaller bespoke 3D world.

   A distinct counterpart to the hero point-lattice: a slowly turning
   WIREFRAME POLYHEDRON ("ink monolith") whose surface ripples with a
   vertex-shader displacement and carries one travelling signal-red
   accent along its edges. Tasteful, monochrome, non-cliche (no
   particles / aurora / beams / globe). Cursor-reactive (proximity
   raises the displacement amplitude and steers the tilt). Cheap,
   tier-gated, reduced-motion-safe, dispose-safe, transparent — so the
   same artifact reads on either a WHITE or a BLACK section.

   Intended placement: an OPTIONAL divider/feature object between a white
   and a black section, or beside the About column. It is purely additive
   and degrades to nothing when 3D is unavailable.

   ── MOUNT CONVENTION (for Integration) ───────────────────────────────
   Place a canvas anywhere a section wants the artifact:

     <canvas class="artifact-canvas" data-artifact3d
             data-artifact-theme="auto"
             aria-hidden="true"></canvas>

   CSS should give the canvas an explicit box (it sizes to its own box,
   NOT the window), e.g. position:absolute; inset:0; pointer-events:none;
   z-index:0 inside a positioned wrapper, behind the section content.

     - data-artifact3d           required marker selector
     - data-artifact-theme       "light" | "dark" | "auto" (default auto)
                                 picks the ink color. "auto" reads the
                                 nearest [data-theme] ancestor: dark
                                 section -> bone lines, white -> ink lines.

   ── LOADING (recommended, mirrors hero-world) ────────────────────────
   This module is NOT auto-wired by main.js (main.js owns the single
   hero render slot). A section module (e.g. js/sections/about.js) should
   lazy-load it, tier/reduced gated, after window.load:

     if (ctx.tier >= 1 && !ctx.reduced) {
       const c = document.querySelector('[data-artifact3d]');
       if (c) import('../webgl/section-artifact.js')
         .then(m => { const w = m.init(ctx, c); if (w) window.__artifact3d = w; })
         .catch(() => {});
     }

   It self-drives its own rAF loop, gated by an IntersectionObserver, so
   it spends ZERO frames while off-screen and never competes with the hero
   render slot. Call dispose() on teardown / tier-0 demotion.

   ── PUBLIC API ───────────────────────────────────────────────────────
     init(ctx, canvas) -> { render, resize, dispose } | null
       ctx    = { tier, reduced, gsap, ScrollTrigger, lenis }
       returns null when 3D should not run (page is unaffected)

     world.render(time, dt)  advance + draw one frame. Driven internally;
                             also callable by an external loop if a caller
                             prefers to own the rAF (set opts via the
                             canvas attribute data-artifact-extdrive="1"
                             to suppress the internal loop).
     world.resize()          re-fit to the canvas box (also auto on resize)
     world.dispose()         full GPU teardown + listener cleanup
   ============================================================ */

import * as THREE from 'three';
import { vertexShader } from './shaders/artifact.vert.js';
import { fragmentShader } from './shaders/artifact.frag.js';

export function init(ctx, canvas) {
  if (!ctx || ctx.tier === 0 || ctx.reduced) return null;
  if (!canvas) return null;

  const isLow = ctx.tier >= 2;
  const DPR_CAP = isLow ? 1.0 : 1.75;
  const externallyDriven = canvas.dataset.artifactExtdrive === '1';

  // ---- Colors (theme-aware, transparent ground) -------------------------
  // Reads tokens-aligned constants. Ink flips with the host section theme so
  // the artifact reads on white (near-ink lines) or black (near-bone lines).
  const themeAttr = (canvas.dataset.artifactTheme || 'auto').toLowerCase();
  let isDark;
  if (themeAttr === 'dark') isDark = true;
  else if (themeAttr === 'light') isDark = false;
  else {
    // auto: nearest [data-theme] ancestor decides
    const host = canvas.closest('[data-theme="dark"]');
    isDark = !!host;
  }
  const inkColor = new THREE.Color(isDark ? 0xf2efe9 : 0x0a0a0a); // bone / ink
  const accentColor = new THREE.Color(0xe5331a);                  // signal red

  // ---- Renderer ----------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !isLow,
      powerPreference: isLow ? 'low-power' : 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });
  } catch (_) {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));

  // ---- Scene + camera ----------------------------------------------------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 6.2);

  // ---- Geometry: wireframe polyhedron with per-endpoint edge ramp --------
  // Build a low-detail icosahedron, derive a WireframeGeometry (unique edges),
  // then tag each line endpoint with an `aEdge` 0..1 ramp and a stable `aSeed`.
  const detail = isLow ? 0 : 1;          // 0 = 20 faces, 1 = 80 faces
  const base = new THREE.IcosahedronGeometry(1.6, detail);
  const wire = new THREE.WireframeGeometry(base);
  base.dispose();

  const posAttr = wire.getAttribute('position');
  const segCount = posAttr.count / 2;     // two endpoints per segment
  const edgeArr = new Float32Array(posAttr.count);
  const seedArr = new Float32Array(posAttr.count);
  for (let s = 0; s < segCount; s++) {
    const seed = (Math.sin(s * 12.9898) * 43758.5453) % 1;
    const seedN = seed < 0 ? seed + 1 : seed;
    edgeArr[s * 2 + 0] = 0.0;            // ramp start
    edgeArr[s * 2 + 1] = 1.0;            // ramp end
    seedArr[s * 2 + 0] = seedN;
    seedArr[s * 2 + 1] = seedN;
  }
  wire.setAttribute('aEdge', new THREE.BufferAttribute(edgeArr, 1));
  wire.setAttribute('aSeed', new THREE.BufferAttribute(seedArr, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uAmp: { value: 0 },
      uReveal: { value: 0 },
      uInk: { value: inkColor },
      uAccent: { value: accentColor },
      uFogNear: { value: 3.0 },
      uFogFar: { value: 9.0 },
    },
  });

  const mesh = new THREE.LineSegments(wire, material);
  scene.add(mesh);

  // ---- State -------------------------------------------------------------
  let alive = true;
  let contextLost = false;
  let visible = !externallyDriven ? false : true;
  let rafId = 0;
  let lastT = 0;
  let elapsed = 0;

  let targetReveal = 0;
  let reveal = 0;
  let targetAmp = 0;
  let amp = 0;

  // pointer in canvas-local normalized coords (-1..1), plus proximity 0..1
  const targetPointer = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  let targetProx = 0;
  let prox = 0;

  // ---- Sizing (to the canvas box) ----------------------------------------
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 1);
    const h = Math.max(rect.height, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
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

  // ---- Pointer: canvas-local, with proximity falloff ---------------------
  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    targetPointer.x = nx;
    targetPointer.y = ny;
    // proximity: 1 inside the box, ramping to 0 a little outside it
    const inside = e.clientX >= rect.left - 80 && e.clientX <= rect.right + 80 &&
                   e.clientY >= rect.top - 80 && e.clientY <= rect.bottom + 80;
    const d = Math.max(Math.abs(nx), Math.abs(ny));
    targetProx = inside ? Math.max(0, 1 - Math.max(0, d - 1) * 1.2) : 0;
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  // ---- Visibility gate: zero frames while off-screen ---------------------
  let io = null;
  if (!externallyDriven && 'IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      for (const en of entries) visible = en.isIntersecting;
      if (visible) startLoop(); else stopLoop();
    }, { rootMargin: '120px' });
    io.observe(canvas);
  } else if (!externallyDriven) {
    visible = true;
  }

  // ---- Public setters ----------------------------------------------------
  function setReveal(v) { targetReveal = clamp01(v); }

  // ---- Frame -------------------------------------------------------------
  function render(time, dt) {
    if (!alive || contextLost) return;
    const d = Number.isFinite(dt) ? Math.min(dt, 0.05) : 0.0167;
    elapsed += d;

    const kSlow = 1 - Math.pow(0.02, d);
    const kPtr = 1 - Math.pow(0.0015, d);

    // auto-reveal on first visible frames
    if (targetReveal < 1) targetReveal = 1;
    reveal += (targetReveal - reveal) * kSlow;

    prox += (targetProx - prox) * kSlow;
    pointer.x += (targetPointer.x - pointer.x) * kPtr;
    pointer.y += (targetPointer.y - pointer.y) * kPtr;

    // amplitude rises with pointer proximity (idle baseline keeps it alive)
    targetAmp = 0.18 + prox * 0.82;
    amp += (targetAmp - amp) * kSlow;

    material.uniforms.uTime.value = elapsed;
    material.uniforms.uReveal.value = reveal;
    material.uniforms.uAmp.value = amp;

    // slow idle spin + pointer steer
    mesh.rotation.y += d * 0.18 + pointer.x * 0.012 * (0.4 + prox);
    mesh.rotation.x = Math.sin(elapsed * 0.12) * 0.18 - pointer.y * 0.22 * (0.4 + prox);

    renderer.render(scene, camera);
  }

  // ---- Internal rAF loop (visibility-gated) ------------------------------
  function tick(now) {
    if (!alive || contextLost || !visible) { rafId = 0; return; }
    const t = now * 0.001;
    const dt = lastT ? t - lastT : 0.0167;
    lastT = t;
    render(t, dt);
    rafId = requestAnimationFrame(tick);
  }
  function startLoop() {
    if (externallyDriven || rafId || !alive || contextLost) return;
    lastT = 0;
    rafId = requestAnimationFrame(tick);
  }
  function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }
  if (!externallyDriven && visible) startLoop();

  // pause/resume on tab visibility (battery-friendly)
  function onVisChange() {
    if (document.hidden) stopLoop();
    else if (visible) startLoop();
  }
  document.addEventListener('visibilitychange', onVisChange);

  // ---- Context loss / restore -------------------------------------------
  function onContextLost(e) {
    e.preventDefault();
    contextLost = true;
    stopLoop();
    canvas.style.opacity = '0';
  }
  function onContextRestored() {
    contextLost = false;
    canvas.style.opacity = '';
    try { resize(); } catch (_) {}
    if (!externallyDriven && visible) startLoop();
  }
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // ---- Dispose -----------------------------------------------------------
  function dispose() {
    if (!alive) return;
    alive = false;
    stopLoop();
    if (io) { try { io.disconnect(); } catch (_) {} io = null; }
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('visibilitychange', onVisChange);
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    try { wire.dispose(); } catch (_) {}
    try { material.dispose(); } catch (_) {}
    try { renderer.dispose(); } catch (_) {}
    try { renderer.forceContextLoss(); } catch (_) {}
    canvas.style.opacity = '';
  }

  setReveal(1);

  return { render, resize, dispose };
}

function clamp01(v) {
  v = +v;
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
