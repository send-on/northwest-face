// Reads MakeHuman's CC0 base mesh, shape targets, joints and weights.
import fs from 'fs';
export const MH = process.env.MH || '/home/claude/makehumancommunity/makehuman/makehuman/data';
const base = { v: [], vt: [], g: {} };
{ let g = null; for (const l of fs.readFileSync(`${MH}/3dobjs/base.obj`, 'utf8').split('\n')) { const a = l.trim().split(/\s+/); if (a[0] === 'v') base.v.push(+a[1], +a[2], +a[3]); else if (a[0] === 'vt') base.vt.push(+a[1], +a[2]); else if (a[0] === 'g') g = base.g[a[1]] ||= []; else if (a[0] === 'f') g.push(a.slice(1).map((s) => s.split('/').map((x) => +x - 1))); } }
export const BASE = base, NV = base.v.length / 3;
const cache = new Map();
export function target(name) { if (cache.has(name)) return cache.get(name); const t = []; for (const l of fs.readFileSync(`${MH}/targets/${name}.target`, 'utf8').split('\n')) { if (!l || l[0] === '#') continue; const a = l.trim().split(/\s+/).map(Number); if (a.length === 4) t.push(a); } cache.set(name, t); return t; }
export function add(v, name, w) { if (!w) return v; for (const [i, x, y, z] of target(name)) { v[i * 3] += x * w; v[i * 3 + 1] += y * w; v[i * 3 + 2] += z * w; } return v; }
/** o: {male, muscle -1..1, weight -1..1, race:{asian,caucasian,african}, cup, height, ideal, extra:{name:w}} */
export function shape(o) {
  const v = Float64Array.from(base.v), G = o.male ? 'male' : 'female', mix = (x, a) => (x < 0 ? [[`min${a}`, -x], [`average${a}`, 1 + x]] : [[`max${a}`, x], [`average${a}`, 1 - x]]).filter((e) => e[1] > 0.001);
  for (const r in o.race) add(v, `macrodetails/${r}-${G}-young`, o.race[r]);
  for (const [m, a] of mix(o.muscle, 'muscle')) for (const [w, b] of mix(o.weight, 'weight')) { const k = a * b; add(v, `macrodetails/universal-${G}-young-${m}-${w}`, k); if (o.ideal) add(v, `macrodetails/proportions/${G}-young-${m}-${w}-idealproportions`, k * o.ideal); if (o.height) add(v, `macrodetails/height/${G}-young-${m}-${w}-${o.height > 0 ? 'max' : 'min'}height`, k * Math.abs(o.height)); if (!o.male) { const c = o.cup || 0; add(v, `breast/female-young-${m}-${w}-${c < 0 ? 'min' : 'max'}cup-averagefirmness`, k * Math.abs(c)); } }
  for (const n in o.extra || {}) { const w = o.extra[n]; const both = n.includes('@'); for (const s of both ? ['l', 'r'] : ['']) { let f = n.replace('@', s); add(v, f, w); } }
  return v;
}
export const joint = (v, n) => { const s = new Set(base.g['joint-' + n].flat().map((c) => c[0])); const p = [0, 0, 0]; for (const i of s) for (let k = 0; k < 3; k++) p[k] += v[i * 3 + k] / s.size; return p; };
export const WEIGHTS = JSON.parse(fs.readFileSync(`${MH}/rigs/default_weights.mhw`, 'utf8')).weights;
