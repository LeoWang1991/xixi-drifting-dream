// 每一遍各画多少三角：node tests/tri.mjs <s…>（环境变量 P=网页 H=时辰）
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] }), p = await br.newPage({ viewport: { width: 1440, height: 900 } });
for (const s of process.argv.slice(2)) { await p.goto('file://' + (process.env.P || process.cwd() + '/dist/index.html') + `?dbg&manual&s=${s}&h=${process.env.H || 20}&w=clear`); await p.waitForFunction(() => window.__g?.stream?.map.size > 3, null, { timeout: 30000 });
  console.log(s, JSON.stringify(await p.evaluate(async () => { const g = __g; for (let i = 0; i < 200; i++) { g.step(1 / 60); if (i % 20 === 0) await new Promise(r => setTimeout(r, 15)); } const r = g.engine.renderer ?? __R, o = {}, old = g.engine.onPass; let k = '', T = 0; const rr = r.render.bind(r); r.render = (a, b) => { rr(a, b); const n = r.info.render.triangles; o[k] = (o[k] || 0) + n; }; g.engine.onPass = q => { k = q; old(q); }; r.info.autoReset = true; for (let i = 0; i < 4; i++) g.engine.render(); r.render = rr; g.engine.onPass = old; for (const q in o) o[q] = Math.round(o[q] / 1000 / (q === 'main' ? 4 : 2)); return o; }))); }
await br.close();
