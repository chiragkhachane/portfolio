/* ============================================================
   shaders/artifact.vert.js — vertex shader for the section artifact.

   A QUIET DEPTH FIELD. Each point starts at a fixed home position inside a
   wide, deep box and drifts almost imperceptibly through layered sine noise.
   No spin, no spikes, no sweeping accent — just slow atmosphere. The point
   size attenuates with view distance so the field reads as real depth, and a
   far/near fade dissolves both extremes into the section ground.

   Attributes (supplied by section-artifact.js):
     position   per-point home position (world units)
     aSeed      per-point stable phase 0..2pi
     aAccent    0 = ink mote, 1 = one of the sparse red motes

   Uniforms:
     uTime      seconds (eased)
     uReveal    0..1 entrance reveal (fades the field in)
     uPointer   normalized pointer (-1..1) for a faint parallax push
     uDpr       device pixel ratio (point sizes stay crisp on retina)
     uSize      base point size
     uNear/uFar view-distance band where points are present
   ============================================================ */

export const vertexShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uReveal;
  uniform vec2  uPointer;
  uniform float uDpr;
  uniform float uSize;
  uniform float uNear;
  uniform float uFar;

  attribute float aSeed;
  attribute float aAccent;

  varying float vFade;     // depth + reveal fade
  varying float vAccent;   // pass red flag through

  void main() {
    vAccent = aAccent;

    vec3 pos = position;
    float t = uTime;

    // slow, layered drift — long periods, tiny amplitude. Calm, not busy.
    pos.x += sin(t * 0.07 + aSeed) * 0.55;
    pos.y += cos(t * 0.06 + aSeed * 1.3) * 0.45
           + sin(t * 0.03 + pos.x * 0.15) * 0.30;
    pos.z += sin(t * 0.05 + aSeed * 0.7) * 0.40;

    // faint pointer parallax: nearer points lean a touch more than far ones.
    float lean = (pos.z + 12.0) / 24.0;            // 0 far .. 1 near
    pos.x += uPointer.x * lean * 0.6;
    pos.y += -uPointer.y * lean * 0.4;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    // present in a depth band; both ends fade into the ground.
    float viewDist = -mv.z;
    float near = smoothstep(uNear - 2.0, uNear + 2.0, viewDist);
    float far  = smoothstep(uFar, uFar - 6.0, viewDist);
    float depthFade = near * far;

    vFade = depthFade * uReveal;

    // perspective-attenuated, DPR-aware point size (red motes a hair larger).
    float sz = uSize * uDpr * (1.0 + aAccent * 0.4);
    gl_PointSize = sz * (70.0 / max(viewDist, 1.0));
  }
`;
