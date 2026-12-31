import * as THREE from 'three';
import { V3, clamp, lerp, damp, smooth, angDiff, TAU } from '../core/util.js';
import { Tube } from '../core/blob.js';
import { rgb, mix } from '../world/critters.js';
import { craneBody, craneHead, shin, toes, wing, swanBody, swanHead } from '../world/fowl.js';
import { L, cx, hw, way, height } from '../world/river.js';

/**
 * 仙鹤与天鹅。一圈河里只有五处，都放在空处：
 *   鹤 —— 晨雾的浅滩、芦荡、雪岭的水边；天鹅 —— 芦荡尽头望得见水镇灯火处、星湖
 * 它们大半时候只是站着、漂着。每个动作都从容，颈子先动，身子后动。
 */
const R = Math.random, rr = (a, b) => a + (b - a) * R(), pick = a => a[R() * a.length | 0];
const SITES = [[58, 1, 'crane', 2], [1172, -1, 'crane', 1], [1848, -1, 'crane', 2], [1312, 0.32, 'swan', 2], [2216, -0.18, 'swan', 2]];
/** 颈的姿势：h 头在哪，a、b 两个弯，p 头的俯仰，y 头的左右 */
const CRANE = { base: [0, 1.09, -0.24], stand: { h: [0, 1.66, -0.33], a: [0, 1.2, -0.52], b: [0, 1.47, -0.2], p: 0 }, tall: { h: [0, 1.79, -0.31], a: [0, 1.27, -0.4], b: [0, 1.55, -0.3], p: 0.05 }, feed: { h: [0, 0.34, -0.68], a: [0, 1.12, -0.62], b: [0, 0.62, -0.78], p: -1.05 }, call: { h: [0, 1.83, -0.25], a: [0, 1.28, -0.38], b: [0, 1.56, -0.31], p: 1.05 }, preen: { h: [0.13, 1.2, 0.02], a: [0.02, 1.36, -0.56], b: [0.1, 1.52, -0.2], p: -0.75, y: -2.5 }, tuck: { h: [0.07, 1.2, -0.08], a: [0, 1.24, -0.5], b: [0.06, 1.42, -0.26], p: -0.35, y: -2.75 } };
const SWAN = { base: [0, 0.21, -0.335], stand: { h: [0, 0.79, -0.5], a: [0, 0.4, -0.52], b: [0, 0.93, -0.3], p: -0.3 }, tall: { h: [0, 0.93, -0.46], a: [0, 0.46, -0.47], b: [0, 0.99, -0.32], p: -0.1 }, low: { h: [0, 0.6, -0.5], a: [0, 0.33, -0.62], b: [0, 0.74, -0.2], p: -0.34 }, sip: { h: [0, 0.07, -0.83], a: [0, 0.6, -0.5], b: [0, 0.44, -0.82], p: -0.75 }, gulp: { h: [0, 0.76, -0.56], a: [0, 0.4, -0.5], b: [0, 0.78, -0.4], p: 0.3 }, feed: { h: [0, -0.16, -0.74], a: [0, 0.62, -0.5], b: [0, 0.34, -0.82], p: -1.25 }, preen: { h: [0.17, 0.37, 0.02], a: [0.02, 0.62, -0.52], b: [0.17, 0.74, -0.2], p: -0.8, y: -2.45 }, tuck: { h: [0.07, 0.4, -0.02], a: [0, 0.52, -0.56], b: [0.08, 0.6, -0.26], p: -0.32, y: -2.85 } };
const TH = 0.4, SH = 0.43; // 大腿以下两节
const EVER = (s, q, a, b) => { const d = ((q - s) % L + L) % L; return d < b && d > a; };

export class Fowl {
  constructor(g, mat) { this.g = g; this.mat = mat; this.at = new Map(); this._b = [V3(), V3(), V3(), V3()]; this.ink = rgb('#26262c'); this.white = rgb('#e9e6df'); this.cream = rgb('#e8dfcc'); }
  reset() { for (const f of this.at.values()) this.free(f); this.at.clear(); }
  free(f) { for (const d of f.a) { d.m.removeFromParent(); d.neck.geo.dispose(); if (d.it) d.it.dead = true; } }
  mesh(geo, to) { const m = new THREE.Mesh(geo, this.mat); to.add(m); return m; }

