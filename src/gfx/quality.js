const TIERS = {
  ultra: { name: 'Ultra', pr: 1.75, msaa: 4, clouds: 2048, cloudTiles: 16, cloudSteps: 80, cloudPeriod: 24, env: 256, aniso: 8, rockTex: 2048, fogSteps: 26, fogScale: 0.5, aoScale: 0.5, aoTaps: 12, bloom: 7, shadow: 4096, shade: 1024, terrain: 1.0, face: 1.5, wall: 0.024, trees: 26000, motes: 900, body: 1 },
  high: { name: 'High', pr: 1.35, msaa: 4, clouds: 2048, cloudTiles: 16, cloudSteps: 64, cloudPeriod: 28, env: 256, aniso: 8, rockTex: 1024, fogSteps: 18, fogScale: 0.5, aoScale: 0.5, aoTaps: 10, bloom: 6, shadow: 2048, shade: 1024, terrain: 0.8, face: 2, wall: 0.03, trees: 17000, motes: 600, body: 1 },
  medium: { name: 'Medium', pr: 1.1, msaa: 2, clouds: 1536, cloudTiles: 12, cloudSteps: 48, cloudPeriod: 30, env: 128, aniso: 4, rockTex: 1024, fogSteps: 12, fogScale: 0.4, aoScale: 0.5, aoTaps: 7, bloom: 5, shadow: 2048, shade: 512, terrain: 0.55, face: 3, wall: 0.042, trees: 9000, motes: 350, body: 1, lite: 1 },
  low: { name: 'Low', pr: 0.9, msaa: 0, clouds: 1024, cloudTiles: 8, cloudSteps: 36, cloudPeriod: 32, env: 128, aniso: 2, rockTex: 512, fogSteps: 8, fogScale: 0.33, aoScale: 0, aoTaps: 0, bloom: 4, shadow: 1024, shade: 512, terrain: 0.4, face: 4, wall: 0.06, trees: 4500, motes: 180, body: 2, lite: 1 },
};
export const ORDER = ['low', 'medium', 'high', 'ultra'];
/** Picks a starting picture quality from what the device says about itself. The frame-time governor does the rest. */
export function chooseQuality(gl) {
  const forced = new URLSearchParams(location.search).get('q') || localStorage.getItem('nf.quality');
  if (TIERS[forced]) return { id: forced, forced: true, ...TIERS[forced] };
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '';
  let id = 'high';
  if (matchMedia('(pointer: coarse)').matches) id = /Adreno \(TM\) (7[3-9]|8)\d|Apple|Immortalis|Mali-G7[1-9]\d|Xclipse 9/i.test(gpu) ? 'medium' : 'low';
  else if (/SwiftShader|llvmpipe|Software/i.test(gpu)) id = 'low';
  else if (/Intel/i.test(gpu) && !/Arc/i.test(gpu)) id = 'medium';
  else if (/RTX|RX [67-9]\d{3}|M[1-9] (Pro|Max|Ultra)/i.test(gpu)) id = 'ultra';
  if (matchMedia('(pointer: coarse)').matches) return { id, forced: false, gpu, ...TIERS[id], msaa: 0, pr: TIERS[id].pr * 1.12 }; // phones: sharper instead of smoothed, which more of them can do
  return { id, forced: false, gpu, ...TIERS[id] };
}
/** What this device has shown it can draw. Kept, so a phone that once came out black starts with the picture that worked. */
export const picture = { get safe() { return Math.min(3, +(localStorage.getItem('nf.safe') || 0) || 0); }, set safe(k) { k ? localStorage.setItem('nf.safe', k) : localStorage.removeItem('nf.safe'); }, note: '' };
/** Nudges the render resolution so the picture stays smooth. */
export class Governor {
  constructor() { this.scale = 1; this.t = 0; this.n = 0; this.cool = 3; this.bad = 0; this.strain = 0; }
  tick(dt) {
    this.t += Math.min(dt, 0.5); this.n++; if (this.t < 1.1) return false;
    const fps = (this.fps = this.n / this.t), old = this.scale; this.t = this.n = 0; if (this.cool-- > 0) return false;
    if (fps < 42) { if (this.scale <= 0.56 && fps < 34) this.strain = Math.min(3, this.strain + 1); this.scale = Math.max(0.55, this.scale * Math.max(0.78, Math.sqrt(fps / 54))); this.bad++; this.cool = 1; }
    else if (fps > 57 && this.scale < 1 && this.bad < 5) { this.scale = Math.min(1, this.scale * 1.07); this.cool = 4; }
    return Math.abs(old - this.scale) > 0.02;
  }
}
