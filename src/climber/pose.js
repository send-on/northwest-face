import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
const X = V(), Y = V(), Z = V(), T = V(), T2 = V(), m0 = M4(), m1 = M4();
/** a turn that carries direction a (with side hint ar) onto direction b (with side hint br) */
function basis(out, d, hint) { Y.copy(d).normalize(); X.copy(hint).addScaledVector(Y, -hint.dot(Y)); if (X.lengthSq() < 1e-8) X.set(Math.abs(Y.x) > 0.9 ? 0 : 1, Math.abs(Y.x) > 0.9 ? 1 : 0, 0).addScaledVector(Y, -(Math.abs(Y.x) > 0.9 ? Y.y : Y.x)); X.normalize(); Z.crossVectors(X, Y); return out.makeBasis(X, Y, Z); }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

/** Curl of each finger for each way of using a hand: [knuckle, middle] in radians, then thumb. */
const GRIP = {
  open: [[0.25, 0.3], [0.25, 0.3], [0.28, 0.32], [0.3, 0.35], [0.1, 0.1]], edge: [[0.55, 0.95], [0.5, 0.95], [0.5, 0.95], [0.55, 0.95], [0.3, 0.3]], crimp: [[-0.05, 1.45], [-0.05, 1.45], [-0.05, 1.4], [0, 1.35], [0.7, 0.7]], jug: [[0.9, 1.35], [0.9, 1.35], [0.9, 1.3], [0.95, 1.3], [0.55, 0.5]],
  jam: [[0.55, 0.12], [0.55, 0.12], [0.55, 0.12], [0.55, 0.12], [1.1, 0.7]], lock: [[0.35, 0.75], [0.4, 0.85], [0.45, 0.9], [0.5, 0.95], [0.4, 0.3]], fist: [[1.5, 1.6], [1.5, 1.6], [1.5, 1.6], [1.5, 1.6], [1.0, 0.9]], palm: [[-0.15, 0.05], [-0.15, 0.05], [-0.15, 0.05], [-0.15, 0.05], [-0.1, 0]], sloper: [[0.2, 0.35], [0.2, 0.35], [0.22, 0.35], [0.25, 0.38], [0.15, 0.15]], pinch: [[0.5, 0.75], [0.5, 0.75], [0.5, 0.75], [0.55, 0.8], [0.9, 0.4]],
};
export const gripFor = (k) => ({ jug: 'jug', edge: 'edge', crimp: 'crimp', side: 'edge', under: 'edge', sloper: 'sloper', pinch: 'pinch', hand: 'jam', thin: 'jam', lock: 'lock', tips: 'lock', fist: 'fist', arm: 'palm', lay: 'edge', palm: 'palm', ledge: 'palm', back: 'palm' })[k] || 'open';

