// Service worker
// מעטפת: network-first עם timeout (העדכני כשיש רשת, מהמטמון כשאין או כשהרשת תקועה).
// תמונות ופונטים: cache-first. תזכורת לימוד יומית: periodicsync. לחיצה על התראה: פותחת את האפליקציה.
const V = 'teoria-v55';
// תמונות שהורדו לשימוש בלי רשת ופונטים: שם קבוע – לא נמחקים בכל עדכון גרסה
const IMG = 'teoria-img';
// הקלטות הקול הטבעי: שם קבוע, cache-first (קובץ לפי hash של הטקסט – לא משתנה)
const VOICE = 'teoria-voice-v4'; // voice/v4/<קול>/ – מטמון של גרסה קודמת נמחק ב-activate
const KEEP = [V, IMG, VOICE, 'teoria-meta'];
// עוקף את מטמון ה-HTTP של הדפדפן (data עם max-age): גרסה חדשה לא תשמור questions.json ישן
const fresh = u => new Request(u, { cache: 'reload' });
// מעטפת קריטית בלבד: ההתקנה מהירה גם בגלישה סלולרית
const SHELL = ['index.html', 'css/app.css', 'css/illus.css', 'js/app.js', 'js/knowledge.js', 'js/store.js', 'js/sims.js', 'js/fx.js', 'js/icons.js', 'js/deep.js',
  'js/insight.js', 'js/freetext.js', 'js/lures.js', 'js/parking.js', 'js/hazard.js', 'js/tts.js', 'js/speechtext.js', 'js/say.js', 'js/backup.js', 'js/logic.js', 'js/pretrip.js', 'js/vehicles.js', 'js/journey.js', 'js/difficulty.js', 'js/support.js', 'js/roadtest.js', 'js/tracks.js', 'js/enrich.js', 'js/grow.js', 'js/weave.js', 'js/theme.js',
  'data/questions.json', 'data/imgrole.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/secular-one-hebrew-400-normal.woff2', 'fonts/assistant-hebrew-400-normal.woff2', 'fonts/assistant-hebrew-600-normal.woff2', 'fonts/assistant-hebrew-700-normal.woff2', 'fonts/assistant-hebrew-800-normal.woff2'];
// ההיגיון לכל השאלות: נשמר ברקע אחרי ההתקנה, כדי שיעבוד גם בלי רשת
const LOGIC = ['data/logic/0.json', 'data/logic/1.json', 'data/logic/10.json', 'data/logic/11.json', 'data/logic/12.json', 'data/logic/13.json', 'data/logic/14.json', 'data/logic/15.json', 'data/logic/16.json', 'data/logic/17.json', 'data/logic/18.json', 'data/logic/2.json', 'data/logic/3.json', 'data/logic/4.json', 'data/logic/5.json', 'data/logic/6.json', 'data/logic/7.json', 'data/logic/8.json', 'data/logic/9.json', 'data/logic/e.json'];
const NET_TIMEOUT = 3500; // רשת שלא עונה (lie-fi): אחרי 3.5 שניות עוברים למטמון

// קבצים במעטפת שעוד עלולים לא להיות בשרת (תפקיד התמונה): נשמרים אם קיימים, ולא מכשילים את ההתקנה
const OPTIONAL = new Set(['data/imgrole.json']);
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => Promise.all([c.addAll(SHELL.filter(f => !OPTIONAL.has(f)).map(fresh)),
  ...[...OPTIONAL].map(f => fetch(fresh(f)).then(r => r.ok ? c.put(f, r) : null).catch(() => {}))])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  // מעבר חד-פעמי: תמונות מהמטמון הישן לפי גרסה (teoria-vNN-img) עוברות ל-IMG לפני המחיקה
  const migrate = async ks => { const old = ks.filter(k => /^teoria-v\d+-img$/.test(k)); if (!old.length) return; const dst = await caches.open(IMG);
    for (const k of old) { const src = await caches.open(k); for (const req of await src.keys()) if (!(await dst.match(req))) { const r = await src.match(req); if (r) await dst.put(req, r); } } };
  e.waitUntil(caches.keys().then(async ks => { await migrate(ks).catch(() => {}); return Promise.all(ks.filter(k => !KEEP.includes(k)).map(k => caches.delete(k))); }).then(() => self.clients.claim())
    .then(() => caches.open(V)).then(async c => { for (const f of LOGIC) if (!(await c.match(f))) await c.add(fresh(f)).catch(() => {}); }));
});

