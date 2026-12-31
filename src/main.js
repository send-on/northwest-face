import './fake.js';
import './net/backup.js'; // first: it also stands in for blocked storage
import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import { Game } from './game/game.js';
import { refresh } from './fresh.js';
const canvas = document.getElementById('c'), root = document.getElementById('ui'), oops = (t) => { root.innerHTML = '<div id="oops"></div>'; root.firstChild.append(...t); };
const line = (s) => Object.assign(document.createElement('p'), { textContent: s });
(async () => {
  if (location.search.includes('ui=')) return (await import('./game/uidemo.js')).demo(canvas, root); // every screen over a still picture, for checking layout without WebGL
  const test = document.createElement('canvas').getContext('webgl2'); if (!test || !test.getExtension('EXT_color_buffer_float') && !test.getExtension('EXT_color_buffer_half_float')) return oops([line('Breakfast, Lunch and Dinner needs a browser with WebGL 2.'), line('Try a current version of Chrome, Edge, Safari or Firefox.')]); test.getExtension('WEBGL_lose_context')?.loseContext();
  const again = () => { const b = Object.assign(document.createElement('button'), { textContent: 'Reload the game', className: 'go' }); b.style.cssText = 'margin-top:18px;padding:13px 24px;border-radius:10px'; b.onclick = () => location.reload(); return b; };
  let g; try { g = new Game(canvas, root); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); g.dead = true; try { if (!localStorage.getItem('nf.quality')) localStorage.setItem('nf.quality', 'performance'); } catch { /* full */ } // start lighter next time
    oops([line('The graphics driver stopped.'), again()]); }); if (location.search.includes('debug')) window.G = g; await g.load(); } catch (e) { console.error(e); if (await refresh()) return; /* an old page after an update: start over with the new one */ return oops([line('Something went wrong while loading. Check your connection and try again.'), again()]); } g.run(); window.ready = true; g.kept.start();
  // a tab left open across an update picks it up when you come back to it, but never in the middle of a climb
  let seen = 0; document.addEventListener('visibilitychange', () => { if (document.hidden || g.st !== 'title' || Date.now() - seen < 6e4) return; seen = Date.now(); refresh(); }); addEventListener('unhandledrejection', () => { if (g.st === 'title' || g.st === 'select') refresh(); });
})();
