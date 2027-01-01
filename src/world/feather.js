import * as THREE from 'three';
import { C, V3, mat } from '../core/util.js';

const A = V3(), B = V3(), S = V3(), N = V3(), P = V3(), W = mat();
/**
 * 一片羽毛：从羽根到羽尖，中间一道羽轴，两侧羽片微微拱着，边上一圈浅色。
 * a 根、b 尖、up 朝外的方向、w 半宽、c 羽色、e 边色；both 两面都看得见（张开的翅膀）
 */
export function feather(g, a, b, up, w, c, e, { both = false, round = 0.5, arch = 0.25, sag = 0, rows = 5, rim = 0.5 } = {}) {
  A.set(...a); B.set(...b); S.copy(B).sub(A); N.set(...up); const side = P.clone().crossVectors(S, N).normalize(), n = N.clone().crossVectors(side, S).normalize(), pos = [], nor = [], col = [], idx = [], k = C(c), d = C(e), L = S.length(), U = [-1, -0.62, 0, 0.62, 1];
  for (let i = 0; i <= rows; i++) { const t = i / rows, wd = w * Math.pow(Math.min(1, t * 3.2 + 0.28), 0.7) * (t > 1 - round ? Math.sqrt(Math.max(0, 1 - ((t - 1 + round) / round) ** 2)) * 0.97 + 0.03 : 1); for (const u of U) { const h = arch * w * (1 - u * u) + sag * L * Math.sin(Math.PI * t); pos.push(A.x + S.x * t + side.x * wd * u + n.x * h, A.y + S.y * t + side.y * wd * u + n.y * h, A.z + S.z * t + side.z * wd * u + n.z * h); const q = n.clone().addScaledVector(side, u * 0.55).normalize(); nor.push(q.x, q.y, q.z); const m = Math.max(Math.abs(u) > 0.9 ? 1 : 0, t > 0.99 ? 1 : t > 0.78 ? rim * 0.5 : 0), f = u === 0 ? 0.82 : 1; col.push((k.r + (d.r - k.r) * m) * f, (k.g + (d.g - k.g) * m) * f, (k.b + (d.b - k.b) * m) * f); } }
  for (let i = 0; i < rows; i++) for (let j = 0; j < 4; j++) { const q = i * 5 + j; idx.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); }
  const mk = f => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(f ? nor.map(v => -v) : nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); o.setIndex(f ? idx.map((v, i) => idx[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i]) : idx); g.add(o, W, C('#fff'), { stroke: 0, snow: 4 }); }; /* 正面朝外 */ const x1 = new THREE.Vector3(pos[3] - pos[0], pos[4] - pos[1], pos[5] - pos[2]), x2 = new THREE.Vector3(pos[15] - pos[0], pos[16] - pos[1], pos[17] - pos[2]), flip = x1.cross(x2).dot(n) < 0; if (flip) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  mk(false); if (both) mk(true);
}

