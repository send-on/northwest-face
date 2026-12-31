/**
 * GraphicsSettings: every number the renderer is allowed to spend, by picture setting.
 *
 *   passes       ao       aoTaps/aoSlices  with slices it is ground-truth AO, without it a cheap spiral; 0 taps is off
 *                contact  steps of the sun contact shadow, 0 off
 *                air      steps through the near, shadow-mapped air (sunbeams round the climber)
 *                fogSteps steps through the valley air (mist, haze, shafts past the mountains); fogScale its resolution
 *                ssr      steps of each reflection ray, 0 leaves reflections to the captured sky; ssrScale its resolution
 *                bloom    mip levels of glow;  dof  samples of background blur, 0 off;  fringe  colour fringe at the edges;  edge  smoothed edges after the film stage
 *   light        shadow   sun shadow map size;  env  sky capture size;  relief  parallax steps on the rock, 0 off
 *   picture      pr       pixels per screen pixel;  msaa  edge samples;  lite  sun shadows every other frame when busy
 *   the world    everything under it is built once, when the game loads
 */
export const GraphicsSettings = {
  ultra: { name: 'Ultra', pr: 1.75, msaa: 4, aoScale: 0.5, aoTaps: 5, aoSlices: 3, contact: 14, air: 16, fogSteps: 28, fogScale: 0.5, ssr: 40, ssrScale: 0.75, bloom: 7, dof: 22, fringe: 1, edge: 1, shadow: 4096, env: 256, relief: 10, motes: 2600,
    clouds: 2048, cloudTiles: 16, cloudSteps: 80, cloudPeriod: 24, aniso: 8, rockTex: 2048, shade: 1024, terrain: 1.0, face: 1.5, wall: 0.024, trees: 26000, body: 1 },
  high: { name: 'High', pr: 1.35, msaa: 4, aoScale: 0.5, aoTaps: 4, aoSlices: 2, contact: 9, air: 10, fogSteps: 18, fogScale: 0.5, ssr: 24, ssrScale: 0.5, bloom: 6, dof: 14, fringe: 1, edge: 1, shadow: 3072, env: 256, relief: 6, motes: 1500,
    clouds: 2048, cloudTiles: 16, cloudSteps: 64, cloudPeriod: 28, aniso: 8, rockTex: 1024, shade: 1024, terrain: 0.8, face: 2, wall: 0.03, trees: 17000, body: 1 },
  performance: { name: 'Performance', pr: 1.1, msaa: 2, aoScale: 0.5, aoTaps: 7, aoSlices: 0, contact: 0, air: 6, fogSteps: 12, fogScale: 0.4, ssr: 0, ssrScale: 0, bloom: 5, dof: 6, fringe: 0, edge: 1, shadow: 2048, env: 128, relief: 0, motes: 500,
    clouds: 1536, cloudTiles: 12, cloudSteps: 48, cloudPeriod: 30, aniso: 4, rockTex: 1024, shade: 512, terrain: 0.55, face: 3, wall: 0.042, trees: 9000, body: 1, lite: 1 },
  /** Performance on a device that needs all the help it can get. Chosen by the game, never shown as its own setting. */
  light: { name: 'Performance', pr: 0.9, msaa: 0, aoScale: 0, aoTaps: 0, aoSlices: 0, contact: 0, air: 4, fogSteps: 8, fogScale: 0.33, ssr: 0, ssrScale: 0, bloom: 4, dof: 0, fringe: 0, edge: 0, shadow: 1024, env: 128, relief: 0, motes: 180,
    clouds: 1024, cloudTiles: 8, cloudSteps: 36, cloudPeriod: 32, aniso: 2, rockTex: 512, shade: 512, terrain: 0.4, face: 4, wall: 0.06, trees: 4500, body: 2, lite: 1 },
};
/** what can change while the game is running; the rest waits for the next start */
const LIVE = ['name', 'pr', 'msaa', 'aoScale', 'aoTaps', 'aoSlices', 'contact', 'air', 'fogSteps', 'fogScale', 'ssr', 'ssrScale', 'bloom', 'dof', 'fringe', 'edge', 'shadow', 'relief', 'lite'];
const OLD = { low: 'light', medium: 'performance' }, phone = () => matchMedia('(pointer: coarse)').matches;

