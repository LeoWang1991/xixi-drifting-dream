// 去了别处再回来，大件（桥、寺、塔、道观、木楼、水榭）还是不是原来的细模：node tests/again.mjs [网页] [前缀]
import { chromium } from 'playwright-core';
const F = process.argv[2] || process.cwd() + '/dist/index.html', K = process.argv[3] || 'ag', S = [1400, 1590, 1905, 2120, 2400, 2640, 712, 1340];
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }), E = [];
const one = async s => { const p = await br.newPage({ viewport: { width: 1000, height: 600 } }); p.on('pageerror', e => E.push(e.message)); await p.goto(`file://${F}?dbg&manual&s=${s}&h=10&w=fair&now=2026-10-14`); await p.waitForFunction(() => window.__g?.boat, null, { timeout: 40000 });
  const r = await p.evaluate(async s => { const g = __g, run = async n => { for (let i = 0; i < n; i++) { g.step(1 / 30); if (i % 6 === 0) { g.engine.render(); await new Promise(r => setTimeout(r)); } } g.engine.render(); }; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); }
    /* 主画面里近处每件东西画多少个面 */ const snap = () => { const o = []; g.stream.pass('main'); for (const c of g.stream.near()) if (c.d < 60) c.group.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry.index && m.geometry.index.count > 24000) o.push(Math.min(m.geometry.index.count, m.geometry.drawRange.count) / 3 | 0); }); return o.sort((a, b) => b - a); };
    g.place(s); await run(30); const a = snap(); const out = []; for (let k = 0; k < 2; k++) { g.place((s + 2760 - [190, 90][k]) % 2760); await run(24); g.place((s + 900) % 2700); await run(30); g.place(s); await run(30); out.push(snap()); } return { a, b: out[1] }; }, s);
  await p.screenshot({ path: `tests/out/${K}_${s}.png` }); await p.close(); return [s, JSON.stringify(r.a) === JSON.stringify(r.b) ? 'PASS' : 'FAIL', '初次', r.a.join(' '), '| 远远望过、走开、再来', r.b.join(' ')]; };
for (let i = 0; i < S.length; i += 4) (await Promise.all(S.slice(i, i + 4).map(one))).forEach(r => console.log(...r)); console.log(E); await br.close();
