import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/util.js';
import { band } from '../world/river.js';
import { HOLD } from './env.js';

const R = Math.random, rr = (a, b) => a + (b - a) * R();
const P = o => { for (const k in o) if (typeof o[k] === 'string') o[k] = new THREE.Color(o[k]); return o; };
/* 每种天气各有白天、夜里两副颜色；晨昏在两者之间，并留住自己的霞色 */
const LOOK = {
  over: [P({ top: '#8296b0', mid: '#b6c4cc', low: '#dcdfd8', light: '#dcdedb', amb: '#a2aebc', cloudCol: '#c6cdd2' }), P({ top: '#121a36', mid: '#2b3b60', low: '#66708e', light: '#8e9ec8', amb: '#4a5a88', cloudCol: '#5c6684' })],
  rain: [P({ top: '#647a8a', mid: '#8fa3a8', low: '#bcc8c2', light: '#bccaca', amb: '#8598a4', cloudCol: '#92a0a8', deep: '#28444a', shallow: '#5c8078' }), P({ top: '#152036', mid: '#30425c', low: '#64728a', light: '#8c9cc0', amb: '#4c5e84', cloudCol: '#56627c', deep: '#0f1e2c', shallow: '#2a4854' })],
  snow: [P({ top: '#a9b7c6', mid: '#d2d9df', low: '#ebeae5', light: '#dfe4ec', amb: '#a8b3c2', cloudCol: '#d4d9de', deep: '#566874', shallow: '#90a0a8' }), P({ top: '#1c2848', mid: '#40527a', low: '#8894b0', light: '#b2c0e0', amb: '#667aa4', cloudCol: '#78849f', deep: '#14233a', shallow: '#3c5870' })],
  mist: [P({ mid: '#cdd6da', low: '#e9e6dc', cloudCol: '#dfe2e0' }), P({ mid: '#33456c', low: '#7482a2', cloudCol: '#66718e' })],
};
const KEEP = { top: 0.82, mid: 0.72, low: 0.6, light: 0.7, amb: 0.65, cloudCol: 0.8, deep: 0.55, shallow: 0.55 };
/** 哪里合适：荷塘和桃柳不落雪，雪岭不落雨，星湖难得有雨 */
const FIT = {
  rain: s => 1 - band(s, 1700, 2130, 50), snow: s => Math.max(0.55 * band(s, 470, 630, 30), band(s, 1110, 2230, 60)), over: () => 1, mist: () => 1,
};
/* 各处偏爱什么：[晴, 云, 雨, 雪, 雾] */
const LIKE = s => s < 440 ? [4, 1.5, 2.2, 0, 1.6] : s < 640 ? [3, 1, 2.6, 0.8, 2] : s < 780 ? [4, 2, 1.6, 0, 1] : s < 1040 ? [2, 1, 4.5, 0, 1.2] : s < 1310 ? [4, 1.5, 1.4, 1, 1.4] : s < 1520 ? [3, 0.8, 2.6, 2.4, 0.8] : s < 1720 ? [3.5, 1.2, 1.4, 1.8, 2] : s < 2080 ? [3, 1, 0, 5, 1] : s < 2340 ? [6, 0.6, 0.3, 1, 0.8] : [3, 1, 1, 0, 3];
const BLUE = ['#6c8ccc', '#bcd0ff', '#3f5fa4'].map(c => new THREE.Color(c));
/* 无云无雾的深夜：头顶深蓝，往天边慢慢亮成青蓝 */
const CLEAR = ['#051a44', '#154180', '#4c74ac', '#3e62a4'].map(c => new THREE.Color(c));
const KIND = ['', 'over', 'rain', 'snow', 'mist'];
/** 时令：历书按节气改这几个数 */
export const BIAS = { rain: 1, snow: 1, mist: 1, light: 0 };
const roll = (s, last) => { const w = LIKE(s).map((v, i) => (i && KIND[i] === last ? v * 0.25 : v) * (BIAS[KIND[i]] ?? 1)); let q = R() * w.reduce((a, b) => a + b); for (let i = 0; i < w.length; i++) if ((q -= w[i]) < 0) return KIND[i]; return ''; };

