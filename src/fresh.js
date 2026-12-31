/** The address of a world file, with the fingerprint this build knows it by. */
const names = typeof __WORLD__ === 'undefined' ? {} : __WORLD__;
export const world = (f) => '/world/' + (names[f] || f);

const KEY = 'nf.fresh', mine = () => document.querySelector('script[type=module][src]')?.getAttribute('src') || '';
/** The page's main script as the site serves it right now, or '' when that can't be told. */
async function live() { try { const r = await fetch(location.pathname, { cache: 'no-store' }); return r.ok ? /<script[^>]+type="module"[^>]+src="([^"]+)"/.exec(await r.text())?.[1] || '' : ''; } catch { return ''; } }
/** Reloads if a newer build is out. Once per build and tab, so it can never go round in circles. */
export async function refresh() {
  const now = await live(); if (!now || !mine() || now === mine()) return false;
  try { if (sessionStorage.getItem(KEY) === now) return false; sessionStorage.setItem(KEY, now); } catch { return false; }
  location.reload(); return true;
}
