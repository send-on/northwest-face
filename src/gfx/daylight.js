import * as THREE from 'three';
import { U } from './common.js';
import { sunlight } from './sky.js';
const R = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const spot = (lat, dec, x, z, noon, city) => ({ sl: Math.sin(lat * R), cl: Math.cos(lat * R), sd: Math.sin(dec * R), cd: Math.cos(dec * R), X: [Math.sin(x * R), Math.cos(x * R)], Z: [Math.sin(z * R), Math.cos(z * R)], noon, city });
/** latitude, the sun's height that day, the compass bearing along the wall and straight out from it, and when it is noon by the sun */
const SPOTS = { dome: spot(37.746, 23.44, 233, 323, 13, 0), /* Half Dome, on the longest day of the year */ tower: spot(25.034, -23.05, 90, 180, 11.95, 1) /* Taipei, on the last day of the year */ };
let at = SPOTS.dome;
export const goTo = (id) => { at = SPOTS[id]; };
/** what the tower wears tonight: a colour for each day of the week in Taipei */
export const tonight = (d = new Date()) => [[0.55, 0.25, 1], [1, 0.12, 0.08], [1, 0.42, 0.06], [1, 0.78, 0.15], [0.15, 1, 0.35], [0.12, 0.42, 1], [0.32, 0.22, 1]][new Date(d.getTime() + 8 * 36e5).getUTCDay()];

/** Where the sun really is, by the clock on the wall there. */
export function sunAt(hour, out = new THREE.Vector3()) {
  const h = (hour - at.noon) * 15 * R, up = at.sl * at.sd + at.cl * at.cd * Math.cos(h), { X, Z } = at;
  const e = -at.cd * Math.sin(h), n = at.cl * at.sd - at.sl * at.cd * Math.cos(h);
  return out.set(e * X[0] + n * X[1], up, e * Z[0] + n * Z[1]);
}
const WX = ['cover', 'storm', 'haze', 'mist', 'wet'];

