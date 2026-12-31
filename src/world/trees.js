import * as THREE from 'three';
import { patch, LEVELS } from '../gfx/common.js';
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** A Sierra conifer one unit tall: a trunk and ragged, drooping whorls of branches. */
export function conifer(tiers, sides, seed = 1, droop = 0.55) {
  const R = rng(seed), pos = [], nor = [], col = [], idx = [];
  const v = (x, y, z, nx, ny, nz, c) => { pos.push(x, y, z); const l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l); col.push(...c); return pos.length / 3 - 1; };
  const bark = [0.10, 0.065, 0.045]; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; v(Math.cos(a) * 0.014, 0, Math.sin(a) * 0.014, Math.cos(a), 0, Math.sin(a), bark); v(Math.cos(a) * 0.006, 0.7, Math.sin(a) * 0.006, Math.cos(a), 0, Math.sin(a), bark); }
  for (let i = 0; i < 5; i++) { const a = i * 2, b = ((i + 1) % 5) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers, y0 = 0.15 + f * 0.80, rad = (0.155 * (1 - f) ** 0.8 + 0.012) * (0.8 + R() * 0.4), hgt = 0.95 / tiers * 1.7, c = v(0, Math.min(1, y0 + hgt), 0, 0, 1, 0, [0.030, 0.048, 0.020]), off = R() * 6.28, ring = [];
    for (let i = 0; i < sides * 2; i++) { const a = off + (i / (sides * 2)) * 6.283, r = rad * (i & 1 ? 0.42 : 0.85 + R() * 0.35), g = i & 1 ? 0.45 : 1; ring.push(v(Math.cos(a) * r, y0 - (i & 1 ? 0 : rad * droop), Math.sin(a) * r, Math.cos(a), 0.55, Math.sin(a), [0.042 * g + 0.006, 0.062 * g + 0.008, 0.024 * g + 0.004])); }
    for (let i = 0; i < ring.length; i++) idx.push(c, ring[(i + 1) % ring.length], ring[i]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
/** A stunted ledge pine seen from an arm's length: real branches with tufts of needles. */
export function ledgePine(seed = 7) {
  const R = rng(seed), pos = [], nor = [], col = [], idx = [];
  const v = (x, y, z, nx, ny, nz, c) => { pos.push(x, y, z); const l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l); col.push(...c); return pos.length / 3 - 1; };
  const stick = (a, b, ra, rb, c, n = 5) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), w = [dx / l, dy / l, dz / l], h = Math.abs(w[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]; let U = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]]; const m = Math.hypot(...U); U = U.map((q) => q / m); const V = [w[1] * U[2] - w[2] * U[1], w[2] * U[0] - w[0] * U[2], w[0] * U[1] - w[1] * U[0]], s0 = pos.length / 3; for (let i = 0; i < n; i++) { const t = (i / n) * 6.283, N = [0, 1, 2].map((k) => U[k] * Math.cos(t) + V[k] * Math.sin(t)); v(a[0] + N[0] * ra, a[1] + N[1] * ra, a[2] + N[2] * ra, ...N, c); v(b[0] + N[0] * rb, b[1] + N[1] * rb, b[2] + N[2] * rb, ...N, c); } for (let i = 0; i < n; i++) { const p = s0 + i * 2, q = s0 + ((i + 1) % n) * 2; idx.push(p, q, p + 1, q, q + 1, p + 1); } return { w, U, V }; };
  const bark = [0.13, 0.085, 0.06], sway = (y) => [0.05 * Math.sin(y * 4.2 + seed), y, 0.04 * Math.sin(y * 3.1 + 1)]; for (let i = 0; i < 9; i++) stick(sway(i / 9.4), sway((i + 1) / 9.4), 0.022 * (1 - i / 9.6), 0.022 * (1 - (i + 1) / 9.6), bark, 7);
  for (let b = 0; b < 46; b++) {
    const f = b / 46, y = 0.12 + f * 0.84, a = b * 2.4 + R(), len = (0.25 * (1 - f) ** 0.7 + 0.035) * (0.6 + 0.6 * R()), o = sway(y), up = 0.15 + 0.5 * f - 0.2 * R(), tip = [o[0] + Math.cos(a) * len, y + len * up, o[2] + Math.sin(a) * len], B = stick(o, tip, 0.0045, 0.0015, bark, 3), n = 3 + Math.round(len * 26);
    for (let t = 0; t < n; t++) { const k = 0.35 + 0.68 * ((t + R() * 0.6) / n), c0 = [0, 1, 2].map((q) => o[q] + (tip[q] - o[q]) * k), sh = 0.55 + 0.45 * k; for (let m = 0; m < 20; m++) { const th = R() * 6.283, sp = 0.35 + R() * 0.75, d = [0, 1, 2].map((q) => B.w[q] * 0.75 + (B.U[q] * Math.cos(th) + B.V[q] * Math.sin(th)) * sp), l = (0.030 + 0.022 * R()) / Math.hypot(...d), s = [B.U[0] * Math.sin(th) - B.V[0] * Math.cos(th), B.U[1] * Math.sin(th) - B.V[1] * Math.cos(th), B.U[2] * Math.sin(th) - B.V[2] * Math.cos(th)], g = (0.75 + 0.5 * R()) * sh, cc = [0.060 * g, 0.082 * g, 0.030 * g], N = [d[0] * 0.5 + Math.cos(a) * 0.5, d[1] * 0.5 + 0.02, d[2] * 0.5 + Math.sin(a) * 0.5], w = 0.0026, i0 = v(c0[0] - s[0] * w, c0[1] - s[1] * w, c0[2] - s[2] * w, ...N, cc); v(c0[0] + s[0] * w, c0[1] + s[1] * w, c0[2] + s[2] * w, ...N, cc); v(c0[0] + d[0] * l, c0[1] + d[1] * l, c0[2] + d[2] * l, ...N, cc.map((q) => q * 1.35)); idx.push(i0, i0 + 1, i0 + 2); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
/** The same tree as a painter would dab it: soft stacked skirts, or one round crown of leaves. */
export function dabTree(round, seed = 1, far) {
  const R = rng(seed), pos = [], nor = [], idx = [], v = (p, n) => { pos.push(...p); const l = Math.hypot(...n) || 1; nor.push(n[0] / l, n[1] / l, n[2] / l); return pos.length / 3 - 1; };
  { const a = []; for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283, c = Math.cos(t), s = Math.sin(t); a.push(v([c * 0.016, 0, s * 0.016], [c, 0, s]), v([c * 0.010, 0.4, s * 0.010], [c, 0, s])); } for (let i = 0; i < 5; i++) { const p = i * 2, q = ((i + 1) % 5) * 2; idx.push(a[p], a[p + 1], a[q], a[q], a[p + 1], a[q + 1]); } }
  if (round) for (let b = 0; b < 6; b++) { const t = b ? ((b - 1) / 5) * 6.283 + R() : 0, r = b ? 0.115 + 0.03 * R() : 0.15, c = b ? [Math.cos(t) * 0.105, 0.34 + 0.13 * R(), Math.sin(t) * 0.105] : [0, 0.53, 0], N = 3, M = 6, o = pos.length / 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) { const p = (j / N) * Math.PI, q = (i / M) * 6.283, d = [Math.sin(p) * Math.cos(q), Math.cos(p), Math.sin(p) * Math.sin(q)], w = [c[0] + d[0] * r, c[1] + d[1] * r * 0.88, c[2] + d[2] * r]; v(w, [w[0] * 0.7 + d[0] * 0.12, (w[1] - 0.42) * 0.8 + d[1] * 0.12, w[2] * 0.7 + d[2] * 0.12]); } for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const a = o + j * (M + 1) + i; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } }
  else for (let b = 0, B = far ? 2 : 4; b < B; b++) { const f = b / B, y0 = 0.14 + f * 0.70, y1 = Math.min(1, y0 + (far ? 0.60 : 0.40) - 0.04 * b), r = 0.175 * (1 - f * 0.78), M = far ? 8 : 12, J = far ? 1 : 2, o = pos.length / 3, sp = R() * 6; for (let j = 0; j <= J; j++) for (let i = 0; i <= M; i++) { const t = j / J, q = (i / M) * 6.283 + sp, k = r * (1 - t) ** 0.85 * (1 + 0.10 * Math.cos(i * Math.PI) * (1 - t)); v([Math.cos(q) * k, y0 + (y1 - y0) * t - 0.03 * Math.cos(i * Math.PI) * (1 - t) ** 3, Math.sin(q) * k], [Math.cos(q), 0.55 + 0.3 * t, Math.sin(q)]); } for (let j = 0; j < J; j++) for (let i = 0; i < M; i++) { const a = o + j * (M + 1) + i; idx.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
export const treeMaterial = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, envMapIntensity: 0.8 }), {
  key: 'tree', vert: 'transformed.xz+=vec2(sin(uTime*1.3+instanceMatrix[3].x*.31),cos(uTime*1.1+instanceMatrix[3].z*.27))*.006*position.y*position.y;', albedo: 'diffuseColor.rgb*=.75+.6*vObj.y;', shadeOffset: '+vec3(0.,6.,0.)',
  // needles let light through: looking toward the sun, the crowns glow at their edges
  ao: 'vec3 sv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float thr=pow(saturate(dot(-geometryViewDir,sv)),5.)*.9+.18*saturate(-dot(normal,sv)); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.25,.45)*gKey*thr*RECIPROCAL_PI;',
});

