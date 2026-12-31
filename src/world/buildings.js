import * as THREE from 'three';
import { GeoBuilder, prim, mat, stick, V3, C, TAU, rng } from '../core/util.js';
import { solidMaterial, G, COMMON, VERT_HEAD } from '../core/glsl.js';
import { tex } from './textures.js';

const wood = '#5a2a20', dark = '#2a1e1a', tile = '#2e343e', wall = '#cfc8b8', stone = '#6a6c70';

/** 飞檐屋顶：檐角起翘 */
function roof(b, { w, d, h, y, x = 0, z = 0, curl = 0.5, color = tile, n = 4, over = 1 }) {
  const seg = 8, rad = 8; const pos = [], idx = [], nor = []; const per = n === 4 ? 4 : n;
  for (let s = 0; s < per; s++) { const a0 = (s - 0.5) / per * TAU + (n === 4 ? 0 : 0), a1 = (s + 0.5) / per * TAU; const c = 1 / Math.cos(Math.PI / per); const p0 = [Math.sin(a0) * c, Math.cos(a0) * c], p1 = [Math.sin(a1) * c, Math.cos(a1) * c]; const base = pos.length / 3;
    for (let j = 0; j <= rad; j++) for (let i = 0; i <= seg; i++) { const u = i / seg, v = j / rad; const R = v, e = Math.pow(Math.abs(u * 2 - 1), 3) * curl * Math.pow(v, 3); const px = (p0[0] + (p1[0] - p0[0]) * u) * R * (1 + e * 0.12), pz = (p0[1] + (p1[1] - p0[1]) * u) * R * (1 + e * 0.12); const yy = h * Math.pow(1 - v, 1.55) + e; pos.push(px * w / 2, yy, pz * d / 2); }
    for (let j = 0; j < rad; j++) for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i; idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); }
    // 垂脊
    for (let j = 0; j < rad; j++) { const f = k => { const v = k / rad, e = curl * Math.pow(v, 3); return V3(p1[0] * v * (1 + e * 0.12) * w / 2 + x, y + h * Math.pow(1 - v, 1.55) + e + 0.05, p1[1] * v * (1 + e * 0.12) * d / 2 + z); }; stick(b, f(j), f(j + 1), 0.09, 0.09, C('#20242c'), { n: 4 }); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  b.add(g, mat(x, y, z), C(color), { stroke: 0.7, shade: v => 0.8 + 0.35 * Math.abs(Math.sin((Math.abs(v.x - x) > Math.abs(v.z - z) ? v.z : v.x) * 6)) });
  /* 檐下的天花：把墙头与屋面之间的空当封住 */ if (w > 2) { if (n === 4) b.add(prim.box(), mat(x, y + 0.03, z, 0, 0, 0, w * 0.9, 0.07, d * 0.9), C('#4a3426'), { stroke: 0.4, snow: 0 }); else { const q = 0.45 / Math.cos(Math.PI / per); b.add(prim.cyl(per), mat(x, y + 0.03, z, 0, Math.PI / per, 0, w * q, 0.07, d * q), C('#4a3426'), { stroke: 0.4, snow: 0 }); } } return b;
}
const mesh = b => { const m = new THREE.Mesh(b.build(), solidMaterial()); return m; };

