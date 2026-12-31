/** Loads the survey data baked by tools/bake: heights of the Sierra around Half Dome, and the face itself seen square on. */
async function inflate(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
export async function loadPack(url, onProgress) {
  const res = await fetch(url); if (!res.ok) throw new Error('world data ' + res.status);
  const total = +res.headers.get('content-length') || 2505125; let buf;
  if (res.body?.getReader) { const rd = res.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress?.(Math.min(1, n / total)); } buf = new Uint8Array(n); n = 0; for (const p of parts) { buf.set(p, n); n += p.length; } }
  else buf = new Uint8Array(await res.arrayBuffer());
  const hl = new DataView(buf.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl))), at = 4 + hl, out = { y0: head.y0 };
  for (const e of head.levels) {
    const raw = await inflate(buf.subarray(at + e.off, at + e.off + e.len)), { w, h, q, base } = e, n = w * h, f = new Float32Array(n), v = new Int32Array(n);
    for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) { let d = raw[i] | (raw[n + i] << 8); d = (d >>> 1) ^ -(d & 1); if (j) d += v[i - w]; if (k) d += v[i - 1]; if (j && k) d -= v[i - w - 1]; d &= 0xffff; v[i] = d; f[i] = base + d * q; }
    out[e.name] = { ...e, data: f };
  }
  return out;
}
export async function loadImage(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return createImageBitmap(await r.blob()); }
