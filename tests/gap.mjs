// 船尾与房屋近景，找漏缝：node tests/gap.mjs [s…]
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), S = process.argv.slice(2);
const p = await br.newPage({ viewport: { width: 760, height: 480 } }); await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&s=${S[0] || 1395}`); await p.waitForFunction(() => window.__g?.mode === 'play' || window.__g?.tasks.length);
await p.evaluate(async () => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } for (let i = 0; i < 90; i++) g.step(1 / 30); }); await p.waitForTimeout(6000);
const shot = async (n, a, b) => { await p.evaluate(([a, b]) => { const g = __g; g.step(1 / 60); const V = g.cam.position.constructor, W = q => new V(...q).applyMatrix4(g.boat.tilt.matrixWorld); g.cam.position.copy(W(a)); g.cam.lookAt(W(b)); g.cam.updateMatrixWorld(); g.engine.render(); }, [a, b]); await p.screenshot({ path: `tests/out/g${n}.png` }); };
await shot(1, [0, 2.6, 7.5], [0, 0.6, 3.4]); await shot(2, [1.6, 1.6, 6.2], [0, 0.5, 3.4]); await shot(3, [0, 1.0, 6.2], [0, 0.6, 3.6]); await shot(4, [-10, 3.5, -8], [-22, 3.5, -16]); await shot(5, [10, 3.5, -4], [22, 4, -10]); await shot(6, [-12, 5, 4], [-24, 4, -2]); await br.close();
