// 水帘后的洞：从进到出走一遍。node tests/cave.mjs [phone] [小时]
import { chromium } from 'playwright-core';
const ph = process.argv.includes('phone'), H = process.argv.find(a => /^\d+$/.test(a)) || 11;
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), errs = [], p = await br.newPage({ viewport: ph ? { width: 390, height: 800 } : { width: 1200, height: 700 } });
p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 400)));
await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&s=1640&h=${H}&w=fair`); await p.waitForFunction(() => window.__g);
const run = (sec, cond = 'false') => p.evaluate(async ([n, c]) => { const g = __g, f = new Function('g', 'return ' + c); let i = 0; for (; i < n * 30 && !f(g); i++) { g.step(1 / 30); if (i % 10 === 0) { g.engine.render(); await new Promise(r => setTimeout(r)); } } for (let k = 0; k < 3; k++) { g.step(1 / 60); g.engine.render(); } return [+(i / 30).toFixed(1), Math.round(g.s), g.cave.on, +(g.cave.Z - g.boat.pos.z).toFixed(1)]; }, [sec, cond]);
let n = 0; const shot = async () => p.screenshot({ path: `tests/out/cv_${n++}.png` });
await run(8, "g.mode==='play'"); console.log('近了', await run(60, 'g.mo.near?.cave')); await p.waitForTimeout(700); await shot(); await p.evaluate(() => __g.mo.moor()); await run(4.5); await shot();
console.log('进洞', await run(20, 'g.cave.on')); for (const u of [24, 52, 80, 92, 108, 138, 158]) { console.log(await run(60, `g.cave.Z-g.boat.pos.z>${u}`)); await shot(); } console.log('出洞', await run(40, '!g.cave.on')); await run(5); await shot(); console.log(await p.evaluate(() => [__g.stream.off, __g.boat.pos.x.toFixed(1), __g.save.cave]), errs.slice(0, 3)); await br.close();
