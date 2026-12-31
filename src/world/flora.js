import * as THREE from 'three';
import { GeoBuilder, prim, mat, stick, rng, V3, C, TAU, clamp, lerp, noise2 } from '../core/util.js';
import { solidMaterial, leafMaterial, FADE, variant } from '../core/glsl.js';
import { tex } from './textures.js';

/* ———————— 共享几何：基础顶点全局只存一份，每段河只带自己的实例数据 ———————— */
export const share = (base, extra = {}) => { const g = new THREE.BufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); g.boundingSphere = base.boundingSphere; for (const k in extra) g.setAttribute(k, extra[k]); g.userData.own = Object.keys(extra); return g; };
/** 释放：先摘下共享的顶点，再丢弃，不然会把别处还在用的显存一起删掉 */
export const unshare = g => { for (const k of Object.keys(g.attributes)) if (!g.userData.own?.includes(k)) g.deleteAttribute(k); g.index = null; g.dispose(); };
const iAttr = (n, v = 1) => new THREE.InstancedBufferAttribute(new Float32Array(n).fill(v), 1);

/* ———————— 树：先列出枝与叶，再各造一份近景、一份远景 ———————— */
class Tree {
  constructor() { this.w = []; this.l = []; }
  limb(a, b, r0, r1, c, o = {}, keep = true) { this.w.push([a.clone(), b.clone(), r0, r1, c, o, keep]); }
  leaf(p, q, sx, sy, c, o) { this.l.push([p.clone(), q.clone(), sx, sy, c, o]); }
  make(lo, every = 3, grow = 1.7) {
    const W = new GeoBuilder(), L = new GeoBuilder(), m = new THREE.Matrix4();
    for (const [a, b, r0, r1, c, o, keep] of this.w) { if (lo && !keep) continue; stick(W, a, b, r0, r1, c, lo ? { ...o, n: 3 } : o); }
    this.l.forEach(([p, q, sx, sy, c, o], i) => { if (lo && i % every) return; const k = lo ? grow : 1; m.compose(p, q, V3(sx * k, sy * (lo ? Math.sqrt(grow) : 1), sx * k)); L.add(prim.quad(), m, c, { ...o, center: p }); });
    if (!W.v) W.add(prim.box(), mat(0, -3, 0, 0, 0, 0, 0.01), C('#000')); return { wood: W.build(), leaf: L.build() };
  }
}
const eq = (x, y, z, o = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, o));

function branchTree(o) {
  const r = rng(o.seed), T = new Tree(), tips = [], wc = C(o.wood || '#2a2320'), cut = o.levels - (o.levels > 2 ? 1 : 0);
  const grow = (p, d, len, rad, lv) => {
    const n = lv === 0 ? (o.trunk || 4) : 3; let a = p.clone(), dir = d.clone(), rr = rad;
    for (let i = 0; i < n; i++) {
      dir.add(V3(r.range(-1, 1) * o.twist, r.range(-0.3, 0.6) * o.twist + (o.droop || 0) * lv, r.range(-1, 1) * o.twist)).normalize();
      const b = a.clone().addScaledVector(dir, len / n), r2 = rr * 0.84;
      T.limb(a, b, rr, r2, wc, { n: lv === 0 ? 8 : lv === 1 ? 5 : 3, stroke: 0.7, sway: v => clamp((v.y - 1.5) * 0.09), snow: 3 }, lv < cut);
      if (lv < o.levels && (lv > 0 || i >= (o.fork ?? 1))) { const kn = r.int(1, o.kids || 2); for (let k = 0; k < kn; k++) { const ang = r() * TAU, s = V3(Math.cos(ang), r.range(0.05, 0.8) * (o.up ?? 1), Math.sin(ang)).normalize(); grow(b, dir.clone().multiplyScalar(0.45).add(s).normalize(), len * r.range(0.5, 0.72) * (o.reach ?? 1), r2 * 0.62, lv + 1); } }
      if (lv >= 1) tips.push({ p: b.clone(), lv }); a = b; rr = r2;
    }
    tips.push({ p: a, lv });
  };
  grow(V3(0, -0.4, 0), V3(r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3)).normalize(), o.height, o.rad, 0);
  let cen = V3(); tips.forEach(t => cen.add(t.p)); cen.divideScalar(tips.length); cen.y -= 1; const cols = o.leafCols.map(C);
  for (const t of tips) { if (t.lv < (o.minLv ?? 1)) continue; for (let k = 0; k < o.perTip; k++) {
    const p = t.p.clone().add(V3(r.range(-1, 1), r.range(-0.6, 0.8), r.range(-1, 1)).multiplyScalar(o.spread)), s = o.size * r.range(0.65, 1.25), n = p.clone().sub(cen).normalize().add(V3(0, 0.35, 0)).normalize();
    // 树冠内侧偏暗、外缘偏亮：成团，不成片
    const deep = clamp(p.distanceTo(cen) / 3.2, 0, 1); const c = r.pick(cols).clone().multiplyScalar(r.range(0.8, 1.12) * (0.66 + 0.4 * deep));
    T.leaf(p, eq(r() * TAU, r() * TAU, r() * TAU, 'XYZ'), s, s * (o.sy || 1), c, { sway: clamp(p.y * 0.09, 0, 1.4), emis: o.minScale ?? 0, stroke: o.selfLit ?? 0.1, snow: 2 + (o.snow ?? 0.6), keepNormal: n });
  } }
  return T;
}
/** 细长的叶：沿弧线弯下的窄带 */
function blade(b, p, yaw, L, w, lean, col, o = {}, n = 3) {
  const d = V3(Math.cos(yaw), 0, Math.sin(yaw)), s = V3(-Math.sin(yaw), 0, Math.cos(yaw)), g = new THREE.BufferGeometry(), P = [], N = [], I = [];
  for (let i = 0; i <= n; i++) { const f = i / n, out = lean * f * f * L, up = L * (f - lean * 0.55 * f * f * f), ww = w * (i === n ? 0.05 : Math.sin(0.5 + f * 2.2)); for (const k of [-1, 1]) { P.push(p.x + d.x * out + s.x * ww * k, p.y + up, p.z + d.z * out + s.z * ww * k); N.push(-d.x * 0.35, 0.8, -d.z * 0.35); } if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); b.add(g, mat(), col, { stroke: 0.05, snow: 2.4, ...o });
}

