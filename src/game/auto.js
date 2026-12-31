// Auto play: somebody else climbs and you watch. It uses the same moves a player has, at a climber's pace, and films itself.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, r = (a, b) => a + Math.random() * (b - a);
/**
 * Where the camera may stand, seen from the climber's hips: p the camera, l what it looks at, in metres for someone 1.70 tall.
 * x runs towards the open side of the stretch, y up, z away from the wall. w: how often, far: a wide view, v: narrower lens.
 */
export const SHOTS = {
  below: { p: [1.05, -0.86, 1.95], l: [-0.06, 0.78, -0.15], w: 1.1 }, side: { p: [2.25, 0.15, 1.25], l: [0, 0.32, 0.05], w: 1.2 }, other: { p: [-1.75, 0.35, 1.7], l: [0.05, 0.42, 0], w: 1 },
  above: { p: [0.75, 2.35, 1.5], l: [-0.05, -0.15, 0.25], w: 1.2 }, hands: { p: [0.7, 1.05, 1.3], l: [-0.02, 0.62, -0.05], w: 0.9 }, feet: { p: [0.95, -0.95, 1.35], l: [0, -0.42, 0], w: 0.5 }, low: { p: [0.5, -2.5, 1.75], l: [0, 0.7, 0], w: 0.8 },
  vista: { p: [2.45, 0.55, 0.42], l: [-0.5, 0.22, 0.36], w: 1.5 }, along: { p: [-2.4, 0.2, 0.5], l: [0.5, 0.42, 0.34], w: 1.2 }, drop: { p: [0.8, 2.1, 0.95], l: [-0.05, -0.75, 0.32], w: 1.2 }, out: { p: [3.6, 1.8, 0.7], l: [-0.9, -0.1, 0.62], w: 0.9 },
  air: { p: [4.6, 1.3, 7.5], l: [0, 0.7, 0], w: 1, far: 1 }, wide: { p: [7, 3.2, 16], l: [0, 1.6, 0], w: 0.9, far: 1, v: 46 }, vast: { p: [15, 7.5, 27], l: [0, 2.6, 0], w: 0.7, far: 1, v: 46 }, down: { p: [2.6, 9.5, 5.5], l: [0, -0.4, 0], w: 0.8, far: 1 },
  front: { p: [0.45, -0.7, 2.4], l: [0, 0.35, 0], w: 0 }, deep: { p: [0.25, 1.5, 3.2], l: [0, 0.1, 0], w: 0 }, hall: { p: [1.4, 0.6, 9], l: [0, 0.6, 0], w: 0, far: 1 }, crest: { p: [1.7, 2.3, 3.4], l: [0, 0.35, -0.3], w: 0 },
};

export class Auto {
  constructor(g) { this.g = g; this.on = false; this.fast = false; this.wait = 1; this.used = false; this.rel = { a: 0, e: 0, d: 2, l: V(), f: 52 }; this.a = this.b = null; this.v = V(); this.w = V(); this.look = V(); document.addEventListener('visibilitychange', () => { if (!document.hidden && this.on) this.awake(true); }); }
  get speed() { return this.on && this.fast ? 2 : 1; }
  /** from here on the climber climbs alone */
  start() { if (this.on) return; const g = this.g; this.on = this.used = true; this.wait = r(0.7, 1.3); this.stuck = this.tries = 0; this.sel = undefined; this.low = r(0.36, 0.55); this.run = 0; this.shot = null; this.a = null; g.held = g.plan = g.want = null; g.aimT = 0; this.sync(); this.awake(true); if (g.st === 'climb') { g.ui.coach(['Sit back. Tap anywhere to take over', 'Sit back. Click anywhere to take over'], 4); if (g.c.flag) g.c.setFlag(null); for (const k of ['LH', 'RH', 'LF', 'RF']) g.c.release(k); } }
  /** and from here on it is yours, exactly where they are */
  stop() { if (!this.on) return; const g = this.g; this.on = this.fast = false; this.back = 1.8; if (g.hero) g.hero.lookAt = null; if (g.c) { g.c.linger = false; if (g.c.resting && g.c.strength > 0.9) g.c.rest(false); } g.idle = 0; g.plan = g.want = null; this.sync(); this.awake(false); if (g.st === 'climb' && !g.paused) { g.ui.coach(g.simple ? ['Your turn. Tap the glowing hold', 'Your turn. Click the glowing hold, or press <kbd>Space</kbd>'] : ['Your turn. Tap a ringed hold, or press <b>Reach</b>', 'Your turn. Press <kbd>Space</kbd> to reach for the ringed hold'], 3.5); g.tk = null; } }
  sync() { const g = this.g; g.ui.mode(g.simple); g.ui.auto(this.on, this.fast); g.ui.finger(null); g.ui.coach(null); g.ui.target(null); if (g.c) Object.assign(g.c, g.rules()); g.press = false; }
  /** a phone would dim and lock after a while with nobody touching it */
  async awake(on) { this.want = on; try { if (on && navigator.wakeLock && !this.lock) { const l = await navigator.wakeLock.request('screen'); if (!this.want) return void l.release(); this.lock = l; l.addEventListener('release', () => { if (this.lock === l) this.lock = null; }); } else if (!on && this.lock) { const l = this.lock; this.lock = null; await l.release(); } } catch { /* not offered here, or the battery is low */ } }

