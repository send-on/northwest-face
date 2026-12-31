import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import { Game } from './game/game.js';
const canvas = document.getElementById('c'), root = document.getElementById('ui'), oops = (t) => { root.innerHTML = '<div id="oops"></div>'; root.firstChild.append(...t); };
const line = (s) => Object.assign(document.createElement('p'), { textContent: s });
(async () => {
  if (location.search.includes('ui=')) return (await import('./game/uidemo.js')).demo(canvas, root); // every screen over a still picture, for checking layout without WebGL
  const test = document.createElement('canvas').getContext('webgl2'); if (!test || !test.getExtension('EXT_color_buffer_float') && !test.getExtension('EXT_color_buffer_half_float')) return oops([line('Breakfast, Lunch and Dinner needs a browser with WebGL 2.'), line('Try a current version of Chrome, Edge, Safari or Firefox.')]); test.getExtension('WEBGL_lose_context')?.loseContext();
  const again = () => { const b = Object.assign(document.createElement('button'), { textContent: 'Reload the game', className: 'go' }); b.style.cssText = 'margin-top:18px;padding:13px 24px;border-radius:10px'; b.onclick = () => location.reload(); return b; };
  let g; try { g = new Game(canvas, root); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); g.dead = true; if (!localStorage.getItem('nf.quality')) localStorage.setItem('nf.quality', 'performance'); // start lighter next time
    oops([line('The graphics driver stopped.'), again()]); }); if (location.search.includes('debug')) window.G = g; await g.load(); } catch (e) { console.error(e); return oops([line('Something went wrong while loading. Check your connection and try again.'), again()]); } g.run(); window.ready = true;
})();
