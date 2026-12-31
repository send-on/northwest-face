import * as THREE from 'three';
import { Body, loadBody } from './body.js';
import { reshape } from './shape.js';
import { Rig, gripFor, clamp, ss, mix } from './pose.js';
import { LIMBS } from '../game/climb.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X1 = V(1, 0, 0), Q = () => new THREE.Quaternion(), EU = new THREE.Euler(), damp = (k, dt) => 1 - Math.exp(-k * dt);

/**
 * How each stands when there is nothing to climb: one hand waving, one at the hip, one behind the head, one fist up.
 * p: where the palm is, f: where the fingers point, n: the way the back of the hand faces, pole: the elbow. In heights; x outward, y up, z behind.
 */
const HIP = { p: [0.093, 0.052, -0.012], f: [-0.35, -0.55, -0.75], n: [0.8, 0.2, 0.3], pole: [1, 0, 0.45], hip: 1 }, DOWN = { p: [0.136, 0.432, -0.030], f: [0.02, -1, -0.20], n: [0.92, 0, -0.30], pole: [0.30, -0.1, 0.9], grip: 'rest' };
const POSE = {
  f1: { hip: 0.9, tilt: 0.13, turn: 0.10, bob: 1, feet: [0.052, -0.062, 0.05, 0.060, -0.105, 0.24], R: { p: [0.150, 0.905, -0.085], f: [0.16, 1, -0.05], n: [0.05, 0, 1], pole: [0.8, -1, 0.15], wave: 1 }, L: HIP },
  f2: { hip: -1.15, tilt: -0.06, turn: -0.22, feet: [0.050, -0.120, 0.16, 0.058, -0.058, 0.34], R: DOWN, L: HIP },
  m1: { hip: 0.95, tilt: 0.07, turn: 0.16, feet: [0.066, -0.120, 0.30, 0.076, -0.070, 0.30], R: { p: [0.108, -0.022, -0.044], f: [-0.22, -0.95, -0.22], n: [0.90, 0.10, -0.25], pole: [0.75, 0, 0.8], grip: 'rest', hip: 1 }, L: { p: [0.018, 0.918, 0.078], f: [-0.92, 0.30, 0.0], n: [0.05, 0.25, 1], pole: [1, 0.75, -0.35], grip: 'rest', head: 1 } },
  m2: { hip: -0.55, tilt: -0.05, turn: -0.12, feet: [0.112, -0.080, 0.32, 0.112, -0.100, 0.26], R: { p: [0.150, 0.835, -0.175], f: [-0.10, 0.95, -0.12], n: [0.45, 0.0, -1], pole: [0.65, -1, 0.10], grip: 'fist', pump: 1 }, L: HIP },
};

/** A climber you can see: reads the climbing model and turns it into a body on the rock. */
export class Actor {
  constructor(who, h) {
    this.who = who; this.h = h; this.body = this.real = new Body(h, who.hair); this.body.dress(who); this.rig = new Rig(this.body, who.H); this.group = new THREE.Group(); this.group.add(this.body.group); this.H = who.H; this.t = Math.random() * 9; this.hip = V(); this.q = Q(); this.look = V(0, 0.4, -1); this.bend = V(); this.lp = {}; this.blink = 2; this.chalk = { L: 0.6, R: 0.6 }; this.chim = 0; this.sagZ = 0; this.v = V(); this.mode = 'climb'; this.wind = V(1, 0, 0.3);
    for (const k of LIMBS) this.lp[k] = { p: V(), f: V(0, 0, -1), n: V(0, 1, 0), pole: V(), p0: V(), f0: V(), n0: V(), pole0: V(), grip: 'open', live: false };
  }
  static async make(who, lod) { return new Actor(who, await loadBody(who.body, lod)); }
  /** Lifelike or drawn: another body on the same climber, in the same pose. The drawn one is made the first time it is wanted. */
  setLook(drawn) {
    if (drawn === !!this.drawn) return; this.drawn = drawn; if (drawn && !this.toon) { this.toon = new Body(reshape(this.h), this.who.hair); this.group.add(this.toon.group); } this.body = drawn ? this.toon : this.real; this.real.group.visible = !drawn; if (this.toon) this.toon.group.visible = drawn; const b = this.body, w = this.who; b.dress(w); if (b.hairKind !== w.hair) b.setHair(w.hair); const o = this.rig; this.rig = new Rig(b, this.H); for (const k of ['hips', 'q', 'bend', 'head']) this.rig[k].copy(o[k]); this.snap = true;
  }
  /** the same body at another height */
  resize(H) { this.H = H; const hp = this.rig.hairP; this.rig = new Rig(this.body, H); this.rig.hairP = hp && null; this.snap = true; }
  attach(climb, wall, org) {
    this.c = climb; this.W = wall; this.o = org; this.lean = Math.atan(-wall.slope); this.tilt = Q().setFromAxisAngle(X1, -this.lean); this.mode = 'climb'; this.rig.hairP = null; for (const h of wall.holds) h.po = null; this.snap = true; this.topT = 0; this.fallT = 0;
  }
  wz(u, v) { let s = 0; for (const a of [-0.16, 0.16]) for (const b of [-0.12, 0.2]) s += this.W.shape(u + a, v + b, false); return s / 4; }
  lip(v) { const s = this.W.spine(v); return (this.W.shape(s - 0.95, v, false) + this.W.shape(s + 0.95, v, false)) / 2; }

