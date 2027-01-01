import * as THREE from 'three';
import { V3, C, TAU, clamp, smooth, rr } from '../core/util.js';
import { Birds } from './life.js';
import { cx, hw, height } from './river.js';

/**
 * 家燕：体长约 18 厘米（连尾叉），翼展约 33 厘米。背蓝黑、喉栗红、肚皮米白，翅窄而尖，尾分两叉。
 * 不绕着船转：隔一阵有两三只从前头掠来，贴水一点，扇几下、滑一段，几秒就远了。
 */
const U = 0.33 / 2.42; // 造形时翅全长 2.42，按真实翼展缩回去
function shape() {
  const pos = [], col = [], w = [], idx = [], nor = [], v = V3(), c = new THREE.Color(), blue = C('#1c2946'), cream = C('#ece0cc'), rust = C('#8e3a20'), dark = C('#2a2a30');
  /* 身子：一条梭形，上蓝下白，喉与额栗红 */ const Z = [[-0.62, 0.012, 0.0], [-0.56, 0.05, 0.005], [-0.46, 0.09, 0.012], [-0.34, 0.098, 0.006], [-0.16, 0.128, 0], [0.06, 0.125, 0], [0.26, 0.08, 0.008], [0.42, 0.035, 0.014]], N = 10; Z.forEach(([z, r, y], j) => { for (let i = 0; i <= N; i++) { const a = i / N * TAU, sx = Math.sin(a), sy = Math.cos(a); pos.push(sx * r, y + sy * r * 0.9, z); nor.push(sx, sy, 0); w.push(0); c.copy(sy > -0.12 ? blue : cream); if (sy < 0.25 && z < -0.4 && z > -0.6) c.copy(rust); if (sy <= -0.12 && Math.abs(z + 0.34) < 0.03) c.copy(blue); /* 胸前一道蓝带 */ if (z < -0.6) c.copy(dark); col.push(c.r, c.g, c.b); } if (j) for (let i = 0; i < N; i++) { const a = (j - 1) * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } });
  const quad = (P, k) => { const o = w.length; for (const p of P) { pos.push(p[0], p[1], p[2]); nor.push(0, 1, 0); col.push(k.r, k.g, k.b); w.push(0); } for (let i = 2; i < P.length; i++) idx.push(o, o + i - 1, o + i); };
  /* 尾：中间短，两根外侧尾羽细长地叉开 */ for (const s of [-1, 1]) { quad([[0, 0.016, 0.34], [s * 0.05, 0.016, 0.34], [s * 0.10, 0.012, 0.6], [s * 0.03, 0.012, 0.52], [0, 0.012, 0.5]], blue); quad([[s * 0.05, 0.014, 0.38], [s * 0.10, 0.012, 0.6], [s * 0.168, 0.008, 0.98], [s * 0.125, 0.01, 0.62]], dark); }
  /* 翅：镰刀形，越往外越窄，向后掠成一个尖 */ const ST = [[0.07, -0.25, 0.13], [0.28, -0.30, 0.10], [0.58, -0.31, 0.06], [0.82, -0.20, 0.10], [1.04, -0.02, 0.20], [1.21, 0.25, 0.28]], CH = 4;
  for (const s of [-1, 1]) { const o = w.length; ST.forEach(([x, f, b]) => { for (let j = 0; j <= CH; j++) { const u = j / CH; pos.push(s * x, 0.045 + 0.05 * Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - 0.6 * x), f + (b - f) * u); v.set(0, 1, 0.5 * (u - 0.4)).normalize(); nor.push(v.x, v.y, v.z); c.copy(blue).lerp(dark, smooth(0.35, 0.6, u) * 0.9 + 0.1 * x); col.push(c.r, c.g, c.b); w.push(s * x); } }); for (let i = 0; i < ST.length - 1; i++) for (let j = 0; j < CH; j++) { const a = o + i * (CH + 1) + j, b = a + CH + 1; if (s > 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  return { pos, col, w, idx, nor };
}

export class Swallows {
  constructor() { this.b = new Birds(3, { size: U, kind: 'swallow', shape: shape() }); this.mesh = this.b.mesh; this.b.b.forEach(q => { q.s = U; }); this.reset(); }
  reset() { this.T = rr(6, 16); this.b.b.forEach(q => { q.mode = 'off'; q.p.y = -50; q.C = null; }); }
  get busy() { return this.b.b.some(q => q.C); }
  /** ok：这会儿该不该有燕子；onDip(x,z)：点到水了 */
  update(dt, t, b, ok, onDip) {
    if (!this.busy && (this.T -= dt) < 0) { this.T = ok ? rr(55, 100) : 5; if (ok) this.pass(b); }
    for (const q of this.b.b) if (q.C) { q.u += dt * q.sp / q.len; if (q.u < 0) { q.p.y = -50; continue; } if (q.u >= 1) { q.C = null; q.mode = 'off'; q.p.y = -50; continue; } const o = q._o ??= V3(), d = q._d ??= V3(); q.C.getPoint(q.u, o); q.C.getTangent(q.u, d); const y = Math.atan2(d.x, d.z), dy = Math.atan2(Math.sin(y - (q.yw ?? y)), Math.cos(y - (q.yw ?? y))) / Math.max(dt, 0.004); q.yw = y;
      /* 连扇几下、滑一段；转弯时身子侧过去 */ q.roll += (clamp(dy * 0.42, -1.1, 1.1) - q.roll) * (1 - Math.exp(-7 * dt)); const beat = Math.sin(t * 2.6 + q.ph) + 0.35 * Math.sin(t * 6.1 + q.ph * 2), cl = d.y > 0.06; q.f += ((beat > 0.15 || cl ? 1.2 : 0.36) - q.f) * (1 - Math.exp(-9 * dt)); q.p.copy(o); q.p.y += 0.02 * Math.sin(t * 46 + q.ph) * clamp(q.f - 0.4); q.v.copy(d); q.mode = 'dash'; q.s = q.roll;
      if (q.dip && q.u > 0.5) { q.dip = false; onDip?.(o.x, o.z); } }
    this.b.mesh.visible = this.busy; if (this.b.mesh.visible) this.b.update(dt, t);
  }
  /** 从前头一侧掠来，在船前贴水横过，往另一侧岸上升去 */
  pass(b) {
    const sd = Math.random() < 0.5 ? -1 : 1, n = Math.random() < 0.4 ? 3 : 2, z0 = b.z - rr(9, 15), zA = b.z - rr(48, 62), zB = b.z - rr(24, 40); this.b.b.forEach((q, i) => { if (i >= n) return; const j = V3(rr(-1.5, 1.5), 0, rr(-3, 3)), xm = b.x + rr(-3, 3), dip = i === 0 && height(xm, z0 + j.z) < -0.5; q.C = new THREE.CatmullRomCurve3([V3(cx(zA) + sd * hw(zA) * 0.9 + j.x, rr(4, 7), zA), V3(cx(zA + 14) + sd * hw(zA) * 0.45 + j.x, rr(1.2, 2.2), zA + 15 + j.z), V3(xm + sd * 3.5, 0.5 + 0.35 * i, z0 - 7 + j.z), V3(xm, dip ? 0.09 : 0.35 + 0.3 * i, z0 + j.z), V3(xm - sd * 5, 0.7 + 0.3 * i, z0 - 2 + j.z), V3(cx(zB) - sd * hw(zB) * 0.8, rr(2.5, 4), zB + 6), V3(cx(zB) - sd * (hw(zB) + 16), rr(8, 12), zB - 14)], false, 'centripetal'); q.len = q.C.getLength(); q.sp = rr(9.5, 11.5); q.u = -i * rr(0.05, 0.1); q.f = 1; q.roll = 0; q.yw = undefined; q.dip = dip; });
  }
}
