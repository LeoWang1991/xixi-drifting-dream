import * as THREE from 'three';
import { GeoBuilder, V3, C, mat, prim, clamp } from '../core/util.js';
import { cx, hw, height, terrain } from '../world/river.js';
import { Floats } from '../world/things.js';

const R = Math.random, API = './api/bottle', lathe = (p, n = 14) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n);
/** 半躺在水上的玻璃瓶：青白的瓶身，里头一卷纸，软木塞 */
function bottleGeo() { const b = new GeoBuilder(), T = mat(-0.12, 0.06, 0, 0, 0, -1.12); const at = m => T.clone().multiply(m);
  b.add(lathe([[0, -0.3], [0.12, -0.3], [0.15, -0.27], [0.155, 0.12], [0.13, 0.22], [0.062, 0.31], [0.055, 0.44], [0.072, 0.45], [0.072, 0.48], [0.05, 0.48]], 18), T, C('#4f8f78'), { stroke: 0, snow: 0, emis: 0.12 });
  b.add(lathe([[0.157, -0.2], [0.161, -0.19], [0.161, 0.07], [0.157, 0.08]], 18), T, C('#ffc070'), { stroke: 0.1, snow: 0, emis: 0.85 });
  b.add(prim.cyl(10), at(mat(0, 0.5, 0, 0, 0, 0, 0.05, 0.1, 0.05)), C('#b98a58'), { stroke: 0.4, snow: 0 }); b.add(lathe([[0.075, 0.36], [0.079, 0.37], [0.075, 0.39]], 12), T, C('#c8402c'), { stroke: 0, snow: 0 }); return b.build(); }

