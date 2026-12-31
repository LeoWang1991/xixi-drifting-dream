// 拍功能截图（README 用）：node tests/features.mjs → tests/out/ft_*.png
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
const run = async (n, s, fn, vp = { width: 1280, height: 720 }, m = false) => { const c = await br.newContext({ viewport: vp, deviceScaleFactor: m ? 2 : 1.25, isMobile: m, hasTouch: m }), p = await c.newPage(); p.on('pageerror', e => console.log(n, e.message)); await p.goto(`file://${process.cwd()}/dist/index.html?dbg${s == null ? '' : '&s=' + s}`); await p.waitForFunction(s == null ? () => window.__g?.mode === 'title' : () => window.__g?.mode === 'play', null, { timeout: 40000 }); await p.waitForTimeout(6000); await fn?.(p); await p.screenshot({ path: `tests/out/ft_${n}.png` }); await c.close(); };
const bar = t => async p => { await p.click(`.bar >> text=${t}`); await p.waitForTimeout(1800); };
await Promise.all([run('title', null, p => p.waitForTimeout(3000)), run('places', 1180, bar('游')), run('sit', 2150, async p => { await bar('坐')(p); await p.click('text=三分'); await p.waitForTimeout(3400); })]);
await Promise.all([run('zither', 1180, async p => { await bar('琴')(p); for (let i = 0; i < 6; i++) { await p.mouse.click(300 + i * 110, 470 + i * 38); await p.waitForTimeout(90); } }), run('print', 250, bar('拓')), run('phone', 1390, null, { width: 844, height: 390 }, true)]);
await br.close();
