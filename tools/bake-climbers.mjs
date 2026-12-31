// Sculpts the climbers. Everything is modelled here from simple shapes; nobody real was used as a reference.
// Bind pose: facing the wall (-z), arms raised a little above level, legs apart. Run: node tools/bake-climbers.mjs
import fs from 'fs'; import zlib from 'zlib';
import { V, clamp, ss, cone, ell, smin, smax, blend, mesh } from './sdf.mjs';
export const M = { SKIN: 0, SHIRT: 1, PANTS: 2, SHOE: 3, HAIR: 4, SOLE: 5, HEAD: 6, HAND: 7, TRIM: 8 };
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR', 'hair1', 'hair2', 'fL0', 'fL0b', 'fL1', 'fL1b', 'fL2', 'fL2b', 'fL3', 'fL3b', 'fL4', 'fL4b', 'fR0', 'fR0b', 'fR1', 'fR1b', 'fR2', 'fR2b', 'fR3', 'fR3b', 'fR4', 'fR4b'];
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));

/** joint positions for a body of height H */
export function skeleton(b) {
  const H = b.H, J = { hips: [0, 0.53 * H, 0], spine: [0, 0.605 * H, 0.004], chest: [0, 0.70 * H, 0.008], neck: [0, 0.832 * H, 0.012], head: [0, 0.872 * H, 0.002], top: [0, H, 0], hair1: [0, 0.935 * H, 0.075], hair2: [0, 0.875 * H, 0.10], hair3: [0, 0.79 * H, 0.098] };
  for (const [n, s] of [['L', -1], ['R', 1]]) {
    const d = V.norm([s * 0.90, 0.40, -0.16]), sh = [s * b.sw * H, 0.812 * H, 0.012], el = V.add(sh, V.mul(d, 0.170 * H)), d2 = V.norm([s * 0.88, 0.40, -0.26]), wr = V.add(el, V.mul(d2, 0.148 * H)); J['arm' + n] = sh; J['fore' + n] = el; J['hand' + n] = wr; const hs = b.hand * H / 1.7;
    const f = d2, pal = V.norm(V.cross(f, [0, 0, s])), side = V.norm(V.cross(f, pal)); // pal: from palm to back is +pal... kept in J for the page
    J['axis' + n] = { f, up: pal, side }; J['palm' + n] = V.add(wr, V.mul(f, 0.095 * hs));
    const across = [0, 0, 1], bk = V.norm(V.cross(across, V.mul(f, s))); // fingers spread along z, back of the hand faces up
    for (let k = 0; k < 4; k++) { const o = (k - 1.5) * 0.0205 * hs, L = [0.072, 0.080, 0.075, 0.060][k] * hs, r0 = V.add(V.add(wr, V.mul(f, (0.092 - Math.abs(k - 1.2) * 0.004) * hs)), V.mul(across, o)), dir = V.norm(V.add(f, V.mul(across, (k - 1.5) * 0.05))); J[`f${n}${k + 1}`] = r0; J[`f${n}${k + 1}b`] = V.add(r0, V.mul(dir, L * 0.55)); J[`f${n}${k + 1}e`] = V.add(r0, V.mul(dir, L)); }
    const t0 = V.add(V.add(wr, V.mul(f, 0.03 * hs)), V.mul(across, -0.030 * hs)), td = V.norm(V.add(V.mul(f, 0.72), V.add(V.mul(across, -0.66), V.mul(bk, -0.25)))); J[`f${n}0`] = t0; J[`f${n}0b`] = V.add(t0, V.mul(td, 0.042 * hs)); J[`f${n}0e`] = V.add(t0, V.mul(td, 0.072 * hs));
    const hp = [s * b.hw * H, 0.512 * H, 0], kn = V.add(hp, V.mul(V.norm([s * 0.20, -0.975, -0.085]), 0.243 * H)), an = V.add(kn, V.mul(V.norm([s * 0.15, -0.98, 0.10]), 0.228 * H)); J['thigh' + n] = hp; J['shin' + n] = kn; J['foot' + n] = an; J['toe' + n] = V.add(an, [s * 0.010, -0.030 * H, -0.066 * H]); J['toeEnd' + n] = V.add(an, [s * 0.006, -0.037 * H, -0.112 * H]);
  }
  return J;
}
const noise = (x, y, z) => Math.sin(x * 1.7 + Math.sin(y * 2.3)) * Math.sin(y * 1.3 + 1.7 * Math.sin(z * 1.1)) * Math.sin(z * 1.9 + x * 0.7);