const SPECIES = {
  /** 桃：矮干多杈，枝条横斜，花贴着枝开 */
  peach: s => branchTree({ seed: s, height: 3.5, rad: 0.27, twist: 0.42, levels: 2, trunk: 4, fork: 0, kids: 2, reach: 1.22, perTip: 5, spread: 0.6, size: 1.0, up: 0.95, wood: '#33261f', leafCols: ['#ffb7c9', '#ffc9d5', '#f893b0', '#ffe0e6', '#f7a6bd', '#b7c478'], minScale: 0, selfLit: 0.1, snow: 0.2 }),
  maple: s => branchTree({ seed: s, height: 6.6, rad: 0.32, twist: 0.28, levels: 2, perTip: 6, spread: 1.0, size: 1.3, reach: 1.08, leafCols: ['#c8321c', '#e0561e', '#a8201c', '#e88428', '#d0401c', '#f0a038'], minScale: 0.5, selfLit: 0.2, snow: 0.4 }),
  green: s => branchTree({ seed: s, height: 6, rad: 0.3, twist: 0.25, levels: 2, perTip: 5, spread: 1.1, size: 1.4, leafCols: ['#4c7442', '#5f8648', '#38603c', '#7a9a50'], minScale: 0.7, selfLit: 0 }),
  bare: s => branchTree({ seed: s, height: 6.2, rad: 0.3, twist: 0.42, levels: 3, perTip: 0, spread: 1, size: 1, leafCols: ['#fff'], up: 0.8 }),
  plum: s => branchTree({ seed: s, height: 3.8, rad: 0.27, twist: 0.6, levels: 3, fork: 1, perTip: 1, spread: 0.26, size: 0.55, minLv: 2, wood: '#241c1a', leafCols: ['#d8304a', '#e84a5c', '#c02038', '#f27a88'], minScale: 0, selfLit: 0.1, snow: 0 }),
  pine: s => { const r = rng(s), T = new Tree(); let a = V3(0, -0.4, 0), d = V3(r.range(-0.4, 0.4), 1, r.range(-0.3, 0.3)).normalize(), rad = 0.36; const cols = ['#2c4c3e', '#244236', '#3a5a42'].map(C), wc = C('#3a2c24'), up = V3(0, 1, 0);
    for (let i = 0; i < 7; i++) { d.add(V3(r.range(-0.36, 0.36), 0.2, r.range(-0.36, 0.36))).normalize(); const b = a.clone().addScaledVector(d, 1.25); T.limb(a, b, rad, rad * 0.86, wc, { n: 7, stroke: 0.9, snow: 2.7 }); rad *= 0.86; a = b;
      if (i > 1) for (let k = 0; k < (i > 5 ? 3 : 2); k++) { const an = r() * TAU, Ln = r.range(1.5, 2.9) * (1.25 - i * 0.1), e = b.clone().add(V3(Math.cos(an) * Ln, r.range(-0.1, 0.5), Math.sin(an) * Ln)); T.limb(b, e, 0.1, 0.05, wc, { n: 4, snow: 3 }, i < 5);
        for (let q = 0; q < 9; q++) { const p = e.clone().add(V3(r.range(-1.2, 1.2), r.range(-0.1, 0.35), r.range(-1.2, 1.2))), s2 = r.range(1.4, 2.1); T.leaf(p, eq(r.range(-1.05, -0.3), r() * TAU, 0), s2, s2 * 0.75, r.pick(cols), { sway: p.y * 0.05, emis: 1, stroke: 0, snow: 3, keepNormal: up.clone().add(p.clone().sub(b).setY(0).multiplyScalar(0.25)).normalize() }); } } }
    return T; },
  willow: s => { const T = branchTree({ seed: s, height: 4.3, rad: 0.4, twist: 0.24, levels: 1, perTip: 0, spread: 0.6, size: 1, leafCols: ['#fff'], up: 1.1, wood: '#3a3026' }), r = rng(s + 5), cols = ['#86a653', '#9cb95e', '#6f9049', '#aec566'].map(C);
    for (let i = 0; i < 120; i++) { const an = r() * TAU, R = Math.sqrt(r()) * 4, h = 7.4 - R * R * 0.12 + r.range(-0.5, 0.5), Ln = r.range(2.8, 5.6), p = V3(Math.cos(an) * R, h - Ln / 2, Math.sin(an) * R); T.leaf(p, eq(r.range(-0.05, 0.05), r() * TAU, r.range(-0.07, 0.07)), 0.85, Ln, r.pick(cols).clone().multiplyScalar(0.72 + 0.09 * R), { sway: v => clamp((h - v.y) * 0.5, 0.1, 2.4), emis: 1, stroke: 0.06, snow: 2.3, keepNormal: V3(Math.cos(an) * 0.7, 0.6, Math.sin(an) * 0.7).normalize() }); }
    return T; },
  /** 高竹：直的、随便往哪边歪的、远远探出去的混在一丛里，没有统一的方向 */
  arch: s => { const r = rng(s + 3), T = new Tree(); for (let k = 0; k < 6; k++) { const u = r(), how = u < 0.42 ? 0 : u < 0.71 ? 1 : 2, x = r.range(-1.7, 1.4), z = r.range(-1.8, 1.8), H = how === 2 ? r.range(15, 20) : r.range(10.5, 20), az = how === 2 ? r.range(-0.7, 0.7) : r() * TAU, lean = [r.range(0, 0.9), r.range(0.8, 2.8), r.range(2.4, 5)][how], bend = [r.range(0.3, 1.6), r.range(1, 3.4), r.range(3.4, 7)][how], pw = r.range(2.6, 5), dr = how === 2 ? r.range(0.06, 0.14) : r.range(0.02, 0.07), sw = r.range(-1, 1), rad = r.range(0.05, 0.1), ca = Math.cos(az), sa = Math.sin(az), col = C(r.pick(['#5c8a4a', '#6d9852', '#4e7a48', '#93a45a', '#7f9a50'])), at = f => { const o = lean * f + bend * Math.pow(f, pw), q = sw * Math.sin(f * 2.6); return V3(x + ca * o - sa * q, H * (f - dr * Math.pow(f, 4)), z + sa * o + ca * q); }, N = 10;
      for (let i = 0; i < N; i++) { const f0 = i / N, f1 = (i + 1) / N, a = at(f0), b = at(f1); if (!i) a.y = -0.5; T.limb(a, b, rad * (1.05 - f0 * 0.72), rad * (1.05 - f1 * 0.72), col, { n: 6, stroke: 0.08, snow: 2.4, sway: v => v.y * v.y * 0.008, shade: (v, ly) => (ly > 0 ? 0.62 : 1.12) }, true);
        if (i > 4) for (let q = 0; q < (i > 6 ? 5 : 2); q++) { const ya = r() * TAU, sz = r.range(1.25, 2.15), p = b.clone().add(V3(Math.cos(ya) * sz * 0.42, -sz * 0.24 + r.range(-0.3, 0.3), Math.sin(ya) * sz * 0.5)); T.leaf(p, eq(r.range(-0.5, 0.1), -ya + Math.PI / 2 * r.sign(), r.range(-0.3, 0.3)), sz, sz, C(r.pick(['#5a8a44', '#6f9c4c', '#48743c', '#96b45c'])).multiplyScalar(0.72 + 0.35 * f1), { sway: p.y * p.y * 0.009 + 0.12, emis: 1, stroke: 0.02, snow: 2.7, keepNormal: V3(Math.cos(ya) * 0.4, 1, Math.sin(ya) * 0.4).normalize() }); } } }
    return T; },
  /** 竹：一节一节的竿，梢头弯下，叶成串垂着 */
  bamboo: s => { const r = rng(s), T = new Tree(); for (let k = 0; k < 7; k++) { const x = r.range(-1.7, 1.7), z = r.range(-1.7, 1.7), H = r.range(8, 13.5), an = r() * TAU, bend = r.range(0.8, 2.6), rad = r.range(0.055, 0.085), col = C(r.pick(['#5c8a4a', '#6d9852', '#4e7a48', '#8a9e54'])); const at = f => V3(x + Math.cos(an) * bend * f * f * f, H * (f - 0.06 * f * f * f * f), z + Math.sin(an) * bend * f * f * f), N = 9;
      for (let i = 0; i < N; i++) { const f0 = i / N, f1 = (i + 1) / N, a = at(f0), b = at(f1); if (!i) a.y = -0.4; T.limb(a, b, rad * (1.05 - f0 * 0.7), rad * (1.05 - f1 * 0.7), col, { n: 6, stroke: 0.08, snow: 2.4, sway: v => v.y * v.y * 0.011, shade: (v, ly) => (ly > 0 ? 0.62 : 1.12) }, true);
        if (i > 2) for (let q = 0; q < (i > 5 ? 4 : 2); q++) { const ya = r() * TAU, sz = r.range(1.1, 1.75), p = b.clone().add(V3(Math.cos(ya) * sz * 0.42, -sz * 0.22 + r.range(-0.3, 0.3), Math.sin(ya) * sz * 0.42)); T.leaf(p, eq(r.range(-0.5, 0.1), -ya + Math.PI / 2 * r.sign(), r.range(-0.3, 0.3)), sz, sz, C(r.pick(['#5a8a44', '#6f9c4c', '#48743c', '#8aac58'])).multiplyScalar(0.7 + 0.35 * f1), { sway: p.y * p.y * 0.011 + 0.12, emis: 1, stroke: 0.02, snow: 2.7, keepNormal: V3(Math.cos(ya) * 0.4, 1, Math.sin(ya) * 0.4).normalize() }); } } }
    return T; },
};
/** 芦苇、蒲草：一根一根的茎、垂叶与穗 */
const reedGeo = (s, lo) => { const r = rng(s), W = new GeoBuilder(), L = new GeoBuilder(), cat = s % 3 === 2, sw = v => clamp(v.y, 0, 3.4) * clamp(v.y, 0, 3.4) * 0.16; const cols = ['#a89c62', '#8f9a58', '#b8a86e', '#7f8e50'].map(C);
  for (let i = 0; i < 12; i++) { const x = r.range(-0.8, 0.8), z = r.range(-0.8, 0.8), H = r.range(1.7, 3.3) * (cat ? 0.78 : 1), ya = r() * TAU, lean = r.range(0.06, 0.22), c = r.pick(cols), bl = [r() * TAU, r() * TAU, r() * TAU], bh = [r.range(0.1, 0.3), r.range(0.3, 0.55), r.range(0.45, 0.7)]; const wide = r.range(0.75, 1.1), sp = r(); if (lo && i % 2) continue; const p = V3(x, -0.5, z), k = lo ? 1.8 : 1;
    blade(W, p, ya, H + 0.5, 0.016 * k, lean, c.clone().multiplyScalar(0.85), { sway: sw }, 3); for (let q = 0; q < (lo ? 1 : 3); q++) { const f = bh[q], o = lean * f * f * H; blade(W, V3(x + Math.cos(ya) * o, H * f, z + Math.sin(ya) * o), bl[q], H * 0.42 * wide, 0.03 * k, 0.95, c.clone().multiplyScalar(0.8 + q * 0.12), { sway: sw }, lo ? 2 : 3); }
    const tx = x + Math.cos(ya) * lean * (H + 0.5), tz = z + Math.sin(ya) * lean * (H + 0.5), ty = -0.5 + (H + 0.5) * (1 - lean * 0.55);
    if (cat) { W.add(prim.cyl(lo ? 4 : 7), mat(tx, ty - 0.1, tz, 0, 0, 0, 0.045 * k, 0.34, 0.045 * k), C('#5a3a22'), { sway: sw, stroke: 0.2, snow: 2.3 }); } else { const h = 0.62 + sp * 0.35, w = 0.34 * (lo ? 1.5 : 1), ctr = V3(tx + Math.cos(ya) * 0.1, ty + h * 0.2, tz + Math.sin(ya) * 0.1); for (let q = 0; q < (lo ? 1 : 2); q++) L.add(prim.quad(), new THREE.Matrix4().compose(ctr, eq(0, -ya + q * 1.57, -0.22), V3(w, h, w)), C(r.pick(['#d8c8a4', '#cbb58c', '#e4d8bc'])), { sway: sw, emis: 1, stroke: 0.05, snow: 2.4, center: ctr, keepNormal: V3(0, 0.85, 0.5) }); } }
  if (!L.v) L.add(prim.quad(), mat(0, -4, 0, 0, 0, 0, 0.01), C('#000'), { center: V3(0, -4, 0) }); return { wood: W.build(), leaf: L.build() }; };
