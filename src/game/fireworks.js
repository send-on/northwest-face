import * as THREE from 'three';
import { U, COMMON } from '../gfx/common.js';
import { CZ } from '../world/tower.js';
const R = Math.random, B = 12, COL = [[1, 0.62, 0.22], [1, 0.22, 0.16], [0.35, 0.75, 1], [0.5, 1, 0.45], [1, 0.4, 0.8], [1, 0.9, 0.7]];

/** New Year's Eve in Taipei: shells over the city, and fans of sparks from the tower's own balconies. All of it moves in the shader. */
export class Fireworks {
  constructor(e) {
    this.e = e; const tail = (this.tail = e.q.lite ? 4 : 7), one = e.q.lite ? 64 : 120, n = one * tail, N = n * B, d = new Float32Array(N * 3), k = new Float32Array(N * 3), v = new THREE.Vector3();
    for (let i = 0; i < N; i++) { if (i % tail) { d.copyWithin(i * 3, i * 3 - 3, i * 3); k.set([k[i * 3 - 3], k[i * 3 - 2], k[i * 3 - 1] + 1], i * 3); continue; } v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01) v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); v.normalize(); d.set([v.x, v.y, v.z], i * 3); k.set([(i / n) | 0, R(), R()], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 3));
    this.at = Array.from({ length: B }, () => new THREE.Vector4(0, 0, 0, -99)); this.col = Array.from({ length: B }, () => new THREE.Vector4(1, 1, 1, 1)); this.dir = Array.from({ length: B }, () => new THREE.Vector4()); this.next = Array.from({ length: B }, (_, i) => 1e9 + i); this.t = 0;
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uAt: { value: this.at }, uCol: { value: this.col }, uDir: { value: this.dir }, uT: { value: 0 }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `${COMMON}\nin vec3 aK; uniform vec4 uAt[${B}],uCol[${B}],uDir[${B}]; uniform float uT,uPx; out vec3 vC; void main(){ int i=int(aK.x+.5); vec4 a=uAt[i],q=uDir[i]; float lag=floor(aK.z),rz=fract(aK.z),t=uT-a.w-lag*.055,life=q.w>0.?1.7+aK.y*.8:2.3+aK.y*1.1; vec3 d=position; if(q.w>0.){ d=normalize(q.xyz+position*.34); } float sp=q.w>0.?(46.+34.*rz):(44.+12.*rz)*uCol[i].w; vec3 p=a.xyz+d*sp*(1.-exp(-1.5*max(t,0.)))/1.5-vec3(0.,1.,0.)*(4.6*t*t*.62);
        float f=t<0.||t>life?0.:pow(1.-t/life,1.3); f*=t>life*.55?.45+.75*step(.5,fract(sin(dot(vec2(aK.y,floor(uT*14.)),vec2(91.7,37.1)))*4375.5)):1.; vC=mix(uCol[i].rgb,vec3(1.,.95,.85),.75*exp(-3.2*max(t,0.)))*f*9.*exp(-lag*.42); vec4 e=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*e; gl_PointSize=f<=0.?0.:clamp(uPx*(1.5-lag*.12)/max(-e.z,1.),1.5,12.); if(f<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `precision highp float; in vec3 vC; layout(location=0) out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=max(0.,1.-dot(q,q)); o=vec4(vC*a*a,0.); }` });
    this.mesh = new THREE.Points(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.mesh.visible = false; e.scene.add(this.mesh);
  }
  start() { this.mesh.visible = false; this.t = 0; this.next = this.next.map((_, i) => i * 0.42 + R() * 0.3); this.at.forEach((a) => (a.w = -99)); }
  stop() { this.mesh.visible = false; }
  fire(i, bang) {
    const c = COL[(R() * COL.length) | 0]; this.next[i] = this.t + 2.6 + R() * 2.2;
    if (i % 3 === 0) { const [y, w] = [[390, 26], [356, 26], [413, 15], [431, 11]][(R() * 4) | 0], s = (R() * 4) | 0, dx = [1, 0, -1, 0][s], dz = [0, 1, 0, -1][s], o = (R() - 0.5) * w; this.at[i].set(dx * w + (dx ? 0 : o), y, CZ + dz * w + (dz ? 0 : o), this.t); this.dir[i].set(dx, 0.75, dz, 1); this.col[i].set(...COL[R() < 0.6 ? 0 : 5], 1); bang?.(0.25); }
    else { const m = this.e.cam.matrixWorld.elements, a = Math.atan2(-m[10], -m[8]) + (R() - 0.5) * (R() < 0.75 ? 1.1 : 6.28), r = 120 + R() * 170; this.at[i].set(Math.cos(a) * r, 470 + R() * 110, CZ + Math.sin(a) * r, this.t); this.dir[i].set(0, 0, 0, 0); this.col[i].set(...c, 0.75 + R() * 0.7); bang?.(0.5 * (120 / r) + 0.2); }
  }
  update(dt, on, bang) { if (!on) return; this.t += dt; const m = this.mesh; m.visible = true; m.material.uniforms.uT.value = this.t; m.material.uniforms.uPx.value = this.e.pipe.H / (2 * Math.tan((this.e.cam.fov * Math.PI) / 360)); for (let i = 0; i < B; i++) if (this.t >= this.next[i]) this.fire(i, bang); }
}
