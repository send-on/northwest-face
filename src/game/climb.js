// The climbing itself: balance, reach, grip, pump and nerve. No graphics in here, so it can be tested on its own.
import { KIND, rng } from '../world/wallfn.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, dist = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);
/** in simple play: a move up to here is an ordinary one, and two holds on offer are never closer than a thumb needs */
export const PLAIN = 0.46, APART = 0.27, HANG = 0.25, SHAKE = 22;
export const LIMBS = ['LH', 'RH', 'LF', 'RF'];

/** distance from a point to a convex shape given by up to four points */
function outside(p, pts) {
  if (!pts.length) return 1; if (pts.length === 1) return Math.hypot(p.u - pts[0].u, (p.v - pts[0].v) * 0.25);
  const c = { u: pts.reduce((s, q) => s + q.u, 0) / pts.length, v: pts.reduce((s, q) => s + q.v, 0) / pts.length }, r = pts.slice().sort((a, b) => Math.atan2(a.v - c.v, a.u - c.u) - Math.atan2(b.v - c.v, b.u - c.u)); let inside = r.length > 2, best = 9;
  for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; if (r.length === 2 && i) break; const ex = b.u - a.u, ey = b.v - a.v, L = ex * ex + ey * ey || 1e-6, t = clamp(((p.u - a.u) * ex + (p.v - a.v) * ey) / L); best = Math.min(best, Math.hypot(p.u - a.u - ex * t, p.v - a.v - ey * t)); if (ex * (p.v - a.v) - ey * (p.u - a.u) < 0) inside = false; }
  return inside ? 0 : best;
}

export class Climb {
  constructor(shape, who, o = {}) {
    this.W = shape; this.sec = shape.sec; const H = (this.H = who.H); this.small = clamp((1.78 - H) / 0.18, 0, 1); this.guided = o.guided !== false; this.easy = o.easy || 0; this.simple = !!o.simple; /* simple: one strength, no slips or misses, and the right technique comes by itself */
    this.d = { sw: 0.105 * H, torso: 0.285 * H, arm: 0.392 * H * 0.955, hw: 0.055 * H, leg: 0.478 * H * 0.975 }; this.ev = []; this.stats = { moves: 0, solid: 0, slips: 0, falls: 0, rests: 0, big: 0, tech: {} }; this.t = 0; this.R = rng(((shape.seed || 1) * 1009) | 0); /* the same climb every time */ this.reset();
  }
  /** how far along the climb a hold is */
  along(h, d = this.dirNow()) { return h.chim ? h.v : h.u * d.u + h.v * d.v; }
  /**
   * Simple play: what one hand move takes out of the arms, in hundredths of your strength. A short move costs next to nothing.
   * A long one costs more the further it goes, and depends on what you pull on, what you land on, how steep it is and the weather,
   * so the rock itself says when to go big: long reaches are cheap on good holds and dear on poor ones.
   */
  cost(e) {
    const L = this.L[e.k], O = this.L[e.k === 'LH' ? 'RH' : 'LH'], d = this.dirNow(), far = clamp((this.along(e.h, d) - Math.max(this.along(O.hold || O, d), this.along(L.hold || L, d)) - PLAIN) / 0.42); if (far <= 0) return 1.1;
    const poor = (h) => clamp((1.34 - (h ? this.capFor(h) : 0.9)) / 0.7), feet = (this.on('LF') ? 0.5 : 0) + (this.on('RF') ? 0.5 : 0), steep = this.inChimney ? 0 : clamp(0.42 - this.W.lean * 0.05, 0, 0.7) + (this.sec.roof && Math.abs(e.h.v - this.sec.roof.v) < 0.7 ? 0.5 : 0);
    return 1.1 + far * (4 + 5 * far + 30 * poor(O.hold) + 27 * poor(e.h) + 10 * steep + 9 * (1 - feet) + 18 * (this.sec.wx?.storm || 0));
  }
  /** Simple play: the two holds on offer. safe: the sensible next one. long: a good deal further, if there is one worth the name. */
  lines() {
    const d = this.dirNow(), at = Math.max(...['LH', 'RH'].map((k) => this.along(this.L[k].hold || this.L[k], d))), A = []; for (const e of this.options()) if (!e.h.foot) { e.s = this.score(e, null); e.adv = this.along(e.h, d) - at; A.push(e); }
    const was = this.line || {}, same = (o) => o && A.find((e) => e.h === o.h && e.k === o.k), floor = mix(-1.4, -2.9, clamp(this.urge * 1.4 - 0.4)); let safe = null, long = null;
    for (const e of A) if (e.ok && (!safe || e.s - Math.max(0, e.adv - PLAIN) * 0.7 > safe.q)) { safe = e; e.q = e.s - Math.max(0, e.adv - PLAIN) * 0.7; } if (safe && safe.s < floor) safe = null;
    if (!safe && this.dull > 0.4) for (const e of A) if (!safe || e.s > safe.s) { safe = e; e.only = 1; } { const o = same(was.safe); if (o?.ok && safe && !safe.only) { o.q = o.s - Math.max(0, o.adv - PLAIN) * 0.7; if (o.q > safe.q - 0.4) safe = o; } }
    if (safe && !safe.only) { const near = Math.max(0.12, safe.adv); for (const e of A) { if (e.adv < near + 0.18 || dist(e.h, safe.h) < APART || e.h.loose) continue; const O = this.L[e.k === 'LH' ? 'RH' : 'LH'], g = this.L[e.k].g, line = this.sec.traverse || e.h.chim ? 0 : Math.abs(e.h.u - this.W.spine(e.h.v)); e.w = Math.min(e.adv, 0.95) * 1.7 + Math.min(1.4, this.capFor(e.h)) * 0.5 - Math.max(0, g * (O.u - e.h.u) - 0.08) * 2.2 - line * 0.5 - (e.lunge ? 0.15 + e.res : 0) - e.barn * 1.2; if (was.long && was.long.h === e.h && was.long.k === e.k) e.w += 0.3; if (e.w > 0.35 && (!long || e.w > long.w)) long = e; } }
    for (const e of [safe, long]) if (e) { e.cost = e.only ? Math.min(6, this.cost(e)) : this.cost(e); if (e.tip === undefined) e.tip = this.tip(e); } return { safe, long };
  }
  /** is there enough left in the arms for this one? */
  can(e) { return this.strength * 100 >= e.cost + 3; }
  emit(type, x = {}) { this.ev.push({ type, ...x }); }
  reset() { this.recent = []; this.lastHand = null; this.hint = null; this.line = null; this.dull = 0; this.save = 0;
    const S = this.W, tr = this.sec.traverse, c = { u: tr ? this.sec.ledgeLine.from - 0.45 : S.spine(0), v: 0 };
    this.L = {}; for (const k of LIMBS) this.L[k] = { k, hand: k[1] === 'H', g: k[0] === 'L' ? -1 : 1, hold: null, u: c.u, v: 0, mv: null, set: 0.85, slip: 0, pump: 0, chalk: 1, load: 0, margin: 9 };
    this.hip = { u: c.u, v: this.d.leg * 0.93 }; this.hv = { u: 0, v: 0 }; this.lean = { x: 0, y: 0 }; this.flag = null; this.knee = null; this.resting = null; this.calm = 1; this.state = 'climb'; this.barn = 0; this.swing = 0; this.queue = []; this.press = null; this.footWait = 0; this.gust = 0; this.kneeT = 0; this.style = null; this.urge = 0;
    for (const k of ['LF', 'RF']) this.place(k, this.best((h) => h.start && h.foot, { u: c.u + this.L[k].g * 0.14, v: 0 }));
    for (const k of ['LH', 'RH']) { const o = k === 'LH' ? null : this.L.LH.hold; this.place(k, this.best((h) => !h.foot && h !== o && !h.loose && h.v > 0.75 * this.d.leg && h.v < this.d.leg + this.d.torso + this.d.arm * 0.7, { u: c.u + this.L[k].g * 0.16, v: this.H * 0.86 + this.L[k].g * 0.06 })); }
    this.settle(); this.hip = { ...this.target }; this.high = this.progress();
  }
  /** remembers this stance, so that a fall in simple play starts again from here */
  mark() { if (this.state !== 'climb' || !LIMBS.every((k) => this.on(k)) || this.L.LH.hold.loose || this.L.RH.hold.loose) return null; return { W: this.W, hold: Object.fromEntries(LIMBS.map((k) => [k, this.L[k].hold])), hip: { ...this.hip }, high: this.high }; }
  back(m) { if (!m || m.W !== this.W) return; for (const k of LIMBS) { this.place(k, m.hold[k], 0.95); this.L[k].pump = 0; } this.hip = { ...m.hip }; this.hv = { u: 0, v: 0 }; this.settle(); this.high = m.high; }
  best(f, p) { let b = null, s = 9; for (const h of this.W.holds) if (f(h)) { const d = dist(h, p); if (d < s) { s = d; b = h; } } return b; }
  place(k, h, set = 0.85) { const L = this.L[k]; L.hold = h; L.mv = null; L.slip = 0; if (h) { L.u = h.u; L.v = h.v; L.set = set; } }
  on(k) { return this.L[k].hold && !this.L[k].mv; }
  get inChimney() { return LIMBS.filter((k) => this.L[k].hold?.chim).length >= 2; }
  progress(p = this.hip) { return this.sec.traverse ? (p.v > 1.15 ? 12 + p.v : clamp(6.4 - p.u, 0, 12)) : p.v; }
  get total() { return this.sec.traverse ? 12 + 5.6 : this.W.H; }

