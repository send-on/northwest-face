// Friends on the screen: everyone's times, the invitation, and who is where while you climb. Mixed into the UI.
import * as THREE from 'three';
import { SECTIONS, route } from '../world/sections.js';
import { esc, share } from '../net/friends.js';
import { css } from '../climber/ghost.js';
const names = (L) => (L.length < 3 ? L.join(' and ') : L.length === 3 ? `${L[0]}, ${L[1]} and ${L[2]}` : `${L[0]}, ${L[1]} and ${L.length - 2} more`), KEPT = 'Only the nickname and your climbs are kept. There is no account and no password. Anyone with the link can join.';

export const PalsUI = {
  site() { return `${location.origin}${location.pathname}`; },
  /** the button on the title says who is in the lead of what, or what it is for */
  palsBtn() { const b = this.scr.querySelector('.fr i'), P = this.g.pals; if (b) b.textContent = !P?.f.on ? 'Race their ghosts' : P.crew.length ? `With ${P.crew.length > 1 ? `${P.crew.length} friends` : P.crew[0].n}` : 'Send your link'; },
  /** the times of this climb, part by part. A tap starts there */
  friends(note = '') {
    const g = this.g, P = g.pals, f = P.f, on = f.on, any = SECTIONS.some((s) => P.mine(s.id)); this.palNote = note;
    this.show(`<button class="back">Back</button><h2>Friends</h2><p class="lead">${note ? `<b>${esc(note)}</b> ` : ''}${on ? (P.crew.length ? `You climb with ${names(P.crew.map((c) => esc(c.n)))}. The fastest to each ledge wins.` : 'Nobody has joined yet. Send your link to a friend.') : `Send one link. Then your friends' best runs climb beside you as ghosts, on every part, even when they are asleep.${any ? '' : ' After your first climb, your own ghost does too.'}`}</p>
      <div class="row"><button class="go" data-k="invite">Invite</button>${f.me.nick ? '<button data-k="crew"></button>' : ''}</div>${on && f.off ? '<p class="lead">Your friends’ times can’t be reached right now. Your own are safe.</p>' : ''}<ol class="times">${SECTIONS.map((s, i) => { const L = P.list(s.id), at = L.findIndex((r) => r.me), show = [...new Set([L[0], at > 1 ? L[at - 1] : L[1], L[at]])].filter(Boolean); return `<li><button data-i="${i}"><b>${s.name}</b><span>${show.map((r) => `<em${r.me ? ' class="me"' : ''}>${r === L[0] && L.length > 1 ? '<i>1st</i> ' : ''}${esc(r.me ? 'You' : r.name)} ${this.clock(r.t)}</em>`).join('') || (on ? 'No times yet' : 'Not climbed yet')}</span></button></li>`; }).join('')}</ol>`, 'wall pals');
    const b = this.scr.querySelector('[data-k=crew]'); if (b) b.textContent = `${f.me.nick} and crew`; this.on('[data-k=invite]', () => this.invite()); this.on('[data-k=crew]', () => this.crewSheet()); this.on('[data-i]', (q) => { g.sec = +q.dataset.i; g.total = g.fresh(); g.choose(); }); this.on('.back', () => g.toTitle(true));
    if (on) { const s = this.scr.firstElementChild, T = P.T; P.table().then(() => { if (this.scr.firstElementChild !== s || P.T === T) return; const y = this.scr.scrollTop; this.friends(note); this.scr.scrollTop = y; }); }
  },
  /** asks for a name. why: invite, join or rename */
  askName(why, now = '', who = []) {
    const g = this.g, P = g.pals, f = P.f, join = why === 'join', out = () => (join ? ((this.crewIn = null), g.toTitle(true)) : this.friends());
    this.show(`<button class="back">Back</button><form autocomplete="off"><h2>${join ? 'Join the crew' : 'Your name'}</h2><p>${join ? `${who.length ? `${names(who.map(esc))} ${who.length > 1 ? 'climb' : 'climbs'} here.` : 'A friend invited you.'} You see each other’s times, and race each other’s ghosts.` : 'Your friends see it on your ghost and next to your times.'}</p><label class="nm">Nickname<input maxlength="14" placeholder="Type a nickname" enterkeyhint="done" autocapitalize="words" spellcheck="false" value="${esc(now)}"></label><button class="go">${join ? 'Join' : why === 'invite' ? 'Next' : 'Save'}</button><p class="fine">${KEPT}</p></form>`, 'maker pname');
    const i = this.scr.querySelector('input'); if (!this.touch()) i.focus(); this.on('.back', out); this.scr.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); if (!f.name(i.value)) { i.focus(); return; } i.blur(); if (why === 'invite') return this.invite(); if (join) { f.join(this.crewIn); this.crewIn = null; } this.friends(join ? 'You are in.' : ''); const s = this.scr.firstElementChild; await P.greet(why !== 'rename'); if (this.scr.firstElementChild === s) this.friends(join ? 'You are in.' : '');
    };
  },
  async invite() {
    const P = this.g.pals, f = P.f, was = f.on; if (!f.me.nick) return this.askName('invite', this.g.me?.name || ''); const p = share(`Race my ghost up ${route.name}:\n${f.link(this.site(), route.id === 'tower' ? '&climb=taipei' : '')}`, this.touch()), say = (n) => this.scr.classList.contains('pals') || this.scr.classList.contains('pname') ? this.friends(n) : 0; if (!was || !this.scr.classList.contains('pals')) say('');
    const r = await p; say(r === 'copied' ? 'Link copied. Paste it to a friend.' : r === null ? 'Your browser did not let me copy the link.' : ''); if (!was) { await P.greet(); say(this.palNote || ''); }
  },
  crewSheet(sure = '') {
    const g = this.g, P = g.pals, f = P.f, row = (a, b, k, t) => `<li><p><b>${a}</b><span>${b}</span></p><button data-k="${k}">${t}</button></li>`; this.show(`<button class="back">Back</button><h2>Your crew</h2><ol class="crew">${row(esc(f.me.nick), 'Your name', 'name', 'Change')}${f.on ? row('Leave the crew', 'They no longer see your times', 'leave', sure === 'leave' ? 'Tap again to leave' : 'Leave') : ''}${row('Delete my name and runs', 'From every game where you used it, for good', 'forget', sure === 'forget' ? 'Tap again to delete' : 'Delete')}</ol>`, 'wall pals2');
    this.on('.back', () => this.friends()); this.on('[data-k=name]', () => this.askName('rename', f.me.nick)); this.on('[data-k=leave]', () => { if (sure !== 'leave') return this.crewSheet('leave'); P.stop = true; for (const c of [...f.me.crews]) f.leave(c); P.forgetAll(); this.friends('You left the crew.'); }); this.on('[data-k=forget]', async (b) => { if (sure !== 'forget') return this.crewSheet('forget'); b.disabled = true; if (await P.forget()) { this.friends('Deleted. Your own times stay in this browser.'); } else { this.crewSheet(); this.scr.querySelector('h2').textContent = 'Could not reach the server'; } });
  },
  /** the link that brought somebody here */
  async meet() {
    const P = this.g.pals, f = P.f, q = new URLSearchParams(location.search), c = q.get('crew'); if (c) try { q.delete('crew'); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); } catch { /* the address keeps it, no harm */ } await f.id(); this.palsBtn();
    if (c && f.has(c) && f.me.nick) { if (this.g.st === 'title') this.friends(); } else if (c && /^[A-HJ-NP-Z2-9]{8}$/.test(c)) { this.crewIn = c; this.askName('join', f.me.nick || this.g.me?.name || ''); const v = await f.board('first', { want: 0, crews: [c] }), i = this.scr.querySelector('.pname input'); if (v?.crew?.length && i && this.crewIn === c) this.askName('join', i.value, v.crew.map((x) => x.n)); } else if (f.on) { await P.table(); this.palsBtn(); }
  },
  /** while you climb: one short line for each ghost */
  ghosts(L) { const u = this.$('#pals'); if (!L || !L.length) { if (L) { u.textContent = ''; this.pk = ''; this.$('#gtags').textContent = ''; this.tl = null; } return; } const say = (r) => (r.up ? 'at the ledge' : Math.abs(r.ft) < 1 ? 'level with you' : `${Math.abs(r.ft)} ft ${r.ft > 0 ? 'ahead' : 'behind'}`), k = L.map((r) => r.name + say(r)).join('|'); if (k === this.pk) return; this.pk = k; u.innerHTML = L.map((r) => `<li><i style="background:${css(r.tint)}"></i>${esc(r.name)} <span>${say(r)}</span></li>`).join(''); },
  /** a small name over each one in sight, unless it would sit on you */
  ghostTags(L, cam) {
    const T = this.$('#gtags'); if (!this.tl || this.tl.length !== L.length || L.some((r, i) => this.tl[i] !== r)) { this.tl = [...L]; T.innerHTML = L.map((r) => `<span style="color:${css(r.tint)}">${r.me ? 'Your best' : esc(r.name)}</span>`).join(''); this.to = []; } const v = (this.tv ||= new THREE.Vector3());
    L.forEach((r, i) => { const e = T.children[i], b = r.body; let k = 0; if (b && b.k > 0.15 && b.d > 0.55) { v.copy(b.hips); v.y += 0.6 * b.a.H; v.project(cam); if (v.z < 1 && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.9) k = Math.round(Math.min(1, b.k * 1.3) * Math.min(1, (b.d - 0.55) * 3) * 10) / 10; } if (k !== this.to[i]) { this.to[i] = k; e.style.opacity = k; } if (k) e.style.transform = `translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - v.y * 0.5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; });
  },
};