/** 天气一阵一阵地来：云先起，雨雪后到；雨雪先歇，云再散。每一步都要半分多钟 */
export class Weather {
  constructor() { this.v = { over: 0, rain: 0, snow: 0, mist: 0 }; this.acc = 0; this.wet = 0; this.bow = 0; this.pre = 0; this.gap = 90; this.steam = 0; this.sp = null; this.last = ''; }
  natural(s) { const v = this.v; v.over = v.rain = v.snow = v.mist = 0; this.acc = this.wet = this.bow = this.pre = 0; this.sp = null; this.last = ''; this.gap = rr(50, 120); const k = s >= 790 && s < 960 ? 'rain' : s >= 1740 && s < 1930 ? 'snow' : ''; if (k) { this.start(k); this.sp.t = 70; this.sp.d = rr(190, 250); this.tick(0, s); if (k === 'rain') this.wet = 0.8; } }
  start(k) { this.last = k; this.sp = { k, t: 0, d: k === 'mist' || k === 'over' ? rr(110, 190) : rr(130, 220), a: k === 'rain' ? (R() < (BIAS.light ? 0.85 : 0.45) ? rr(0.25, 0.45) : rr(0.6, 0.95)) : rr(0.65, 1), bow: R() < 0.6, sun: k === 'rain' && R() < 0.3, far: k === 'rain' && R() < 0.6 ? (R() < 0.5 ? -1 : 1) * rr(0.15, 0.5) : null }; if (this.sp.sun) { this.sp.a = rr(0.28, 0.42); this.sp.bow = true; this.sp.d = rr(90, 130); } }
  tick(dt, s, env) {
    const v = this.v; let q = this.sp; if (HOLD.w != null) { const k = HOLD.w; v.over = k && k !== 'mist' && k !== 'fair' ? 1 : 0; v.rain = k === 'rain' ? 0.85 : 0; v.snow = k === 'snow' ? 1 : 0; v.mist = k === 'mist' ? 1 : 0; this.acc = k === 'snow' || k === 'clear' ? 1 : 0; this.wet = k === 'rain' || k === 'sun' || k === 'after' ? 1 : 0; if (k === 'clear' || k === 'after') v.over = 0; if (k === 'sun') { v.over = 0.3; v.rain = 0.4; } if (k === 'far') v.over = 0.5; this.sunny = k === 'sun' ? 1 : 0; this.bow = k === 'sun' || k === 'after' ? 0.8 : 0; this.steam = k === 'after' ? 1 : 0; this.cur = k === 'far' ? [0.9, 0.25, 0.3] : null; return; }
    if (!q) { v.over = v.rain = v.snow = v.mist = this.pre = 0; if ((this.gap -= dt) < 0) { const k = roll((s + 90) % 2400, this.last); if (k) { this.start(k); q = this.sp; } else { this.last = ''; this.gap = rr(60, 130); } } }
    if (q) {
      q.t += dt; const { t, d, k, a } = q, open = smooth(0, 42, t) * smooth(0, 45, d - t), fall = smooth(30, 66, t) * smooth(22, 58, d - t); v.over = k === 'mist' ? 0 : open * (k === 'over' ? 0.85 * a : q.sun ? 0.3 : 1); this.sunny = q.sun ? 1 : 0; /* 雨幕从天边过来：先窄后宽，到了跟前就化进雨里 */ this.cur = q.far != null && !q.sun ? [0.9 * smooth(4, 24, t) * smooth(62, 40, t), q.far * (1 - 0.5 * smooth(10, 50, t)), 0.2 + 0.5 * smooth(10, 55, t)] : null; v.rain = k === 'rain' ? fall * a : 0; v.snow = k === 'snow' ? fall * a : 0; v.mist = k === 'mist' ? open * a : 0; this.pre = k === 'rain' ? smooth(8, 26, t) * smooth(52, 40, t) : 0;
      if (t >= d) { this.sp = null; this.gap = rr(70, 190); this.after = k === 'rain' && q.bow ? 1 : 0; }
    }
    const sn = v.snow * FIT.snow(s), rn = v.rain * FIT.rain(s); this.acc = clamp(this.acc + dt * (sn > 0.05 ? sn / 75 : -1 / 110)); this.wet = clamp(this.wet + dt * (rn > 0.05 ? rn / 14 : -1 / 80)); /* 云气等雨小了才起，两三分钟才散 */ this.soaked = Math.max(rn > 0.3 ? 1 : 0, (this.soaked || 0) - dt / 150); this.steam += clamp((rn < 0.2 ? smooth(0, 0.5, this.soaked) : 0) - this.steam, -dt / 25, dt / 25);
    const sun = env ? smooth(0.25, 0.05, env.cur.night) : 0, on = q?.k === 'rain' && q.bow && q.t > q.d - 34 || this.after && this.gap > 0 && (this.aft = (this.aft || 0) + dt) < 45; if (!on) { this.after = 0; this.aft = 0; } this.bow = clamp(this.bow + dt * (on && sun > 0.5 ? 1 / 14 : -1 / 18));
  }
  paint(c, s) {
    const kd = HOLD.w ?? this.sp?.k, wetKind = kd === 'rain' || kd === 'snow', v = this.v, N = clamp(c.night), rain = v.rain * FIT.rain(s), snow = v.snow * FIT.snow(s), over = Math.max(v.over * (this.sunny ? 0.6 : wetKind ? Math.max(0.7, rain, snow) : 1), 0), wash = (L, k) => { if (k < 0.002) return; for (const n in KEEP) { const a = L[0][n]; if (a) c[n].lerp((this._c ??= new THREE.Color()).lerpColors(a, L[1][n], N), k * KEEP[n]); } };
    const wr = clamp(rain * 1.6) * (this.sunny ? 0.25 : 1), ws = clamp(snow * 1.4); wash(LOOK.over, over * (1 - Math.max(wr, ws))); wash(LOOK.rain, wr); wash(LOOK.snow, ws); wash(LOOK.mist, v.mist * 0.75);
    const g = Math.max(over, v.mist * 0.6); c.stars *= 1 - 0.95 * g; c.galaxy *= 1 - g; c.aurora *= 1 - g; c.moonA *= (1 - lerp(0.3, 0.72, Math.max(rain, snow)) * over) * (1 - 0.7 * Math.max(rain, snow * 0.6)) * (1 - 0.3 * v.mist); c.glow *= 1 - 0.55 * g; c.ray *= 1 - 0.9 * over; c.shadow = lerp(c.shadow, 0.42, over); c.glit *= 1 - 0.85 * over; c.cloud = lerp(c.cloud, 0.95, over); c.fog += 0.0014 * rain + 0.0018 * snow + 0.0075 * v.mist; c.mist = lerp(c.mist, 0.96, Math.max(v.mist, 0.5 * rain, 0.6 * snow)); c.mistH += 3 * v.mist; c.fogP = Math.max(0.55 + 0.3 * Math.max(rain, snow), 0.95 * v.mist); c.fogN = 16 * v.mist + 10 * rain; c.hill = Math.max(c.hill, 0.86 * smooth(0, 0.5, rain), 0.7 * snow, 0.8 * v.mist); c.wind *= 1 + 0.6 * rain - 0.15 * snow; c.wave *= 1 - 0.35 * v.mist; c.mirror *= 1 - 0.6 * rain;
    { const veil = (wetKind ? 0.6 : 1) * v.over * N * (1 - Math.max(wr, ws)); c.halo = veil * c.moonA * 1.6; c.steam = 0.9 * this.steam * FIT.rain(s); const q = this.cur; c.curt = q ? q[0] * FIT.rain(s) : 0; if (q) { c.curtAz = q[1]; c.curtW = q[2]; } }
    if (this.sunny) { /* 太阳雨：天是亮的，雨丝带着金 */ c.glow = Math.max(c.glow, 0.7 * (1 - N)); c.wet = 1; }
    { /* 雪停后的晴夜：雪地泛着淡淡的蓝光 */ const k = clamp(c.snow * 1.4 + this.acc * FIT.snow(s)) * N * (1 - clamp(over + snow + v.mist)); if (k > 0.01) { c.amb.lerp(BLUE[0], 0.55 * k); c.light.lerp(BLUE[1], 0.5 * k); c.mid.lerp(BLUE[2], 0.35 * k);  c.stars *= 1 + 0.35 * k; c.sat = lerp(c.sat, 1.08, k); c.mist *= 1 - 0.3 * k; } }
    { const k = smooth(0.78, 1, N) * (1 - clamp(1.5 * (over + rain + snow) + 1.6 * v.mist)); if (k > 0.002) { c.top.lerp(CLEAR[0], 0.8 * k); c.mid.lerp(CLEAR[1], 0.72 * k); c.low.lerp(CLEAR[2], 0.66 * k); c.cloudCol.lerp(CLEAR[3], 0.5 * k); c.midH = lerp(c.midH, 0.24, 0.7 * k); c.hill *= 1 - 0.45 * k; c.mist *= 1 - 0.4 * k; c.fog *= 1 - 0.22 * k; c.cloud *= 1 - 0.35 * k; c.glow *= 1 - 0.4 * k; c.sat = lerp(c.sat, Math.max(c.sat, 1.1), k); } }
    c.rain = rain; c.wet = Math.max(rain, this.wet); c.flake = Math.max(c.flake, snow); c.snow = Math.max(c.snow, 0.62 * smooth(0, 1, this.acc) * FIT.snow(s)); c.frost = Math.max(c.frost, 0.5 * this.acc * FIT.snow(s)); c.petal *= 1 - 0.5 * rain; c.fly *= (1 - clamp(rain * 2)) * (1 - clamp(c.snow * 3)); c.rainbow = Math.max(0, this.bow) * (1 - N) * (1 - clamp(c.snow * 3)); c.sat = lerp(c.sat, Math.min(c.sat, 1), 0.6 * snow);
  }
}
