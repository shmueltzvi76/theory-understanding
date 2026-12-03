// Service worker
// מעטפת: network-first (תמיד הגרסה העדכנית כשיש רשת, מהמטמון כשאין).
// תמונות ופונטים: cache-first. תזכורת לימוד יומית: periodicsync. לחיצה על התראה: פותחת את האפליקציה.
const V = 'teoria-v7';
const KEEP = [V, V + '-img', 'teoria-meta'];
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/knowledge.js', 'js/store.js', 'js/sims.js', 'js/fx.js', 'js/icons.js', 'js/deep.js', 'js/insight.js', 'js/freetext.js', 'js/lures.js', 'js/parking.js', 'js/hazard.js', 'js/tts.js', 'js/backup.js',
  'data/questions.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/secular-one-hebrew-400-normal.woff2', 'fonts/assistant-hebrew-400-normal.woff2', 'fonts/assistant-hebrew-700-normal.woff2'];

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !KEEP.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/img/q/') || u.pathname.includes('/fonts/')) {
    e.respondWith(caches.open(V + '-img').then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(V);
    try {
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch {
      return (await c.match(e.request, { ignoreSearch: true })) || (await c.match('index.html')) || Response.error();
    }
  })());
});

// תזכורת יומית – רק אם לא למדו היום
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'study-reminder') return;
  e.waitUntil((async () => {
    const c = await caches.open('teoria-meta');
    const r = await c.match('/__last-study');
    const last = r ? +(await r.text()) : 0;
    if (new Date(last).toDateString() === new Date().toDateString()) return;
    await self.registration.showNotification('15 דקות של תאוריה?', {
      body: 'החזרות שלך מחכות. סשן קצר עכשיו שווה יותר משעה מחר.', tag: 'study', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'he', dir: 'rtl',
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (all.length) return all[0].focus();
    return clients.openWindow('./#practice');
  })());
});
