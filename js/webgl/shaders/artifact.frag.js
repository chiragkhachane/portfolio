/* ============================================================
   shaders/artifact.frag.js — fragment shader for the section artifact.

   Soft, round monochrome motes that fade with view depth, so the depth field
   recedes into the section ground. A SPARSE few motes (aAccent==1) carry a
   restrained signal-red; everything else is quiet ink/bone. No traveling band,
   no sweep — the accent is static and rare, so the field never pulls the eye.
   Transparent: the same module reads on a WHITE or a BLACK section (the ink
   color is supplied as a uniform by JS).

   Uniforms:
     uInk       base mote color (near-ink on white, near-bone on black)
     uAccent    signal-red accent color (used only by the sparse red motes)

   Varyings:
     vFade      depth * reveal opacity
     vAccent    0 = ink mote, 1 = red mote
   ============================================================ */

export const fragmentShader = /* glsl */ `
  precision mediump float;

  uniform vec3 uInk;
  uniform vec3 uAccent;

  varying float vFade;
  varying float vAccent;

  void main() {
    // round, soft-edged points (no hard squares / no sharp lines).
    vec2 d = gl_PointCoord - 0.5;
    float r = dot(d, d);
    float mask = smoothstep(0.25, 0.03, r);
    if (mask < 0.01) discard;

    vec3 col = mix(uInk, uAccent, vAccent);

    // ink motes stay whisper-quiet; the rare red motes read a touch stronger.
    float base = mix(0.26, 0.5, vAccent);
    float alpha = vFade * base * mask;

    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;
