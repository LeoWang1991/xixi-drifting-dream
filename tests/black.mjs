// 自动调画质、改窗口大小的那一刻有没有整屏黑一下：node tests/black.mjs <网页…>
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const f of process.argv.slice(2)) { const p = await br.newPage({ viewport: { width: 900, height: 560 } }); await p.goto(`file://${f}?dbg&s=1200`); await p.waitForFunction(() => window.__g?.mode === 'play'); await p.waitForTimeout(3500);
  console.log(f.split('/').pop(), JSON.stringify(await p.evaluate(async () => { const g = __g, e = g.engine, cv = document.getElementById('stage'), t = document.createElement('canvas'); t.width = 32; t.height = 20; const x = t.getContext('2d', { willReadFrequently: true }), L = []; e.hold = 0; e.rest(0);
    const f0 = g.frame, orig = e.adapt.bind(e); let n = 0; e.adapt = ms => { n++; if (n % 12 === 0) { e.slow = 91; e.ft = 25; e.hold = 0; orig(25); } };
    /* 每帧画完、交给屏幕之前看一眼画布 */ await new Promise(r => { const R = window.requestAnimationFrame; let k = 0; const look = () => { x.clearRect(0, 0, 32, 20); x.drawImage(cv, 0, 0, 32, 20); const d = x.getImageData(0, 0, 32, 20).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; L.push(s / 1920); ++k < 90 ? R(look) : r(); }; R(look); }); void f0; const w = [...L].sort((a, b) => a - b); return { 帧: L.length, 最暗: +w[0].toFixed(1), 中位: +w[45].toFixed(1), 黑帧: L.filter(v => v < w[45] * 0.4).length, 调档: e.tier, 画质: +e.quality.toFixed(2) }; }))); await p.close(); }
await br.close();
