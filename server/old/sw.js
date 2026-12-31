// 旧网址的离线缓存功成身退：清掉自己的缓存，注销
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (/^(boat|river|drift)/.test(k)) await caches.delete(k); await self.registration.unregister(); })()));
