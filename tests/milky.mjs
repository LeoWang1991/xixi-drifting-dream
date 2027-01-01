// 星河新旧对照：node tests/milky.mjs <旧网页> → tests/out/sheet.png（左旧右新）
import { chromium } from 'playwright-core'; import { execFileSync } from 'child_process';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), E = new Set(), Q = [[2200, 23, .16], [2300, 1.5, .55]];
await Promise.all([process.argv[2], process.cwd() + '/dist/index.html'].flatMap((f, n) => Q.map(async ([s, h, up], i) => { const p = await br.newPage({ viewport: { width: 1200, height: 675 }, deviceScaleFactor: 1.5 }); p.on('console', m => m.type() === 'error' && E.add(m.text().slice(0, 700))); await p.goto(`file://${f}?dbg&manual&s=${s}&h=${h}&w=clear`); await p.waitForFunction(() => window.__g); await p.addStyleTag({ content: '#ui,#boot{display:none}' }); await p.evaluate(async up => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } for (let i = 0; i < 150; i++) { g.step(1 / 30); if (i % 15 === 0) await new Promise(r => setTimeout(r)); } g.cam.rotateX(up); g.cam.updateMatrixWorld(); g.engine.render(); }, up); await p.screenshot({ path: `tests/out/mw_${i}${n}.png` }); })));
console.log([...E]); await br.close(); execFileSync('python3', ['-c', `from PIL import Image
S=Image.new('RGB',(1930,1090))
for i in range(2):
    for n in range(2): S.paste(Image.open(f'tests/out/mw_{i}{n}.png').convert('RGB').resize((960,540),3),(n*965,i*545))
S.save('tests/out/sheet.png')`]);