  /** where and how a hand or foot sits on one hold */
  pose(k, h) {
    h.po ||= {}; if (h.po[k]) return h.po[k]; const g = k[0] === 'L' ? -1 : 1, hand = k[1] === 'H', W = this.W, o = { p: V(), f: V(), n: V(), pole: V(), grip: 'open', lift: undefined, heel: 0, toe: 0 }, d = h.dir; let z = W.z(h.u, h.v - 0.008), y = h.v, x = h.u, flat = false;
    const back = W.z(h.u, h.v + 0.03);
    if (h.chim) { const zc = this.lip(h.v) - 0.34; if (hand) { x = h.u + 0.012; z = zc + g * 0.20; y = h.v - 0.05; o.f.set(0.12, -0.9, 0.25 * g); o.n.set(1, 0.05, 0); o.pole.set(0.35, 0.1, g * 0.9); o.grip = 'palm'; } else { x = h.u - 0.012; z = zc + g * 0.13; y = h.v; o.f.set(0.10, 1, 0.12 * g); o.n.set(-1, 0.1, 0); o.pole.set(-0.25, 0.9, g * 0.35); } flat = true; }
    else if (hand) {
      o.grip = gripFor(h.kind); o.pole.set(g * 0.62, -0.75, 0.36);
      if (['hand', 'thin', 'fist'].includes(h.kind)) { z = W.shape(h.u + 0.13, h.v, false) * 0.5 + W.shape(h.u - 0.13, h.v, false) * 0.5 - 0.040; o.f.set(-g * 0.05, 0.42, -1); o.n.set(h.kind === 'fist' ? g * 0.25 : g, h.kind === 'fist' ? 1 : 0.08, 0.10); o.pole.set(g * 0.85, -0.5, 0.3); }
      else if (h.kind === 'lock' || h.kind === 'tips') { z = W.shape(h.u + 0.1, h.v, false) * 0.5 + W.shape(h.u - 0.1, h.v, false) * 0.5 + 0.012; o.f.set(-g * 0.22, 0.45, -0.9); o.n.set(g * 0.8, 0.35, 0.45); o.pole.set(g * 0.9, -0.42, 0.3); }
      else if (h.kind === 'arm') { z = W.shape(h.u + 0.2, h.v, false) - 0.12; o.f.set(-g * 0.1, 0.25, -1); o.n.set(g, 0.2, 0.1); o.pole.set(g * 0.8, 0.35, 0.4); }
      else if (h.kind === 'ledge') { z = mix(z, back, 0.35) - 0.02; y = h.v + 0.018; o.f.set(-g * 0.15, 0.03, -1); o.n.set(0, 1, 0.08); o.pole.set(g * 0.7, 0.1, 0.7); flat = true; }
      else if (h.kind === 'under') { y = h.v - 0.012; o.f.set(0, 0.25, -1); o.n.set(0, -1, 0.2); o.pole.set(g * 0.5, -0.8, 0.5); }
      else if (h.kind === 'palm') { o.f.set(g * 0.35, 0.75, -0.15); o.n.set(-g * 0.25, 0.1, 1); }
      else if (h.kind === 'sloper') { o.f.set(-g * 0.12, 0.85, -0.42); o.n.set(0, 0.4, 0.9); }
      else if (h.kind === 'pinch') { o.f.set(-d[0] * 0.5, 0.55, -0.6); o.n.set(g * 0.35, 0.3, 0.8); }
      else { o.f.set(-d[0] * 0.75, -d[1] * 0.75, -0.62); o.n.set(-d[0] * 0.5, -d[1] * 0.5, 0.82); if (Math.abs(d[0]) > 0.5) { o.pole.set(-Math.sign(d[0]) * 0.1 + g * 0.35, -0.9, 0.35); } z = mix(z, back, 0.25); y += 0.006; }
    } else {
      o.pole.set(g * 0.72, 0.42, -0.32); y += 0.004;
      if (h.kind === 'fledge') { z = back + (h.ledgeD ? Math.min(0.17, h.ledgeD * 0.62) : 0.12); y = h.v + 0.012; o.f.set(g * 0.24, 0, -1); o.n.set(0, 1, 0); o.pole.set(g * 0.25, 0.1, -1); flat = true; }
      else if (h.kind === 'smear' || h.kind === 'stem') { const st = h.kind === 'stem'; o.f.set(g * (st ? 0.62 : 0.28), 0.42, -0.72); o.n.set(-g * (st ? 0.35 : 0), 0.85, 0.52); o.pole.set(g * 0.8, 0.45, 0.1); z += 0.004; }
      else if (h.kind === 'fjam') { z = W.shape(h.u + 0.13, h.v, false) * 0.5 + W.shape(h.u - 0.13, h.v, false) * 0.5 - 0.045; o.f.set(-g * 0.06, 0.12, -1); o.n.set(-g * 0.62, 0.78, 0); o.pole.set(g * 0.92, 0.35, -0.1); }
      else if (h.kind === 'toe') { z = W.shape(h.u + 0.1, h.v, false) + 0.004; o.f.set(-g * 0.05, 0.08, -1); o.n.set(-g * 0.35, 0.92, 0); o.pole.set(g * 0.9, 0.35, -0.1); }
      else if (h.kind === 'heel') { o.heel = 1; o.f.set(g * 0.55, 0.62, 0.45); o.n.set(-g * 0.4, 0.75, -0.3); o.pole.set(g * 0.9, 0.35, 0.35); }
      else { o.f.set(g * 0.42, -0.04, -1); o.n.set(0, 1, 0.05); }
    }
    if (!flat && this.lean > 0.05) { o.f.applyQuaternion(this.tilt); o.n.applyQuaternion(this.tilt); }
    o.p.set(this.o.x + x, this.o.y + y, z); return (h.po[k] = o);
  }

