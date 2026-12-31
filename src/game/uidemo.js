import { UI } from './ui.js';
import { CREW, OPEN } from '../climber/people.js';
import { SECTIONS } from '../world/sections.js';
import { TEACH, COACH, TECH, WHY } from './words.js';
/** ?ui=title | select | hud | card | pause | fell | summit | wall | settings, with &touch for the phone layout */
export function demo(canvas, root) {
  const q = new URLSearchParams(location.search), k = q.get('ui'), no = () => {}, ui = new UI(root, { act: no }); canvas.style.cssText += ';background:url(/og.jpg) center/cover'; if (q.has('touch')) document.documentElement.classList.add('touch'); document.getElementById('load').remove(); const s = SECTIONS[+q.get('sec') || 0]; ui.mode(!q.has('expert'));
  ({
    maker: () => ui.maker({ name: q.get('name') || '', body: 'f2', H: 1.7, hair: 'bob' }, no, no, no),
    title: () => ui.title({ open: OPEN, saved: q.has('saved') && { name: CREW[0]?.name || 'Robin', sec: 3 }, go: no, cont: no, wall: no, about: no }), select: () => ui.select(CREW, CREW[0].id, no, no, no), wall: () => ui.wall(3, no, no), settings: () => ui.settings({ quality: 'auto', now: 'Performance', fps: 0, easy: 0, guided: 1, simple: q.has('expert') ? 0 : 1, sound: 'on' }, no, no), pause: () => ui.pause({}), fell: () => ui.fell(WHY.swing, 2, {}), summit: () => ui.summit(CREW[0]?.name || 'Robin', { time: 843, moves: 512, solid: 401, falls: 2, relics: 6, tech: { 'hand jam': 88, layback: 61, bridge: 40, flag: 9, 'drop knee': 12, 'fist jam': 31 } }, {}),
    card: () => { ui.card(s); ui.skip(true); }, play: () => { const k = q.get('say') || 'tap', p = +(q.get('p') || 1); ui.setHud(true); ui.place(s); ui.hudUpdate({ sec: 0, left: 52, power: p, canRest: p < 0.7, resting: k === 'fill', point: k === 'bar' }); ui.coach(TEACH[k], 1e9); ui.finger(k === 'rest' ? { el: ui.$('#brest') } : { x: innerWidth * 0.5, y: innerHeight * 0.36 }); }, hud: () => { ui.setHud(true); ui.place(s); ui.hudUpdate({ L: 62, R: 81, slipL: false, slipR: false, calm: 0.7, ft: 1214, sec: +q.get('sec') || 0, f: 0.4, flag: null, knee: null, rest: null, tip: 'flag', stick: q.has('touch') ? { x: innerWidth * 0.2, y: innerHeight * 0.8, dx: 0.4, dy: -0.6 } : null }); ui.target({ x: innerWidth * 0.55, y: innerHeight * 0.36 }, 'Finger lock', 'R', 'you would swing'); ui.coach(COACH.flag, 1e9); ui.note('finger lock', TECH['finger lock'], '', 1e9); },
  })[k]?.(); if (q.has('fps')) ui.fps('58 FPS, 17.2 ms, slowest 24 ms', 'Performance, 1012 x 2190');
}
