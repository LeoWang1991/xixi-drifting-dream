import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 默认：单个 index.html，双击即可离线运行 → dist/
// --mode web：放服务器用，声音拆成单独文件边玩边取 → dist-web/
const split = { name: 'split-audio', enforce: 'pre', transform(code, id) { if (id.endsWith('/audio/audio.js')) { if (!code.includes("query: '?inline'")) throw new Error('audio.js 的导入写法变了'); return { code: code.replace("query: '?inline'", "query: '?url'"), map: null }; } } };
export default defineConfig(({ mode }) => mode === 'web'
  ? { base: './', plugins: [split], build: { target: 'es2022', outDir: 'dist-web', assetsInlineLimit: 0, chunkSizeWarningLimit: 5000 } }
  : { base: './', plugins: [viteSingleFile()], build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 5000 }, server: { port: 5178 } });