const grassGeo = (s, lo) => { const r = rng(s), W = new GeoBuilder(), L = new GeoBuilder(); W.add(prim.box(), mat(0, -3, 0, 0, 0, 0, 0.01), C('#000')); for (let i = 0; i < 5; i++) { const p = V3(r.range(-0.55, 0.55), 0.34, r.range(-0.55, 0.55)), q = eq(r.range(-0.25, 0.25), r() * TAU, 0), h = r.range(0.7, 1.05), c = C(r.pick(['#6f8a48', '#5d7a40', '#86985a'])); if (lo && i % 2) continue; L.add(prim.quad(), new THREE.Matrix4().compose(p, q, V3(1.15, h, 1)), c, { sway: v => clamp(v.y, 0, 1) * 0.5, emis: 1, stroke: 0.02, snow: 2.8, center: p, keepNormal: V3(0, 1, 0.15).normalize() }); } return { wood: W.build(), leaf: L.build() }; };
const LEAFTEX = { grass: 'grass', peach: 'blossom', plum: 'blossom', maple: 'maple', green: 'leaves', bamboo: 'bamboo', arch: 'bamboo', pine: 'pine', willow: 'willow', reed: 'plume', bare: 'leaves' };
const NOWOOD = new Set(['grass']), _base = {}, _lm = {};
/** 每个品种、每个变体只造一次：[近景, 远景] */
export function baseOf(kind, v) { return _base[kind + v] ??= (() => { const s = 16 + v * 31; if (kind === 'reed') return [reedGeo(s, 0), reedGeo(s, 1)]; if (kind === 'grass') return [grassGeo(s, 0), grassGeo(s, 1)]; const T = SPECIES[kind](s); return [T.make(false), T.make(true, 3, kind === 'willow' ? 2 : 1.72)]; })(); }
export const VARS = { peach: 4, maple: 3, green: 2, bare: 2, plum: 3, pine: 3, willow: 2, bamboo: 3, arch: 4, reed: 3, grass: 3 };

