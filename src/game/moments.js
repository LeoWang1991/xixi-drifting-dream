import { V3, clamp, damp, lerp, smooth, TAU, angDiff } from '../core/util.js';
import { G } from '../core/glsl.js';
import { cx, hw, way, sOf, height, heading, L } from '../world/river.js';

const R = Math.random, rr = (a, b) => a + (b - a) * R();
/** 能靠岸歇脚的地方：[位置, 岸, 离岸, 看向多高, 那里有什么] */
const SPOTS = [[728, -1, 3, 2.6, 'rain'], [1398.4, -1, 4, 1.8, 'tea'], [1594, 1, 14, 5, 'bell'], [1908, 1, 26, 8, 'bell'], [2163, 1, 3, 2, 'star']];

/** 船上的片刻：靠岸、煮茶、水下一眼、伴睡，以及久不动时镜头自己的呼吸 */
export class Moments {
  constructor(g) { this.g = g; this.near = null; this.at = null; this.rainK = 0; this.tea = { st: 0, t: 0, h: 0, cup: 0 }; this.dipT = 0; this.dipK = 0; this.br = 0; this.brT = 0; this.sl = null; this.evT = 4; }
  reset() { this.at = null; this.near = null; this.dipT = 0; this.dipK = 0; this.dipping = false; this.br = 0; G.uUnder.value = 0; }

