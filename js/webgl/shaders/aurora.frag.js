/* ============================================================
   shaders/aurora.frag.js — dark "Aurora Field" fragment shader.

   A port + re-palette of the 21st.dev "Aurora Borealis" shader:
   an fbm "curtain of northern lights" plus a cursor-following
   white flare. Re-paletted to the Obsidian system:
     - deep obsidian base (#08080A / #0B0B0E)
     - flowing curtains graphite -> lime (--metal #8A8FA3 -> --accent #C8FF3D)
     - cursor flare in bright lime (--accent #C8FF3D)
   Adds a flowing-silk sine domain-warp for richness, scroll-driven
   upward dispersion + fade (uScroll), idle drift so a still cursor
   feels alive, plus in-shader vignette and subtle grain.

   The scene injects "#define AURORA_OCTAVES <n>" at the TOP of this
   source before compile: 5 on desktop (tier 1), 2 on mobile (tier 2).
   A safe default is provided so the file compiles standalone.
   ============================================================ */

export const fragmentShader = /* glsl */ `
  #ifndef AURORA_OCTAVES
  #define AURORA_OCTAVES 5
  #endif

  precision highp float;

  varying vec2 vUv;

  uniform float iTime;       // seconds
  uniform vec2  iResolution; // device pixels
  uniform vec2  iMouse;      // 0..1, y up (smoothed by JS)
  uniform float uReveal;     // 0..1 hero entrance reveal of the field
  uniform float uScroll;     // 0..1 global scroll progress (curtains disperse up + fade)

  // ---- Obsidian palette (sRGB-ish, linearised lightly below) -------------
  const vec3 OBSIDIAN = vec3(0.031, 0.031, 0.039); // #08080A base
  const vec3 METAL    = vec3(0.541, 0.561, 0.640); // #8A8FA3 graphite
  const vec3 LIME     = vec3(0.784, 1.000, 0.239); // #C8FF3D electric lime

  // ---- Hash / noise -------------------------------------------------------
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }

  // Smooth value noise.
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i + vec2(0.0, 0.0));
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Fractional Brownian motion — the "curtain" detail. Octaves injected by tier.
  float fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.55;
    float freq = 1.0;
    // Slow rotation per octave to break up axis-aligned banding.
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < AURORA_OCTAVES; i++) {
      sum += amp * vnoise(p * freq);
      p = rot * p;
      freq *= 2.0;
      amp *= 0.5;
    }
    return sum;
  }

  void main() {
    // Aspect-correct, centred coords. vUv is 0..1.
    vec2 uv = vUv;
    float aspect = iResolution.x / max(iResolution.y, 1.0);
    vec2 p = (uv - 0.5);
    p.x *= aspect;

    float t = iTime;

    // ---- Idle drift: keep the field alive even with a still cursor. ------
    // A slow lissajous the mouse term blends toward.
    vec2 idle = vec2(sin(t * 0.11) * 0.18, cos(t * 0.09) * 0.10) + 0.5;

    // Mouse in aspect space; fall back to idle when untouched (iMouse < 0).
    vec2 m = iMouse;
    bool hasMouse = m.x >= 0.0;
    vec2 mNorm = hasMouse ? m : idle;
    // Gentle pull toward idle so motion never fully stops.
    mNorm = mix(mNorm, idle, 0.18);
    vec2 mp = (mNorm - 0.5);
    mp.x *= aspect;

    // ---- Flowing-silk domain warp ---------------------------------------
    // Two crossed sine fields displace the sample point -> silky ribbons.
    vec2 warp;
    warp.x = sin(p.y * 3.0 + t * 0.40) * 0.22
           + sin(p.y * 7.0 - t * 0.23) * 0.08;
    warp.y = sin(p.x * 2.4 - t * 0.31) * 0.16
           + cos(p.x * 5.5 + t * 0.18) * 0.06;

    // Scroll lifts + stretches the curtains upward as you descend the page.
    float scroll = clamp(uScroll, 0.0, 1.0);
    vec2 sp = p;
    sp.y += scroll * 1.15;                 // push field up & out of frame
    sp.y *= (1.0 + scroll * 0.65);         // stretch vertically (disperse)

    // ---- Aurora curtains: vertical fbm bands that ripple sideways -------
    vec2 q = sp * vec2(1.6, 1.0) + warp;
    q.x += t * 0.06;                       // slow lateral drift
    float curtain = fbm(q + fbm(q * 0.5 + t * 0.05));

    // Shape into discrete vertical ribbons of light.
    float bands = fbm(vec2(sp.x * 1.2 + warp.x * 0.6, sp.y * 0.6 - t * 0.08));
    float aurora = curtain * (0.55 + 0.6 * bands);

    // Vertical falloff: brightest in the upper-mid band, fading toward edges.
    float vBand = smoothstep(-0.85, 0.15, sp.y) * smoothstep(0.95, 0.10, sp.y);
    aurora *= vBand;

    // Sharpen into wispy strands.
    aurora = pow(clamp(aurora, 0.0, 1.0), 1.6);

    // ---- Colour ramp: obsidian -> graphite metal -> electric lime -------
    vec3 col = OBSIDIAN;
    // Lower-energy haze leans metal/graphite.
    col = mix(col, METAL, smoothstep(0.05, 0.55, aurora) * 0.55);
    // High-energy crests bloom toward lime.
    col = mix(col, LIME, smoothstep(0.45, 0.95, aurora) * 0.85);

    // ---- Cursor-following white-hot lime flare --------------------------
    // smoothstep(0.3, 0.0, dist) per the source, re-tuned for our framing.
    float d = length(p - mp);
    float flare = smoothstep(0.34, 0.0, d);
    // A tighter white-hot core inside the lime flare.
    float core = smoothstep(0.10, 0.0, d);
    // Flare also energises the curtains it passes over (additive lime + white core).
    vec3 flareCol = mix(LIME, vec3(1.0), core * 0.7);
    col += flareCol * (flare * 0.55 + core * 0.45) * (0.5 + 0.5 * aurora);

    // ---- Scroll fade: curtains disperse and dim as you read on. ---------
    float scrollFade = 1.0 - scroll * 0.85;
    col = mix(OBSIDIAN, col, scrollFade);

    // ---- Reveal: ease the whole field in on hero entrance. --------------
    float reveal = clamp(uReveal, 0.0, 1.0);
    col = mix(OBSIDIAN, col, reveal);

    // ---- Vignette: hairline darkening at the frame edges. ---------------
    vec2 vd = uv - 0.5;
    float vig = smoothstep(0.95, 0.32, length(vd * vec2(aspect, 1.0)));
    col *= mix(0.62, 1.0, vig);

    // ---- Subtle film grain (animated, very low amplitude). --------------
    float grain = hash21(uv * iResolution.xy * 0.5 + fract(t) * 113.0);
    col += (grain - 0.5) * 0.025;

    // ---- Alpha: the canvas sits behind dark content, so we composite as
    // an additive-ish glow over the page's own --bg. Keep base near-zero so
    // the document background shows through; lift where the aurora lives.
    float lum = dot(col - OBSIDIAN, vec3(0.299, 0.587, 0.114));
    float alpha = clamp(
      reveal * (0.10 + aurora * 0.9 + flare * 0.6 + core * 0.5) * scrollFade,
      0.0, 1.0
    );
    // Add a faint always-present base wash so the field reads even in calm areas.
    alpha = max(alpha, reveal * 0.06 * scrollFade);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
  }
`;
