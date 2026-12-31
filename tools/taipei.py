# Heights of the Taipei basin around the tower, from Terrain Tiles on AWS (public domain sources), packed small.
# x runs east, z runs south, metres from the tower at 25.03361 N, 121.56472 E. Two squares: 15 km fine, 90 km coarse.
import numpy as np, subprocess, os, math, zlib, struct, sys
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
D = '/home/claude/dem/'; LAT, LON = 25.03361, 121.56472; KX = 111320 * math.cos(math.radians(LAT)); KY = 110780
def tile(q):
    z, x, y = q; f = f'{D}t{z}_{x}_{y}.png'
    if not os.path.exists(f): subprocess.run(['curl', '-sSf', '--retry', '3', '-o', f, f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], check=True)
    a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32); return q, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def grid(size, n, z):
    c = (np.arange(n) / (n - 1) - .5) * size; X, Z = np.meshgrid(c, c); lon = LON + X / KX; lat = np.radians(LAT - Z / KY); N = 2 ** z * 256
    mx = (lon + 180) / 360 * N; my = (1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * N; x0, x1, y0, y1 = int(mx.min() // 256), int(mx.max() // 256), int(my.min() // 256), int(my.max() // 256)
    W = np.zeros(((y1 - y0 + 1) * 256 + 1, (x1 - x0 + 1) * 256 + 1), np.float32)
    with ThreadPoolExecutor(8) as ex:
        for (_, x, y), a in ex.map(tile, [(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]): W[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a
    step = size / (n - 1) / (40075016 * math.cos(math.radians(LAT)) / N); k = max(1, int(step)); 
    if k > 1: # average over each cell first
        P = np.pad(W, k // 2, mode='edge'); cs = P.cumsum(0).cumsum(1); cs = np.pad(cs, ((1, 0), (1, 0))); W = ((cs[k:, k:] - cs[:-k, k:] - cs[k:, :-k] + cs[:-k, :-k]) / k ** 2)[:W.shape[0], :W.shape[1]]
    u, v = mx - x0 * 256 - .5, my - y0 * 256 - .5; i, j = np.clip(u.astype(int), 0, W.shape[1] - 2), np.clip(v.astype(int), 0, W.shape[0] - 2); a, b = u - i, v - j
    return (W[j, i] * (1 - a) + W[j, i + 1] * a) * (1 - b) + (W[j + 1, i] * (1 - a) + W[j + 1, i + 1] * a) * b
out = b''
for size, n, z in ((15000, 280, 13), (90000, 256, 10)):
    h = grid(size, n, z); print(size, 'min', h.min(), 'max', h.max(), 'centre', h[n // 2, n // 2]); q = np.round(np.clip(h, 0, 4000) / 2).astype(np.int32)
    d = q.copy(); d[:, 1:] -= q[:, :-1]; d[1:, :] -= q[:-1, :]; d[1:, 1:] += q[:-1, :-1]; d = ((d << 1) ^ (d >> 31)).astype(np.uint16); b = d.tobytes(); b = b[0::2] + b[1::2]
    c = zlib.compressobj(9, zlib.DEFLATED, -15); p = c.compress(b) + c.flush(); out += struct.pack('<IHHI', len(p), n, 2, size) + p; print('packed', len(p))
open('public/world/taipei.bin', 'wb').write(out); print(len(out))