  // —— 靠岸 ——
  spot(s) { for (const q of SPOTS) { const d = ((q[0] - s) % L + L) % L; if (d < 58 || d > L - 14) return q; } return null; }
  moor() {
    const q = this.near, g = this.g, b = g.boat; if (!q || this.at) return; const z = b.pos.z - ((((q[0] - sOf(b.pos.z)) % L) + L + L / 2) % L - L / 2), sd = q[1]; let x = cx(z) + sd * hw(z), n = 0;
    const bad = x => [-3, 0, 3].some(d => height(x + sd * 1.1, z + d) > -0.9) || g.blk.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 2.6); while (bad(x) && n++ < 90) x -= sd * 0.25; const p0 = b.pos.clone(), d = Math.hypot(x - p0.x, z - p0.z);
    this.at = { q, x, z, p0, y0: b.yaw, y1: heading(z), t: 0, T: Math.max(6, d / 2.6), eye: V3(cx(z) + sd * (hw(z) + q[2]), q[3], z), sd }; this.evT = 4; g.audio.oar(0.08); g.shot(t => this.look(t), 0.5); g.ui.moor(2);
  }
  look(t) { const m = this.at || this.was, g = this.g, b = g.boat.pos, a = m.sd * (m.q[4] === 'bell' || m.q[4] === 'tea' || m.q[4] === 'star' && g.cam.aspect < 0.9 ? -1 : 1) /* 寺在山上、茶摊有棚，从水面这边望；别处从岸上望 */, port = g.cam.aspect < 0.9, w = m.q[4] === 'bell' ? 0.24 : 0.42, o = g.input.orbX * 0.8 + Math.sin(t * 0.045) * 0.16, D = (port ? 14 : m.q[4] === 'bell' ? 12.5 : 10.5) * g.input.zoom, h = m.y1 + a * 0.75 + o; return { p: V3(b.x + Math.sin(h) * D, 3 + (port ? 0.8 : 0) + g.input.orbY * 6 + Math.sin(t * 0.06) * 0.4, b.z + Math.cos(h) * D), l: V3(lerp(b.x, m.eye.x, w), lerp(1.4, m.eye.y, 0.5), lerp(b.z, m.eye.z, w)), fov: port ? 60 : 46 }; }
  leave() { if (!this.at) return; this.was = this.at; this.at = null; const g = this.g; g.lane = g.boat.pos.x - way(g.boat.pos.z); g.shot(null, 0.7); g.away = 9; g.audio.oar(0.08); g.input.orbX = g.input.orbY = 0; g.ui.moor(0); this.cool = 40; }
  moored(dt, t) {
    const m = this.at, g = this.g, b = g.boat, a = g.audio; m.t += dt; const k = clamp(m.t / m.T), e = k * k * (3 - 2 * k), v = Math.hypot(m.x - m.p0.x, m.z - m.p0.z) / m.T * 6 * k * (1 - k); b.pos.x = lerp(m.p0.x, m.x, e); b.pos.z = lerp(m.p0.z, m.z, e); b.speed = v; const dir = Math.atan2(-(m.x - m.p0.x), -(m.z - m.p0.z)), via = m.p0.z > m.z + 4 ? clamp(angDiff(m.y0, dir), -0.7, 0.7) * Math.sin(k * Math.PI) * 0.8 : 0; b.yaw = m.y0 + angDiff(m.y0, m.y1) * e + via; b.turn = 0;
    if (k < 1) return; this.evT -= dt; if (this.evT > 0) return; const kd = m.q[4], pn = clamp(m.sd * 0.4, -0.6, 0.6);
    if (kd === 'bell') { this.evT = rr(15, 24); a.bell(0.3, pn); g.pulse(b.pos.x + m.sd * 24, b.pos.z - 6, { sp: 10, k: 0.2, d: 8 }); }
    else if (kd === 'tea') { this.evT = rr(4, 9); const q = R(); if (q < 0.4) a.clack(rr(0.04, 0.08), pn); else if (q < 0.7) a.pour(0.05, pn, 1.6); else { const d = rr(4, 7) | 0; [0, 1, -1].forEach((o, i) => a.inst('xiao', a.deg(d + o), { t: a.ctx?.currentTime + i * 0.9, v: 0.06, atk: 0.2, dur: 1.5, pan: pn })); } }
    else if (kd === 'rain') { this.evT = rr(0.25, 0.8); a.leafDrop(rr(0.4, 1), rr(0.05, 0.12), rr(-0.5, 0.5)); }
    else { this.evT = rr(7, 14); g.meteor(); }
  }

  // —— 煮茶：一碰炉子，火旺起来，水声由细到沸；再碰一下，斟一盏 ——
  stove() { const q = this.tea, g = this.g, a = g.audio; if (q.st === 0) { q.st = 1; q.t = 0; a.shot('tib_1', { v: 0.05, rate: 0.7 }); a.kettle(0.001); g.lampLight.k = 1.8; } else if (q.st === 2) this.pour(); }
  pour() { const q = this.tea, g = this.g, a = g.audio; q.st = 3; q.t = 0; a.kettle(0); a.pour(0.22, 0, 3); g.count('tea'); g.wait(3.2).then(() => { [5, 7, 9].forEach((d, i) => a.inst('harp', a.deg(d), { t: a.ctx?.currentTime + i * 0.22, v: 0.2 })); q.cup = 75; }).catch(() => {}); }
  brew(dt) {
    const q = this.tea, g = this.g, a = g.audio, b = g.boat, W = (x, y, z) => V3(x, y, z).applyMatrix4(b.tilt.matrixWorld);
    if (q.st) { q.t += dt; const h = q.st === 1 ? clamp(q.t / 32) : q.st === 2 ? 1 : 0; q.h = damp(q.h, h, 1.4, dt); g.steamK = Math.max(g.steamK || 1, 1 + 3.4 * q.h * q.h); if (q.st < 3) { a.kettle(Math.max(0.01, q.h)); if (R() < dt * (0.6 + 22 * q.h * q.h)) a.drop(rr(0.012, 0.04) * (0.3 + q.h), 0.1, 0, 0.15 + 0.5 * q.h * R()); const p = W(0.5, 0.2, 2.16); g.aura.push([p.x, p.y, p.z, 0.6 + 0.5 * q.h, '#ff8a3c', 0.25 + 0.35 * q.h + 0.06 * Math.sin(g.time * 13)]); }
      if (q.st === 1 && q.t > 34) { q.st = 2; q.t = 0; a.chime(a.deg(9), 0.07); } if (q.st === 2 && q.t > 40) this.pour(); /* 忘了也不会烧干，船夫替你斟 */ if (q.st === 3 && q.t > 6) { q.st = 0; q.h = 0; } }
    if (q.cup > 0) { q.cup -= dt; this.cupT = (this.cupT || 0) - dt; if (this.cupT < 0) { this.cupT = 0.22; const p = W(0.35, 0.56, -2.88); g.spark(p, { v: V3(rr(-0.05, 0.05), rr(0.28, 0.45), 0), c: '#eef4f4', s: 0.24, life: 2.6, a: 0.3 * smooth(0, 20, q.cup) }); } }
  }

  // —— 水下一眼：按住船边的水面，不松手 ——
  /** 沉下去时，近处总有一两群鱼正好游过 */
  school(y, sd) { const g = this.g, P = g.boat.pos, c = Math.cos(y), s = Math.sin(y), sn = sOf(P.z), cold = G.uSnow.value > 0.3, K = cold ? ['dark'] : G.uNight.value > 0.6 && sn > 2050 ? ['star', 'star', 'grass'] : ['koi', 'fry', 'silver']; K.forEach((k, i) => { const f = [1.5, -2.5, 0.5][i], r = [1.2, -0.5, 4.2][i], x = P.x + s * f + c * r * sd, z = P.z + c * f - s * r * sd; if (height(x, z) < -1.5) g.wild.shoal.add(k, x, z, y + rr(0.6, 2.2) * -sd); }); }
  dip(dt) {
    const g = this.g, I = g.input, b = g.boat; let on = false; if (g.mode === 'play' && !g.ui.modal && !this.at && !this.sl && I.hold && I.p.size === 1 && !g.brush && g.heldT > 0.2) { const p = g.ground(I.x, I.y), d = Math.hypot(p.x - b.pos.x, p.z - b.pos.z); on = this.dipT > 1.3 || d < 7; } this.dipT = on ? this.dipT + dt : 0;
    const want = this.dipT > 1.5; if (want && !this.dipping) { this.dipping = true; const y = g.camS.yaw + g.camS.ox, sd = (I.x / (g.engine.canvas.clientWidth || 1) > 0.5 ? 1 : -1); this.dp = { sd, y, t: 0 }; this.school(y, sd); g.shot(() => { const q = this.dp, c = Math.cos(q.y), s = Math.sin(q.y), P = b.pos, a = Math.sin(q.t * 0.13) * 0.4; return { p: V3(P.x + s * 6.5 + c * 3.4 * q.sd, -2.15 + Math.sin(q.t * 0.5) * 0.08, P.z + c * 6.5 - s * 3.4 * q.sd), l: V3(P.x - s * 6 + c * a * 3, 2.6, P.z - c * 6 - s * a * 3), fov: 64 }; }, 1.5); }
    if (this.dipping) { this.dp.t += dt; if (!want) { this.dipping = false; g.shot(null, 2.4); } }
    const y = g.cam.position.y, u = y < 0.02 && g.camS.w > 0.02 ? 1 : 0; if (u !== G.uUnder.value) { G.uUnder.value = u; g.audio.splash(u ? 0.22 : 0.16, 0.6); if (u && G.uNight.value > 0.6 && R() < 0.5) g.audio.deepSong(0.05); }
    if (u && R() < dt * 5) { const p = g.cam.position; g.spark(V3(p.x + rr(-3, 3), -2.6, p.z - rr(2, 9)), { v: V3(0, rr(0.5, 0.9), 0), c: '#cfe8f0', s: rr(0.03, 0.09), life: 2.6, a: 0.5, drag: 0 }); }
    this.under = this.dipping || u || g.camS.w > 0.02 && g.camS.lastShot && !this.at && this.dp && !g.camS.shot;
  }

  // —— 伴睡：前一半画面渐暗、别的声音渐远，后一半只剩雨 ——
  sleep(min, listen = false) { const g = this.g; g.ui.closeAll(); this.sl = { t0: performance.now(), L: min * 60, k: 0, end: 0, listen, s: g.s, last: performance.now() }; if (listen) this.hold(true); g.ui.sleep(true, listen); g.audio.keepOn = true; if (!listen) navigator.wakeLock?.request('screen').then(w => { if (this.sl) this.lock = w; else w.release(); }).catch(() => {}); clearInterval(this.st); this.st = setInterval(() => this.sleepTick(), 1000); }
  wake() { if (!this.sl) return; if (this.sl.listen) this.hold(false); this.sl = null; clearInterval(this.st); this.lock?.release().catch(() => {}); this.lock = null; const g = this.g; g.audio.keepOn = false; g.audio.setSleep(0, 0); g.ui.sleep(false); g.engine.sleep = false; this.up = 1; }
  /** 用钟表算，不靠画面：锁屏或切到后台时声音照样按时淡下去 */
  sleepTick() { const q = this.sl; if (!q) return; const t = (performance.now() - q.t0) / 1000; q.k = q.listen ? smooth(3.5, 8, t) : smooth(0, q.L * 0.5, t); q.end = smooth(q.L - (q.listen ? 25 : 60), q.L, t); this.g.audio.setSleep(q.listen ? 0 : q.k, q.end); if (q.listen) this.listen(q); if (document.hidden) this.g.audio.mix(); this.g.engine.sleep = q.k > 0.999; }
  /** 只听：画面全黑。切到后台或锁屏时没有画面来推着船走，就按钟表算它到了哪，声音照着那里的来 */
  listen(q) {
    const g = this.g, a = g.audio, now = performance.now(), dt = Math.min(5, (now - q.last) / 1000); q.last = now; if (!document.hidden) { if (q.hid) { q.hid = 0; let d = q.s - g.s; if (d < -L / 2) d += L; if (Math.abs(d) > 40 && q.k > 0.99) g.place(q.s); } else q.s = g.s; return; }
    q.hid = 1; q.s = (q.s + 2.9 * dt) % L; const c = g.env.cur; g.env.at(q.s); g.alm.env(c); g.life.sound(q.s, c); a.tick(dt); if ((q.oar = (q.oar || 0) - dt) < 0) { q.oar = rr(3, 5); a.oar(0.07, rr(-0.15, 0.15)); } if (R() < dt * 0.02) a.splash(rr(0.1, 0.2), rr(-0.6, 0.6)); if (R() < dt * 0.012) a.bell(0.14, rr(-0.6, 0.6)); g.yr.echo(dt, q.s);
  }
  /** 让手机把它当成正在放的音乐：锁屏后尽量不停 */
  hold(on) {
    const n = navigator; try { if (n.audioSession) n.audioSession.type = on ? 'playback' : 'auto'; } catch { /* 旧系统没有 */ } this.g.audio.keep('listen', on);
    if (on && !this.au) { const N = 8000, b = new DataView(new ArrayBuffer(44 + N)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + N, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, N, true); for (let i = 0; i < N; i++) b.setUint8(44 + i, 128); this.au = new window.Audio(URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }))); this.au.loop = true; }
    if (on) this.au.play().catch(() => {}); else this.au?.pause(); const m = n.mediaSession; if (!m) return; try { m.metadata = on ? new MediaMetadata({ title: '游船清梦', artist: 'Drifting Dream' }) : null; m.playbackState = on ? 'playing' : 'none'; m.setActionHandler('pause', on ? () => this.wake() : null); } catch { /* 不支持也无妨 */ }
  }
  dark() { if (this.sl) this.dk = this.sl.k; else this.dk = damp(this.dk || 0, 0, 1.4, 0.016); return this.dk; }

  env(c) { const q = this.sl && !this.sl.listen ? 0.5 * smooth(0.05, 0.5, this.sl.k) * (1 - clamp(c.snow * 3)) : 0, r = Math.max(this.rainK * 0.55, q); if (r > 0.01) { c.rain = Math.max(c.rain, r); c.wet = Math.max(c.wet, r); c.cloud = Math.max(c.cloud, r * 1.4); c.ray *= 1 - r; c.shadow *= 1 - r * 0.6; } if (G.uUnder.value) { c.edge = 0; c.ray = 0.5; } const d = this.dark(); if (d > 0.004) { c.exposure *= 1 - 0.75 * d; c.bloom *= 1 - 0.5 * d; } }
  update(dt, t, s) {
    const g = this.g; this.cool = (this.cool || 0) - dt; this.rainK = damp(this.rainK, this.at?.q[4] === 'rain' && this.at.t > this.at.T ? 1 : 0, 0.22, dt);
    if (this.at) { if (g.input.axis().some(q => Math.abs(q) > 0.3) || g.mode !== 'play') this.leave(); else this.moored(dt, t); }
    else { const n = g.mode === 'play' && !this.sl && this.cool < 0 && !g.ui.modal ? this.spot(s) : null; if (n !== this.near) { this.near = n; g.ui.moor(n ? 1 : 0); } }
    this.brew(dt); this.dip(dt);
    /* 放手久了，镜头慢慢退远、又慢慢贴近水面；船始终在正中 */ const idle = g.mode === 'play' && g.away > 40 && g.away < 9000 && !this.at && !this.dipping && !g.ui.modal; this.br = damp(this.br, idle ? 1 : 0, idle ? 0.12 : 1.6, dt); this.brT = this.br > 0.002 ? this.brT + dt : 0;
    const v = g.engine.post; if (this.sl) { v.uVeilCol.value.set('#04060a'); v.uVeil.value = smooth(0.7, 1, this.sl.k); } else if (this.up) { this.up = Math.max(0, this.up - dt / 3); v.uVeil.value = Math.min(v.uVeil.value, this.up); }
  }
  /** 给镜头的两个数：远近、高低 */
  breath() { const w = this.brT * TAU / 84; return [1 + this.br * (0.22 - 0.36 * Math.cos(w)) * 1.0, this.br * (0.05 - 0.17 * Math.cos(w))]; }
}
void way;
