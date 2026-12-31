// 一圈圈的事：雾、长大、岸上人家、香、猫的盒子。node tests/years.mjs [名…]
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), errs = [], W = process.argv.slice(2);
const J = { // 名: [位置, 存档, 要做的, 镜头]
  fog1: [300, { loops: 2, fog: 2400 }, 'g.yr.k=1;N=200'], fog2: [1100, { loops: 2, fog: 2400 }, 'g.yr.k=1;N=200'], fog3: [2100, { loops: 2, fog: 2400 }, 'g.yr.k=1;N=200'],
  tree0: [412, { loops: 1, tree: 1 }, 'N=60', 'tree'], tree5: [412, { loops: 6, tree: 1 }, 'N=60', 'tree'], tree13: [412, { loops: 16, tree: 1 }, 'N=60', 'tree'],
  pole: [2, {}, 'N=120', 'pole'], dusk: [686, {}, 'N=430', [706, 1, 706, 3]], wave: [234, { met: { w252: 2 } }, 'N=140', [252, 1, 252, 2]],
  duck: [70, { loops: 7 }, 'N=60', 'duck'], incense: [250, {}, 'g.yr.light();N=400', 'bow'], gifts: [250, { gifts: ['peach', 'bamboo', 'feather', 'pod', 'reed', 'coin', 'maple', 'cone', 'shell'] }, 'N=60', 'box'], cat: [250, { cnt: { pet: 5 } }, 'g.yr.give(0);N=400', 'cat'],
  late0: [1372, {}, 'G0=0;N=60'], late1: [1440, {}, 'g.alm.year=false;N=200'],
};
await Promise.all((W.length ? W : Object.keys(J)).map(async n => {
  const [s, save, act, shot] = J[n], c = await br.newContext({ viewport: { width: 960, height: 600 } }); await c.addInitScript(v => { localStorage.setItem('manchuan-3', v); }, JSON.stringify({ menu: false, ...save })); const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ' ' + e.message)); p.on('console', q => q.type() === 'error' && errs.push(n + ' ' + q.text().slice(0, 300)));
  await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&s=${s}&now=2026-10-20T10:00:00`); await p.waitForFunction(() => window.__g?.mode === 'play' || window.__g?.tasks.length, null, { timeout: 60000 });
  const r = await p.evaluate(async ([act, shot]) => { const g = __g; while (g.mode !== 'play' || g.engine.post.uVeil.value > 0.01) { g.step(1 / 20); await new Promise(r => setTimeout(r)); } document.getElementById('boot')?.remove(); document.getElementById('ui').style.display = 'none'; let N = 60; eval(act); const b = g.boat, V = (x, y, z) => b.pos.clone().set(x, y, z), T = (x, y, z) => V(x, y, z).applyMatrix4(b.tilt.matrixWorld), sc = (p, l, fov = 40) => g.shot(() => ({ p: p(), l: l(), fov }), 40);
    const find = k => { let o; for (const c of g.stream.near()) for (const i of c.items) if (i.kind === 'person' && i.o && (!o || k(i.o) < k(o))) o = i.o; return o; };
    if (shot === 'bow') sc(() => T(-0.9, 1.6, 5.4), () => T(-0.1, 0.6, 2.9), 40); if (shot === 'box') sc(() => T(0.62, 2.1, 3.0), () => T(0.45, 0.1, 2.5), 34); if (shot === 'cat') sc(() => T(0.95, 1.5, 3.7), () => T(0, 0.25, 2.1), 40);
    if (shot === 'pole') { let m; for (const c of g.stream.near()) if (c.s0 === 0) for (const i of c.items) if (i.kind === 'person' && i.deg === 5) m = m || i.o; sc(() => V(m.x - 4.5, m.y + 1.7, m.z - 3), () => V(m.x, m.y + 0.8, m.z), 40); }
    if (shot === 'duck') { const f = [...g.wild.flocks.values()].find(f => f.a.length > 5); if (f) sc(() => V(f.x + 5, 2.6, f.z + 4), () => V(f.x, 0.2, f.z), 40); }
    if (shot === 'tree') { let v; for (const c of g.stream.near()) for (const q of c.items) void q; const Q = g.boat.pos; let t = null; for (const c of g.stream.near()) if (c.s0 === 420) t = c; const z = t.z0 - 12, x = window.__R.cx(z) + window.__R.hw(z) + 1.9, y = window.__R.height(x, z); sc(() => V(x - 6, y + 2.4, z + 4.5), () => V(x, y + 1.1, z), 44); void v; void Q; }
    if (Array.isArray(shot)) { const z0 = b.pos.z - ((shot[0] - g.s + 2400) % 2400), p = find(o => Math.hypot(o.z - z0, o.x - window.__R.cx(z0) - shot[1] * window.__R.hw(z0))); if (p) sc(() => V(p.x - shot[1] * 5.5, p.y + 1.8, p.z + 1), () => V(p.x, p.y + 1, p.z), 44); }
    for (let i = 0; i < N; i++) { g.step(1 / 60); if (i % 60 === 0) await new Promise(r => setTimeout(r)); } for (let i = 0; i < 4; i++) { g.engine.render(); g.step(1 / 60); } g.engine.render(); return { s: Math.round(g.s), fog: +g.yr.k.toFixed(2), at: b.pet.at, met: g.save.met, late: +g.engine.scene && 0 }; }, [act, shot]);
  console.log(n, JSON.stringify(r)); await p.screenshot({ path: `tests/out/yr_${n}.png` }); await c.close();
})); console.log('报错', errs); await br.close();