// הורדת כל תמונות השאלות לשימוש בלי רשת – רק לפי בקשת המשתמש (כ-4.5MB)
self.addEventListener('message', e => {
  if (e.data?.type === 'cache-voice' && Array.isArray(e.data.urls)) {
    const urls = e.data.urls.filter(u => typeof u === 'string' && /^voice\/v[45]\/[a-z]{2,12}\/(index\.json|[a-z0-9]{1,12}(-\d{1,3})?\.opus)$/.test(u)).slice(0, 60000);
    e.waitUntil((async () => {
      const c = await caches.open(VOICE); let done = 0, failed = 0, i = 0;
      const post = async () => (await clients.matchAll()).forEach(w => w.postMessage({ type: 'voice-progress', done, failed, total: urls.length }));
      // 6 הורדות במקביל. כישלון נספר בנפרד – לא מדווחים "נשמר" על מה שלא נשמר
      const worker = async () => { while (i < urls.length) { const u = urls[i++];
        if (!(await c.match(u))) { try { const r = await fetch(u, { cache: 'reload' }); if (r.status !== 200) throw 0; await c.put(u, r); } catch { failed++; } }
        done++; if (done % 200 === 0 || done === urls.length) await post(); } };
      await Promise.all(Array.from({ length: 6 }, worker));
    })());
    return;
  }
  if (e.data?.type !== 'cache-images' || !Array.isArray(e.data.urls)) return;
  const urls = e.data.urls.filter(u => typeof u === 'string' && /^img\/q\/[\w-]+\.webp$/.test(u));
  e.waitUntil((async () => {
    const c = await caches.open(IMG); let done = 0, failed = 0;
    for (const u of urls) { if (!(await c.match(u))) await c.add(u).catch(() => { failed++; }); done++;
      if (done % 25 === 0 || done === urls.length) (await clients.matchAll()).forEach(w => w.postMessage({ type: 'cache-progress', done, failed, total: urls.length })); }
  })());
});

const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, err => { clearTimeout(t); rej(err); }); });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/img/q/') || u.pathname.includes('/fonts/')) {
    // כל המטמונים: פונטים שנשמרו בהתקנה (במטמון הגרסה) נמצאים גם בלי רשת
    e.respondWith(caches.match(e.request).then(hit => hit || caches.open(IMG).then(c => fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (/\/voice\/v[45]\//.test(u.pathname)) {
    // רשימת ההקלטות: רשת קודם (עדכונים), גיבוי מכל מטמון. ההקלטות: מטמון קודם.
    // <audio> שולח Range ומקבל 206 שאי אפשר לשמור – לכן מביאים את הקובץ המלא בבקשה נפרדת ושומרים רק 200
    const key = u.origin + u.pathname;
    if (u.pathname.endsWith('/index.json')) {
      e.respondWith(caches.open(VOICE).then(c => fetch(key, { cache: 'no-cache' }).then(r => { if (r.status === 200) c.put(key, r.clone()); return r; })
        .catch(() => caches.match(key).then(hit => hit || Response.error()))));
      return;
    }
    if (u.pathname.endsWith('.opus')) {
      e.respondWith(caches.match(key).then(hit => hit || caches.open(VOICE).then(c => fetch(key).then(r => { if (r.status === 200) c.put(key, r.clone()).catch(() => {}); return r; }))));
      return;
    }
  }
  const nav = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const c = await caches.open(V);
    const cached = () => c.match(nav ? 'index.html' : e.request, { ignoreSearch: true });
    // נתונים (/data/): תמיד מהשרת, לא ממטמון ה-HTTP
    const net = fetch(u.pathname.includes('/data/') ? new Request(e.request, { cache: 'reload' }) : e.request).then(r => { if (r.ok) c.put(nav ? 'index.html' : e.request, r.clone()); return r; });
    try {
      // network-first, אבל לא מחכים לנצח: אם יש עותק במטמון – אחרי 3.5 שניות מגישים אותו
      const have = await cached();
      return await (have ? withTimeout(net, NET_TIMEOUT) : net);
    } catch {
      // index.html רק לניווט; קובץ נתונים שחסר – כישלון רשת רגיל (לא HTML במקום JSON)
      return (await cached()) || (nav ? await c.match('index.html') : null) || Response.error();
    }
  })());
});

// תזכורת יומית – רק אם לא למדו היום
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'study-reminder') return;
  e.waitUntil((async () => {
    const c = await caches.open('teoria-meta');
    // אחרי מועד המבחן: "איך היה?" – פעם אחת לכל מועד, מ-15:00 ביום המבחן
    try {
      const x = await c.match('/__exam'), ex = x ? await x.json() : null, sent = await c.match('/__exam-notified'), sentFor = sent ? await sent.text() : '';
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ex?.d || ''), now = new Date();
      if (m && !ex.asked && sentFor !== ex.d) {
        const day = new Date(+m[1], +m[2] - 1, +m[3], 15), age = now - day;
        if (age >= 0 && age < 60 * 864e5) {
          await self.registration.showNotification('איך היה המבחן?', { body: 'ספר לנו אם עברת. לוקח שנייה.', tag: 'after-exam', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'he', dir: 'rtl', data: { url: './#home' } });
          await c.put('/__exam-notified', new Response(ex.d));
          return;
        }
      }
    } catch {}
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
    const url = e.notification.data?.url || './#practice';
    if (all.length) { if (e.notification.tag === 'after-exam') all[0].navigate?.(url).catch(() => {}); return all[0].focus(); }
    return clients.openWindow(url);
  })());
});
