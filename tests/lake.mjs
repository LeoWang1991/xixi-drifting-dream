// 湖上的石灯、水榭：对准了撞过去，船要滑开、不穿过；纸船有几只。node tests/lake.mjs
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }), p = await br.newPage({ viewport: { width: 900, height: 600 } }), E = []; p.on('pageerror', e => E.push(e.message));
await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&s=2500&h=21&w=fair&now=2026-10-14`); await p.waitForFunction(() => window.__g?.boat, null, { timeout: 40000 });
const R = await p.evaluate(async () => { const g = __g, out = []; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } const run = async n => { for (let i = 0; i < n; i++) { g.step(1 / 30); if (i % 10 === 0) await new Promise(r => setTimeout(r)); } }; await run(240);
  out.push(['纸船', g.life.papers.b.length, '石灯河灯', g.life.lotusL.b.length + g.life.boxL.b.length]); const B = []; for (const c of g.stream.map.values()) for (const q of c.block) if (c.s0 >= 2460 && c.s0 < 2700 && q.z < g.boat.pos.z - 5) B.push(q);
  for (const q of B.filter(q => q.r === 1.5 || q.r === 3.9)) { const b = g.boat; b.pos.set(q.x + 0.3, b.pos.y, q.z + 14); b.yaw = 0; b.speed = 3; let m = 99; for (let i = 0; i < 420; i++) { b.speed = Math.max(b.speed, 2.5); g.step(1 / 30); m = Math.min(m, Math.hypot(b.pos.x - q.x, b.pos.z - q.z)); if (i % 10 === 0) await new Promise(r => setTimeout(r)); } out.push([q.r, '最近', +m.toFixed(2), m > q.r + 1.3 ? 'PASS' : 'FAIL', '过去了', b.pos.z < q.z - 3]); } return out; });
R.forEach(r => console.log(...r)); console.log(E); await br.close();
