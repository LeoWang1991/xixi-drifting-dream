import { fbm, noise2, ridge, smooth, clamp, lerp, V3 } from '../core/util.js';

/**
 * 一条首尾相接的长河。s 是沿河的位置（0..L），z 可以无限向前，同一个 s 永远是同一处风景。
 *   0 晨雾 · 桃花 · 竹林 · 柳岸落日 · 荷塘夜雨 · 芦荡月出 · 水镇灯火 · 枫岸远钟 · 雪岭 · 星湖 · 又是晨雾
 */
export const L = 2400, CELL = 60, NC = L / CELL;
export const sOf = z => ((-z % L) + L) % L;
const TH = Math.PI * 2 / L;
/** 环上的关键帧表：[[s, v], ...]，平滑插值，首尾自动相接 */
export const ring = table => { const T = [...table, [table[0][0] + L, table[0][1]]]; return s => { if (s < T[0][0]) s += L; let i = 0; while (i < T.length - 2 && s >= T[i + 1][0]) i++; const k = clamp((s - T[i][0]) / (T[i + 1][0] - T[i][0])); return lerp(T[i][1], T[i + 1][1], k * k * (3 - 2 * k)); }; };
/** 环上的一段：a..b 内为 1，两端以 f 米渐隐 */
export const band = (s, a, b, f = 40) => { const m = (a + b) / 2, h = (b - a) / 2; let d = Math.abs(s - m); d = Math.min(d, L - d); return smooth(h + f, h, d); };

const HW = ring([[0, 25], [130, 20], [300, 17], [440, 13], [505, 11], [550, 7.8], [612, 7.8], [668, 16.5], [760, 23], [870, 29], [960, 25], [1000, 15.5], [1062, 14.5], [1120, 32], [1200, 42], [1300, 26], [1385, 17], [1450, 16], [1530, 20], [1610, 25], [1700, 19], [1860, 17], [1985, 22], [2030, 35], [2090, 39], [2210, 72], [2320, 46]]);
const HILL = ring([[0, 16], [250, 20], [540, 17], [760, 9], [900, 4], [1200, 1.5], [1350, 5], [1450, 6], [1600, 26], [1850, 32], [2020, 22], [2200, 5], [2330, 8]]);
const BANK = ring([[0, 1], [540, 1.2], [860, 0.7], [1180, 0.35], [1330, 0.8], [1440, 0.75], [1600, 1.1], [2200, 0.7]]);

const cxs = s => 26 * Math.sin(3 * TH * s) + 11 * Math.sin(7 * TH * s + 1) + 5 * Math.sin(13 * TH * s + 2);
const X0 = cxs(0), X1 = 0; void X1;
export const cx = z => cxs(-z) - X0, hw = z => HW(sOf(z));
export const heading = z => Math.atan2(-(cx(z - 2) - cx(z + 2)), 4);
export const BRIDGE = 1421;
/** 放手时的航线：把河道的小弯拉直，水面越宽越直；窄处与桥洞才贴着河心走。整圈先算好，每 4 米一点 */
const RAIL = (() => { const N = 600, D = L / N, o = new Float32Array(N); for (let i = 0; i < N; i++) { const s = i * D, W = 12 + 108 * smooth(15, 30, HW(s)) * (1 - band(s, BRIDGE - 20, BRIDGE + 20, 60)); let v = 0, w = 0; for (let k = -30; k <= 30; k++) { const q = 1 - Math.abs(k) / 31; v += q * cxs(s + k / 30 * W); w += q; } const m = Math.max(1.5, HW(s) - 9); o[i] = clamp(v / w - cxs(s), -m, m); } for (let i = 0; i < N; i++) o[i] = lerp(o[i], -13, band(i * D, 1996, 2086, 34)); /* 江心有堤，船走左边的外江 */ for (let n = 0; n < 3; n++) { const p = o.slice(); for (let i = 0; i < N; i++) { let v = 0; for (let k = -5; k <= 5; k++) v += p[(i + k + N) % N]; o[i] = v / 11; } } return o; })();
export const way = z => { const f = sOf(z) / L * RAIL.length, i = Math.floor(f), t = f - i, n = RAIL.length; return cx(z) + RAIL[i % n] * (1 - t) + RAIL[(i + 1) % n] * t; };

const H1 = (x, z, s) => { // 单点高度（噪声用绝对 z）
  const c = cx(z), w = HW(s), wob = (fbm(x * 0.045, z * 0.045, 3) - 0.45) * 13 * smooth(9, 17, w) * (1 - 0.75 * band(s, 1360, 1480, 20)) * (1 - 0.85 * Math.max(band(s, 640, 704, 14), band(s, 990, 1072, 12), band(s, 1996, 2092, 14)));
  const d = Math.abs(x - c) - w + wob, bk = BANK(s); let h = -3.4 + smooth(-9, 3.5, d) * (3.4 + 0.9 * bk);
  if (d > 0) { h += smooth(0, 30, d) * fbm(x * 0.03, z * 0.03 + 5, 3) * 4 * bk; const k = smooth(14, 90, d); if (k > 0) h += k * HILL(s) * (0.25 + 1.25 * ridge(x * 0.012, z * 0.012 + 2, 4)); }
  return h; };
