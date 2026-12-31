// The shape of the rock, as a function: how far the wall stands out at every point of a stretch, and where its holds are.
// Runs in the worker that builds the mesh and on the page that places hands and feet, so both always agree.
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (i, j, s) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hash(i, j, s), hash(i + 1, j, s), f), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), f), g) * 2 - 1; };
const fbm = (x, y, s, o) => { let r = 0, a = 0.5; for (let i = 0; i < o; i++) { r += a * vnoise(x, y, s + i * 7); x = x * 2.03 + 11.7; y = y * 2.03 + 5.1; a *= 0.5; } return r; };
/** Exfoliation plates: thin sheets of rock with crisp edges. Returns the step height, 0 to 1. */
const plates = (x, y, s) => {
  const i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9, id = 0, i2 = 0;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ci = i + a, cj = j + b, px = ci + 0.1 + 0.8 * hash(ci, cj, s), py = cj + 0.1 + 0.8 * hash(ci, cj, s + 1), d = Math.hypot(px - x, py - y), h = hash(ci, cj, s + 2); if (d < d1) { d2 = d1; i2 = id; d1 = d; id = h; } else if (d < d2) { d2 = d; i2 = h; } }
  return id + (i2 - id) * 0.5 * (1 - ss(0, 0.045, d2 - d1)); // a clean step, higher sheet over lower
};
const lerpList = (L, t) => { if (t <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (t <= L[i][0]) return mix(L[i - 1][1], L[i][1], (t - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1]; };

/** What each kind of hold is worth to a hand (cap) and the way it wants to be pulled. */
export const KIND = {
  jug: { cap: 1.55, name: 'jug' }, edge: { cap: 1.02, name: 'edge' }, crimp: { cap: 0.74, name: 'crimp' }, side: { cap: 0.92, name: 'sidepull' }, under: { cap: 0.9, name: 'undercling' }, sloper: { cap: 0.62, name: 'sloper' }, pinch: { cap: 0.8, name: 'pinch' },
  hand: { cap: 1.5, name: 'hand jam', jam: 1 }, thin: { cap: 0.98, name: 'thin hand jam', jam: 1 }, lock: { cap: 1.08, name: 'finger lock', jam: 1 }, tips: { cap: 0.76, name: 'fingertip lock', jam: 1 }, fist: { cap: 1.18, name: 'fist jam', jam: 1 }, arm: { cap: 1.05, name: 'arm bar', jam: 1 },
  lay: { cap: 0.88, name: 'layback' }, palm: { cap: 0.62, name: 'palm press' }, ledge: { cap: 1.8, name: 'mantel' }, back: { cap: 1.6, name: 'back and palms' },
  fedge: { cap: 0.95, name: 'foot edge', foot: 1 }, smear: { cap: 0.66, name: 'smear', foot: 1 }, fjam: { cap: 1.1, name: 'foot jam', foot: 1 }, fledge: { cap: 1.4, name: 'ledge', foot: 1 }, stem: { cap: 0.92, name: 'bridge', foot: 1 }, heel: { cap: 1.0, name: 'heel hook', foot: 1 }, push: { cap: 1.2, name: 'foot press', foot: 1 }, toe: { cap: 0.82, name: 'toe in crack', foot: 1 },
};

export class WallShape {
  /** @param sec one entry of SECTIONS  @param face an object with z(x, y) and smooth(x, y) for the surveyed wall */
  constructor(sec, face, seed = 1) {
    this.sec = sec; this.face = face; this.seed = seed + sec.x * 31; this.H = sec.traverse ? 7 : sec.len;
    const f = (v) => face.smooth(sec.x, sec.y + v, 6), a = f(0), b = f(this.H); this.z0 = a; this.slope = clamp((b - a) / this.H, -0.32, 0.02); if (sec.tilt) this.slope = -Math.tan((sec.tilt * Math.PI) / 180);
    this.lean = (Math.atan(-this.slope) * 180) / Math.PI; // degrees back from vertical
    this.ledges = (sec.ledges || []).slice(); this.total = this.ledges.reduce((s, l) => s + (l.u0 === undefined ? l.d : 0), 0); this.zTop = 0;
    // the stretch steps back at each full ledge; keep its middle where the real wall is
    this.base = a + this.ledges.filter((l) => l.u0 === undefined && !l.ground).reduce((s, l) => s + (l.v > 1 ? l.d * 0.5 : l.d), 0) * 0.5 - this.slope * 0; this.holds = []; this.grid = new Map(); this.makeHolds();
  }
  spine(v) { return this.sec.traverse ? 0 : lerpPath(this.sec.path, v); }
  crackAt(c, v) { return c.straight ? c.u + 0.04 * Math.sin(v * 2.1) : this.spine(v) + 0.035 * Math.sin(v * 2.7 + 1) + 0.02 * Math.sin(v * 6.1); }
  width(c, v) { return lerpList(c.w, v) * (1 + 0.16 * Math.sin(v * 5.3 + 0.7) + 0.10 * Math.sin(v * 11.9)); }
  /** distance out from the wall plane, before hold bumps; u, v in metres within the stretch */
  shape(u, v, holds = true) {
    const s = this.sec, sd = this.seed, sp = this.spine(v), x = u - sp; let z = this.base + this.slope * v, near = Math.exp(-(x * x) / 1.6);
    if (s.traverse) near = Math.exp(-(v * v) / 2.2) * 0.9;
    // buttresses and hollows, then sheets of rock that have split away
    z += 0.36 * fbm(u * 0.16, v * 0.09, sd, 3) * (1 - 0.5 * near); const pa = mix(1, 0.30, near), wx = 0.55 * fbm(u * 0.55, v * 0.4, sd + 40, 3), wy = 0.55 * fbm(u * 0.5 + 9, v * 0.45, sd + 44, 3), m1 = ss(-0.15, 0.35, fbm(u * 0.21 + 4, v * 0.13, sd + 60, 2)), m2 = ss(-0.05, 0.4, fbm(u * 0.4, v * 0.3 + 8, sd + 64, 2));
    z += (plates((u + wx) * 0.40 + 3.1, (v + wy * 1.6) * 0.15, sd + 3) - 0.5) * 0.26 * pa * (0.35 + 0.65 * m1) + (plates((u + wx * 0.6) * 1.15, (v + wy) * 0.5 + 7, sd + 9) - 0.5) * 0.075 * mix(1, 0.55, near) * m2 + (plates((u + wx * 0.3) * 3.1, (v + wy * 0.4) * 1.9 + 3, sd + 15) - 0.5) * 0.018 * m2;
    z += 0.055 * fbm(u * 1.2, v * 0.9, sd + 21, 3) + 0.016 * fbm(u * 5.5, v * 4.6, sd + 33, 3);
    const c = s.corner; if (c) { const k = ss(c.v0 - 0.4, c.v0 + 0.5, v) * (1 - ss(c.v1 - 0.5, c.v1 + 0.5, v)); z += k * (Math.min(c.d, Math.abs(x) * (x < 0 ? c.l : c.r)) - c.d * 0.5); }
    const ch = s.chimney; if (ch) { const k = ss(ch.v0 - 0.5, ch.v0 + 0.2, v) * (1 - ss(ch.v1 - 0.1, ch.v1 + 0.7, v)), w = lerpList(ch.w, v) / 2 + 0.018 * vnoise(v * 1.7, x > 0 ? 3 : 9, sd); z -= k * ch.d * ss(w + 0.05, w - 0.03, Math.abs(x)) * (1 - 0.12 * ss(0, 0.3, Math.abs(x))); z += k * 0.10 * ss(0.9, 0.42, Math.abs(x)) * ss(w - 0.02, w + 0.06, Math.abs(x)); }
    if (s.roof) { const r = s.roof, k = ss(r.u0 - 0.4, r.u0 + 0.2, u) * (1 - ss(r.u1 - 0.2, r.u1 + 0.4, u)); z += k * r.d * ss(r.v - 0.10, r.v, v) * (1 - 0.9 * ss(r.v, r.v + 3.4, v)); }
    if (s.ledgeLine) { const L = s.ledgeLine, d = lerpList(L.d.slice().reverse(), u) * ss(-9.5, -7, u) * (1 - ss(6.8, 9.5, u)); z += d * (1 - ss(-0.004, 0.034, v)); z += 0.24 * ss(0.9, 1.9, v) * Math.exp(-(((u + 2) / 2.3) ** 2)) * (1 - ss(2.6, 5, v)); }
    for (const l of this.ledges) { const full = l.u0 === undefined, k = full ? 1 : ss(l.u0 - 0.25, l.u0 + 0.1, u) * (1 - ss(l.u1 - 0.1, l.u1 + 0.25, u)); if (k <= 0) continue; const st = 1 - ss(l.v - 0.004, l.v + 0.04, v); if (full) z += l.d * st; else z += k * l.d * st * ss(l.v - (l.chock ? 0.7 : 1.7), l.v - 0.05, v); }
    let ck = 0; for (const c2 of s.cracks || []) {
      if (v < (c2.v0 ?? -0.2) - 0.3) continue; const w = this.width(c2, v), d = u - this.crackAt(c2, v), a = Math.abs(d), k = 1 - ss(this.H - 0.05, this.H + 0.5, v); if (a < 0.5) z += c2.side * ss(-0.012, 0.012, d) * Math.exp(-a * 2.2) * k;
      if (a < w) { const e = ss(w / 2 + 0.007, w / 2 - 0.005, a) * k; z -= c2.depth * e * (0.75 + 0.25 * vnoise(v * 3, 2, sd + 5)); ck = Math.max(ck, e); } }
    this._ck = ck;
    if (holds) z += this.bumps(u, v, ck);
    return z;
  }
  bumps(u, v, ck) {
    const L = this.grid.get(Math.floor(u * 2) * 4096 + Math.floor(v * 2)); if (!L) return 0; let z = 0;
    for (const h of L) {
      if (!h.bump) continue; let a = u - h.u, b = v - h.v; if (h.ang) { const c = Math.cos(h.ang), s = Math.sin(h.ang), t = a * c + b * s; b = -a * s + b * c; a = t; } const hw = h.w / 2;
      if (h.bump === 1) { const k = ss(hw + 0.045, hw - 0.02, Math.abs(a + b * 0.15)); if (k > 0) z += k * h.d * (b > 0 ? 1 - ss(0, 0.012, b) : ss(-h.d * 4.2 - 0.05, 0, b) ** 1.35) * (0.9 + 0.1 * Math.sin(a * 60 + h.u * 9)); } // an edge you can curl over
      else if (h.bump === 2) z += h.d * Math.exp(-((a * a) / (hw * hw) + (b * b) / (hw * hw * 0.55)) * 1.5); // a rounded swell
      else if (h.bump === 3) z -= h.d * ss(1, 0.6, Math.hypot(a / hw, b / (hw * 0.6))); // a dimple
    }
    return z * (1 - ck);
  }
  /** the finished wall, blended into the surveyed face at the borders of the stretch */
  z(u, v) {
    const W = ss(10.9, this.sec.traverse ? 7.2 : 3.6, Math.abs(u)) * ss(-15.4, -0.5, v) * (1 - ss(this.H + 2.2, this.H + 4.4, v)); let z = this.shape(u, v); if (W < 1) { const f = this.face.z(this.sec.x + u, this.sec.y + v) - 0.12; z = f + (z - f) * W; } return z;
  }
  normal(u, v, e = 0.05) { const gx = (this.z(u + e, v) - this.z(u - e, v)) / (2 * e), gy = (this.z(u, v + e) - this.z(u, v - e)) / (2 * e), L = 1 / Math.hypot(gx, gy, 1); return [-gx * L, -gy * L, L]; }
  add(h) {
    h.id = this.holds.length; h.dir ||= [0, -1]; h.w ||= 0.12; h.d ||= 0.03; const k = KIND[h.kind]; h.foot = !!k.foot; h.cap = (h.cap || 1) * k.cap; this.holds.push(h);
    if (h.bump) { const r = 0.32; for (let a = Math.floor((h.u - r) * 2); a <= Math.floor((h.u + r) * 2); a++) for (let b = Math.floor((h.v - r) * 2); b <= Math.floor((h.v + r) * 2); b++) { const key = a * 4096 + b; let L = this.grid.get(key); if (!L) this.grid.set(key, (L = [])); L.push(h); } }
    return h;
  }
  /** Reads the rock and lists everything a hand or foot could use. */
  makeHolds() {
    const s = this.sec, R = rng(this.seed * 7 + 5), j = (a) => (R() - 0.5) * 2 * a, crack = (s.cracks || [])[0];
    const edge = (u, v, o = {}) => this.add({ kind: 'edge', u, v, bump: 1, w: 0.15 + R() * 0.12, d: 0.034 + R() * 0.014, ...o });
    const foot = (u, v, o = {}) => this.add({ kind: 'fedge', u, v, bump: 1, w: 0.09 + R() * 0.08, d: 0.02 + R() * 0.014, ang: j(0.25), ...o });
    const side = (u, v, sgn, o = {}) => this.add({ kind: 'side', u, v, bump: 1, w: 0.19, d: 0.038, ang: -sgn * 1.25, dir: [-sgn * 0.93, -0.36], ...o }); // sgn: which side of you it is on; you pull it towards yourself
    for (const l of this.ledges) { if (l.ground || (l.v === 0 && !l.u0)) { for (let u = -1.6; u <= 1.6; u += 0.32) this.add({ kind: 'fledge', u: this.spine(0) + u, v: l.v + 0.01, start: true }); continue; }
      const full = l.u0 === undefined, a = full ? this.spine(l.v) - 1.1 : l.u0 + 0.15, b = full ? this.spine(l.v) + 1.1 : l.u1 - 0.15; for (let u = a; u <= b + 0.01; u += 0.28) { this.add({ kind: 'ledge', u, v: l.v + 0.015, top: (full || s.traverse) && l.v >= this.H - (s.traverse ? 1.5 : 0.1), small: !full && !s.traverse }); this.add({ kind: 'fledge', u: u + 0.1, v: l.v + 0.015, cap: full ? 1 : 0.85, top: full && l.v >= this.H - 0.1 }); } }
    if (s.traverse) return this.ledgeHolds(edge, foot, R, j);
    let v = 0.9, zi = 0, side1 = 1; const zone = (y) => s.zones.find((z) => y <= z.to) || s.zones[s.zones.length - 1];
    const jam = (y) => { const w = this.width(crack, y); return w < 0.0155 ? 'tips' : w < 0.032 ? 'lock' : w < 0.044 ? 'thin' : w < 0.074 ? 'hand' : w < 0.115 ? 'fist' : 'arm'; };
    const inCrack = (y, o = {}) => this.add({ kind: jam(y), u: this.crackAt(crack, y), v: y, width: this.width(crack, y), cap: 0.92 + R() * 0.16, ...o });
    const faceFeet = (a, b, sp = 0.36, wide = 0.3) => { for (let y = a; y < b; y += sp * (0.8 + R() * 0.4)) for (const g of [-1, 1]) foot(this.spine(y) + g * (wide + R() * 0.16), y + j(0.08), { cap: 0.85 + R() * 0.25 }); };
    const crackFeet = (a, b) => { for (let y = a; y < b; y += 0.27) { const w = this.width(crack, y); if (w > 0.044) this.add({ kind: 'fjam', u: this.crackAt(crack, y), v: y, cap: w > 0.12 ? 1.0 : 0.95, crackFoot: 1 }); else this.add({ kind: 'toe', u: this.crackAt(crack, y) + 0.01, v: y, cap: w > 0.02 ? 0.95 : 0.8, crackFoot: 1 }); } };
    for (const z of s.zones) {
      const a = zi ? s.zones[zi - 1].to : 0, b = z.to, top = b >= this.H - 0.01 ? this.H - 0.22 : b; zi++; const st = z.style;
      if (st === 'hands' || st === 'fingers' || st === 'fist' || st === 'offwidth') {
        const gap = st === 'fingers' ? 0.33 : st === 'offwidth' ? 0.3 : 0.29; for (; v < top; v += gap) inCrack(v); crackFeet(Math.max(0.35, a - 0.4), top); faceFeet(Math.max(0.35, a - 0.2), top, st === 'fingers' ? 0.40 : 0.62, 0.27);
        if (st === 'offwidth') for (let y = a; y < b; y += 0.8) edge(this.spine(y) - 0.3, y + j(0.1), { kind: 'edge', cap: 0.9 });
      } else if (st === 'layback') {
        const g = s.corner.l > s.corner.r ? 1 : -1; for (; v < top; v += 0.3) { inCrack(v, { cap: 0.86 }); this.add({ kind: 'lay', u: this.crackAt(crack, v + 0.15) + g * 0.014, v: v + 0.15, dir: [g * 0.95, -0.3] }); } crackFeet(Math.max(0.3, a), top);
        for (let y = Math.max(0.35, a - 0.3); y < top; y += 0.26) { this.add({ kind: 'smear', u: this.crackAt(crack, y) - g * (0.07 + R() * 0.07), v: y, cap: 1.0 + R() * 0.2 }); if (R() < 0.35) foot(this.crackAt(crack, y) - g * (0.22 + R() * 0.2), y + 0.1, { cap: 1 }); }
      } else if (st === 'stem') {
        for (; v < top; v += 0.4) { inCrack(v, { cap: 0.98 }); const g = (side1 = -side1), e = 0.34 + R() * 0.14; if (R() < 0.7) edge(this.spine(v) + g * e, v + 0.18, { cap: 0.86, w: 0.12, d: 0.026, ang: g * 0.35 }); this.add({ kind: 'palm', u: this.spine(v) - g * 0.42, v: v + 0.02, dir: [-g * 0.6, -0.8] }); }
        for (let y = Math.max(0.35, a - 0.4); y < top; y += 0.3) for (const g of [-1, 1]) this.add({ kind: 'stem', u: this.spine(y) + g * (0.40 + R() * 0.12), v: y + j(0.05), cap: 0.92 + R() * 0.2, bump: 1, w: 0.12, d: 0.016, ang: g * 0.2 }); crackFeet(Math.max(0.4, a), top);
      } else if (st === 'face' || st === 'crimp' || st === 'blocks') {
        const cr = st === 'crimp', bl = st === 'blocks'; let g = side1; for (; v < top; v += (cr ? 0.36 : 0.37) * (0.9 + R() * 0.2)) { g = -g; const u = this.spine(v) + g * (s.chimney && v > 1.75 ? 0.50 : 0.17 + R() * 0.13), r = R(), loose = s.loose && v > 2 && R() < s.loose; if (bl) edge(u, v, { kind: r < 0.6 ? 'jug' : 'edge', w: 0.26, d: 0.06, ang: j(0.12) }); else if (r < 0.5) edge(u, v, { kind: cr ? 'crimp' : r < 0.12 ? 'jug' : 'edge', d: cr ? 0.022 : 0.036, ang: j(0.25), loose }); else if (r < 0.74) side(u, v, g, { loose, cap: cr ? 0.88 : 1 }); else if (r < 0.86) this.add({ kind: 'under', u, v, bump: 1, w: 0.18, d: 0.042, ang: Math.PI, dir: [0, 1], cap: 1.02 }); else edge(u, v, { kind: 'pinch', ang: -g * 0.7, dir: [-g * 0.5, -0.8] }); if (loose) edge(u - g * 0.3, v + 0.1, { kind: 'crimp', d: 0.024 }); }
        side1 = g; faceFeet(Math.max(0.35, a - 0.3), top, bl ? 0.42 : 0.31, 0.2);
      } else if (st === 'flag') { // holds stacked to one side: without a counterweight you swing like a barn door
        const g = z.g || (zi % 2 ? 1 : -1); for (; v < top; v += 0.62) edge(this.spine(v) + g * (0.10 + R() * 0.05), v, { cap: 1.05, ang: j(0.1), kind: 'edge' }), edge(this.spine(v) - g * (0.40 + R() * 0.05), v + 0.31, { cap: 1.08, kind: 'edge', w: 0.2, needFlag: 1 }); for (let y = Math.max(0.35, a - 0.4); y < top; y += 0.29) foot(this.spine(y) + g * (0.12 + R() * 0.22), y, { cap: 1.1, d: 0.03, flagFoot: 1 });
      } else if (st === 'dropknee') { // good holds, far apart, with feet wide enough to twist between
        let g = side1; for (; v < top; v += 0.74) { g = -g; side(this.spine(v) + g * 0.2, v, g, { cap: 1.12, d: 0.045, w: 0.22 }); edge(this.spine(v) - g * 0.24, v + 0.12, { kind: 'crimp', d: 0.024, cap: 1.05 }); } side1 = g; for (let y = Math.max(0.35, a - 0.4); y < top; y += 0.33) for (const q of [-1, 1]) foot(this.spine(y) + q * (0.38 + R() * 0.1), y + j(0.05), { cap: 1.08, d: 0.03 }); if (crack) crackFeet(Math.max(0.4, a), top);
      } else if (st === 'heel') { // over the lip of a small roof
        const r = s.roof; for (; v < r.v - 0.05; v += 0.3) inCrack(v); for (const q of [-0.55, -0.28, 0.3, 0.56]) edge(this.spine(r.v) + q, r.v + 0.06, { kind: 'jug', w: 0.24, d: 0.05 }); for (const q of [-0.85, 0.86]) this.add({ kind: 'heel', u: this.spine(r.v) + q, v: r.v + 0.08, bump: 1, w: 0.22, d: 0.05 }); v = r.v + 0.42; for (; v < top; v += 0.3) inCrack(v, { cap: 1.05 }); crackFeet(Math.max(0.4, a - 0.3), top); faceFeet(a - 0.2, r.v - 0.3, 0.4, 0.3); faceFeet(r.v + 0.25, top, 0.4, 0.28);
      } else if (st === 'lunge') { // one long throw to a good hold
        const m = (a + b) / 2, g = -1; for (; v < m - 0.3; v += 0.34) inCrack(v), this.add({ kind: 'lay', u: this.crackAt(crack, v + 0.17) - 0.014, v: v + 0.17, dir: [-0.95, -0.3] }); edge(this.spine(m) + 0.22, m - 0.02, { cap: 1.15, w: 0.2 }); edge(this.spine(m) - 0.2, m + 0.05, { cap: 1.05, w: 0.18 }); edge(this.spine(m + 0.9) + 0.05, m + 0.92, { kind: 'jug', w: 0.3, d: 0.06, lunge: 1 }); edge(this.spine(m + 0.5) - 0.42, m + 0.52, { kind: 'crimp', d: 0.02, cap: 0.95 }); for (v = m + 1.18; v < top; v += 0.3) inCrack(v); crackFeet(a, m - 0.8); crackFeet(m + 0.2, top); faceFeet(Math.max(0.4, a - 0.3), top, 0.32, 0.26);
      } else if (st === 'chimney') {
        const ch = s.chimney; const half = (y) => lerpList(ch.w, y) / 2; for (let y = ch.v0 + 0.25; y < b; y += 0.27) { this.add({ kind: 'back', u: this.spine(y) - half(y), v: y, dir: [0, -1], chim: 1 }); this.add({ kind: 'push', u: this.spine(y) + half(y), v: y - 0.12, chim: 1 }); } v = b - 0.6; for (let y = ch.v1 - 1.1; y < Math.min(this.H - 0.2, b + 0.1); y += 0.32) edge(this.spine(y) + 0.52, y, { kind: 'jug', w: 0.22, d: 0.05 }), edge(this.spine(y) - 0.52, y + 0.14, { kind: 'jug', w: 0.22, d: 0.05 }); v = Math.max(v, b);
      } else if (st === 'slab') { // friction: hardly anything for the hands, everything for the feet
        let g = side1; for (; v < top; v += 0.36) { g = -g; const u = this.spine(v) + g * (0.15 + R() * 0.16); if (R() < 0.3) this.add({ kind: 'crimp', u, v, bump: 1, w: 0.12, d: 0.014, cap: 1.0 }); else this.add({ kind: 'sloper', u, v, bump: R() < 0.5 ? 3 : 2, w: 0.2, d: 0.018, cap: 0.95 + R() * 0.2 }); } side1 = g; for (let y = 0.3; y < top; y += 0.24) for (const q of [-1, 1]) this.add({ kind: 'smear', u: this.spine(y) + q * (0.10 + R() * 0.17), v: y + j(0.05), cap: 0.78 + R() * 0.38, bump: R() < 0.4 ? 3 : 0, w: 0.16, d: 0.012 });
      }
    }
    this.fillGaps(edge);
    // in the open books, a small edge halfway between two finger locks: a short step now, and something further to stretch for
    s.zones.forEach((z, i) => { if (z.style !== 'stem') return; const L = this.holds.filter((h) => KIND[h.kind].jam && !h.extra && h.v > (i ? s.zones[i - 1].to : 0) && h.v < z.to); for (let k = 0; k < L.length - 1; k++) if (L[k + 1].v - L[k].v > 0.34) edge(L[k].u + (k % 2 ? 0.13 : -0.13), (L[k].v + L[k + 1].v) / 2, { w: 0.12, d: 0.028, cap: 0.92, extra: 1 }); });
  }
  /** no stretch may hold a blank longer than an arm can span */
  fillGaps(edge) { const c = this.sec.chimney, L = this.holds.filter((h) => !h.foot && (!c || h.v < c.v0 || h.v > c.v1)).sort((a, b) => a.v - b.v); for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], g = b.v - a.v; if (g > 0.56 && !b.chim && !a.chim && !(c && b.v > c.v1 - 1 && a.v < c.v0 + 1)) edge(this.spine(a.v + g / 2) + (i % 2 ? 0.14 : -0.14), a.v + g / 2, { cap: 1 }); } }
  ledgeHolds(edge, foot, R, j) {
    const L = this.sec.ledgeLine; for (let u = L.from; u >= L.to; u -= 0.24) { const d = lerpList(L.d.slice().reverse(), u); this.add({ kind: 'fledge', u, v: 0.012, cap: clamp(0.55 + d * 0.8, 0.6, 1), start: u > L.from - 1.1, ledgeD: d }); this.add({ kind: 'ledge', u: u + 0.1, v: 0.02, cap: 0.75 }); if (d < 0.45) { this.add({ kind: 'smear', u: u + j(0.05), v: -0.62 - R() * 0.12, cap: 1.05 }); if (R() < 0.45) foot(u, -0.42 - R() * 0.1, { cap: 0.95 }); } }
    for (let u = L.from; u > L.to; u -= 0.40) { const n = Math.exp(-(((u + 2) / 1.7) ** 2)); if (n < 0.5) edge(u + j(0.06), 1.22 + j(0.1), { kind: R() < 0.6 ? 'edge' : 'crimp', ang: j(0.2) }), R() < 0.6 && edge(u - 0.2, 1.5 + j(0.08), { kind: 'edge' }); }
    const c = this.sec.cracks[0]; for (let v = 0.7; v < 5.4; v += 0.3) { this.add({ kind: this.width(c, v) > 0.14 ? 'arm' : 'fist', u: this.crackAt(c, v), v, width: this.width(c, v) }); if (R() < 0.75) edge(c.u + (R() < 0.5 ? -1 : 1) * (0.26 + R() * 0.1), v + 0.12, { kind: 'edge' }); } for (let v = 0.35; v < 5.3; v += 0.28) { this.add({ kind: 'fjam', u: this.crackAt(c, v), v }); if (R() < 0.8) foot(c.u + (R() < 0.5 ? -1 : 1) * (0.24 + R() * 0.12), v + 0.1); }
  }
}
function lerpPath(p, v) { if (v <= p[0][1]) return p[0][0]; for (let i = 1; i < p.length; i++) if (v <= p[i][1]) { const t = (v - p[i - 1][1]) / (p[i][1] - p[i - 1][1]), s = t * t * (3 - 2 * t); return mix(p[i - 1][0], p[i][0], mix(t, s, 0.5)); } return p[p.length - 1][0]; }
