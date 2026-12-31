import { world } from '../fresh.js';
import * as THREE from 'three';
import { U, pass, draw, nap, looks } from './common.js';
import { Sky } from './sky.js';
import { Daylight, goTo, tonight } from './daylight.js';
import { City } from '../world/city.js';
import { Pipeline } from './pipeline.js';
import { paintRock } from './rock.js';
import { Painter } from './paint.js';
import { chooseQuality, retune, Governor, picture } from './quality.js';
import { loadPack, loadImage } from '../world/pack.js';
import { Terrain, LandShade } from '../world/terrain.js';
import { Face } from '../world/face.js';
import { plantForest } from '../world/trees.js';
import { talus } from '../world/talus.js';

/** A block of 3D noise for clouds, mist and dust: soft billows in red, sharper cells in green. */
export function paintNoise(r, N) {
  const t = new THREE.WebGL3DRenderTarget(N, N, N, { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); for (const k of ['wrapS', 'wrapT', 'wrapR']) t.texture[k] = THREE.RepeatWrapping;
  const m = pass(`uniform float uZ; vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); } vec3 w(vec3 i,float n){ return mod(i,n); }
    float gr(vec3 p,float n){ vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); float r=0.; for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,k>>2); vec3 g=h33(w(i+o,n)+n*7.)*2.-1.; vec3 q=mix(1.-u,u,o); r+=dot(g,f-o)*q.x*q.y*q.z; } return r; }
    float wo(vec3 p,float n){ vec3 i=floor(p),f=p-i; float d=9.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 o=vec3(x,y,z); vec3 q=o+h33(w(i+o,n)+n*3.)-f; d=min(d,dot(q,q)); } return 1.-min(1.,sqrt(d)); }
    void main(){ vec3 p=vec3(vUv,uZ); float pe=0.,a=.5,n=4.; for(int i=0;i<4;i++){ pe+=a*gr(p*n,n); n*=2.; a*=.5; } pe=saturate(pe*1.1+.5); float w1=wo(p*4.,4.)*.6+wo(p*8.,8.)*.28+wo(p*16.,16.)*.12; float w2=wo(p*8.,8.)*.58+wo(p*16.,16.)*.28+wo(p*32.,32.)*.14; o=vec4(saturate(pe+(w1-.52)*.75),w2,0.,1.); }`, { uZ: { value: 0 } });
  for (let i = 0; i < N; i++) { m.uniforms.uZ.value = (i + 0.5) / N; draw(r, m, t, i); } U.uVol.value = t.texture;
}

export class Engine {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.debug.checkShaderErrors = !!globalThis.__SHADERS || location.search.includes('debug');
    this.q = chooseQuality(r.getContext()); this.dress(); this.gov = new Governor(); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, 0.12, 90000); this.time = 0; this.day = new Daylight(); this.wind = new THREE.Vector2(7, 3); this.focus = new THREE.Vector3(); this.wallVis = 1; this.frameN = 0; this.painter = new Painter(this);
  }
  /** Another place under the same sky. Taipei is built the first time somebody goes there. */
  async travel(id, step) {
    const city = id === 'tower'; if (city && !this.city) { const c = new City(this.r, this.q); await c.load(this.q.aniso, step); c.group.visible = false; this.scene.add(c.group); this.city = c; U.uTowCol.value.set(...tonight()); this.dress(); }
    this.inCity = city; goTo(id); this.day.update(0); for (const o of [this.terrain.group, this.faceMesh, this.forest, this.talus]) o.visible = !city; if (this.city) this.city.group.visible = city; if (city) this.city.bind(); else this.land.bind(); this.shade = city ? this.city : this.land; this.shade.k = 0; this.shade.update(true); this.snap = true;
  }
  /** Realistic or hand-painted: the same world in other colours, changed between two frames. */
  setLook(painted) { if (painted === this.painter.on) return; this.painter.set(painted); this.pipe.painted = painted; this.pipe.snap = 3; if (!painted) this.jump(); this.nextLook = this.time + 0.4; this.good = 0; }
  /** the parts of a picture setting that live in shared uniforms and materials */
  dress() { U.uRelief.value = this.q.relief; looks.coat = this.q.relief ? 1 : 0; this.scene?.traverse((o) => { for (const m of [o.material, o.userData.real].flat()) if (m?.userData.coat) m.clearcoat = looks.coat; }); }
  /** Changes the picture setting while the game runs. Passes, resolution and shadows change at once; rocks and trees next time. */
  setQuality(pick) {
    const old = this.pipe, S = this.day.sun.shadow; retune(this.q, this.r.getContext(), pick); this.dress(); this.gov.reset(); S.mapSize.set(this.q.shadow, this.q.shadow); S.map?.dispose(); S.map = null; U.uLs.value = null; U.uLocal.value = 0; this.r.shadowMap.enabled = true; this.scene.traverse((o) => { for (const m of [o.material, o.userData.real].flat()) if (m && old.safe > 1) m.needsUpdate = true; });
    this.pipe = new Pipeline(this.r, this.q, this.scene); this.pipe.over = old.over; this.pipe.fx = old.fx; this.pipe.painted = this.painter.on; old.dispose(); this.resize(); this.nextLook = this.time + 0.4; this.good = 0; this.log = ''; this.dead = undefined; this.frameN = 0;
  }
  async load(step) {
    const { q, r, scene } = this; paintNoise(r, q.id === 'light' ? 48 : 64); paintRock(r, q); await nap();
    const pack = await loadPack(world('world.bin'), (p) => step(p * 0.5, 'Surveying the Sierra')); step(0.52, 'Raising Half Dome'); await nap();
    this.terrain = new Terrain(pack, q); await this.terrain.load(q.aniso); scene.add(this.terrain.group); step(0.62, 'Raising Half Dome'); await nap();
    this.face = new Face(pack, q); scene.add((this.faceMesh = this.face.build())); for (const l of this.terrain.levels) l.m.material.uniforms.uHole.value = this.face.hole; await nap();
    this.forest = await plantForest(this.terrain, q, await loadImage(world('v1.jpg'))); scene.add(this.forest, (this.talus = talus(this.terrain, this.face, q))); await nap();
    this.shade = this.land = new LandShade(r, this.terrain, q.shade); this.sky = new Sky(r, q); scene.add(this.sky.dome);
    const { sun, rim, fill } = this.day; sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2.2; Object.assign(sun.shadow.camera, { near: 5, far: 160, left: -11, right: 11, top: 11, bottom: -11 }); scene.add(sun, sun.target, rim, rim.target, fill);
    this.pipe = new Pipeline(r, q, scene); if (picture.safe) this.pipe.setSafe(picture.safe); step(0.68, 'Lighting the sky'); await nap();
  }
  async warm(step, a = 0.7, b = 0.85) { this.day.update(0); this.sky.renderLut(); this.shade.update(true); let n = 0; await this.sky.prime(async () => { step(Math.min(b, a + ++n * 0.003), 'Gathering clouds'); await nap(); }); this.relight(); }
  relight() { this.envStamp = this.day.stamp; this.envT = 0; if (this.painter.on) return; this.sky.renderLut(); this.sky.environment(this.scene, this.wallVis); this.envStamp = this.day.stamp; this.envT = 0; }
  /** repaint sky, clouds and mountain shadows at once, after jumping to another hour */
  jump() { if (this.pipe) this.pipe.snap = 3; this.day.update(0); if (this.painter.on) { this.shade.k = 0; this.shade.update(true); this.painter.sky(true); return; } this.sky.renderLut(); this.shade.k = 0; this.shade.update(true); this.relight(); }
  shadowSpan(s) { const c = this.day.sun.shadow.camera; if (c.right === s) return; c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); }
  resize() { const w = innerWidth, h = innerHeight, d = devicePixelRatio || 1; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const pr = d >= 2 && Math.min(w, h) < 900 ? this.q.pr * 1.25 : Math.min(this.q.pr, Math.max(1, d * 0.9)); this.pipe.resize(w, h, pr * this.gov.scale); }
  /** once the title is up, and now and then after: is there really a picture? If not, step down to a simpler one */
  check() {
    const p = this.pipe, x = p.fx; if (this.time < (this.nextLook ?? 0.8) || x.fade < 0.97 || x.white > 0.03 || x.tunnel > 0.3) return;
    let s; try { s = p.look(); } catch (e) { this.nextLook = 1e9; picture.note = 'not available on this device'; return; }
    const off = Object.keys(s).filter((k) => s[k] !== 'ok'), gl = this.r.getContext(); const fine = s.screen === 'ok' && s.scene === 'ok'; this.good = fine ? (this.good || 0) + 1 : 0;
    this.dead ??= (this.r.info.programs || []).filter((q) => q.program && !gl.getProgramParameter(q.program, gl.LINK_STATUS)).map((q) => q.name || q.cacheKey.slice(0, 12));
    const one = ['shade', 'mirror', 'eye'].filter((k) => s[k] && s[k] !== 'ok'); if (one.length) { for (const k of one) p.off[k] = true; this.log = `${this.log ? this.log + '; ' : ''}without ${one.join(', ')}`; this.nextLook = this.time + 0.2; p.snap = 3; picture.note = this.log; return; } // one broken step goes alone
    if (!fine && p.safe < 3) { this.log = `${this.log ? this.log + '; ' : ''}${off.map((k) => `${k} ${s[k]}`).join(', ')}`; p.setSafe(s.scene === 'ok' ? p.safe + 1 : Math.max(2, p.safe + 1)); picture.safe = p.safe; this.nextLook = this.time + 0.25; }
    else this.nextLook = this.time + (this.good > 4 ? 1e9 : this.good > 1 ? 9 : 2.5);
    picture.note = (fine ? (p.safe ? `simpler picture ${p.safe} of 3 in use` : 'all good') : 'still dark') + (this.log ? ` (${this.log})` : '') + (this.dead.length ? `, failed: ${this.dead.join(', ')}` : '') + `. ${this.q.name}, ${this.q.gpu || ''}`.trimEnd();
  }
  frame(dt, raw = dt) {
    this.time += dt; this.frameN++; U.uTime.value = this.time; U.uCloudOff.value.addScaledVector(this.wind, dt * (1 + this.day.storm)); this.day.update(dt); this.dt = dt; if (this.painter.on) this.painter.frame(dt); else { this.sky.renderLut(); this.sky.clouds(dt); } this.shade.update(false);
    this.envT += dt; if (this.day.stamp !== this.envStamp && this.envT > 1.2) this.relight();
    if (!this.inCity) { this.terrain.update(this.cam); const p = this.cam.position; this.talus.visible = Math.hypot(p.x - 60, p.y + 10, p.z - 90) < (this.q.lite ? 420 : 900); } const L = this.day.sun, f = this.focus, g = 0.25; L.target.position.set(Math.round(f.x / g) * g, Math.round(f.y / g) * g, Math.round(f.z / g) * g); L.position.copy(L.target.position).addScaledVector(U.uSunDir.value, 80); L.target.updateMatrixWorld(); { const lo = 1 - Math.min(1, Math.max(0, (U.uSunDir.value.y - 0.04) / 0.2)); L.shadow.normalBias = 0.012 + 0.07 * lo * lo; L.shadow.radius = 2.2 + 3 * lo; } const R = this.day.rim; R.target.position.copy(L.target.position); R.position.copy(L.target.position).add(this.rimV ||= new THREE.Vector3(-30, 46, 9)); R.target.updateMatrixWorld(); R.intensity = 0.42 * this.day.close * (this.day.rimUp || 1); // a cool edge from the open sky above
    this.r.shadowMap.needsUpdate = this.frameN < 4 || !(this.frameN % 2) || !(this.gov.strain > 2 || (this.q.lite && this.gov.strain));
    this.pipe.exposure = this.day.exposure * (this.exposureMul || 1); this.pipe.dt = dt; this.pipe.render(this.cam, L, this.gov.strain); this.check(); if (this.gov.tick(raw)) this.resize();
  }
}
