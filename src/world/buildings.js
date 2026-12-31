import * as THREE from 'three';
import { GeoBuilder, prim, mat, stick, V3, C, TAU, rng } from '../core/util.js';
import { solidMaterial, G, COMMON, VERT_HEAD } from '../core/glsl.js';
import { tex } from './textures.js';
import { Z0, TOP, WOODS, box, sub, post, facade, hip, rail, bench, fringe, lantern, dougong } from './timber.js';

const wood = '#5a2a20', dark = '#2a1e1a', tile = '#2e343e', wall = '#cfc8b8', stone = '#6a6c70';

/** 飞檐屋顶：檐角起翘；檐底封一块天花 */
function roof(b, { w, d, h, y, x = 0, z = 0, curl = 0.5, color = tile, n = 4, rd = 0, lite = false, ceil = 0.7 }) {
  const small = w < 2; hip(b, { w, d, h, y, x, z, curl, c: color, n, rd: n === 4 ? rd : 0, lite: lite || small, pitch: small ? 0.22 : 0.4, tip: !small, wood: small ? '#5a5c60' : undefined });
  if (w > 2) { if (n === 4) b.add(prim.box(), mat(x, y + 0.02, z, 0, 0, 0, w * ceil, 0.06, d * ceil), C('#76533a'), { stroke: 0.5, snow: 0 }); else { const q = ceil * 0.5 / Math.cos(Math.PI / n); b.add(prim.cyl(n), mat(x, y + 0.02, z, 0, Math.PI / n, 0, w * q, 0.06, d * q), C('#76533a'), { stroke: 0.5, snow: 0 }); } } return b;
}
const mesh = b => { const m = new THREE.Mesh(b.ranked(), solidMaterial()); return m; };

/** 溪亭：六角水榭。原木的柱枋，檐下一圈斗拱与挂落，三面美人靠 */
export function pavilion({ lit = true } = {}) {
  const b = new GeoBuilder(), R = 3.1, W = WOODS[1], A = R * Math.cos(Math.PI / 6), S = R; b.add(prim.cyl(6), mat(0, 0.22, 0, 0, 0, 0, 4.05, 0.44, 4.05), C('#8a8880'), { stroke: 0.8 }); b.add(prim.cyl(6), mat(0, 0.46, 0, 0, 0, 0, 4.2, 0.1, 4.2), C('#a3a096'), { stroke: 0.7 }); b.add(prim.cyl(6), mat(0, 0.54, 0, 0, 0, 0, 3.6, 0.08, 3.6), C(W.board), { stroke: 0.8 });
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, m = (i + 1) / 6 * TAU, x = Math.sin(a) * R, z = Math.cos(a) * R, q = sub(b, Math.sin(m) * A, 0, Math.cos(m) * A, m); post(b, x, 0.55, z, 3.15, 0.15, W.col); b.add(prim.cyl(5), mat(x, -1.4, z, 0, 0, 0, 0.2, 3.2, 0.2), C('#5a4a3c'));
    box(q, 0, 3.58, 0, S + 0.3, 0.22, 0.16, W.beam, Z0); box(q, 0, 3.26, 0, S, 0.1, 0.1, W.beam, Z0); fringe(q, S - 0.34, 3.2, W, 0.36); for (const u of [-0.5, 0, 0.5]) dougong(q, u * S, 3.69, 0, u ? 0.62 : 0.7, u ? W.col : W.board); if (i !== 2 && i !== 5) bench(q, -S / 2 + 0.12, S / 2 - 0.12, 0.56, 0, W); else for (let k = 0; k < 3; k++) box(q, 0, 0.4 - k * 0.2, 0.98 + k * 0.34, 1.7, 0.2, 0.4, '#97938a', { stroke: 0.7 }); }
  roof(b, { w: 9.0, d: 9.0, h: 2.9, y: 3.95, curl: 1.15, n: 6, color: '#3e464c', ceil: 0.72 }); b.add(new THREE.LatheGeometry([[0.34, 0], [0.4, 0.1], [0.22, 0.2], [0.3, 0.34], [0.34, 0.5], [0.2, 0.72], [0.07, 0.86], [0.03, 1.12], [0, 1.14]].map(p => new THREE.Vector2(...p)), 14), mat(0, 6.72, 0), C('#8a6f48'), { stroke: 0.4 });
  /* 亭心一张石桌，几只鼓凳 */ b.add(prim.cyl(16), mat(0, 1.24, 0, 0, 0, 0, 0.58, 0.08, 0.58), C('#a39f94'), { stroke: 0.6 }); b.add(prim.taper(10, 1.25), mat(0, 0.9, 0, 0, 0, 0, 0.2, 0.62, 0.2), C('#8f8b80'), { stroke: 0.6 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5; b.add(new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.23, 0.2], [0.17, 0.42], [0, 0.42]].map(p => new THREE.Vector2(...p)), 12), mat(Math.sin(a) * 1.05, 0.58, Math.cos(a) * 1.05), C('#97938a'), { stroke: 0.6 }); }
  if (lit) { lantern(b, 0, 3.9, 0, 1.35, 1.7, '#ffa050'); for (let i = 0; i < 6; i += 2) { const a = (i + 0.5) / 6 * TAU; lantern(b, Math.sin(a) * 4.1, 3.95, Math.cos(a) * 4.1, 0.85, 1.9, '#ff9a48'); } }
  const g = new THREE.Group(); g.add(mesh(b)); return g;
}

