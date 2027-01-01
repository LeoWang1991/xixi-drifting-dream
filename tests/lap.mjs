// 快进走一整圈：node tests/lap.mjs <起点> <走多少米>；看有没有报错、撞岸、卡住、泄漏，天色是否连续
import { chromium } from 'playwright-core';
const s0 = +process.argv[2] || 0, D = +process.argv[3] || 2760;
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pg = await br.newPage({ viewport: { width: 480, height: 270 } }); const e = []; pg.on('pageerror', x => e.push(x.stack.slice(0, 400))); pg.on('console', m => ['error', 'warning'].includes(m.type()) && e.push(m.text().slice(0, 300)));
await pg.goto(`http://localhost:5178/?dbg&manual&s=${s0}`); await pg.waitForFunction(() => window.__g?.mode === 'play' || window.__g?.tasks.length);
const r = await pg.evaluate(async D => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } const z0 = g.boat.pos.z, log = [], pop = {}; let t = 0, last = null, jump = 0, js = 0, n = 0, worst = 0, stuck = 0, slow = 1e9, zP = z0, zT = 0, wet = 9, T0 = performance.now(); const R = await import('/src/world/river.js');
  const col = () => ['top', 'low', 'light', 'amb', 'deep'].flatMap(k => g.env.cur[k].toArray());
  while (z0 - g.boat.pos.z < D && t < 3000 && performance.now() - T0 < 100000) { const a = performance.now(); g.step(1 / 20); const d = performance.now() - a; js += d; n++; worst = Math.max(worst, d); await Promise.resolve(); await Promise.resolve(); if (n % 6 === 0) await new Promise(r => setTimeout(r)); t += 1 / 20;
    const c = col(); if (last) jump = Math.max(jump, ...c.map((v, i) => Math.abs(v - last[i]))); last = c; wet = Math.min(wet, -R.height(g.boat.pos.x, g.boat.pos.z));
    if (t - zT > 5) { const v = (zP - g.boat.pos.z) / (t - zT); if (t > 20) slow = Math.min(slow, v); if (v < 0.4) stuck++; zP = g.boat.pos.z; zT = t; }
    if (n % 1500 === 0) log.push([Math.round(g.s), g.touch.items.length, [...g.stream.near()].length, g.scene.children.length, g.tasks.length, g.lights.length]); }
  g.engine.render(); return { mode: g.mode, went: Math.round(z0 - g.boat.pos.z), sec: Math.round(t), stepMs: +(js / n).toFixed(2), worst: Math.round(worst), jump: +jump.toFixed(4), stuck, slow: +slow.toFixed(2), minDepth: +wet.toFixed(2), log, geo: g.engine.renderer.info.memory, guests: g.save.guests, loops: g.save.loops }; }, D);
console.log(s0, JSON.stringify(r)); console.log('ERR', [...new Set(e)].slice(0, 6)); await br.close();
