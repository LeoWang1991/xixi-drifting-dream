import * as THREE from 'three';
import { V3, C, TAU, prim, mat, GeoBuilder, noise2, smooth } from '../core/util.js';
import { blob, el, limb } from '../core/blob.js';
import { rgb, mix, once } from './critters.js';

/** 丹顶鹤与天鹅的身子。都朝 -z；颈是活的，由 fowl 每帧弯出来，所以头和身分开做 */
const O = { snow: 4, stroke: 0.06 }, Q = { stroke: 0, snow: 4 };
const bits = (g, f) => { const b = new GeoBuilder(); if (g) b.add(g, mat(), C('#fff'), O); f(b); return b.build(); };
const eye = (b, x, y, z, r) => { for (const s of [-1, 1]) b.add(prim.sphere(7, 5), mat(s * x, y, z, 0, 0, 0, r), C('#0c0a08'), Q); };
const WHITE = '#f4f1ea', SOFT = '#d9d6d0', INK = '#24242a';

/* 鹤：身子前高后低，尾上垂着一蓬墨色的飞羽 */
export const craneBody = () => once('craneB', () => blob([el(0, 1.02, -0.02, 0.125, 0.14, 0.27, 0.07, [0.24, 0, 0]), el(0, 1.07, -0.18, 0.085, 0.11, 0.12, 0.07), limb([0, 1.05, 0.12], [0, 0.9, 0.38], 0.1, 0.035, 0.07),
  ...[-1, 1].flatMap(s => [el(s * 0.075, 1.04, 0.05, 0.07, 0.105, 0.24, 0.02, [0.3, s * 0.06, 0]), limb([s * 0.05, 1.03, 0.2], [s * 0.06, 0.76, 0.42], 0.055, 0.012, 0.03), limb([s * 0.02, 1.02, 0.24], [s * 0.025, 0.72, 0.36], 0.05, 0.01, 0.03), limb([s * 0.085, 0.98, 0.16], [s * 0.085, 0.8, 0.36], 0.04, 0.01, 0.03), limb([s * 0.05, 0.9, 0.0], [s * 0.055, 0.76, 0.02], 0.055, 0.026, 0.05)])], 0.0185,
  (x, y, z) => { const k = smooth(0.17, 0.25, z + (1.0 - y) * 0.35 + (noise2(x * 50, z * 30) - 0.5) * 0.05) * smooth(0.02, 0.08, z); const f = 0.5 + 0.5 * Math.sin(z * 74 - y * 40 + noise2(z * 16, y * 22) * 3); return mix(mix(rgb(WHITE), rgb('#bfc0c4'), 0.42 * f * smooth(-0.14, 0.08, z) + 0.35 * smooth(1.0, 0.86, y)), rgb(INK), k); }, O));
export const craneHead = () => once('craneH', () => bits(blob([el(0, 0.012, -0.03, 0.029, 0.031, 0.05, 0.02), limb([0, 0, 0.01], [0, -0.006, -0.075], 0.026, 0.014, 0.02)], 0.0085, (x, y, z) => z < -0.045 || y < -0.002 ? rgb('#2a2a30') : rgb(WHITE), O), b => { b.add(prim.sphere(9, 6), mat(0, 0.034, -0.04, 0.15, 0, 0, 0.02, 0.013, 0.031), C('#c02a22'), Q); b.add(prim.cone(6), mat(0, -0.003, -0.155, -Math.PI / 2, 0, 0, 0.0105, 0.19, 0.0125), C('#7c8068'), Q); eye(b, 0.0255, 0.014, -0.048, 0.0052); }));
/* 腿的一节：单位长，朝下 */
export const shin = () => once('shin', () => { const b = new GeoBuilder(); b.add(prim.cyl(6), mat(0, -0.5, 0, 0, 0, 0, 0.0115, 1, 0.0115), C('#3a3a3c'), Q); b.add(prim.sphere(6, 5), mat(0, 0, 0, 0, 0, 0, 0.017), C('#3a3a3c'), Q); return b.build(); });
export const toes = () => once('toes', () => { const b = new GeoBuilder(); for (const [a, l] of [[-0.5, 0.1], [0, 0.12], [0.5, 0.1], [Math.PI, 0.05]]) b.add(prim.cone(5), mat(-Math.sin(a) * l / 2, 0.008, -Math.cos(a) * l / 2, -Math.PI / 2, a, 0, 0.009, l, 0.009).premultiply(new THREE.Matrix4()), C('#3a3a3c'), Q); return b.build(); });
/* 翅：里节挂墨色的飞羽，外节是白的，一片片叠着，越往外越长 */
export const wing = (out, w = 1, dark = true) => once('wing' + out + w + dark, () => { const b = new GeoBuilder(), n = out ? 9 : 8, len = out ? 0.52 : 0.44; for (let i = 0; i < n; i++) { const f = i / (n - 1), x = len * (out ? 0.12 + 0.88 * f : f), l = (out ? 0.27 + 0.1 * Math.sin(f * 2.6) : 0.27 - 0.03 * f) * w, a = out ? 0.12 + 0.85 * f * f : 0.02 + 0.1 * f; const c = !out && dark ? C(INK) : C(WHITE).lerp(C(SOFT), (i % 2) * 0.35); b.add(prim.sphere(8, 5), mat(x + Math.sin(a) * l * 0.9, -0.004 * (i % 2), Math.cos(a) * l * 0.9, 0, a, 0, 0.044, 0.0045, l), c, O); }
  for (let i = 0; i < 7; i++) { const f = i / 6, x = len * f * 0.95; b.add(prim.sphere(8, 5), mat(x, 0.012, 0.06, 0, out ? f * 0.4 : 0, 0, 0.055, 0.013, (0.15 - 0.045 * (out ? f : 0)) * w), C(WHITE).lerp(C(SOFT), (i % 2) * 0.2), O); } b.add(prim.sphere(8, 6), mat(len / 2, 0.01, -0.01, 0, 0, 0, len / 2 + 0.03, 0.022, 0.04), C(WHITE), O); return b.build(); });