  one(kind, x, y, z, yaw, i) {
    const g = this.g, cr = kind === 'crane', m = new THREE.Group(), P = cr ? CRANE : SWAN, s = (cr ? 1.24 : 1.4) * (i ? 0.93 : 1); m.rotation.order = 'YXZ'; m.position.set(x, y, z); m.rotation.y = yaw; m.scale.setScalar(s); g.scene.add(m);
    const body = new THREE.Group(); m.add(body); this.mesh(cr ? craneBody() : swanBody(), body);
    const neck = new Tube(cr ? 16 : 22, cr ? 8 : 10, cr ? f => lerp(0.066, 0.0245, Math.pow(smooth(-0.1, 0.62, f), 0.8)) : f => 0.0265 + 0.052 * Math.pow(1 - smooth(0, 0.62, f), 1.6), cr ? f => mix(this.white, this.ink, smooth(0.16, 0.3, f) * smooth(1.01, 0.93, f)) : f => mix(this.white, this.cream, smooth(0.3, 1, f)), 4); neck.up = V3(1, 0, 0.001); neck.geo.boundingSphere = new THREE.Sphere(V3(0, cr ? 1.2 : 0.4, -0.3), 1.2); this.mesh(neck.geo, body);
    const head = this.mesh(cr ? craneHead() : swanHead(), body); head.rotation.order = 'YXZ'; head.scale.setScalar(cr ? 1.16 : 1.1);
    const d = { kind, P, m, s, body, neck, head, i, x, z, yaw, ph: R() * 9, act: 'stand', T: rr(1, 5), T0: 5, hi: rr(-0.3, 0.6), ly: 0, lt: 0, v: 0, open: 0, wo: 0, cur: { h: V3(...P.stand.h), a: V3(...P.stand.a), b: V3(...P.stand.b), p: 0, y: 0 }, legs: [], wings: [] };
    if (cr) for (const sd of [-1, 1]) { const up = this.mesh(shin(), m), lo = this.mesh(shin(), m), ft = this.mesh(toes(), m); up.scale.set(1.25, TH, 1.25); lo.scale.set(1, SH, 1); d.legs.push({ sd, up, lo, ft, p: V3(sd * 0.055, 0, 0.02), from: null, k: 1, lift: 0 }); }
    for (const sd of [-1, 1]) { const w = new THREE.Group(), o = new THREE.Group(); w.position.set(sd * (cr ? 0.07 : 0.13), cr ? 1.1 : 0.29, cr ? -0.13 : -0.12); w.scale.x = sd; w.rotation.order = o.rotation.order = 'YXZ'; this.mesh(wing(0, 1, cr), w); this.mesh(wing(1, 1, cr), o); o.position.x = 0.44; w.add(o); w.visible = false; body.add(w); d.wings.push({ w, o, sd }); }
    d.it = g.touch.add({ kind: 'bird', o: m.position, x, y: cr ? 1.1 : 0.4, z, r: cr ? 0.9 : 0.8, pri: 5, deg: cr ? 4 + i * 2 : 1 + i * 2, on: () => { if (cr) { this.go(d, 'call', 3.4); } else { this.go(d, 'tall', rr(3, 5)); d.nod = 1.2; } } }); return d;
  }
  go(d, act, T) { d.act = act; d.hi = rr(-0.45, 0.75); d.T = d.T0 = T; d.lt = 0; if (act === 'preen' || act === 'tuck') d.side = R() < 0.5 ? -1 : 1; if (act === 'call' && d.kind === 'crane') d.cry = 0.7; if (act === 'wings') d.wT = 0; }

