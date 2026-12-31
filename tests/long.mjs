// 声音长跑：真实时间里一直碰东西，每秒记响度，找突然没声：node tests/long.mjs <景> <秒>
import { chromium } from 'playwright-core';
const ch = process.argv[2], T = +process.argv[3] || 55, q0 = process.argv[4] || ('s=' + ch);
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pg = await br.newPage({ viewport: { width: 480, height: 270 } }); const e = []; pg.on('pageerror', x => e.push(x.stack.slice(0, 260))); pg.on('console', m => ['error', 'warning'].includes(m.type()) && e.push(m.text().slice(0, 260)));
await pg.goto(`${process.env.U||"file://"+process.cwd()+"/dist/index.html"}?dbg&${q0}`); await pg.waitForFunction(() => window.__g);
const r = await pg.evaluate(async T => { const g = window.__g, a = g.audio; if (!a.on) await a.start(); await a.ready; const mk = n => { const x = a.ctx.createAnalyser(); x.fftSize = 32768; n.connect(x); return x; }; const A = mk(a.limiter), M = mk(a.sfx), out = []; const b = new Float32Array(32768); const lv = x => { x.getFloatTimeDomainData(b); let q = 0; for (const v of b) q += v * v; return +(10 * Math.log10(q / b.length + 1e-12)).toFixed(0); };
  for (let i = 0; i < T; i++) { await new Promise(r => setTimeout(r, 1000)); for (let k = 0; k < 2; k++) { const it = g.touch.pick(g.cast(Math.random() * innerWidth, innerHeight * (0.3 + Math.random() * 0.5))); if (it) g.touch.hit(it, 0.5, { own: true }); } out.push([lv(A), lv(M), a.ctx.state[0]]); }
  return { cur: Math.round(g.s), z: g.boat.pos.z | 0, out }; }, T);
console.log(ch, r.cur, r.z, 'out', r.out.map(x => x[0]).join(' '), '\n sfx', r.out.map(x => x[1]).join(' '), new Set(r.out.map(x => x[2])), 'ERR', [...new Set(e)].slice(0, 5)); await br.close();
