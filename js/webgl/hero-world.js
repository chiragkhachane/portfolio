/* ============================================================
   webgl/hero-world.js — bespoke hero 3D world: "INK VEIL".

   THREE r0.160. Mounts on the hero-local canvas (.hero-canvas / [data-hero3d]),
   sits BEHIND the portrait cutout, renders transparent so the WHITE hero shows
   through. Honors the locked direction (white base + black bands + ONE red).

   WHY THIS REPLACES THE OLD STREAMLINES
   -------------------------------------
   The previous world advected line trails on the CPU (shifting Float32 history
   every frame) and read as thin, scratchy, twitchy lines — "not awe-inspiring."
   This is a single, large, smoothly MORPHING DISPLACED SURFACE rendered as a
   fine field of points:
     - one high-res plane, displaced ENTIRELY on the GPU by layered curl-ish
       simplex noise (vertex shader) — so it is genuinely smooth and cheap,
       no per-frame CPU work, no allocations in the loop.
     - monochrome editorial: near-ink points on white, depth-faded so the far
       side of the swell dissolves into the page; ONE restrained signal-red rim
       picks out only the highest crests (a hair of red, never a fill/glow).
     - the surface breathes and flows like slow silk; it leans + parallaxes
       toward the pointer and LIFTS, thins and settles as the hero scrolls away.
   Distinctive & non-cliche: NOT particles-as-confetti, NOT a globe, NOT
   aurora/beams/sparkles/meteors. A quiet, technical, flowing ink field.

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

export function init(ctx, canvas) {
  if (!ctx || ctx.tier === 0 || ctx.reduced) return null;
  if (!canvas) return null;

  const isLow = ctx.tier >= 2;
  const DPR_CAP = isLow ? 1.0 : 1.75;

  // ---- Pre-flight context probe ------------------------------------------
  // THREE's WebGLRenderer constructor logs (does NOT throw) and floods the
  // console when the GPU refuses a context. Probe a throwaway context first; if
  // the machine can't make one, bail to the no-3D path silently.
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
  // r0.160's renderer does NOT throw on a refused context: it logs and hands
  // back a renderer with a null context. Guard explicitly so we bail clean.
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
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 9);
  // Look slightly down the swell so the morphing surface reads as a flowing
  // sheet receding into the page rather than a flat wall of dots.
  camera.lookAt(0, -0.6, 0);

  // ---- The morphing surface ----------------------------------------------
  // A wide plane subdivided into a fine grid; rendered as POINTS. All motion
  // happens on the GPU. SIZE chosen so the field comfortably overfills the
  // hero box at this camera distance.
  const SEG = isLow ? 120 : 200;            // grid resolution per axis
  const WIDTH = 26;
  const DEPTH = 18;
  const geometry = new THREE.PlaneGeometry(WIDTH, DEPTH, SEG, SEG);
  geometry.rotateX(-Math.PI * 0.5);          // lay the plane flat (xz), y = up
  // Center the sheet a touch below the camera target so crests rise into view.
  geometry.translate(0, -0.4, 0);

  const INK = new THREE.Color(0x0a0a0a);
  const RED = new THREE.Color(0xe5331a);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.NormalBlending,        // dark points on white => normal
    uniforms: {
      uTime:   { value: 0 },
      uReveal: { value: 0 },
      uScroll: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uInk:    { value: INK },
      uRed:    { value: RED },
      uDpr:    { value: Math.min(window.devicePixelRatio || 1, DPR_CAP) },
      uSize:   { value: isLow ? 1.7 : 2.0 },
    },
    vertexShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uReveal;
      uniform float uScroll;
      uniform vec2  uPointer;
      uniform float uDpr;
      uniform float uSize;

      varying float vCrest;   // 0..1 how high this point rides (drives red rim)
      varying float vFade;    // depth + reveal + scroll fade

      // ---- smooth 3D simplex noise (Ashima / Gustavson, public domain) ----
      vec4 permute(vec4 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
      vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
      float snoise(vec3 v){
        const vec2 C = vec2(1.0/6.0, 1.0/3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        vec3 i  = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);
        vec3 x1 = x0 - i1 + 1.0 * C.xxx;
        vec3 x2 = x0 - i2 + 2.0 * C.xxx;
        vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
        i = mod(i, 289.0);
        vec4 p = permute(permute(permute(
                   i.z + vec4(0.0, i1.z, i2.z, 1.0))
                 + i.y + vec4(0.0, i1.y, i2.y, 1.0))
                 + i.x + vec4(0.0, i1.x, i2.x, 1.0));
        float n_ = 1.0/7.0;
        vec3 ns = n_ * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);
        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);
        vec4 s0 = floor(b0)*2.0 + 1.0;
        vec4 s1 = floor(b1)*2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);
        vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
        p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
        vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
        m = m * m;
        return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
      }

      // layered fractal noise -> smooth rolling swell
      float swell(vec2 q, float t){
        float n  = snoise(vec3(q * 0.18, t * 0.10)) * 1.00;
        n += snoise(vec3(q * 0.42 + 11.0, t * 0.14)) * 0.45;
        n += snoise(vec3(q * 0.95 + 27.0, t * 0.18)) * 0.18;
        return n;
      }

      void main() {
        vec3 pos = position;          // flat plane in xz, y == 0
        vec2 q = pos.xz;
        float t = uTime;

        // pointer pushes a soft, slow hill toward the cursor (world units).
        vec2 pw = uPointer * vec2(7.0, 4.5);
        float pd = length(q - pw);
        float lean = exp(-pd * pd * 0.018);   // smooth gaussian bump

        float h = swell(q, t);
        h += lean * 0.9;

        // crest measure for the red rim (only the very top of the swell).
        vCrest = smoothstep(1.15, 2.0, h + lean * 1.2);

        // displace mostly in Y (the sheet rolls), with a touch of lateral
        // drift so it never looks like a static heightmap pumping in place.
        pos.y += h * 1.35;
        pos.x += snoise(vec3(q * 0.12, t * 0.07)) * 0.5;
        pos.z += t * 0.18;            // the whole field flows forward slowly
        pos.z = mod(pos.z + ${(DEPTH / 2).toFixed(1)}, ${DEPTH.toFixed(1)}) - ${(DEPTH / 2).toFixed(1)};

        // scroll lifts + tilts the sheet as the hero leaves.
        pos.y += uScroll * 3.2;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;

        // depth fade: far points dissolve into the page (1 near, 0 far).
        float viewDist = -mv.z;
        float depthFade = smoothstep(16.0, 4.0, viewDist);

        // reveal grows the field in; scroll thins it out.
        vFade = depthFade * uReveal * (1.0 - uScroll * 0.85);

        // point size: perspective attenuation + crest emphasis, DPR-aware.
        float sz = uSize * uDpr * (1.0 + vCrest * 0.6);
        gl_PointSize = sz * (60.0 / max(viewDist, 1.0));
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform vec3 uInk;
      uniform vec3 uRed;
      varying float vCrest;
      varying float vFade;
      void main() {
        // round, soft-edged points (no hard squares).
        vec2 d = gl_PointCoord - 0.5;
        float r = dot(d, d);
        float mask = smoothstep(0.25, 0.04, r);
        if (mask < 0.01) discard;

        // quiet ink everywhere; a HAIR of warm red only on the highest crests.
        vec3 col = mix(uInk, uRed, vCrest * 0.22);

        // base opacity is a faint veil so the headline reads crisp over it.
        float base = mix(0.085, 0.17, vCrest);
        float a = vFade * base * mask;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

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

  // ---- Render (driven by foundation rAF loop) ----------------------------
  function render(time, dt) {
    if (!alive || contextLost || !visible) return;
    const d = Number.isFinite(dt) ? Math.min(dt, 0.05) : 0.0167;
    elapsed += d;

    // ease reveal + pointer (frame-rate independent, long & smooth)
    reveal += (targetReveal - reveal) * (1 - Math.pow(0.05, d));
    pointer.x += (targetPointer.x - pointer.x) * (1 - Math.pow(0.0015, d));
    pointer.y += (targetPointer.y - pointer.y) * (1 - Math.pow(0.0015, d));

    const u = material.uniforms;
    u.uTime.value = elapsed;
    u.uReveal.value = reveal;
    u.uScroll.value = scroll;
    u.uPointer.value.set(pointer.x, -pointer.y);

    // gentle whole-field parallax of the camera toward the pointer + a slow
    // idle sway. Camera moves (not the geometry) so the swell stays anchored.
    const settle = 1 - scroll * 0.5;
    camera.position.x = pointer.x * 0.7 * settle + Math.sin(elapsed * 0.05) * 0.15;
    camera.position.y = -pointer.y * 0.45 * settle + Math.cos(elapsed * 0.04) * 0.10;
    camera.lookAt(0, -0.6 + scroll * 1.2, 0);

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