const _w = new THREE.Color(1, 1, 1), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _M = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** 被碰到时的弹性摆动：只更新正在动的实例 */
export class Swayer { constructor() { this.a = new Set(); }
  kick(h, k = 1, dir = Math.random() * TAU) { h.kv = Math.min(1.6, (h.kv || 0) * 0.4 + k); h.kt = 0; h.kd = dir; this.a.add(h); }
  update(dt) { for (const h of this.a) { h.kt += dt; const A = h.kv * Math.exp(-h.kt * h.damp); if (A < 0.004) { this.a.delete(h); h.set(0, 0, 0); continue; } const w = Math.sin(h.kt * h.freq) * A; h.set(w * Math.cos(h.kd), w * Math.sin(h.kd), -Math.abs(w)); } } }
export const swayer = new Swayer();

/** 种下一段河岸的一种植物。返回的组可切换远近两档细节 */
export function plant(kind, spots) {
  const group = new THREE.Group(), handles = [], nv = VARS[kind], sets = [], mt = (_lm[kind] ??= (() => { const m = leafMaterial(tex[LEAFTEX[kind]]()); if (/pine|bamboo|arch/.test(kind)) m.defines.EV = 1; m.userData.shared = true; return m; })());
  for (let v = 0; v < nv; v++) {
    const mine = spots.map((s, i) => [s, i]).filter(q => q[1] % nv === v).sort((p, q) => q[0].z - p[0].z), zs = mine.map(q => q[0].z), n = mine.length; if (!n) continue; const B = baseOf(kind, v), gl = iAttr(n), bl = iAttr(n), has = !NOWOOD.has(kind), hasL = kind !== 'bare';
    const wg = has && [share(B[0].wood, { iGlow: gl }), share(B[1].wood, { iGlow: gl })], lg = hasL && [share(B[0].leaf, { iBloom: bl }), share(B[1].leaf, { iBloom: bl })];
    /* 竹竿细而光，用不着木石的颗粒与皴 */ const W = has && new THREE.InstancedMesh(wg[0], kind === 'bamboo' || kind === 'arch' ? variant(solidMaterial(), 'SLIM') : solidMaterial(), n), L = hasL && new THREE.InstancedMesh(lg[0], mt, n);
    mine.forEach(([s, gi], i) => { const put = (rx, rz) => { _q.setFromEuler(_e.set((s.tx || 0), s.rot || 0, (s.tz || 0))); if (rx || rz) _q.premultiply(_q2.setFromEuler(_e.set(rx * 0.09, 0, rz * 0.09))); _M.compose(_p.set(s.x, s.y, s.z), _q, _s.setScalar(s.s || 1)); if (W) W.setMatrixAt(i, _M); if (L) L.setMatrixAt(i, _M); }; put(0, 0); if (W) W.setColorAt(i, _w); if (L) L.setColorAt(i, s.tint ? C(s.tint) : _w); bl.setX(i, s.bloom ?? 1);
      handles[gi] = { get bloom() { return bl.getX(i); }, set bloom(b) { bl.setX(i, b); bl.needsUpdate = true; }, x: s.x, y: s.y, z: s.z, s: s.s || 1, freq: 5.5, damp: 1.3, set: (a, b) => { put(a, b); if (W) W.instanceMatrix.needsUpdate = true; if (L) L.instanceMatrix.needsUpdate = true; } }; });
    for (const [m, g] of [[W, wg], [L, lg]]) if (m) { m.computeBoundingSphere(); m.boundingSphere.radius += 1; if (kind === 'grass') m.layers.set(3); group.add(m); if (kind === 'grass') { m.material = variant(m.material, 'GR'); m.userData.zs = zs; sets.push([m, g]); continue; } /* 远近两档同在，靠溶换过渡 */ const f = new THREE.InstancedMesh(g[1], variant(m.material, 'LF'), n); f.instanceMatrix = m.instanceMatrix; f.instanceColor = m.instanceColor; f.boundingSphere = m.boundingSphere; group.add(f); m.userData.zs = zs; sets.push([m, g, f, m.material, variant(m.material, 'LN'), f.material]); }
  }
  group.userData = { handles, kind, /* 近档只画镜头前六十来米以内的：沿河从近到远排好，画到哪算哪 */ trim: z => { for (const [m] of sets) { const Z = m.userData.zs; let c = 0; while (c < Z.length && Z[c] > z) c++; m.count = c; } }, lod: k => { for (const [m, , f, all, ln, lf] of sets) if (f) { m.visible = !k; m.material = ln; f.material = k ? all : lf; } }, free: () => { for (const [m, g, q] of sets) { g.forEach(unshare); q?.dispose(); m.dispose(); } } }; return group;
}

