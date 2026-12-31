// A friend's climb as a faint body of coloured light. No face, clothes or shadow, and the light body model: two plain draws each, so a phone hardly notices.
// It gives way: it is clear where it would cover you, and the marks on the holds are always drawn over it.
import * as THREE from 'three';
import { Actor } from './actor.js';
import { U } from '../gfx/common.js';
export const TINTS = [0xa486ff, 0x4fe3b0, 0xffe066], OWN = 0xf2eeff, css = (c) => '#' + c.toString(16).padStart(6, '0'), BODIES = ['f1', 'f2', 'm1', 'm2'], HAIR = { f1: 'pony', f2: 'pony', m1: 'sweep', m2: 'quiff' };
const VERT = `#include <common>
#include <skinning_pars_vertex>
attribute vec4 aId; varying vec3 vN,vV,vW; varying float vI; void main(){ vI=aId.x; vec3 objectNormal=normal; vec3 transformed=position;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.); vW=w.xyz; vec4 e=viewMatrix*w; vV=-e.xyz; vN=mat3(viewMatrix)*objectNormal; gl_Position=projectionMatrix*e; }`;
// clothes, shoes and hair keep their own depth of colour, so it reads as a dressed climber and not a figure of clay
const FRAG = `varying vec3 vN,vV,vW; varying float vI; uniform vec3 uTint,uYou; uniform float uK,uTime,uEx,uTall; void main(){ float l=max(length(vV),1e-3),n=length(vN),f=n>1e-4?1.-clamp(abs(dot(vN/n,vV/l)),0.,1.):.5,rim=smoothstep(.40,.85,f),w=.5+.5*sin(vW.y*38.-uTime*2.4),id=floor(vI+.5);
  float dark=id<.5?.10:id<1.5?.34:id<2.5?.80:id<3.5?.20:id<4.5?.88:id<5.5?.7:id<7.5?.10:.55; vec3 t=uTint*uTint; vec3 c=mix(mix(t,vec3(1.),.07),t*.07,dark)*(.92+.12*w); c=mix(c,mix(t,vec3(1.),.35)*1.1,rim*.8);
  float s=clamp((vW.y-uYou.y+.62*uTall)/(1.10*uTall),0.,1.),d=length(vW.xy-uYou.xy-vec2(0.,(s*1.10-.62)*uTall)); float a=(.62+.04*w+.08*dark+.30*rim)*uK*smoothstep(.17,.46,d); if(a<.20) discard; gl_FragColor=vec4(c/max(uEx,1e-3),clamp(a,0.,1.)); }`;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** One body to borrow for ghosts: put it on a run, move it, put it away */
export class GhostClimber {
  static async make(kind, H, scene) {
    const who = { body: kind, H, hair: HAIR[kind], trim: '#ffffff', skin: '#d8ab86' }, a = await Actor.make(who, 1), g = new GhostClimber(), b = a.body; g.a = a; g.kind = kind; g.u = { uTime: U.uTime, uTint: { value: new THREE.Color() }, uK: { value: 0 }, uEx: { value: 1 }, uYou: { value: new THREE.Vector3() }, uTall: { value: 1.7 } }; const skin = [b.parts.body, b.parts.head, b.hair].filter(Boolean); b.group.clear();
    const mat = (o) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: g.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...o }), first = mat({ colorWrite: false, depthWrite: true }), then = mat({ depthFunc: THREE.LessEqualDepth });
    for (const [m, k] of [[first, 20], [then, 21]]) for (const s of skin) { const q = new THREE.SkinnedMesh(s.geometry, m); q.bindMode = 'detached'; q.bind(b.skeleton, new THREE.Matrix4()); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = k; b.group.add(q); } b.mat.dispose(); a.group.visible = false; scene.add(a.group); return g;
  }
  get hips() { return this.a.rig.hips; }
  on(ghost, W, org, tint) { const a = this.a; if (Math.abs(a.H - ghost.H) > 1e-4) a.resize(ghost.H); const po = W.holds.map((h) => h.po); a.attach(ghost, W, org); W.holds.forEach((h, i) => (h.po = po[i])); /* the way a hold is held is worked out once and shared */ this.u.uTint.value.setHex(tint); this.g = ghost; this.k = 0; this.over = 0; this.step = 0; a.cheer = 0; }
  hide() { this.a.group.visible = false; this.k = 0; this.u.uK.value = 0; }
  /** you, tall: where your own hips are, and your height. every: move the body only on every so many frames */
  update(dt, t, you, tall, cam, ex, every = 1) {
    const a = this.a, g = this.g.at(t); if (g.state === 'top') this.over += dt; else this.over = 0; if (g.cut) { a.snap = true; this.k = 0; } this.wait = (this.wait || 0) + dt; this.n = (this.n || 0) + 1; if (g.cut || this.n % every === 0) { a.update(Math.min(0.1, this.wait)); this.wait = 0; } const h = a.rig.hips, d = Math.hypot(h.x - you.x, h.y - you.y, (h.z - you.z) * 0.5), c = h.distanceTo(cam);
    const want = ss(0.08, 0.4, d) * ss(0.9, 1.5, c) * (1 - 0.45 * ss(9, 30, d)) * (1 - ss(1.5, 2.6, this.over)); this.k += (want - this.k) * (1 - Math.exp(-(want < this.k ? 9 : 5) * dt)); this.u.uK.value = this.k; this.u.uEx.value = ex; this.u.uYou.value.copy(you); this.u.uTall.value = tall; a.group.visible = this.k > 0.02; this.d = d; return this.k;
  }
}
