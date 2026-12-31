import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 默认：单个 index.html，双击即可离线运行 → dist/
// --mode web：放服务器用，声音拆成单独文件边玩边取 → dist-web/
const split = { name: 'split-audio', enforce: 'pre', transform(code, id) { if (id.endsWith('/audio/audio.js')) { if (!code.includes("query: '?inline'")) throw new Error('audio.js 的导入写法变了'); return { code: code.replace("query: '?inline'", "query: '?url'"), map: null }; } } };
// 样式表里带着字体，几百 KB：挪到页面末尾，加载画面就不必等它
const late = { name: 'late-css', enforce: 'post', transformIndexHtml: { order: 'post', handler: h => { const L = h.match(/<link rel="stylesheet"[^>]*>/)?.[0]; return L ? h.replace(L, '').replace('</body>', L + '\n</body>') : h; } } };
// 加到桌面、离线玩：清单、图标、离线脚本，只给服务器版
const HEAD = '<link rel="manifest" href="./manifest.webmanifest">\n<link rel="apple-touch-icon" href="./icon-180.png">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="游船清梦">\n';
const REG = `<script>if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(r=>setTimeout(()=>r.active&&r.active.postMessage('keep'),25000)).catch(()=>{}))</script>\n`;
// 只准跑自己的脚本：万一哪里漏了，别人写进来的代码也执行不了
const CSP = `default-src 'self'; script-src 'self' https://static.cloudflareinsights.com 'sha256-${createHash('sha256').update(REG.match(/<script>([^]*)<\/script>/)[1]).digest('base64')}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' https://cloudflareinsights.com data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
const pwa = { name: 'pwa', enforce: 'post', transformIndexHtml: { order: 'post', handler: h => h.replace(/<meta charset[^>]*>/i, m => m + `\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`).replace('</head>', HEAD + '</head>').replace('</body>', REG + '</body>') }, generateBundle: { order: 'post', handler(_, B) { const F = Object.keys(B).filter(f => f !== 'index.html').map(f => './' + f), aud = F.filter(f => /\.mp3$/.test(f)), I = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png', 'icon-180.png']; for (const f of I) this.emitFile({ type: 'asset', fileName: f, source: readFileSync('pwa/' + f) }); const core = ['./', ...F.filter(f => !aud.includes(f)), './manifest.webmanifest', './icon-192.png'], V = createHash('sha1').update(F.join() + (B['index.html']?.source || '')).digest('hex').slice(0, 10); this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('pwa/sw.js', 'utf8').replace('__V__', V).replace('__CORE__', JSON.stringify(core)).replace('__REST__', JSON.stringify(aud)) }); } } };
// 版本号：大版本 + 构建时间，每次上线自动变
const D = new Date(), p2 = n => String(n).padStart(2, '0'), define = { __VER__: JSON.stringify(`v${JSON.parse(readFileSync(new URL('./package.json', import.meta.url))).version} · ${D.getFullYear()}.${p2(D.getMonth() + 1)}.${p2(D.getDate())} ${p2(D.getHours())}:${p2(D.getMinutes())}`) };
export default defineConfig(({ mode }) => mode === 'web'
  ? { define, base: './', plugins: [split, late, pwa], build: { target: 'es2022', outDir: 'dist-web', assetsInlineLimit: 0, chunkSizeWarningLimit: 5000 } }
  : { define, base: './', plugins: [viteSingleFile()], build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 5000 }, server: { port: 5178 } });
