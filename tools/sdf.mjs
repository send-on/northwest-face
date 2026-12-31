// Small signed-distance sculpting kit: shapes, smooth blends and a surface-nets mesher.
export const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** capsule whose radius runs from ra to rb */
export const cone = (a, b, ra, rb) => { const ab = V.sub(b, a), L2 = V.dot(ab, ab); return (p) => { const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], t = clamp((px * ab[0] + py * ab[1] + pz * ab[2]) / L2), dx = px - ab[0] * t, dy = py - ab[1] * t, dz = pz - ab[2] * t; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t); }; };
/** ellipsoid, optionally turned so its y axis points along up */
export const ell = (c, r, up) => { let X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]; if (up) { Y = V.norm(up); Z = Math.abs(Y[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]; X = V.norm(V.cross(Y, Z)); Z = V.cross(X, Y); } return (p) => { const q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], x = V.dot(q, X) / r[0], y = V.dot(q, Y) / r[1], z = V.dot(q, Z) / r[2], k0 = Math.sqrt(x * x + y * y + z * z), k1 = Math.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; }; };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const blend = (fs, k) => (p) => { let d = fs[0](p); for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](p), k); return d; };
/** Meshes f(p) = 0 inside the box, skipping empty space. */
export function mesh(f, lo, hi, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, B = 6, g = new Float32Array(nx * ny * nz).fill(1e3), at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = [lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h], d = f(c), R = B * h * 1.35; if (Math.abs(d) > R * 1.5) { if (d < 0) for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) g[at(a, b, c2)] = -1e3; continue; }
    for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) g[at(a, b, c2)] = f([lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h]);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, s = [0, 0, 0], c = 0; const v = []; for (let q = 0; q < 8; q++) { const d = g[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; v.push(d); if (d < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if (v[a] < 0 !== v[b] < 0) { const t = clamp(v[a] / (v[a] - v[b])); for (let x = 0; x < 3; x++) { const pa = (a >> x) & 1, pb = (b >> x) & 1; s[x] += pa + (pb - pa) * t; } c++; }
    id[at(i, j, k)] = pos.length; pos.push([lo[0] + (i + s[0] / c) * h, lo[1] + (j + s[1] / c) * h, lo[2] + (k + s[2] / c) * h]);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = g[at(i, j, k)] < 0; if (s !== g[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s); if (s !== g[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s); if (s !== g[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s); }
  // two gentle steps back onto the true surface, then normals from the field itself
  const e = h * 0.35, grad = (p) => V.norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]);
  const nor = pos.map((p) => { let q = grad(p); for (let s = 0; s < 2; s++) { const d = clamp(f(p), -h * 0.5, h * 0.5); p[0] -= q[0] * d; p[1] -= q[1] * d; p[2] -= q[2] * d; } return grad(p); });
  return { pos, nor, idx };
}
