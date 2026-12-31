// 抚琴：同一根弦左右各处音高不同、横滑也换音：node tests/qin.mjs
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] }), errs = [], p = await br.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => errs.push(e.message));
await p.goto(`file://${process.cwd()}/dist/index.html?dbg&s=1180`); await p.waitForFunction(() => window.__g?.mode === 'play', null, { timeout: 40000 }); await p.click('.bar >> text=琴'); await p.waitForTimeout(1500);
await p.evaluate(() => { window.N = []; const a = __g.audio, f = a.string.bind(a); a.string = (i, v, k) => { N.push(a.deg(i + (k || 0))); return f(i, v, k); }; }); const take = () => p.evaluate(() => N.splice(0));
const b = await p.locator('.qin canvas').boundingBox(), y = i => b.y + b.height * (0.12 + 0.8 * i / 9);
for (const i of [9, 5, 0]) { for (let k = 0; k < 6; k++) { await p.mouse.click(b.width * (k + 0.5) / 6, y(i)); await p.waitForTimeout(60); } const n = await take(); console.log('弦', 9 - i, n.join(' '), n.length === 6 && n.every((v, j) => !j || v > n[j - 1]) ? 'PASS' : 'FAIL'); }
await p.mouse.move(100, y(5)); await p.mouse.down(); await p.mouse.move(1200, y(5), { steps: 30 }); await p.waitForTimeout(150); await p.screenshot({ path: 'tests/out/qin.png' }); await p.mouse.up(); const h = await take(); console.log('横滑', h.join(' '), h.length === 6 ? 'PASS' : 'FAIL');
await p.mouse.move(900, y(0) - 10); await p.mouse.down(); await p.mouse.move(900, y(9) + 8, { steps: 30 }); await p.mouse.up(); const w = await take(); console.log('竖划', w.join(' '), w.length === 10 ? 'PASS' : 'FAIL'); console.log('报错', errs); await br.close();
