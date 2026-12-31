import * as THREE from 'three';
import { rockMaterial, rockHole } from '../gfx/rock.js';
import { WallShape } from './wallfn.js';
import { buildWall, faceWindow, makeFace } from './wallmesh.js';
import { SECTIONS } from './sections.js';
import { TowerShape, buildStretch, windowOf } from './tower.js';
import { towerMaterial, holeZ } from '../gfx/tower.js';

/** Keeps the close-up rock for the stretch being climbed, built off the main thread. */
export class Wall {
  constructor(face, q) {
    this.face = face; this.q = q; this.group = new THREE.Group(); this.mat = rockMaterial({ key: 'W' }); this.cache = new Map(); this.wait = new Map(); this.shapes = new Map();
    try { this.worker = globalThis.__NOWORKER ? null : new Worker(new URL('./wall.worker.js', import.meta.url), { type: 'module' }); this.worker && (this.worker.onmessage = ({ data }) => { this.wait.get(data.key)?.(data.m); this.wait.delete(data.key); }); } catch { this.worker = null; }
  }
  /** another climb: nothing of the last one is of use */
  clear() { for (const p of this.cache.values()) p.then((g) => g.children.forEach((c) => c.geometry.dispose())); this.cache.clear(); this.shapes.clear(); this.group.clear(); this.live = undefined; this.turn = (this.turn || 0) + 1; }
  shape(i) { if (!this.shapes.has(i)) { const s = SECTIONS[i]; if (this.tower) { this.shapes.set(i, new TowerShape(s)); return this.shapes.get(i); } this.shapes.set(i, new WallShape(s, makeFace(faceWindow(this.face, s)))); } return this.shapes.get(i); }
  prepare(i) {
    if (this.cache.has(i)) return this.cache.get(i); if (this.tower) return this.prepareTower(i); const s = SECTIONS[i], grid = faceWindow(this.face, s);
    const key = `${this.turn || 0}:${i}`, raw = this.worker ? new Promise((ok) => { this.wait.set(key, ok); this.worker.postMessage({ key, sec: s, grid, step: this.q.wall }); }) : Promise.resolve().then(() => buildWall(s, grid, this.q.wall));
    const p = raw.then((m) => {
      const g = new THREE.Group(); g.position.set(s.x, s.y, 0); const at = { position: new THREE.BufferAttribute(m.pos, 3), normal: new THREE.BufferAttribute(m.n8, 4, true), aRk: new THREE.BufferAttribute(m.rk, 4, true) }, ix = new THREE.BufferAttribute(m.idx, 1);
      for (const b of m.bands) { const geo = new THREE.BufferGeometry(); for (const k in at) geo.setAttribute(k, at[k]); geo.setIndex(ix); geo.setDrawRange(b.start, b.count); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (b.y0 + b.y1) / 2, this.shape(i).base), Math.hypot(12, (b.y1 - b.y0) / 2 + 1, 4)); const me = new THREE.Mesh(geo, this.mat); me.receiveShadow = me.castShadow = true; g.add(me); }
      g.updateMatrixWorld(true); return g;
    }); this.cache.set(i, p);
    for (const k of [...this.cache.keys()]) if (Math.abs(k - i) > 2 && k !== this.live) { this.cache.get(k).then((g) => g.children.forEach((c) => c.geometry.dispose())); this.cache.delete(k); }
    return p;
  }
  prepareTower(i) {
    const p = Promise.resolve().then(() => { const g = new THREE.Group(), me = new THREE.Mesh(buildStretch(SECTIONS[i], this.shape(i)), (this.skin ||= towerMaterial(false))); me.receiveShadow = me.castShadow = true; g.add(me); g.updateMatrixWorld(true); return g; }); this.cache.set(i, p);
    for (const k of [...this.cache.keys()]) if (Math.abs(k - i) > 2 && k !== this.live) { this.cache.get(k).then((g) => g.children.forEach((c) => c.geometry.dispose())); this.cache.delete(k); } return p;
  }
  async show(i) { const g = await this.prepare(i); this.group.clear(); this.group.add(g); this.live = i; const s = SECTIONS[i], H = this.shape(i).H; if (this.tower) { rockHole.value.set(...windowOf(s)); holeZ.value = s.spire ? -60 : this.shape(i).base - 6; return g; } rockHole.value.set(s.x - 10.4, s.x + 10.4, s.y - 2.4, s.y + H + (s.ledges[s.ledges.length - 1].summit ? 40 : 3.2)); return g; }
}