/* ———————— 荷 ———————— */
let _padMat;
function padMaterial() {
  if (_padMat) return _padMat; _padMat = new THREE.ShaderMaterial({ uniforms: G, vertexColors: true, side: THREE.DoubleSide, vertexShader: COMMON + /* glsl */`
    attribute vec4 iLean; varying vec3 vW,vN,vC,vL; varying float vS;
    void main(){ vC=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
      #endif
      vL=position; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); float tall=step(.3,iLean.w); vS=tall; vec3 nn=normalize(mat3(instanceMatrix)*normal), o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
      if(tall>.5) bendTip(w.xyz,nn,o,iLean); else { w.y+=sin(uTime*1.1+instanceMatrix[3].x*.8)*.012;
      #ifdef PUSH
      Hull U=hullAt(o.xz,iLean.z); vec2 pu=U.pu; w.y-=U.sk*1.1; float l=length(pu); w.xz+=pu; if(l>.001){ vec2 dr=pu/l; float tl=min(l*.32,.42)*.25; w.y-=dot(w.xz-o.xz-pu,dr)*tl; nn.xz+=dr*tl; w.y+=min(l,1.)*.05; }
      #endif
      }
      vN=normalize(nn); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: COMMON + FADE + /* glsl */`
    varying vec3 vW,vN,vC,vL; varying float vS;
    void main(){ if(uClip>1.5){ gl_FragColor=vec4(1.); return; } if(uClip>.5&&vW.y<-.06) discard; melt(vW);
      float r=length(vL.xz), a=atan(vL.z,vL.x); float dc=distance(vW,uCamPos), nr=smoothstep(50.,14.,dc);
      // 叶脉：二十一条主脉，近缘处分叉
      float k=a*21./6.2831; float f=abs(fract(k)-.5); float fk=abs(fract(k*2.+.5)-.5); float wd=.035/max(r,.12); float aa=fwidth(k)*.7+.002; float vein=1.-smoothstep(wd,wd+aa,.5-f); vein=max(vein,(1.-smoothstep(wd*2.2,wd*2.2+aa*2.,.5-fk))*smoothstep(.5,.66,r)*.7); vein*=smoothstep(1.,.86,r)*nr;
      float web=vn(vec2(a*34.,r*42.))*nr; float mott=fbm(vL.xz*3.+vC.xy*9.);
      vec3 b=mix(vec3(.045,.16,.075),vec3(.16,.34,.13),r*.75+mott*.35-.12)*vC; b=mix(b,vec3(.34,.50,.24),vein*.42); b*=.88+.24*web; b=mix(b,vec3(.42,.27,.13),smoothstep(.90,1.,r+mott*.08-.03)*.6); b=mix(b,vec3(.48,.58,.36),smoothstep(.10,.03,r)); b=seaF(b,vW.xz);
      vec3 n=normalize(vN+vec3(cos(a),0.,sin(a))*(vein*.18)*nr); bool bk=!gl_FrontFacing; if(bk){ n=-n; b=b*1.15+vec3(.05,.07,.05); }
      vec3 V=normalize(uCamPos-vW); float sh=shadowAt(vW,vec3(0.,1.,0.)); float nl=dot(n,uLightDir);
      vec3 c=b*(mix(uGndCol,uAmbCol,n.y*.5+.5)*(.72+.28*sh)+uLightCol*(max(nl,0.)*.95*sh+.16)+uFlash*vec3(.5,.55,.7));
      // 逆光透亮
      float tr=pow(max(dot(-V,uLightDir),0.),2.)*.9+max(-nl,0.)*.8; c+=b*vec3(1.25,1.35,.6)*uLightCol*tr*(.35+.65*sh)*(1.-vein*.45);
      // 蜡质高光与雨珠
      vec3 H=normalize(V+uLightDir); c+=uLightCol*pow(max(dot(n,H),0.),34.)*.22*sh; float fr=pow(1.-max(dot(n,V),0.),4.); c+=skyBase(reflect(-V,n))*fr*.32;
      if(uWet>.02&&nr>.05){ vec2 q=vL.xz*13.; vec2 id=floor(q); float h=h21(id+floor(vC.xy*50.)); vec2 o=vec2(h21(id+3.),h21(id+8.))*.5-.25; vec2 dv=fract(q)-.5-o; float R=.10+.20*h*h; float d=length(dv)/R; float on=step(.45,h)*uWet*nr; if(d<1.){ vec3 dn=normalize(vec3(dv.x/R,1.1*sqrt(1.-d*d)+.2,dv.y/R)); float sp=pow(max(dot(normalize(dn),H),0.),60.); c=mix(c,c*.8+skyBase(reflect(-V,dn))*.38+uLightCol*sp*1.6,on*smoothstep(1.,.8,d)); } }
      c+=b*pointLights(vW,n)*1.4; c+=(b+.04)*uPulseCol*pulseAt(vW.xz); gl_FragColor=vec4(applyFog(c,vW),1.); }` });
  _padMat.userData.shared = true; return _padMat;
}
const disc = (R, S) => { const pos = [], idx = [], nor = [], H = (q, a) => 0.17 * q * q - 0.09 * Math.pow(q, 6) + Math.sin(a * 5) * 0.055 * q * q + Math.sin(a * 9 + 1) * 0.03 * q * q * q + Math.sin(a * 16 + 2) * 0.012 * Math.pow(q, 6); for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) { const q = j / R, a = 0.11 + (TAU - 0.22) * i / S; const e = 0.02, hx = (H(q + e, a) - H(q, a)) / e, ht = (H(q, a + e) - H(q, a)) / (e * Math.max(q, 0.1)); const n = V3(-Math.cos(a) * hx + Math.sin(a) * ht, 1, -Math.sin(a) * hx - Math.cos(a) * ht).normalize(); pos.push(Math.cos(a) * q, H(q, a), Math.sin(a) * q); nor.push(n.x, n.y, n.z); } for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i; idx.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g; };
let _pad, _stem; const stemGeo = () => _stem ??= new GeoBuilder().add(new THREE.CylinderGeometry(0.8, 1.15, 1, 5, 7, true), mat(0, -0.5, 0, 0, 0, 0, 0.03, 1, 0.03), C('#5a7a4a'), { stroke: 0.1, shade: v => 0.7 + 0.45 * (v.y + 1) }).build();
/* 每一株的歪斜：杆与梢上的花叶各有一份，数值相同 */
const leans = (S, rad) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(S.length * 4), 4); S.forEach((s, i) => a.setXYZW(i, 0, 0, s.pot ? -1 - i * 0.37 : rad(s), s.h > 0.3 ? s.h : 0)); return a; };
/* 沿河由远到近排好；过了镜头的不必再画 */
const farFirst = S => [...S].sort((a, b) => a.z - b.z);
/** 同一片花叶分两份画：镜头前三十来米内用细的，再远用粗的（各画各的，不重叠）；身后的、倒影和影子里的细档都省掉。
 *  G=[细,粗]，at={每株属性:[数组,几个数]}（按由远到近排），put(i)=>矩阵，tint(i)=>颜色 */
const NEARD = 34;
function twoTier(S, G, mat, at) {
  const n = S.length, rev = {}, fa = {}; for (const k in at) { const [a, w] = at[k]; fa[k] = new THREE.InstancedBufferAttribute(a, w); rev[k] = new THREE.InstancedBufferAttribute(new Float32Array(a.length), w); }
  const F = new THREE.InstancedMesh(share(G[1], fa), mat, n), N = new THREE.InstancedMesh(share(G[0], rev), mat, n); let c = n, q = n, lv = 0;
  const flip = (a, b, w, i) => { const o = (n - 1 - i) * w; for (let k = 0; k < w; k++) b[o + k] = a[i * w + k]; };
  const o = { F, N, /** 改了第 i 株的某个属性 */ set(k, i, ...v) { const w = at[k][1], a = fa[k].array; for (let e = 0; e < v.length; e++) a[i * w + e] = v[e]; flip(a, rev[k].array, w, i); fa[k].needsUpdate = rev[k].needsUpdate = true; }, get: (k, i) => fa[k].array[i * at[k][1]],
    mat(i, M) { F.setMatrixAt(i, M); N.setMatrixAt(n - 1 - i, M); F.instanceMatrix.needsUpdate = N.instanceMatrix.needsUpdate = true; }, tint(i, C) { F.setColorAt(i, C); N.setColorAt(n - 1 - i, C); },
    ready() { for (const k in at) for (let i = 0; i < n; i++) flip(fa[k].array, rev[k].array, at[k][1], i); F.computeBoundingSphere(); F.boundingSphere.radius += 1; N.boundingSphere = F.boundingSphere; },
    past(z) { c = n; while (c > 0 && S[c - 1].z > z) c--; q = 0; const e = Math.min(z, G_CAM()) - NEARD; while (q < c && S[q].z < e) q++; o.lod(lv); }, lod(k) { lv = k; F.count = k ? c : q; F.visible = F.count > 0; /* 细档由近到远排，截掉远处那头 */ N.count = n - q; N.visible = !k && N.count > 0 && q < c; }, free() { unshare(F.geometry); unshare(N.geometry); F.dispose(); N.dispose(); } }; return o;
}
const G_CAM = () => G.uCamPos.value.z;
export function lotusPads(spots) { spots = farFirst(spots); // 带缺口、边缘起伏的叶盘；远处换少面的
  _pad ??= [disc(6, 36), disc(3, 16)]; const grp = new THREE.Group(), handles = [], r = rng(77), n = spots.length, tall = spots.filter(s => s.h > 0.3), LP = leans(spots, s => s.s), LT = leans(tall, s => s.s), T = twoTier(spots, _pad, padMaterial(), { iLean: [LP.array, 4] }), sg = tall.length && share(stemGeo(), { iGlow: iAttr(tall.length), iLean: LT }), sm = tall.length && new THREE.InstancedMesh(sg, variant(variant(solidMaterial(), 'LN'), 'STEM'), tall.length); let ti = 0;
  spots.forEach((s, i) => { const k = s.h > 0.3 ? 2 : 0.2, rx = r.range(-0.14, 0.14) * k, ry = r() * TAU, rz = r.range(-0.14, 0.14) * k; const put = (a, b, dy) => { _q.setFromEuler(_e.set(rx, ry, rz)); if (a || b) _q.premultiply(_q2.setFromEuler(_e.set(a * 0.5, 0, b * 0.5))); _M.compose(_p.set(s.x, s.h + dy * 0.12, s.z), _q, _s.setScalar(s.s)); T.mat(i, _M); }; put(0, 0, 0); const v = r.range(0.75, 1.2), old = !s.pot && r() < 0.035; /* 偶尔一片开始发黄 */ T.tint(i, old ? new THREE.Color(v * 1.45, v * 1.02, v * 0.8) : new THREE.Color(v * r.range(0.85, 1.2), v, v * r.range(0.8, 1.1)));
    if (s.h > 0.3) { _M.compose(_p.set(s.x, s.h, s.z), _q.identity(), _s.set(1, s.h + 0.6, 1)); sm.setMatrixAt(ti, _M); sm.setColorAt(ti, _w); ti++; } const q = ti - 1, up = s.h > 0.3; handles[i] = { x: s.x, y: s.h, z: s.z, s: s.s, freq: s.h > 0.3 ? 9 : 12, damp: 2.6, set: (a, b, d) => { if (up) { T.set('iLean', i, -b * 0.5, a * 0.5); LT.setXY(q, -b * 0.5, a * 0.5); LT.needsUpdate = true; } else put(a, b, d); } }; });
  T.ready(); grp.add(T.F, T.N); if (sm) { sm.computeBoundingSphere(); grp.add(sm); }
  grp.userData = { handles, kind: 'pad', past: T.past, lod: k => { T.lod(k); if (sm) sm.visible = !k; }, free: () => { T.free(); if (sm) { unshare(sg); sm.dispose(); } } }; return grp;
}

/** 荷花：花瓣在着色器中绽放。iB=0 含苞，1 盛开 */
import { G, COMMON, VERT_HEAD } from '../core/glsl.js';
let _lotusMat;
const _lotusGeo = [];
/** 花的品种：[瓣身, 瓣尖, 尖色从多高处起（越大越只染尖）, 瓣宽, 重瓣, 莲蓬色] */
const LOTUS = {
  pink: ['#fbe8e9', '#ee8aa4', 2.3, 1, 0, '#d9b645'], white: ['#f6f5ea', '#fffdf6', 1.5, 1.05, 0, '#dcc04c'], pale: ['#fdf0ee', '#f4a6b9', 2.0, 1.03, 0, '#d9b645'], blush: ['#fcf6f1', '#ec809c', 5, 1.02, 0, '#d9b645'], jade: ['#f3f6e4', '#d3e3b4', 2.6, 1.04, 0, '#c6c060'], double: ['#fce9ec', '#f08aa8', 1.7, 0.92, 1, '#d9b645'], seed: ['#8f9c56', '#8f9c56', 1, 0, 0, '#8a9a4c'],
  lilyW: ['#fbfaf2', '#f6f2ec', 2, 0.62, 0, '#f0c83c'], lilyV: ['#eae6f4', '#b9aedd', 1.6, 0.6, 0, '#f0c83c'], lilyP: ['#f8dfe4', '#e59ab4', 1.6, 0.62, 0, '#f0c83c'] };
/* 以粉为主，一片水面一个调子：粉荷渐渐淡成浅粉，再浓回来；白瓣红尖、重瓣、纯白都只偶尔一朵 */
const kindAt = (s, r) => { if (s.v) return s.v; if (s.pot) return 'pink'; if (r() < 0.06) return 'seed'; const n = noise2(s.z * 0.022 + 31, 7.3) + (noise2(s.x * 0.09, s.z * 0.09 + 5) - 0.5) * 0.12, u = r(); return u < 0.03 ? 'white' : u < 0.07 ? 'double' : u < 0.14 ? 'blush' : n + (r() - 0.5) * 0.08 < 0.52 ? 'pink' : 'pale'; };
const lotusGeo = (lo = 0) => _lotusGeo[lo] ??= (() => { // lo：远处、倒影与影子里用的少面花。position.x 是横向 -1..1，形状都在着色器里定
  const pos = [], nor = [], col = [], pa = [], idx = [], jr = rng(5); let v = 0;
  const layers = [[8, 1.0, 1.0], [7, 0.93, 0.66], [6, 0.8, 0.36], [lo ? 0 : 7, 0.6, 0.16]]; // 最后一圈只有重瓣的才有
  layers.forEach(([n, L, open], li) => { for (let i = 0; i < n; i++) { const az = (i + li * 0.5 + jr.range(-0.13, 0.13)) / n * TAU, op = open + jr.range(-0.07, 0.07), ln = L * jr.range(0.93, 1.05), U = lo ? 4 : li > 2 ? 4 : 7, W = lo || li > 2 ? 2 : 4; const s0 = v; for (let a = 0; a <= U; a++) for (let b = 0; b <= W; b++) { const t = Math.pow(a / U, 0.92), w = b / W * 2 - 1; pos.push(w, t * ln, 0); nor.push(0, 0, ln); col.push(1, 1, 1); pa.push(az, op, t, li); v++; } for (let a = 0; a < U; a++) for (let b = 0; b < W; b++) { const q = s0 + a * (W + 1) + b; idx.push(q, q + 1, q + W + 1, q + 1, q + W + 2, q + W + 1); } } });
  // 莲蓬
  const N = 10; const c0 = v; pos.push(0, 0.3, 0); nor.push(0, 1, 0); col.push(1, 1, 1); pa.push(0, 0, 0, 9); v++; for (let i = 0; i <= N; i++) { const a = i / N * TAU; pos.push(Math.cos(a) * 0.17, 0.3, Math.sin(a) * 0.17); nor.push(0, 1, 0); col.push(0.88, 0.9, 0.9); pa.push(0, 0, 0, 9); v++; pos.push(Math.cos(a) * 0.08, 0.02, Math.sin(a) * 0.08); nor.push(Math.cos(a), 0.3, Math.sin(a)); col.push(0.66, 0.75, 0.8); pa.push(0, 0, 0, 9); v++; } for (let i = 0; i < (lo ? 0 : 26); i++) { const a = i / 26 * TAU, R = 0.2 + (i % 3) * 0.035, w = 0.008, hh = 0.36 + (i % 4) * 0.025, q = v; for (const [rr, y, sd] of [[0.09, 0.08, -1], [0.09, 0.08, 1], [R, hh, -1.6], [R, hh, 1.6]]) { pos.push(Math.cos(a) * rr - Math.sin(a) * w * sd, y, Math.sin(a) * rr + Math.cos(a) * w * sd); nor.push(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4); const t = y > 0.2; col.push(t ? 1.12 : 1.1, t ? 0.95 : 1.05, t ? 0.4 : 0.9); pa.push(0, 0, 0, 10); v++; } idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } for (let i = 0; i < N; i++) { const a = c0 + 1 + i * 2; idx.push(c0, a + 2, a, a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aPet', new THREE.Float32BufferAttribute(pa, 4)); g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius = 1.6; return g; })();
/** 荷花：花瓣在着色器里绽放。bloom=0 含苞，1 盛开；每朵另有自己肯开到的程度 to */
export function lotusFlowers(spots) { spots = farFirst(spots);
  const n = spots.length, r = rng(31 + Math.round(Math.abs(spots[0].z)) % 997), LF = leans(spots, s => s.s * 0.8), B = new Float32Array(n), V = new Float32Array(n * 4), P = new Float32Array(n * 3);
  _lotusMat ??= new THREE.ShaderMaterial({ uniforms: { ...G }, vertexColors: true, side: THREE.DoubleSide, vertexShader: COMMON + /* glsl */`
    attribute vec4 aPet; attribute float iBloom; attribute vec4 iLean,iVar; attribute vec3 iPod; varying vec3 vW,vN,vC; varying float vB,vT,vX; float BL;
    void main(){ vX=position.x; vec3 p,n; vec3 body=iVar.rgb, tip=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
      tip=instanceColor;
      #endif
      float kd=floor(iVar.a), wide=fract(iVar.a)*2.; BL=iBloom*(1.-.8*uQtr.x-.3*uQtr.z); vB=BL; vT=aPet.z;
      if(aPet.w<8.){ float L=normal.z, t=aPet.z, u=position.x, b=smoothstep(aPet.w*.11,1.,BL);
        if(wide<.02||(aPet.w>2.5&&kd<8.)) { gl_Position=vec4(2.,2.,2.,1.); vW=vN=vC=vec3(0.); return; }
        float dw=mod(kd,8.); /* 尖色起处 */
        // 瓣形：基部收，过半最宽，梢头一点尖
        float hw=.315*L*wide*(.30+.70*smoothstep(0.,.52,t))*(1.-pow(t,3.4)); float x=u*hw, cup=u*u*hw*.62;
        // 弧度：外层铺开、内层半拢，都像一只浅碗；最梢头再轻轻往外一翻
        float th=mix(.10,1.46*pow(aPet.y,.62),pow(b,.72)), cv=mix(-.55,-.44+.10*aPet.y,b); float s=p_s(t,L), a=th+cv*s+.26*b*smoothstep(.76,1.,t);
        float r=.08+s*sin(a)-cup*cos(a)*.8, h=.05+s*cos(a)+cup*sin(a)*.8;
        float ru=.25*sin(3.1416*pow(t,.72))*(1.-aPet.w*.12)+.055*(1.-t)-cup*.35; r=mix(ru,r,b); h=mix(.04+s*1.02,h,b); x*=mix(.80-.30*t,1.,b);
        vec2 dir=vec2(cos(aPet.x),sin(aPet.x)); p=vec3(dir.x*r-dir.y*x,h,dir.y*r+dir.x*x);
        n=normalize(vec3(-dir.x*cos(a),sin(a),-dir.y*cos(a))+vec3(dir.y,0.,-dir.x)*u*.75);
        vC=mix(body,tip,clamp(pow(t,dw)*(.92+.2*u*u)+.12*u*u*t,0.,1.)); vC*=mix(vec3(.93,1.,.86),vec3(1.),smoothstep(0.,.22,t));
      } else { float pod=step(wide,.02), k=max(smoothstep(.25,.8,BL),pod), big=1.+pod*.75; if(pod>.5&&aPet.w>9.5){ gl_Position=vec4(2.,2.,2.,1.); vW=vN=vC=vec3(0.); return; } p=vec3(position.x*k*big,.06+(position.y-.02)*k*(1.+pod*.35),position.z*k*big); n=normal; vC=color*iPod; }
      { float gw=smoothstep(0.,.72,BL); p*=mix(.54,1.,gw); p.xz*=mix(.86,1.,gw); } { float hs=fract(sin(dot(iVar.rgb+instanceMatrix[3].xyz,vec3(12.9,3.1,78.2)))*437.5); p*=1.-max(uQtr.w,step(hs,.6)*smoothstep(0.,1.,uQtr.z)); } // 花苞小而瘦，随着绽开才长足
      vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vec3 nn=normalize(mat3(instanceMatrix)*n); bendTip(w.xyz,nn,(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz,iLean);
      vN=nn; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`.replace('void main', 'float p_s(float t,float L){ return t*L; }\n    void main'), fragmentShader: COMMON + FADE + /* glsl */`
    varying vec3 vW,vN,vC; varying float vB,vT,vX;
    void main(){ if(uClip>1.5){ gl_FragColor=vec4(1.); return; } if(uClip>.5&&vW.y<-.06) discard; melt(vW); vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
      // 瓣上的细脉：从基部散开、到梢头又收拢
      float ve=.5+.5*cos(vX*30.), aa=fwidth(vX*30.); vec3 vc=vC*(1.-.10*ve*smoothstep(2.2,.6,aa)*smoothstep(.05,.4,vT)*(1.-smoothstep(.8,1.,vT)));
      vec3 c=inkLight(vc,n,vW,0.,.3); float tb=pow(max(dot(normalize(vW-uCamPos),uLightDir),0.),2.); c+=vc*uLightCol*(.16+.75*tb*gSh); c+=vC*vec3(1.,.80,.70)*vB*(1.-vT)*.26; c+=vC*.05*vB; gl_FragColor=vec4(applyFog(c,vW),1.); }` });
  _lotusMat.userData.shared = true;
  const T = twoTier(spots, [lotusGeo(), lotusGeo(1)], _lotusMat, { iBloom: [B, 1], iLean: [LF.array, 4], iVar: [V, 4], iPod: [P, 3] }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const handles = spots.map((s, i) => { const lily = s.h < 0.3, k = kindAt(s, r), K = LOTUS[k], body = C(K[0]), pod = C(K[5]), ti = lily ? 0.05 : 0.16; q.setFromEuler(e.set(r.range(-ti, ti), r() * TAU, r.range(-ti, ti))); M.compose(V3(s.x, s.h, s.z), q, V3(s.s, s.s, s.s)); T.mat(i, M); T.tint(i, C(K[1]));
    V.set([body.r, body.g, body.b, Math.min(6, Math.round(K[2])) + (K[4] ? 8 : 0) + Math.min(0.99, K[3] / 2)], i * 4); P.set([pod.r, pod.g, pod.b], i * 3);
    // 有的只肯含着，有的半开，也有开透了的：各是各的样子
    const u = r(), to = k === 'seed' ? 1 : s.bloom === 0.9 && s.pot ? 0.9 : u < 0.2 ? r.range(0.02, 0.2) : u < 0.42 ? r.range(0.36, 0.55) : u < 0.78 ? r.range(0.6, 0.84) : r.range(0.88, 1); B[i] = k === 'seed' ? 1 : s.pot ? to : to * (r() < 0.6 ? 1 : r.range(0.25, 0.7));
    return { x: s.x, y: s.h, z: s.z, s: s.s, to, freq: 7, damp: 1.5, set(a, b) { T.set('iLean', i, -b * 0.5, a * 0.5); LF.setXY(i, -b * 0.5, a * 0.5); LF.needsUpdate = true; }, get bloom() { return T.get('iBloom', i); }, set bloom(b) { T.set('iBloom', i, b); } }; });
  T.ready(); const grp = new THREE.Group(); grp.add(T.F, T.N); grp.userData.handles = handles;
  const sg = share(stemGeo(), { iGlow: iAttr(n), iLean: LF }), sm = new THREE.InstancedMesh(sg, variant(variant(solidMaterial(), 'LN'), 'STEM'), n); spots.forEach((s, i) => { M.compose(V3(s.x, s.h + 0.05, s.z), q.identity(), V3(1.2, s.h + 0.7, 1.2)); sm.setMatrixAt(i, M); sm.setColorAt(i, _w); }); sm.computeBoundingSphere(); grp.add(sm);
  grp.userData.kind = 'lotus'; grp.userData.past = T.past; grp.userData.lod = k => { sm.visible = !k; T.lod(k); }; grp.userData.free = () => { T.free(); unshare(sg); sm.dispose(); }; return grp;
}

/** 乱石 */
let _rock; const rockGeo = () => _rock ??= (() => {
  const g0 = new THREE.IcosahedronGeometry(1, 3), P = g0.attributes.position; for (let i = 0; i < P.count; i++) { const v = V3().fromBufferAttribute(P, i), n = Math.sin(v.x * 3.1 + 1) * 0.12 + Math.sin(v.z * 4.3) * 0.1 + Math.sin(v.y * 5 + v.x * 3) * 0.08 + Math.sin(v.x * 11 + v.z * 9) * 0.03; v.multiplyScalar(1 + n); v.y *= 0.72; P.setXYZ(i, v.x, v.y, v.z); }
  { const N = g0.attributes.normal; for (let i = 0; i < P.count; i++) { const v = V3().fromBufferAttribute(P, i), e = Math.sin(v.x * 9) * 0.22 + Math.sin(v.z * 11 + 2) * 0.18; v.set(v.x + e, v.y * 1.7, v.z - e).normalize(); N.setXYZ(i, v.x, v.y, v.z); } }
  return new GeoBuilder().add(g0, mat(), C('#ffffff'), { stroke: 0.9, snow: 3 }).build(); })();
export function rocks(spots, color = '#5a5c5e') {
  const g = share(rockGeo(), { iGlow: iAttr(spots.length) }), m = new THREE.InstancedMesh(g, solidMaterial(), spots.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), r = rng(3);
  spots.forEach((s, i) => { q.setFromEuler(e.set(r.range(-0.4, 0.4), s.rot || 0, r.range(-0.4, 0.4))); M.compose(V3(s.x, s.y, s.z), q, V3(s.s * r.range(0.8, 1.3), s.s * r.range(0.6, 1.2), s.s)); m.setMatrixAt(i, M); m.setColorAt(i, C(color).multiplyScalar(r.range(0.75, 1.2))); }); m.computeBoundingSphere(); const grp = new THREE.Group(); grp.add(m);
  grp.userData = { kind: 'rock', handles: spots.map(s => ({ x: s.x, y: s.y, z: s.z, s: s.s, freq: 1, damp: 9, set() {} })), lod() {}, free() { unshare(g); m.dispose(); } }; return grp;
}