/** 溪亭：六角水榭 */
export function pavilion({ lit = true } = {}) {
  const b = new GeoBuilder(), R = 3.1; b.add(prim.cyl(6), mat(0, 0.25, 0, 0, 0, 0, 4, 0.5, 4), C(stone), { stroke: 0.8 }); b.add(prim.cyl(6), mat(0, 0.55, 0, 0, 0, 0, 3.7, 0.12, 3.7), C('#7a5a40'));
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, x = Math.sin(a) * R, z = Math.cos(a) * R; b.add(prim.cyl(9), mat(x, 2.1, z, 0, 0, 0, 0.15, 3.2, 0.15), C(wood), { stroke: 0.3 }); const a2 = (i + 1.5) / 6 * TAU, x2 = Math.sin(a2) * R, z2 = Math.cos(a2) * R; stick(b, V3(x, 3.55, z), V3(x2, 3.55, z2), 0.11, 0.11, C(wood)); stick(b, V3(x, 3.3, z), V3(x2, 3.3, z2), 0.05, 0.05, C(dark)); if (i !== 2) { stick(b, V3(x, 1.25, z), V3(x2, 1.25, z2), 0.06, 0.06, C(wood)); stick(b, V3(x, 0.95, z), V3(x2, 0.95, z2), 0.035, 0.035, C(wood)); for (let k = 1; k < 6; k++) { const p = V3(x, 0.6, z).lerp(V3(x2, 0.6, z2), k / 6); stick(b, p, p.clone().setY(1.25), 0.025, 0.025, C(wood), { n: 4 }); } } b.add(prim.cyl(5), mat(x, -1.4, z, 0, 0, 0, 0.2, 3.2, 0.2), C('#3a3230')); }
  roof(b, { w: 9.4, d: 9.4, h: 2.7, y: 3.7, curl: 0.95, n: 6 }); b.add(prim.sphere(10, 8), mat(0, 6.65, 0, 0, 0, 0, 0.24, 0.32, 0.24), C('#8a6a40'));
  b.add(prim.cyl(10), mat(0, 1.0, 0, 0, 0, 0, 0.7, 0.09, 0.7), C('#6a6c70')); b.add(prim.cyl(8), mat(0, 0.8, 0, 0, 0, 0, 0.2, 0.4, 0.2), C('#6a6c70'));
  if (lit) for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; b.add(prim.sphere(10, 8), mat(Math.sin(a) * 4.0, 3.25, Math.cos(a) * 4.0, 0, 0, 0, 0.2, 0.26, 0.2), C('#ff9a48'), { emis: 2.4, stroke: 0, snow: 0 }); }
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