  /** where the hips may be for this limb to stay on this hold: a disc in the plane of the wall */
  disc(k, h, knee = this.knee) {
    const d = this.d, g = this.L[k].g;
    if (h.kind === 'back') return { u: h.u + 0.13, v: h.v + 0.02, r: 0.20 + 0.06 * this.H }; if (h.kind === 'push') return { u: h.u - 0.50, v: h.v + 0.10, r: 0.27 + 0.10 * this.H };
    if (this.L[k].hand) { let r = d.arm; const same = knee && knee === (g < 0 ? 'L' : 'R'); if (same) r += 0.068 * this.H; const low = h.kind === 'ledge' || h.v < this.hip.v + 0.1; return { u: h.u - g * d.sw, v: h.v - d.torso, r: low ? Math.hypot(r, 0) : r }; }
    if (h.kind === 'heel') return { u: h.u - g * d.hw, v: h.v - 0.22, r: d.leg * 0.86 }; return { u: h.u - g * d.hw, v: h.v, r: d.leg, foot: 1 };
  }
  /** the most comfortable hips for a set of holds */
  comfort(map) {
    const F = [], H = []; for (const k of LIMBS) { const h = map[k]; if (h) (this.L[k].hand ? H : F).push(h); } const d = this.d, m = (a, f) => a.reduce((s, x) => s + f(x), 0) / a.length;
    if ([...F, ...H].filter((h) => h.chim).length >= 2) { const b = H.find((h) => h.kind === 'back') || H[0]; const p = F.find((h) => h.kind === 'push'); return { u: b?.kind === 'back' ? b.u + 0.16 : p ? p.u - 0.5 : m(H, (h) => h.u), v: mix(b ? b.v : m(F, (h) => h.v) + 0.2, F.length ? m(F, (h) => h.v) + 0.14 : b.v, 0.45) }; }
    if (!F.length) return H.length ? { u: m(H, (h) => h.u), v: m(H, (h) => h.v) - d.torso - d.arm * 0.93 } : { ...this.hip }; const fu = m(F, (h) => h.u), fv = m(F, (h) => h.v), lo = Math.min(...F.map((h) => h.v)); let u = fu, v = fv + d.leg * 0.70;
    if (H.length) { const hu = m(H, (h) => h.u), hv = m(H, (h) => h.v), hang = hv - d.torso - d.arm * 0.80; u = mix(fu, hu, 0.42); v = mix(v, hang, 0.62); v = clamp(v, lo + d.leg * 0.34, lo + d.leg * 0.96); for (const h of H) if (Math.abs(h.dir[0]) > 0.5) u += h.dir[0] * 0.07; }
    return { u, v };
  }
  /** pushes a hip position until every limb can reach its hold; returns how far short it stays */
  solve(map, want, knee) {
    const p = { ...want }, D = LIMBS.filter((k) => map[k]).map((k) => this.disc(k, map[k], knee)); let res = 0;
    for (let i = 0; i < 22; i++) { res = 0; for (const c of D) { const du = p.u - c.u, dv = p.v - c.v, l = Math.hypot(du, dv); if (l > c.r) { const e = l - c.r; res = Math.max(res, e); p.u -= (du / l) * e * 0.8; p.v -= (dv / l) * e * 0.8; } const lo = this.high0() * this.d.leg; if (c.foot && dv < lo) { const e = lo - dv; p.v += e * 0.6; if (dv < 0.03) res = Math.max(res, e * 0.6); } } if (res < 0.004) break; }
    return { p, res };
  }
  /** how bunched a leg may get, as a share of its length: high steps when really reaching */
  high0() { return this.urge > 0.4 ? 0.10 : 0.22; }
  holds(skip) { const m = {}; for (const k of LIMBS) if (k !== skip && k !== this.flag && this.L[k].hold && !this.L[k].mv?.off) m[k] = this.L[k].hold; return m; }
  /** how far the weight hangs outside the points holding you */
  barnFor(map, hip, flag = this.flag, knee = this.knee) {
    const P = LIMBS.filter((k) => map[k]).map((k) => map[k]); if (P.some((h) => h.kind === 'fledge' || h.kind === 'ledge') || P.some((h) => h.chim)) return 0; const c = { u: hip.u, v: hip.v + 0.04 * this.H }; const g = flag ? this.L[flag].g : 0; if (flag) { P.push({ u: hip.u + g * 0.46 * this.H * 0.62, v: hip.v - this.d.leg * 0.62 }); c.u += g * 0.02; }
    const jam = P.filter((h) => KIND[h.kind]?.jam || h.crackFoot).length; return Math.max(0, outside(c, P) * (jam > 2 ? 0.35 : jam > 1 ? 0.55 : jam ? 0.8 : 1) - 0.062 - (knee ? 0.055 : 0)); // a jam twists against the crack and holds you square
  }
  /** what would happen if this limb went for that hold */
  look(k, h, flag = this.flag, knee = this.knee) {
    const L = this.L[k], map = this.holds(k); if (flag && flag !== k) delete map[flag]; const m2 = { ...map, [k]: h }, want = this.comfort(m2); want.u += this.lean.x * 0.10; want.v += this.lean.y * 0.10;
    const s = this.solve(m2, want, knee), barn = this.barnFor(map, s.p, flag, knee), hands = L.hand ? this.L[k === 'LH' ? 'RH' : 'LH'] : null; let lock = 0; if (hands && map[hands.k]) { const sh = s.p.v + this.d.torso; lock = clamp((sh - map[hands.k].v + this.d.arm * 0.15) / (this.d.arm * 0.9), 0, 1.3); if (knee) lock *= 0.5; }
    const lunge = L.hand && s.res > 0.02 && s.res < (this.simple ? 0.165 : 0.155) * this.H && (h.cap > 0.95 || (this.simple && h.cap > 0.55)) && map.LF && map.RF && !!map[hands?.k]; const tall = 0.02 + Math.max(0, this.urge - 0.3) * 0.075 * this.H; const slack = L.hand ? tall : Math.max(tall, (this.base ?? 0) * 1.05); const ok = s.res <= slack; return { k, h, ok, lunge, res: s.res, hip: s.p, barn, lock, swing: barn > 0.045, off: barn > 0.17 };
  }
  capFor(h) { let c = h.cap; const s = this.small; if (h.kind === 'lock' || h.kind === 'tips') c *= 0.94 + 0.16 * s; else if (h.kind === 'thin') c *= 0.96 + 0.1 * s; else if (h.kind === 'fist' || h.kind === 'arm') c *= 1.04 - 0.09 * s; if (this.sec.wx?.storm > 0.5 && h.kind === 'smear') c *= 0.97; return c; }