/* 天鹅：身子像一条低低的小船，胸口圆，最高处在背的后半，往后收成一个尖。翅上的羽一片压一片，越往后越长 */
export const swanBody = () => once('swanB', () => { const b = new GeoBuilder();
  b.add(blob([el(0, 0.085, 0.05, 0.185, 0.155, 0.4, 0.1), el(0, 0.125, -0.24, 0.135, 0.15, 0.175, 0.12), limb([0, 0.15, -0.3], [0, 0.31, -0.37], 0.1, 0.05, 0.1), limb([0, 0.13, 0.38], [0, 0.165, 0.66], 0.085, 0.014, 0.1), el(0, 0.2, 0.16, 0.13, 0.115, 0.3, 0.12)], 0.026, (x, y, z, nx, ny) => mix(rgb('#e9e6df'), rgb('#b9bdc6'), 0.55 * smooth(0.0, -0.6, ny) + 0.12 * smooth(0.2, 0.0, y)), O), mat(), C('#fff'), O);
  const X = V3(), Y = V3(), Z = V3(), M = new THREE.Matrix4(), c1 = C('#ebe8e1'), c2 = C('#c3c7cf');
  const put = (sd, x, y, z, nx, ny, dx, dy, dz, w, l, k) => { Z.set(dx, dy, dz).normalize(); Y.set(sd * nx, ny, 0); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X).normalize(); M.makeBasis(X.multiplyScalar(w), Y.multiplyScalar(0.0075), Z.multiplyScalar(l)); M.setPosition(sd * x, y, z); b.add(prim.sphere(8, 5), M.clone(), c1.clone().lerp(c2, k), O); };
  for (const sd of [-1, 1]) { const at = (u, v) => { /* u 前→后，v 背脊→腹侧 */ const a = 0.16 + v * 1.25, r = Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8)) ** 0.6, w = 0.185 * r + 0.02, h = 0.135 * r + 0.1 * smooth(0, 0.6, u); return [Math.sin(a) * w, 0.155 + Math.cos(a) * h * 1.05 + 0.02 * u, -0.2 + u * 0.62, Math.sin(a), Math.cos(a)]; };
    /* 小覆羽：细细的鳞 */ for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const u = 0.05 + i * 0.066, v = (j + (i % 2) * 0.5) / 7, [x, y, z, nx, ny] = at(u, v); put(sd, x, y, z, nx, ny, sd * -0.1, 0.16, 1, 0.03 + 0.012 * u, 0.055 + 0.03 * u, (i * 3 + j * 5) % 4 * 0.09); }
    /* 大覆羽 */ for (let j = 0; j < 8; j++) { const [x, y, z, nx, ny] = at(0.62, j / 8.5); put(sd, x * 0.99, y + 0.004, z, nx, ny, sd * -0.2 * nx, 0.13, 1, 0.034, 0.115, (j % 2) * 0.2); }
    /* 飞羽：长长地收向尾上，尖端微微翘起、参差不齐 */ for (let j = 0; j < 9; j++) { const v = j / 9, [x, y, z, nx, ny] = at(0.78, v); put(sd, x * 0.9, y + 0.006, z + 0.05, nx, ny, sd * -0.42 * nx, 0.13 - 0.1 * v, 1, 0.031, 0.19 - 0.055 * v + (j % 3) * 0.012, 0.1 + (j % 2) * 0.3); }
    for (let j = 0; j < 4; j++) put(sd, 0.03 + j * 0.012, 0.262 - j * 0.02, 0.47 + (j % 2) * 0.03, 0.4 + j * 0.15, 1, sd * -0.1, 0.12, 1, 0.026, 0.15 - j * 0.012, 0.15 + (j % 2) * 0.25); }
  for (let j = -3; j <= 3; j++) put(1, j * 0.017, 0.17 - Math.abs(j) * 0.006, 0.6, j * 0.25, 1, j * 0.055, 0.17, 1, 0.022, 0.13 - Math.abs(j) * 0.012, 0.2 + (Math.abs(j) % 2) * 0.25);
  return b.build(); });
/* 头小，额头一路平顺地滑进嘴里；眼前一块黑，尖尖地指向眼睛 */
export const swanHead = () => once('swanH', () => bits(blob([el(0, 0.006, -0.03, 0.0255, 0.0285, 0.05, 0.02), limb([0, 0, 0.012], [0, 0.002, -0.03], 0.0265, 0.026, 0.02), limb([0, 0.003, -0.06], [0, -0.009, -0.112], 0.0225, 0.0165, 0.025)], 0.0072, (x, y, z) => mix(rgb('#e8dfcc'), rgb('#17161a'), smooth(-0.066, -0.074, z + Math.abs(y - 0.008) * 0.9)), O), b => { b.add(prim.sphere(10, 7), mat(0, -0.0165, -0.15, 0.17, 0, 0, 0.0165, 0.0125, 0.052), C('#dd7a30'), Q); b.add(prim.sphere(8, 5), mat(0, 0.0065, -0.107, 0.35, 0, 0, 0.0085, 0.008, 0.013), C('#17161a'), Q); eye(b, 0.0228, 0.0135, -0.052, 0.0043); }));
void TAU;
