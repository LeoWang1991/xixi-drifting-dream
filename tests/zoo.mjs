// 动物标本台：每种从侧面、正面、后侧看一遍静态，再看几个姿势。node tests/zoo.mjs <种类,…> [姿势名…]
import { chromium } from 'playwright-core'; import { execFileSync } from 'child_process';
const K = (process.argv[2] || 'sika').split(','), P = process.argv[3] ? process.argv[3].split(',') : ['bind']; const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), E = new Set(), F = [];
const p = await br.newPage({ viewport: { width: 620, height: 440 }, deviceScaleFactor: 1.5 }); p.on('pageerror', e => E.add(e.message + (e.stack || '').split('\n')[1])); p.on('console', m => m.type() === 'error' && E.add(m.text().slice(0, 700)));
await p.goto(`file://${process.cwd()}/dist/index.html?dbg&manual&s=${process.env.S || 330}&h=${process.env.H || 10}&w=fair`); await p.waitForFunction(() => window.__g?.zoo); await p.addStyleTag({ content: '#ui,#boot{display:none}' }); await p.evaluate(async () => { const g = __g; while (g.mode !== 'play') { g.step(1 / 20); await new Promise(r => setTimeout(r)); } for (let i = 0; i < 60; i++) { g.step(1 / 30); if (i % 15 === 0) await new Promise(r => setTimeout(r)); } });
for (const k of K) for (const q of P) for (const a of (process.env.A || '1.35,-.5,3.6').split(',').map(Number)) { const t = await p.evaluate(([k, q, a]) => __g.zoo(k, q, a), [k, q, a]); const f = `tests/out/z_${F.length}.png`; await p.screenshot({ path: f }); F.push(f); if (a === 1.35 || P.length > 1) console.log(k, q, t); }
console.log([...E]); await br.close(); execFileSync('python3', ['-c', `import sys
from PIL import Image
F=sys.argv[1:];c=${process.env.COL || 3};S=Image.new('RGB',(c*620,-(-len(F)//c)*440))
for i,f in enumerate(F): S.paste(Image.open(f).convert('RGB').resize((620,440),3),(i%c*620,i//c*440))
S.save('tests/out/sheet.png')`, ...F]);
