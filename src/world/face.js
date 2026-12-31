import * as THREE from 'three';
import { rockMaterial } from '../gfx/rock.js';

/** The real Northwest Face, from the 2019 laser survey: distance out from the wall plane for every metre along it and up it. */
export class Face {
  constructor(pack, q) {
    const F = (this.F = pack.face); this.x0 = F.x0; this.fy0 = F.y0; this.w = F.w; this.h = F.h; this.rim = pack.rim.data; this.q = q;
  }
  z(x, y) {
    const u = Math.min(this.w - 1.001, Math.max(0, x - this.x0)), v = Math.min(this.h - 1.001, Math.max(0, y - this.fy0)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.w + i, d = this.F.data;
    return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.w] * (1 - a) + d[k + this.w + 1] * a) * b;
  }
  /** the same, with the metre-scale wobble of the survey smoothed away */
  smooth(x, y, r = 4) { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const w = Math.exp(-(i * i + j * j) * 0.35); s += w * this.z(x + (i * r) / 2, y + (j * r) / 2); n += w; } return s / n; }
  rimAt(x) { const u = Math.min(this.w - 1.001, Math.max(0, x - this.x0)), i = u | 0; return this.rim[i] * (1 - u + i) + this.rim[i + 1] * (u - i); }
  build() {
    const st = this.q.face, xs = [], ys = []; for (let x = -300; x <= 655; x += st) xs.push(x); for (let y = -115; y <= 596; y += st) ys.push(y);
    const nx = xs.length, ny = ys.length, pos = new Float32Array(nx * ny * 3), nor = new Float32Array(nx * ny * 3), rk = new Float32Array(nx * ny * 4), steep = new Uint8Array(nx * ny);
    for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) {
      const x = xs[i], row = ys[j], y = Math.min(row, this.rimAt(x) + 0.1), z = this.z(x, y), e = Math.max(1, st * 0.6), gx = (this.z(x + e, y) - this.z(x - e, y)) / (2 * e), gy = (this.z(x, y + e) - this.z(x, y - e)) / (2 * e), L = 1 / Math.hypot(gx, gy, 1);
      pos.set([x, y, z], k * 3); nor.set([-gx * L, -gy * L, L], k * 3);
      let bl = 0; for (const [a, b] of [[6, 0], [-6, 0], [0, 8], [0, -8], [14, 5], [-14, 5]]) bl += this.z(x + a, y + b); rk[k * 4] = Math.min(1, Math.max(0.45, 0.95 - (bl / 6 - z) * 0.09));
      steep[k] = row < this.rimAt(x) + 1 && Math.hypot(gx, gy) < 1.9 && z < 300 && z > -240 ? 1 : 0;
    }
    const idx = []; const hole = new Uint8Array(this.w * this.h * 2); for (let i = 0; i < this.w * this.h; i++) hole[i * 2 + 1] = Math.min(255, Math.max(0, ((this.F.data[i] + 260) / 680) * 255));
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; const za = pos[a * 3 + 2], zb = pos[b * 3 + 2], zc = pos[c * 3 + 2], zd = pos[d * 3 + 2]; if (Math.max(za, zb, zc, zd) - Math.min(za, zb, zc, zd) > st * 3.4) continue; if (steep[a] + steep[b] + steep[c] + steep[d] >= 2) { idx.push(a, b, c, b, d, c); if (steep[a] + steep[b] + steep[c] + steep[d] === 4) for (let v = 0; v < st; v++) for (let u = 0; u < st; u++) { const X = Math.round(xs[i] + u - this.x0), Y = Math.round(ys[j] + v - this.fy0); if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) hole[(Y * this.w + X) * 2] = 255; } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aRk', new THREE.BufferAttribute(rk, 4)); g.setIndex(idx);
    const ht = new THREE.DataTexture(hole, this.w, this.h, THREE.RGFormat, THREE.UnsignedByteType); ht.unpackAlignment = 1; ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true; this.hole = ht;
    this.mesh = new THREE.Mesh(g, rockMaterial({ hole: true, key: 'F' })); this.mesh.frustumCulled = false; this.mesh.receiveShadow = false; return this.mesh;
  }
}
