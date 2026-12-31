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
export const treeMaterial = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, envMapIntensity: 0.8 }), {
  key: 'tree', vert: 'transformed.xz+=vec2(sin(uTime*1.3+instanceMatrix[3].x*.31),cos(uTime*1.1+instanceMatrix[3].z*.27))*.006*position.y*position.y;', albedo: 'diffuseColor.rgb*=.75+.6*vObj.y;', shadeOffset: '+vec3(0.,6.,0.)',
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
  const mat = treeMaterial(), kinds = [conifer(9, 5, 3), conifer(7, 5, 9, 0.8), conifer(5, 4, 21)], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
  const lists = kinds.map((_, k) => spots.filter((s) => (Math.hypot(s[0] - 80, s[2]) < 700 ? (s[4] < 0.55 ? 0 : 1) : 2) === k));
  lists.forEach((L, k) => { if (!L.length) return; const m = new THREE.InstancedMesh(kinds[k], mat, L.length); L.forEach(([x, y, z, h, r], i) => { E.set((r - 0.5) * 0.08, r * 40, (r - 0.5) * 0.06); Q.setFromEuler(E); const w = 0.85 + ((r * 7) % 1) * 0.5; M.compose(P.set(x, y - 0.6, z), Q, S.set(h * w, h, h * w)); m.setMatrixAt(i, M); const g = 0.75 + ((r * 13) % 1) * 0.6; m.setColorAt(i, C.setRGB(g * (0.95 + ((r * 5) % 1) * 0.3), g, g * 0.9)); }); m.frustumCulled = false; group.add(m); });
  group.count = spots.length; return group;
}