  /** every hold near enough to matter, with what each would do; drives the markers on the rock */
  options() {
    const out = [], lv = Math.min(...['LH', 'RH'].map((k) => this.L[k].v)); for (const h of this.W.holds) { if (h.gone || Math.abs(h.u - this.hip.u) > 1.35 || h.v < this.hip.v - 1.25 || h.v > this.hip.v + 1.65) continue; if (LIMBS.some((k) => this.L[k].hold === h && !h.kind.includes('ledge'))) continue; const ks = h.foot ? ['LF', 'RF'] : ['LH', 'RH']; let b = null; for (const k of ks) { if (this.L[k].hold === h || this.L[k].mv) continue; const e = this.look(k, h); if (!e.ok && !e.lunge) continue; e.score = this.score(e, null); if (!b || e.score > b.score) b = e; } if (b) out.push(b); } void lv; return out;
  }
  dirNow() { if (!this.sec.traverse) { const v = this.hip.v + this.d.torso, a = this.W.spine(v), b = this.W.spine(v + 0.9), l = Math.hypot(b - a, 0.9); return { u: (b - a) / l, v: 0.9 / l }; } return this.hip.u > -5.0 && this.hip.v < 1.6 ? { u: -1, v: 0 } : { u: 0, v: 1 }; }
  score(e, dir) {
    const { k, h } = e, L = this.L[k], O = this.L[L.hand ? (k === 'LH' ? 'RH' : 'LH') : k === 'LF' ? 'RF' : 'LF'], d = dir || this.dirNow(), du = h.u - L.u, dv = h.v - L.v, p = h.chim && L.hand ? (h.v - this.hip.v) * 1.6 + 0.1 : du * d.u + dv * d.v, side = Math.abs(du * -d.v + dv * d.u); let s = 0;
    if (L.hand) { const lag = (O.u - L.u) * d.u + (O.v - L.v) * d.v; const line = this.sec.traverse || h.chim ? 0 : Math.abs(h.u - this.W.spine(h.v)); s = Math.min(p, 0.95) * 2.1 - Math.max(0, p - 0.95) * 2 + clamp(lag, -0.5, 0.6) * 1.1 - side * 0.7 + this.capFor(h) * 0.55 - e.lock * 0.75 - Math.max(0, L.g * (O.u - h.u) - 0.06) * 2.6 - (h.loose ? 1.4 : 0) - (e.lunge ? 0.9 : 0) - line * 0.35; if (p < 0.12) s -= 2.2; if (h.kind === 'lay' && this.style !== 'lay') s -= 0.12; if (h.small && this.L[O.k].hold?.small) s -= 0.2; if (h.lunge) s += 0.5; }
    else { const t = { u: e.hip.u + L.g * 0.15, v: e.hip.v - this.d.leg * 0.62 }; s = 1.1 + this.capFor(h) * 0.8 - Math.hypot((h.u - t.u) * 1.1, h.v - t.v) * 1.9 - Math.max(0, L.g * (O.u - h.u) - 0.02) * 1.6 + clamp(p, -0.3, 0.5) * 0.8; if (h.kind === 'push' || h.kind === 'fjam') s += 0.2; if (h.crackFoot && O.hold?.crackFoot && Math.abs(O.v - h.v) < 0.12) s -= 0.7; }
    if (L.hand) for (const r of this.recent) if (r === h) s -= 1.1; if (L.hand && this.lastHand === k) s -= 0.25; s -= e.barn * (this.flag || this.knee ? 2 : 4.5) + (e.off ? 2.5 : 0); return s;
  }
  /** the move a sensible partner would shout up to you */
  suggest(dir = null, kinds = 'hand') { let b = null; const T = this.options(); for (const e of T) { if (kinds === 'hand' ? e.h.foot : kinds === 'foot' ? !e.h.foot : false) continue; const s = this.score(e, dir); if (!b || s > b.s) b = { ...e, s }; } if (!b || b.s < (this.L.LH.hold && this.L.RH.hold ? mix(-1.4, -2.9, clamp(this.urge * 1.4 - 0.4)) : -9)) return null; b.tip = this.tip(b); return b; }
  /** would flagging or dropping a knee make this move better? */
  tip(e) {
    if (!this.L[e.k].hand || this.inChimney || this.sec.id === 'visor') return null; const T = [];
    if (e.barn > 0.045 && !this.flag) { for (const f of ['LF', 'RF']) { if (!this.L[f].hold || !this.L[f === 'LF' ? 'RF' : 'LF'].hold) continue; const q = this.look(e.k, e.h, f, null); if (q.ok || q.lunge) T.push({ do: 'flag', foot: f, gain: e.barn - q.barn }); } }
    if ((e.lock > 0.62 || e.lunge || e.barn > 0.045) && !this.knee && this.kneeOk(e.k[0])) { const q = this.look(e.k, e.h, null, e.k[0]); if (q.ok || (e.lunge && q.res < e.res)) T.push({ do: 'knee', side: e.k[0], gain: (e.barn - q.barn) + (e.lock - q.lock) * 0.14 + (e.lunge && q.ok ? 0.2 : 0) }); }
    T.sort((a, b) => b.gain - a.gain); return T[0]?.gain > 0.028 ? T[0] : null;
  }
  kneeOk(side) { const f = this.L[side + 'F']; return !!(f.hold && !f.mv && ['fedge', 'stem', 'fledge', 'toe', 'fjam'].includes(f.hold.kind) && this.L.LF.hold && this.L.RF.hold); }

