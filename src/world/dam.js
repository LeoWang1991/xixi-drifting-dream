import * as THREE from 'three';
import { GeoBuilder, V3, C, TAU, lerp, noise2, rng, mat, prim, stick } from '../core/util.js';
import { solidMaterial } from '../core/glsl.js';
import { cx, hw, height } from './river.js';

/* 河狸的坝：从岸边弯出来一道，围住一小湾静水。枝条压着枝条，中间糊着泥；有一段还没垒好 */
export const DAM = 952, GAP = 0.6; const H = 7.2, CO = V3();
/** 坝顶：t 从 0 到 1；zb 是 s=952 处的世界 z */
export const crest = (t, zb, o = CO) => { const z = zb + lerp(H, -H, t) * 1, w = cx(zb) + hw(zb); return o.set(w + 2.7 - 4.2 * Math.pow(Math.sin(t * Math.PI), 0.8), 0.3 + 0.12 * noise2(t * 9, 4.2) - 0.24 * Math.exp(-(((t - GAP) / 0.07) ** 2)), z); };
/** 坝面有多高（离坝远了就很低） */
export function damH(x, z, zb) { if (Math.abs(z - zb) > H + 1.5) return -9; let m = 1e9, y = 0; for (let i = 0; i <= 24; i++) { const p = crest(i / 24, zb), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; y = p.y; } } return y - 0.52 * m; }
export function* dam(ch, taken) {
  if (DAM < ch.s0 || DAM >= ch.s0 + 120) return; const zb = ch.z0 - (DAM - ch.s0), r = rng(952), b = new GeoBuilder(), P = t => crest(t, zb, V3()), O = { stroke: 0.55, snow: 0.8, gloss: 0 };
  for (let i = 0; i <= 8; i++) { const p = P(i / 8); taken.push([p.x, p.z, 1.3]); }
  // 泥芯：一道高低不平的土埂
  const N = 44, V = [], I = []; for (let i = 0; i <= N; i++) { const t = i / N, p = P(t), q = P(Math.min(1, t + 0.01)), a = P(Math.max(0, t - 0.01)), T = q.sub(a).normalize(); for (let j = 0; j <= 6; j++) { const u = (j / 6 - 0.5) * 2, w = 1.15 + 0.25 * noise2(t * 14, u + 3); V.push(p.x - T.z * u * w, p.y - 0.06 - 0.95 * u * u * w + 0.07 * noise2(t * 40, u * 3 + 9), p.z + T.x * u * w); } } for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j; I.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(3) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } b.add(g, mat(), C('#463a2c'), O); yield;
  // 枝：外坡的斜插着朝水里，坝顶的横七竖八压着；粗的在下，细的在上；有的剥了皮，白生生的
  const TONE = ['#7a6a55', '#8b7c66', '#6a5743', '#9a8d78', '#5c4a38'], br = (a, e, w, c) => { const m = a.clone().lerp(e, 0.5).add(V3(r.range(-0.07, 0.07), r.range(-0.03, 0.07), r.range(-0.07, 0.07))); stick(b, a, m, w, w * 0.88, c, { n: 5, ...O }); stick(b, m, e, w * 0.88, w * 0.55, c, { n: 5, ...O }); };
  for (let i = 0; i < 250; i++) { const t = r.range(0.015, 0.985), thin = Math.exp(-(((t - GAP) / 0.06) ** 2)); if (r() < thin * 0.75) continue; const p = P(t), q = P(Math.min(1, t + 0.02)), T = q.sub(p).normalize(), S = V3(-T.z, 0, T.x), k = i / 250, pale = r() < 0.17, c = C(pale ? '#cdb78f' : r.pick ? r.pick(TONE) : TONE[i % 5]).multiplyScalar(r.range(0.85, 1.12)), L = r.range(0.7, 1.9) * (k < 0.4 ? 1.15 : 0.85), w = r.range(0.016, 0.034) * (k < 0.4 ? 1.5 : 1);
    if (r() < 0.62) { const sg = r() < 0.72 ? -1 : 1, top = p.clone().addScaledVector(S, sg * r.range(-0.25, 0.25)).addScaledVector(T, r.range(-0.3, 0.3)); top.y += r.range(0.02, 0.2); const ft = top.clone().addScaledVector(S, sg * L * 0.72).addScaledVector(T, r.range(-0.6, 0.6)); ft.y = top.y - L * r.range(0.42, 0.62); br(ft, top, w, c); }
    else { const u = r.range(-0.7, 0.7), a = r.range(-0.7, 0.7), d = T.clone().multiplyScalar(Math.cos(a)).addScaledVector(S, Math.sin(a)), m = p.clone().addScaledVector(S, u); m.y += 0.05 - 0.55 * u * u + k * 0.1; const e = r.range(-0.12, 0.16); br(m.clone().addScaledVector(d, -L / 2).add(V3(0, -e / 2, 0)), m.clone().addScaledVector(d, L / 2).add(V3(0, e / 2, 0)), w, c); }
    if (i % 40 === 39) yield; }
  // 岸上啃倒的小树：桩子削成铅笔头，旁边一地木屑
  const w0 = cx(zb) + hw(zb); for (const [o, dz, k] of [[5.4, -3.4, 1], [6.3, 1.6, 0.8], [4.9, 4.6, 0.65]]) { const x = w0 + o, z = zb + dz, y = height(x, z), R0 = 0.13 * k; b.add(prim.cyl(9), mat(x, y + 0.13 * k, z, 0, 0, 0, R0, 0.34 * k, R0), C('#5e4c3a'), O); b.add(prim.cone(9), mat(x, y + 0.39 * k, z, 0, 0, 0, R0 * 0.97, 0.2 * k, R0 * 0.97), C('#dcc08c'), { ...O, snow: 1 }); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r.range(0.14, 0.42); const X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; b.add(prim.box(), mat(X, height(X, Z) + 0.012, Z, r.range(-0.3, 0.3), a, 0, 0.05, 0.012, 0.025), C('#d8bc8a'), O); } taken.push([x, z, 0.7]); }
  { const A = V3(w0 + 5.1, 0, zb - 3.2), E = V3(w0 + 2.6, 0, zb + 0.2); A.y = height(A.x, A.z) + 0.16; E.y = Math.max(0.1, height(E.x, E.z) + 0.16); br(A, E, 0.085, C('#67543f')); b.add(prim.cone(8), mat(A.x + 0.06, A.y, A.z - 0.08, 0, Math.atan2(A.x - E.x, A.z - E.z), 0, 0.08, 0.16, 0.08).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), C('#dcc08c'), O); for (const [f, s] of [[0.5, 1], [0.66, -1], [0.82, 1]]) { const p = A.clone().lerp(E, f); stick(b, p, p.clone().add(V3(s * 0.45 - 0.2, 0.3, 0.45)), 0.03, 0.012, C('#6d5a44'), { n: 5, ...O }); } }
  const geo = b.build(), m = new THREE.Mesh(geo, solidMaterial()); ch.own.push(geo); ch.add(m); yield;
}
