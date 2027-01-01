// 倒影抖不抖：世界定住，只让镜头匀速往前，逐帧拍水面。量每一帧和前后两帧平均差多少；越小越稳。
// node tests/judder.mjs [网页] [s…]   每处同时试：现在 / 每帧都重画倒影 / 倒影几倍采样
import { chromium } from 'playwright-core';
const F = process.argv[2] || process.cwd() + '/dist/index.html', S = process.argv.slice(3).map(Number); if (!S.length) S.push(505);
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const one = async s => { const p = await br.newPage({ viewport: { width: 1000, height: 600 } }); await p.goto(`file://${F}?dbg&manual&s=${s}&h=9&w=fair&now=2026-10-14`); await p.waitForFunction(() => window.__g?.boat, null, { timeout: 40000 });
  const r = await p.evaluate(async () => { const g = __g, e = g.engine, gl = e.renderer.getContext(); while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } for (let i = 0; i < 120; i++) { g.step(1 / 30); if (i % 10 === 0) { e.render(); await new Promise(r => setTimeout(r)); } }
    const W = gl.drawingBufferWidth, H = Math.round(gl.drawingBufferHeight * 0.42), shot = () => { e.renderer.setRenderTarget(null); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; }, c = e.camera, z0 = c.position.z, out = {}; g.water.acc = 0;
    for (const [nm, full, ms] of [['现在', 0, -1], ['每帧画', 1, -1], ['采样2', 0, 2], ['采样4', 0, 4], ['每帧画采样4', 1, 4]]) { const k0 = e.refl.samples; if (ms >= 0) { e.refl.dispose(); e.refl.samples = ms; } e.shN = 1000; const L = []; let sum = 0, n = 0;
      for (let i = 0; i < 26; i++) { c.position.z = z0 - i * 0.048; if (full) e._q?.fill(1e9); e.render(); L.push(shot()); if (L.length > 3) L.shift(); if (i > 5) { let q = 0; for (let k = 0; k < L[0].length; k += 12) q += Math.abs(L[1][k + 1] - (L[0][k + 1] + L[2][k + 1]) / 2); sum += q / (L[0].length / 12); n++; } if (i % 6 === 0) await new Promise(r => setTimeout(r)); } out[nm] = +(sum / n).toFixed(2); e.refl.dispose(); e.refl.samples = k0; }
    return out; }); await p.close(); return [s, JSON.stringify(r)]; };
for (let i = 0; i < S.length; i += 3) (await Promise.all(S.slice(i, i + 3).map(one))).forEach(r => console.log(...r)); await br.close();
