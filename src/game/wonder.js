import * as THREE from 'three';
import { V3, C, clamp, damp, lerp, smooth, TAU, rng, GeoBuilder, prim, mat } from '../core/util.js';
import { solidMaterial, G } from '../core/glsl.js';
import { Alp } from '../world/alp.js';
import { L, sOf, band, cx, hw, land, BRIDGE } from '../world/river.js';

const R = Math.random, rr = (a, b) => a + (b - a) * R();
/** 河上走着的时候，别处也在发生的事：船上落了什么、远处有谁、这一圈的那一件奇景 */
/* 夜里在对岸提灯赶路的人：[从, 到, 哪边, 离水多远] */
const ROAD = [[262, 318, 1, 24], [1146, 1204, -1, 26], [1850, 1900, -1, 25], [2150, 2205, 1, 24]];
/* 山脚一户人家：入夜时那扇窗才亮，亮的先后不一 */
const HUT = [[402, -1, 40, 0.34], [770, 1, 42, 0.42], [1236, 1, 44, 0.3], [1690, -1, 42, 0.38], [2086, 1, 40, 0.46]];

export class Wonder {
  constructor(g) {
    this.g = g; this.smoke = []; this.alp = new Alp(g.scene); g.engine.hideInShadow.push(this.alp.g); this.w = null; this.oarT = 9; this.hut = HUT.map(() => 0);
    /* 船篷和舱板上的落花、红叶。一片一片排好，落一片多画一片，不另算 */
    const litter = (cols, seed, n, leaf) => { const b = new GeoBuilder(), r = rng(seed); for (let i = 0; i < n; i++) { const roof = r() < 0.72, a = r.range(0.45, 2.7), z = roof ? r.range(-0.8, 1.5) : r() < 0.5 ? r.range(-2.5, -1.3) : r.range(2.0, 2.7), c = C(r.pick(cols)), put = (k, s) => b.add(prim.sphere(5, 3), roof ? mat(Math.cos(a) * 1.035 + (k ? 0.03 : 0), 0.37 + Math.sin(a) * 1.365, z + k * 0.045, 0, r() * 6, a - 1.57, s[0], 0.006, s[1]) : mat(r.range(-0.42, 0.42), 0.1, z, 0, r() * 6, 0, s[0], 0.006, s[1]), c, { stroke: 0, snow: 0 }); put(0, leaf ? [0.06, 0.034] : [0.042, 0.03]); if (leaf) put(1, [0.034, 0.05]); } const m = new THREE.Mesh(b.build(), solidMaterial()); m.renderOrder = 2; m.visible = false; g.boat.tilt.add(m); return { m, n, N: m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count, k: 0 }; };
    this.petal = litter(['#ffc4d2', '#ffe6ea', '#f8a4bc'], 21, 46, false); this.leaf = litter(['#c8401c', '#e07a28', '#a83018', '#e0a038'], 22, 34, true);
  }
  reset() { this.w = null; this.ps = null; this.snap = true; G.uSync.value = 0; }
  /** 走过桃溪落花，走过枫山换成红叶；一路上又被风一片片带走 */
  trace(dt, s, c) {
    const A = this.g.life.gA || 0, set = (q, to) => { q.k = this.snap ? to : q.k + clamp(to - q.k, -dt * (0.012 + 0.05 * A), dt * 0.03); const n = Math.round(q.k * q.n); q.m.visible = n > 0; if (n !== q.c) { q.c = n; q.m.geometry.setDrawRange(0, Math.round(n / q.n * q.N / 3) * 3); } };
    const cold = clamp(c.snow * 2); set(this.petal, smooth(110, 420, s) * smooth(860, 540, s) * (1 - cold)); set(this.leaf, smooth(1550, 1735, s) * smooth(2010, 1800, s) * (1 - 0.6 * cold)); this.snap = false;
  }
  /** 篷上的雪自己记着：离了雪岭还留一会儿，到星湖才化完 */
  roof(s, c) { return Math.max(c.snow, 0.72 * smooth(1830, 1930, s) * smooth(2330, 2060, s)); }
  far(dt, t, s, c) {
    const g = this.g, b = g.boat.pos, N = c.night, fog = clamp((c.fog - 0.008) * 60); this.smoke.length = 0;
    if (N > 0.45) for (const [a, e, sd, off] of ROAD) { const d = ((a - s) % L + L) % L; if (d > 150 && d < L - 70) continue; const Q = (e - a) / 0.62, u = (t + a) % (Q * 2), k = u < Q ? u / Q : 2 - u / Q, S = a + (e - a) * k, z = b.z - (((S - s) % L + L + L / 2) % L - L / 2), x = cx(z) + sd * (hw(z) + off + 2 * Math.sin(S * 0.13)), y = Math.max(0.6, land(x, z)) + 0.95 + 0.05 * Math.sin(t * 4.7), K = smooth(0.45, 0.7, N) * smooth(0, 0.04, k) * smooth(1, 0.96, k) * (1 - 0.5 * clamp(c.rain)); g.aura.push([x + 0.12 * Math.sin(t * 2.35), y, z, 0.5, '#ffc070', 0.9 * K], [x, y, z, 2.6, '#ff9a48', 0.2 * K]); }
    HUT.forEach(([S, sd, off, at], i) => { const d = ((S - s) % L + L) % L; if (d > 170 && d < L - 50) { this.hut[i] = N > at ? 1 : 0; return; } this.hut[i] = damp(this.hut[i], N > at ? 1 : 0, 0.7, dt); const z = b.z - ((d + L / 2) % L - L / 2), x = cx(z) + sd * (hw(z) + off), y = Math.max(1, land(x, z)) + 1.5, k = this.hut[i] * smooth(170, 130, d > L / 2 ? 0 : d); if (k > 0.02) g.aura.push([x, y, z, 0.75, '#ffb860', 0.8 * k], [x, y, z, 3.2, '#ff9040', 0.13 * k]); const dusk = smooth(0.08, 0.3, N) * (1 - clamp(c.rain * 2)); if (dusk > 0.3) this.smoke.push({ x, y: y + 1.2, z, thin: 1 }); });
    /* 雾里有人在摇橹，看不见船 */ this.oarT -= dt; if (this.oarT < 0) { if (!this.rs) { this.rs = 5 + R() * 4 | 0; this.pn = rr(-0.7, 0.7); } this.rs--; this.oarT = this.rs > 0 ? rr(2.7, 3.1) : rr(50, 90); if (g.mode === 'play' && fog > 0.3 && g.audio.on) { const v = 0.045 * fog * Math.sin((this.rs + 1) / 9 * Math.PI); g.audio.shot('splash_1', { v, rate: 0.62, lp: 900, pan: this.pn, atk: 0.2 }); g.audio.shot('tib_1', { v: v * 0.5, rate: 0.42, lp: 700, pan: this.pn, t: g.audio.ctx.currentTime + 0.5, out: g.audio.sfx }); } }
  }
  /** 一圈只有一件，碰上哪件看天色；不说，也不标 */
  env(c, s, dt) {
    const g = this.g, S = g.save; if (g.restK) { c.fog = lerp(c.fog, 0.03, g.restK); c.hill = lerp(c.hill, 0.9, g.restK); } if (g.mode !== 'play' || g.cave.on || g.lake) { this.w = null; return; } const ps = this.ps ?? s; this.ps = s; const at = q => ps < q && s >= q && s - ps < 20, lap = S.loops, free = S.wd !== lap, go = (k, p) => { if (this.force === k || free && R() < p) { S.wd = lap; this.w = { k, t: 0, u: 0 }; } };
    if (at(548) && c.rain < 0.2) go('veil', 0.34); if (at(1128) && c.night > 0.6 && c.snow < 0.2 && c.rain < 0.1) go('fly', 0.5); if (at(1312) && c.night > 0.6 && c.cloud < 0.75 && c.rain < 0.1) go('moon', 1);
    const w = this.w; G.uSync.value = 0; if (!w) return; w.t += dt;
    if (w.k === 'veil') { /* 大雾合拢，走到崖前忽然散开，整座山都在眼前 */ const k = smooth(548, 592, s) * (1 - (w.u = clamp(w.u + (s > 612 ? dt / 9 : 0)))); w.v = k; const e = smooth(0, 1, k); c.fog = lerp(c.fog, 0.03, e); c.fogP = lerp(c.fogP, 1, e); c.fogN = lerp(c.fogN, 14, e); c.hill = lerp(c.hill, 0.9, e); for (const n of ['top', 'mid']) c[n].lerp(c.low, 0.8 * e); c.shadow *= 1 - 0.6 * e; if (w.u >= 1 || s > 720) this.w = null; }
    else if (w.k === 'fly') { /* 先一齐暗下去，再一齐亮起来，几次之后又各亮各的 */ const e = smooth(0, 4, w.t) * smooth(44, 38, w.t); c.fly = Math.max(c.fly, e); const q = w.t - 7, beat = q < 0 ? 0 : Math.pow(Math.max(0, Math.sin((q / 5.2) * TAU - Math.PI / 2) * 0.5 + 0.5), 2); w.v = beat; G.uSync.value = smooth(1, 5, w.t) * smooth(40, 33, w.t); G.uBeat.value = beat; if (w.t > 44) this.w = null; }
    else { /* 月亮走到桥洞正中，和水里那半个合成一轮 */ const z = g.boat.pos.z - (BRIDGE - s), p = g.cam.position, dx = cx(z) - p.x, dz = z - p.z, D = Math.hypot(dx, dz), e = smooth(1312, 1352, s) * smooth(BRIDGE - 9, BRIDGE - 22, s); w.v = e; const az = Math.atan2(dx, -dz), el = Math.atan2(3.3 - p.y, D); /* 天上那轮先淡去，再从桥洞里浮出来，不飞过去 */ if (e > 0.5) { c.moonAz = az; c.moonEl = Math.max(el, 0.012) + 0.02; c.moonSize = 0.052; c.moonP = 0.5; c.moonA = smooth(0.5, 1, e); } else c.moonA *= 1 - smooth(0, 0.5, e); c.cloud *= 1 - 0.6 * e; c.mirror = lerp(c.mirror, 0.9, e); c.wave *= 1 - 0.6 * e; if (s > BRIDGE - 8) this.w = null; }
  }
  update(dt, t, s) { const c = this.g.env.cur; this.trace(dt, s, c); this.far(dt, t, s, c); if (this.g.lake) { this.alp.g.visible = false; return; } this.alp.update(this.g.boat.pos.z, this.g.engine.post.uVeil.value > 0.9 || this.g.engine.post.uWash.value > 0.95); for (const q of this.alp.puffs) this.smoke.push(q); }
}