  site(q, sd, kind, n) {
    const g = this.g, z0 = g.boat.pos.z - (((q - g.s) % L + L) % L), f = { q, kind, z: z0, a: [], sd }; if (kind === 'swan') { let x = cx(z0) + sd * hw(z0); f.x = x; f.yaw = R() * TAU; for (let i = 0; i < n; i++) f.a.push(this.one(kind, x + i * 2.6, 0, z0 + i * 1.7, f.yaw, i)); return f; }
    /* 鹤：河窄处贴着浅滩，河宽处站到离航线十来米的水里，船上看得见 */ const spot = z => { const w = way(z), x = sd > 0 ? Math.min(w + rr(8.5, 11), cx(z) + hw(z) - 1) : Math.max(w - rr(8.5, 11), cx(z) - hw(z) + 1), h = height(x, z); if (h < -0.24) return [x, Math.max(h, -0.42), z]; return null; }, V = []; for (const k of g.stream.near()) for (const o of k.veg) if (o.userData.kind !== 'grass') for (const e of o.userData.handles || []) if (Math.abs(e.z - z0) < 22) V.push(e); /* 挑一处四下空旷的，别站进草丛里 */ const crowd = p => V.reduce((n, e) => n + Math.max(0, 1 - Math.hypot(e.x - p[0], e.z - p[2]) / 3.2), 0);
    for (let i = 0; i < n; i++) { let p = null, m = 1e9; for (let k = 0; k < 16; k++) { const q = i ? spot(f.a[0].m.position.z + (k % 2 ? 1 : -1) * rr(1.9, 3.4)) : spot(z0 + (k ? rr(-11, 11) : 0)); if (!q) continue; const c = crowd(q); if (c < m) { m = c; p = q; } } if (!p) continue; f.x ??= p[0]; f.a.push(this.one(kind, p[0], p[1], p[2], sd * Math.PI / 2 + (i ? -0.9 : 0.5) + rr(-0.3, 0.3), i)); } f.x ??= cx(z0); return f;
  }

  /** 换个念头：静的多，动的少 */
  mind(d, f, night, near) {
    const q = R(), cr = d.kind === 'crane'; d.ly = 0; if (night > 0.75 && !near && q < 0.7) return this.go(d, 'tuck', rr(16, 30));
    if (cr) { if (q < 0.42) this.go(d, 'stand', rr(4, 9)); else if (q < 0.56) this.go(d, 'tall', rr(3, 6)); else if (q < 0.72) this.go(d, 'feed', rr(3.5, 6)); else if (q < 0.83) this.go(d, 'preen', rr(4, 7)); else if (q < 0.93) { this.go(d, 'walk', rr(5, 8)); d.to = d.m.rotation.y + rr(-0.9, 0.9); } else if (q < 0.97) this.go(d, 'wings', 5.2); else this.go(d, 'call', 3.6); }
    else if (q < 0.5) this.go(d, 'stand', rr(5, 14)); else if (q < 0.62) this.go(d, 'tall', rr(2.5, 6)); else if (q < 0.75) this.go(d, 'feed', rr(2.6, 5.5)); else if (q < 0.85) this.go(d, 'sip', rr(3.4, 4.4)); else if (q < 0.95) this.go(d, 'preen', rr(5, 10)); else this.go(d, 'tail', 1.5);
    if (d.act === 'stand' || d.act === 'tall') d.ly = R() < 0.35 ? 0 : rr(-1.1, 1.1);
  }

