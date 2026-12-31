// 洞里草木近看：node tests/green.mjs [时辰]
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 960, height: 600 } });
p.on('pageerror', e => console.log(e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 500)));
await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&s=1665&h=${process.argv[2] || 10}&w=fair`); await p.waitForFunction(() => window.__g); await p.addStyleTag({ content: '#ui,#boot{display:none}' });
await p.evaluate(async () => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } g.cave.make(1e9); g.cave.place(); const a = g.cave.world(100), b = g.cave.world(101); g.boat.place(a.x, a.z, Math.atan2(a.x - b.x, a.z - b.z)); g.snapCam(); for (let i = 0; i < 260; i++) { g.step(1 / 30); if (i % 10 === 0) await new Promise(r => setTimeout(r)); } });
const V = [[110, 0, 2.2, 114, -7, 0.6], [106, 3, 2, 112, 8, 1.2], [108, 0, 3, 116, 9, 5], [48, -2, 2, 54, -9, 2.5], [50, 0, 3, 57, 8, 4], [194, 0, 2, 188, -6, 3]];
for (const [i, v] of V.entries()) { await p.evaluate(v => { const g = __g, a = g.cave.world(v[0], v[1], v[2]), b = g.cave.world(v[3], v[4], v[5]); g.step(0.001); g.cam.position.set(a.x, v[2], a.z); g.cam.lookAt(b.x, v[5], b.z); for (let k = 0; k < 2; k++) g.engine.render(); }, v); await p.screenshot({ path: `tests/out/gn_${i}.png` }); } await br.close();