/** The clock, the weather and every lamp in the scene. */
export class Daylight {
  constructor() {
    this.hour = 6.2; this.speed = 0; this.cover = 0.32; this.storm = 0; this.haze = 1; this.mist = 0.7; this.wet = 0; for (const n of WX) this[n + 'T'] = this[n];
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.rim = new THREE.DirectionalLight(0xffffff, 0); this.fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 0); this.exposure = 1; this.close = 0; this.moon = new THREE.Vector3(0.45, 0.42, 0.62).normalize(); this.flash = 0;
  }
  set(p, now) { for (const n of WX) if (p[n] !== undefined) { this[n + 'T'] = p[n]; if (now) this[n] = p[n]; } if (p.hour !== undefined) this.hourT = p.hour; if (now && p.hour !== undefined) this.hour = p.hour; }
  update(dt) {
    const k = Math.min(1, dt * 0.35); for (const n of WX) this[n] += (this[n + 'T'] - this[n]) * k;
    if (this.hourT !== undefined && Math.abs(this.hourT - this.hour) > 1e-3) { let d = this.hourT - this.hour; if (d < -12) d += 24; this.hour += clamp(d, -dt * 1.1, dt * 1.1); } else { this.hourT = undefined; this.hour += dt * this.speed; }
    this.hour = (this.hour + 24) % 24; this.flash = Math.max(0, this.flash - dt * 3.2);
    const sun = sunAt(this.hour, U.uSunTrue.value), el = Math.asin(sun.y), night = ss(-0.07, -0.22, el); this.el = el; U.uNight.value = night;
    const over = 1 - this.storm * 0.35, sg = sunlight(Math.max(sun.y, -0.03), 1900), sh = sunlight(Math.max(sun.y, -0.045), 4500), low = ss(-0.03, 0.03, el), E = 21 * over;
    U.uSunHigh.value.set(...sh).multiplyScalar(ss(-0.075, -0.01, el) * over);
    if (el > -0.055) { U.uSunDir.value.copy(sun); if (sun.y < 0.022) { U.uSunDir.value.y = 0.022; U.uSunDir.value.normalize(); } U.uSunCol.value.set(sg[0] * E * low, sg[1] * E * low, sg[2] * E * low); }
    else { U.uSunDir.value.copy(this.moon); const m = ss(-0.09, -0.2, el) * 0.13 * over; U.uSunCol.value.set(0.62 * m, 0.76 * m, m); }
    const d = ss(-0.22, 0.55, el), tw = Math.exp(-(((el + 0.02) / 0.13) ** 2)), a = this.storm * 0.7;
    const am = [mix(0.0052, 0.62, d ** 1.6) + tw * 0.07, mix(0.0098, 1.0, d ** 1.6) + tw * 0.085, mix(0.0205, 1.72, d ** 1.6) + tw * 0.15];
    U.uAmb.value.set(mix(am[0], am[1] * 0.8, a), mix(am[1], am[1] * 0.85, a), mix(am[2], am[1], a));
    U.uHorizon.value.set(mix(0.012, 1.4, d ** 1.4) + tw * 0.55 + sg[0] * low * 0.8, mix(0.02, 1.7, d ** 1.4) + tw * 0.32 + sg[1] * low * 0.8, mix(0.034, 2.1, d ** 1.4) + tw * 0.3 + sg[2] * low * 0.8).multiplyScalar(0.5);
    U.uCover.value = this.cover; U.uStorm.value = this.storm; U.uHaze.value = this.haze; U.uMist.value = this.mist; U.uWet.value = this.wet; U.uFlash.value = this.flash;
    const L = this.sun, s = U.uSunCol.value; L.color.setRGB(s.x, s.y, s.z, THREE.LinearSRGBColorSpace); L.intensity = 1.3;
    // light thrown back up from the sunlit valley, and a cool lift from the open sky
    const g = Math.max(U.uSunDir.value.y, 0.04) * low * 0.05, H = this.fill; H.color.setRGB(U.uAmb.value.x * 0.16, U.uAmb.value.y * 0.16, U.uAmb.value.z * 0.17, THREE.LinearSRGBColorSpace); H.groundColor.setRGB(s.x * g + 0.01, s.y * g * 0.95 + 0.01, s.z * g * 0.8 + 0.01, THREE.LinearSRGBColorSpace); H.intensity = this.flash * 6; // the captured sky lights the shade; this lamp is only for lightning
    const rm = this.rim, h = U.uHorizon.value; rm.color.setRGB(h.x, h.y, h.z, THREE.LinearSRGBColorSpace);
    // The eye adapts: darker when we stand in the shade of the wall, brighter for the open valley.
    const lit = clamp(U.uSunDir.value.z * 1.6 + 0.25) * low, wide = mix(mix(0.62, 0.30, ss(-0.08, 0.12, el)), 0.17, ss(0.1, 0.8, el)), wall = mix(mix(1.5, 1.0, ss(-0.05, 0.2, el)), 0.54, ss(0.2, 1.0, el));
    this.exposure = mix(wide, mix(wall, wide * 1.08, lit), this.close); this.exposure = mix(this.exposure, 4.6, ss(-0.05, -0.2, el)) * (1 + this.storm * 0.35);
    U.uCity.value = at.city; U.uLit.value = at.city * ss(0.07, -0.07, el);
    if (at.city) { // a city never gets as dark as a valley: its own light fills the air, and the tower's lamps reach whoever is on it
      const l = U.uLit.value, c = U.uTowCol.value; this.exposure = Math.min(this.exposure * (1 + 0.55 * this.close * ss(0.42, 0.1, el) * (1 - l)), mix(2.4, 1.5, l)); U.uAmb.value.x += 0.030 * l; U.uAmb.value.y += 0.024 * l; U.uAmb.value.z += 0.026 * l; U.uHorizon.value.x += 0.10 * l; U.uHorizon.value.y += 0.065 * l; U.uHorizon.value.z += 0.055 * l;
      H.color.setRGB(mix(H.color.r, 0.55, l), mix(H.color.g, 0.5, l), mix(H.color.b, 0.62, l), THREE.LinearSRGBColorSpace); H.groundColor.setRGB(mix(H.groundColor.r, 1.0, l), mix(H.groundColor.g, 0.62, l), mix(H.groundColor.b, 0.36, l), THREE.LinearSRGBColorSpace); H.intensity += 0.5 * l; rm.color.setRGB(mix(rm.color.r, 0.9 * c.x + 0.35, l), mix(rm.color.g, 0.9 * c.y + 0.3, l), mix(rm.color.b, 0.9 * c.z + 0.3, l), THREE.LinearSRGBColorSpace); this.rimUp = 1 + 1.6 * l;
    } else this.rimUp = 1;
    U.uPool.value = 0.05 + this.storm * 0.12;
    this.stamp = Math.round(el * 90) + Math.round(this.storm * 6) * 1000 + Math.round(this.cover * 10) * 1e5;
  }
}
