// 抓突变前后两帧：node tests/pop2.mjs <起点> <秒> <名>
import { chromium } from 'playwright-core';
const [, , s0, T, N] = process.argv; const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }); const p = await br.newPage({ viewport: { width: 960, height: 540 } });
await p.goto(`http://localhost:5178/?dbg&manual&s=${s0}`); await p.waitForFunction(() => window.__g?.mode === 'play' || window.__g?.tasks.length);
const go = n => p.evaluate(async n => { const g = __g; for (let i = 0; i < n; i++) { g.step(1 / 20); await null; await null; if (i % 10 === 0) await new Promise(r => setTimeout(r)); } g.engine.render(); return [g.s, ...g.cam.position.toArray()].map(v => +v.toFixed(2)); }, n);
await p.evaluate(async () => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } }); await go(60 + (T * 20 - 4)); for (const k of ['a', 'b', 'c', 'd']) { console.log(k, await go(2)); await p.screenshot({ path: `tests/out/${N}${k}.png` }); } await br.close();