  update(dt) {
    this.rig.wall = null; this.rig.snapKnee = this.snap;
    this.t += dt; const u = this.body.u; this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.6; const lid = this.blink < 0 ? 1 - Math.abs(this.blink + 0.065) / 0.065 : 0; this.jump = (this.jump ?? 1) - dt; if (this.jump < 0) { this.jump = 0.5 + Math.random() * 2.2; this.eyeT = [(Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.09]; } if (this.eyeT) { const g = this.rig.eyes, e = damp(38, dt); g.x += (this.eyeT[0] - g.x) * e; g.y += (this.eyeT[1] - g.y) * e; }
    const glad = this.mode === 'stand' ? (this.cheer ? 1 : 0.42 + 0.24 * Math.sin(this.t * 0.37 + this.H * 9)) : this.c?.state === 'top' ? 0.9 : mix(0.16, 0, this.tired || 0); this.glad = (this.glad ?? glad) + (glad - (this.glad ?? glad)) * damp(1.8, dt); u.uSmile.value = this.glad; u.uGaze.value.set(-this.rig.eyes.x * 5, this.rig.eyes.y * 5);
    if (this.mode === 'climb') this.climbing(dt); else if (this.mode === 'stand') this.standing(dt);
    const g = this.rig; g.wind.copy(this.wind); g.breath = this.t * mix(1.5, 4.6, this.tired || 0); g.update(Math.min(dt, 0.05)); u.uBlink.value = Math.max(lid, this.rig.lidDrop || 0, 0.07 * (this.tired || 0));
    u.uChalkL.value = this.chalk.L; u.uChalkR.value = this.chalk.R; u.uSweat.value = this.tired || 0; this.snap = false;
  }

  climbing(dt) {
    if (!this.c.inChimney) this.rig.wall = (this.wallAt ||= (x, y) => this.W.shape(x - this.o.x, y - this.o.y, false));
    const c = this.c, S = c.L, rig = this.rig, H = this.H, o = this.o, hu = c.hip.u, hv = c.hip.v; this.tired = clamp((Math.max(S.LH.pump, S.RH.pump) - 30) / 60); const inCh = c.inChimney ? 1 : 0; this.chim += (inCh - this.chim) * (this.snap ? 1 : damp(5, dt)); const ch = ss(0, 1, this.chim) * (c.sec.chimney ? 1 - ss(c.sec.chimney.v1 - 1.5, c.sec.chimney.v1 - 0.5, hv) : 1), slab = ss(0.18, 0.36, this.lean), stand = c.standing() ? 1 : 0; this.std = this.snap ? stand : (this.std || 0) + (stand - (this.std || 0)) * damp(6, dt);
    if (c.state === 'fall') return this.falling(dt); if (c.state === 'top') return this.topping(dt);
    // how far the hips hang from the rock
    const F = ['LF', 'RF'].filter((k) => S[k].hold).map((k) => this.pose(k, S[k].hold).p), HN = ['LH', 'RH'].filter((k) => S[k].hold); const fz = F.length ? F.reduce((s, p) => s + p.z, 0) / F.length : this.wz(hu, hv - 0.6); const wz = Math.max(this.wz(hu, hv), this.wz(hu, hv + 0.45) - 0.02);
    const lay = HN.length && HN.every((k) => S[k].hold.kind === 'lay' || S[k].hold.kind === 'side') ? 1 : 0, straight = HN.length ? HN.reduce((s, k) => s + clamp((S[k].v - hv - c.d.torso) / c.d.arm), 0) / HN.length : 0.5;
    let off = mix(0.165, 0.265, straight) * (H / 1.7) + lay * 0.10 + (c.resting ? 0.05 : 0) - Math.abs(c.kneeT) * 0.07; let z = Math.max(wz + 0.13, mix(wz + off, fz + 0.10 + off * 0.35, slab)); if (!F.length) z = wz + 0.20; z = mix(z, Math.max(wz + 0.15, fz + 0.03), this.std); if (ch > 0) z = mix(z, this.lip(hv) - 0.34, ch);
    const tz = this.snap ? 1 : damp(7, dt); this.hip.z = this.snap ? z : this.hip.z + (z - this.hip.z) * tz; this.hip.x = o.x + hu; this.hip.y = o.y + hv; rig.hips.copy(this.hip);
    // turn, lean and curl
    const hm = HN.length ? HN.reduce((s, k) => s + S[k].u, 0) / HN.length : hu, fm = F.length ? F.reduce((s, p) => s + p.x - o.x, 0) / F.length : hu, roll = clamp(Math.atan2(hm - fm, Math.max(0.5, 1.3 * H * 0.8)) * 0.85, -0.5, 0.5); let mv = null; for (const k of ['LH', 'RH']) if (S[k].mv) mv = S[k]; const reach = mv ? Math.sin(Math.PI * clamp(mv.mv.t / mv.mv.dur, 0, 0.8)) * mv.g : 0;
    const swing = Math.sin(this.t * 3.1) * c.swing * 0.16, tw = c.kneeT; let yaw = tw * 0.95 + reach * 0.20 + (c.flag ? (c.flag === 'LF' ? 0.28 : -0.28) : 0) + swing + clamp((fm - hu) * 0.4, -0.3, 0.3) * 0; yaw = mix(yaw, -Math.PI / 2, ch); const pitch = mix(mix(-0.02, -0.30, slab * (1 - this.std)), 0, this.std) + lay * 0.10; EU.set(pitch * (1 - ch) + ch * 0.05, yaw, -roll * (1 - ch) + swing * 0.5, 'YXZ'); const q = Q().setFromEuler(EU); if (this.snap) this.q.copy(q); else this.q.slerp(q, damp(8, dt)); rig.q.copy(this.q);
    const b = V(mix(-0.05 - 0.08 * straight + (c.resting ? -0.05 : 0), 0.12, ch) + slab * 0.24 * (1 - this.std), -tw * 0.42 + reach * 0.16, clamp((hu - hm) * 0.55, -0.35, 0.35) * (1 - ch) + reach * 0.06); this.bend.lerp(b, this.snap ? 1 : damp(8, dt)); rig.bend.copy(this.bend);
    this.reachIn(ch); this.limbs(dt); this.gaze(dt, mv);
  }
  /** the drawn hips move the last few centimetres so every hand and foot truly touches */
  reachIn(ch) {
    const c = this.c, rig = this.rig, L = rig.len, H = this.H, J = this.body.J, s = rig.s, m = new THREE.Matrix4().makeRotationFromQuaternion(rig.q), arm = (L.ua + L.fa) * 0.985, leg = (L.th + L.sh) * 0.985;
    for (let i = 0; i < 6; i++) for (const k of LIMBS) { const l = c.L[k]; if (!l.hold) continue; const P = this.pose(k, l.hold), n = k[0], hand = k[1] === 'H'; let r, t; if (hand) { r = V().subVectors(J['arm' + n], J.hips).multiplyScalar(s).applyMatrix4(m).add(rig.hips); r.y += 0.03 * H; t = P.p.clone().addScaledVector(P.f.clone().normalize(), -L.hand); } else { r = V().subVectors(J['thigh' + n], J.hips).multiplyScalar(s).applyMatrix4(m).add(rig.hips); t = P.p.clone(); t.y += 0.085 * H * 0.6; t.z += 0.06; } const d = t.sub(r), len = d.length(), mx = hand ? arm : leg; if (len > mx) { const e = len - mx; rig.hips.addScaledVector(d, (e / len) * (hand ? 0.7 : 0.6)); } }
    if (!ch) { const x = rig.hips.x - this.o.x, y = rig.hips.y - this.o.y, w = Math.max(this.wz(x, y) + 0.10, this.wz(x - 0.13, y - 0.08) + 0.085, this.wz(x + 0.13, y - 0.08) + 0.085); if (rig.hips.z < w) rig.hips.z = w; } this.hip.z = mix(this.hip.z, rig.hips.z, 0.25);
  }
  limbs(dt) {
    const c = this.c, rig = this.rig, H = this.H; for (const k of LIMBS) {
      const l = c.L[k], A = this.lp[k], R = rig.limb[k], g = l.g, hand = k[1] === 'H'; const h = l.mv ? l.mv.h : l.hold; let T = null, e = 1;
      if (l.mv && A.mv !== l.mv) { A.mv = l.mv; A.p0.copy(A.p); A.f0.copy(A.f); A.n0.copy(A.n); A.pole0.copy(A.pole); A.g0 = A.grip; } if (!l.mv) A.mv = null;
      const rest = hand && c.resting && c.resting.k === k;
      if (h && !rest) { T = this.pose(k, h); if (l.mv) { const f = clamp(l.mv.t / l.mv.dur); e = f * f * (3 - 2 * f); const arc = Math.sin(Math.PI * Math.min(1, f)) * (hand ? 0.10 : 0.12); A.p.lerpVectors(A.p0, T.p, e); A.p.z += arc; if (!hand) A.p.y += arc * 0.25; A.f.lerpVectors(A.f0, T.f, e).normalize(); A.n.lerpVectors(A.n0, T.n, e).normalize(); A.pole.lerpVectors(A.pole0, T.pole, e); A.grip = T.grip; R.gt = f < 0.8 ? 0.25 : 0.25 + 0.75 * ss(0.8, 1, f); R.grip2 = 'open'; }
        else { const kk = this.snap || !A.live ? 1 : damp(24, dt); A.p.lerp(T.p, kk); A.f.lerp(T.f, kk); A.n.lerp(T.n, kk); A.pole.lerp(T.pole, kk); A.grip = T.grip; R.gt = 1; if (l.slip > 0.02) { A.p.x += (Math.random() - 0.5) * 0.006 * l.slip; A.p.y += (Math.random() - 0.5) * 0.008 * l.slip - 0.004 * l.slip; } } R.heel = T.heel; R.lift = T.lift; A.live = true;
      } else { // free: shaking out, dipping for chalk, flagging, or feeling for the rock
        const P = V(), fd = V(), n = V(), po = V(); const m = new THREE.Matrix4().makeRotationFromQuaternion(rig.q);
        if (rest) { const r = c.resting, cyc = (r.t % 4.2) / 4.2, dip = ss(0.02, 0.14, cyc) * (1 - ss(0.34, 0.44, cyc)); const sh = V(g * 0.155 * H * 0.75, 0.10 * H, 0.08).applyMatrix4(m).add(rig.hips), w = Math.sin(this.t * 21) * 0.022 * (1 - dip); P.copy(sh).add(V(w, -0.02 + w, 0.05)); const bag = V(g * 0.022, 0.005 * H, 0.078 * H + 0.075).applyMatrix4(m).add(rig.hips); bag.y += Math.sin(this.t * 13) * 0.006 * dip; P.lerp(bag, dip); fd.set(g * 0.08, -1, -0.15).lerp(V(-g * 0.45, -0.95, 0.1), dip); n.set(g, 0.1, 0.35).lerp(V(g * 0.2, 0.1, 1), dip); po.set(g * 0.75, 0.1, 0.65); A.grip = 'open'; if (dip > 0.8) { this.chalk[k[0]] = Math.min(1, this.chalk[k[0]] + dt * 1.6); this.dip = 1; } }
        else if (hand) { P.set(g * 0.20, 0.36 * H, -0.12).applyMatrix4(m).add(rig.hips); fd.set(0, 0.7, -0.6); n.set(0, 0.5, 0.8); po.set(g * 0.7, -0.6, 0.4); A.grip = 'open'; }
        else { const fl = c.flag === k, sw = Math.sin(this.t * 2.3) * 0.02; P.set(this.o.x + c.hip.u + g * (fl ? 0.33 * H : 0.15), this.o.y + c.hip.v - c.d.leg * (fl ? 0.62 : 0.80), 0); P.x += sw; P.z = this.wz(P.x - this.o.x, P.y - this.o.y) + (fl ? 0.035 : 0.09); fd.set(g * (fl ? 0.7 : 0.3), -0.35, -0.7); n.set(0, 0.8, 0.4); po.set(g * 0.5, 0.5, -0.4); if (!fl && !c.inChimney) { P.z = Math.max(P.z + 0.10, rig.hips.z - 0.04); po.set(g * 0.55, 0.25, 0.5); } /* cut loose after a big reach: the leg swings out from the wall, never through it */ }
        const kk = this.snap ? 1 : damp(rest ? 9 : 11, dt); A.p.lerp(P, kk); A.f.lerp(fd, kk).normalize(); A.n.lerp(n, kk).normalize(); A.pole.lerp(po, kk); R.gt = 1; R.heel = 0; R.lift = undefined; A.live = true;
      }
      if (!hand && Math.abs(c.kneeT) > 0.02) { const s = c.kneeT < 0 ? 'L' : 'R', a = Math.abs(c.kneeT); if (k[0] === s) { R.pole.copy(A.pole).lerp(V(-g * 0.75, -0.55, 0.15), a); R.f.copy(A.f).lerp(V(-g * 0.55, -0.05, -0.85), a); R.n.copy(A.n); R.p.copy(A.p); continue; } }
      R.p.copy(A.p); R.f.copy(A.f); R.n.copy(A.n); R.pole.copy(A.pole); R.grip = A.grip;
    }
  }
  gaze(dt, mv) {
    const c = this.c, rig = this.rig, e = V(0, 0.36 * this.H, 0).add(rig.hips), t = V(); if (this.lookAt) t.copy(this.lookAt); else if (mv) t.set(this.o.x + mv.mv.h.u, this.o.y + mv.mv.h.v, this.hip.z - 0.2); else if (c.resting) { const w = Math.sin(this.t * 0.42 + 1); t.copy(e).add(V(w * 1.6, w > 0.2 ? -0.9 : 0.5, w > 0 ? 0.7 : -0.8)); } else t.set(this.o.x + (this.aimU ?? c.hip.u), this.o.y + (this.aimV ?? c.hip.v + 1.4), this.hip.z - 0.25); t.sub(e).normalize(); this.look.lerp(t, this.snap ? 1 : damp(6.5, dt)); rig.head.copy(this.look);
  }
  falling(dt) {
    const rig = this.rig; if (!this.fallT) { this.v.set(0, -0.3, 1.1); for (const k of LIMBS) this.lp[k].p0.copy(this.lp[k].p).sub(rig.hips); } this.fallT += dt; const t = this.fallT; this.v.y -= 9.81 * dt; this.hip.copy(rig.hips).addScaledVector(this.v, dt); rig.hips.copy(this.hip); this.q.multiply(Q().setFromAxisAngle(X1, dt * 0.75)); rig.q.copy(this.q); rig.bend.x += (0.22 - rig.bend.x) * damp(4, dt); const m = new THREE.Matrix4().makeRotationFromQuaternion(this.q);
    for (const k of LIMBS) { const g = k[0] === 'L' ? -1 : 1, hand = k[1] === 'H', w = Math.sin(t * 7 + g * 1.3 + (hand ? 0 : 1)), P = (hand ? V(g * 0.42, 0.42 + w * 0.12, -0.35) : V(g * 0.2, -0.38 + w * 0.10, -0.32)).multiplyScalar(this.H / 1.7).applyMatrix4(m), A = this.lp[k]; A.p0.lerp(P, damp(5, dt)); A.p.copy(A.p0).add(rig.hips); A.f.lerp((hand ? V(g * 0.3, 0.6, -0.7) : V(g * 0.2, -0.3, -1)).applyMatrix4(m), damp(6, dt)); A.n.lerp((hand ? V(0, 0.6, 0.7) : V(0, 1, 0)).applyMatrix4(m), damp(6, dt)); const R = rig.limb[k]; R.p.copy(A.p); R.f.copy(A.f); R.n.copy(A.n); R.pole.copy((hand ? V(g, -0.4, 0.3) : V(g * 0.4, 0.4, -1)).applyMatrix4(m)); R.grip = 'open'; R.heel = 0; } this.look.lerp(V(0, 0.2, -1).applyMatrix4(m), damp(4, dt)); rig.head.copy(this.look);
  }
  /** mantel over the edge and stand up */
  topping(dt) {
    const rig = this.rig, c = this.c, H = this.H, dur = 2.1; if (!this.topT) { this.h0 = rig.hips.clone(); this.q0 = this.q.clone(); this.b0 = this.bend.clone(); const v = c.sec.traverse ? 5.6 : this.W.H, u = (c.L.LH.u + c.L.RH.u) / 2, z = this.W.z(u, v + 0.12); this.ty = this.o.y + v; this.tx = this.o.x + u; this.lz = this.W.z(u, v - 0.06); this.tz = Math.max(z + 0.18, this.lz - 0.34); for (const k of LIMBS) this.lp[k].p0.copy(this.lp[k].p); }
    this.topT += dt; const t = clamp(this.topT / dur), a = ss(0, 0.55, t), b = ss(0.38, 1, t), top = this.ty + 0.515 * H; rig.hips.set(mix(this.h0.x, this.tx, a), mix(mix(this.h0.y, this.ty + 0.24 * H, a), top, b), mix(mix(this.h0.z, this.lz + 0.16, ss(0, 0.3, t)), this.tz, ss(0.3, 0.85, t))); const fold = Math.sin(Math.PI * ss(0.12, 0.95, t)); EU.set(-fold * 0.75, 0, 0, 'YXZ'); this.q.copy(this.q0).slerp(Q().setFromEuler(EU), ss(0, 0.3, t)); rig.q.copy(this.q); rig.bend.set(-fold * 0.35, 0, 0); this.hip.copy(rig.hips);
    for (const k of LIMBS) { const g = k[0] === 'L' ? -1 : 1, hand = k[1] === 'H', A = this.lp[k], R = rig.limb[k]; if (hand) { const s = ss(0.62, 0.92, t); const pl = V(this.tx + g * 0.2, this.ty + 0.03, this.lz - 0.10), dn = V(g * 0.17 * H, -0.09 * H, -0.03).add(rig.hips); A.p.copy(A.p0).lerp(pl, ss(0, 0.2, t)).lerp(dn, s); A.f.set(-g * 0.2, 0.02, -1).lerp(V(g * 0.1, -1, -0.12), s); A.n.set(0, 1, 0.1).lerp(V(g * 0.9, 0, 0.35), s); A.pole.set(g * 0.6, 0.2, 0.8).lerp(V(g * 0.35, -0.2, 0.8), s); A.grip = s > 0.5 ? 'open' : 'palm'; } else { const lead = k === 'RF', s = lead ? ss(0.12, 0.42, t) : ss(0.42, 0.74, t), P = V(this.tx + g * 0.085 * H, this.ty + 0.012, this.tz - 0.08 * H); A.p.copy(A.p0).lerp(P, s); const ar = Math.sin(Math.PI * s); A.p.z += ar * 0.10; A.p.y += ar * 0.14; A.f.set(g * 0.2, 0, -1); A.n.set(0, 1, 0); A.pole.set(g * 0.4, 0.2, -1); } R.p.copy(A.p); R.f.copy(A.f); R.n.copy(A.n); R.pole.copy(A.pole); R.grip = A.grip; R.heel = 0; R.gt = 1; }
    this.look.lerp(V(0, 0.15, -1), damp(4, dt)); rig.head.copy(this.look); this.topped = t >= 1;
  }
  /** simply being somewhere: at.p is between the feet, at.yaw where they face (0 is into the wall) */
  standing(dt) {
    const rig = this.rig, H = this.H, a = this.at, t = this.t, D = POSE[this.who.body] || POSE.f2, q = Q().setFromEuler(EU.set(0, a.yaw, 0)), m = new THREE.Matrix4().makeRotationFromQuaternion(q), sw = Math.sin(t * 0.8), sway = sw * 0.010, up = this.cheer ? Math.max(0, Math.sin(t * 5 + this.who.H * 9)) : 0, hop = D.bob && !this.cheer ? Math.max(0, Math.sin(t * 3.1)) ** 2 * 0.006 : 0; const w = (x, y, z) => V(x, y, z).applyMatrix4(m).add(a.p);
    // weight on one leg: that hip rides up, the shoulders answer the other way, the head finds level again
    const hip = this.cheer ? (a.hip || 0) : D.hip, turn = this.cheer ? 0 : D.turn, slow = Math.sin(t * 0.31 + H * 5), wd = this.cheer ? 0 : Math.max(0, D.feet[0] - 0.07) * 1.1, hy = (rig.J.hips.y * rig.s) / H - 0.007 - 0.004 * Math.abs(hip) - wd * 0.25; rig.hips.copy(w(sway + hip * 0.040 + slow * 0.006, hy * H + up * 0.03 + hop * H, 0)); rig.q.copy(q).multiply(Q().setFromEuler(EU.set(0.02, sw * 0.03 + hip * 0.10 + turn * 0.6, hip * 0.075 + sway))); rig.bend.set(-0.045 + Math.sin(t * 1.4) * 0.008, -sw * 0.04 - hip * 0.10 - turn * 0.5, -hip * 0.13 - sway); rig.tilt = (a.tilt ?? (this.cheer ? hip * 0.07 : D.tilt)) + slow * 0.02; this.hip.copy(rig.hips);
    for (const n of ['L', 'R']) {
      const g = n === 'L' ? -1 : 1, h = rig.limb[n + 'H'], f = rig.limb[n + 'F'], A = D[n], dir = (o, d) => o.set(d[0] * g, d[1], d[2]).applyMatrix4(m); h.wristK = undefined; h.gt = 1; h.grip = A.grip || 'open'; h.heel = 0;
      if (this.cheer) { h.grip = 'open'; h.p.copy(w(g * 0.20 * H, (0.98 + up * 0.10) * H, -0.05)); dir(h.f, [0.15, 1, 0]); dir(h.n, [0, 0.1, 1]); dir(h.pole, [1, -0.2, 0.2]); }
      else {
        const wave = A.wave ? Math.sin(t * 7.5) * ss(-0.2, 0.3, Math.sin(t * 0.9 + 0.8)) : 0, pump = A.pump ? Math.sin(t * 1.6) * 0.010 : 0, x = A.p[0] * g + wave * 0.016 * g, y = A.p[1] + (A.hip ? hy : 0) + pump; h.p.copy(w(x * H, y * H, A.p[2] * H)); if (A.hip || A.head) { const c = V(rig.hips.x - a.p.x, 0, rig.hips.z - a.p.z); h.p.addScaledVector(c, A.head ? 0.35 : 1); } else h.p.x += sway * 0.6; dir(h.f, A.f); if (wave) h.f.add(V(wave * 0.34 * g, 0, 0).applyMatrix4(m)); dir(h.n, A.n); dir(h.pole, A.pole);
      }
      const i = n === 'L' ? 0 : 3, F = this.cheer ? [0.075, -0.095, 0.18] : [D.feet[i], D.feet[i + 1], D.feet[i + 2]]; f.p.copy(w(g * F[0] * H, 0.004, F[1] * H)); f.f.set(g * F[2], 0, -1).applyMatrix4(m); f.n.set(0, 1, 0); f.pole.set(g * (0.10 + F[2] * 0.4), 0, -1).applyMatrix4(m); f.heel = 0; this.lp[n + 'H'].p.copy(h.p); this.lp[n + 'F'].p.copy(f.p); }
    const e = V(0, 0.4 * H, 0).add(rig.hips), l = this.lookAt ? this.lookAt.clone().sub(e).normalize() : V(sw * 0.3, 0.1, -1).applyMatrix4(m); this.look.lerp(l, this.snap ? 1 : damp(4, dt)); rig.head.copy(this.look);
  }
}
