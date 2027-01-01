// 加载画面如何交接到黄纸：node tests/boot.mjs
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 960, height: 540 } }); await p.goto(`file://${process.cwd()}/dist/index.html`);
await p.waitForTimeout(600); await p.screenshot({ path: 'tests/out/bo_0.png' }); await p.waitForSelector('#boot.gone', { state: 'attached', timeout: 40000 }); for (let i = 1; i < 9; i++) { await p.screenshot({ path: `tests/out/bo_${i}.png` }); await p.waitForTimeout(i < 6 ? 350 : 1500); } await br.close();
