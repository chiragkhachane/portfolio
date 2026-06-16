/* ============================================================
   shaders/artifact.frag.js — fragment shader for the section artifact.

   Monochrome ink lines that fade with view depth (so the back of the
   object recedes), with one restrained signal-red accent that travels
   slowly around the edges. Transparent: the section ground shows through,
   so the same module reads correctly on both the white and the black
   feature sections (the ink color is supplied as a uniform by JS).

   Uniforms:
     uInk       base line color (near-ink on white, near-bone on black)
     uAccent    signal-red accent color
     uTime      seconds (eased)
     uReveal    0..1 entrance reveal (fades line opacity)
     uFogNear   depth where lines are fully present
     uFogFar    depth where lines fade out
   ============================================================ */

export const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec3  uInk;
  uniform vec3  uAccent;
  uniform float uTime;
  uniform float uReveal;
  uniform float uFogNear;
  uniform float uFogFar;

  varying float vEdge;
  varying float vDepth;
  varying float vPulse;

  void main() {
    // depth fade: front edges crisp, back edges dissolve into the ground
    float fog = clamp((uFogFar - vDepth) / (uFogFar - uFogNear), 0.0, 1.0);

    // a slow band of signal-red that sweeps the edge ramp
    float band = uTime * 0.10;
    float pos = fract(vEdge * 1.0 + band);
    float accentMask = smoothstep(0.06, 0.0, abs(pos - 0.5) - 0.02);
    // energetic vertices glow a touch hotter
    accentMask = clamp(accentMask + vPulse * 0.12, 0.0, 1.0);

    vec3 col = mix(uInk, uAccent, accentMask * 0.9);

    // line alpha: depth fog * entrance reveal, ends slightly softer
    float endFade = smoothstep(0.0, 0.12, vEdge) * smoothstep(1.0, 0.88, vEdge);
    float alpha = fog * uReveal * (0.55 + 0.45 * endFade);
    alpha *= 0.7 + accentMask * 0.3;

    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;
