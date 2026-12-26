/* يفتح دفتري دون اتصال، ويعرض التنبيهات. */
const V = 'df-6064f19275', FONTS = 'df-fonts', PUSH = 'df-push';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
/* رزنامة على العنوان نفسه، فلا نمس إلا مخازن دفتري */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('df-') && ![V, FONTS, PUSH].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate' && u.origin === location.origin) return e.respondWith(page(r));
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com$/.test(u.origin)) return e.respondWith(caches.open(FONTS).then(async c => await c.match(r) || fetch(r).then(x => { if (x.ok) c.put(r, x.clone()); return x; })));
  if (u.origin === location.origin) e.respondWith(caches.open(V).then(c => c.match(r)).then(x => x || fetch(r)));
});
/* نسخة الشبكة إن وصلت بسرعة، وإلا فالمحفوظة فورا */
async function page(r) {
  const had = await (await caches.open(V)).match('./'), net = fetch(r).then(x => x.ok || x.type === 'opaqueredirect' ? x : Promise.reject(x));
  if (!had) return net;
  return Promise.race([net.catch(() => had), new Promise(ok => setTimeout(() => ok(had), 1200))]);
}
/* الإشارة تصل فارغة، فنجلب نص التنبيه من خادم صاحب الأداة ولا يمر على خدمة التنبيهات */
self.addEventListener('push', e => e.waitUntil(notify()));
async function notify() {
  let list = null;
  for (let i = 0; i < 3 && !list; i++) {
    try {
      const l = await (await (await caches.open(PUSH)).match('link')).json();
      const t = await (await fetch('https://script.google.com/macros/s/' + l.id + '/exec', { method: 'POST', credentials: 'omit', body: JSON.stringify({ k: l.key, a: 'due', x: { ep: l.ep } }) })).text();
      if (t[0] === '+') list = JSON.parse(t.slice(1)).list; else if (t[0] === '-') break;
    } catch (err) { await new Promise(r => setTimeout(r, 2000)); }
  }
  if (!list || !list.length) list = [{ tag: 'df', go: '', title: 'دفتري', body: 'لديك تنبيه جديد. افتح الأداة لتراه.' }];
  await Promise.all(list.map(n => self.registration.showNotification(n.title, { body: n.body, tag: n.tag || 'df', renotify: true, icon: 'icon-192.png', lang: 'ar', dir: 'rtl', data: { go: n.go || '' } })));
}
self.addEventListener('notificationclick', e => {
  const go = (e.notification.data || {}).go || '';
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => x.url.startsWith(self.registration.scope)); return c ? c.focus().then(w => w.postMessage({ open: go })) : clients.openWindow(go ? './?go=' + encodeURIComponent(go) : './'); }));
});
