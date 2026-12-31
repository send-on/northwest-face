import * as THREE from 'three';
import { patch } from '../gfx/common.js';
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** One block of fallen granite: a ball cut by a dozen planes, the way it breaks along its joints. */
function block(seed, detail) {
  const R = rng(seed), g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, cuts = Array.from({ length: 11 }, () => { const a = R() * 6.283, y = R() * 2 - 1, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r, 0.52 + 0.3 * R()]; }), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let k = 1; for (const [x, y, z, d] of cuts) { const c = v.x * x + v.y * y + v.z * z; if (c > 0.05) k = Math.min(k, d / c); } v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * 0.82, v.z); }
  g.computeVertexNormals(); return g;
}
const material = () => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), {
  key: 'talus', shadeOffset: '+vec3(0.,5.,5.)', fragPars: 'uniform sampler2D uRockA,uRockB,uRockC,uRockD; float bR;',
  albedo: `{ vec3 n=normalize(vNW),w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec3 b=vec3(0.); float h=0.; for(int k=0;k<3;k++){ float f=k==0?w.x:k==1?w.y:w.z; if(f<.03) continue; vec2 q=k==0?vW.zy:k==1?vW.xz:vW.xy; vec3 t=texture(uRockB,q/1.1).rgb*mix(.7,1.25,texture(uRockC,q/5.3).r); b+=f*t*t; h+=f*texture(uRockD,q/3.9).w; }
    float li=smoothstep(.45,.75,texture(uRockC,vW.xz/2.3+.3).r)*smoothstep(-.1,.5,n.y); b=mix(b,vec3(.13,.135,.115),li*.55); b*=mix(.30,1.,smoothstep(-.55,.25,vObj.y))*(.62+.62*h); b*=vec3(1.10,1.,.86)*.86; diffuseColor.rgb*=b; bR=clamp(.86-.25*h+.1*li,.4,1.); }`,
  rough: 'roughnessFactor=mix(bR,.35,uWet*.7);',
  normal: '{ vec3 n=normalize(vNW); vec2 q=abs(n.y)>.6?vW.xz:abs(n.x)>.6?vW.zy:vW.xy; vec2 a=(texture(uRockD,q/3.9).xy-.5)*1.6+(texture(uRockA,q/.9).xy-.5)*.9; vec3 d=abs(n.y)>.6?vec3(a.x,0.,a.y):abs(n.x)>.6?vec3(0.,a.y,a.x):vec3(a,0.); normal=normalize((viewMatrix*vec4(normalize(n+d),0.)).xyz); }',
});

/** The apron of broken rock under the face, thickest where wall meets ground, which also hides that join. */
export function talus(terrain, face, q) {
  const R = rng(4107), N = q.body > 1 ? 600 : q.relief ? 2600 : 1200, spots = [], foot = [];
  for (let x = -150; x <= 440; x += 2) { let y = 120; while (y > -104 && (face.z(x, y - 7) - face.z(x, y)) / 7 < 1.15) y -= 1.5; foot.push([x, y, face.z(x, y)]); } // the wall ends where it lies back past forty degrees
  const clear = (x, y, z, s) => Math.abs(x - 66) < 17 && z < 60 && z > -40 && y + s * 0.8 > -9.4; // the first ledge, and the camera's way in to it
  for (let i = 0; i < N * 1.6 && spots.length < N; i++) {
    const row = i < N * 0.62, f = foot[Math.floor(R() * foot.length)], out = row ? R() * 5 : 3 + 75 * R() ** 1.7, x = f[0] + R() * 2, z = f[2] + out, s = row ? 0.35 + 2.3 * R() ** 3 : (0.25 + 2.6 * R() ** 5) * (1 + out * 0.012), y = terrain.heightAt(x, z) + s * (0.05 + 0.25 * R()); if (clear(x, y, z, s) || terrain.heightAt(x, z - 2) - terrain.heightAt(x, z + 2) > 5.5) continue; /* nothing rests on the wall itself */ spots.push([x, y, z, s, R()]);
  }
  const mat = material(), G = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const shapes = [0, 1, 2].map((k) => block(11 + k * 7, q.relief > 6 && k === 0 ? 2 : 1));
  for (let k = 0; k < 9; k++) { const L = spots.filter((p, i) => i % 3 === k % 3 && Math.min(2, Math.max(0, Math.floor((p[0] + 60) / 130))) === ((k / 3) | 0)); if (!L.length) continue; const m = new THREE.InstancedMesh(shapes[k % 3], mat, L.length); L.forEach(([x, y, z, s, r], i) => { E.set((r - 0.5) * 0.7, r * 47, ((r * 9) % 1 - 0.5) * 0.7); Q.setFromEuler(E); M.compose(P.set(x, y, z), Q, S.set(s * (0.8 + ((r * 5) % 1) * 0.6), s * (0.7 + ((r * 3) % 1) * 0.5), s)); m.setMatrixAt(i, M); const g = 0.82 + ((r * 17) % 1) * 0.42; m.setColorAt(i, C.setRGB(g, g, g * 0.98)); }); m.computeBoundingSphere(); m.receiveShadow = false; G.add(m); }
  return G;
}
