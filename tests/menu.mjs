// 菜单记不记得上次的样子：没点过按默认，点过照上次，大小屏各记各的。node tests/menu.mjs（U=网址 可测线上）
import { chromium } from 'playwright-core';
const U = process.env.U || `file://${process.cwd()}/dist/index.html`, br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const go = async (nm, vp, def) => { const c = await br.newContext({ viewport: vp, hasTouch: vp.width < 1000, isMobile: vp.width < 1000 }), p = await c.newPage(), E = []; p.on('pageerror', e => E.push(e.message)); let n = 0;
  const open = async () => { await p.goto(`${U}?dbg&s=300&n=${n++}`); await p.waitForFunction(() => window.__g?.mode === 'play' && document.querySelector('.bar.on'), null, { timeout: 30000 }); return p.evaluate(() => document.querySelector('.bar').classList.contains('open')); }, R = [await open()];
  for (let i = 0; i < 2; i++) { await p.evaluate(() => document.querySelector('.bar .mn').click()); R.push(await open()); R.push(await open()); }
  const ok = JSON.stringify(R) === JSON.stringify([def, !def, !def, def, def]) && !E.length; console.log(ok ? 'PASS' : 'FAIL', nm, R.join(' '), E.join()); await c.close(); };
await Promise.all([go('电脑', { width: 1280, height: 800 }, true), go('手机竖屏', { width: 390, height: 844 }, false), go('手机横屏', { width: 844, height: 390 }, false)]); await br.close();
