// 大佛跟前灰不灰：同一角度，从晴到雾各拍一张。node tests/haze.mjs [网页] [前缀]
import { chromium } from 'playwright-core';
const F = process.argv[2] || process.cwd() + '/dist/index.html', N = process.argv[3] || 'hz';
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const J = [['fair', 0, 8, 640], ['mist', 0.3, 8, 640], ['mist', 0.55, 8, 640], ['mist', 1, 8, 640], ['rain', 0.35, 10, 640], ['mist', 0.55, 8, 585]];
const one = async ([w, k, h, s], i) => { const p = await br.newPage({ viewport: { width: 1100, height: 660 } }); await p.goto(`file://${F}?dbg&manual&s=${s}&h=${h}&w=${w}${k ? '&k=' + k : ''}&now=2026-10-14`); await p.waitForFunction(() => window.__g?.boat, null, { timeout: 40000 });
  const r = await p.evaluate(async () => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } for (let i = 0; i < 90; i++) { g.step(1 / 30); if (i % 10 === 0) await new Promise(r => setTimeout(r)); } const c = g.engine.camera; c.position.y = 3.2; c.rotation.set(0.16, -0.5, 0, 'YXZ'); c.updateMatrixWorld(); g.engine.post.uVeil && (g.engine.post.uVeil.value = 0); document.getElementById('boot')?.remove(); document.querySelectorAll('body > :not(canvas)').forEach(x => x.style.opacity = 0); g.engine.render(); g.engine.render(); const e = g.env.cur; return [Math.round(-c.position.z), ...['fog', 'mist', 'mistH', 'fogP', 'fogN', 'hill', 'steam'].map(k => k + ' ' + (+e[k]).toFixed(4))].join('  '); });
  await p.screenshot({ path: `tests/out/${N}_${i}.png` }); await p.close(); return `${w || '自然'} ${k} ${h}时: ${r}`; };
for (let i = 0; i < J.length; i += 3) (await Promise.all(J.slice(i, i + 3).map((j, q) => one(j, i + q)))).forEach(r => console.log(r)); await br.close();