/* 各种鸭子的羽色：[肩羽, 边, 三级飞羽, 边, 初级飞羽, 翼镜, 翼镜边] */
const PLUME = { hen: ['#5c432a', '#c6a674', '#4c3824', '#c0a070', '#3c2e20', '#3a5298', '#efe8d6'], drake: ['#a69f90', '#837a6c', '#77695a', '#cbbfa8', '#39322c', '#3a54a0', '#f0ece0'], mandarin: ['#3c4c48', '#8c8468', '#40524e', '#d8c8a0', '#383430', '#2c6c80', '#efe8d8'], white: ['#f4f0e4', '#d0c9b8', '#f2eee2', '#cdc6b4', '#ece7da', '#f4f0e4', '#d8d2c2'] };
/** 收拢的翅膀：肩羽一层压一层像瓦，后面是长长的三级飞羽，翅尖在尾上交叠 */
export function folded(g, kind) {
  const K = PLUME[kind]; if (!K) return; const R = Math.PI / 180;
  for (const q of [-1, 1]) {
    /* 贴着身子的一点：th 是离背脊的角度，z 往后 */ const at = (th, z, o) => { const r = Math.sqrt(Math.max(0.05, 1 - ((z - 0.035) / 0.255) ** 2)), s = Math.sin(th * R), c = Math.cos(th * R); return [q * s * (0.118 * r + o), 0.06 + c * (0.1 * r + o), z]; }, up = th => [q * Math.sin(th * R), Math.cos(th * R), 0.12];
    for (const [th, z, w] of [[74, 0.035, 0.021], [68, 0.075, 0.021], [62, 0.11, 0.02]]) feather(g, at(th, z, 0.002), at(th - 2, z + 0.075, 0.009), up(th), w, K[5], K[6], { rim: 1 });
    [[0.14, 0.27, 50, 22, 0.014], [0.13, 0.295, 40, 13, 0.013], [0.12, 0.315, 30, 7, 0.011]].forEach(([z0, z1, a, b, w], i) => feather(g, at(a, z0, 0.004), [q * (0.032 - i * 0.012), 0.142 + i * 0.008, z1], up(a * 0.6), w, K[4], K[4], { round: 0.8 }));
    [[58, 0.06, 0.20, 46], [47, 0.05, 0.215, 34], [35, 0.045, 0.225, 22], [23, 0.04, 0.225, 12]].forEach(([a, z0, z1, b], i) => feather(g, at(a, z0, 0.003), at(b, z1, 0.014 + i * 0.002), up((a + b) / 2), 0.021, K[2], K[3], { round: 0.62, rim: 0.7 }));
    if (kind === 'mandarin') { /* 鸳鸯背上一对竖起的帆羽 */ feather(g, [q * 0.062, 0.125, 0.095], [q * 0.05, 0.232, 0.175], [q, 0.1, 0], 0.036, '#d87a28', '#f2dcb4', { both: true, round: 0.55, rim: 1, arch: 0.2 }); feather(g, [q * 0.066, 0.12, 0.085], [q * 0.056, 0.19, 0.19], [q, 0.1, 0], 0.03, '#c0641e', '#2c3a54', { both: true, round: 0.6, rim: 1, arch: 0.2 }); }
    for (let r = 2; r >= 0; r--) for (let i = 0; i < 5; i++) { const th = 14 + i * 14 + (r & 1) * 6, z = -0.075 + r * 0.045 + i * 0.004; feather(g, at(th, z, 0.001), at(th - 2, z + 0.066, 0.0105), up(th), 0.0195, K[0], K[1], { rows: 4, rim: 0.8 }); }
  }
}
/** 张开的翅膀：羽毛一片片撑开，越往翅尖越长越尖 */
export function spread(g, kind) {
  const K = PLUME[kind] || PLUME.hen, U = [0, 1, 0], o = { both: true, rows: 4, sag: -0.03 };
  for (let i = 0; i < 9; i++) { const t = i / 8, a = (14 + 72 * t) * Math.PI / 180, L = 0.155 + 0.1 * Math.sin(t * 2.2); feather(g, [0.165 + 0.012 * t, 0.014 - i * 0.0008, -0.012 - 0.02 * t], [0.17 + Math.sin(a) * L, 0.006, -0.02 + Math.cos(a) * L], U, 0.0165, K[4], K[2], { ...o, round: 0.75 }); }
  for (let i = 0; i < 8; i++) { const x = 0.02 + i * 0.02; feather(g, [x, 0.012 - i * 0.0005, 0], [x + 0.012 + i * 0.002, 0.004, 0.125 + i * 0.003], U, 0.0165, i > 2 ? K[5] : K[2], i > 2 ? K[6] : K[3], { ...o, rim: 1 }); }
  for (let i = 0; i < 9; i++) { const x = 0.012 + i * 0.021; feather(g, [x, 0.02, -0.028], [x + 0.01, 0.019, 0.052], U, 0.0155, K[0], K[1], { ...o, rows: 3 }); }
}