  // ── climbing ──
  enter() { const g = this.g; this.wait = r(0.5, 1); this.stuck = 0; this.first = true; this.run = 0; this.glance = 0; this.a = null; if (g.hero) g.hero.lookAt = null; }
  /** how long to hang there before the next move: quick little runs, breaths, and a longer look before anything hard */
  pace(t) { if (this.run > 0) { this.run--; return r(0.06, 0.3); } const q = Math.random(), hard = t && (t.lunge || t.tip || t.h.cap < 0.8); if (hard) return r(0.7, 1.7); if (q < 0.34) { this.run = 1 + ((Math.random() * 4) | 0); return r(0.3, 0.7); } if (q < 0.84) return r(0.35, 1); return r(1.1, 2.4); }
  /**
   * Big reach or small step? Cheap ones on good holds, yes. Dear ones only with fresh arms, now and then. And with the ledge in sight
   * everything that is left may go, because the arms get their rest up there anyway.
   */
  pick(big, t) { const g = this.g, c = g.c, S = c.strength * 100; if (!big || !c.can(big)) return t; const left = c.total - c.progress(); if (left * 26 < S && left > 0.5) return big; if (S - big.cost < 22) return t; return Math.random() < (big.cost < 12 ? 0.86 : big.cost < 20 ? 0.45 : S > 75 ? 0.18 : 0) ? big : t; }
  breath(sec) { const g = this.g, c = g.c; g.plan = g.want = null; c.rest(true); if (!c.resting) return false; c.linger = true; this.until = sec; return true; }
  drive(dt) {
    const g = this.g, c = g.c, S = c.strength, h = g.hero; c.tire = 1; if (this.glance > 0 && (this.glance -= dt) <= 0) h.lookAt = null;
    if (g.moving) { this.was = true; this.stuck = 0; h.lookAt = null; return; }
    if (c.resting) { if (c.resting.t > this.until && S > 0.93) { c.linger = false; c.rest(false); this.wait = r(0.35, 0.9); } g.markN = 99; return; }
    if (g.markN >= 8 && S > 0.3) { const m = c.mark(); if (m) { g.mark = m; g.markN = 0; } }
    if (this.first) { this.first = false; if (this.breath(r(2.4, 3.6))) return; }
    if (this.was) { this.was = false; this.sel = undefined; this.wait = this.pace(g.held); if (this.wait > 1.5 && Math.random() < 0.55) { this.glance = this.wait; const s = g.S[g.sec].side; h.lookAt = this.look.copy(h.rig.hips).add(this.w.set(s * r(3, 9), r(-4, 1.5), r(4, 9))); } }
    // rest early on a good stance, and always before the arms are empty
    if (this.wait < 0.25 && S < 0.8 && (S < 0.27 || (S < this.low && c.restQ() > 0.3))) { this.low = r(0.36, 0.58); if (this.breath(r(3.4, 6.5))) return; } else if (this.wait < 0.2 && S < 0.75 && Math.random() < dt * 0.25) { if (this.breath(r(1.7, 2.6))) return; }
    if ((this.wait -= dt) > 0) return; if (this.sel === undefined || (this.sel && !g.big)) this.sel = this.pick(g.big, g.held) === g.big && !!g.big; const t = this.sel ? g.big : g.held; if (t && g.reach(t)) { this.stuck = 0; return; }
    // nothing in reach: the feet step up by themselves; after a while take any hand there is, and as a last resort start again from the last rest
    this.stuck += dt; c.urge = 1; if (this.stuck > 4 && ((this.stuck * 4) | 0) !== (((this.stuck - dt) * 4) | 0)) { const L = c.options().filter((o) => !o.h.foot).sort((a, b) => c.score(b, null) - c.score(a, null)); for (const o of L) if (c.go(o.k, o.h)) return; }
    if (this.stuck > 12) { this.stuck = 0; if (++this.tries > 2) { this.tries = 0; g.next(true); } else g.fadeOut(0.4).then(() => { if (this.on && g.st === 'climb') g.retry(this.tries > 1 ? null : g.mark); }); }
  }

