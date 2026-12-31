// 找“突然冒出来”的东西：node tests/pop.mjs <起点> [秒]。逐帧比对小方块，只有一帧突变而前后平稳的才算
import { chromium } from 'playwright-core';
const s0 = +process.argv[2], T = +process.argv[3] || 22;
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }); const p = await br.newPage({ viewport: { width: 640, height: 360 } });
await p.goto(`http://localhost:5178/?dbg&manual&s=${s0}`); await p.waitForFunction(() => window.__g?.mode === 'play' || window.__g?.tasks.length);
const r = await p.evaluate(async T => {
  const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } for (const k in g.life.dr) g.life.dr[k].mesh.scale.setScalar(0); g.rain.mesh.scale.setScalar(0);
  const W = 160, H = 90, c = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }), hist = [], out = []; for (let i = 0; i < 60; i++) { g.step(1 / 20); await null; }
  let prev = null, D1 = null, D2 = null; const S = []; for (let i = 0; i < T * 10; i++) { for (let q = 0; q < 2; q++) { g.step(1 / 20); await null; await null; } if (i % 5 === 0) await new Promise(r => setTimeout(r)); g.engine.render(); c.drawImage(g.engine.canvas, 0, 0, W, H); const d = c.getImageData(0, 0, W, H).data, B = new Float32Array(16 * 9); for (let y = 0; y < H * 0.62; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; B[(y / 10 | 0) * 16 + (x / 10 | 0)] += (d[o] + d[o + 1] + d[o + 2]) / 300; }
    if (prev) { const D = B.map((v, k) => Math.abs(v - prev[k])); if (D1 && D2) for (let k = 0; k < D.length; k++) { const e = D1[k] - 1.7 * Math.max(D[k], D2[k]); if (e > 5) out.push([+((i - 1) / 10).toFixed(1), Math.round(g.s), k % 16, k / 16 | 0, +D1[k].toFixed(1), +Math.max(D[k], D2[k]).toFixed(1)]); } D2 = D1; D1 = D; } prev = B; }
  return { to: Math.round(g.s), n: out.length, top: out.sort((a, b) => b[4] - a[4]).slice(0, 6) }; }, T);
console.log(s0, JSON.stringify(r)); await br.close();