  /** 颈：四点一弯，头的朝向自己另算 */
  pose(d, dt, t) {
    const S0 = d.P.stand, bl = (A, B, w) => ({ h: A.h.map((v, i) => v + (B.h[i] - v) * w), a: A.a.map((v, i) => v + (B.a[i] - v) * w), b: A.b.map((v, i) => v + (B.b[i] - v) * w), p: lerp(A.p, B.p, w) }), rest = d.act === 'stand' || d.act === 'tail'; /* 同是闲着，颈子高一点低一点，每回都不同 */ const K = d.kind === 'swan' && d.act === 'sip' ? (d.T0 - d.T < 1.7 ? d.P.sip : d.T > 0.7 ? d.P.gulp : S0) : d.kind === 'swan' && rest ? (d.hi > 0 ? bl(S0, d.P.tall, d.hi) : bl(S0, d.P.low, -d.hi)) : d.P[d.act] || d.P[d.act === 'walk' || d.act === 'wings' ? (d.act === 'wings' ? 'tall' : 'stand') : 'stand'], c = d.cur, sl = d.side || 1, fx = K.y ? sl : 1, k = d.act === 'feed' ? 1.5 : d.act === 'preen' || d.act === 'tuck' ? 1.1 : 1.7, e = 1 - Math.exp(-k * dt); d.vk = damp(d.vk ?? k, k, 2, dt);
    const br = Math.sin(t * 0.9 + d.ph) * 0.006, nib = d.act === 'preen' ? Math.sin(t * 7) * 0.012 * smooth(0.6, 1.6, d.T0 - d.T) * smooth(-0.2, 0.5, Math.sin(t * 1.3 + d.ph)) : d.act === 'feed' ? Math.max(0, Math.sin(t * 2.1 + d.ph)) ** 6 * -0.07 : 0, stp = d.act === 'walk' ? Math.sin((d.sw || 0) * TAU) * 0.035 : 0, yw = (d.ly || 0) * 0.32;
    for (const n of ['h', 'a', 'b']) { let [x, y, z] = K[n]; x *= fx; if (n === 'h') { const dz = z - d.P.base[2]; x += Math.sin(-yw) * 0.22; if (d.act === 'preen' && d.kind === 'swan') { /* 顺着翅一路理过去 */ const q = 0.5 + 0.5 * Math.sin(t * 0.55 + d.ph); y += 0.05 * q; } if (d.nod > 0) y -= 0.05 * Math.sin(Math.min(1, d.nod) * Math.PI); z = d.P.base[2] + dz * Math.cos(yw) + stp + (d.act === 'preen' && d.kind === 'swan' ? 0.13 * (0.5 + 0.5 * Math.sin(t * 0.55 + d.ph)) : 0) + (d.kind === 'swan' ? (d.push || 0) * 0.022 : 0); y += nib + br; } /* 弯先动，头随后到 */ const w = n === 'a' ? 1 - Math.pow(1 - e, 1.5) : n === 'h' ? e : e * 1.1; c[n].x += (x - c[n].x) * w; c[n].y += (y - c[n].y) * w; c[n].z += (z - c[n].z) * w; }
    c.p = damp(c.p, K.p + (d.act === 'stand' ? 0.07 * Math.sin(t * 0.37 + d.ph * 3) : 0), 2.1, dt); c.y = damp(c.y, K.y ? -K.y * sl * -1 * -1 : (d.ly || 0), K.y ? 1.4 : 1.9, dt);
    const [A, B2, D, E] = this._b; A.set(...d.P.base); B2.copy(c.a); D.copy(c.b); E.copy(c.h); const w = V3(); d.neck.set(f => { const u = 1 - f; w.set(0, 0, 0).addScaledVector(A, u * u * u).addScaledVector(B2, 3 * u * u * f).addScaledVector(D, 3 * u * f * f).addScaledVector(E, f * f * f); return w.clone(); }); d.neck.geo.attributes.position.needsUpdate = d.neck.geo.attributes.normal.needsUpdate = true;
    d.head.position.copy(c.h); d.head.rotation.set(c.p, c.y, 0);
  }
  /** 翅：先抬肩、再展腕，扇两三下，慢慢收回 */
  flap(d, dt) {
    let o = 0, b = 0; if (d.act === 'wings') { d.wT += dt; const q = d.wT; o = smooth(0.2, 1.5, q) * smooth(5.1, 3.7, q); b = Math.sin((q - 1.1) * 3.6) * smooth(1.0, 1.6, q) * smooth(4.2, 3.4, q); } d.open = damp(d.open, o, 5, dt); const k = d.open; for (const { w, o: q, sd } of d.wings) { w.visible = k > 0.03; if (!w.visible) continue; const f = lerp(1.35, 0.1, smooth(0, 0.8, k)), h = lerp(2.5, 0.16, smooth(0.15, 1, k)); w.scale.set(sd * lerp(0.55, 1, k), 1, lerp(0.35, 1, k)); w.rotation.set(0, -f * 1, (0.42 * k + 0.5 * b * k)); q.rotation.set(0, h * 0.95, 0.12 * k + 0.42 * (Math.sin((d.wT - 1.35) * 3.6)) * k); }
  }
  /** 鹤的两条腿：脚钉在河底，走起来一步一步地换；歇着时收起一条 */
  legs(d, dt, t) {
    const m = d.m, c = Math.cos(m.rotation.y), s = Math.sin(m.rotation.y), one = d.act === 'tuck' || d.act === 'stand' && d.one, hipY = 0.8 + d.body.position.y; if (d.act === 'walk') { d.sw = (d.sw || 0) + dt * 0.42; const n = Math.floor(d.sw * 2) % 2, l = d.legs[n]; if (d.ln !== n) { d.ln = n; l.k = 0; l.from = l.p.clone(); } }
    for (const l of d.legs) { if (d.mv) { const dx = d.mv.x / d.s, dz = d.mv.z / d.s; l.p.x -= dx * c - dz * s; l.p.z -= dx * s + dz * c; } if (l.k < 1) { l.k = Math.min(1, l.k + dt * 0.95); const e = smooth(0, 1, l.k), tx = l.sd * 0.05, tz = 0.02 - (d.v > 0.02 ? 0.17 : 0); l.p.x = lerp(l.from.x, tx, e); l.p.z = lerp(l.from.z, tz, e); l.up_ = Math.sin(l.k * Math.PI) * 0.17; } else { l.up_ = 0; if (Math.hypot(l.p.x - l.sd * 0.05, l.p.z) > 0.28) { l.k = 0; l.from = l.p.clone(); } }
      l.lift = damp(l.lift, one && l.sd > 0 ? 1 : 0, 1.5, dt); const fx = lerp(l.p.x, 0.045, l.lift), fz = lerp(l.p.z, 0.06, l.lift), fy = l.up_ + l.lift * 0.46, hx = l.sd * 0.052, dx = fx - hx, dy = fy - hipY, dz = fz - 0.02; let D = Math.hypot(dx, dy, dz); D = Math.min(D, TH + SH - 0.002); /* 膝（其实是踝）往后弯 */ const a = Math.acos(clamp((TH * TH + D * D - SH * SH) / (2 * TH * D), -1, 1)), base = Math.atan2(-dz, -dy), u = base - a, kx = hx + dx * 0.5, ky = hipY - Math.cos(u) * TH, kz = 0.02 - Math.sin(u) * TH; l.up.position.set(hx, hipY, 0.02); l.up.rotation.set(u, 0, 0); l.up.quaternion.setFromUnitVectors(this._d ??= V3(0, -1, 0), (this._v ??= V3()).set(kx - hx, ky - hipY, kz - 0.02).normalize()); const q = this._v.set(fx - kx, fy - ky, fz - kz), ql = q.length(); l.lo.position.set(kx, ky, kz); l.lo.scale.y = ql; l.lo.quaternion.setFromUnitVectors(this._d, q.normalize()); l.ft.position.set(fx, fy, fz); l.ft.rotation.set(0.9 * Math.max(l.lift, l.up_ * 4), 0, 0); }
    void t;
  }

