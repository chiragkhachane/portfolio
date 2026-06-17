/* ============================================================
   shaders/aurora.vert.js — fullscreen-quad vertex shader.
   Drives a single screen-filling triangle/quad under an ortho
   camera. Passes the 0..1 UV through; all work is in the fragment.
   ============================================================ */

export const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    // PlaneGeometry vertices are already in clip-friendly range when the
    // ortho camera is set to -1..1; we just pass position straight through.
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
