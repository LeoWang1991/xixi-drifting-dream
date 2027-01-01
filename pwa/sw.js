// 离线也能玩：页面先问网络，断网才用存下的；资源名带指纹，存过就不再取
const V = '__V__', CORE = __CORE__, REST = __REST__, NAME = 'boat-' + V;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(async c => { const old = await caches.keys().then(k => k.filter(n => n.startsWith('boat-') && n !== NAME)); await Promise.all(CORE.map(async u => { for (const n of u === './' ? [] : old) { const r = await (await caches.open(n)).match(u); if (r) return c.put(u, r); } return c.add(new Request(u, { cache: 'no-cache' })); })); }).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
/* 声音有好几兆：等页面都开好了，再一个一个慢慢存 */
self.addEventListener('message', e => { if (e.data !== 'keep') return; e.waitUntil((async () => { const c = await caches.open(NAME), old = (await caches.keys()).filter(n => n.startsWith('boat-') && n !== NAME); for (const u of REST) { if (await c.match(u)) continue; let r = null; for (const n of old) r ??= await (await caches.open(n)).match(u); try { r ??= await fetch(u); if (r.ok) await c.put(u, r); } catch { return; } } for (const n of old) await caches.delete(n); })()); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  /* 介绍页等别的页面照常走网络，不当成游戏存 */ if (e.request.mode === 'navigate' && u.pathname.replace(/index\.html$/, '') !== new URL('./', location.href).pathname) return;
  if (e.request.mode === 'navigate') { e.respondWith(Promise.race([fetch(e.request), new Promise((_, no) => setTimeout(no, 4000))]).then(r => { if (r.ok) { const k = r.clone(); caches.open(NAME).then(c => c.put('./', k)); } return r; }).catch(async () => (await caches.match('./')) || fetch(e.request))); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(m => m || fetch(e.request).then(r => { if (r.ok && r.status === 200 && u.pathname.includes('/assets/')) { const k = r.clone(); caches.open(NAME).then(c => c.put(e.request, k)); } return r; })));
});
