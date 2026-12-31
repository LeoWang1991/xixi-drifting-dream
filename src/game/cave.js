import * as THREE from 'three';
import { rng, V3, C, TAU, GeoBuilder, prim, mat, stick, clamp, lerp, smooth, damp, noise2, fbm, ridge, angDiff } from '../core/util.js';
import { G, COMMON, solidMaterial } from '../core/glsl.js';
import { plant } from '../world/flora.js';
import { cx, hw, way, heading, HOLLOW, FALL, L } from '../world/river.js';

/**
 * 瀑布后面的洞。山有小口，仿佛若有光：先是一段窄而黑的水道，顶上洞萤如星；
 * 走到半路忽然开阔，天光从顶上的口子落下来，照着水心一树桃花；再往前，亮处就是出口。
 * 洞与大河并行：船在洞里往前多少，出来时就在下游多少，外面的河照常一段段备着。
 * 局部坐标：u 往洞里走的米数（z = -u），x 左右，水面 y = 0。
 */
const LEN = 172, UC = 104, R = Math.random, rr = (a, b) => a + (b - a) * R();
const big = u => smooth(66, 98, u) * smooth(144, 112, u);
const mid = u => 5.5 * Math.sin(u * 0.045) * smooth(0, 26, u) + 1.6 * Math.sin(u * 0.13 + 1) * smooth(4, 30, u);
const wide = u => 5.6 + 1.1 * Math.sin(u * 0.21 + 2) + 12.5 * big(u);
const tall = u => 6.6 + 1.0 * Math.sin(u * 0.17) + 10.5 * big(u);
const ISLE = { u: UC, x: -5.4, r: 3.5 };
export const hollow = { mid, wide, height: (x, u) => { const w = wide(u), d = Math.max(Math.abs(x - mid(u)) - w, -u - 2, u - LEN - 14), e = Math.hypot(x - mid(ISLE.u) - ISLE.x, u - ISLE.u); return Math.max(-3 + 4 * smooth(-2.4, 0.2, d), -3 + 3.75 * smooth(ISLE.r + 2, ISLE.r - 1.4, e)); } };
HOLLOW.f = hollow.height;

