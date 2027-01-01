import { clamp, lerp, smooth } from '../core/util.js';
import { BIAS, SEA } from './weather.js';
import { term } from './terms.js';

/** 现在几点。测试时可在网址后加 ?now=2026-12-31T23:59 */
let off = 0; export const setNow = s => { const t = new Date(s) - Date.now(); if (isFinite(t)) off = t; };
export const now = () => new Date(Date.now() + off);
/** 今天的月亮走到一月里的哪里：0 朔，0.5 望 */
export const moonAge = () => { const a = (+now() / 864e5 - 10962.76) / 29.530588; return a - Math.floor(a); };
const lunar = d => { try { const p = new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric', day: 'numeric' }).formatToParts(d), g = k => p.find(q => q.type === k)?.value || ''; const m = g('month'); return /^\d+$/.test(m) ? [+m, +g('day')] : [0, 0]; } catch { return [0, 0]; } };

/** 春节那天（浏览器自带的农历偶尔差一天，这几年直接记下来） */
const CNY = { 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23], 2032: [2, 11], 2033: [1, 31], 2034: [2, 19], 2035: [2, 8], 2036: [1, 28] };
const spring = d => { const c = CNY[d.getFullYear()]; if (c) return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), c[0] - 1, c[1])) / 864e5); const [m, q] = lunar(d), [m2, q2] = lunar(new Date(+d + 864e5)); return m === 1 ? q - 1 : m2 === 1 && q2 === 1 ? -1 : 99; };

/** 几点钟，河上哪一段最像此刻：[钟点, 河上的位置] */
const HOURS = [[5, 8], [8, 120], [11, 300], [14, 500], [16.5, 690], [19, 1120], [21, 1300], [23, 1360], [1, 2170]];

/** 历书：开船的地方跟着钟点走，几个日子里河上会有些不同。都不提示 */
export class Almanac {
  constructor() { this.show = 0; this.t = 0; this.rung = false; this.look(); }
  look() {
    const d = now(), m = d.getMonth() + 1, q = d.getDate(), [lm, ld] = lunar(d), sp = spring(d);
    this.eve = m === 12 && q === 31 || sp === -1; this.first = m === 1 && q === 1 || sp === 0;
    this.year = this.eve || this.first || sp >= 0 && sp <= 2 || sp === 14; // 跨年、除夕、春节、元宵：灯多，烟花多
    const T = term(+d); this.q = T[2]; this.name = T; Object.assign(BIAS, { rain: 1, snow: 1, mist: 1, light: 0 }, T[2]);
    this.moon = lm === 8 && ld >= 14 && ld <= 16; this.solstice = m === 12 && q >= 21 && q <= 22; this.star = lm === 7 && ld === 7;
    // 零点：天暗下来，放四分钟烟花
    const sec = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); this.show = this.first && sec < 240 ? smooth(0, 10, sec + 4) * smooth(240, 215, sec) : 0;
    const chime = this.first && sec < 20; if (!chime) this.rung = false; return chime;
  }
  start() { const d = now(), h = d.getHours() + d.getMinutes() / 60; let b = null; for (const [q, s] of HOURS) if (q !== 1 && h >= q) b = s; return b ?? (h >= 1 ? 2170 : 1360); }
  update(dt, g) { g.env.full = this.moon; this.hour = g.env.hour; this.t -= dt; if (this.t > 0) return; this.t = 1; if (this.look() && !this.rung && g.mode === 'play') { this.rung = true; [0, 5, 10].forEach((t, i) => g.wait(t + 0.01).then(() => g.audio.bell(0.5 - i * 0.1)).catch(() => {})); } }
  /** 改一改当下的天色 */
  env(c) {
    const q = this.q, own = 1 - SEA.sum; if (q.fly != null) c.fly *= lerp(1, q.fly, own); if (q.frost) c.frost = Math.max(c.frost, own * q.frost * smooth(10, 7.5, this.hour ?? 12)); /* 霜降后，清早草上一层薄霜，日头高了就化 */
    if (this.solstice && own > 0.5) { c.snow = Math.max(c.snow, 0.5); c.flake = Math.max(c.flake, 0.7); c.rain = 0; c.petal *= 0.3; c.fly = 0; }
    if (this.moon) { c.moonSize *= 1 + 0.4 * clamp(c.night); c.stars *= 0.8; c.cloud *= 0.6; }
  }
}
