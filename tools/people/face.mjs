// Paints a face into its own texture: R brightness, G redness, B hair cover (128 is neutral for R and G).
import { ss, clamp, mix, fbm, noise, rng } from './mesh.mjs';
/** F: {eye:[x,y,z], lip:[y of the mouth line], H, male, brow:{...}, lidU:[[x,y]..] upper lash line, lidL, ex, nose:[y,z], chin y}. All in metres on the bind pose; faces -z. */
export function painter(F, seed) {
  const R = rng(seed), k = F.unit, ex = F.eye[0], ey = F.eye[1], hairs = [], B = F.brow;
  for (const s of [-1, 1]) for (let i = 0; i < B.n; i++) { const t = Math.pow((i + R()) / B.n, 0.92), x = mix(B.x0, B.x1, t) * k, arch = (B.rise * Math.sin(Math.min(1, t / B.peak) * Math.PI / 2) - B.drop * Math.pow(Math.max(0, (t - B.peak) / (1 - B.peak)), 1.6)) * k, half = B.w * k * (0.62 + 0.55 * Math.sin(Math.PI * Math.pow(t * 0.92 + 0.05, 0.75))) * (1 - 0.62 * ss(0.62, 1, t)), c = (R() + R() - 1) * half, y = ey + B.y * k + arch + c, a = mix(1.12, -0.22, ss(0, 0.62, t)) + (R() - 0.5) * 0.22 - (c > 0 ? 0.40 : -0.15) * ss(0.15, 0.6, t), L = (0.0060 - 0.0014 * t) * k * (0.75 + 0.5 * R()); hairs.push([s * x, y, s * (x + Math.cos(a) * L), y + Math.sin(a) * L, (0.00034 + 0.00016 * R()) * k * (F.male ? 1.15 : 1), 0.62 + 0.38 * R()]); }
  const cell = 0.004, grid = new Map(), K = (x, y) => Math.round(x / cell) * 1000 + Math.round(y / cell); hairs.forEach((h, i) => { const n = 4, seen = new Set(); for (let q = 0; q <= n; q++) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) seen.add(K(mix(h[0], h[2], q / n) + dx * cell, mix(h[1], h[3], q / n) + dy * cell)); for (const s of seen) { if (!grid.has(s)) grid.set(s, []); grid.get(s).push(i); } });
  const line = (L, x) => { if (x <= L[0][0] || x >= L[L.length - 1][0]) return null; for (let i = 1; i < L.length; i++) if (x <= L[i][0]) return mix(L[i - 1][1], L[i][1], (x - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return null; };
  const g2 = (x, y, sx, sy) => Math.exp(-(x * x) / (sx * sx) - (y * y) / (sy * sy));
  return (p, n, cov) => {
    const ax = Math.abs(p[0]), y = p[1], fr = ss(0.15, -0.35, n[2]); let r = 1, g = 0, h = 0;
    const m1 = fbm(p, 38, seed) - 0.5, m2 = fbm(p, 160, seed + 5) - 0.5, m3 = fbm(p, 620, seed + 9, 2) - 0.5; r += m1 * 0.10 + m2 * 0.07 + m3 * 0.09; g += m1 * 0.22 + m2 * 0.16;
    g += fr * 0.34 * g2(ax - ex * 1.35, y - (ey - 0.034 * k), 0.022 * k, 0.017 * k); g += 0.36 * fr * g2(ax, y - F.nose, 0.013 * k, 0.012 * k); g += 0.16 * fr * g2(ax, y - F.chin, 0.018 * k, 0.010 * k); // cheeks, tip of the nose, chin
    g += 0.45 * ss(0.066 * k, 0.076 * k, ax) * ss(F.nose - 0.01, F.nose + 0.01, y); // ears
    r *= 1 - 0.10 * fr * g2(ax - ex * 0.92, y - (ey - 0.0145 * k), 0.013 * k, 0.0042 * k); g += 0.12 * fr * g2(ax - ex, y - ey, 0.02 * k, 0.012 * k); r *= 1 + 0.05 * fr * g2(ax, y - (ey + 0.045 * k), 0.03 * k, 0.02 * k);
    // lids: a soft shadow in the fold, a dark edge where the lashes grow
    const u = line(F.lidU, ax), lo = line(F.lidL, ax); if (fr > 0.05 && u !== null) { const e = (ax - F.lidU[0][0]) / (F.lidU[F.lidU.length - 1][0] - F.lidU[0][0]), d = y - u; r *= 1 - F.liner * ss(0.0019, 0.0004, Math.abs(d - 0.0003)) * ss(-0.02, 0.18, e); r *= 1 - 0.20 * ss(0.006, 0.0005, d) * ss(-0.002, 0.001, d) * ss(0, 0.2, e); g += 0.18 * ss(0.007, 0.001, d) * ss(-0.002, 0, d); if (F.wing) { /* liner stays inside the lid */ } }
    if (fr > 0.05 && lo !== null) { const d = lo - y; r *= 1 - 0.30 * ss(0.0013, 0.0002, Math.abs(d)); g += 0.25 * ss(0.0016, 0.0002, Math.abs(d)); }
    // brows, hair by hair, over a faint shadow of the ones too fine to draw
    if (fr > 0.02) { const l = grid.get(K(p[0], y)); let c = 0; if (l) for (const i of l) { const q = hairs[i], dx = q[2] - q[0], dy = q[3] - q[1], t = clamp(((p[0] - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy)), d = Math.hypot(p[0] - q[0] - dx * t, y - q[1] - dy * t), w = q[4] * (1 - 0.65 * t); c = Math.max(c, ss(w + 0.00022, w * 0.5, d) * q[5]); } h = Math.max(h, c * fr); { const t = (ax / k - B.x0) / (B.x1 - B.x0), arch = (B.rise * Math.sin(Math.min(1, Math.max(0, t) / B.peak) * Math.PI / 2) - B.drop * Math.pow(Math.max(0, (t - B.peak) / (1 - B.peak)), 1.6)) * k, w = B.w * k * (1 - 0.6 * ss(0.6, 1, t)); h = Math.max(h, 0.30 * fr * ss(-0.06, 0.12, t) * ss(1.04, 0.85, t) * ss(1.5, 0.3, Math.abs(y - ey - B.y * k - arch) / w)); } }
    if (F.male) { const jaw = ss(F.mouth + 0.030 * k, F.mouth + 0.008 * k, y - 0.10 * Math.max(0, ax - 0.03 * k)) * ss(0.02, -0.03, p[2] - F.eye[2] - 0.09 * k), lipz = ss(0.45, 0.2, cov.lip), under = ss(F.chin - 0.055 * k, F.chin - 0.02 * k, y), st = jaw * lipz * under * (0.35 + 0.65 * ss(0.36, 0.62, fbm(p, 60, 3))); const dots = ss(0.63, 0.82, noise(p[0] * 1500, p[1] * 1500, p[2] * 1500, 4)); r *= 1 - st * (0.07 + 0.17 * dots) * F.stubble; g -= st * 0.16 * F.stubble; }
    // where hair grows, the scalp is dark with roots
    const sc = cov.scalp; if (sc > 0) { const f = fbm([p[0], p[1] * 0.35, p[2]], 420, 7, 2); h = Math.max(h, ss(0.30, 0.72, sc + (f - 0.5) * 0.55) * F.root); }
    r *= mix(0.45, 1, Math.pow(cov.ao, 1.25)); g += (1 - cov.ao) * 0.5;
    return [clamp(r * 0.5), clamp(0.5 + g * 0.5), clamp(h)];
  };
}
