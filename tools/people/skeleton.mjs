// Bones, joints and skin weights from the public-domain rig, folded down to the few bones the game drives.
import { BASE, NV, WEIGHTS, joint } from './mh.mjs';
import { at, sub, addv, cross, norm, dot, len, mul, mixv } from './mesh.mjs';
const LR = (l) => ['L', 'R'].flatMap((s) => l.map((n) => n + s));
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', ...LR(['clav', 'arm', 'armt', 'fore', 'foret', 'hand', 'thigh', 'thight', 'shin', 'foot', 'toe', 'eye']), 'hair1', 'hair2', ...['L', 'R'].flatMap((s) => [0, 1, 2, 3, 4].flatMap((k) => [`f${s}${k}`, `f${s}${k}b`, `f${s}${k}c`]))];
const MAP = { root: { hips: 1 }, pelvis: { hips: 1 }, spine05: { hips: 0.7, spine: 0.3 }, spine04: { hips: 0.15, spine: 0.85 }, spine03: { spine: 0.55, chest: 0.45 }, spine02: { chest: 1 }, spine01: { chest: 1 }, breast: { chest: 1 }, clavicle: { $clav: 0.75, chest: 0.25 }, shoulder01: { $clav: 0.55, $arm: 0.45 }, upperarm01: { $arm: 1 }, upperarm02: { $armt: 1 }, lowerarm01: { $fore: 1 }, lowerarm02: { $foret: 1 }, wrist: { $hand: 1 }, upperleg01: { $thigh: 1 }, upperleg02: { $thight: 1 }, lowerleg01: { $shin: 1 }, lowerleg02: { $shin: 1 }, foot: { $foot: 1 }, eye: { $eye: 1 }, neck01: { neck: 0.55, chest: 0.45 }, neck02: { neck: 1 }, neck03: { neck: 0.45, head: 0.55 } };
export function weigh() {
  const W = Array.from({ length: NV }, () => new Map()); for (const b in WEIGHTS) { const m = /^(.*?)(?:\.([LR]))?$/.exec(b), s = m[2] || '', n = m[1]; let t = MAP[n]; if (!t) { const f = /^finger(\d)-(\d)$/.exec(n), c = /^metacarpal/.test(n), o = /^toe/.test(n); t = f ? { [`f$${+f[1] - 1}${['', 'b', 'c'][+f[2] - 1]}`]: 1 } : c ? { $hand: 1 } : o ? { $toe: 1 } : { head: 1 }; } for (const k in t) { const q = k.startsWith('$') ? k.slice(1) + s : k.replace('$', s), i = BONES.indexOf(q); if (i < 0) throw new Error(b + ' ' + q); for (const [v, w] of WEIGHTS[b]) W[v].set(i, (W[v].get(i) || 0) + w * t[k]); } }
  return W;
}
/** dense [n*4] indices and weights from maps */
export function four(maps) { const ix = new Uint8Array(maps.length * 4), w = new Uint8Array(maps.length * 4); maps.forEach((m, i) => { const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0) || 1; let left = 255; l.forEach(([b, v], k) => { ix[i * 4 + k] = b; w[i * 4 + k] = k ? Math.min(left, Math.round((v / s) * 255)) : 0; if (k) left -= w[i * 4 + k]; }); w[i * 4] = left; }); return { ix, w }; }
/** v is already in game space and metres */
export function joints(v, H) {
  const j = (n) => joint(v, n), J = { hips: j('pelvis'), spine: j('spine-3'), chest: mixv(j('spine-2'), j('spine-1'), 0.5), neck: j('neck'), head: j('head') };
  for (const n of ['L', 'R']) { const s = n.toLowerCase() + '-'; Object.assign(J, { ['clav' + n]: j(s + 'clavicle'), ['arm' + n]: j(s + 'shoulder'), ['fore' + n]: j(s + 'elbow'), ['hand' + n]: j(s + 'hand'), ['thigh' + n]: j(s + 'upper-leg'), ['shin' + n]: j(s + 'knee'), ['foot' + n]: j(s + 'ankle'), ['toe' + n]: j(s + 'foot-1'), ['toeEnd' + n]: j(s + 'foot-2'), ['eye' + n]: j(s + 'eye') });
    J['armt' + n] = J['arm' + n]; J['foret' + n] = J['fore' + n]; J['thight' + n] = J['thigh' + n];
    for (let k = 0; k < 5; k++) ['', 'b', 'c', 'e'].forEach((q, i) => { J[`f${n}${k}${q}`] = j(`${s}finger-${k + 1}-${i + 1}`); });
    // the hand's own frame: along the middle finger, across the knuckles, out of the back of the hand
    const w = J['hand' + n], f = norm(sub(J[`f${n}2`], w)), g = n === 'L' ? -1 : 1; let side = sub(J[`f${n}4`], J[`f${n}1`]); side = norm(addv(side, f, -dot(side, f))); let up = norm(cross(f, side)); if (n === 'L') up = mul(up, 1); const tip = sub(J[`f${n}2e`], J[`f${n}2`]); if (dot(up, tip) > 0) up = mul(up, -1); J['axis' + n] = { f, up, side }; J['palm' + n] = addv(w, f, len(sub(J[`f${n}2`], w)) + 0.004 * H); void g; }
  J.hair1 = addv(J.eyeL, [-J.eyeL[0], 0.040, 0.185]); J.hair2 = addv(J.hair1, [0, -0.10, 0.03]); J.hair3 = addv(J.hair2, [0, -0.16, -0.005]);
  return J;
}
export { at };
