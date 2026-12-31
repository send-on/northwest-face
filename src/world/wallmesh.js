import { WallShape } from './wallfn.js';
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Spacing that is fine near the climbing line and coarse at the edges. */
function axis(lo, hi, fine, inner, extra = []) {
  const out = [0]; for (const dir of [1, -1]) { let x = 0, d = fine; const end = dir > 0 ? hi : -lo; while (x < end) { if (x > inner) d *= 1.09; x += Math.min(d, 0.5); out.push(dir * Math.min(x, end)); } }
  out.push(...extra); out.sort((a, b) => a - b); return out.filter((v, i) => !i || v - out[i - 1] > 0.0022);
}
/** Builds the close-up rock for one stretch. Pure arrays, so it can run in a worker. */
export function buildWall(sec, faceGrid, step) {
  const face = makeFace(faceGrid), W = new WallShape(sec, face), tr = sec.traverse, H = W.H;
  const ck = !tr && sec.cracks?.[0]; // columns follow the crack: some inside it, some on each lip, the rest spreading out
  const xs = tr ? uni(-11, 11, step * 1.6, 8) : axis(-11.2, 11.2, step, 1.5).filter((x) => !ck || Math.abs(x) > 0.052); const cols = xs.map((x) => ({ x, o: x }));
  if (ck) { for (const f of [-0.96, -0.55, 0, 0.55, 0.96]) cols.push({ x: f * 0.001, f }); for (const o of [0.004, 0.010, 0.020, 0.036]) for (const g of [-1, 1]) cols.push({ x: g * (0.002 + o), f: g, o2: g * o }); cols.sort((a, b) => a.x - b.x); }
  const crossings = []; for (const l of W.ledges) for (const o of [-0.006, 0.003, 0.010, 0.017, 0.024, 0.031, 0.038, 0.046]) crossings.push(l.v + o); if (tr) for (const o of [-0.012, -0.004, 0.003, 0.010, 0.017, 0.024, 0.031, 0.04]) crossings.push(o);
  const lo = -15.6, hi = H + 4.6, rows = []; for (let v = lo; v <= hi; v += v < -3 ? 0.4 : v < -1.2 || v > H + 1.2 ? step * 3 : step * (tr ? 1 : 1.12)) rows.push(v); rows.push(...crossings); rows.sort((a, b) => a - b); const ys = rows.filter((v, i) => !i || v - rows[i - 1] > 0.0022);
  const nx = cols.length, ny = ys.length, n = nx * ny, pos = new Float32Array(n * 3), rk = new Uint8Array(n * 4), zs = new Float32Array(n), us = new Float32Array(n);
  for (let j = 0, k = 0; j < ny; j++) { const v = ys[j], sp = W.spine(v), cc = ck ? W.crackAt(ck, v) : sp, cw = ck ? W.width(ck, v) / 2 : 0; for (let i = 0; i < nx; i++, k++) {
    const q = cols[i], x = q.x, fall = ss(6, 1.6, Math.abs(x)), u = q.f !== undefined ? cc + q.f * cw + (q.o2 || 0) : x + sp * fall + (cc - sp) * ss(1.2, 0.1, Math.abs(x)) + Math.sign(x) * cw * ss(1.4, 0.2, Math.abs(x)), z = W.z(u, v), inC = W._ck; let y = v; us[k] = u; zs[k] = z;
    for (const l of W.ledges) if (v > l.v - 0.001 && v < l.v + 0.05 && l.d > 0.5) y += (l.ground ? 0.030 : 0.030) * (Math.sin(u * 3.1 + z * 4.3) * Math.sin(u * 1.7 - z * 2.9 + 1) + 0.4 * Math.sin(u * 9.1 + z * 11)) * ss(0, 0.012, v - l.v);
    let zz = z; if (sec.ledges[sec.ledges.length - 1].summit && v > H + 0.03) { const b = v - H - 0.03, zl = W.z(u, H + 0.03); zz = zl - b * 4.4; y = H + 0.03 - b * 4.4 * 0.075 - ss(3.2, 4.6, b) * 1.4 - ss(6.5, 11, Math.abs(u)) * 1.6 + 0.05 * Math.sin(u * 1.3 + zz * 0.9) * Math.sin(u * 0.7 - zz * 1.1); zs[k] = zz; }
    pos[k * 3] = u; pos[k * 3 + 1] = y; pos[k * 3 + 2] = zz; rk[k * 4 + 2] = inC * 255; rk[k * 4 + 3] = 0;
  } }
  // baked shade: how sunk each point is compared with the rock around it, at two reaches
  const blur = (src, r) => { const t = new Float32Array(n), o = new Float32Array(n); for (let j = 0; j < ny; j++) { let s = 0, c = 0; const b = j * nx; for (let i = 0; i < Math.min(r, nx); i++) { s += src[b + i]; c++; } for (let i = 0; i < nx; i++) { if (i + r < nx) { s += src[b + i + r]; c++; } if (i - r - 1 >= 0) { s -= src[b + i - r - 1]; c--; } t[b + i] = s / c; } } for (let i = 0; i < nx; i++) { let s = 0, c = 0; for (let j = 0; j < Math.min(r, ny); j++) { s += t[j * nx + i]; c++; } for (let j = 0; j < ny; j++) { if (j + r < ny) { s += t[(j + r) * nx + i]; c++; } if (j - r - 1 >= 0) { s -= t[(j - r - 1) * nx + i]; c--; } o[j * nx + i] = s / c; } } return o; };
  const b1 = blur(zs, Math.max(2, Math.round(0.09 / step))), b2 = blur(zs, Math.max(4, Math.round(0.42 / step)));
  const chalk = W.holds.filter((h) => !h.foot && !['smear', 'back', 'palm'].includes(h.kind)), cg = new Map(); for (const h of chalk) { const key = Math.floor(h.u) * 512 + Math.floor(h.v); for (const a of [0, 1, -1]) for (const b of [0, 512, -512]) { const q = key + a + b; if (!cg.has(q)) cg.set(q, []); cg.get(q).push(h); } }
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, b1[k] - zs[k]) * 9, b = Math.max(0, b2[k] - zs[k]) * 2.1, up = Math.max(0, zs[k] - b1[k]) * 3; rk[k * 4] = Math.min(255, Math.max(18, (0.96 - Math.min(0.55, a) - Math.min(0.42, b) + Math.min(0.12, up)) * (1 - (rk[k * 4 + 2] / 255) * 0.62) * 255));
    let c = 0; const L = cg.get(Math.floor(us[k]) * 512 + Math.floor(ys[(k / nx) | 0])); if (L) for (const h of L) { const d = Math.hypot((us[k] - h.u) * 1.0, (ys[(k / nx) | 0] - h.v - 0.01) * 1.25) / (h.kind === 'ledge' ? 0.10 : 0.095); if (d < 1) c = Math.max(c, (h.kind === 'ledge' ? ss(0.30, 0.06, (h.lip ??= W.z(h.u, h.v - 0.05)) - zs[k]) : 1) * (1 - d) * (0.5 + 0.5 * Math.min(1, h.cap)) * (h.kind === 'sloper' || h.loose ? 0.7 : 1)); } rk[k * 4 + 1] = c * 235;
  }
  // smooth normals from the finished mesh
  const summit = !!sec.ledges[sec.ledges.length - 1].summit;
  const nor = new Float32Array(n * 3), idx = new Uint32Array((nx - 1) * (ny - 1) * 6); let q = 0;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (Math.abs(zs[a] - zs[d]) <= Math.abs(zs[b] - zs[c])) { idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = c; } else { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; } }
  for (let t = 0; t < q; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]; let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; const l = 1 / Math.sqrt(Math.sqrt(X * X + Y * Y + Z * Z) + 1e-12); X *= l; Y *= l; Z *= l; for (const m of [a, b, c]) { nor[m] += X; nor[m + 1] += Y; nor[m + 2] += Z; } }
  const n8 = new Int8Array(n * 4); for (let k = 0; k < n; k++) { const l = 127 / (Math.hypot(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]) || 1); let X = nor[k * 3] * l, Y = nor[k * 3 + 1] * l, Z = nor[k * 3 + 2] * l;
    // towards the borders the light, too, goes over to that of the surveyed face, so no edge shows from afar
    const u = us[k], v = ys[(k / nx) | 0], own = ss(9.6, tr ? 7 : 3.2, Math.abs(u)) * (summit ? 1 : 1 - ss(H + 1.2, H + 3.6, v)) * ss(-1.7, -0.22, v); if (own < 0.999) { const wx = sec.x + u, wy = sec.y + v, gx = (face.z(wx + 1, wy) - face.z(wx - 1, wy)) / 2, gy = (face.z(wx, wy + 1) - face.z(wx, wy - 1)) / 2, m = 127 / Math.hypot(gx, gy, 1); X = X * own - gx * m * (1 - own); Y = Y * own - gy * m * (1 - own); Z = Z * own + m * (1 - own); const q = 127 / (Math.hypot(X, Y, Z) || 1); X *= q; Y *= q; Z *= q; rk[k * 4] = rk[k * 4] * own + 236 * (1 - own); }
    n8[k * 4] = X; n8[k * 4 + 1] = Y; n8[k * 4 + 2] = Z; }
  const bands = [], per = Math.ceil((ny - 1) / 10); for (let j = 0; j < ny - 1; j += per) { const m = Math.min(per, ny - 1 - j); bands.push({ start: j * (nx - 1) * 6, count: m * (nx - 1) * 6, y0: ys[j], y1: ys[j + m] }); }
  return { pos, n8, rk, idx, bands, nx, ny };
}
const uni = (a, b, s, inner) => { const o = []; for (let x = a; x < b; x += Math.abs(x) > inner ? s * 4 : s) o.push(x); o.push(b); return o; };
/** a small window of the survey, enough for one stretch */
export function faceWindow(face, sec) { const m = 26, x0 = Math.floor(sec.x - m), y0 = Math.floor(sec.y - m), w = m * 2 + 1, h = m * 2 + 34, d = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = face.z(x0 + i, y0 + j); return { x0, y0, w, h, d }; }
export function makeFace(g) {
  const z = (x, y) => { const u = Math.min(g.w - 1.001, Math.max(0, x - g.x0)), v = Math.min(g.h - 1.001, Math.max(0, y - g.y0)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.w + i; return (g.d[k] * (1 - a) + g.d[k + 1] * a) * (1 - b) + (g.d[k + g.w] * (1 - a) + g.d[k + g.w + 1] * a) * b; };
  return { z, smooth: (x, y, r = 4) => { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const w = Math.exp(-(i * i + j * j) * 0.35); s += w * z(x + (i * r) / 2, y + (j * r) / 2); n += w; } return s / n; } };
}