/** Scatters forest where the satellite saw forest. */
export async function plantForest(terrain, q, img) {
  const group = new THREE.Group(), [cx, cz, size] = LEVELS[1], R = rng(77); const { width: W, height: H } = img; let px = img.data;
  if (!px) { const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); px = x.getImageData(0, 0, W, H).data; }
  const veg = (x, z) => { const u = Math.floor(((x - cx) / size + 0.5) * W), v = Math.floor(((z - cz) / size + 0.5) * H); return u < 0 || v < 0 || u >= W || v >= H ? 0 : px[(v * W + u) * 4] / 255; };
  const spots = []; let tries = 0; const want = q.trees;
  while (spots.length < want && tries++ < want * 14) {
    const near = R() < 0.45, r = near ? 60 + 620 * Math.sqrt(R()) : 500 + 2600 * R() ** 0.8, a = near ? (R() - 0.5) * 3.3 : (R() - 0.5) * 6.28, x = 80 + Math.sin(a) * r, z = Math.cos(a) * r + (near ? 40 : 0), v = veg(x, z); if (R() > v * 1.25 - 0.12) continue;
    const y = terrain.heightAt(x, z), sx = terrain.heightAt(x + 3, z) - y, sz = terrain.heightAt(x, z + 3) - y; if (Math.hypot(sx, sz) > 4.2) continue; spots.push([x, y, z, (13 + 21 * R() ** 0.7) * (near ? 1 : 1.1), R()]);
  }
  const dabs = [dabTree(false, 3), dabTree(true, 9), dabTree(false, 21, true)]; const mat = treeMaterial(), kinds = [conifer(9, 5, 3), conifer(7, 5, 9, 0.8), conifer(5, 4, 21)], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
  const lists = kinds.map((_, k) => spots.filter((s) => (Math.hypot(s[0] - 80, s[2]) < 700 ? (s[4] < 0.55 ? 0 : 1) : 2) === k));
  // planted in plots 700 m square, so the graphics card only hears about the ones in view
  const plots = lists.flatMap((L, k) => { const by = new Map(); for (const t of L) { const id = `${Math.round(t[0] / 700)},${Math.round(t[2] / 700)}`; by.has(id) ? by.get(id).push(t) : by.set(id, [t]); } return [...by.values()].map((P) => [P, k]); });
  plots.forEach(([L, k]) => { const m = new THREE.InstancedMesh(kinds[k], mat, L.length); L.forEach(([x, y, z, h, r], i) => { E.set((r - 0.5) * 0.08, r * 40, (r - 0.5) * 0.06); Q.setFromEuler(E); const w = 0.85 + ((r * 7) % 1) * 0.5; M.compose(P.set(x, y - 0.6, z), Q, S.set(h * w, h, h * w)); m.setMatrixAt(i, M); const g = 0.75 + ((r * 13) % 1) * 0.6; m.setColorAt(i, C.setRGB(g * (0.95 + ((r * 5) % 1) * 0.3), g, g * 0.9)); }); m.computeBoundingSphere(); m.userData.paintGeo = dabs[k]; group.add(m); });
  group.count = spots.length; return group;
}
