/* يفتح دفتري دون اتصال، ويعرض التنبيهات. */
const V = 'df-dfc2601e05', FONTS = 'df-fonts', PUSH = 'df-push';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
/* الصفحة وحدها شرط، فلا يمنع تعثر أيقونة على شبكة ضعيفة حفظ دفتري */
const bring = async (c, f) => { const x = await fetch(new Request(f, { cache: 'reload' })); if (!x.ok) throw new Error(f + ' ' + x.status); await c.put(f, x); };
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(async c => { await bring(c, './'); await Promise.allSettled(FILES.slice(1).map(f => bring(c, f))); }).then(() => self.skipWaiting())));
/* تطلبه الصفحة عند كل فتح: يعيد حفظ ما ينقص، إن أفرغ الهاتف المخزن أو لم يكتمل */
async function keep() { const c = await caches.open(V); await Promise.allSettled(FILES.map(async f => await c.match(f) || bring(c, f))); return !!await c.match('./'); }
self.addEventListener('message', e => { if (e.data && e.data.keep) e.waitUntil(keep().catch(() => false).then(ok => { if (e.ports[0]) e.ports[0].postMessage(ok); })); });
/* رزنامة على العنوان نفسه، فلا نمس إلا مخازن دفتري */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('df-') && ![V, FONTS, PUSH].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate' && u.origin === location.origin) return e.respondWith(page(e));
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com$/.test(u.origin)) return e.respondWith(caches.open(FONTS).then(async c => await c.match(r) || fetch(r).then(x => { if (x.ok) c.put(r, x.clone()); return x; })));
  if (u.origin === location.origin) e.respondWith(caches.open(V).then(c => c.match(r)).then(x => x || fetch(r)));
});
/* نسخة الشبكة إن وصلت بسرعة، وإلا فالمحفوظة فورا */
async function page(e) {
  const c = await caches.open(V).catch(() => null), had = c && await c.match('./').catch(() => null), net = fetch(e.request).then(x => x.ok || x.type === 'opaqueredirect' ? x : Promise.reject(x));
  const after = (ms, x) => new Promise(ok => setTimeout(() => ok(x), ms));
  if (had) return Promise.race([net.catch(() => had), after(1200, had)]);
  /* لا نسخة محفوظة: نحفظ ما يصل، ولا ننتظر بلا حد شبكة لا ترد */
  e.waitUntil(net.then(x => c && x.ok && !x.redirected && c.put('./', x.clone())).catch(() => {}));
  return Promise.race([net.then(x => x.clone()).catch(none), after(8000).then(none)]);
}
const none = () => new Response('<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>دفتري</title><style>:root{color-scheme:light dark}body{font:17px/1.8 system-ui,sans-serif;display:grid;place-content:center;min-height:90vh;margin:0;padding:24px;text-align:center}button{font:inherit;padding:10px 28px;border:0;border-radius:10px;background:#2f4fc0;color:#fff;margin:auto}</style><body><h1>لا يوجد اتصال</h1><p>لم تُحفظ نسخة من دفتري على هذا الجهاز بعد. افتحه مرة والإنترنت متصل، وسيعمل بعدها دون إنترنت.</p><button onclick="location.reload()">إعادة المحاولة</button>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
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
