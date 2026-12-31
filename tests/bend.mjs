// 荷花被船拨开、船过后回弹：近看一串：node tests/bend.mjs
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), errs = [];
const p = await br.newPage({ viewport: { width: 900, height: 560 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 600))); await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&s=845`); await p.waitForFunction(() => window.__g?.mode === 'play' || window.__g?.tasks.length); await p.evaluate(async () => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } for (let i = 0; g.s < 866 && i < 1500; i++) { g.step(1 / 30); if (i % 15 === 0) await new Promise(r => setTimeout(r)); } });
await p.addStyleTag({ content: '#ui{display:none}' });
const V = [[3.6, 1.7, -5.5, 0.5, 0.7, -0.5], [-4.4, 1.5, -1, -0.6, 0.7, -0.6], [4.6, 1.3, 2.5, 0.8, 0.6, -0.5], [2.6, 1.6, 10.5, 0.8, 0.5, 5], [2.6, 1.6, 10.5, 0.8, 0.5, 5], [2.6, 1.6, 10.5, 0.8, 0.5, 5]];
for (let i = 0; i < V.length; i++) { await p.evaluate(async ([v, i]) => { const g = __g; if (i > 3) for (let k = 0; k < 12; k++) g.step(1 / 30); const b = g.boat.pos, c = g.cam; c.position.set(b.x + v[0], v[1], b.z + v[2]); c.lookAt(b.x + v[3], v[4], b.z + v[5]); c.updateMatrixWorld(); g.engine.render(); }, [V[i], i]); await p.screenshot({ path: `tests/out/bd${i + 1}.png` }); }
console.log(errs); await br.close();
