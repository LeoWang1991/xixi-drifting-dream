// 用系统 Chrome（无头、Metal）确定性推进并截图：node tests/shot.mjs '<json 步骤>'
import { chromium } from 'playwright-core';
const o = JSON.parse(process.argv[2] || '{}'); const W = o.w || 1280, H = o.h || 720;
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pg = await br.newPage({ viewport: { width: W, height: H }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: o.dpr || 1 });
const errs = []; pg.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text().slice(0, 420)); }); pg.on('pageerror', e => errs.push('PAGEERR ' + e.stack?.slice(0, 600)));
await pg.goto(`http://localhost:5178/?dbg&manual&${o.q || ''}`); await pg.waitForFunction(() => window.__g, null, { timeout: 20000 });
// 快进：dt 固定，无渲染；await 让协程微任务跑完
await pg.evaluate(() => { window.adv = async (s, dt = 1 / 30) => { const g = window.__g; for (let t = 0; t < s; t += dt) { g.step(dt); g.water.step(g.engine); await Promise.resolve(); await Promise.resolve(); if ((t / dt | 0) % 8 === 0) await new Promise(r => setTimeout(r)); } for (let i = 0; i < 2; i++) { g.step(1 / 60); g.engine.render(); } }; });
for (const [i, s] of (o.steps || []).entries()) { if (s.js) { const r = await pg.evaluate(s.js); if (r !== undefined && r !== null) console.log(i, JSON.stringify(r)); } if (s.adv) await pg.evaluate(a => window.adv(a), s.adv); if (s.shot) await pg.waitForTimeout(s.ms ?? (o.ms || 0)); if (s.shot) await pg.screenshot({ path: `tests/out/${s.shot}.png` }); }
if (errs.length) console.log('ERR', [...new Set(errs)].slice(0, 3).join('\n---\n')); await br.close();