const beamMat = () => new THREE.ShaderMaterial({ uniforms: { ...G, uC: { value: new THREE.Color('#fff0d0') }, uK: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN,vV; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: COMMON + `varying vec3 vN,vV; varying vec2 vUv; uniform vec3 uC; uniform float uK; void main(){ if(uClip>.5) discard; float f=abs(dot(normalize(vN),normalize(vV))); float a=f*f*(.45+.55*vn(vec2(vUv.x*22.,uTime*.05)))*smoothstep(0.,.22,vUv.y)*(.35+.65*vUv.y); gl_FragColor=vec4(uC*a*uK,1.); }` });

export class Cave {
  constructor(g) { this.g = g; this.on = false; this.going = null; this.items = []; this.open = null; this.k = 0; }
  /** 一层一层造，趁船还在上游时分摊到许多帧里 */
  * build() {
    const r = rng(77), gp = this.group = new THREE.Group(), M = solidMaterial(); gp.visible = false; this.pre = [];
    const mesh = geo => { const m = new THREE.Mesh(geo, M); gp.add(m); return m; };
    // —— 洞壁 ——
    const roof = (u, th) => { const W = wide(u), H = tall(u), a = lerp(-0.16, 1.16, th) * Math.PI, c = Math.cos(a), s = Math.sin(a), bx = c * W, by = s * H, n = 1 + 0.36 * (fbm(u * 0.13 + bx * 0.11 + 3, by * 0.17 + bx * 0.07, 3) - 0.42) - 0.12 * (ridge(u * 0.09 + by * 0.05, bx * 0.13 + by * 0.1 + 2, 3) - 0.3) + 0.8 / W * (fbm(u * 0.5 + bx * 0.3, by * 0.5 - bx * 0.3, 2) - 0.5), q = Math.max(0.94, n + 0.06); return V3(mid(u) - c * W * q * (1 + 0.12 * Math.max(0, s) * big(u)), s * H * q - (s < 0 ? 1.5 : 0), -u); };
    const NU = 170, NT = 52, pos = [], col = [], fx = [], idx = [], t = new THREE.Color(), rock = C('#8d8678'), dk = C('#4d5250'), warm = C('#a58d72'), moss = C('#64784a');
    for (let j = 0; j <= NU; j++) { const u = -4 + (LEN + 10) * j / NU; for (let i = 0; i <= NT; i++) { const p = roof(u, i / NT); pos.push(p.x, p.y, p.z); const e = fbm(p.y * 0.5 + 2, u * 0.22, 3), st = noise2(p.y * 1.7, u * 0.05); t.copy(dk).lerp(rock, clamp(e * 1.3 - 0.1)).lerp(warm, 0.5 * smooth(0.5, 0.75, st)); const near = Math.hypot(p.x - mid(UC) - ISLE.x, u - UC); t.lerp(moss, 0.75 * smooth(12, 4, near) * smooth(6, 14, p.y)); t.multiplyScalar(lerp(0.6, 1, smooth(0, 1.2, p.y))); col.push(t.r, t.g, t.b); fx.push(0, 0, 0.16, 0); } if (j % 32 === 31) yield; }
    for (let j = 0; j < NU; j++) for (let i = 0; i < NT; i++) { const q = j * (NT + 1) + i, v = q + NT + 1, P = [0, 1, 2].map(k => (pos[q * 3 + k] + pos[(v + 1) * 3 + k]) / 2); if (P[1] > 9 && Math.hypot(P[0] - mid(UC) - ISLE.x, -P[2] - UC) < 3.6 + 0.7 * noise2(j * 2.3, i * 1.7)) continue; idx.push(q, q + 1, v, q + 1, v + 1, v); }
    { const g = new THREE.BufferGeometry(), A = (n, v, c) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, c)); A('position', pos, 3); A('color', col, 3); A('aFx', fx, 4); A('aCenter', pos, 3); A('uv', new Float32Array(pos.length / 3 * 2), 2); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal, k = (NT / 2 + 10 * (NT + 1)); if (N.getY(k) > 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); } mesh(g); }
    yield;
    // —— 钟乳：顶上垂下的，水边立着的，几根连成了柱 ——
    const b = new GeoBuilder(), cone = (x, y, z, h, w, up) => { const n = 7, tw = r() * TAU; let a = V3(x, y, z), w0 = w; for (let i = 1; i <= n; i++) { const f = i / n, w1 = w * (0.72 * Math.pow(1 - f, 1.5) + 0.28 * Math.pow(1 - f, 0.6)) * (1 + 0.1 * Math.sin(i * 2.6 + tw)) + 0.01, p = V3(x + Math.sin(tw + f * 2) * w * 0.16, y + (up ? 1 : -1) * h * f, z + Math.cos(tw + f * 2) * w * 0.16); stick(b, a, p, w0, w1, C('#a39a88').lerp(C('#6f7672'), r() * 0.7), { n: 9, stroke: 0.25, snow: 0 }); a = p; w0 = w1; } };
    for (let i = 0; i < 118; i++) { const u = r.range(4, LEN - 6), th = r.range(0.24, 0.76), p = roof(u, th); if (Math.hypot(p.x - mid(UC) - ISLE.x, u - UC) < 5.4) continue; const B = big(u), h = r.range(0.35, 1.3) * (1 + 2.1 * B * r()); if (Math.abs(p.x - mid(u)) < 2.8 && p.y - h < 5.2) continue; cone(p.x, p.y + 0.8, p.z, h + 0.8, r.range(0.13, 0.26) * (1 + 0.5 * h), false); if (i % 3 === 0) { this.items.push({ kind: 'drip', x: p.x, y: p.y - h * 0.6, z: p.z, r: 0.55 + 0.2 * h, deg: clamp(Math.round(11 - h * 3), 1, 11) }); this.pre.push([p.x, p.y - h, p.z]); } if (i % 30 === 29) yield; }
    for (let i = 0; i < 44; i++) { const u = r.range(8, LEN - 8), sd = i % 2 ? 1 : -1, x = mid(u) + sd * (wide(u) - r.range(0.1, 0.8)); if (r() < 0.2) { const H = roof(u, sd > 0 ? 0.88 : 0.12).y; if (H > 1.5) { cone(x, H + 0.6, -u, H * 0.75 + 0.6, 0.34, false); cone(x, -0.8, -u, H * 0.7 + 0.8, 0.42, true); } } else cone(x, -0.8, -u, r.range(1.2, 2.6), r.range(0.24, 0.5), true); }
    // —— 天光底下的小洲：苔石、几块踏脚石；洞口垂下的藤 ——
    const ix = mid(UC) + ISLE.x; { const g = new THREE.SphereGeometry(1, 28, 12), N = g.attributes.position; for (let i = 0; i < N.count; i++) { const v = V3().fromBufferAttribute(N, i), k = 0.86 + 0.3 * fbm(v.x * 2 + 3, v.z * 2 + 7, 3); N.setXYZ(i, v.x * k, v.y, v.z * k); } g.computeVertexNormals(); b.add(g, mat(ix, -0.35, -UC, 0, 0, 0, ISLE.r, 1.05, ISLE.r), C('#6d8450'), { stroke: 0.4, snow: 0, shade: v => 0.55 + 0.5 * smooth(-0.1, 0.5, v.y) }); }
    for (let i = 0; i < 13; i++) { const a = r() * TAU, q = ISLE.r * r.range(0.72, 1.08), s = r.range(0.2, 0.52); b.add(new THREE.IcosahedronGeometry(1, 1), mat(ix + Math.cos(a) * q, r.range(-0.05, 0.12), -UC + Math.sin(a) * q, r(), r() * TAU, r(), s * 1.2, s * 0.75, s), C('#827d70').multiplyScalar(r.range(0.8, 1.1)), { stroke: 0.6, snow: 0 }); }
    for (let i = 0; i < 30; i++) { const a = r() * TAU, q = r.range(3.4, 4.6), x = ix + Math.cos(a) * q, z = -UC + Math.sin(a) * q, y = tall(UC) * 0.99, h = r.range(1.4, 5.2); let p = V3(x, y + 0.6, z); for (let k = 1; k <= 5; k++) { const w = V3(x + Math.sin(k * 0.9 + a) * 0.14, y + 0.6 - (h + 0.6) * k / 5, z + Math.cos(k * 1.1 + a) * 0.12); stick(b, p, w, 0.018, 0.014, C('#4e5c34'), { n: 3, stroke: 0, snow: 0, sway: 0.02 * k }); for (let e = 0; e < 3; e++) b.add(prim.quad(), mat(w.x + r.range(-0.12, 0.12), w.y + r.range(0, h / 5), w.z + r.range(-0.12, 0.12), r.range(-0.8, 0.8), r() * TAU, r() * TAU, 0.2, 0.13), C('#7c9a4c').multiplyScalar(r.range(0.8, 1.25)), { stroke: 0, snow: 0, sway: 0.02 * k }); p = w; } }
    mesh(b.build()); yield;
    const tr = plant('peach', [{ x: ix - 0.2, y: 0.5, z: -UC - 0.2, s: 1.25, rot: 0.7, tx: 0, tz: -0.06, bloom: 1 }]); tr.userData.lod?.(0); gp.add(tr); this.tree = tr; this.items.push({ kind: 'peach', h: tr.userData.handles[0], x: ix, y: 3.4, z: -UC, r: 2, deg: 7 }); yield;
    // —— 两处亮：头顶的天，和尽头的出口 ——
    const lit = new GeoBuilder(); lit.add(new THREE.CircleGeometry(7, 24), mat(ix, tall(UC) * 1.12 + 2.6, -UC, Math.PI / 2), C('#ffffff'), { emis: 1, stroke: 0, snow: 0 }); lit.add(new THREE.CircleGeometry(15, 24), mat(mid(LEN + 5), 2, -LEN - 5.5), C('#ffffff'), { emis: 1, stroke: 0, snow: 0 }); this.lm = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }); gp.add(new THREE.Mesh(lit.build(), this.lm));
    { const g = new THREE.CylinderGeometry(3.3, 5.2, tall(UC) + 2.6, 40, 1, true); this.bm = beamMat(); const m = new THREE.Mesh(g, this.bm); m.position.set(ix, (tall(UC) + 2.6) / 2 - 0.2, -UC); m.layers.set(1); m.renderOrder = 6; gp.add(m); }
    { const cap = new THREE.Mesh(new THREE.CircleGeometry(16, 16), new THREE.MeshBasicMaterial({ color: '#05080a', side: THREE.DoubleSide })); cap.position.set(0, 2, 5); gp.add(cap); }
    // 洞萤（顶上不动的星）与流萤（水边飞的）
    this.worm = Array.from({ length: 170 }, () => { const u = r.range(5, 88), p = roof(u, r.range(0.2, 0.8)); return [p.x * 1 + (mid(u) - p.x) * 0.05, p.y - r.range(0.1, 0.5), p.z, r.range(0.5, 1), r() * TAU]; }); this.fly = Array.from({ length: 46 }, () => { const u = r.range(60, 150); return { u, x: r.range(-0.85, 0.85), y: r.range(0.5, 3.4), h: r() * TAU, w: r.range(0.14, 0.3), f: 0 }; });
    this.g.scene.add(gp); this.ready = this.g.engine.precompile(gp);
  }
  get at() { return FALL.s; }
  reset() { if (this.on) this.show(false); this.on = false; this.going = null; this.k = 0; HOLLOW.on = false; this.gate = null; }
  /** 大河收起来，只留船、水和洞；出来时原样放回 */
  show(v) { const g = this.g; if (v) { this.hid = g.scene.children.filter(o => o.visible && o !== this.group && !g.core.has(o)); this.hid.forEach(o => { o.visible = false; }); } else { this.hid?.forEach(o => { o.visible = true; }); this.hid = null; } g.stream.off = v; if (this.group) this.group.visible = v; }
  /** 瀑布口的位置：a 沿河，d 往岸里 */
  mouth(z0, d) { const { sd, d: D, turn } = FALL, X0 = cx(z0) + sd * hw(z0); return V3(X0 + sd * (D + (d - D) * Math.cos(turn)), 0, z0 - (d - D) * Math.sin(turn)); }
  /** 近了没有：第一回总在；往后两回里遇见一回 */
  near(s) { const g = this.g, d = ((FALL.s - s) % L + L) % L; if (d > 200) { if (d < 300) this.gate = null; return false; } this.gate ??= !g.save.cave || R() < 0.5; if (!this.gate) return false; if (!this.group && !this.job) this.job = this.build(); return this.ok && d < 40 && d > 7; }
  enter() {
    const g = this.g, b = g.boat; if (this.going || this.on || !this.ok) return; const z0 = b.pos.z - ((FALL.s - g.s) % L + L) % L, e = this.mouth(z0, FALL.d + 0.6), i = this.mouth(z0, FALL.d - 9), p = b.pos.clone(), D = p.distanceTo(e); i.lerp(p, 0.1);
    this.going = { p, a: p.clone().addScaledVector(b.fwd, D * 0.34), i, e, t: 0, T: Math.max(7, D / 3), z0 }; g.ui.moor(0); g.audio.oar(0.1);
  }
  approach(dt) {
    const q = this.going, g = this.g, b = g.boat; q.t += dt; const k = clamp(q.t / q.T), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65, m = 1 - e, B = (x, y, z, w) => m * m * m * x + 3 * m * m * e * y + 3 * m * e * e * z + e * e * e * w, x = B(q.p.x, q.a.x, q.i.x, q.e.x), z = B(q.p.z, q.a.z, q.i.z, q.e.z), dx = x - b.pos.x, dz = z - b.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.002) { const y = Math.atan2(-dx, -dz), w = angDiff(b.yaw, y); b.yaw += clamp(w, -0.7 * dt, 0.7 * dt); b.speed = d / Math.max(dt, 0.001); } b.pos.x = x; b.pos.z = z; b.turn = 0;
    const v = g.engine.post; v.uVeilCol.value.set('#dfe9ec').lerp(C('#070b0e'), smooth(0.86, 0.99, k)); v.uVeil.value = smooth(0.74, 0.93, k); if (k > 0.72 && !q.s) { q.s = 1; g.audio.splash(0.4, 0.8); g.audio.setEcho(0.9); for (let i = 0; i < 26; i++) g.spark(V3(b.pos.x + rr(-2, 2), rr(1, 3), b.pos.z + rr(-3, 2)), { v: V3(rr(-1, 1), rr(-1, 1), rr(-1, 1)), c: '#eef6fa', s: rr(0.05, 0.16), life: 1.6, a: 0.7, g: -3 }); }
    if (k >= 1) this.inside(q.z0);
  }
  inside(z0) {
    const g = this.g, b = g.boat, X = cx(z0); this.going = null; this.on = true; this.t = 0; this.out = 0; HOLLOW.on = true; HOLLOW.x = X; HOLLOW.z = z0; this.X = X; this.Z = z0; this.group.position.set(X, 0, z0); this.group.updateMatrixWorld(true); this.show(true); this.its = this.items.map(i => ({ ...i, x: i.x + X, z: i.z + z0, cd: 0, on: i.kind === 'drip' ? function (v) { /* 石头的声音：短的清、长的沉，尾上落一滴水 */ const a = g.audio, pn = clamp((this.x - g.boat.pos.x) / 10, -0.8, 0.8), T = a.ctx?.currentTime || 0; a.any('tap', 5, { v: v * 0.12, rate: 1.5, pan: pn }); a.inst('yin', a.deg(this.deg), { v: v * 0.6, pan: pn }); a.chime(a.deg(this.deg + 5), v * 0.1, pn, T + 0.05); a.drop(0.06, pn, T + 0.6, 0.4); } : undefined }));
    b.place(X + mid(9), z0 - 9, 0); b.speed = 2; g.lane = 0; g.sparks.length = 0; g.camS.yaw = 0; g.input.orbX = g.input.orbY = 0; g.camS.ox = g.camS.oy = 0; g.water.clear(g.engine); g.shot(() => this.view(), 99); g.camS.w = 1; g.camS.shotK = 0; g.ui.moor(0); this.n0 = g.env.cur.night; this.dripT = 1; this.phT = 14; g.count('cave'); g.save.cave = (g.save.cave || 0) + 1; g.persist();
  }
  leave() {
    const g = this.g, b = g.boat, z = b.pos.z, v = g.engine.post; this.on = false; HOLLOW.on = false; this.show(false); this.gate = false; b.place(way(z), z, heading(z)); b.speed = 2.4; g.lane = 0; const S = g.camS; S.yaw = b.yaw; S.shot = S.lastShot = null; S.w = 0; g.water.clear(g.engine); g.life.reset(); g.wild.reset(); g.snapCam(); v.uVeilCol.value.set('#eef2f4'); v.uVeil.value = 1; g.away = 9; g.tween(3.6, k => { v.uVeil.value = 1 - k; }).catch(() => {}); g.audio.setEcho(0); g.audio.gliss(true, 8, 0.1, 'harp', 0.13);
  }
  /** 洞里的镜头：贴着水，跟在船后，不出洞壁 */
  view() {
    const g = this.g, b = g.boat.pos, S = g.camS, I = g.input, port = g.cam.aspect < 0.9, y = S.yaw + S.ox, D = (port ? 11.5 : 9.6) * lerp(1, I.zoom, 0.6), el = clamp(0.2 + S.oy, 0.05, 0.75), u = -(b.z - this.Z), B = big(u); let x = b.x + Math.sin(y) * Math.cos(el) * D, z = b.z + Math.cos(y) * Math.cos(el) * D; const q = clamp(this.Z - z, 0.5, LEN), w = Math.max(1, wide(q) - 1.6), c = this.X + mid(q); x = clamp(x, c - w, c + w); z = Math.min(z, this.Z - 0.5);
    const Y = Math.min(1.1 + Math.sin(el) * D, tall(q) * 0.62); this.cy = damp(this.cy ?? Y, Y, 2, 0.016); return { p: V3(x, this.cy, z), l: V3(b.x - Math.sin(y) * 7, 1.9 + 1.5 * B, b.z - Math.cos(y) * 7), fov: port ? 66 : 52 };
  }
  /** 放手时顺着水道走：开阔处绕开小洲 */
  way(z) { const u = this.Z - z; return this.X + mid(u) + 3.6 * smooth(82, 98, u) * smooth(128, 112, u); }
  env(c) {
    if (!this.on) return; const u = this.Z - this.g.boat.pos.z, B = this.k = smooth(62, 98, u) * (1 - 0.65 * smooth(122, 146, u)), E = smooth(118, LEN - 8, u), N = this.n0, sun = C('#ffe6b4').lerp(C('#9fbcf4'), N), q = this._c ??= new THREE.Color();
    for (const k of ['rain', 'snow', 'frost', 'flake', 'petal', 'leaf', 'dust', 'fly', 'stars', 'galaxy', 'aurora', 'cloud', 'rainbow', 'halo', 'curt', 'moonA', 'ray', 'fogN', 'steam', 'glow', 'glit', 'hill', 'shadow', 'mist']) c[k] = 0;
    c.moonEl = c.sunEl = -0.4; c.wet = 0.35; c.night = 1; c.wave = 0.16; c.mirror = 0.7; c.fog = 0.0065; c.vig = 0.42; c.edge = 0.12; c.ao = 1; c.bloom = 0.9; c.sat = 1.08; c.exposure = 1.22 + 0.16 * B; c.wind = 0.3; c.trail = 0.35;
    c.top.set('#0a1016'); c.mid.set('#101a20').lerp(q.set('#17323c'), B); c.low.copy(c.mid); c.light.set('#24333c').lerp(q.set('#46606a'), B).lerp(q.set('#b8c8d0'), 0.5 * E); c.lightEl = 1.35; c.lightAz = 0; c.amb.set('#33454e').lerp(q.set('#2f5c70'), B).lerp(q.set('#8a9aa0'), 0.5 * E); c.gnd.set('#171f22').lerp(q.set('#24383a'), B); c.deep.set('#06141a'); c.shallow.set('#1c4a4c'); this.sun = sun;
  }
  /** 光点直接画：洞萤不动，近处的一亮一灭；流萤见船来便散开 */
  halo(gl, t) {
    if (!this.on) return; const X = this.X, Z = this.Z, P = this.g.boat.pos, u = Z - P.z; for (const [x, y, z, a, h] of this.worm) { const d = -z - u; if (d < -12 || d > 64) continue; const k = a * (0.62 + 0.38 * Math.sin(t * 0.5 + h)) * smooth(64, 40, d); gl.put(X + x, y, Z + z, 0.2, 0.2, 0, 0.35, 0.9, 0.95, 0.85 * k); }
    for (const q of this.fly) { const d = q.u - u; if (d < -14 || d > 60) continue; const x = X + mid(q.u) + q.x * (wide(q.u) - 1) + Math.sin(t * q.w * 2 + q.h) * 1.1, z = Z - q.u + Math.cos(t * q.w * 1.7 + q.h) * 1.2, D = Math.hypot(x - P.x, z - P.z); q.f = damp(q.f, D < 4 ? 1 : 0, 0.9, 0.016); const k = smooth(-0.1, 0.8, Math.sin(t * (0.7 + q.w) + q.h * 3)); gl.put(x, q.y + q.f * 2.4 + 0.3 * Math.sin(t * q.w * 3 + q.h), z, 0.3, 0.3, 0, 0.85, 1, 0.45, (0.15 + 0.85 * k) * smooth(60, 40, d)); }
    const ix = X + mid(UC) + ISLE.x; for (let i = 0; i < 16; i++) { const f = (t * 0.028 * (1 + i % 3 * 0.3) + i * 0.37) % 1, a = i * 2.4; gl.put(ix + Math.sin(a + f * 2) * 2.4, 13 * (1 - f), Z - UC + Math.cos(a * 1.7 + f) * 2.4, 0.09, 0.09, 0, 1, 0.95, 0.8, 0.5 * this.k * Math.sin(f * Math.PI)); }
  }
  tick(dt, t, s) {
    const g = this.g, a = g.audio, b = g.boat; if (this.job) { const t0 = performance.now(); do { if (this.job.next().done) { this.job = null; break; } } while (performance.now() - t0 < (g.manual ? 60 : 3)); } if (this.group && !this.job && !this.ok) this.ok = this.ready();
    if (this.going) return this.approach(dt);
    /* 有洞的那一回，水帘里会飘出一两点流萤 */ if (!this.on) { if (this.gate && this.ok) { const d = ((FALL.s - s) % L + L) % L; if (d < 75) { const m = this.mouth(b.pos.z - d, FALL.d - 4.4); for (let i = 0; i < 5; i++) { const h = i * 1.9, k = smooth(0, 0.8, Math.sin(t * (0.6 + 0.1 * i) + h)); g.aura.push([m.x + 1.5 + Math.sin(t * 0.31 + h) * 1.8, 1.5 + Math.sin(t * 0.43 + h * 2) * 0.8, m.z + Math.cos(t * 0.27 + h) * 2.4, 0.4, '#d8ff88', 0.75 * k * smooth(75, 55, d)]); } } } return; }
    this.t += dt; const u = this.Z - b.pos.z, v = g.engine.post, ix = this.X + mid(UC) + ISLE.x; if (!this.out) v.uVeil.value = smooth(2.6, 0, this.t); v.uVeilCol.value.set(this.out ? '#eef2f4' : '#070b0e');
    this.bm.uniforms.uK.value = 0.72 * this.k * (1 - 0.35 * this.n0); this.bm.uniforms.uC.value.copy(this.sun); this.lm.color.copy(this.sun).multiplyScalar(lerp(1.5, 0.55, this.n0)); this.isle ??= g.light(V3(), '#ffffff', 0, 9.5); this.isle.p.set(ix + 0.6, 7.4, this.Z - UC); this.isle.c.copy(this.sun); this.isle.k = 3.4 * this.k;
    a.setKey('mist'); a.setEcho(0.9); a.setMuffle(0.05); a.setAmb({ lap: 0.12, brook: 0.05 + 0.1 * smooth(40, 0, u), fall: 0.34 * smooth(34, 0, u), wind: 0.05 * smooth(110, LEN, u), birds: 0.16 * smooth(130, LEN, u) * (1 - this.n0) });
    /* 钟乳滴水：滴在水上，一声一圈 */ this.dripT -= dt; if (this.dripT < 0) { this.dripT = rr(0.6, 1.9); const c = this.pre.filter(p => -p[2] > u - 5 && -p[2] < u + 28), p = c[R() * c.length | 0]; if (p) { const x = p[0] + this.X, z = p[2] + this.Z, pn = clamp((x - b.pos.x) / 9), T = Math.sqrt(p[1] / 4.9); g.spark(V3(x, p[1], z), { v: V3(), g: -9.8, s: 0.07, life: T, a: 0.8, c: '#d8f0f4', drag: 0 }); g.wait(T).then(() => { g.water.drop(x, z, 0.5, 0.5); a.drop(rr(0.08, 0.16), pn, 0, rr(0.2, 0.7)); if (R() < 0.35) a.inst('bell', a.deg(rr(5, 12) | 0), { v: 0.05, pan: pn }); }).catch(() => {}); } }
    /* 桃花瓣一片片落在水上 */ if (this.k > 0.3 && R() < dt * 1.6) { const q = rr(0, TAU), w = rr(0.5, 3.2); g.spark(V3(ix + Math.cos(q) * w, rr(3, 5), this.Z - UC + Math.sin(q) * w), { v: V3(rr(0, 0.5), -0.35, rr(-0.2, 0.2)), g: -0.02, drag: 0.05, s: 0.12, life: 7, a: 0.55, c: '#ffc0d2' }); }
    if (u > 92 && !this.sang) { this.sang = 1; [4, 6, 7, 9, 7].forEach((d, i) => a.inst('xiao', a.deg(d), { t: (a.ctx?.currentTime || 0) + 0.4 + i * 1.25, v: 0.075, atk: 0.25, dur: i === 4 ? 3 : 1.6, pan: -0.35 })); } if (u < 40) this.sang = 0;
    if (u > LEN - 26) v.uVeil.value = Math.max(v.uVeil.value, smooth(LEN - 26, LEN - 5, u)); if (u > LEN - 26) { this.out = 1; v.uVeilCol.value.set('#eef2f4'); } else this.out = 0; if (u > LEN - 5) { this.isle.k = 0; this.leave(); }
  }
}
