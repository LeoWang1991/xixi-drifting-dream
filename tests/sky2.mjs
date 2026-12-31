// 时辰 × 天气 × 河段：node tests/sky2.mjs 名:s:h:w … （w 空着是晴）→ tests/out/k_名.jpg，并拼成一张
import { chromium } from 'playwright-core'; import { execFileSync } from 'child_process';
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), Q = process.argv.slice(2), errs = new Set(), F = [];
const one = async a => { const [n, s, h, w = ''] = a.split(':'), p = await br.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => errs.add(e.message)); p.on('console', m => m.type() === 'error' && errs.add(m.text().slice(0, 500))); await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&s=${s}&h=${h}&w=${w}`); await p.waitForFunction(() => window.__g?.mode === 'play' || window.__g?.tasks.length); await p.addStyleTag({ content: '#ui,#boot{display:none}' }); await p.evaluate(async () => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } for (let i = 0; i < 150; i++) { g.step(1 / 30); if (i % 30 === 0) await new Promise(r => setTimeout(r)); } for (let i = 0; i < 3; i++) g.engine.render(); g.step(1 / 60); g.engine.render(); }); await p.screenshot({ path: `tests/out/k_${n}.jpg`, quality: 90, type: 'jpeg' }); F.push(`tests/out/k_${n}.jpg`); await p.close(); };
for (let i = 0; i < Q.length; i += 4) await Promise.all(Q.slice(i, i + 4).map(one)); console.log([...errs]); await br.close();
execFileSync('python3', ['-c', `import sys
from PIL import Image
F=sys.argv[1:];c=3;S=Image.new('RGB',(c*640,-(-len(F)//c)*362))
for i,f in enumerate(F): S.paste(Image.open(f).resize((640,360),3),(i%c*640,i//c*362))
S.save('tests/out/sheet.png')`, ...Q.map(q => `tests/out/k_${q.split(':')[0]}.jpg`)]);
