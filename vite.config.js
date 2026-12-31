import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync } from 'node:fs';
// Link previews need absolute addresses: each edition's own, which keeps working whatever other names point at it.
const host = process.env.VERCEL ? (process.env.VITE_EDITION === 'open' ? 'breakfast-lunch-and-dinner-solo.vercel.app' : 'breakfast-lunch-and-dinner.vercel.app') : 'localhost:4173';
// World and climber files carry a fingerprint of their contents in their names, so a browser can never pair an old one with new code.
const print = Object.fromEntries(readdirSync('public/world').map((f) => [f, f.replace(/(\.\w+)$/, `.${createHash('sha256').update(readFileSync(`public/world/${f}`)).digest('hex').slice(0, 10)}$1`)]));
let build = false, dir = 'dist';
export default defineConfig(({ command }) => ({
  base: '/', build: { target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 }, worker: { format: 'es' }, define: { __WORLD__: JSON.stringify(command === 'build' ? print : {}) },
  plugins: [{ name: 'site-host', configResolved(c) { build = c.command === 'build'; dir = c.build.outDir; }, transformIndexHtml: (h) => h.replaceAll('SITE_HOST', host), closeBundle() { if (!build) return; for (const [a, b] of Object.entries(print)) renameSync(`${dir}/world/${a}`, `${dir}/world/${b}`); } }],
}));
