/* ============================================================
   webgl/section-artifact.js — the SECOND, smaller bespoke 3D world.

   WHY THIS REPLACES THE OLD WIREFRAME MONOLITH
   --------------------------------------------
   The previous artifact was a wireframe icosahedron with a SHARP signal-red
   band sweeping its edges and a pointer-driven displacement that spiked the
   amplitude. Behind the Experience timeline it read as "distracting" — moving
   lines competing with the content the user is trying to read.

   This is the opposite: a QUIET DEPTH FIELD. A large, sparse cloud of fine
   points drifting almost imperceptibly through layered noise — a calm,
   low-contrast atmosphere that gives the dark band depth without ever pulling
   the eye. No sharp lines, no sweeping accent, no cursor spikes. It only
   barely parallaxes to the pointer and drifts on a long, slow cycle. Think
   "dust in a still room," not "charged object."

   Monochrome, transparent, tier-gated, reduced-motion-safe, dispose-safe — so
   it reads correctly on a WHITE or a BLACK section (ink flips by theme).

   ── MOUNT CONVENTION (for Integration) ───────────────────────────────
     <canvas class="artifact-canvas" data-artifact3d
             data-artifact-theme="auto" aria-hidden="true"></canvas>
   CSS gives the canvas an explicit box (it sizes to its own box, NOT the
   window): position:absolute; inset:0; pointer-events:none; z-index:0.
     - data-artifact3d        required marker selector
     - data-artifact-theme    "light" | "dark" | "auto" (default auto)
                              auto reads the nearest [data-theme] ancestor.

   ── LOADING (mirrors hero-world) ──────────────────────────────────────
   Self-driven rAF loop gated by an IntersectionObserver, so it spends ZERO
   frames off-screen and never competes with the hero render slot. main.js
   lazy-loads it tier/reduced gated. Call dispose() on teardown / tier-0.

   ── PUBLIC API (UNCHANGED) ────────────────────────────────────────────
     init(ctx, canvas) -> { render, resize, dispose } | null
     world.render(time, dt)  advance + draw one frame
     world.resize()          re-fit to the canvas box
     world.dispose()         full GPU teardown + listener cleanup
   ============================================================ */

import * as THREE from '../lib/three.js';
import { vertexShader } from './shaders/artifact.vert.js';
import { fragmentShader } from './shaders/artifact.frag.js';

export function init(ctx, canvas) {
  if (!ctx || ctx.tier === 0 || ctx.reduced) return null;
  if (!canvas) return null;

  const isLow = ctx.tier >= 2;
  const DPR_CAP = 1; // soft dust: extra pixels cost a lot and add nothing visible
  const externallyDriven = canvas.dataset.artifactExtdrive === '1';

  // ---- Colors (theme-aware, transparent ground) -------------------------
  const themeAttr = (canvas.dataset.artifactTheme || 'auto').toLowerCase();
  let isDark;
  if (themeAttr === 'dark') isDark = true;
  else if (themeAttr === 'light') isDark = false;
  else {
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
  let _gl = null;
  try { _gl = renderer.getContext && renderer.getContext(); } catch (_) { _gl = null; }
  if (!_gl || (typeof _gl.isContextLost === 'function' && _gl.isContextLost())) {
    try { renderer.dispose(); } catch (_) {}
    try { renderer.forceContextLoss(); } catch (_) {}
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));

  // ---- Scene + camera ----------------------------------------------------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  // ---- Geometry: a sparse, deep cloud of points -------------------------
  // Each point gets a random home position inside a wide, deep box and a
  // per-point seed. The vertex shader drifts it slowly through noise. No
  // CPU-side animation, no allocations per frame.
  const COUNT = isLow ? 900 : 1800;
  const SPREAD_X = 16;
  const SPREAD_Y = 9;
  const SPREAD_Z = 12;

  const home = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT);
  const accent = new Float32Array(COUNT);   // 0 = ink, 1 = the few red motes
  for (let i = 0; i < COUNT; i++) {
    home[i * 3 + 0] = (Math.random() * 2 - 1) * SPREAD_X;
    home[i * 3 + 1] = (Math.random() * 2 - 1) * SPREAD_Y;
    home[i * 3 + 2] = (Math.random() * 2 - 1) * SPREAD_Z;
    seed[i] = Math.random() * 6.2831853;
    // a sparse handful of red motes (about 2.5%), never grouped
    accent[i] = Math.random() < 0.025 ? 1 : 0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(home, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geometry.setAttribute('aAccent', new THREE.BufferAttribute(accent, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime:   { value: 0 },
      uReveal: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uInk:    { value: inkColor },
      uAccent: { value: accentColor },
      uDpr:    { value: Math.min(window.devicePixelRatio || 1, DPR_CAP) },
      uSize:   { value: isLow ? 1.6 : 1.9 },
      uNear:   { value: 4.0 },
      uFar:    { value: 22.0 },
    },
  });

  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false;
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

  // pointer in canvas-local normalized coords (-1..1) — used VERY gently.
  const targetPointer = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };

  // ---- Sizing (to the canvas box) ----------------------------------------
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 1);
    const h = Math.max(rect.height, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    material.uniforms.uDpr.value = dpr;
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

  // ---- Pointer: canvas-local, soft, used only for a faint parallax -------
  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    targetPointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    targetPointer.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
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

    const kSlow = 1 - Math.pow(0.05, d);
    const kPtr = 1 - Math.pow(0.002, d);   // very slow pointer follow

    if (targetReveal < 1) targetReveal = 1;
    reveal += (targetReveal - reveal) * kSlow;

    pointer.x += (targetPointer.x - pointer.x) * kPtr;
    pointer.y += (targetPointer.y - pointer.y) * kPtr;

    const u = material.uniforms;
    u.uTime.value = elapsed;
    u.uReveal.value = reveal;
    u.uPointer.value.set(pointer.x, pointer.y);

    // a barely-there camera parallax + a long, slow idle drift. No spin.
    camera.position.x = pointer.x * 0.5 + Math.sin(elapsed * 0.03) * 0.25;
    camera.position.y = -pointer.y * 0.3 + Math.cos(elapsed * 0.025) * 0.18;
    camera.lookAt(0, 0, 0);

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
    try { geometry.dispose(); } catch (_) {}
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