  // ── what the player can do ──
  setFlag(foot) { if (this.state !== 'climb' || this.inChimney) return false; if (this.flag || !foot) { this.endFlag(); return true; } const o = foot === 'LF' ? 'RF' : 'LF'; if (!this.on(o) || !this.on(foot)) return false; this.knee = null; this.flag = foot; this.L[foot].hold = null; this.L[foot].mv = null; this.footWait = 0.3; this.count('flag'); this.emit('flag', { foot }); return true; }
  endFlag() { if (!this.flag) return; const f = this.flag; this.flag = null; this.L[f].u = this.hip.u + this.L[f].g * 0.2; this.L[f].v = this.hip.v - this.d.leg * 0.75; this.footWait = 0; }
  setKnee(side) { if (this.state !== 'climb') return false; if (this.knee || !side) { this.knee = null; return true; } if (!this.kneeOk(side)) return false; this.endFlag(); this.knee = side; this.count('drop knee'); this.emit('knee', { side }); return true; }
  count(n) { this.stats.tech[n] = (this.stats.tech[n] || 0) + 1; }
  /** send a limb to a hold. held: the player is still pressing, so they can choose the moment to set it */
  go(k, h, held = false, cost = null) {
    const L = this.L[k]; if (this.state !== 'climb' || L.mv || h.gone) return false; if (L.hand && this.L[k === 'LH' ? 'RH' : 'LH'].mv) return false; const e = this.look(k, h); if (!e.ok && !e.lunge) return false; if (this.resting && (L.hand || !this.simple)) this.rest(false); if (this.flag === k) this.flag = null;
    const from = L.hold, D = dist(L, h), dur = (L.hand ? 0.24 : 0.20) + D * (L.hand ? 0.22 : 0.20) + (e.lunge ? 0.05 : 0) + (this.simple && L.hand && !(this.line?.long?.h === h) ? 0.03 : 0); L.mv = { u0: L.u, v0: L.v, h, t: 0, dur, held, e, off: true, touch: 0 }; L.hold = null; L.slip = 0;
    if (L.hand) { this.lastHand = k; if (from) { this.recent.push(from); if (this.recent.length > 7) this.recent.shift(); } const O = this.L[k === 'LH' ? 'RH' : 'LH']; if (this.simple) { const p = cost ?? this.cost(e); if (p > 5) this.stats.big++; for (const q of [L, O]) q.pump = Math.min(100, q.pump + p); } else O.pump = Math.min(100, O.pump + (0.35 + e.lock * 1.5 + (e.lunge ? 3.2 : 0) + e.barn * 9) * this.effort()); this.stats.moves++; if (e.swing) { this.swing = Math.min(1.2, this.swing + e.barn * 5); this.calm = clamp(this.calm - e.barn * 0.9); this.emit('swing', { by: e.barn, off: e.off }); } }
    this.emit('go', { k, h, lunge: e.lunge, dur }); return true;
  }
  release(k) { const L = this.L[k]; if (L?.mv) L.mv.held = false; }
  effort() { return this.simple ? HANG * (this.tire || 1) : (1 + 0.55 * (1 - this.calm)) * (this.easy ? 0.6 : 1); }
  /** what is left in the arms, 0 to 1 */
  get strength() { return 1 - Math.max(this.L.LH.pump, this.L.RH.pump) / 100; }
  rest(on) { if (on && this.state === 'climb') { if (this.resting || this.L.LH.mv || this.L.RH.mv) return; if (this.flag) this.endFlag(); this.resting = { t: 0, k: this.L.LH.pump > this.L.RH.pump ? 'LH' : 'RH', sw: 0 }; const o = this.resting.k === 'LH' ? 'RH' : 'LH'; if (!this.on(o) && !this.standing()) this.resting = null; else { this.stats.rests++; this.emit('rest', { k: this.resting.k }); } } else if (!on && this.resting) { this.resting = null; this.emit('restEnd'); } }
  standing() { const a = this.L.LF.hold, b = this.L.RF.hold; return !!(a && b && a.kind === 'fledge' && b.kind === 'fledge' && (a.ledgeD ?? 1) > 0.32); }
  /** how good this stance is to rest on, 0 to 1 */
  restQ() { if (this.standing()) return 1; if (this.inChimney) return 0.9; const f = ['LF', 'RF'].reduce((s, k) => s + (this.on(k) ? this.capFor(this.L[k].hold) : 0), 0) / 2, h = Math.max(...['LH', 'RH'].map((k) => (this.on(k) ? this.capFor(this.L[k].hold) : 0))); return clamp(0.12 + 0.42 * f * clamp(h - 0.45, 0, 1) + (this.L.LF.hold?.kind === 'stem' && this.L.RF.hold?.kind === 'stem' ? 0.32 : 0) + (this.L.LF.hold?.kind === 'fjam' || this.L.RF.hold?.kind === 'fjam' ? 0.1 : 0), 0.05, 0.95); }

