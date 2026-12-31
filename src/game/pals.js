// Friends on the climbs: everyone's best time for each part, and whose ghosts climb beside you. Only in simple play, and only what you climbed yourself.
// Your best run of each part stays in this browser with its ghost (nf.gh.*), and goes to your crew when you have one.
import { Friends } from '../net/friends.js';
import { SECTIONS, ROUTES } from '../world/sections.js';
import { Taker, Ghost, read } from './ghost.js';
import { GhostClimber, TINTS, OWN, BODIES } from '../climber/ghost.js';
// cl1 names the eighteen parts by their ids. If the holds of a part ever move, its old ghosts no longer fit: read() notices when their number changed, and otherwise make this cl2, here and on the server.
export const GAME = 'cl1', LAG = 120000, FT = 3.281, get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const fit = (r) => (r && typeof r === 'object' && r.t > 0 && typeof r.g === 'string' ? r : null), every = () => Object.values(ROUTES).flatMap((r) => r.list.map((s) => s.id));

export class Pals {
  constructor(g, env = globalThis.__PALS || {}) { this.g = g; this.f = new Friends(GAME, env); this.B = {}; this.T = null; this.L = []; this.pool = []; this.busy = {}; this.run = 0; this.take = null; this.hud = 0; }
  // ── times ──
  /** your best run of a part: { t seconds, b body, g ghost, sent } */
  mine(id) { return fit(get('nf.gh.' + id)); }
  get crew() { return this.f.on ? (this.names || []).filter((c) => c.p !== this.f.me.id) : []; }
  keep(v) { if (v?.me) this.f.me.id = v.me; if (v?.crew) this.names = v.crew; }
  took(id, v) { if (!v || v.error) return; this.keep(v); this.B[id] = { at: Date.now(), rows: v.rows || [] }; if (this.T) { this.T.rows = this.T.rows.filter((r) => r.c !== id); for (const r of v.rows || []) this.T.rows.push({ p: r.p, c: id, s: r.s }); } }
  /** the crew's times and the nearest ghosts for one part, asked for at most every two minutes. A run of yours that never arrived goes along */
  async load(id) { const f = this.f; if (!f.on) return null; const b = this.B[id], m = this.mine(id); if (b && Date.now() - b.at < LAG && (!m || m.sent)) return b; return (this.busy[id] ||= (async () => { try { if (m && !m.sent) return await this.send(id); const v = await f.board(id, { want: this.max }); this.took(id, v); return v; } finally { delete this.busy[id]; } })()); }
  async send(id) { const f = this.f, m = this.mine(id); if (!f.on || !m) return null; const v = await f.send(id, { score: Math.round(m.t * 100), data: { b: m.b }, ghost: m.g }, this.max); if (!v || v.status === 429 || v.status >= 500) return null; const n = this.mine(id); if (n && n.t === m.t) { n.sent = 1; put('nf.gh.' + id, n); } this.took(id, v); return v; } // an answer, even a no, means there is nothing to send again
  /** all parts of both climbs in one question */
  async table(force) { const f = this.f; if (!f.on) return null; if (!force && this.T && Date.now() - this.T.at < LAG) return this.T; const v = await f.ask(`/all?game=${GAME}&crews=${f.me.crews.join()}`); if (!v || v.error) return null; this.keep(v); return (this.T = { at: Date.now(), rows: v.rows || [] }); }
  /** a new name or a new crew: say so, and let every best run go there once. runs: false when only the name is new */
  greet(runs = true) { return (this.greeting = (async () => { const f = this.f; if (!f.on) return; this.stop = false; this.B = {}; this.T = null; const L = runs ? every().filter((id) => this.mine(id)) : []; for (const id of L) { const m = this.mine(id); m.sent = 0; put('nf.gh.' + id, m); } if (!L.length) this.keep(await f.send('first')); for (const id of L) if (this.stop || !(await this.send(id))) break; if (!this.stop) await this.table(true); })()); }
  /** takes everything off the server. Whatever is still on its way there arrives first, so that nothing comes back */
  async forget() { this.stop = true; await Promise.allSettled([this.greeting, ...Object.values(this.busy)]); const ok = await this.f.forget(); if (ok) this.forgetAll(); return ok; }
  forgetAll() { this.B = {}; this.T = null; this.names = []; }
  /** everyone with a time on a part, the fastest first */
  list(id) {
    const f = this.f, me = f.me.id, m = this.mine(id), L = [], b = f.on && this.B[id], had = new Set(); for (const r of b?.rows || []) if (r.p !== me) { had.add(r.p); L.push({ p: r.p, name: r.n, t: r.s / 100, b: r.b | 0, g: r.g }); }
    if (f.on && this.T) for (const r of this.T.rows) if (r.c === id && r.p !== me && !had.has(r.p)) { const c = this.crew.find((x) => x.p === r.p); if (c) L.push({ p: r.p, name: c.n, t: r.s / 100 }); } if (m) L.push({ me: 1, name: f.me.nick || 'You', t: m.t, b: m.b, g: m.g }); return L.sort((a, c) => a.t - c.t || (a.me ? 1 : -1));
  }
  // ── the climb ──
  get max() { const q = this.g.e.q.id; return q === 'light' ? 1 : q === 'performance' ? 2 : 3; }
  get on() { const g = this.g; return g.simple && !g.auto.on && !g.auto.used && +g.opt.ghosts !== 0; }
  /** whose ghosts come along: the next one to beat, the leader, your own best, then anybody else */
  along(id) { const L = this.list(id).filter((r) => r.g), me = L.findIndex((r) => r.me), F = L.filter((r) => !r.me), A = me > 0 ? [L[me - 1], F[0], L[me], ...F] : me === 0 ? [F[0], L[0], ...F] : [F[F.length - 1], F[0], ...F]; return [...new Set(A.filter(Boolean))].slice(0, this.max); }
  /** a part begins at its ledge */
  begin() { const g = this.g, id = SECTIONS[g.sec].id; this.id = id; const n = ++this.run; this.take = g.simple ? new Taker(g.W, g.who.H) : null; this.clear(); this.join(n); this.load(id).then(() => this.join(n)).catch(() => {}); }
  clear() { for (const r of this.L) r.body?.hide(); for (const b of this.pool) b.free = true; this.L = []; this.g.ui.ghosts?.([]); }
  async join(n) {
    const g = this.g, W = g.W, S = SECTIONS[g.sec]; if (n !== this.run || !this.on) return; const A = this.along(this.id), same = (x, r) => (r.me ? x.me : x.p === r.p) && x.t === r.t; for (let i = this.L.length; i--;) if (!A.some((r) => same(this.L[i], r))) { const b = this.L[i].body; if (b) { b.hide(); b.free = true; } this.L.splice(i, 1); } for (const r of A) {
      if (this.L.some((x) => same(x, r))) continue; if (this.L.length >= this.max) return; const run = read(r.g, W); if (!run) continue; const e = { ...r, ghost: new Ghost(run, W, r.t), tint: r.me ? OWN : TINTS.find((c) => !this.L.some((x) => x.tint === c)) ?? TINTS[0] }; this.L.push(e);
      try { const kind = BODIES[r.b] || 'f1'; let b = this.pool.find((x) => x.free && x.kind === kind); if (b) b.free = false; else { b = await GhostClimber.make(kind, run.H, g.e.scene); this.pool.push(b); b.free = false; } if (n !== this.run || !this.L.includes(e)) { b.free = true; b.hide(); continue; } b.n = this.L.indexOf(e); /* on a phone they take turns */ b.on(e.ghost, W, { x: S.x, y: S.y }, e.tint); e.body = b; } catch { /* no body to be had: the line on the screen still says where they are */ }
    }
  }
  /** after your own body has moved */
  frame(dt) {
    const g = this.g, st = g.st, c = g.c, live = st === 'climb' || st === 'topping' || st === 'fall'; if (st === 'climb' && this.take && c && this.id === SECTIONS[g.sec].id) { if (g.auto.on || !g.simple) this.take = null; else this.take.see(g.partT || 0, c); }
    if (!this.L.length) return; const on = live && this.on; if (st === 'climb') this.t = g.partT || 0; else if (st === 'topping') this.t += dt; const half = g.e.q.lite ? 2 : 1, ex = g.e.painter.on ? 1 : g.e.pipe.exposure; if (!on) { for (const r of this.L) r.body?.hide(); if (this.shown) { this.shown = false; g.ui.ghosts([]); } return; } this.shown = true;
    for (const r of this.L) { if (r.body) r.body.update(dt, this.t, g.hero.rig.hips, g.hero.H, g.e.cam.position, ex, half); else r.ghost.at(this.t); }
    if ((this.hud -= dt) <= 0) { this.hud = 0.25; const p = c.progress(); g.ui.ghosts(st === 'fall' ? null : this.L.map((r) => ({ name: r.me ? 'Your best' : r.name, tint: r.tint, up: r.ghost.state === 'top', ft: Math.round((r.ghost.progress() - p) * FT) }))); } g.ui.ghostTags(this.L, g.e.cam);
  }
  /** you stand on the ledge. Keeps the run if it is your best, and says how it went against the others */
  end(t) {
    const g = this.g, id = this.id, k = this.take, L0 = this.list(id), was = this.mine(id), o = { say: '' }; this.take = null; if (!k || id !== SECTIONS[g.sec].id) return o; k.see(t, g.c); if (!was || t < was.t) { put('nf.gh.' + id, { t, b: Math.max(0, BODIES.indexOf(g.who.body)), g: k.text(), sent: 0 }); if (this.f.on) this.send(id).catch(() => {}); }
    const F = L0.filter((r) => !r.me), up = F.filter((r) => r.t < t - 0.05), s = (d) => (d < 0.95 ? 'a moment' : `${Math.round(d)} s`); if (F.length) { const n = up[up.length - 1]; o.say = n ? `${n.name} was ${s(t - n.t)} faster` : `${s(F[0].t - t)} ahead of ${F[0].name}`; o.lead = !n; } return o;
  }
}
