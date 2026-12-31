// Cuts and sews what each climber wears, then paints its folds into a texture.
import { sew } from './cloth.mjs';
import { at, put, sub, addv, dot, cross, len, norm, mul, mixv, normals, rings, smooth, subdivide, tris, clip, raster, bleed, pack, pick, ss, clamp, mix, fbm, noise } from './mesh.mjs';
export const CLOTH = { shirt: 1, pants: 2, neck: 9 };
/** where a point sits along an arm (0 shoulder, 1 elbow, 2 wrist) or a leg (0 hip, 1 knee, 2 ankle), and the nearest point of its axis */
export function along(p, a, b, c) { const u = sub(b, a), t = dot(sub(p, a), u) / dot(u, u); if (t < 1) return { t, c: addv(a, u, t) }; const w = sub(c, b), s = Math.max(0, dot(sub(p, b), w) / dot(w, w)); return { t: 1 + s, c: addv(b, w, s) }; }
const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
export function garments(B) {
  const { J, H, part, body, faces, uv, arm, leg, neckW, look } = B, out = [];
  const info = (i, p, ex) => { const a = ex ? ex[0][i] : arm[i], s = p[0] < 0 ? 'L' : 'R'; return { a, s, A: a > 0.25 ? along(p, J['arm' + s], J['fore' + s], J['hand' + s]) : null, L: along(p, J['thigh' + s], J['shin' + s], J['foot' + s]) }; };
  const make = (kind, inside, opt) => { let f = faces.filter((q) => q.every(([i]) => inside(i, at(body, i)))), uv = B.uv; if (opt.wrap) { uv = []; f = f.map((q) => { let a0 = null; return q.map(([i]) => { let [x, y] = opt.wrap(at(body, i)); if (a0 !== null) { if (y - a0 > 0.5) y -= 1; if (a0 - y > 0.5) y += 1; } else a0 = y; uv.push(0.012 + 0.095 * clamp(x), 0.21 + 0.27 * (y + 0.03)); return [i, uv.length / 2 - 1]; }); }); } const P = pack(f), v = pick(body, P.map), ex = [[pick(arm, P.map, 1), 1], [pick(neckW, P.map, 1), 1], [pick(B.dense, P.map, B.nb), B.nb]]; const g = sew({ v, faces: P.faces, uv, extra: ex, ...opt }); out.push({ kind, ...g, map: P.map, field: opt.field, hem: opt.hem }); };
  const Y = (k) => k * H;
  // trousers
  { const lo = look.pant, W = look.loose, waist = Y(0.592);
    make('pants', (i, p) => arm[i] < 0.2 && p[1] < waist + 0.05 && along(p, J['thigh' + (p[0] < 0 ? 'L' : 'R')], J['shin' + (p[0] < 0 ? 'L' : 'R')], J['foot' + (p[0] < 0 ? 'L' : 'R')]).t < 2.02, {
      gap: (i, p) => 0.0035 + 0.003 * ss(waist - 0.02, waist - 0.12, p[1]), wide: (i, p) => { const { L } = info(i, p, [[0]]), t = L.t, k = ss(0.05, 0.5, t) * (0.05 + 0.20 * W) + ss(1.0, 1.75, t) * (0.12 + 0.28 * W) - ss(1.6, 2, t) * look.taper; const q = addv(L.c, sub(p, L.c), 1 + k); return mixv(p, [q[0], p[1], q[2]], ss(0, 0.12, t)); },
      free: (i, p) => (p[1] > waist - 0.012 || info(i, p, [[0]]).L.t > Math.min(1.99, lo + 0.16) ? 0 : 1), even: 14, frames: 80, seed: 3, bend: 0.35, hold: 0.004,
      ease: (p) => { const t = along(p, J['thigh' + (p[0] < 0 ? 'L' : 'R')], J['shin' + (p[0] < 0 ? 'L' : 'R')], J['foot' + (p[0] < 0 ? 'L' : 'R')]).t; return 0.024 + 0.10 * bump(t, 1, 0.22) + 0.06 * bump(t, 0.08, 0.16) + (lo > 1.5 ? 0.12 * bump(t, 1.85, 0.2) : 0.04 * bump(t, 0.7, 0.3)); },
      field: (p, a) => Math.min((waist - p[1]) * 6, (lo - along(p, J['thigh' + (p[0] < 0 ? 'L' : 'R')], J['shin' + (p[0] < 0 ? 'L' : 'R')], J['foot' + (p[0] < 0 ? 'L' : 'R')]).t) * 0.24 * H) }); }
  // jacket or tee
  { const sl = look.sleeve, hem = Y(look.hem), jk = look.jacket, col = look.collar; const nk = (p) => Math.min(B.neckT(p) - Y(col), (jk ? 1 : 0.052 * H - B.neckR(p))); const st = (p, a) => (a > 0.25 ? along(p, J['arm' + (p[0] < 0 ? 'L' : 'R')], J['fore' + (p[0] < 0 ? 'L' : 'R')], J['hand' + (p[0] < 0 ? 'L' : 'R')]).t : 0);
    make('shirt', (i, p) => (p[1] > hem - 0.05 || arm[i] > 0.3) && B.neckT(p) < Y(col) + 0.03 && st(p, arm[i]) < Math.min(2.06, sl + 0.3) && !(p[1] < J.armL[1] && arm[i] < 0.02 && Math.abs(p[0]) > 0.3 * H), {
      gap: (i, p, n, ex) => (jk ? 0.0060 : 0.0045) + (jk ? 0.0055 : 0.008) * ss(Y(0.66), Y(0.56), p[1]) - (jk ? 0.0025 * ss(-0.02 * H, 0.0, B.neckT(p)) * ss(0.06 * H, 0.045 * H, B.neckR(p)) : 0), wide: (i, p, ex) => { const { a, A } = info(i, p, ex); if (!A) { const c = [0, p[1], J.hips[2]], k = look.body * ss(Y(0.76), Y(0.66), p[1]); return addv(c, sub(p, c), 1 + k); } const t = A.t, k = ss(0.05, 0.4, t) * look.arm + (jk ? 0.10 * ss(1.1, 1.6, t) - 0.12 * ss(1.75, 1.95, t) : 0.10 * ss(0.3, 0.7, t)); return mixv(p, addv(A.c, sub(p, A.c), 1 + k), ss(0.25, 0.75, a)); },
      free: (i, p, ex) => (nk(p) > -0.01 || st(p, ex[0][i]) > Math.min(2.0, sl + 0.12) || (jk && st(p, ex[0][i]) > sl - 0.02) ? 0 : 1), even: B.D.male ? 120 : 110, calm: (p, ex, i) => (ex[0][i] > 0.4 ? 0.35 : 1), frames: 80, seed: 11, bend: 0.35, hold: 0.004,
      ease: (p, ex, i) => { const a = ex[0][i], t = st(p, a); return look.ease * (0.042 + (a > 0.25 ? 0.10 * bump(t, 1, 0.30) + 0.07 * bump(t, 0.15, 0.25) + (jk ? 0.08 * bump(t, 1.8, 0.2) : 0.03) : 0.085 * bump(p[1], Y(0.60), 0.045 * H) + 0.05 * bump(p[1], Y(0.76), 0.03 * H) * ss(0.06 * H, 0.1 * H, Math.abs(p[0])))); },
      field: (p, a) => Math.min(-nk(p), a > 0.25 ? (sl - st(p, a)) * 0.17 * H : 1, a > 0.25 && p[1] < Y(0.7) ? 1 : p[1] - hem) }); }
  // soft tube round the neck
  if (look.gaiter) { const [lo, hi] = look.gaiter.map(Y), t = B.neckT; make('neck', (i, p) => (B.neckR(p) < 0.10 * H) && arm[i] < 0.4 && t(p) > lo - 0.03 && t(p) < hi + 0.03 && B.neckR(p) < 0.10 * H, { gap: (i, p) => 0.009 + 0.006 * ss(hi, lo, t(p)), wide: (i, p) => p, free: (i, p) => (t(p) > hi - 0.003 || t(p) < lo + 0.003 ? 0 : 1), wrap: (p) => [(t(p) - lo + 0.03) / (hi - lo + 0.06), Math.atan2(p[0], p[2] - J.neck[2]) / 6.28318 + 0.5], ease: () => 0.15, even: 8, frames: 80, seed: 23, bend: 0.4, hold: 0.002, field: (p) => Math.min(hi - t(p), t(p) - lo) }); }
  return out;
}
/** Bakes one garment's folds: normal in R,G and shade in B, against the smoothed normals the game's own mesh carries. */
export function foldMap(g, px, mask, size, uvOf, detail) {
  const F = g.fine, n = F.v.length / 3, ring = rings(n, F.faces), nh = normals(F.v, F.faces), base = smooth(F.v, ring, 0.6, 26), nb = normals(base, F.faces), T = tris(F.faces), hgt = new Float64Array(n); for (let i = 0; i < n; i++) hgt[i] = dot(sub(at(F.v, i), at(base, i)), at(nb, i));
  const uv = uvOf(F.uv), m = raster(T, uv, size, size, (x, y, f, a, b, c) => {
    const q = f.map((k) => k[0]), W = [a, b, c], blend = (s) => { const r = [0, 0, 0]; q.forEach((i, k) => { for (let d = 0; d < 3; d++) r[d] += s[i * 3 + d] * W[k]; }); return r; }; if (g.kind === 'shirt' && F.extra?.[0] && g.field(blend(F.skin), q.reduce((s, i, k) => s + F.extra[0][i] * W[k], 0)) < -0.003) return; /* below its hem the shirt shares this patch of the picture with the trousers */ const P = blend(F.v), N = norm(blend(nb)); let M = norm(blend(nh)), h = q.reduce((s, i, k) => s + hgt[i] * W[k], 0);
    // gradients of u and v on the surface, the frame the shader rebuilds
    const p0 = at(base, q[0]), e1 = sub(at(base, q[1]), p0), e2 = sub(at(base, q[2]), p0), u = f.map((k) => [uv[k[1] * 2], uv[k[1] * 2 + 1]]), du1 = u[1][0] - u[0][0], dv1 = u[1][1] - u[0][1], du2 = u[2][0] - u[0][0], dv2 = u[2][1] - u[0][1], q1p = cross(e2, N), q0p = cross(N, e1); let Tn = addv(mul(q1p, du1), q0p, du2), Bn = addv(mul(q1p, dv1), q0p, dv2); const s = 1 / (Math.sqrt(Math.max(dot(Tn, Tn), dot(Bn, Bn))) || 1); Tn = mul(Tn, s); Bn = mul(Bn, s);
    const d = detail(P, g.kind, q, W), k = 0.0006, D = (o) => detail(o, g.kind, q, W).h; const t1 = norm(cross(N, Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), t2 = cross(N, t1), g1 = (D(addv(P, t1, k)) - d.h) / k, g2 = (D(addv(P, t2, k)) - d.h) / k; M = norm(addv(addv(M, t1, -g1), t2, -g2));
    const nt = Math.max(0.2, dot(M, N)), r = sub(mul(M, 1 / nt), N), tt = dot(Tn, Tn), bb = dot(Bn, Bn), tb = dot(Tn, Bn), rt = dot(r, Tn), rb = dot(r, Bn), dd = tt * bb - tb * tb || 1e-9; let X = (rt * bb - rb * tb) / dd, Yy = (rb * tt - rt * tb) / dd; const L = Math.hypot(X, Yy, 1); X /= L; Yy /= L; const i = (y * size + x) * 3; px[i] = clamp(0.5 + X * 0.5); px[i + 1] = clamp(0.5 + Yy * 0.5); px[i + 2] = clamp(0.62 + h * 58 + d.c * 0.5);
  }); for (let i = 0; i < m.length; i++) if (m[i]) mask[i] = 1; g.nb = nb; g.base = base;
}
/** The mesh the game draws: clipped to its hems, with a turned edge. Appends to out. */
export function cutOut(g, B, emit) {
  const C = g.coarse, N = C.v.length / 3, V = Array.from(C.v), NB = Array.from(g.nb.slice(0, N * 3)), body = Array.from(C.skin), uv = Array.from(C.uv), a = Array.from(C.extra[0]), nb = B.nb, Wd = Array.from({ length: N }, (_, i) => C.extra[2].subarray(i * nb, i * nb + nb)); const S = { lerp: (i, j, t) => { const k = V.length / 3; for (let c = 0; c < 3; c++) { V.push(mix(V[i * 3 + c], V[j * 3 + c], t)); NB.push(mix(NB[i * 3 + c], NB[j * 3 + c], t)); body.push(mix(body[i * 3 + c], body[j * 3 + c], t)); } a.push(mix(a[i], a[j], t)); Wd.push(Wd[i].map((w, q) => mix(w, Wd[j][q], t))); return k; }, luv: (i, j, t) => { const k = uv.length / 2; uv.push(mix(uv[i * 2], uv[j * 2], t), mix(uv[i * 2 + 1], uv[j * 2 + 1], t)); return k; } };
  const { t, edge } = clip(tris(C.faces), (i) => g.field([body[i * 3], body[i * 3 + 1], body[i * 3 + 2]], a[i]), S);
  // turn the cut edges under so that cloth has thickness
  const cnt = new Map(); for (const f of t) for (let k = 0; k < 3; k++) { const p = f[k], q = f[(k + 1) % 3], K = p[0] < q[0] ? `${p[0]}_${q[0]}` : `${q[0]}_${p[0]}`; cnt.set(K, cnt.has(K) ? null : [p, q]); } const inn = new Map(), un = (c, k) => { const K = c[0] + '|' + k; if (!inn.has(K)) { const i = V.length / 3, p = at(V, c[0]), n = at(NB, c[0]), b = at(body, c[0]); const to = addv(p, n, -(k ? 0.0032 : 0.0004)); void b; V.push(...(k === 2 ? addv(to, n, -0.003) : to)); NB.push(...(k ? mul(n, -1) : n)); body.push(...at(body, c[0])); a.push(a[c[0]]); Wd.push(Wd[c[0]]); inn.set(K, i); } return [inn.get(K), c[1]]; };
  for (const e of cnt.values()) if (e && edge.has(e[0][0]) && edge.has(e[1][0])) { const [p, q] = e, a1 = un(p, 1), b1 = un(q, 1); t.push([q, p, a1], [q, a1, b1]); }
  emit({ V, N: NB, uv, t, W: Wd });
}
