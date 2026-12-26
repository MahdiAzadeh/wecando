// نسخه کش را هر بار که فایل‌ها تغییر می‌کنند بالا ببرید
const CACHE = 'challeshkade-v17';
const CDN = 'challeshkade-cdn'; // کتابخانه و فونت با آدرس نسخه‌دار؛ بین نسخه‌ها نگه داشته می‌شود
const SHELL = ['./', './index.html', './supabase.min.js', './manifest.json', './icon-192.png', './logo.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(SHELL.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => null))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== CDN).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const own = url.origin === self.location.origin;
  const cdn = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com'].includes(url.hostname);
  // درخواست‌های Supabase دست زده نمی‌شوند؛ داده‌ها همیشه از شبکه می‌آیند
  if (e.request.method !== 'GET' || (!own && !cdn) || url.pathname.endsWith('/version.json')) return;
  // اول از کش (سریع)، و برای فایل‌های خود برنامه به‌روزرسانی در پس‌زمینه
  const key = own && e.request.mode === 'navigate' ? './index.html' : e.request;
  e.respondWith(caches.open(own ? CACHE : CDN).then(async c => {
    const hit = await c.match(key);
    if (hit && !own) return hit;
    const net = fetch(own ? e.request.url : e.request, own ? {cache: 'no-cache'} : undefined)
      .then(res => { if (res.ok) c.put(key, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => null)); return hit; }
    return net;
  }));
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'چالشکده', {body: d.body || 'پیام جدید', icon: './icon-192.png', badge: './icon-192.png', dir: 'rtl', tag: d.post ? 'post-' + d.post : (d.pm ? 'pm-' : '') + (d.ws || 'chat'), renotify: true, data: {ws: d.ws, pm: d.pm, post: d.post}}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ws = e.notification.data?.ws;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    const c = list.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({chatWs: ws, pm: e.notification.data?.pm, post: e.notification.data?.post}); return c.focus(); }
    return self.clients.openWindow('./?chat=' + encodeURIComponent(ws || '') + (e.notification.data?.pm ? '&pm=1' : '') + (e.notification.data?.post ? '&npost=' + encodeURIComponent(e.notification.data.post) : ''));
  }));
});