/** Picks a starting picture from what the device says about itself. The frame-time governor does the rest. */
export function chooseQuality(gl, pick) {
  const url = new URLSearchParams(location.search).get('q'), saved = localStorage.getItem('nf.quality'), ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '';
  let auto = 'high'; const weak = phone() ? !/Adreno \(TM\) (7[3-9]|8)\d|Apple|Immortalis|Mali-G7[1-9]\d|Xclipse 9/i.test(gpu) : /SwiftShader|llvmpipe|Software/i.test(gpu);
  if (weak) auto = 'light'; else if (phone() || (/Intel/i.test(gpu) && !/Arc/i.test(gpu))) auto = 'performance'; else if (/RTX|RX [67-9]\d{3}|M[1-9] (Pro|Max|Ultra)/i.test(gpu)) auto = 'ultra';
  let id = pick || url || saved || 'auto'; const byHand = id !== 'auto'; if (OLD[id]) id = url === id ? OLD[id] : 'performance'; if (!GraphicsSettings[id]) id = auto; if (id === 'performance' && weak && !url) id = 'light';
  const q = { id, forced: byHand, gpu, ...GraphicsSettings[id] };
  if (phone()) { q.msaa = 0; q.pr *= 1.12; } // phones: sharper instead of smoothed, which more of them can do
  return q;
}
/** Moves a running game to another setting: passes, resolution and shadows now, the world's own detail next time. */
export function retune(q, gl, pick) { const n = chooseQuality(gl, pick); for (const k of LIVE) q[k] = n[k]; q.id = n.id; q.forced = n.forced; return q; }

/** What this device has shown it can draw. Kept, so a phone that once came out black starts with the picture that worked. */
export const picture = { get safe() { const u = +new URLSearchParams(location.search).get('safe'); return u >= 1 && u <= 3 ? u : Math.min(3, +(localStorage.getItem('nf.safe') || 0) || 0); }, set safe(k) { try { k ? localStorage.setItem('nf.safe', k) : localStorage.removeItem('nf.safe'); } catch { /* full */ } }, note: '' };

/**
 * Holds the frame rate. Under 54 a second it first lowers the resolution, then gives up passes one group at a time:
 * strain 1 drops background blur, 2 also reflections and most fog steps, 3 also contact shade and every other shadow frame.
 * A screen that is capped at a lower rate looks the same as a slow device, except that nothing helps; then it puts the picture back.
 */
export class Governor {
  constructor() { this.reset(); this.fps = 0; this.ms = 0; }
  reset() { this.scale = 1; this.t = 0; this.n = 0; this.cool = 3; this.bad = 0; this.strain = 0; this.base = 0; this.held = false; }
  tick(dt) {
    this.t += Math.min(dt, 0.5); this.n++; if (this.t < 1) return false;
    const fps = (this.fps = this.n / this.t), old = this.scale, st = this.strain; this.ms = 1000 / fps; this.t = this.n = 0; if (this.cool > 0) { this.cool--; return false; }
    if (fps < 54 && !this.held) {
      this.base ||= fps; this.good = 0; this.bad++; this.cool = 1;
      if (this.scale > 0.61) this.scale = Math.max(0.6, this.scale * Math.max(0.8, Math.sqrt(fps / 60))); else if (this.strain < 3) this.strain++;
      else if (fps < this.base * 1.08) { this.held = true; this.scale = 0.85; this.strain = 1; } // nothing helped: capped, or slow for some other reason
    } else if (fps > 58 && this.bad < 8) { this.good = (this.good || 0) + 1; if (this.good > 4) { this.good = 0; this.cool = 2; if (this.strain) this.strain--; else if (this.scale < 1) this.scale = Math.min(1, this.scale * 1.08); if (this.scale === 1 && !this.strain) this.base = 0; } }
    return Math.abs(old - this.scale) > 0.02 || st !== this.strain;
  }
}