  // ── filming ──
  /** would the rock hide the climber from there? */
  clear(p) { const g = this.g, s = g.S[g.sec], h = g.hero.rig.hips, W = g.W; for (let i = 1; i < 7; i++) { const t = i / 8, x = mix(p.x, h.x, t), y = mix(p.y, h.y + 0.3, t), z = mix(p.z, h.z + 0.12, t); if (W.z(x - s.x, y - s.y) > z) return false; } return true; }
  put(S, o) { const g = this.g, s = g.S[g.sec], H = g.who.H / 1.7, por = innerWidth / innerHeight < 0.8 ? 1.14 : 1, sd = s.side; o.l.set(S.l[0] * sd, S.l[1], S.l[2]).multiplyScalar(H); const x = S.p[0] * sd * H * por - o.l.x, y = S.p[1] * H * por - o.l.y, z = S.p[2] * H * por - o.l.z; o.d = Math.hypot(x, y, z); o.a = Math.atan2(x, z); o.e = Math.asin(y / o.d); o.f = S.v ? S.v + (por > 1 ? 8 : 0) : g.baseFov(); return o; }
  at(o, p) { const c = Math.cos(o.e); p.set(Math.sin(o.a) * c * o.d, Math.sin(o.e) * o.d, Math.cos(o.a) * c * o.d).add(o.l).add(this.g.hero.rig.hips); if (p.y < this.g.floor) p.y = this.g.floor; return p; }
  choose() {
    const g = this.g, s = g.S[g.sec], c = g.c, near = c.progress() > c.total - 2.4, last = this.shot, o = { a: 0, e: 0, d: 1, l: V(), f: 50 }; let L;
    if (near || g.st === 'topping') L = ['crest']; else if (c.inChimney || (g.hero.chim || 0) > 0.3) L = ['front', 'deep', 'hall', 'low'].filter((k) => k !== last); else L = Object.keys(SHOTS).filter((k) => SHOTS[k].w && k !== last && !(SHOTS[k].far && SHOTS[last]?.far) && !(s.traverse && k === 'low') && !(c.hip.v < 3 && g.sec === 0 && ['low', 'feet'].includes(k)));
    for (let n = 0; n < 6; n++) { let q = Math.random() * L.reduce((a, k) => a + (SHOTS[k].w || 1), 0), k = L[0]; for (k of L) if ((q -= SHOTS[k].w || 1) <= 0) break; this.put(SHOTS[k], o); if (n === 5 || L.length < 2 || this.clear(this.at(o, this.v))) { this.shot = k; break; } } if (this.shot === last && L.length > 1) this.put(SHOTS[(this.shot = 'below')], o); return o;
  }
  /** the picture for this frame: easing from one place to stand to the next, and never quite still */
  film(p, l, dt, snap) {
    const g = this.g, R = this.rel, h = g.hero.rig.hips; if (snap || !this.a) { if (snap) this.put(SHOTS.below, R); else { R.l.copy(g.cl).sub(h); const d = this.v.copy(g.cp).sub(g.cl); R.d = Math.max(0.5, d.length()); R.a = Math.atan2(d.x, d.z); R.e = Math.asin(clamp(d.y / R.d, -1, 1)); R.f = g.e.cam.fov; } this.a = { ...R, l: R.l.clone() }; this.b = this.put(SHOTS.below, { l: V() }); this.shot = 'below'; this.k = 0; this.move = 2.2; this.stay = r(6, 9); }
    this.k += dt; if (this.k > this.move && this.shot !== 'crest' && (this.seeT = (this.seeT || 0) - dt) < 0) { this.seeT = 0.5; if (!this.clear(g.e.cam.position)) this.k = 1e3; } // climbed behind something: find another place to stand
    const near = g.c.progress() > g.c.total - 2.4 || g.st === 'topping'; if (this.k > this.move + this.stay || (near && this.shot !== 'crest') || (g.c.inChimney && !this.inCh)) { this.inCh = g.c.inChimney; this.a = { ...R, l: R.l.clone() }; const f0 = SHOTS[this.shot].far; this.b = this.choose(); const f1 = SHOTS[this.shot].far; this.k = 0; this.move = f0 || f1 ? r(4.6, 6) : r(2.8, 3.8); this.stay = f1 ? r(5, 8) : r(5.5, 10); this.sway = r(-1, 1); } if (!g.c.inChimney) this.inCh = false;
    const A = this.a, B = this.b, t = clamp(this.k / this.move), e = t * t * t * (t * (t * 6 - 15) + 10), s = Math.max(0, this.k - this.move * 0.5), w = (this.sway || 0.5) * 0.02; R.a = mix(A.a, B.a, e) + w * s; R.e = mix(A.e, B.e, e) + w * 0.4 * s; R.d = Math.exp(mix(Math.log(A.d), Math.log(B.d), e)) * (1 - 0.006 * s); R.l.lerpVectors(A.l, B.l, e); R.f = mix(A.f, B.f, e);
    const a0 = R.a, e0 = R.e, d0 = R.d; R.a = clamp(R.a + g.yaw, -1.5, 1.5); R.e = clamp(R.e + g.pitch, -1.35, 1.35); R.d *= g.zoomK; this.at(R, p); R.a = a0; R.e = e0; R.d = d0; l.copy(R.l).add(h);
    const S = g.S[g.sec], zw = g.W.z(p.x - S.x, clamp(p.y - S.y, -1, g.W.H + 3)) + 0.45; if (p.z < zw) p.z = zw; const lo = g.groundAt(p.x, p.z) + 1.1; if (p.y < lo) p.y = Math.max(p.y, lo); if (g.sec === 0 && p.y < S.y + 0.35) p.y = S.y + 0.35; this.far = ss(4, 9, R.d); return { p, l, f: R.f };
  }
}