const SEAM = 60;
/* 雪岭古寺的台地：山坡在这里自己平出一块 */
export const TEMPLE = { s: 1908, off: 46, h: 10.5 };
const terrace = (h, x, z0, s) => { const e = Math.abs(s - TEMPLE.s) - 19; if (e > 16) return h; const d = Math.abs(x - cx(z0) - hw(z0) - TEMPLE.off - 1) - 20; if (d > 15) return h; const k = smooth(15, 0, Math.hypot(Math.max(0, e), Math.max(0, d))); return lerp(h, TEMPLE.h, k); };
/* 枫山尽头的瀑布：岸边让出一汪潭，潭后陡然立起一面石壁 */
export const FALL = { s: 1710, sd: -1, d: 11, h: 15, turn: 0.38 /* 石壁略朝上游，船没到就望得见 */ };
const gorge = (h, x, z0, s) => { const a = Math.abs(s - FALL.s); if (a > 34) return h; const d = FALL.sd * (x - cx(z0)) - hw(z0); if (d < -8) return h; const k = smooth(31, 17, a), q = FALL.d + (s - FALL.s) * Math.sin(FALL.turn) + (d - FALL.d) * Math.cos(FALL.turn); h = lerp(h, Math.max(h, (FALL.h - 0.6) * smooth(FALL.d + 2.5, FALL.d + 8, q) - (q < FALL.d + 2 ? 9 : 0)), k); if (q < FALL.d + 2.5) { h = lerp(h, Math.min(h, 0.75 + 0.05 * d), smooth(24, 14, a)); h = lerp(-1.7, h, smooth(4.6, 8.2, a + (noise2(x * 0.4, z0 * 0.4) - 0.5) * 2 - 0.12 * Math.max(0, d))); } return h; };
/* 石壁：大佛的一面红砂岩，石窟的两岸夹壁。d 壁脚离水，h 壁高，half 半长 */
export const CLIFF = [{ k: 'buddha', s: 672, sd: 1, half: 30, d: 13, h: 24, turn: 0.42, shelf: 0.95 }, { k: 'cave', s: 1030, sd: -1, half: 36, d: 2.6, h: 17, turn: 0, shelf: 0.45 }, { k: 'cave2', s: 1036, sd: 1, half: 30, d: 3.4, h: 14, turn: 0, shelf: 0.45 }];
const cliffs = (h, x, z0, s) => { for (const c of CLIFF) { const e = s - c.s, a = Math.abs(e); if (a > c.half + 12) continue; const d = c.sd * (x - cx(z0)) - hw(z0); if (d < -6) continue; const k = smooth(c.half + 10, c.half - 6, a), q = c.d + e * Math.sin(c.turn) + (d - c.d) * Math.cos(c.turn); const st = c.d + (c.k === 'buddha' ? 7.5 : 2.5); if (q > st) h = lerp(h, Math.max(h, (c.h - 0.8) * smooth(st, st + 5.5, q)), k); else if (d > 0) h = lerp(h, Math.min(h, c.shelf * smooth(0, 1.6, d) - 0.25), smooth(c.half + 2, c.half - 8, a)); } return h; };
/* 江心分水的长堤：鱼嘴朝上游，把江水一分为二 */
export const WEIR = { s0: 1998, s1: 2088, off: 10, w: 5.6, h: 1.5, bridge: 2054 };
export const weirW = s => WEIR.w * Math.sqrt(smooth(WEIR.s0, WEIR.s0 + 26, s)) * smooth(WEIR.s1, WEIR.s1 - 30, s);
const weir = (h, x, z0, s) => { if (s < WEIR.s0 - 4 || s > WEIR.s1 + 4) return h; const w = weirW(s), u = Math.abs(x - cx(z0) - WEIR.off); if (u > w + 7) return h; return Math.max(h, lerp(-3.4, WEIR.h - 0.3, smooth(w + 2.6, w - 1.2, u) * smooth(0, 1.6, w))); };
/** 船进了瀑布后的洞：这时脚下的水道换成洞里的那一条 */
export const HOLLOW = { on: false, x: 0, z: 0, f: null };
export const height = (x, z) => { if (HOLLOW.on) return HOLLOW.f(x - HOLLOW.x, HOLLOW.z - z); return land(x, z); };
/** 河岸本来的高低：造岸景时只认它 */
export const land = (x, z) => { const s = sOf(z), z0 = -s; if (s < L - SEAM) return weir(cliffs(gorge(terrace(H1(x, z0, s), x, z0, s), x, z0, s), x, z0, s), x, z0, s); const k = smooth(L - SEAM, L, s); return lerp(H1(x, z0, s), H1(x, z0 + L, s), k); };
export const normal = (x, z, e = 1) => V3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
export const terrain = { o: { cx, hw }, height, normal };
export { noise2 };
