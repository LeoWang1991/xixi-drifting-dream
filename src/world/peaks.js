import * as THREE from 'three';
import { ridge, smooth, lerp, rng, V3 } from '../core/util.js';

/** 远山：单座山体网格（峰形由噪声雕出），以墨色渐隐入雾 */
export function peakGeo(seed, kind) {
  const R = 1, seg = 56, rings = 26; const r = rng(seed); const pos = [], nor = [], col = [], fx = [], idx = [], ctr = [], uv = [];
  const bumps = Array.from({ length: kind === 'karst' ? 3 : 5 }, () => ({ x: r.range(-0.42, 0.42), z: r.range(-0.3, 0.3), h: r.range(0.45, 0.95), w: kind === 'karst' ? r.range(0.13, 0.24) : r.range(0.2, 0.36) }));
  bumps[0].h = 1; bumps[0].x *= 0.4;
  const H = (x, z) => { let h = 0; for (const b of bumps) { const d = Math.hypot(x - b.x, z - b.z); const p = kind === 'karst' ? b.h * Math.pow(smooth(b.w * 2.4, b.w * 0.12, d), 0.62) : b.h * Math.pow(Math.max(0, 1 - d / (b.w * 3.1)), 1.45); h = Math.max(h, p); }
    const e = smooth(1, 0.6, Math.hypot(x, z)); // 山脊从峰顶向四下分岔，沟壑越往下越深；岩体上留几层台阶似的断崖
    const wx = 0.16 * (ridge(x * 2.1 + seed, z * 2.1 + 5, 2) - 0.5), wz = 0.16 * (ridge(x * 2.1 + 9, z * 2.1 + seed, 2) - 0.5), rd = ridge((x + wx) * 4.2 + seed, (z + wz) * 4.2, 5), r2 = ridge((x + wx) * 10 + seed, (z + wz) * 10, 3); let q = h * (0.70 + 0.42 * rd + 0.10 * (r2 - 0.4)) + 0.07 * rd; if (kind === 'karst') { const T = 0.17, u = q / T, c = Math.floor(u), f = u - c; q = lerp(q, (c + smooth(0.15, 0.85, f)) * T, 0.42 * smooth(0.2, 0.5, q)); } return q * e; };
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, q = Math.pow(j / rings, 0.85) * R; const x = Math.cos(a) * q, z = Math.sin(a) * q, h = H(x, z), e = 0.013; pos.push(x, h, z);
    const n = V3(H(x - e, z) - H(x + e, z), 2 * e * 0.9, H(x, z - e) - H(x, z + e)).normalize(); nor.push(n.x, n.y, n.z);
    const cv = 0.7 + 0.6 * ridge(x * 9 + seed, z * 9 + h * 3, 3); col.push(cv, cv, cv); fx.push(0, 0, 0.75, 0.9); ctr.push(x, h, z); uv.push(0, 0);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); const A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  A('position', pos, 3); A('normal', nor, 3); A('color', col, 3); A('aFx', fx, 4); A('aCenter', ctr, 3); A('uv', uv, 2); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

