/* ============================================================
   webgl/hero-world.js — bespoke hero 3D world: "SIGNAL FLOW".

   THREE r0.160. Mounts on the hero-local canvas (.hero-canvas / [data-hero3d]),
   sits BEHIND the portrait cutout, renders transparent so the WHITE hero shows
   through. Honors the locked direction:
     - monochrome editorial: near-ink (#0A0A0A) streamlines on white, depth-faded,
       with ONE restrained signal-red filament. No fills/glows across the field.
     - distinctive & non-cliche: a generative 3D CURL-NOISE FLOW FIELD rendered as
       thin advected streamline ribbons (line trails) that braid and drift.
       NOT particles-as-points, NOT a globe, NOT aurora/beams/sparkles/meteors.
     - reacts to cursor (the flow leans + parallaxes toward the pointer) and to
       scroll (the field lifts, thins and settles as the hero leaves).

   Cheap & safe: a single THREE.LineSegments (one BufferGeometry, one draw call).
   Each frame we advect head points through curl noise and shift each streamline's
   point history down by one — a classic GPU-friendly trail buffer. A small custom
   ShaderMaterial fades each vertex by depth (far = invisible), by trail age
   (tail fades out), and by the global reveal. No per-frame allocations in the loop.

   Public API (main.js depends on it — DO NOT change the shape):
     init(ctx, canvas) -> world | null
     world.render(time, dt)
     world.setReveal(v 0..1)
     world.setScroll(p 0..1)
     world.dispose()

   Tier 0 / reduced-motion never reach here (main.js gates; we also bail).
   DPR-capped, sized to the canvas box, pauses when offscreen/hidden, handles
   webglcontextlost/restored, disposes all GPU resources.
   ============================================================ */

import * as THREE from 'three';
import { curl3 } from './lib/noise3.js';

