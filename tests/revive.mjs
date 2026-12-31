// 故意弄坏声音，看会不会自己回来：上下文被系统暂停；输出链断掉
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), p = await br.newPage({ viewport: { width: 480, height: 270 } });
await p.goto('http://localhost:5178/?dbg&s=1200'); await p.waitForFunction(() => window.__g?.mode === 'play');
console.log(JSON.stringify(await p.evaluate(async () => { const a = __g.audio, W = s => new Promise(r => setTimeout(r, s * 1000)), lv = () => { const b = new Float32Array(1024); let m = 0; a.meter.getFloatTimeDomainData(b); for (const v of b) m += v * v; return +(10 * Math.log10(m / 1024 + 1e-12)).toFixed(0); }; if (!a.on) await a.start(); await a.ready; await W(8); const o = { before: lv() };
  await a.ctx.suspend(); await W(3); o.suspended = [a.ctx.state, lv()]; await W(6); a.master.disconnect(); await W(1); o.cut = lv(); a.voices = 47; await W(16); o.rebuilt = [a.revived, lv(), a.voices]; return o; }))); await br.close();