  settle() { const map = this.holds(); for (const k of LIMBS) { const m = this.L[k].mv; if (m && m.t / m.dur > 0.12) map[k] = m.h; } const w = this.comfort(map); w.u += this.lean.x * 0.17; w.v += this.lean.y * 0.17 + this.urge * 0.16; if (this.resting) w.v -= this.d.leg * 0.10; if (this.standing()) { const f = (this.L.LF.v + this.L.RF.v) / 2; w.v = Math.max(w.v, f + this.d.leg * (0.90 + 0.05 * this.lean.y)); } this.target = this.solve(map, w, this.knee).p; }

  /** advance the world by dt seconds */
  step(dt) {
    this.t += dt; this.save = Math.max(0, (this.save || 0) - dt); if (this.state !== 'climb') return; const S = this.L; for (const k of LIMBS) { const L = S[k], m = L.mv; if (!m) continue; m.t += dt; const f = clamp(m.t / m.dur), e = f * f * (3 - 2 * f); L.u = mix(m.u0, m.h.u, e); L.v = mix(m.v0, m.h.v, e); if (f >= 1) { m.touch += dt; if (!m.held || m.touch > 0.62 || !L.hand) this.land(k, m); } }
    this.settle(); const kx = 42, cx = 11.5; this.hv.u += ((this.target.u - this.hip.u) * kx - this.hv.u * cx) * dt; this.hv.v += ((this.target.v - this.hip.v) * kx - this.hv.v * cx) * dt; this.hip.u += this.hv.u * dt; this.hip.v += this.hv.v * dt; this.swing = Math.max(0, this.swing - dt * 1.1); this.kneeT += ((this.knee ? (this.knee === 'L' ? -1 : 1) : 0) - this.kneeT) * Math.min(1, dt * 7);
    this.loads(dt); if (this.state !== 'climb') return; if (this.guided) this.autoFeet(dt); if (this.resting) this.doRest(dt);
    this.think = (this.think ?? 0) - dt; if (this.think <= 0) { this.think = 0.22; if (!this.resting && !S.LH.mv && !S.RH.mv) { if (this.simple) { this.line = this.lines(); this.hint = this.line.safe; if (this.hint) this.hint.s = this.score(this.hint, null); } else this.hint = this.suggest(); this.dull = !this.hint || this.hint.s < -0.45 ? (this.dull || 0) + 0.22 : 0; if (this.dull > 0.3 && this.dull < 6) this.urge = 1; } }
    const p = this.progress(); if (p > this.high + 0.02) this.high = p; this.finish();
  }
  land(k, m) {
    const L = this.L[k], h = m.h; L.mv = null; L.hold = h; L.u = h.u; L.v = h.v; L.slip = 0; L.chalk = Math.max(0, L.chalk - (L.hand ? 0.028 : 0)); let set = 0.80, tag = '';
    if (L.hand) { const t = m.touch; if (t > 0.05) { const q = Math.exp(-(((t - 0.20) / 0.13) ** 2)); set = 0.74 + 0.26 * q; if (q > 0.62) { set = 1; tag = 'solid'; this.stats.solid++; this.calm = clamp(this.calm + 0.03); } else if (t >= 0.55) { set = 0.97; tag = 'over'; L.pump = Math.min(100, L.pump + 1.6); } } if (this.simple) { set = 0.95; tag = ''; this.think = 0; }
      if (m.e.lunge) { const good = this.simple || tag === 'solid' || h.cap > 1.3 || (this.easy && true) || this.R() < 0.62 + 0.3 * this.calm; this.count('deadpoint'); if (!good) { L.hold = null; L.slip = 0; this.swing = 1; this.calm = clamp(this.calm - 0.16); this.stats.slips++; this.save = 1.7; this.emit('miss', { k, h }); return; } }
      if (m.e.lunge) { const map = this.holds(); for (const f of ['LF', 'RF']) { const x = this.L[f]; if (!x.hold) continue; const r = this.solve(map, this.comfort(map), null); if (r.res > 0.03) { x.hold = null; delete map[f]; this.swing = 0.7; this.emit('cut', { k: f }); } } this.footWait = 0.35; }
      this.count(KIND[h.kind].name); if (h.kind === 'lay') this.style = 'lay'; else if (KIND[h.kind].jam) this.style = 'jam'; if (this.flag && !this.resting) { this.flagUsed = 1; this.endFlag(); } if (this.knee) this.knee = null; } else { set = m.held ? 0.95 : this.guided ? 0.9 : 0.96; if (['heel', 'smear', 'stem', 'fjam', 'push', 'toe'].includes(h.kind)) this.count(KIND[h.kind].name); }
    L.set = set; this.emit('land', { k, h, tag, set }); if (h.loose) { L.creak = 0.9 + this.R() * 0.8; this.emit('creak', { k, h }); } this.footWait = Math.min(this.footWait, 0.06);
  }
  loads(dt) {
    const S = this.L, lean = this.W.lean, hx = this.hip, com = { u: hx.u, v: hx.v + 0.04 * this.H }; const roof = this.sec.roof && hx.v + 0.5 > this.sec.roof.v - 0.7 && hx.v < this.sec.roof.v + 0.25 ? 0.16 : 0; const need = clamp(0.36 - 0.0115 * lean, 0.05, 0.8) + roof; let fe = 0; const gust = this.gust; const stand = this.standing(), ch = this.inChimney;
    for (const k of ['LF', 'RF']) { const L = S[k]; if (!this.on(k)) continue; const c = this.capFor(L.hold), off = Math.abs(com.u - L.u), over = L.hold.kind === 'fledge' || ch ? 1 : clamp(1.12 - off * 0.62, 0.35, 1); let e = c * (0.7 + 0.3 * L.set) * over; const hi = (hx.v - L.v) / this.d.leg; if (L.hold.kind === 'smear') e *= clamp(0.80 + 0.5 * ss(0.35, 0.75, hi) - 0.16 * Math.max(0, this.lean.y) + 0.10 * Math.max(0, -this.lean.y), 0.4, 1.25); L.eff = e; fe += e / 2; L.margin = e / 0.42; if (L.hold.kind === 'smear' || L.hold.kind === 'push') { const bad = L.hold.kind === 'push' ? Math.abs(L.v - hx.v + 0.1) > 0.62 : e < 0.40; if ((bad || L.loose) && !this.simple) { L.slip += dt * (bad ? 1.1 : 0); if (L.slip > 1) this.skate(k); } else L.slip = Math.max(0, L.slip - dt * 1.4); } }
    if (this.flag) fe += 0.22; if (this.knee) fe += 0.10; const map = this.holds(); for (const k of LIMBS) if (S[k].mv) delete map[k]; this.barn = this.barnFor(map, hx); let tot = mix(1.02, need, clamp(fe) ** 0.75) + this.barn * 1.7 + this.swing * 0.10 + gust * 0.14 - (this.knee ? 0.07 : 0); if (stand) tot = 0.02 + gust * 0.03; else if (ch) tot = 0.10 + (fe < 0.4 ? 0.5 : 0); tot = Math.max(0.02, tot);
    const act = ['LH', 'RH'].filter((k) => this.on(k) && !(this.resting && this.resting.k === k)); let W = 0; for (const k of act) { const L = S[k], h = L.hold, dx = com.u - h.u, dy = com.v - h.v, l = Math.hypot(dx, dy) || 1; L.eff = h.chim || h.kind === 'ledge' ? 1 : clamp(0.52 + 0.55 * Math.max(-0.4, (dx * h.dir[0] + dy * h.dir[1]) / l), 0.3, 1.05); L.w = this.capFor(h) * L.eff; W += L.w; }
    for (const k of ['LH', 'RH']) {
      const L = S[k]; if (!act.includes(k)) { L.load = 0; L.margin = 9; L.slip = 0; if (!this.resting || this.resting.k !== k) L.pump = Math.max(0, L.pump - dt * 0.5); continue; } const h = L.hold; L.load = (tot * L.w) / (W || 1); const sh = { u: hx.u + L.g * this.d.sw, v: hx.v + this.d.torso }, r = dist(sh, h) / this.d.arm, bent = h.chim ? 0.8 : 1.5 - 0.72 * ss(0.55, 0.92, r); const grip = L.w * (0.6 + 0.4 * L.set) * (0.80 + 0.20 * L.chalk);
      const rate = (3.7 * L.load * bent) / Math.max(0.2, grip) * this.effort() - 0.30 * (1 - clamp(L.load * 2.6)); L.pump = clamp(L.pump + rate * dt, 0, 100); L.margin = (grip * (1 - 0.72 * (L.pump / 100) ** 2.6) * 1.35) / Math.max(0.03, L.load); if (L.creak !== undefined && L.creak !== null && h.loose) { L.creak -= dt * (0.4 + L.load * 2.2); if (L.creak <= 0) { L.creak = null; h.gone = true; L.hold = null; this.swing = 0.9; this.calm = clamp(this.calm - 0.2); this.stats.slips++; this.save = 1.7; this.emit('break', { k, h }); continue; } }
      if (this.simple) L.slip = 0; else if (L.margin < 1 || (L.pump >= 99.5 && !stand && !ch)) { const was = L.slip; L.slip += (dt * (L.margin < 0.7 ? 1.25 : 0.7)) * (this.easy ? 0.6 : 1) * (this.save > 0 ? 0.22 : 1); if (was <= 0) this.emit('slipping', { k }); this.calm = clamp(this.calm - dt * 0.10); if (L.slip >= 1) { L.hold = null; L.slip = 0; this.stats.slips++; this.save = 1.7; this.emit('pop', { k, h, why: L.pump > 82 ? 'pump' : 'grip' }); this.swing = 0.8; this.calm = clamp(this.calm - 0.12); } } else L.slip = Math.max(0, L.slip - dt * 1.6);
    }
    const pm = Math.max(S.LH.pump, S.RH.pump); this.calm = clamp(this.calm + dt * (stand || ch ? 0.05 : 0.004 - 0.012 * ss(55, 95, pm) - this.barn * 0.12 - gust * 0.02));
    const hands = ['LH', 'RH'].filter((k) => S[k].hold && !S[k].mv).length + (this.resting && this.on(this.resting.k) ? 0 : 0), feet = ['LF', 'RF'].filter((k) => S[k].hold && !S[k].mv).length, moving = ['LH', 'RH'].some((k) => S[k].mv);
    if (this.simple) { if (this.strength < 0.006 && !this.resting && !stand && !ch) { this.empty = (this.empty || 0) + dt; if (this.empty > 4) this.fall('pump'); } else this.empty = 0; return; }
    if (!stand && !ch) { const slab = lean > 18; if ((hands === 0 && !(slab && feet === 2 && this.barn < 0.12) && !(moving && slab)) || (hands === 1 && feet === 0 && S[S.LH.hold ? 'LH' : 'RH'].margin < 0.9)) { this.hang = (this.hang || 0) + dt; if (this.hang > (hands ? 1.4 : moving ? 0.55 : 0.32)) this.fall(hands ? 'feet' : pm > 82 ? 'pump' : S.LF.slipped || S.RF.slipped ? 'feet' : this.swing > 0.5 ? 'swing' : 'grip'); } else this.hang = 0; }
    if (moving && this.barn > 0.17 && !stand) { const o = S.LH.mv ? S.RH : S.LH; if (o.hold && o.load / Math.max(0.2, o.w || 1) > 0.5 && this.barn > 0.24) { this.off = (this.off || 0) + dt; if (this.off > (this.save > 0 ? 1.4 : 0.6)) this.fall('swing'); } } else this.off = 0;
  }
  skate(k) { const L = this.L[k]; if (!L.hold) return; L.hold = null; L.slip = 0; L.slipped = 1; this.stats.slips++; this.calm = clamp(this.calm - 0.10); this.emit('skate', { k }); this.footWait = 0.25; }
  fall(why) { if (this.state !== 'climb') return; this.state = 'fall'; this.why = why; this.stats.falls++; this.resting = null; this.flag = null; this.knee = null; this.emit('fall', { why, at: this.progress() }); }
  doRest(dt) {
    const r = this.resting, L = this.L[r.k], o = this.L[r.k === 'LH' ? 'RH' : 'LH'], q = this.restQ(); r.t += dt; r.sw += dt; r.q = q; if (this.simple) { for (const x of [L, o]) x.pump = Math.max(0, x.pump - dt * SHAKE); this.calm = 1; if (r.sw > 1.5 && o.pump > 4) { r.sw = 0; r.k = o.k; this.emit('swap', { k: r.k }); } if (this.strength > 0.995 && !this.linger) this.rest(false); return; } L.pump = Math.max(this.standing() || this.inChimney ? 0 : 6, L.pump - dt * (2.2 + 9.5 * q)); if (this.standing() || this.inChimney) o.pump = Math.max(0, o.pump - dt * 6.5); L.chalk = Math.min(1, L.chalk + dt * 0.5); this.calm = clamp(this.calm + dt * (0.05 + 0.09 * q));
    if (r.sw > 2.1 && (o.pump > L.pump + 1 || L.pump < 7) && o.pump > 3) { r.sw = 0; r.k = o.k; if (L.hold && !L.mv) { L.set = Math.max(L.set, 0.9); } this.emit('swap', { k: r.k }); } if (L.pump <= 7 && this.calm > 0.97 && (o.pump <= 8 || (r.t > 7 && o.pump < 20))) this.rest(false);
  }
  /** feet follow the hands: whichever leg is stretched or bunched finds a better foothold */
  autoFeet(dt) {
    this.footWait -= dt; if (this.footWait > 0) return; const F = ['LF', 'RF'].map((k) => this.L[k]); if (F.some((f) => f.mv)) return; { const m = this.holds(); this.base = this.solve(m, this.comfort(m), this.knee).res; } const ch = this.inChimney, handMv = this.L.LH.mv || this.L.RH.mv; if (handMv && !ch) return; let b = null; const dir = this.dirNow(), hands = ['LH', 'RH'].filter((k) => this.L[k].hold).map((k) => this.L[k]); const hvM = hands.length ? hands.reduce((s, x) => s + x.v, 0) / hands.length : this.hip.v + 1; this.urge = Math.max(0, this.urge - dt * 0.6); const wantHip = Math.max(this.hip.v, hvM - this.d.torso - this.d.arm * mix(0.62, 0.12, this.urge));
    const goal = this.urge > 0.4 && !ch ? this.goal(dir) : null, short = (m) => this.solve({ ...m, [goal.k]: goal.h }, this.comfort({ ...m, [goal.k]: goal.h }), this.knee).res, g0 = goal ? short(this.holds(goal.k)) : 0;
    for (const pass of [0, 1]) for (const f of F) { if ((b && b.pass !== pass) || f.k === this.flag) continue; if (this.L[f.k === 'LF' ? 'RF' : 'LF'].hold === null && f.hold && !this.flag && !pass) continue; if (pass && (this.flag || F.every((x) => x.hold))) continue; const cur = f.hold ? this.fscore(f, f.hold, wantHip, dir) : -3; for (const h of this.W.holds) { if (!h.foot || h.gone || h === f.hold || Math.abs(h.u - this.hip.u) > 0.95 || h.v > this.hip.v - (h.kind === 'heel' || h.chim ? -0.35 : this.high0() * this.d.leg) || h.v < this.hip.v - this.d.leg * 1.05) continue; if (!h.kind.includes('ledge') && !h.crackFoot && F.some((x) => x.hold === h) && (this.urge < 0.6 || h.kind === 'smear')) continue; const s = this.fscore(f, h, wantHip, dir) - cur + this.urge * (f.hold ? clamp(h.v - f.hold.v, -0.4, 0.4) * 1.1 : 0) + (goal ? (g0 - short({ ...this.holds(goal.k), [f.k]: h })) * 9 : 0); if (s > mix(0.24, 0.08, this.urge) && (!b || s > b.s)) { const e = this.look(f.k, h); if (e.ok && e.barn < (pass || F.every((x) => !x.hold) ? 9 : this.urge > 0.4 ? 0.34 : Math.max(0.2, this.barn))) b = { s, k: f.k, h, pass }; } } }
    if (b && this.go(b.k, b.h)) this.footWait = 0.05; else this.footWait = 0.14;
  }
  /** the next handhold worth having, even if it is still out of reach */
  goal(dir) { let b = null; for (const k of ['LH', 'RH']) { const o = this.L[k === 'LH' ? 'RH' : 'LH']; if (this.L[k].mv || !o.hold) continue; for (const h of this.W.holds) { if (h.foot || h.gone || h === this.L[k].hold || h === o.hold) continue; const du = h.u - o.u, dv = h.v - o.v, p = du * dir.u + dv * dir.v; if (p < 0.08 || p > 0.9) continue; const s = -Math.abs(p - 0.3) - Math.abs(du * -dir.v + dv * dir.u) * 0.8 + this.capFor(h) * 0.2 + ((o.u - this.L[k].u) * dir.u + (o.v - this.L[k].v) * dir.v) * 0.8 - Math.max(0, this.L[k].g * (o.u - h.u)) * 1.2; if (!b || s > b.s) b = { s, k, h }; } } return b; }
  fscore(f, h, hipV, dir) {
    if (h.chim) { return 1.4 - Math.abs(h.v - (this.hip.v - 0.02 + f.g * 0.10 + (this.L.LH.hold ? 0.06 : 0))) * 3; } const o = this.L[f.k === 'LF' ? 'RF' : 'LF'], t = { u: this.hip.u + f.g * (0.15 + (h.kind === 'stem' ? 0.24 : 0)) + dir.u * 0.18, v: hipV - this.d.leg * (0.60 + (o.hold && o.v > h.v ? 0.07 : -0.05)) }; let s = 1 + this.capFor(h) * 0.75 - Math.hypot((h.u - t.u) * 1.0, (h.v - t.v) * 1.25) * 2.0 - Math.max(0, f.g * (o.u - h.u) - 0.03) * 1.8 - Math.max(0, (hipV - h.v) / this.d.leg - 0.88) * 4; if (h.crackFoot && o.hold?.crackFoot && Math.abs(o.v - h.v) < 0.14) s -= 1; if (h.kind === 'fledge' && this.sec.traverse && this.hip.u > -5.1) s += 0.5 - (this.L.LH.hold?.kind === 'ledge' && this.L.RH.hold?.kind === 'ledge' ? 2.4 : 0); return s;
  }
  /** pulling over the top of the stretch */
  finish() { const a = this.L.LH.hold, b = this.L.RH.hold; if (a?.top && b?.top && !this.L.LH.mv && !this.L.RH.mv) { this.state = 'top'; this.emit('top'); } }
}