export function init(ctx, canvas) {
  if (!ctx || ctx.tier === 0 || ctx.reduced) return null;
  if (!canvas) return null;

  const isLow = ctx.tier >= 2;
  const DPR_CAP = isLow ? 1.0 : 1.75;

  // ---- Pre-flight context probe ------------------------------------------
  // THREE's WebGLRenderer constructor logs (does NOT throw) and floods the
  // console when the GPU refuses a context — and it can be reached even on a
  // dead GPU via a forced ?tier=1 override that bypasses detectTier()'s
  // hasWebGL() gate. Probe a real context on a throwaway canvas first; if the
  // machine can't make one, bail to the no-3D path silently before THREE runs.
  try {
    const probe = document.createElement('canvas');
    const gl =
      probe.getContext('webgl2') ||
      probe.getContext('webgl') ||
      probe.getContext('experimental-webgl');
    if (!gl) return null;
    const ext = gl.getExtension && gl.getExtension('WEBGL_lose_context');
    if (ext && ext.loseContext) { try { ext.loseContext(); } catch (_) {} }
  } catch (_) {
    return null;
  }

  // ---- Renderer ----------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,                 // transparent: the white hero shows through
      antialias: !isLow,
      powerPreference: isLow ? 'low-power' : 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });
  } catch (_) {
    return null;
  }
  // THREE r0.160's WebGLRenderer constructor does NOT throw when the GPU
  // refuses a context (blocklisted driver, SwiftShader caveat, lost context):
  // it logs console.error and hands back a renderer with a null context. Guard
  // explicitly so we bail to the no-3D path instead of flooding render errors.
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
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 16);

  // ---- Flow-field configuration -----------------------------------------
  // LINES streamlines, each with STEPS history points => (STEPS-1) segments.
  const LINES = isLow ? 26 : 44;
  const STEPS = isLow ? 22 : 30;
  const SEGS = STEPS - 1;
  const VERTS = LINES * SEGS * 2;     // 2 endpoints per segment

  // Spatial extent the streamlines live in (roughly the camera frustum at z~0).
  const BOUND_X = 17;
  const BOUND_Y = 11;
  const BOUND_Z = 6;
  const SPEED = 1.7;                  // advection units / second
  const NOISE_SCALE = 0.09;           // lower = larger, smoother swirls

  // The single red filament index.
  const RED_LINE = (LINES * 0.5) | 0;

  // Per-streamline state: a ring of points (we shift instead of using a head index
  // to keep the segment build trivial). pts[line] is a Float32Array length STEPS*3.
  const heads = new Float32Array(LINES * 3);     // current head world position
  const trails = [];                             // trails[line] = Float32Array(STEPS*3)

  // Seed heads + fill trails with the head (lines "grow" from a point on reveal).
  for (let l = 0; l < LINES; l++) {
    const hx = (Math.random() * 2 - 1) * BOUND_X;
    const hy = (Math.random() * 2 - 1) * BOUND_Y;
    const hz = (Math.random() * 2 - 1) * BOUND_Z;
    heads[l * 3 + 0] = hx;
    heads[l * 3 + 1] = hy;
    heads[l * 3 + 2] = hz;
    const t = new Float32Array(STEPS * 3);
    for (let s = 0; s < STEPS; s++) {
      t[s * 3 + 0] = hx;
      t[s * 3 + 1] = hy;
      t[s * 3 + 2] = hz;
    }
    trails.push(t);
  }

  // ---- Geometry (one LineSegments, rebuilt each frame in place) ----------
  const positions = new Float32Array(VERTS * 3);
  const aAge = new Float32Array(VERTS);          // 0 at head .. 1 at tail
  const aSeed = new Float32Array(VERTS);          // 0 = ink line, 1 = red line

  // Static per-vertex attributes (age + seed); positions update every frame.
  {
    let v = 0;
    for (let l = 0; l < LINES; l++) {
      const seed = l === RED_LINE ? 1 : 0;
      for (let s = 0; s < SEGS; s++) {
        const a0 = s / SEGS;
        const a1 = (s + 1) / SEGS;
        aAge[v] = a0; aSeed[v] = seed; v++;
        aAge[v] = a1; aSeed[v] = seed; v++;
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aAge', new THREE.BufferAttribute(aAge, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));

  // ---- Material: depth + age + reveal fade, ink->red by seed -------------
  const INK = new THREE.Color(0x0a0a0a);
  const RED = new THREE.Color(0xe5331a);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.NormalBlending,   // dark lines on white => normal, not additive
    uniforms: {
      uReveal: { value: 0 },
      uInk: { value: INK },
      uRed: { value: RED },
      uFar: { value: camera.position.z + BOUND_Z },
      uNear: { value: camera.position.z - BOUND_Z },
    },
    vertexShader: /* glsl */ `
      attribute float aAge;
      attribute float aSeed;
      uniform float uReveal;
      uniform float uFar;
      uniform float uNear;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;

        // depth fade: viewZ runs negative away from camera. Map to 0..1 where
        // 1 = nearest plane, 0 = far plane.
        float viewZ = -mv.z;
        float depth = clamp((uFar - viewZ) / (uFar - uNear), 0.0, 1.0);
        float depthFade = smoothstep(0.0, 0.85, depth);

        // age fade: tail (aAge->1) thins out so trails dissolve.
        float ageFade = 1.0 - smoothstep(0.15, 1.0, aAge);

        vAlpha = depthFade * ageFade * uReveal;
        vSeed = aSeed;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform vec3 uInk;
      uniform vec3 uRed;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vec3 col = mix(uInk, uRed, vSeed);
        // ink lines stay quiet; the red filament reads a touch stronger.
        float base = mix(0.34, 0.62, vSeed);
        float a = vAlpha * base;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  scene.add(lines);

  // ---- State -------------------------------------------------------------
  let alive = true;
  let contextLost = false;
  let visible = true;
  let elapsed = 0;

  let targetReveal = 0;
  let reveal = 0;
  let scroll = 0;

  const targetPointer = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };

  // ---- Sizing (to the canvas box, not the window) ------------------------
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

  // Pause render when the hero canvas scrolls offscreen.
  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => { for (const e of entries) visible = e.isIntersecting; },
      { threshold: 0 }
    );
    io.observe(canvas);
  }

  // ---- Pointer parallax (native pointer; no custom cursor) ---------------
  function onPointerMove(e) {
    targetPointer.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    targetPointer.y = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  // ---- Public setters ----------------------------------------------------
  function setReveal(v) { targetReveal = clamp01(v); }
  function setScroll(p) { scroll = clamp01(p); }

  // ---- Advection + trail update -----------------------------------------
  // Shifts each trail down by one point and advects the head through curl noise.
  function step(d) {
    // Pointer biases the flow: streamlines lean toward the cursor a little.
    const biasX = pointer.x * 1.4;
    const biasY = -pointer.y * 1.0;
    const dist = SPEED * d;

    for (let l = 0; l < LINES; l++) {
      const t = trails[l];
      // shift history: copy [0..STEPS-2] forward into [1..STEPS-1]
      // (tail = oldest at end). Move backwards to avoid clobbering.
      for (let s = STEPS - 1; s > 0; s--) {
        t[s * 3 + 0] = t[(s - 1) * 3 + 0];
        t[s * 3 + 1] = t[(s - 1) * 3 + 1];
        t[s * 3 + 2] = t[(s - 1) * 3 + 2];
      }

      let hx = heads[l * 3 + 0];
      let hy = heads[l * 3 + 1];
      let hz = heads[l * 3 + 2];

      const c = curl3(hx * NOISE_SCALE, hy * NOISE_SCALE, hz * NOISE_SCALE + elapsed * 0.05);
      hx += (c.x + biasX * 0.18) * dist;
      hy += (c.y + biasY * 0.18 + 0.12) * dist;   // gentle upward drift
      hz += c.z * dist;

      // Wrap / respawn when a streamline drifts out of the volume, so the
      // field never depletes. Respawn at the opposite face for continuity.
      let wrapped = false;
      if (hx > BOUND_X) { hx = -BOUND_X; wrapped = true; } else if (hx < -BOUND_X) { hx = BOUND_X; wrapped = true; }
      if (hy > BOUND_Y) { hy = -BOUND_Y; wrapped = true; } else if (hy < -BOUND_Y) { hy = BOUND_Y; wrapped = true; }
      if (hz > BOUND_Z) { hz = -BOUND_Z; wrapped = true; } else if (hz < -BOUND_Z) { hz = BOUND_Z; wrapped = true; }

      heads[l * 3 + 0] = hx;
      heads[l * 3 + 1] = hy;
      heads[l * 3 + 2] = hz;

      if (wrapped) {
        // Snap the whole history to the new head so the streamline re-emerges
        // as a point at the far face instead of drawing one long segment
        // slashing across the field on the wrap frame.
        for (let s = 0; s < STEPS; s++) {
          t[s * 3 + 0] = hx;
          t[s * 3 + 1] = hy;
          t[s * 3 + 2] = hz;
        }
      } else {
        // newest point at index 0
        t[0] = hx; t[1] = hy; t[2] = hz;
      }
    }
  }

  // Build the LineSegments position buffer from the trail histories.
  function buildSegments() {
    let v = 0;
    for (let l = 0; l < LINES; l++) {
      const t = trails[l];
      for (let s = 0; s < SEGS; s++) {
        const i0 = s * 3;
        const i1 = (s + 1) * 3;
        positions[v * 3 + 0] = t[i0 + 0];
        positions[v * 3 + 1] = t[i0 + 1];
        positions[v * 3 + 2] = t[i0 + 2];
        v++;
        positions[v * 3 + 0] = t[i1 + 0];
        positions[v * 3 + 1] = t[i1 + 1];
        positions[v * 3 + 2] = t[i1 + 2];
        v++;
      }
    }
    posAttr.needsUpdate = true;
  }

  // ---- Render (driven by foundation rAF loop) ----------------------------
  function render(time, dt) {
    if (!alive || contextLost || !visible) return;
    const d = Number.isFinite(dt) ? Math.min(dt, 0.05) : 0.0167;
    elapsed += d;

    // ease reveal + pointer (frame-rate independent)
    reveal += (targetReveal - reveal) * (1 - Math.pow(0.02, d));
    pointer.x += (targetPointer.x - pointer.x) * (1 - Math.pow(0.0015, d));
    pointer.y += (targetPointer.y - pointer.y) * (1 - Math.pow(0.0015, d));

    step(d);
    buildSegments();

    // Reveal also fades the field; scroll thins + lifts it as the hero leaves.
    material.uniforms.uReveal.value = reveal * (1 - scroll * 0.85);

    // Pointer parallax of the whole field + a slow idle yaw.
    const settle = 1 - scroll * 0.5;
    lines.rotation.y = pointer.x * 0.14 * settle + Math.sin(elapsed * 0.06) * 0.03;
    lines.rotation.x = -pointer.y * 0.10 * settle + Math.cos(elapsed * 0.05) * 0.02;
    lines.position.y = scroll * 2.6;

    renderer.render(scene, camera);
  }

  // ---- Context loss / restore -------------------------------------------
  function onContextLost(e) {
    e.preventDefault();
    contextLost = true;
    canvas.style.opacity = '0';
  }
  function onContextRestored() {
    contextLost = false;
    canvas.style.opacity = '';
    try { resize(); } catch (_) {}
  }
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // ---- Dispose -----------------------------------------------------------
  function dispose() {
    if (!alive) return;
    alive = false;
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
    if (io) { try { io.disconnect(); } catch (_) {} io = null; }
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    try { geometry.dispose(); } catch (_) {}
    try { material.dispose(); } catch (_) {}
    try { renderer.dispose(); } catch (_) {}
    try { renderer.forceContextLoss(); } catch (_) {}
    canvas.style.opacity = '';
  }

  // Auto-reveal once mounted (hero JS may override via setReveal).
  setReveal(1);

  return { render, setReveal, setScroll, dispose };
}

function clamp01(v) {
  v = +v;
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
