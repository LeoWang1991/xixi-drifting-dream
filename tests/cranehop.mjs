// 鹤会不会不停地起跳：node tests/cranehop.mjs [网页]  惊起后看四十秒里又起飞几回
import { chromium } from 'playwright-core';
const P = process.argv[2] || process.cwd() + '/dist/index.html', br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] }); let bad = 0;
await Promise.all([[58, 30], [1172, 1145], [1848, 1820]].map(async ([q, s]) => { const p = await br.newPage({ viewport: { width: 500, height: 320 } }); await p.goto(`file://${P}?dbg&manual&s=${s}&h=10&w=fair`); await p.waitForFunction(() => window.__g?.stream?.map.size > 3, null, { timeout: 30000 });
  const r = await p.evaluate(async q => { const g = __g, W = g.wild.fowl || g.life.fowl || g.fowl; let n = 0; const old = W.lift.bind(W); W.lift = (d, f) => { n++; log.push([+T.toFixed(1), d.i]); old(d, f); }; const log = []; let T = 0, scared = false, y = 0, n0 = 0;
    for (let i = 0; i < 60 * 60; i++) { g.step(1 / 60); T += 1 / 60; const f = W.at.get(q); if (f && f.a.length && !scared && T > 2) { scared = true; const c = f.a[0].m.position; g.boat.pos.x = c.x + 3; g.boat.pos.z = c.z + 3; g.boat.speed = 2.2; } if (scared && T < 3) g.boat.speed = 2.2; if (i % 60 === 0) await new Promise(r => setTimeout(r)); }
    const f = W.at.get(q); return { q, s: Math.round(g.s), cranes: f?.a.length, lifts: n, log: log.slice(0, 14) }; }, q); if (r.lifts > 2 * (r.cranes || 2)) bad++; console.log(JSON.stringify(r)); }));
await br.close(); console.log(bad ? 'FAIL 还在不停起跳' : 'PASS');