function bodyField(b, J) {
  const H = b.H, m = b.male, T = [], S = (fn) => [-1, 1].map(fn);
  // torso: ribs, belly, pelvis, then the muscles you can see on someone who climbs
  T.push(ell([0, 0.742 * H, 0.002], [b.rib * H, 0.112 * H, 0.066 * H]), ell([0, 0.628 * H, -0.002], [b.waist * H, 0.092 * H, 0.054 * H]), ell([0, 0.540 * H, 0.004], [b.hip * H, 0.062 * H, 0.062 * H]));
  T.push(...S((s) => ell([s * 0.047 * H, 0.512 * H, 0.032 * H], [0.052 * H, 0.054 * H, 0.050 * H])));                       // seat
  T.push(...S((s) => ell([s * b.rib * 0.76 * H, 0.735 * H, 0.026 * H], [0.034 * H * (m ? 1.1 : 0.9), 0.082 * H, 0.036 * H], [s * 0.28, 1, 0])));   // lats
  T.push(...S((s) => ell([s * 0.050 * H, 0.782 * H, 0.046 * H], [0.038 * H, 0.046 * H, 0.020 * H], [s * 0.3, 1, 0])));                      // shoulder blades
  T.push(...S((s) => cone([s * 0.018 * H, 0.850 * H, 0.016], [s * b.sw * 0.86 * H, 0.822 * H, 0.014], 0.021 * H, 0.026 * H)));               // traps
  T.push(...S((s) => ell([s * 0.044 * H, 0.752 * H, -0.046 * H], m ? [0.050 * H, 0.036 * H, 0.026 * H] : [0.035 * H, 0.037 * H, 0.035 * H])));
  const torso0 = blend(T, 0.040 * H), torso = (p) => smax(torso0(p), -(cone([0, 0.60 * H, 0.078 * H], [0, 0.80 * H, 0.088 * H], 0.010 * H, 0.012 * H)(p)), 0.03 * H);
  const neck = cone([0, 0.822 * H, 0.012], [0, 0.885 * H, 0.0], (m ? 0.0325 : 0.0265) * H, (m ? 0.0290 : 0.0235) * H);
  const arm = (n, s) => { const a = J['arm' + n], e = J['fore' + n], w = J['hand' + n], k = b.arm; const mid = V.mix(a, e, 0.45), f1 = V.mix(e, w, 0.28), f2 = V.mix(e, w, 0.62); return blend([ell(V.add(a, [s * 0.004, -0.002 * H, 0]), [0.037 * H * k, 0.034 * H * k, 0.034 * H * k]), cone(a, mid, 0.029 * H * k, 0.0275 * H * k), cone(mid, e, 0.0275 * H * k, 0.0205 * H * k), ell(V.add(mid, [0, -0.010 * H, 0.004 * H]), [0.034 * H * k, 0.022 * H * k, 0.026 * H * k], V.cross(V.sub(e, a), [0, 0, 1])), cone(e, f1, 0.0205 * H * k, 0.0255 * H * k), cone(f1, f2, 0.0255 * H * k, 0.0195 * H * k), cone(f2, w, 0.0195 * H * k, 0.0145 * H * k)], 0.018 * H); };
  const leg = (n, s) => { const h = J['thigh' + n], k = J['shin' + n], a = J['foot' + n], q = b.leg, c1 = V.mix(k, a, 0.30), c2 = V.mix(k, a, 0.72); return blend([cone(V.add(h, [0, -0.005 * H, 0]), V.mix(h, k, 0.5), 0.050 * H * q, 0.043 * H * q), cone(V.mix(h, k, 0.5), k, 0.043 * H * q, 0.0285 * H * q), ell(V.add(V.mix(h, k, 0.45), [0, 0, -0.014 * H]), [0.036 * H * q, 0.085 * H, 0.034 * H * q], V.sub(h, k)), ell(V.add(V.mix(h, k, 0.55), [0, 0, 0.014 * H]), [0.034 * H * q, 0.080 * H, 0.030 * H * q], V.sub(h, k)), ell(V.add(k, [0, 0, -0.010 * H]), [0.024 * H * q, 0.026 * H, 0.022 * H * q]), cone(k, c1, 0.027 * H * q, 0.027 * H * q), cone(c1, c2, 0.027 * H * q, 0.0195 * H * q), cone(c2, a, 0.0195 * H * q, 0.0165 * H * q), ell(V.add(c1, [0, 0.004 * H, 0.014 * H]), [0.024 * H * q, 0.052 * H, 0.023 * H * q], V.sub(k, a))], 0.020 * H); };
  const arms = S((s) => arm(s < 0 ? 'L' : 'R', s)), legs = S((s) => leg(s < 0 ? 'L' : 'R', s));
  const along = (p, a, c) => { const d = V.sub(c, a); return V.dot(V.sub(p, a), d) / V.dot(d, d); };
  const shoe = S((s) => { const n = s < 0 ? 'L' : 'R', a = J['foot' + n], t = J['toe' + n], e = J['toeEnd' + n]; const heel = V.add(a, [0, -0.024 * H, 0.018 * H]); return blend([ell(heel, [0.0185 * H, 0.022 * H, 0.022 * H]), cone(V.add(a, [0, 0.004 * H, 0.002 * H]), V.add(a, [0, -0.018 * H, -0.006 * H]), 0.0185 * H, 0.020 * H), cone(V.add(a, [0, -0.018 * H, -0.008 * H]), V.add(t, [0, 0.004 * H, 0]), 0.0200 * H, 0.0185 * H), ell(V.add(t, [0, -0.001 * H, 0.004 * H]), [0.0245 * H, 0.0155 * H, 0.030 * H]), cone(t, V.add(e, [0, 0.003 * H, 0.004 * H]), 0.0165 * H, 0.0095 * H)], 0.016 * H); });
  const soleCut = S((s) => { const n = s < 0 ? 'L' : 'R', a = J['foot' + n], e = J['toeEnd' + n], up = V.norm([0, 1, -0.10]); return (p) => V.dot(V.sub(p, V.add(e, [0, 0.0065 * H, 0])), up) - Math.max(0, p[2] - e[2] - 0.05 * H) * 0.10; });
  // clothes are the body grown a little, cut at the hems, creased where cloth bunches
  const sl = b.sleeve, tank = sl === 0, arm01 = S((s) => (p) => along(p, J['arm' + (s < 0 ? 'L' : 'R')], J['fore' + (s < 0 ? 'L' : 'R')]));
  const crease = (p, amp) => amp * (noise(p[0] * 26, p[1] * 17, p[2] * 24) + 0.5 * noise(p[0] * 52 + 4, p[1] * 60, p[2] * 47));
  const trunk = (p) => smin(torso(p), smin(legs[0](p), legs[1](p), 0.03 * H), 0.05 * H);
  const shirt = (p) => {
    let d = torso(p); if (!tank) d = smin(d, smin(arms[0](p), arms[1](p), 0.02), 0.035 * H); else d = smin(d, smin(cone(J.armL, V.mix(J.armL, J.foreL, 0.2), 0.034 * H, 0.03 * H)(p), cone(J.armR, V.mix(J.armR, J.foreR, 0.2), 0.034 * H, 0.03 * H)(p), 0.02), 0.03 * H);
    const y = p[1] / H, low = ss(0.66, 0.55, y); d -= (tank ? 0.0045 : 0.0085) + low * (tank ? 0.007 : 0.012) + crease(p, tank ? 0.0016 : 0.0030) * (0.5 + low); const hem = 0.538 * H + (tank ? 0.006 : -0.012) * H + 0.004 * Math.sin(p[0] * 30); d = smax(d, hem - p[1], 0.006);
    d = smax(d, smin(-(Math.hypot(p[0] * 0.92, (p[1] - 0.868 * H) * (p[2] < 0 ? 0.8 : 1.35)) - (tank ? 0.062 : 0.048) * H), 1, 0.001), 0.004); // neckline
    if (tank) for (const s of [-1, 1]) d = smax(d, -(Math.hypot((s * p[0] - (b.sw + 0.030) * H) * 1.0, (p[1] - 0.800 * H) * 0.62) - 0.050 * H), 0.004); else for (let i = 0; i < 2; i++) d = smax(d, (arm01[i](p) - sl) * 0.17 * H, 0.004); return d;
  };
  const pantEnd = b.pant, loose = b.loose, leg01 = S((s) => (p) => along(p, J['shin' + (s < 0 ? 'L' : 'R')], J['foot' + (s < 0 ? 'L' : 'R')]));
  const pants = (p) => { let d = trunk(p); const y = p[1] / H, kn = Math.exp(-(((y - 0.275) / 0.05) ** 2)), l = p[0] < 0 ? 0 : 1, t = leg01[l](p); d -= 0.0035 + loose * (0.009 + 0.010 * ss(0.50, 0.2, y)) + crease(p, 0.0012 + loose * 0.0042) * (0.6 + 1.2 * kn); d = smax(d, p[1] - 0.585 * H, 0.004); return smax(d, (t - pantEnd) * 0.228 * H, 0.005); };
  const skin = (p) => smin(smin(smin(torso(p), neck(p), 0.03 * H), smin(arms[0](p), arms[1](p), 0.02), 0.035 * H), smin(legs[0](p), legs[1](p), 0.02), 0.03 * H);
  const wrist = S((s) => { const n = s < 0 ? 'L' : 'R', w = J['hand' + n], f = J['axis' + n].f, c = V.add(w, V.mul(f, -0.004)); return (p) => V.dot(V.sub(p, c), f); });
  const parts = [[M.SKIN, (p) => { let d = skin(p); for (const w of wrist) if (w(p) > -0.05) d = Math.max(d, w(p)); for (let i = 0; i < 2; i++) { const t = leg01[i](p); if ((i ? p[0] > 0 : p[0] < 0) && t > 0.97) d = Math.max(d, (t - 1.02) * 0.228 * H); } return Math.max(d, p[1] - 0.843 * H - (Math.abs(p[0]) > 0.1 * H ? 1 : 0)); }], [M.SHIRT, shirt], [M.PANTS, pants], [M.SHOE, (p) => Math.min(shoe[0](p), shoe[1](p))]];
  // cloth hides the skin under it, so skin is pushed in there and never pokes through
  const f = (p) => { let d = 1e3; for (const [, g] of parts) d = Math.min(d, g(p)); return d; };
  const id = (p) => { let d = 1e3, k = 0; for (const [i, g] of parts) { const q = g(p) - (i ? 0.0004 : 0); if (q < d) { d = q; k = i; } } if (k === M.SHOE && (soleCut[0](p) < 0 && p[0] < 0 || soleCut[1](p) < 0 && p[0] > 0)) k = M.SOLE; return k; };
  const layers = parts.map(([i, g]) => ({ f: g, id: i === M.SHOE ? (p) => id(p) : () => i }));
  const under = (p) => Math.min(shirt(p), pants(p), shoe[0](p), shoe[1](p)); // skin well inside cloth is thrown away
  return { layers, under };
}
function headField(b, J) {
  const H = b.H, c = [0, 0.930 * H, 0], k = b.head, h = b.face, y = (v) => c[1] + v * k, P = [];
  P.push(ell([0, y(0.022), 0.012], [0.0765 * k, 0.086 * k, 0.092 * k]), ell([0, y(-0.018), -0.020], [0.0615 * k * h.cheek, 0.064 * k, 0.066 * k]), ell([0, y(-0.080), -0.050 * k], [0.022 * k * h.jaw, 0.020 * k, 0.026 * k]), ell([0, y(-0.056), -0.014], [0.0455 * k * h.jaw, 0.034 * k, 0.048 * k]));
  const base = blend(P, 0.034 * k); const fz = -0.083 * k;
  const nose = blend([cone([0, y(0.006), fz + 0.008], [0, y(-0.030), fz - 0.009 * h.nose], 0.0065 * k, 0.0088 * k), ell([0, y(-0.033), fz - 0.006 * h.nose], [0.0145 * k * h.nw, 0.0085 * k, 0.0115 * k])], 0.010 * k);
  const lipU = ell([0, y(-0.0545), fz + 0.006], [0.0215 * k, 0.0050 * k * h.lip, 0.0095 * k]), lipL = ell([0, y(-0.0625), fz + 0.0075], [0.0180 * k, 0.0060 * k * h.lip, 0.0095 * k]);
  const neck = cone([0, 0.812 * H, 0.012], [0, 0.888 * H, 0.004], (b.male ? 0.0335 : 0.0275) * H, (b.male ? 0.0300 : 0.0245) * H);
  const f = (p) => { let d = base(p); const ax = Math.abs(p[0]), q = [ax, p[1], p[2]]; d = smin(d, ell([0.025 * k, y(0.015), fz + 0.0145], [0.021 * k, 0.0065 * k, 0.011 * k])(q), 0.018 * k); // brow
    d = smax(d, -ell([0.0315 * k, y(-0.001), fz - 0.004], [0.0185 * k, 0.0115 * k, 0.0150 * k])(q), 0.012 * k); d = smin(d, ell([0.0315 * k, y(-0.001), fz + 0.0150], [0.0150 * k, 0.0125 * k, 0.0128 * k])(q), 0.0025 * k); // sockets, lids
    d = smin(d, nose(p), 0.010 * k); d = smin(d, lipU(p), 0.005 * k); d = smin(d, lipL(p), 0.005 * k); d = smax(d, -cone([0, y(-0.0585), fz - 0.004], [0.017 * k, y(-0.0578), fz + 0.002], 0.0014 * k, 0.0008 * k)(q), 0.003 * k);
    const ear = smax(ell([0.0765 * k, y(-0.006), 0.014], [0.0085 * k, 0.030 * k, 0.017 * k], [0.12, 1, 0.25])(q), -ell([0.083 * k, y(-0.004), 0.010], [0.0055 * k, 0.018 * k, 0.009 * k])(q), 0.005); d = smin(d, ear, 0.005 * k); return smin(d, neck(p), 0.022 * H); };
  return { f, id: () => M.HEAD, c, k };
}
function handField(b, J, s) {
  const n = s < 0 ? 'L' : 'R', q = (b.hand * b.H) / 1.7, w = J['hand' + n], { f: ax } = J['axis' + n], F = [], z = [0, 0, 1], bk = V.norm(V.cross(z, V.mul(ax, s)));
  const at = (a, c, u) => V.add(V.add(V.add(w, V.mul(ax, a * q)), V.mul(z, c * q)), V.mul(bk, u * q));
  const palm = blend([ell(at(0.052, 0.002, 0.0), [0.040 * q, 0.044 * q, 0.0150 * q], ax), cone(at(0.03, 0.024, 0), at(0.086, 0.030, 0.001), 0.0135 * q, 0.0112 * q), cone(at(0.03, -0.010, 0), at(0.090, -0.028, 0.001), 0.0140 * q, 0.0112 * q), cone(at(0.03, 0.006, 0), at(0.092, 0.002, 0.002), 0.0135 * q, 0.0115 * q), cone(V.add(w, V.mul(ax, -0.03)), at(0.02, 0, 0), 0.0162 * b.H * 0.92, 0.0195 * q), ell(at(0.034, -0.022, -0.008), [0.017 * q, 0.026 * q, 0.014 * q], V.add(ax, V.mul(z, -0.5)))], 0.012 * q);
  for (let k = 0; k < 5; k++) { const a = J[`f${n}${k}`], c = J[`f${n}${k}b`], e = J[`f${n}${k}e`], r = (k ? [0, 0.0083, 0.0086, 0.0082, 0.0073][k] : 0.0100) * q; F.push(blend([cone(a, c, r * 1.04, r), cone(c, e, r, r * 0.82), ell(c, [r * 1.08, r * 1.08, r * 1.08])], 0.003)); }
  const f = (p) => { let d = 1e3; for (const g of F) d = Math.min(d, g(p)); return smin(d, palm(p), 0.0065 * q); }; return { f, id: () => M.HAND };
}
function hairField(kind, b, J) {
  const H = b.H, k = b.head, c = [0, 0.930 * H, 0], y = (v) => c[1] + v * k, wv = (p, a, s = 1) => a * (Math.sin(Math.atan2(p[0], p[2] + 0.02) * 23 * s + p[1] * 40) * 0.6 + Math.sin(Math.atan2(p[0], p[2]) * 41 * s - p[1] * 70) * 0.4);
  const skull = ell([0, y(0.024), 0.013], [0.0785 * k, 0.088 * k, 0.094 * k]), front = (p, h = 0.052, back = -0.03) => { const t = ss(-0.075 * k, 0.02 * k, p[2]); return y(h) + (y(back) - y(h)) * t; };
  if (kind === 'pony' || kind === 'bun') { const tie = [0, y(0.055), 0.098 * k]; const lock = (g) => cone([g * 0.030 * k, y(0.082), -0.074 * k], [g * 0.071 * k, y(0.020), -0.060 * k], 0.010 * k, 0.0085 * k), lock2 = (g) => cone([g * 0.071 * k, y(0.020), -0.060 * k], [g * 0.0735 * k, y(-0.052), -0.044 * k], 0.0085 * k, 0.0025 * k); const fr = [lock(1), lock2(1), lock(-1), lock2(-1)]; const cap = (p) => { const part = 0.0045 * Math.exp(-(((p[0] - 0.012) / 0.005) ** 2)) * ss(0.03, -0.05, p[2]); let d = smax(skull(p) - 0.0125 * k - wv(p, 0.0020) + part, front(p, 0.060, -0.052) - p[1] + 0.010 * ss(0.04, 0.0, Math.abs(p[0] - 0.012)) - ss(0.04, 0.07, Math.abs(p[0]) / k) * 0.022, 0.010); for (const q of fr) d = smin(d, q(p) - 0.0012 * Math.sin(p[1] * 260 + p[0] * 300), 0.007); return d; };
    if (kind === 'bun') return (p) => smin(cap(p), ell([0, y(0.082), 0.082 * k], [0.036 * k, 0.034 * k, 0.034 * k])(p) - wv(p, 0.002, 0.5), 0.008); const a = J.hair1, m = J.hair2, e = J.hair3; const tail = blend([cone(tie, V.add(a, [0, 0.02, 0.028]), 0.014 * k, 0.021 * k), cone(V.add(a, [0, 0.02, 0.028]), m, 0.021 * k, 0.026 * k), cone(m, e, 0.026 * k, 0.010 * k)], 0.02); return (p) => smin(cap(p), tail(p) - 0.0022 * Math.sin(p[0] * 300 + p[1] * 20) - 0.0015 * Math.sin(p[1] * 60 + p[0] * 120), 0.010); }
  if (kind === 'bob') return (p) => { const side = ss(0.02, 0.07, Math.abs(p[0]) / k), len = -0.088 + 0.012 * Math.sin(p[0] * 60); const d = smin(skull(p) - 0.014 * k, ell([0, y(-0.022), 0.022 * k], [0.086 * k, 0.076 * k, 0.082 * k])(p), 0.03) - wv(p, 0.0022); let q = smax(d, y(len) - p[1], 0.010); const open = Math.max(-(p[2] + 0.040 * k), 0); const face = Math.hypot(p[0] * 0.92, (p[1] - y(-0.030)) * 0.62) - 0.0625 * k; if (p[2] < 0.01 * k) q = smax(q, -Math.max(face, p[2] + 0.022 * k), 0.008); return q; };
  if (kind === 'short') return (p) => { const top = ss(0.03, 0.10, (p[1] - c[1]) / k); return smax(skull(p) - (0.0055 + 0.013 * top) * k - wv(p, 0.0022 + 0.002 * top, 1.3) - 0.0025 * Math.sin(p[0] * 110 + p[2] * 90) * top, front(p, 0.056, -0.040) - p[1] - ss(0.055, 0.075, Math.abs(p[0]) / k) * 0.012, 0.008); };
  if (kind === 'waves') return (p) => { const top = ss(-0.02, 0.08, (p[1] - c[1]) / k); return smax(skull(p) - (0.011 + 0.013 * top) * k - 0.0042 * Math.sin(p[0] * 85 + 2 * Math.sin(p[1] * 60)) * Math.sin(p[2] * 75 + p[1] * 70) - wv(p, 0.0012), front(p, 0.050, -0.066) - p[1] - ss(0.055, 0.08, Math.abs(p[0]) / k) * 0.02, 0.012); };
  if (kind === 'beanie') return (p) => smax(skull(p) - (0.013 + 0.010 * ss(0.06, 0.12, (p[1] - c[1]) / k)) * k - 0.0016 * Math.sin(Math.atan2(p[0], p[2]) * 46) - 0.004 * ss(0.050, 0.044, (p[1] - front(p, 0.040, -0.012)) / k), front(p, 0.040, -0.012) - p[1], 0.006);
}
/** how strongly each bone holds a point */
function weigh(p, J, kind, b) {
  const H = b.H, seg = []; const S = (n, a, c, r) => seg.push([B[n], a, c, r * H]);
  if (kind === 'hand') { const n = p[0] < 0 ? 'L' : 'R', q = b.hand / 1.7; S('hand' + n, V.add(J['hand' + n], V.mul(J['axis' + n].f, -0.02)), V.mix(J['hand' + n], V.mix(J[`f${n}2`], J[`f${n}3`], 0.5), 0.80), 0.0165 * b.hand); for (let k = 0; k < 5; k++) { S(`f${n}${k}`, J[`f${n}${k}`], J[`f${n}${k}b`], 0.0055 * b.hand); S(`f${n}${k}b`, J[`f${n}${k}b`], J[`f${n}${k}e`], 0.0055 * b.hand); } S('fore' + n, J['fore' + n], V.mix(J['fore' + n], J['hand' + n], 0.93), 0.010); }
  else if (kind === 'head') { S('head', V.add(J.head, [0, 0.01, 0]), J.top, 0.055); S('neck', J.neck, J.head, 0.022); S('chest', [0, 0.72 * H, 0], [0, 0.812 * H, 0], 0.03); }
  else if (kind === 'hair') { S('head', J.head, J.top, 0.055); S('hair1', V.add(J.hair1, [0, 0, 0.02]), J.hair2, 0.012); S('hair2', J.hair2, J.hair3, 0.012); }
  else { S('hips', [-0.05 * H, 0.53 * H, 0], [0.05 * H, 0.53 * H, 0], 0.05); S('spine', [0, 0.60 * H, 0], [0, 0.67 * H, 0], 0.062); S('chest', [-0.05 * H, 0.755 * H, 0], [0.05 * H, 0.755 * H, 0], 0.066); S('neck', J.neck, J.head, 0.022); const n = p[0] < 0 ? 'L' : 'R'; S('arm' + n, V.mix(J['arm' + n], J['fore' + n], 0.12), J['fore' + n], 0.024); S('fore' + n, J['fore' + n], J['hand' + n], 0.018); S('thigh' + n, V.mix(J['thigh' + n], J['shin' + n], 0.16), J['shin' + n], 0.040); S('shin' + n, J['shin' + n], J['foot' + n], 0.024); S('foot' + n, V.mix(J['foot' + n], J['toe' + n], 0.15), V.mix(J['foot' + n], J['toe' + n], 0.75), 0.018); S('toe' + n, J['toe' + n], J['toeEnd' + n], 0.014); }
  const w = seg.map(([i, a, c, r]) => { const d = Math.max(0.0004, cone(a, c, 0, 0)(p)) / r; return [i, 1 / (d ** (kind === 'body' ? 4.6 : 6) + 0.02)]; }).sort((a, c) => c[1] - a[1]).slice(0, 4); const t = w.reduce((s, x) => s + x[1], 0); return w.map(([i, x]) => [i, x / t]);
}
const cull = (m, hid) => { const h = m.pos.map(hid), keep = [], map = new Int32Array(m.pos.length).fill(-1), pos = [], nor = []; for (let t = 0; t < m.idx.length; t += 3) { const q = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]; if (q.every((i) => h[i])) continue; for (const i of q) { if (map[i] < 0) { map[i] = pos.length; pos.push(m.pos[i]); nor.push(m.nor[i]); } keep.push(map[i]); } } return { pos, nor, idx: keep }; };
const FEM = { H: 1.6, male: 0, sw: 0.098, hw: 0.050, rib: 0.084, waist: 0.071, hip: 0.094, arm: 0.76, leg: 0.93, hand: 1.0, head: 0.975, sleeve: 0, pant: 0.90, loose: 0 }, MAL = { H: 1.78, male: 1, sw: 0.112, hw: 0.049, rib: 0.098, waist: 0.080, hip: 0.090, arm: 0.97, leg: 0.96, hand: 1.06, head: 1.05, sleeve: 0.52, pant: 0.70, loose: 1 };
const FACE = { a: { cheek: 1.0, jaw: 0.92, nose: 0.62, nw: 0.95, lip: 1.15 }, b: { cheek: 1.05, jaw: 1.0, nose: 0.58, nw: 1.0, lip: 1.0 }, c: { cheek: 1.0, jaw: 1.16, nose: 0.95, nw: 1.08, lip: 0.85 }, d: { cheek: 1.03, jaw: 1.24, nose: 0.85, nw: 1.12, lip: 0.9 } };
const BODIES = { f1: { ...FEM, face: FACE.a }, f2: { ...FEM, sleeve: 0.42, pant: 0.66, loose: 0.75, face: FACE.b }, m1: { ...MAL, face: FACE.c }, m2: { ...MAL, sleeve: 0, pant: 0.94, loose: 0.55, face: FACE.d } };
const HAIR = { f1: ['pony', 'bob', 'bun'], f2: ['pony', 'bob', 'bun'], m1: ['short', 'waves', 'beanie'], m2: ['short', 'waves', 'beanie'] };
const only = process.argv[2], lods = [[0.0085, 0.0050, 0.0036, 0.0052], [0.0150, 0.0082, 0.0060, 0.0088]], files = {}; let out;
const put = (name, g, id, kind, b, J) => {
  const n = g.pos.length, buf = Buffer.alloc(n * 20); g.pos.forEach((p, i) => { const o = i * 20; for (let c = 0; c < 3; c++) { buf.writeInt16LE(Math.round(p[c] * 12000), o + c * 2); buf.writeInt8(Math.round(clamp(g.nor[i][c], -1, 1) * 127), o + 6 + c); } buf[o + 9] = id(p); const w = weigh(p, J, kind, b); let s = 0; const q = w.map((x) => Math.round(x[1] * 255)); q.forEach((x) => (s += x)); q[0] += 255 - s; w.forEach((x, c) => { buf[o + 10 + c] = x[0]; buf[o + 14 + c] = q[c]; }); buf[o + 18] = 255; });
  const pl = Buffer.alloc(buf.length); for (let c = 0; c < 20; c++) for (let i = 0; i < n; i++) pl[c * n + i] = buf[i * 20 + c]; const ix = Buffer.alloc(g.idx.length * 4); let pr = 0; g.idx.forEach((v, i) => { ix.writeInt32LE(v - pr, i * 4); pr = v; }); const ip = Buffer.alloc(ix.length); for (let c = 0; c < 4; c++) for (let i = 0; i < g.idx.length; i++) ip[c * g.idx.length + i] = ix[i * 4 + c];
  const z = zlib.deflateRawSync(Buffer.concat([pl, ip]), { level: 9 }); out.meshes.push({ name, n, t: g.idx.length, off: out.blob.length, len: z.length }); out.blob = Buffer.concat([out.blob, z]);
};
for (const [key, b] of Object.entries(BODIES)) {
  if (only && only !== key) continue; const J = skeleton(b), H = b.H;
  lods.forEach(([hb, hh, hn, hr], l) => {
    out = { blob: Buffer.alloc(0), meshes: [] };
    const bf = bodyField(b, J), lo = [-0.42 * H, -0.01, -0.17 * H], hi = [0.42 * H, 0.95 * H, 0.13 * H]; let G = { pos: [], nor: [], idx: [] }; const ids = new Map(); bf.layers.forEach((L, li) => { let m = mesh(L.f, lo, hi, li === 3 ? hb * 0.72 : hb); if (li === 0) m = cull(m, (p) => bf.under(p) < -0.0024); const o = G.pos.length; m.pos.forEach((p) => { ids.set(p, L.id(p)); G.pos.push(p); }); G.nor.push(...m.nor); for (const i of m.idx) G.idx.push(i + o); }); put('body', G, (p) => ids.get(p), 'body', b, J); const hf = headField(b, J); const cut = (p) => Math.max(hf.f(p), 0.822 * H - p[1]); put('head', mesh(cut, [-0.13, 0.80 * H, -0.14], [0.13, 1.01 * H, 0.13], hh), hf.id, 'head', b, J);
    for (const s of [-1, 1]) { const h = handField(b, J, s), w = J[s < 0 ? 'handL' : 'handR'], a = J[s < 0 ? 'axisL' : 'axisR'].f, f = (p) => Math.max(h.f(p), -V.dot(V.sub(p, V.add(w, V.mul(a, -0.022))), a)), c = V.add(w, V.mul(a, 0.09)); put(`hand${s < 0 ? 'L' : 'R'}`, mesh(f, V.sub(c, [0.13, 0.11, 0.10]), V.add(c, [0.13, 0.11, 0.10]), hn), h.id, 'hand', b, J); }
    for (const k of HAIR[key]) { const f = hairField(k, b, J); put(k, mesh(f, [-0.13, 0.76 * H, -0.12], [0.13, 1.04 * H, 0.17], hr), () => (k === 'beanie' ? M.TRIM : M.HAIR), 'hair', b, J); }
    const j = Buffer.from(JSON.stringify({ bones: BONES, H, male: b.male, J, head: { c: [0, 0.930 * H, 0], k: b.head }, hand: b.hand, meshes: out.meshes }, (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v))), n = Buffer.alloc(4); n.writeUInt32LE(j.length); const file = Buffer.concat([n, j, out.blob]); fs.writeFileSync(new URL(`../public/world/climber-${key}-${l}.bin`, import.meta.url), file); console.log(key, l, file.length);
  });
}
