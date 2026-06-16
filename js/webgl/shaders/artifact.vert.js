/* ============================================================
   shaders/artifact.vert.js — vertex shader for the section artifact.

   A wireframe polyhedron whose vertices are displaced by layered noise
   along their normal, so the solid breathes and ripples like a charged
   ink object. Edge endpoints carry an `aEdge` 0..1 ramp so the fragment
   shader can fade line ends and place the sparse signal-red accent.

   Uniforms:
     uTime      seconds (eased)
     uAmp       displacement amplitude 0..1 (rises with pointer proximity)
     uReveal    0..1 entrance reveal (scales + fades the object)
   ============================================================ */

export const vertexShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uAmp;
  uniform float uReveal;

  attribute float aEdge;   // 0..1 along-edge ramp (set per line endpoint)
  attribute float aSeed;   // per-vertex stable seed

  varying float vEdge;
  varying float vDepth;    // view-space depth for fog/fade
  varying float vPulse;    // displacement energy at this vertex

  // cheap hash-less smooth noise via stacked sines (no texture, fog-free)
  float wave(vec3 p, float t) {
    return
      sin(p.x * 1.7 + t * 0.9) * 0.5 +
      sin(p.y * 2.3 - t * 0.7) * 0.35 +
      sin(p.z * 1.1 + t * 1.3) * 0.4 +
      sin((p.x + p.z) * 0.8 + t * 0.5) * 0.25;
  }

  void main() {
    vEdge = aEdge;

    vec3 n = normalize(position + 1e-5);
    float t = uTime;

    // layered displacement along the radial normal; amplitude rises with uAmp
    float disp = wave(position * 1.15, t) + wave(position * 2.6 + aSeed * 6.2831, t * 1.4) * 0.5;
    float energy = disp * (0.10 + uAmp * 0.42);
    vPulse = abs(disp);

    vec3 displaced = position + n * energy;

    // entrance reveal: scale up from a tucked core + slight settle wobble
    float rs = mix(0.55, 1.0, uReveal);
    displaced *= rs;

    vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
    vDepth = -mv.z;

    gl_Position = projectionMatrix * mv;
  }
`;