  update(dt, t, s) {
    const g = this.g, b = g.boat.pos, night = g.env.cur.night, a = g.audio, play = g.mode === 'play'; for (const q of SITES) if (!this.at.has(q[0]) && EVER(s, q[0], 26, 118)) this.at.set(q[0], this.site(...q));
    for (const [q, f] of this.at) {
      if (f.z > b.z + 60 || Math.abs(f.z - b.z) > 180) { this.free(f); this.at.delete(q); g.touch.sweep(); continue; }
      for (const d of f.a) {
        const m = d.m, p = m.position, bx = p.x - b.x, bz = p.z - b.z, D = Math.hypot(bx, bz) || 1, near = smooth(11, 5.5, D); d.T -= dt; if (d.T < 0) this.mind(d, f, night, near > 0.1); if (near > 0.15 && ['tuck', 'feed', 'preen'].includes(d.act)) { this.go(d, 'tall', rr(2, 4)); d.ly = 0; } if (d.act === 'tall' && near > 0) d.ly = clamp(angDiff(m.rotation.y, Math.atan2(bx, bz)), -1.4, 1.4);
        const x0 = p.x, z0 = p.z; if (d.kind === 'crane') {
          let sp = 0, to = m.rotation.y; if (near > 0.35 && D < 7.5) { if (d.act !== 'walk' && d.act !== 'wings') { this.go(d, R() < 0.25 ? 'wings' : 'walk', 5.2); } if (d.act === 'walk') d.to = Math.atan2(-bx, -bz) + (f.sd > 0 ? 0.3 : -0.3); } if (d.act === 'walk') { sp = 0.17; to = d.to; } m.rotation.y += clamp(angDiff(m.rotation.y, to) * (1 - Math.exp(-1.1 * dt)), -0.5 * dt, 0.5 * dt); d.v = damp(d.v, sp, 2, dt); const nx = p.x - Math.sin(m.rotation.y) * d.v * dt, nz = p.z - Math.cos(m.rotation.y) * d.v * dt, h = height(nx, nz); if (h < 0.3 && Math.hypot(nx - f.x, nz - f.z) < 5.5) { p.x = nx; p.z = nz; } else if (d.act === 'walk') { d.to = Math.atan2(p.x - f.x, p.z - f.z); } p.y = damp(p.y, clamp(height(p.x, p.z), -0.42, 0.3), 3, dt);
          (d.mv ??= V3()).set(p.x - x0, 0, p.z - z0); if (d.act === 'stand' && d.T0 === undefined) d.T0 = d.T; d.one = d.one ?? R() < 0.4; d.body.position.y = damp(d.body.position.y, d.act === 'feed' ? -0.03 : d.act === 'walk' ? 0.008 * Math.sin((d.sw || 0) * TAU * 2) : 0, 2.5, dt); d.body.rotation.x = damp(d.body.rotation.x, d.act === 'feed' ? -0.1 : d.act === 'wings' ? 0.12 : 0, 1.8, dt); d.body.position.x = damp(d.body.position.x, d.legs[1].lift * -0.03, 2, dt); this.legs(d, dt, t);
          if (d.cry > 0 && (d.cry -= dt) <= 0) { if (play) a.any('crane', 2, { v: 0.16 * smooth(60, 6, D), pan: clamp(bx / 20, -0.7, 0.7), rate: d.i ? 1.06 : 0.97, out: a.sfx }); const o = f.a.find(o => o !== d); if (o && o.act !== 'call' && R() < 0.7) g.wait(1.1).then(() => this.go(o, 'call', 3)).catch(() => {}); } if (d.v > 0.05 && (d.wk = (d.wk || 0) - dt) < 0) { d.wk = 1.15; g.water.drop(p.x, p.z, 0.16, 0.22); } if (d.act === 'feed' && R() < dt * 0.35) g.water.drop(p.x - Math.sin(m.rotation.y) * 0.7, p.z - Math.cos(m.rotation.y) * 0.7, 0.14, 0.18);
        } else {
          /* 天鹅：各游各的，时远时近；游一程，歇一会儿，任水漂着。船来了不慌不忙让到一旁 */ const o = f.a[1 - d.i]; let to = m.rotation.y, sp = 0; if (d.nod > 0) d.nod -= dt;
          if (near > 0) { const side = Math.sign(Math.cos(g.boat.yaw) * bx - Math.sin(g.boat.yaw) * bz) || 1; to = g.boat.yaw - side * 1.15; sp = 0.3 + 0.6 * near; d.rest = 0; }
          else if ((d.rest = (d.rest ?? rr(0, 4)) - dt) > 0) sp = 0.03; else { if (!d.wp || Math.hypot(d.wp.x - p.x, d.wp.z - p.z) < 0.8 || (d.wt -= dt) < 0) { if (d.wp && R() < 0.45) d.rest = rr(4, 12); const c = d.i && o && R() < 0.7 ? o.m.position : f, an = R() * TAU, q = c === f ? rr(1, 6.5) : rr(2.2, 5); d.wp = { x: clamp(c.x + Math.cos(an) * q, f.x - 7, f.x + 7), z: clamp(c.z + Math.sin(an) * q, f.z - 8, f.z + 8) }; d.wt = rr(14, 30); d.cs = rr(0.16, 0.36); } to = Math.atan2(p.x - d.wp.x, p.z - d.wp.z); sp = d.cs; }
          if (o) { const ox = p.x - o.m.position.x, oz = p.z - o.m.position.z, e = Math.hypot(ox, oz) || 1; if (e < 2.5) { const w = (2.5 - e) * 0.3 * dt; p.x += ox / e * w; p.z += oz / e * w; if (e < 2.1 && d.wp && d.i) d.wt = 0; } } if (['feed', 'preen', 'tuck', 'sip'].includes(d.act)) sp *= 0.12; const er = angDiff(m.rotation.y, to); /* 转弯是慢慢兜过去的，头先看向那边 */ d.w = damp(d.w || 0, sp > 0.05 ? clamp(er * 0.5, -0.34, 0.34) : 0, 0.9, dt); m.rotation.y += d.w * dt; if ((d.act === 'stand' || d.act === 'tail') && Math.abs(er) > 0.35 && sp > 0.05) d.ly = damp(d.ly, clamp(er, -0.8, 0.8), 1.2, dt); d.v = damp(d.v, sp * (1 - 0.35 * Math.min(1, Math.abs(er) / 1.5)), 0.6, dt); /* 两只蹼轮流蹬：一下一下往前送，不是匀速滑 */ d.st = (d.st || d.ph) + dt * (1.1 + d.v * 5.5); d.push = Math.sin(d.st) * clamp(d.v * 3); const st = 1 + 0.3 * Math.sin(d.st) * clamp(d.v * 4), nx = p.x - Math.sin(m.rotation.y) * d.v * st * dt, nz = p.z - Math.cos(m.rotation.y) * d.v * st * dt; if (height(nx, nz) < -0.4) { p.x = nx; p.z = nz; } else { d.wp = { x: f.x, z: f.z }; d.wt = 12; const e = Math.sign(cx(p.z) - p.x); p.x += e * 0.12 * dt; }
          { const B = d.body, dip = d.act === 'feed' ? 1 : d.act === 'sip' && d.T0 - d.T < 1.7 ? 0.35 : 0, tl = d.act === 'tail' ? Math.sin((d.T0 - d.T) * 24) * smooth(0, 0.2, d.T0 - d.T) * smooth(0.1, 0.6, d.T) : 0; B.rotation.x = damp(B.rotation.x, -0.075 * dip + 0.012 * d.push, 2, dt); B.rotation.y = tl * 0.05; B.rotation.z = Math.sin(d.st * 0.5) * 0.014 * clamp(d.v * 3); }
          p.y = -0.045 + 0.014 * Math.sin(t * 1.1 + d.ph); m.rotation.z = 0.012 * Math.sin(t * 0.8 + d.ph) - d.w * 0.05; m.rotation.x = 0.01 * Math.sin(t * 1.3 + d.ph); if (d.v > 0.08 && (d.wk = (d.wk || 0) - dt) < 0) { d.wk = 0.7 / (0.4 + d.v); g.water.drop(p.x + Math.sin(m.rotation.y) * 0.5, p.z + Math.cos(m.rotation.y) * 0.5, 0.12 + 0.12 * d.v, 0.2); }
        }
        if (d.act === 'stand' && d.pact !== 'stand') d.one = R() < 0.4; d.pact = d.act; this.pose(d, dt, t); this.flap(d, dt); if (d.it) { d.it.x = p.x; d.it.z = p.z; }
      }
    }
  }
}
export const fowlKin = [craneBody, craneHead, shin, toes, swanBody, swanHead, () => wing(0, 1, true), () => wing(1, 1, true), () => wing(0, 1, false), () => wing(1, 1, false)];
