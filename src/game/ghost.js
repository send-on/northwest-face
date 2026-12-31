// A run written down, and played back beside you. A part always has the same holds, so a ghost is which hold each hand and foot went to and when,
// plus where the hips were five times a second. It follows whatever line was climbed: big reaches, small steps, rests and falls included.
import { Climb, LIMBS } from './climb.js';
import { to64, from64 } from '../net/friends.js';
const TICK = 50, HIP = 0.2, NONE = 1023, FLAG = 4, KNEE = 5, REST = 6, WAIT = 7, CUT = 8, HEAD = 8, MAX = 10400, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/**
 * Text, as bytes: version, height in cm, holds in the part (2), how many entries (2), how many hip bytes (2). Then the entries, four bytes each:
 * ticks since the one before, what (a limb, or one of the words above), and ten bits of hold with six of how long the reach takes. Then the hips,
 * in centimetres: two small steps each, or 128 and the whole place where they jumped.
 */
export class Taker {
  constructor(W, H) { this.W = W; this.H = H; this.e = []; this.p = []; this.k = 0; this.n = 0; this.was = {}; this.f = 0; this.r = 0; this.kn = 0; this.c = null; this.x = this.y = 0; this.full = false; }
  put(t, what, id, dur = 0) { const n = Math.round(t * TICK); while (n - this.k > 255) { this.e.push(255, WAIT, 0, 0); this.k += 255; } const v = id | (clamp(Math.round(dur * TICK), 0, 63) << 10); this.e.push(n - this.k, what, v & 255, v >> 8); this.k = n; }
  /** after every frame of climbing: what is different from a moment ago? */
  see(t, c) {
    if (this.full || c.W !== this.W) return; if (this.e.length + this.p.length > MAX) { this.full = true; return; } if (this.c && this.c !== c) this.put(t, CUT, 0); this.c = c;
    LIMBS.forEach((k, i) => { const L = c.L[k], m = L.mv, id = m ? m.h.id : L.hold ? L.hold.id : NONE, w = this.was[k]; if (m ? w?.m === m : w && !w.m && w.id === id) return; if (!m && w?.m && w.id === id) { this.was[k] = { id }; return; } this.put(t, i, id, m ? m.dur : 0); this.was[k] = { id, m }; });
    const f = LIMBS.indexOf(c.flag) + 1, r = c.resting ? LIMBS.indexOf(c.resting.k) + 1 : 0, kn = c.knee ? (c.knee === 'L' ? 1 : 2) : 0; if (f !== this.f) this.put(t, FLAG, (this.f = f)); if (r !== this.r) this.put(t, REST, (this.r = r)); if (kn !== this.kn) this.put(t, KNEE, (this.kn = kn));
    while (t >= this.n * HIP) { this.n++; const x = Math.round(c.hip.u * 100), y = Math.round(c.hip.v * 100), a = x - this.x, b = y - this.y; if (Math.abs(a) > 126 || Math.abs(b) > 126 || this.n === 1) this.p.push(128, x & 255, (x >> 8) & 255, y & 255, (y >> 8) & 255); else this.p.push(a & 255, b & 255); this.x = x; this.y = y; }
  }
  text() { const e = this.e.length, p = this.p.length, b = new Uint8Array(HEAD + e + p), n = this.W.holds.length; b.set([1, Math.round(this.H * 100), n & 255, n >> 8, (e / 4) & 255, (e / 4) >> 8, p & 255, p >> 8]); b.set(this.e, HEAD); b.set(this.p, HEAD + e); return to64(b); }
}
const s8 = (x) => (x << 24) >> 24, cat = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
/** Reads one back, or answers null when it was climbed on other holds than these */
export function read(text, W) {
  const b = from64(text); if (b.length < HEAD || b[0] !== 1 || (b[2] | (b[3] << 8)) !== W.holds.length) return null; const n = b[4] | (b[5] << 8), m = b[6] | (b[7] << 8); if (b.length !== HEAD + n * 4 + m || b[1] < 120 || b[1] > 220) return null;
  const E = [], X = [], Y = [], J = []; let t = 0; for (let i = HEAD; i < HEAD + n * 4; i += 4) { t += b[i]; const v = b[i + 2] | (b[i + 3] << 8), id = v & 1023; if (b[i + 1] < 4 && id !== NONE && !W.holds[id]) return null; if (b[i + 1] !== WAIT) E.push({ t: t / TICK, w: b[i + 1], id, d: (v >> 10) / TICK }); }
  let x = 0, y = 0; for (let i = HEAD + n * 4; i < b.length;) { const j = b[i] === 128; if (j) { x = ((b[i + 1] | (b[i + 2] << 8)) << 16) >> 16; y = ((b[i + 3] | (b[i + 4] << 8)) << 16) >> 16; i += 5; } else { x += s8(b[i]); y += s8(b[i + 1]); i += 2; } X.push(x / 100); Y.push(y / 100); J.push(j); } return X.length > 1 ? { H: b[1] / 100, E, X, Y, J } : null;
}
/** Somebody else on the same holds. The body that shows it reads this just as it reads the climb you play. */
export class Ghost extends Climb {
  constructor(run, W, end) { super(W, { H: run.H }, { simple: true }); this.run = run; this.end = end; this.rewind(); }
  rewind() { const d = { u: this.run.X[0], v: this.run.Y[0] }; this.i = 0; this.now = 0; this.state = 'climb'; this.flag = this.knee = this.resting = null; this.kneeT = 0; this.cut = true; this.hip = d; this.hv = { u: 0, v: 0 }; for (const k of LIMBS) Object.assign(this.L[k], { hold: null, mv: null, pump: 0, slip: 0 }); }
  /** where they were at this moment of the climb. Goes forward as you go; a step back starts over */
  at(t) {
    if (t < this.now - 0.001) this.rewind(); const dt = t - this.now, R = this.run; this.now = t; this.cut = this.i === 0;
    for (let e; (e = R.E[this.i]) && e.t <= t; this.i++) { const k = LIMBS[e.w], L = this.L[k]; if (L) { const h = e.id === NONE ? null : this.W.holds[e.id]; if (L.mv) { L.u = L.mv.h.u; L.v = L.mv.h.v; } if (h && e.d) { L.mv = { u0: L.u, v0: L.v, h, t: 0, dur: e.d, at: e.t }; L.hold = null; } else { L.mv = null; L.hold = h; if (h) { L.u = h.u; L.v = h.v; } } } else if (e.w === FLAG) { this.flag = LIMBS[e.id - 1] || null; } else if (e.w === KNEE) this.knee = [null, 'L', 'R'][e.id]; else if (e.w === REST) this.resting = e.id ? { t: 0, k: LIMBS[e.id - 1] } : null; else if (e.w === CUT) this.cut = true; }
    for (const k of LIMBS) { const L = this.L[k], m = L.mv; if (!m) continue; m.t = t - m.at; const f = clamp(m.t / m.dur), e = f * f * (3 - 2 * f); L.u = m.u0 + (m.h.u - m.u0) * e; L.v = m.v0 + (m.h.v - m.v0) * e; if (f >= 1) { L.mv = null; L.hold = m.h; } }
    if (this.resting) this.resting.t += dt; this.kneeT += ((this.knee ? (this.knee === 'L' ? -1 : 1) : 0) - this.kneeT) * Math.min(1, dt * 7);
    const n = R.X.length - 1, u = clamp(t / HIP, 0, n), i = Math.min(n - 1, u | 0), q = i + 1, f = u - i, a = i > 0 && !R.J[i] ? i - 1 : i, d = q < n && !R.J[q + 1] ? q + 1 : q; if (R.J[q]) { const s = f < 0.5 ? i : q; this.hip.u = R.X[s]; this.hip.v = R.Y[s]; } else { this.hip.u = cat(R.X[a], R.X[i], R.X[q], R.X[d], f); this.hip.v = cat(R.Y[a], R.Y[i], R.Y[q], R.Y[d], f); }
    if (t >= this.end) this.state = 'top'; return this;
  }
}