/** 寺：山门、大殿、钟楼、七级浮屠 */
export function temple() {
  const g = new THREE.Group(), b = new GeoBuilder();
  const hall = (x, z, w, d, h, s = 1) => { b.add(prim.box(), mat(x, 0.5, z, 0, 0, 0, w + 3, 1, d + 3), C(stone), { stroke: 0.8 }); b.add(prim.box(), mat(x, 1 + h / 2, z, 0, 0, 0, w * 0.88, h, d * 0.85), C('#b8923a'), { stroke: 0.3 }); const n = Math.round(w / 2.4); for (let i = 0; i <= n; i++) for (const sz of [-1, 1]) b.add(prim.cyl(8), mat(x - w / 2 + w * i / n, 1 + h / 2, z + sz * d / 2, 0, 0, 0, 0.17, h, 0.17), C(wood)); for (let i = 0; i < n; i++) b.add(prim.box(), mat(x - w / 2 + w * (i + 0.5) / n, 1 + h * 0.45, z + d * 0.43, 0, 0, 0, w / n * 0.6, h * 0.62, 0.06), C('#ffae58'), { emis: 1.15, stroke: 0, snow: 0 }); roof(b, { w: w + 4.6, d: d + 4.6, h: 3.4 * s, y: 1 + h, x, z, curl: 1.1 }); b.add(prim.box(), mat(x, 1 + h + 3.4 * s, z, 0, 0, 0, w * 0.45, 0.4, 0.4), C('#20242c')); };
  hall(0, -14, 14, 9, 4.6); hall(0, 6, 7, 4, 3.6, 0.8);
  // 黄墙
  for (const [x, z, w, d] of [[-10, 6, 12, 0.6], [10, 6, 12, 0.6], [-16, -7, 0.6, 26], [16, -7, 0.6, 26]]) { b.add(prim.box(), mat(x, 1.4, z, 0, 0, 0, w, 2.8, d), C('#c0963c'), { stroke: 0.35 }); b.add(prim.box(), mat(x, 2.95, z, 0, 0, 0, w + 0.7, 0.3, d + 0.7), C(tile)); }
  // 浮屠
  { const x = -9.5, z = -26; let y = 0; for (let i = 0; i < 7; i++) { const s = 1 - i * 0.095, h = 3.1 * (1 - i * 0.04); b.add(prim.cyl(8), mat(x, y + h / 2, z, 0, 0.39, 0, 2.7 * s, h, 2.7 * s), C('#a88a5a'), { stroke: 0.3 }); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.add(prim.box(), mat(x + Math.sin(a) * 2.52 * s, y + h * 0.48, z + Math.cos(a) * 2.52 * s, 0, a, 0, 0.62 * s, h * 0.46, 0.08), C('#ffb060'), { emis: 1.3, stroke: 0, snow: 0 }); } roof(b, { w: 8.6 * s, d: 8.6 * s, h: 1.0, y: y + h, x, z, curl: 0.55, n: 8 }); y += h + 0.42; } stick(b, V3(x, y, z), V3(x, y + 3.4, z), 0.16, 0.05, C('#c8a050')); for (let i = 0; i < 4; i++) b.add(prim.sphere(8, 5), mat(x, y + 0.6 + i * 0.6, z, 0, 0, 0, 0.42 - i * 0.08, 0.12, 0.42 - i * 0.08), C('#c8a050')); }
  g.add(mesh(b)); return g;
}
/** 雪岭古寺：正面朝 +z。重檐大殿、两厢、钟楼、五级小塔，窗里总有灯 */
export function snowTemple() {
  const b = new GeoBuilder(), RED = '#8e3a28', col = '#7a2a1c', T = '#343c48', win = (x, y, z, w, h, ry = 0) => { b.add(prim.box(), mat(x, y, z, 0, ry, 0, w, h, 0.08), C('#ffb464'), { emis: 0.7, stroke: 0, snow: 0 }); const c = Math.cos(ry), s = Math.sin(ry); for (let i = 1; i < 5; i++) b.add(prim.box(), mat(x + c * (i / 5 - 0.5) * w + s * 0.06, y, z - s * (i / 5 - 0.5) * w + c * 0.06, 0, ry, 0, 0.06, h, 0.06), C('#4a241a'), { stroke: 0, snow: 0 }); for (const q of [-0.5, 0, 0.5]) b.add(prim.box(), mat(x + s * 0.06, y + q * h, z + c * 0.06, 0, ry, 0, w + 0.1, 0.08, 0.08), C('#4a241a'), { stroke: 0, snow: 0 }); };
  b.add(prim.box(), mat(0, -3.4, -1, 0, 0, 0, 38, 8, 36), C('#7c7a74'), { stroke: 0.95, snow: 1 });
  const brackets = (x, y, z, w, d) => { const n = Math.round(w / 1.5), m = Math.round(d / 1.5); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.add(prim.box(), mat(x - w / 2 + w * i / n, y, z + s * (d / 2 + 0.35), 0, 0, 0, 0.32, 0.42, 0.9), C(i % 2 ? '#3a6a64' : '#b0843c'), { stroke: 0.2, snow: 0 }); for (let i = 0; i <= m; i++) for (const s of [-1, 1]) b.add(prim.box(), mat(x + s * (w / 2 + 0.35), y, z - d / 2 + d * i / m, 0, 0, 0, 0.9, 0.42, 0.32), C(i % 2 ? '#3a6a64' : '#b0843c'), { stroke: 0.2, snow: 0 }); };
  const hall = (x, z, w, d, h, { two = false, rh = 3, base = 1 } = {}) => { b.add(prim.box(), mat(x, 0.6 + base / 2, z, 0, 0, 0, w + 3.4, base, d + 3.4), C('#9a978e'), { stroke: 0.8 }); const y0 = 0.6 + base; for (let i = 0; i < 5; i++) b.add(prim.box(), mat(x, 0.6 + base * (1 - (i + 0.5) / 5), z + d / 2 + 1.9 + i * 0.34, 0, 0, 0, Math.min(5, w * 0.4), base / 5, 0.36), C('#a5a298'), { stroke: 0.7 }); b.add(prim.box(), mat(x, y0 + h / 2, z, 0, 0, 0, w * 0.93, h, d * 0.88), C(RED), { stroke: 0.3, snow: 0 }); const n = Math.round(w / 2.6); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { b.add(prim.cyl(10), mat(x - w / 2 + w * i / n, y0 + h / 2, z + s * d / 2, 0, 0, 0, 0.2, h, 0.2), C(col), { stroke: 0.2, snow: 0 }); b.add(prim.cyl(8), mat(x - w / 2 + w * i / n, y0 + 0.1, z + s * d / 2, 0, 0, 0, 0.32, 0.2, 0.32), C('#9a978e')); } for (let i = 0; i < n; i++) win(x - w / 2 + w * (i + 0.5) / n, y0 + h * 0.48, z + d * 0.44 + 0.03, w / n * 0.66, h * 0.7); for (const s of [-1, 1]) win(x + s * w * 0.468, y0 + h * 0.5, z, d * 0.34, h * 0.5, s * Math.PI / 2); brackets(x, y0 + h - 0.1, z, w, d); let y = y0 + h; if (two) { roof(b, { w: w + 6, d: d + 6, h: 2.3, y, x, z, curl: 1.15, color: T }); const w2 = w * 0.74, d2 = d * 0.7; b.add(prim.box(), mat(x, y + 1.9, z, 0, 0, 0, w2, 2.6, d2), C(RED), { stroke: 0.3, snow: 0 }); const k = Math.round(w2 / 2); for (let i = 0; i < k; i++) win(x - w2 / 2 + w2 * (i + 0.5) / k, y + 2.55, z + d2 / 2 + 0.04, w2 / k * 0.6, 0.7); brackets(x, y + 3.1, z, w2, d2); y += 3.3; roof(b, { w: w2 + 5.6, d: d2 + 5.4, h: rh, y, x, z, curl: 1.35, color: T }); } else roof(b, { w: w + 4.4, d: d + 4.4, h: rh, y, x, z, curl: 0.95, color: T }); const rw = (two ? w * 0.74 : w) * 0.44; b.add(prim.box(), mat(x, y + rh + 0.05, z, 0, 0, 0, rw, 0.42, 0.42), C('#262c36')); for (const s of [-1, 1]) stick(b, V3(x + s * rw / 2, y + rh + 0.1, z), V3(x + s * (rw / 2 + 0.35), y + rh + 0.95, z), 0.2, 0.08, C('#b8904c'), { n: 5 }); };
  hall(0, -8, 15, 9, 4.8, { two: true, rh: 3.9, base: 1.6 }); hall(0, 11, 7.5, 4, 3.6, { rh: 2.6, base: 0.7 }); hall(-12.5, 2, 5, 7, 3, { rh: 2.3, base: 0.6 }); hall(12.5, 2, 5, 7, 3, { rh: 2.3, base: 0.6 });
  for (const s of [-1, 1]) { b.add(prim.box(), mat(s * 11.4, 2, 12.5, 0, 0, 0, 14.4, 2.8, 0.6), C('#b8803a'), { stroke: 0.35, snow: 0 }); b.add(prim.box(), mat(s * 11.4, 3.5, 12.5, 0, 0, 0, 14.9, 0.34, 1.3), C(T)); b.add(prim.box(), mat(s * 18.5, 2, -1, 0, 0, 0, 0.6, 2.8, 27.6), C('#b8803a'), { stroke: 0.35, snow: 0 }); b.add(prim.box(), mat(s * 18.5, 3.5, -1, 0, 0, 0, 1.3, 0.34, 28), C(T)); }
  { const x = 13.5, z = -11; b.add(prim.box(), mat(x, 1.7, z, 0, 0, 0, 5.4, 2.6, 5.4), C(RED), { stroke: 0.4 }); for (const p of [-1, 1]) for (const q of [-1, 1]) b.add(prim.cyl(8), mat(x + p * 2, 4.7, z + q * 2, 0, 0, 0, 0.17, 3.6, 0.17), C(col), { snow: 0 }); b.add(new THREE.LatheGeometry([[0.86, -1.9], [0.8, -1.4], [0.7, -0.5], [0.45, -0.1], [0, 0]].map(p => new THREE.Vector2(...p)), 18), mat(x, 6.2, z), C('#6e6a44'), { stroke: 0.4, snow: 0 }); roof(b, { w: 8.2, d: 8.2, h: 2.8, y: 6.4, x, z, curl: 1.1, color: T }); }
  { const x = -13.5, z = -12; let y = 0.6; for (let i = 0; i < 5; i++) { const s = 1 - i * 0.12, h = 2.9 * (1 - i * 0.05); b.add(prim.cyl(8), mat(x, y + h / 2, z, 0, 0.39, 0, 2.3 * s, h, 2.3 * s), C('#a06a44'), { stroke: 0.3, snow: 0 }); for (let k = 0; k < 8; k += 2) { const a = k / 8 * TAU; b.add(prim.box(), mat(x + Math.sin(a) * 2.16 * s, y + h * 0.46, z + Math.cos(a) * 2.16 * s, 0, a, 0, 0.7 * s, h * 0.48, 0.1), C('#ffb464'), { emis: 0.8, stroke: 0, snow: 0 }); } roof(b, { w: 7.4 * s, d: 7.4 * s, h: 1.0, y: y + h, x, z, curl: 0.6, n: 8, color: T }); y += h + 0.4; } stick(b, V3(x, y, z), V3(x, y + 2.8, z), 0.14, 0.04, C('#c8a050')); }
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
