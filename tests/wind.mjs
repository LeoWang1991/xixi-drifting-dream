// 风从远处来、云影漏光、水面动静：拍连续几张。node tests/wind.mjs
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), E = [];
const go = async (tag, q, f, shots) => { const p = await br.newPage({ viewport: { width: 1200, height: 675 } }); p.on('pageerror', e => E.push(e.message)); p.on('console', m => m.type() === 'error' && E.push(m.text().slice(0, 300))); await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&${q}`); await p.waitForFunction(() => window.__g, null, { timeout: 50000 }); await p.evaluate(async () => { for (let k = 0; k < 240; k++) { __g.step(1 / 60); if (k % 20 === 0) await new Promise(r => setTimeout(r)); } }); await p.evaluate(f); for (let i = 0; i < shots.length; i++) { await p.evaluate(n => { const g = __g; g.engine.post.uVeil.value = 0; for (let k = 0; k < n; k++) g.step(1 / 60); g.engine.render(); }, shots[i]); await p.waitForFunction(() => !document.getElementById('boot')); await p.screenshot({ path: `tests/out/wi_${tag}${i}.png` }); } await p.close(); };
await Promise.all([
  go('a', 's=1180&h=17.5&w=fair', () => { const g = __g; for (let k = 0; k < 120; k++) g.step(1 / 60); g.life.gustT = 0; }, [150, 260, 200]),
  go('b', 's=300&h=13&w=fair', () => { const g = __g; g.life.beamT = 1; for (let k = 0; k < 60; k++) g.step(1 / 60); }, [500, 300]),
  go('c', 's=2200&h=6&w=clear', () => { const g = __g; }, [400]),
]); console.log(E.slice(0, 4)); await br.close();