/** 漂流瓶：把弹过的一段放进河里，别处的人会捞到。只有声音 */
export class Bottles {
  constructor(g) {
    this.g = g; this.f = new Floats(4, bottleGeo()); g.scene.add(this.f.mesh); this.n = []; this.stock = null; this.next = 100; this.fetchT = 25; this.on = /^https?:$/.test(location.protocol); this.notes = []; g.save.bot ??= []; g.save.heard ??= [];
  }
  reset() { for (const b of this.f.b) if (b.it) b.it.dead = true; this.f.b = []; this.g.touch.sweep(); this.next = Math.max(this.next, 40); }
  /* —— 记下正在弹的 —— */
  note(d) { const t = performance.now(), N = this.n; if (N.length && t - N.at(-1)[2] > 9000) N.length = 0; N.push([d, N.length ? Math.round(clamp(t - N.at(-1)[2], 0, 1800)) : 0, t]); while (N.length > 48 || N.reduce((a, q) => a + q[1], 0) > 58000) { N.shift(); N[0][1] = 0; } }
  get ready() { return this.on && !this.off && this.n.length >= 4 && !this.busy; }
  async send() {
    if (!this.ready) return false; this.busy = true; const g = this.g, n = this.n.map(q => [q[0], q[1]]);
    try { const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ n }), signal: AbortSignal.timeout(8000) }); if (!r.ok) throw r.status; const { i } = await r.json(); this.n.length = 0; g.save.bot.push([i, Date.now()]); if (g.save.bot.length > 60) g.save.bot.shift(); g.persist(); }
    catch { this.busy = false; g.ui.rough(); return false; }
    this.busy = false; const b = g.boat, f = b.fwd, sd = R() < 0.5 ? -1 : 1, x = b.pos.x + f.x * 2 - f.z * 2.4 * sd, z = b.pos.z + f.z * 2 + f.x * 2.4 * sd; this.f.add(x, z, { s: 1.25, gl: 1.4, gone: 26, vx: -f.z * 1.1 * sd, vz: f.x * 1.1 * sd + f.z * b.speed * 0.8, sp: 0.6 }); g.water.drop(x, z, 1, 0.7); g.audio.drop(0.3, sd * 0.3, 0, 0.2); g.audio.any('tap', 5, { v: 0.12, rate: 1.7, pan: sd * 0.3 }); return true;
  }
  /* —— 捞别人的 —— */
  async fetch() { try { const r = await fetch(API, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw 0; const { b } = await r.json(), S = this.g.save, mine = new Map(S.bot), H = new Set(S.heard), ok = q => typeof q?.i === 'string' && Array.isArray(q.n) && q.n.length >= 4 && q.n.length <= 48 && q.n.every(k => Array.isArray(k) && Number.isInteger(k[0]) && k[0] >= -5 && k[0] <= 30 && k[1] >= 0 && k[1] <= 4000), Q = b.filter(ok); const oth = Q.filter(q => !mine.has(q.i)), far = Q.filter(q => mine.has(q.i) && Date.now() - mine.get(q.i) > 9e5); /* 没听过的先来；自己放的，漂上一圈也可能回来 */ this.stock = [...oth.filter(q => !H.has(q.i)), ...oth.filter(q => H.has(q.i)), ...far]; this.off = false; } catch { this.stock = []; this.off = this.stock0 === undefined; } this.stock0 = 1; }
  spawn() { const q = this.stock.shift(), g = this.g, b = g.boat.pos; let z = b.z - 52, x = 0; for (let i = 0; i < 12; i++) { x = cx(z) + (R() - 0.5) * hw(z) * 0.8; if (height(x, z) < -0.8 && Math.abs(x - b.x) > 1.5) break; } const p = this.f.add(x, z, { s: 1.25, sp: 0.12, g: 1.1, msg: q }); if (!p) return; p.it = g.touch.add({ kind: 'bottle', o: p, x, y: 0.3, z, r: 0.95, pri: 6, on: (_, own) => { if (own) this.open(p); } }); }
  /** 打开：一声轻响，那个人弹的那一段，原来的快慢 */
  open(p) {
    const g = this.g, a = g.audio; if (p.sing || !p.msg) return; p.sing = 1; const H = g.save.heard; H.push(p.msg.i); if (H.length > 200) H.shift(); g.persist(); const T = (a.ctx?.currentTime || 0) + 0.9; let t = 0; a.any('tap', 5, { v: 0.16, rate: 1.9 }); a.chime(a.deg(9), 0.08, 0); a.setDuck(0.5, 1.2); p.gl = 1.4; p.hold = 1;
    this.notes = p.msg.n.map(([d, ms]) => { t += ms / 1000; const pan = clamp((p.x - g.boat.pos.x) / 14, -0.6, 0.6); a.inst('zheng', a.deg(d), { t: T + t, v: 0.34, pan }); return { t: 0.9 + t, d }; }); this.p = p; this.pt = 0; this.last = 0.9 + t + 2.5;
  }
  update(dt, t) {
    const g = this.g, play = g.mode === 'play'; if (this.on) { if (this.stock === null && (this.fetchT -= dt) < 0) { this.stock = []; this.fetch(); } if (play && !g.mo.at && g.boat.speed > 0.5) this.next -= dt; if (play && this.next < 0) { if (this.stock?.length && !this.f.b.some(b => b.msg)) { this.spawn(); this.next = 150 + R() * 130; } else this.next = 20; if (!this.stock?.length && this.stock) { this.stock = null; this.fetchT = 60; } } }
    if (this.p) { const p = this.p; this.pt += dt; p.gl = Math.max(p.gl, 0.5); for (const n of this.notes) if (!n.f && this.pt >= n.t) { n.f = 1; p.gl = 1.3; g.water.drop(p.x, p.z, 0.7, 0.4); g.pulse(p.x, p.z, { sp: 5, k: 0.12, d: 4 }); g.spark(V3(p.x + (R() - 0.5) * 0.4, 0.4, p.z), { c: '#ffe2a8', s: 0.3, a: 0.7, life: 3.4, g: 0.15, drag: 0.5, v: V3((R() - 0.5) * 0.7, 0.7 + n.d * 0.05, (R() - 0.5) * 0.7) }); } /* 唱着的时候，随船走一程 */ p.vz += ((g.boat.pos.z - 5 - p.z) * 0.5 - p.vz) * Math.min(1, dt); p.vx += ((g.boat.pos.x + (p.x > g.boat.pos.x ? 3.6 : -3.6) - p.x) * 0.3 - p.vx) * Math.min(1, dt); if (this.pt > this.last) { this.p = null; g.audio.setDuck(1, 3); p.msg = null; p.gone = 30; } }
    if (!this.f.b.length) { if (this.f.mesh.visible) { this.f.update(dt, t, g.boat, terrain); this.f.mesh.visible = false; } return; } this.f.mesh.visible = true;
    for (const b of this.f.b) { if (b.gone && (b.gone -= dt) < 0) b.dead = true; if (b.msg && !b.sing) { b.wk = (b.wk ?? 2) - dt; if (b.wk < 0) { /* 偶尔一闪，瓶子碰水轻轻一声 */ b.wk = 3.5 + R() * 3; b.gl = 0.75; const d = Math.hypot(b.x - g.boat.pos.x, b.z - g.boat.pos.z); if (d < 26 && play) g.audio.chime(g.audio.deg(10), 0.035 * (1 - d / 26), clamp((b.x - g.boat.pos.x) / 14, -0.7, 0.7)); g.spark(V3(b.x, 0.35, b.z), { c: '#fff4d0', s: 0.34, a: 0.8, life: 1.6 }); } } if (b.z > g.boat.pos.z + 50 && b.it) b.it.dead = true; }
    const n0 = this.f.b.length; this.f.update(dt, t, g.boat, terrain); if (this.f.b.length !== n0) g.touch.sweep();
  }
}