/** 石拱桥：开口朝 z */
export function archBridge({ span = 26, rise = 8.5, width = 5, name = '枫桥' } = {}) {
  const b = new GeoBuilder(), N = 26, R = span / 2; const c = C(stone);
  const arch = a => V3(-Math.cos(a) * R, Math.sin(a) * rise * 0.86 - 0.4, 0); const deck = x => 1.2 + (rise + 0.6 - 1.2) * Math.pow(Math.cos(x / (R + 9) * Math.PI / 2), 1.35); const r = rng(4);
  for (const sz of [-1, 1]) { const z = sz * width / 2; const X = R + 9, M = 44; const pos = [], idx = []; for (let i = 0; i <= M; i++) { const x = -X + 2 * X * i / M; const top = deck(x); const low = Math.abs(x) < R ? Math.sin(Math.acos(-x / R)) * rise * 0.86 - 0.4 : -3; pos.push(x, Math.min(low, top - 0.4), z, x, top, z); } for (let i = 0; i < M; i++) { const q = i * 2; if (sz > 0) idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); b.add(g, mat(), c, { stroke: 0.9 });
    for (let i = 0; i < M; i += 2) { const x = -X + 2 * X * i / M, x2 = -X + 2 * X * (i + 2) / M; b.add(prim.box(), mat(x, deck(x) + 0.55, z, 0, 0, 0, 0.26, 1.2, 0.26), C('#80828a')); stick(b, V3(x, deck(x) + 0.85, z), V3(x2, deck(x2) + 0.85, z), 0.1, 0.1, C('#7a7c84'), { n: 4 }); }
    for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI, p = arch(a); b.add(prim.box(), mat(p.x * 1.03, p.y * 1.03 + 0.2, z + sz * 0.06, 0, 0, Math.PI / 2 - a, span * Math.PI / 2 / N * 0.8, 0.75, 0.16), C('#8a8c92').multiplyScalar(r.range(0.8, 1.05)), { stroke: 0.6 }); } }
  for (let i = 0; i < N; i++) { const p = arch(i / N * Math.PI), q = arch((i + 1) / N * Math.PI), m = p.clone().add(q).multiplyScalar(0.5); b.add(prim.box(), mat(m.x, m.y, 0, 0, 0, Math.atan2(q.y - p.y, q.x - p.x), p.distanceTo(q) * 1.05, 0.2, width), C('#54565c'), { stroke: 0.8 }); }
  for (let i = 0; i < 40; i++) { const X = R + 9, x = -X + 2 * X * (i + 0.5) / 40; b.add(prim.box(), mat(x, deck(x), 0, 0, 0, 0, 2 * X / 40 * 1.02, 0.25, width), C('#6e7076'), { stroke: 0.7 }); }
  const g = new THREE.Group(); g.add(mesh(b));
  return g;
}
function plaqueMat(map) { return new THREE.ShaderMaterial({ uniforms: { ...G, uMap: { value: map } }, vertexColors: false, vertexShader: COMMON + `varying vec2 vUv; varying vec3 vW,vN; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: COMMON + `uniform sampler2D uMap; varying vec2 vUv; varying vec3 vW,vN; void main(){ vec3 b=pow(texture2D(uMap,vUv).rgb,vec3(2.2)); vec3 c=inkLight(b,normalize(vN),vW,0.,0.)+b*.25; gl_FragColor=vec4(applyFog(c,vW),1.); }` }); }

/** 木殿：石台基、檐廊、隔扇、斗拱。two 为重檐 */
function hall(b, x, z, w, d, h, { two = false, rh = 3, base = 1, y = 0, W = WOODS[0], r, T = tile, glow = 1, br = 0.8 } = {}) {
  const y0 = y + base, bays = Math.max(3, Math.round(w / 2.7) | 1), bw = w / bays, F = Array.from({ length: bays }, (_, i) => i === 0 || i === bays - 1 ? 'win' : 'door'), sd = Math.max(2, Math.round(d / 2.8)), q = sub(b, x, 0, z), o = { W, r, glow, lit: () => true, lat: 2 };
  box(q, 0, y + base / 2 - 1, 0, w + 3.2, base + 2, d + 3.2, '#8d8a82', { stroke: 0.85, snow: 1 }); box(q, 0, y0 - 0.05, 0, w + 3.5, 0.14, d + 3.5, '#a6a298', { stroke: 0.7, snow: 1 }); const ns = Math.max(2, Math.round(base / 0.2)); for (let i = 0; i < ns; i++) box(q, 0, y + base * (1 - (i + 0.5) / ns), d / 2 + 1.9 + i * 0.34, Math.min(5, w * 0.4), base / ns, 0.36, '#aba79c', { stroke: 0.7 });
  const iw = w - 1.6, id = d - 1.8; facade(sub(b, x, 0, z + id / 2), { w: iw, H: h, y: y0, bays: F, ...o, open: true }); facade(sub(b, x, 0, z - id / 2, Math.PI), { w: iw, H: h, y: y0, bays: F.map(() => 'wall'), ...o, lite: true }); for (const s of [-1, 1]) facade(sub(b, x + s * iw / 2, 0, z, s * Math.PI / 2), { w: id, H: h, y: y0, bays: Array.from({ length: sd }, (_, i) => i % 2 ? 'wall' : 'win'), ...o, ends: false });
  /* 檐廊 */ const ring = (cw, cd, yy, hh, nn, mm, cr, bs) => { for (const s of [-1, 1]) { const a = sub(b, x, 0, z + s * cd / 2, s > 0 ? 0 : Math.PI), c = sub(b, x + s * cw / 2, 0, z, s * Math.PI / 2); for (const [f, L, n] of [[a, cw, nn], [c, cd, mm]]) { if (cr) for (let i = f === a ? 0 : 1; i <= (f === a ? n : n - 1); i++) post(f, -L / 2 + i * L / n, yy, 0, hh, cr, W.col); box(f, 0, yy + hh - 0.14, 0, L + 0.5, 0.27, 0.2, W.beam, Z0); box(f, 0, yy + hh + 0.02, 0.02, L + 0.6, 0.08, 0.34, W.board, Z0); if (cr) box(f, 0, yy + hh - 0.52, 0, L, 0.12, 0.12, W.beam, Z0); if (s > 0 || f === c) for (let i = 0; i <= n * 2; i++) dougong(f, -L / 2 + i * L / n / 2, yy + hh + 0.06, 0.02, bs, i % 2 ? W.board : W.col, f === a && s > 0 && !!cr); } } };
  ring(w, d, y0, h, bays, sd, 0.19, br); if (bw > 2) for (let i = 0; i < bays; i++) fringe(sub(b, x - w / 2 + (i + 0.5) * bw, 0, z + d / 2), bw - 0.42, y0 + h - 0.6, W, 0.38); /* 匾 */ box(q, 0, y0 + h - 0.7, d / 2 + 0.32, 1.9, 0.72, 0.08, '#33201a', Z0, 0.2); for (const s of [-1, 1]) { box(q, 0, y0 + h - 0.7 + s * 0.36, d / 2 + 0.35 + s * 0.07, 2.0, 0.07, 0.1, '#b08a44', Z0, 0.2); box(q, s * 0.98, y0 + h - 0.7, d / 2 + 0.35, 0.07, 0.74, 0.1, '#b08a44', Z0, 0.2); }
  let yy = y0 + h + 0.36 * br; if (two) { roof(b, { w: w + 5.0, d: d + 5.0, h: 2.3, y: yy, x, z, curl: 1.2, color: T, rd: 0.35 }); const w2 = w * 0.78, d2 = d * 0.74, y2 = yy + 0.9, h2 = 2.1; for (const [ry, L, ox, oz, n] of [[0, w2, 0, d2 / 2, bays], [Math.PI, w2, 0, -d2 / 2, bays], [Math.PI / 2, d2, w2 / 2, 0, sd], [-Math.PI / 2, d2, -w2 / 2, 0, sd]]) facade(sub(b, x + ox, 0, z + oz, ry), { w: L, H: h2, y: y2, bays: Array(n).fill('win'), ...o, lat: 3, lite: true, ends: !!oz }); ring(w2, d2, y2, h2, bays, sd, 0, br * 0.9); yy = y2 + h2 + 0.34 * br; roof(b, { w: w2 + 4.8, d: d2 + 4.8, h: rh, y: yy, x, z, curl: 1.4, color: T, rd: 0.42 }); } else roof(b, { w: w + 4.2, d: d + 4.2, h: rh, y: yy, x, z, curl: 1.1, color: T, rd: 0.36 });
}
/** 木塔：八角，层层出檐，每层一圈平坐栏杆 */
function pagoda(b, x, z, y, n, R, H, { W = WOODS[0], T = tile, taper = 0.09, glow = 1.1 } = {}) {
  b.add(prim.cyl(8), mat(x, y - 0.6, z, 0, Math.PI / 8, 0, R * 1.5, 1.6, R * 1.5), C('#8d8a82'), { stroke: 0.85 }); y += 0.2;
  for (let i = 0; i < n; i++) { const s = 1 - i * taper, r = R * s, h = H * (1 - i * 0.045), A = r * Math.cos(Math.PI / 8), S = 2 * r * Math.sin(Math.PI / 8); b.add(prim.cyl(8), mat(x, y + h / 2, z, 0, Math.PI / 8, 0, r * 0.97, h, r * 0.97), C(W.board).multiplyScalar(0.9), { stroke: 0.8, snow: 0 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, q = sub(b, x + Math.sin(a) * A, 0, z + Math.cos(a) * A, a), c = a + Math.PI / 8; b.add(prim.cyl(6), mat(x + Math.sin(c) * r, y + h / 2, z + Math.cos(c) * r, 0, 0, 0, 0.11 * s + 0.03, h, 0.11 * s + 0.03), C(W.col), Z0); box(q, 0, y + h - 0.12, 0.03, S + 0.1, 0.2, 0.14, W.beam, Z0); box(q, 0, y + h * 0.18, 0.02, S, 0.08, 0.08, W.beam, Z0); const ww = S * (k % 2 ? 0.42 : 0.58), hh = h * (k % 2 ? 0.34 : 0.52), cy = y + h * 0.2 + hh / 2 + (k % 2 ? h * 0.14 : 0); box(q, 0, cy, 0.01, ww, hh, 0.05, '#ffbc70', { emis: glow, ...Z0 }); for (let u = -1; u <= 1; u++) box(q, u * ww * 0.27, cy, 0.05, 0.035, hh, 0.03, W.lat, Z0); for (const e of [-1, 0, 1]) box(q, 0, cy + e * hh / 2, 0.05, ww + 0.1, 0.05, 0.05, W.lat, Z0); if (i < 5) { dougong(q, 0, y + h, 0.02, 0.55 * s, W.board, false); dougong(sub(b, x + Math.sin(c) * r, 0, z + Math.cos(c) * r, c), 0, y + h, 0, 0.55 * s, W.col, false); } if (i) { const Rr = r + 0.34, A2 = Rr * Math.cos(Math.PI / 8), S2 = 2 * Rr * Math.sin(Math.PI / 8), p = sub(b, x + Math.sin(a) * A2, 0, z + Math.cos(a) * A2, a); for (const v of [0.08, 0.3, 0.5]) box(p, 0, y + v, 0, S2, 0.05, 0.05, W.col, Z0); for (let u = 0; u < 3; u++) box(p, (u / 2 - 0.5) * S2 * 0.98, y + 0.27, 0, 0.05, 0.54, 0.05, W.col, Z0); } }
    const e = 0.2 * s; roof(b, { w: (r + 1.5 * s + 0.2) * 1.86, d: (r + 1.5 * s + 0.2) * 1.86, h: i === n - 1 ? 1.9 : 1.05, y: y + h + e, x, z, curl: 0.62, n: 8, lite: true, color: T, ceil: 0.5 }); y += h + e + 0.5; if (i < n - 1) b.add(prim.cyl(8), mat(x, y - 0.06, z, 0, Math.PI / 8, 0, (r * (1 - taper) + 0.42), 0.12, (r * (1 - taper) + 0.42)), C(W.board), { stroke: 0.7, snow: 1 }); }
  y += 1.0; stick(b, V3(x, y, z), V3(x, y + 3.2, z), 0.12, 0.04, C('#a8843c')); b.add(prim.sphere(10, 7), mat(x, y + 0.25, z, 0, 0, 0, 0.42, 0.24, 0.42), C('#a8843c')); for (let i = 0; i < 5; i++) b.add(new THREE.TorusGeometry(0.42 - i * 0.055, 0.05, 5, 14), mat(x, y + 0.75 + i * 0.38, z, Math.PI / 2), C('#b8944c')); b.add(prim.sphere(8, 6), mat(x, y + 3.2, z, 0, 0, 0, 0.13, 0.2, 0.13), C('#c8a050'));
}
/** 夯土矮墙：木柱分段，压一道瓦檐 */
function fence(b, x0, z0, x1, z1, y, c, T, W) { const L = Math.hypot(x1 - x0, z1 - z0), q = sub(b, (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0)), n = Math.max(1, Math.round(L / 3.2)); box(q, 0, y + 0.2, 0, L, 0.7, 0.62, '#8d8a82', { stroke: 0.9 }); box(q, 0, y + 1.35, 0, L, 1.75, 0.42, c, { stroke: 0.45, snow: 0 }); for (let i = 0; i <= n; i++) box(q, -L / 2 + i * L / n, y + 1.3, 0, 0.2, 2.1, 0.54, W.col, Z0); box(q, 0, y + 2.28, 0, L + 0.2, 0.16, 0.56, W.beam, Z0); for (const s of [-1, 1]) box(q, 0, y + 2.5, s * 0.33, L + 0.5, 0.09, 0.82, T, { snow: 3, stroke: 0.6 }, s * 0.46); box(q, 0, y + 2.7, 0, L + 0.6, 0.16, 0.2, C(T).multiplyScalar(0.75), { snow: 3 }); }

/** 寺：山门、大殿、七级木塔 */
export function temple() {
  const g = new THREE.Group(), b = new GeoBuilder(), r = rng(41), W = WOODS[0], T = '#3a4148', wallC = '#c79c52';
  hall(b, 0, -13, 13.5, 8.6, 4.3, { two: true, rh: 3.6, base: 1.3, W, r, T }); hall(b, 0, 7, 7.5, 4.6, 3.5, { rh: 2.5, base: 0.7, W, r, T, br: 0.65 });
  for (const s of [-1, 1]) { fence(b, s * 5, 7, s * 16, 7, 0, wallC, T, W); fence(b, s * 16, 7, s * 16, -20, 0, wallC, T, W); }
  pagoda(b, -9.5, -27, 0, 7, 2.75, 2.9, { W: WOODS[2], T });
  g.add(mesh(b)); return g;
}
/** 雪岭古寺：正面朝 +z。重檐大殿、两厢、钟楼、五级木塔，窗里总有灯 */
export function snowTemple() {
  const b = new GeoBuilder(), r = rng(77), W = WOODS[0], T = '#3a434e', wallC = '#b98f54';
  b.add(prim.box(), mat(0, -3.4, -1, 0, 0, 0, 38, 8, 36), C('#7c7a74'), { stroke: 0.95, snow: 1 });
  hall(b, 0, -8, 14.5, 9, 4.6, { two: true, rh: 3.8, base: 1.6, y: 0.6, W, r, T, glow: 0.75, br: 0.9 }); hall(b, 0, 11, 7.8, 4.4, 3.5, { rh: 2.6, base: 0.7, y: 0.6, W, r, T, glow: 0.75, br: 0.65 });
  for (const s of [-1, 1]) { const q = sub(b, s * 13, 0, 2, -s * Math.PI / 2); hall(q, 0, 0, 7.4, 4.8, 3, { rh: 2.2, base: 0.6, y: 0.6, W: WOODS[2], r, T, glow: 0.75, br: 0.6 }); fence(b, s * 4.6, 12.6, s * 18.4, 12.6, 0.6, wallC, T, W); fence(b, s * 18.4, 12.6, s * 18.4, -15, 0.6, wallC, T, W); }
  { /* 钟楼：下层木屋，上层敞着，挂一口铜钟 */ const x = 13.5, z = -11, q = sub(b, x, 0, z); for (let k = 0; k < 4; k++) facade(sub(b, x + Math.sin(k * Math.PI / 2) * 2.3, 0, z + Math.cos(k * Math.PI / 2) * 2.3, k * Math.PI / 2), { w: 4.6, H: 2.7, y: 0.6, bays: k ? ['wall', 'wall'] : ['wall', 'door'], W, r, glow: 0.7, lite: true, ends: !(k % 2) }); box(q, 0, 3.38, 0, 5.6, 0.16, 5.6, W.board, TOP); for (let k = 0; k < 4; k++) { const p = sub(b, x + Math.sin(k * Math.PI / 2) * 2.6, 0, z + Math.cos(k * Math.PI / 2) * 2.6, k * Math.PI / 2); rail(p, -2.6, 2.6, 3.46, 0, W, 0.7, 1); box(p, 0, 6.3, -0.6, 4.5, 0.24, 0.18, W.beam, Z0); for (const u of [-2, 0, 2]) dougong(p, u, 6.42, -0.6, 0.7, W.board); } for (const p of [-1, 1]) for (const u of [-1, 1]) post(b, x + p * 2, 3.46, z + u * 2, 2.95, 0.17, W.col, { base: false }); b.add(new THREE.LatheGeometry([[0.86, -1.9], [0.8, -1.4], [0.7, -0.5], [0.45, -0.1], [0, 0]].map(p => new THREE.Vector2(...p)), 18), mat(x, 6.2, z), C('#7e7a50'), { stroke: 0.4, snow: 0 }); roof(b, { w: 7.8, d: 7.8, h: 2.8, y: 6.7, x, z, curl: 1.15, color: T }); }
  pagoda(b, -13.5, -12, 0.6, 5, 2.35, 2.8, { W: WOODS[2], T, taper: 0.11, glow: 0.8 });
  b.add(new THREE.LatheGeometry([[0.4, 0], [0.75, 0.3], [0.8, 0.75], [0.62, 0.95], [0.7, 1.05]].map(p => new THREE.Vector2(...p)), 16), mat(0, 0.7, 4.4), C('#5c5a4a'), { stroke: 0.4 });
  const g = new THREE.Group(); g.add(mesh(b)); return g;
}
/** 钟楼：钟与撞木独立可动 */
export function belfry() {
  const g = new THREE.Group(), b = new GeoBuilder(); b.add(prim.box(), mat(0, 0.6, 0, 0, 0, 0, 8.4, 1.8, 8.4), C(stone), { stroke: 0.9 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.add(prim.cyl(10), mat(x * 2.9, 4.1, z * 2.9, 0, 0, 0, 0.22, 5.4, 0.22), C(wood), { stroke: 0.3 }); }
  for (const s of [-1, 1]) { stick(b, V3(-2.9, 6.6, s * 2.9), V3(2.9, 6.6, s * 2.9), 0.17, 0.17, C(wood)); stick(b, V3(s * 2.9, 6.6, -2.9), V3(s * 2.9, 6.6, 2.9), 0.17, 0.17, C(wood)); } stick(b, V3(-2.9, 6.7, 0), V3(2.9, 6.7, 0), 0.2, 0.2, C(dark));
  roof(b, { w: 10.6, d: 10.6, h: 3.4, y: 6.8, curl: 1.25 }); b.add(prim.sphere(10, 8), mat(0, 10.4, 0, 0, 0, 0, 0.3, 0.45, 0.3), C('#8a6a40')); for (const x of [-1, 1]) b.add(prim.sphere(10, 8), mat(x * 3.3, 5.7, 3.3, 0, 0, 0, 0.26, 0.34, 0.26), C('#ff9a48'), { emis: 2.4, stroke: 0, snow: 0 });
  g.add(mesh(b));
  const bell = new THREE.Group(); bell.position.set(0, 6.4, 0); const bb = new GeoBuilder(); bb.add(new THREE.LatheGeometry([[1.06, -3.15], [1.12, -3.05], [1.02, -2.7], [0.93, -1.9], [0.86, -1.1], [0.72, -0.62], [0.4, -0.42], [0, -0.36]].map(p => new THREE.Vector2(...p)), 24), mat(), C('#6a6a48'), { stroke: 0.6 }); for (const y of [-2.75, -1.75, -0.95]) bb.add(new THREE.TorusGeometry(y > -1 ? 0.84 : y > -2 ? 0.95 : 1.05, 0.03, 5, 28), mat(0, y, 0, Math.PI / 2), C('#8a8a58')); stick(bb, V3(0, -0.4, 0), V3(0, 0.2, 0), 0.09, 0.09, C('#3a3a30')); bell.add(mesh(bb)); g.add(bell);
  const log = new THREE.Group(); log.position.set(0, 6.4, 3.4); const lb = new GeoBuilder(); stick(lb, V3(0, -2.6, -1.35), V3(0, -2.6, 2.2), 0.2, 0.2, C('#7a5a3a'), { n: 10 }); lb.add(prim.cyl(10), mat(0, -2.6, -1.35, Math.PI / 2, 0, 0, 0.2, 0.02, 0.2), C('#9a7a50')); for (const z of [-0.6, 1.4]) stick(lb, V3(0, -2.6, z), V3(0, 0.2, z), 0.02, 0.02, C('#c8b890'), { n: 4 }); log.add(mesh(lb)); g.add(log);
  g.userData = { bell, log }; return g;
}
/** 水乡小屋 */
export function house(seed = 1) {
  const r = rng(seed), b = new GeoBuilder(); const w = r.range(5, 8), d = r.range(4, 5.5), h = r.range(2.8, 4.6); b.add(prim.box(), mat(0, h / 2 - 0.6, 0, 0, 0, 0, w, h + 1.2, d), C(wall).multiplyScalar(r.range(0.72, 0.95)), { stroke: 0.55 });
  const n = Math.round(w / 2.2); for (let i = 0; i < n; i++) if (r() < 0.72) b.add(prim.box(), mat(-w / 2 + w * (i + 0.5) / n, h * 0.55, d / 2 + 0.02, 0, 0, 0, 0.9, 1.1, 0.06), C('#ffb35c'), { emis: r() < 0.6 ? 1.2 : 0.25, stroke: 0, snow: 0 });
  // 人字坡顶
  for (const s of [-1, 1]) b.add(prim.box(), mat(0, h + 0.62, s * d * 0.29, s * 0.52, 0, 0, w + 0.9, 0.14, d * 0.72), C(tile), { stroke: 0.9, shade: v => 0.75 + 0.4 * Math.abs(Math.sin(v.x * 7)) }); stick(b, V3(-w / 2 - 0.6, h + 1.42, 0), V3(w / 2 + 0.6, h + 1.42, 0), 0.13, 0.13, C('#20242c'), { n: 5 }); for (const s of [-1, 1]) { b.add(prim.box(), mat(s * (w / 2 - 0.02), h + 0.5, 0, 0, 0, 0, 0.28, 1.5, d * 0.62), C(wall).multiplyScalar(0.85)); }
  const g = new THREE.Group(); g.add(mesh(b)); return g;
}
/** 岸边石灯笼 */
export function stoneLamp() { const b = new GeoBuilder(); b.add(prim.cyl(6), mat(0, 0.15, 0, 0, 0, 0, 0.42, 0.3, 0.42), C(stone)); b.add(prim.cyl(6), mat(0, 0.8, 0, 0, 0, 0, 0.14, 1.1, 0.14), C(stone)); b.add(prim.box(), mat(0, 1.55, 0, 0, 0, 0, 0.44, 0.42, 0.44), C('#ffb35c'), { emis: 1.8, stroke: 0, snow: 0 }); roof(b, { w: 1.2, d: 1.2, h: 0.45, y: 1.78, curl: 0.12, color: '#5a5c60' }); const g = new THREE.Group(); g.add(mesh(b)); return g; }
export { plaqueMat };
