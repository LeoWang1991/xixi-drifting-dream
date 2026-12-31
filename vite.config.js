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
const pwa = { name: 'pwa', enforce: 'post', transformIndexHtml: { order: 'post', handler: h => h.replace('</head>', HEAD + '</head>').replace('</body>', REG + '</body>') }, generateBundle: { order: 'post', handler(_, B) { const F = Object.keys(B).filter(f => f !== 'index.html').map(f => './' + f), aud = F.filter(f => /\.mp3$/.test(f)), I = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png', 'icon-180.png']; for (const f of I) this.emitFile({ type: 'asset', fileName: f, source: readFileSync('pwa/' + f) }); const core = ['./', ...F.filter(f => !aud.includes(f)), './manifest.webmanifest', './icon-192.png'], V = createHash('sha1').update(F.join() + (B['index.html']?.source || '')).digest('hex').slice(0, 10); this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('pwa/sw.js', 'utf8').replace('__V__', V).replace('__CORE__', JSON.stringify(core)).replace('__REST__', JSON.stringify(aud)) }); } } };
export default defineConfig(({ mode }) => mode === 'web'
  ? { base: './', plugins: [split, late, pwa], build: { target: 'es2022', outDir: 'dist-web', assetsInlineLimit: 0, chunkSizeWarningLimit: 5000 } }
  : { base: './', plugins: [viteSingleFile()], build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 5000 }, server: { port: 5178 } });