/** Turns a handful of targets into a full skeleton: hips, look, and where each hand and foot is. */
export class Rig {
  constructor(body, H) {
    this.b = body; this.s = H / body.h.H; this.H = H; const J = body.J, s = this.s; this.J = J; this.len = { ua: J.armL.distanceTo(J.foreL) * s, fa: J.foreL.distanceTo(J.handL) * s, th: J.thighL.distanceTo(J.shinL) * s, sh: J.shinL.distanceTo(J.footL) * s, hand: J.handL.distanceTo(J.palmL) * s };
    this.idx = Object.fromEntries(body.bones.map((b, i) => [b.name, i])); this.limb = {}; for (const k of ['LH', 'RH', 'LF', 'RF']) this.limb[k] = { p: V(), n: V(0, 0, 1), f: V(0, 1, 0), pole: V(), grip: 'open', grip2: 'open', gt: 1, roll: 0 };
    this.hips = V(); this.q = new THREE.Quaternion(); this.bend = V(); this.head = V(0, 0.2, -1); this.breath = 0; this.w = {}; this.hairV = [V(), V()]; this.hairP = null; this.shoulder = { L: V(), R: V() }; this.wind = V();
    const g = (this.fr = {}); for (const n of ['L', 'R']) { const j = body.h.J['axis' + n]; g[n] = { f: V(...j.f), up: V(0, 1, 0) }; }
  }
  set(name, pos, rot) { const b = this.b.B[name], e = b.matrixWorld, p = this.b.bind[this.idx[name]]; e.copy(rot); const s = this.s; for (let i = 0; i < 11; i++) if (i % 4 !== 3) e.elements[i] *= s; e.elements[12] = pos.x; e.elements[13] = pos.y; e.elements[14] = pos.z; this.w[name] = e; return p; }
  /** rotation carrying the bind direction (a to c, with hint) onto a new direction and hint */
  turn(out, d0, h0, d1, h1) { basis(m0, d0, h0); basis(m1, d1, h1); return out.copy(m1).multiply(m0.transpose()); }
  ik(root, target, l1, l2, pole, mid, end) {
    const d = T.subVectors(target, root); let L = d.length(); const mx = (l1 + l2) * 0.9985, mn = Math.abs(l1 - l2) + 0.02; const l = clamp(L, mn, mx); d.multiplyScalar(1 / (L || 1)); const a = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); T2.copy(pole).addScaledVector(d, -pole.dot(d)); if (T2.lengthSq() < 1e-6) T2.set(0, 0, 1).addScaledVector(d, -d.z); T2.normalize(); mid.copy(root).addScaledVector(d, a).addScaledVector(T2, h); end.copy(root).addScaledVector(d, l);
  }
  update(dt) {
    const J = this.J, s = this.s, R = (this.R ||= M4()), Rs = (this.Rs ||= M4()), Rc = (this.Rc ||= M4()), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), off = V();
    R.makeRotationFromQuaternion(this.q); this.set('hips', this.hips, R);
    // the back bends in two places: b.x folds forward, b.y twists, b.z leans sideways
    const b = this.bend, br = Math.sin(this.breath) * 0.5 + 0.5; q.setFromEuler(e.set(b.x * 0.45, b.y * 0.4, b.z * 0.45, 'YXZ')); Rs.makeRotationFromQuaternion(q).premultiply(R); off.subVectors(J.spine, J.hips).multiplyScalar(s).applyMatrix4(R); const sp = p.copy(this.hips).add(off).clone(); this.set('spine', sp, Rs);
    q.setFromEuler(e.set(b.x * 0.55 - 0.02 * br, b.y * 0.6, b.z * 0.55, 'YXZ')); Rc.makeRotationFromQuaternion(q).premultiply(Rs); off.subVectors(J.chest, J.spine).multiplyScalar(s).applyMatrix4(Rs); const ch = sp.clone().add(off); this.set('chest', ch, Rc); this.chestP = ch;
    const nk = off.subVectors(J.neck, J.chest).multiplyScalar(s).applyMatrix4(Rc).add(ch).clone(); const fwd = V(0, 0, -1).applyMatrix4(Rc), up = V(0, 1, 0).applyMatrix4(Rc), look = this.head.clone().normalize(), ang = Math.acos(clamp(look.dot(fwd), -1, 1)), lim = Math.min(1, 1.25 / (ang + 1e-3)); const hd = fwd.clone().lerp(look, lim * 0.98).normalize(), Rn = M4(), Rh = M4(), half = fwd.clone().lerp(hd, 0.45).normalize();
    const side = V(1, 0, 0).applyMatrix4(Rc); this.turn(Rn, V(0, 0, -1), V(1, 0, 0), half, side); this.turn(Rh, V(0, 0, -1), V(1, 0, 0), hd, side.clone().lerp(V(1, 0, 0), 0.3)); this.set('neck', nk, Rn); const he = off.subVectors(J.head, J.neck).multiplyScalar(s).applyMatrix4(Rn).add(nk).clone(); this.set('head', he, Rh); this.headM = Rh; this.headP = he; void up;
    this.hairSwing(dt, Rh, he);
    for (const n of ['L', 'R']) {
      const g = n === 'L' ? -1 : 1, A = this.limb[n + 'H'], arm = 'arm' + n, fore = 'fore' + n, hand = 'hand' + n; const sh = off.subVectors(J[arm], J.chest).multiplyScalar(s).applyMatrix4(Rc).add(ch).clone();
      // the shoulder blade follows the arm up and out
      const to = V().subVectors(A.p, sh), L = to.length(); to.multiplyScalar(1 / (L || 1)); const reach = ss(0.72, 1.02, L / (this.len.ua + this.len.fa + this.len.hand)); sh.addScaledVector(V(0, 1, 0).applyMatrix4(Rc), Math.max(0, to.y) * (0.012 + 0.030 * reach) * this.H).addScaledVector(to, 0.018 * reach * this.H); this.shoulder[n].copy(sh);
      const f = A.f.clone().normalize(), nn = A.n.clone().normalize(), wrist = A.p.clone().addScaledVector(f, -this.len.hand * (A.wristK ?? 0.98)).addScaledVector(nn, (A.lift ?? 0.022) * this.H / 1.7), el = V(), we = V(); this.ik(sh, wrist, this.len.ua, this.len.fa, A.pole, el, we);
      const da = V().subVectors(el, sh), df = V().subVectors(we, el), d0 = V().subVectors(J[fore], J[arm]), d1 = V().subVectors(J[hand], J[fore]), bendN = V().crossVectors(da, df); if (bendN.lengthSq() < 1e-7) bendN.crossVectors(da, A.pole); bendN.normalize(); const b0 = V(0, -g, 0).crossVectors(d0, V(0, 0.35, 1)).normalize();
      this.turn((this.Ra ||= M4()), d0, b0, da, bendN); this.set(arm, sh, this.Ra); const hf = f.clone(), hu = nn.clone(), handR = (this['H' + n] ||= M4()); this.turn(handR, this.fr[n].f, V(0, 1, 0), hf, hu); // back of the hand faces out from the rock
      const tw = V(0, 1, 0).applyMatrix4(handR), b1 = V(0, 1, 0); const foreHint = bendN.clone(), mixHint = V(0, 0, 0).crossVectors(df, tw).normalize(); this.turn((this.Rf ||= M4()), d1, b0, df, foreHint.lerp(mixHint.multiplyScalar(Math.sign(mixHint.dot(bendN)) || 1), 0.45)); this.set(fore, el, this.Rf); this.set(hand, we, handR); void b1;
      const G0 = GRIP[A.grip] || GRIP.open, G1 = GRIP[A.grip2] || G0, gt = A.gt; const zax = V(0, 0, 1).applyMatrix4(handR);
      for (let k = 1; k <= 4; k++) { const c0 = mix(G1[k - 1][0], G0[k - 1][0], gt), c1 = mix(G1[k - 1][1], G0[k - 1][1], gt), nm = `f${n}${k}`; const kp = off.subVectors(J[nm], J[hand]).multiplyScalar(s).applyMatrix4(handR).add(we).clone(); q.setFromAxisAngle(zax, -g * c0); const r1 = M4().makeRotationFromQuaternion(q).multiply(handR); this.set(nm, kp, r1); const k2 = off.subVectors(J[nm + 'b'], J[nm]).multiplyScalar(s).applyMatrix4(r1).add(kp).clone(); q.setFromAxisAngle(zax, -g * (c0 + c1)); this.set(nm + 'b', k2, M4().makeRotationFromQuaternion(q).multiply(handR)); }
      { const c0 = mix(G1[4][0], G0[4][0], gt), c1 = mix(G1[4][1], G0[4][1], gt), nm = `f${n}0`, kp = off.subVectors(J[nm], J[hand]).multiplyScalar(s).applyMatrix4(handR).add(we).clone(), ax = V(0.35 * g, 0.75, 0.15).normalize().applyMatrix4(handR); q.setFromAxisAngle(ax, g * c0 * 0.9); const r1 = M4().makeRotationFromQuaternion(q).multiply(handR); this.set(nm, kp, r1); const k2 = off.subVectors(J[nm + 'b'], J[nm]).multiplyScalar(s).applyMatrix4(r1).add(kp).clone(); q.setFromAxisAngle(ax, g * (c0 + c1) * 0.9); this.set(nm + 'b', k2, M4().makeRotationFromQuaternion(q).multiply(handR)); }
      // legs
      const Lf = this.limb[n + 'F'], hp = off.subVectors(J['thigh' + n], J.hips).multiplyScalar(s).applyMatrix4(R).add(this.hips).clone(), ff = Lf.f.clone().normalize(), fu = Lf.n.clone(); fu.addScaledVector(ff, -fu.dot(ff)).normalize(); // toe direction, and up out of the top of the shoe
      const footR = (this['F' + n] ||= M4()), tb = V().subVectors(J['toeEnd' + n], J['foot' + n]); this.turn(footR, V(0, 0, -1), V(0, 1, 0), ff, fu); const heel = V(tb.x, tb.y - 0.004, tb.z + (Lf.heel ? 0.150 * this.b.h.H : 0.012)).multiplyScalar(s).applyMatrix4(footR), an = Lf.p.clone().sub(heel), kn = V(), ae = V(); this.ik(hp, an, this.len.th, this.len.sh, Lf.pole, kn, ae);
      { // knees and shins stay out of the rock: swing the knee outwards until the whole leg is clear
        const W = this.wall, O = (this.kneeOut ||= { L: 0, R: 0 }), P0 = Lf.pole.clone(), out = (a) => { const b = Math.min(a, 0.9), c = Math.max(0, a - 0.9); Lf.pole.set(P0.x + g * b * 0.7, P0.y + b * 0.25, P0.z + b * 0.55 + c); this.ik(hp, an, this.len.th, this.len.sh, Lf.pole, kn, ae); }, r = this.H / 1.7, bad = () => Math.max(W(kn.x, kn.y) + 0.075 * r - kn.z, W((kn.x + ae.x) / 2, (kn.y + ae.y) / 2) + 0.055 * r - (kn.z + ae.z) / 2, W((kn.x + hp.x) / 2, (kn.y + hp.y) / 2) + 0.08 * r - (kn.z + hp.z) / 2);
        let need = 0; if (W) while (need < 3.3 && bad() > 0) { need += 0.3; out(need); }
        O[n] = this.snapKnee || Math.abs(need - O[n]) < 0.02 ? need : O[n] + (need - O[n]) * (need > O[n] ? 0.35 : 0.10); out(O[n]); Lf.pole.copy(P0); if (W && globalThis.__KNEE) globalThis.__KNEE.push(bad(), O[n]);
      }
      const dt2 = V().subVectors(kn, hp), ds = V().subVectors(ae, kn), t0 = V().subVectors(J['shin' + n], J['thigh' + n]), s0 = V().subVectors(J['foot' + n], J['shin' + n]), kneeF = V().copy(kn).sub(V().addVectors(hp, ae).multiplyScalar(0.5)); if (kneeF.lengthSq() < 1e-5) kneeF.copy(Lf.pole); kneeF.normalize();
      this.turn((this.Rt ||= M4()), t0, V(0, 0, -1), dt2, kneeF); this.set('thigh' + n, hp, this.Rt); const shF = kneeF.clone().lerp(V(0, 0, -1).applyMatrix4(footR), 0.35); this.turn((this.Rsn ||= M4()), s0, V(0, 0, -1), ds, shF); this.set('shin' + n, kn, this.Rsn); this.set('foot' + n, ae, footR); const tp = off.subVectors(J['toe' + n], J['foot' + n]).multiplyScalar(s).applyMatrix4(footR).add(ae).clone(); const toeR = M4(); q.setFromAxisAngle(V(1, 0, 0).applyMatrix4(footR), Lf.toe || 0); toeR.makeRotationFromQuaternion(q).multiply(footR); this.set('toe' + n, tp, toeR);
    }
    const k = this.b.kit.matrix; k.copy(this.w.hips); this.b.kit.matrixWorldNeedsUpdate = true; this.b.skeleton.update();
  }
  hairSwing(dt, Rh, he) {
    const J = this.J, s = this.s, a = V().subVectors(J.hair1, J.head).multiplyScalar(s).applyMatrix4(Rh).add(he), L1 = J.hair1.distanceTo(J.hair2) * s, L2 = J.hair2.distanceTo(J.hair3) * s, back = V(0, 0, 1).applyMatrix4(Rh); if (!this.hairP) this.hairP = [a.clone().add(V(0, -L1, 0.02)), a.clone().add(V(0, -L1 - L2, 0.02))];
    const n = Math.max(1, Math.min(4, Math.round(dt / 0.016))), h = Math.min(dt, 0.06) / n; for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const p = this.hairP[k], v = this.hairV[k]; v.y -= 9.8 * h; v.addScaledVector(this.wind, h * (k ? 9 : 5)); v.addScaledVector(back, h * 1.2); v.multiplyScalar(Math.exp(-h * 3.4)); const o = p.clone(); p.addScaledVector(v, h); const root = k ? this.hairP[0] : a, L = k ? L2 : L1; p.sub(root).setLength(L).add(root); const out = back.dot(V().subVectors(p, a)); if (out < 0.018 * s) p.addScaledVector(back, 0.018 * s - out); if (h > 0) v.subVectors(p, o).divideScalar(h).clampLength(0, 6); }
    const r1 = M4(), sd = V(1, 0, 0).applyMatrix4(Rh); this.turn(r1, V().subVectors(J.hair2, J.hair1), V(1, 0, 0), V().subVectors(this.hairP[0], a), sd); this.set('hair1', a, r1); const r2 = M4(); this.turn(r2, V().subVectors(J.hair3, J.hair2), V(1, 0, 0), V().subVectors(this.hairP[1], this.hairP[0]), sd); this.set('hair2', this.hairP[0], r2);
  }
}
