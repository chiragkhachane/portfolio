/* ============================================================
   webgl/lib/noise3.js — tiny self-contained 3D simplex noise + curl.

   Ported from Stefan Gustavson's public-domain simplex noise (the standard
   reference implementation), trimmed to 3D and wrapped so the hero world can
   advect streamlines through a smooth, divergence-light "curl" flow field
   WITHOUT pulling an npm dependency. No import-time side effects beyond
   building the permutation tables once.

   Exports:
     noise3(x, y, z) -> [-1, 1]   smooth 3D simplex noise
     curl3(x, y, z, eps?) -> {x,y,z}  curl of a vector noise field (looks like
                                      a swirling, incompressible flow)
   ============================================================ */

const grad3 = new Float32Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0,
  1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1,
  0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1,
]);

// Deterministic permutation table (classic Perlin/Simplex perm), doubled to
// avoid index wrapping in the hot loop.
const PERM_SRC = [
  151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140, 36,
  103, 30, 69, 142, 8, 99, 37, 240, 21, 10, 23, 190, 6, 148, 247, 120, 234, 75, 0,
  26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32, 57, 177, 33, 88, 237, 149, 56,
  87, 174, 20, 125, 136, 171, 168, 68, 175, 74, 165, 71, 134, 139, 48, 27, 166, 77,
  146, 158, 231, 83, 111, 229, 122, 60, 211, 133, 230, 220, 105, 92, 41, 55, 46, 245,
  40, 244, 102, 143, 54, 65, 25, 63, 161, 1, 216, 80, 73, 209, 76, 132, 187, 208, 89,
  18, 169, 200, 196, 135, 130, 116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64,
  52, 217, 226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212, 207, 206,
  59, 227, 47, 16, 58, 17, 182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44,
  154, 163, 70, 221, 153, 101, 155, 167, 43, 172, 9, 129, 22, 39, 253, 19, 98, 108, 110,
  79, 113, 224, 232, 178, 185, 112, 104, 218, 246, 97, 228, 251, 34, 242, 193, 238, 210,
  144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14, 239, 107, 49, 192, 214, 31, 181,
  199, 106, 157, 184, 84, 204, 176, 115, 121, 50, 45, 127, 4, 150, 254, 138, 236, 205, 93,
  222, 114, 67, 29, 24, 72, 243, 141, 128, 195, 78, 66, 215, 61, 156, 180,
];

const perm = new Uint8Array(512);
const permMod12 = new Uint8Array(512);
for (let i = 0; i < 512; i++) {
  const v = PERM_SRC[i & 255];
  perm[i] = v;
  permMod12[i] = v % 12;
}

const F3 = 1 / 3;
const G3 = 1 / 6;

function dot3(gi, x, y, z) {
  const i = gi * 3;
  return grad3[i] * x + grad3[i + 1] * y + grad3[i + 2] * z;
}

/** 3D simplex noise in roughly [-1, 1]. */
export function noise3(xin, yin, zin) {
  let n0 = 0, n1 = 0, n2 = 0, n3 = 0;

  const s = (xin + yin + zin) * F3;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const k = Math.floor(zin + s);
  const t = (i + j + k) * G3;
  const X0 = i - t, Y0 = j - t, Z0 = k - t;
  const x0 = xin - X0, y0 = yin - Y0, z0 = zin - Z0;

  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0)      { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
    else               { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
  } else {
    if (y0 < z0)       { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0)  { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else               { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
  }

  const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
  const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
  const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;

  const ii = i & 255, jj = j & 255, kk = k & 255;

  let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (t0 > 0) { t0 *= t0; n0 = t0 * t0 * dot3(permMod12[ii + perm[jj + perm[kk]]], x0, y0, z0); }

  let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
  if (t1 > 0) { t1 *= t1; n1 = t1 * t1 * dot3(permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]], x1, y1, z1); }

  let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
  if (t2 > 0) { t2 *= t2; n2 = t2 * t2 * dot3(permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]], x2, y2, z2); }

  let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
  if (t3 > 0) { t3 *= t3; n3 = t3 * t3 * dot3(permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]], x3, y3, z3); }

  return 32 * (n0 + n1 + n2 + n3);
}

// Reusable output object so curl3 allocates nothing in the hot path.
const _curl = { x: 0, y: 0, z: 0 };

/**
 * Curl of a 3D noise field — a smooth, swirling, near-incompressible vector
 * field that makes streamlines flow and braid instead of diverging. Three
 * offset noise lookups form a vector potential; its curl is taken by finite
 * differences. Returns a shared object (do not retain).
 */
export function curl3(x, y, z, eps = 0.6) {
  const inv2e = 1 / (2 * eps);

  // potential field components, decorrelated by large offsets
  // dF/dy, dF/dz etc. via central differences
  const p_y0 = noise3(x, y - eps, z);
  const p_y1 = noise3(x, y + eps, z);
  const p_z0 = noise3(x, y, z - eps);
  const p_z1 = noise3(x, y, z + eps);

  const q_x0 = noise3(x - eps, y, z + 31.4);
  const q_x1 = noise3(x + eps, y, z + 31.4);
  const q_z0 = noise3(x, y, z - eps + 31.4);
  const q_z1 = noise3(x, y, z + eps + 31.4);

  const r_x0 = noise3(x - eps, y + 17.2, z);
  const r_x1 = noise3(x + eps, y + 17.2, z);
  const r_y0 = noise3(x, y - eps + 17.2, z);
  const r_y1 = noise3(x, y + eps + 17.2, z);

  // curl = ( dRz/dy - dQy/dz , dPx/dz - dRz/dx , dQy/dx - dPx/dy )
  // using P->x-pot, Q->y-pot, R->z-pot
  _curl.x = ((r_y1 - r_y0) - (q_z1 - q_z0)) * inv2e;
  _curl.y = ((p_z1 - p_z0) - (r_x1 - r_x0)) * inv2e;
  _curl.z = ((q_x1 - q_x0) - (p_y1 - p_y0)) * inv2e;

  return _curl;
}
