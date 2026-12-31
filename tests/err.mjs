// 打开后有没有报错、能不能到标题：node tests/err.mjs [网页]
import { chromium } from 'playwright-core';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), p = await br.newPage(); p.on('pageerror', e => console.log('ERR', (e.stack || e.message).slice(0, 500))); p.on('console', m => m.type() === 'error' && console.log('LOG', m.text().slice(0, 700)));
await p.goto(process.argv[2] || `file://${process.cwd()}/dist/index.html?dbg`); await p.waitForFunction(() => window.__g?.mode === 'title', null, { timeout: 12000 }).then(() => console.log('到标题'), () => console.log('没到标题')); await br.close();
