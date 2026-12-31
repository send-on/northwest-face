// What each of the four wears, and how their faces are finished.
const HF = [[0, 0.059], [0.45, 0.058], [0.85, 0.047], [1.12, 0.018], [1.30, -0.006], [1.48, 0.026], [1.75, 0.012], [2.1, -0.026], [2.6, -0.058], [3.15, -0.066]], HM = [[0, 0.060], [0.40, 0.062], [0.72, 0.055], [0.98, 0.034], [1.18, 0.000], [1.32, -0.014], [1.48, 0.028], [1.75, 0.010], [2.1, -0.030], [2.6, -0.060], [3.15, -0.068]];
const bf = { n: 330, x0: 0.0125, x1: 0.0545, y: 0.0215, rise: 0.0052, drop: 0.0050, peak: 0.62, w: 0.0031 }, bm = { n: 460, x0: 0.0110, x1: 0.0560, y: 0.0190, rise: 0.0042, drop: 0.0052, peak: 0.66, w: 0.0045 };
export const LOOKS = {
  f1: { lid: 0.10, H: 1.60, jacket: 1, body: 0.06, ease: 1, sleeve: 1.93, hem: 0.505, collar: 0.024, arm: 0.04, pant: 1.93, loose: 0.30, taper: 0.10, smile: [0.55, 0.12, 0.10], hairline: HF, brow: bf, liner: 0.86, root: 0.95 },
  f2: { lid: 0.12, H: 1.60, jacket: 1, body: 0.06, ease: 1, sleeve: 1.93, hem: 0.500, collar: 0.024, arm: 0.06, pant: 1.93, loose: 0.55, taper: 0.12, smile: [0.6, 0.10, 0.08], hairline: HF, brow: { ...bf, rise: 0.0060, peak: 0.66, y: 0.0208, w: 0.0033 }, liner: 0.88, root: 0.95 },
  m1: { lid: 0.10, H: 1.78, jacket: 0, body: 0.03, ease: 1, sleeve: 0.62, hem: 0.505, collar: -0.016, arm: 0.06, pant: 0.93, loose: 0.65, taper: 0, gaiter: [-0.014, 0.028], smile: [0.5, 0.10, 0.10], hairline: HM, brow: bm, liner: 0.55, stubble: 0.55, root: 0.9 },
  m2: { lid: 0.12, H: 1.78, jacket: 1, body: 0.025, ease: 1, sleeve: 1.93, hem: 0.505, collar: 0.024, arm: 0.06, pant: 1.93, loose: 0.5, taper: 0.12, smile: [0.55, 0.12, 0.10], hairline: HM, brow: { ...bm, rise: 0.0036, w: 0.0048 }, liner: 0.55, stubble: 0.35, root: 0.9 },
};
