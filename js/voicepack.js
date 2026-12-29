// הקול המוקלט לשימוש בלי קליטה: חבילה אחת לבחירה, לפי הרישיון של הלומד.
// הכלל: חבילה פועלת רק אחרי שכולה ירדה ונבדקה. עד אז הקבצים בצד ולא מוגשים, כדי שלא יקרה שבלי קליטה יש קול בחלק מהשאלות.
//   - כל הורדה נשמרת במטמון משלה (teoria-voice-dl-…). בסיום נכתבת בו רשומת "מוכן", ורק אז ה-Service Worker מגיש ממנו (sw.js)
//   - הורדה שנעצרה (ידנית, רשת, סגירת האפליקציה) נשארת מסומנת בהגדרות ובדף הבית עד שממשיכים או מבטלים
//   - packs.json (scripts/voice-v3/packs.mjs): לכל קטע – לאילו רישיונות וסוגי תוכן הוא שייך, וגודלו
import { state } from './store.js';
import { ic } from './icons.js';
import { LICENSES } from './knowledge.js';
import { loadRec, voiceDirs, voiceBase, recVoice, recOn } from './tts.js';

const LIVE = 'teoria-voice-v4', PRE = 'teoria-voice-dl-', KEY = 'teoria-voice-pack', WORKERS = 8, SMALL = 8e6;
const READY = () => new URL('voice/__ready', location.href).href;
const has = typeof window !== 'undefined' && 'caches' in window;
export const mb = b => b <= 0 ? '0 מגה' : b < 1e6 ? 'פחות ממגה' : `${Math.round(b / 1e6)} מגה`;

// סוגי התוכן לפי הסדר ב-packs.json: 0 שאלות, 1 הסבר, 2 להעמיק, 3 שאר המסכים
const STEP = { 0: 'שאלות ותשובות', 3: 'מדריכים ומילון', 1: 'הסברים אחרי תשובה', 2: 'למה כל אפשרות נכונה או שגויה' };
const PACKS = {
  basic: { t: 'בסיסי', d: 'שאלות, תשובות ומדריכים', l: [0, 3] },
  mid: { t: 'מומלץ', d: 'גם ההסבר אחרי כל תשובה', l: [0, 3, 1] },
  full: { t: 'מלא', d: 'כל מה שיש לו כפתור הקראה', l: [0, 3, 1, 2] },
};

// ---------------------------------------------------------------- מצב שמור: {ready:{pack,bank,size,build,miss}, job:{pack,bank,cache,total,got,why}, offer}
let st = read();
function read() {
  let s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const o = v => v && typeof v === 'object' && Object.hasOwn(PACKS, v.pack) && typeof v.bank === 'string' ? v : null, n = v => Number.isFinite(v) && v >= 0 ? v : 0;
  const r = o(s?.ready), j = o(s?.job);
  return { ready: r && { pack: r.pack, bank: r.bank, size: n(r.size), build: n(r.build), miss: n(r.miss) },
    job: j && typeof j.cache === 'string' && j.cache.startsWith(PRE) ? { pack: j.pack, bank: j.bank, cache: j.cache, total: n(j.total), got: n(j.got), why: ['user', 'net', 'full', 'err'].includes(j.why) ? j.why : 'closed' } : null,
    offer: s?.offer === true };
}
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
const subs = new Set(), tell = () => subs.forEach(f => { try { f(); } catch {} });
let run = null, build = 0; // run: ההורדה שרצה עכשיו

const myBank = () => LICENSES.find(l => l.id === state.license)?.bank || 'B';
const licName = () => LICENSES.find(l => l.id === state.license)?.name || '';
const pct = j => j.total ? Math.min(99, Math.floor(100 * j.got / j.total)) : 0;
// בשביל ההודעה "אין רשת": האם החבילה פעילה, באמצע, או לא הורדה
export const packState = () => st.job ? { s: 'part', pct: pct(st.job) } : st.ready ? { s: 'ready' } : { s: 'none' };
export const offerPack = () => { if (!st.ready && !st.job && !st.offer) { st.offer = true; write(); tell(); } };

// ---------------------------------------------------------------- רשימת הקטעים
let packs = null, packsFor = '';
async function loadPacks() {
  const id = recVoice();
  if (packs && packsFor === id) return packs;
  const [set, raw] = await Promise.all([loadRec(), fetch(voiceBase(id) + 'packs.json').then(r => { if (!r.ok) throw new Error('packs'); return r.json(); })]);
  if (!set || !Array.isArray(raw?.groups)) throw new Error('packs');
  const clips = [];
  for (const [q, e, d, s, , list] of raw.groups) for (const x of list.split(' ')) {
    const [h, z] = x.split('.'), url = set.get(h);
    if (url) clips.push({ url, size: parseInt(z, 36) || 0, m: [q, e, d, s] });
  }
  packs = { banks: raw.banks, clips }; packsFor = id;
  return packs;
}
// הקטעים של חבילה, לפי סדר השלבים; k = השלב שהקטע שייך אליו
function wanted(P, pack, bank) {
  const b = P.banks.indexOf(bank), L = PACKS[pack].l, out = [];
  for (const c of P.clips) { const k = L.findIndex(l => c.m[l] >> b & 1); if (k >= 0) out.push({ url: c.url, size: c.size, k }); }
  return out.sort((x, y) => x.k - y.k);
}
const sum = a => a.reduce((x, c) => x + c.size, 0);
const rel = u => { const p = new URL(u).pathname, b = new URL('.', location.href).pathname; return p.startsWith(b) ? p.slice(b.length) : p.slice(1); };
const urlsIn = async name => await caches.has(name) ? (await (await caches.open(name)).keys()).map(r => rel(r.url)) : [];
const isReady = async name => !!await caches.match(READY(), { cacheName: name });
async function readyCaches() { const o = []; for (const n of await caches.keys()) if (n.startsWith(PRE) && await isReady(n)) o.push(n); return o; }
async function readyUrls() { const o = new Set(); for (const n of await readyCaches()) for (const u of await urlsIn(n)) o.add(u); return o; }

// ---------------------------------------------------------------- הורדה
async function start(pack, { silent = false } = {}) {
  if (run || !has) return;
  const bank = myBank();
  const j = run = { silent, stop: '', steps: [], left: 0, prep: true, end: false };
  if (!silent) { st.job = { pack, bank, cache: st.job?.cache || PRE + Date.now().toString(36), total: st.job?.total || 0, got: st.job?.got || 0, why: 'closed' }; st.offer = false; write(); }
  const name = silent ? PRE + 'u' + Date.now().toString(36) : st.job.cache;
  tell();
  const hold = why => { j.why = why; };
  try {
    const P = await loadPacks(), list = wanted(P, pack, bank), done = await readyUrls(), mine = new Set(await urlsIn(name));
    const need = list.filter(c => !done.has(c.url)), todo = need.filter(c => !mine.has(c.url)), total = sum(need);
    j.steps = PACKS[pack].l.map((l, k) => { const a = need.filter(c => c.k === k); return { t: STEP[l], total: sum(a), got: sum(a.filter(c => mine.has(c.url))) }; }).filter((s, k) => { s.k = k; return s.total > 0; });
    const stepOf = new Map(j.steps.map(s => [s.k, s]));
    j.total = total; j.got = total - sum(todo); j.prep = false;
    const keep = () => { if (!silent && st.job) { st.job.total = total; st.job.got = j.got; write(); } };
    keep(); tell();
    const est = await navigator.storage?.estimate?.().catch(() => null);
    if (est?.quota && est.quota - est.usage < sum(todo) * 1.1) { j.need = sum(todo); hold('full'); return; }
    navigator.storage?.persist?.().catch(() => {}); // שהדפדפן לא ימחק את החבילה כשנגמר המקום
    const c = await caches.open(name), live = await caches.open(LIVE);
    let last = 0, full = false, row = 0;
    const one = async x => {
      try {
        const hit = await live.match(x.url); // כבר נשמר תוך כדי האזנה: עובר לחבילה בלי להוריד שוב
        const r = hit || await fetch(x.url + '?dl'); // ?dl: ה-Service Worker לא מתערב
        if (r.status !== 200) return false;
        await c.put(x.url, r); if (hit) live.delete(x.url); return true;
      } catch (e) { if (e?.name === 'QuotaExceededError') full = true; return false; }
    };
    // עד 3 סבבים: קטע בודד שנכשל לא משאיר חבילה חסרה
    let queue = todo;
    for (let round = 0; queue.length && round < 3 && !j.stop && !full && row < 16; round++) {
      const again = []; let i = 0;
      await Promise.all(Array.from({ length: WORKERS }, async () => {
        while (i < queue.length && !j.stop && !full && row < 16) {
          const x = queue[i++];
          if (await one(x)) { j.got += x.size; stepOf.get(x.k).got += x.size; row = 0; } else { again.push(x); row++; }
          if (performance.now() - last > 300) { last = performance.now(); keep(); tell(); }
        }
      }));
      queue = [...again, ...queue.slice(i)];
    }
    keep();
    if (j.stop) return hold(j.stop);
    if (full) return hold('full');
    if (queue.length) return hold(row >= 16 || navigator.onLine === false ? 'net' : 'err');
    // שלב אחרון: בודקים שכל הקטעים באמת שמורים, ורק אז מפעילים
    j.end = true; tell();
    const got = new Set(await urlsIn(name)), all = await readyUrls();
    if (list.some(x => !got.has(x.url) && !all.has(x.url))) return hold('err');
    for (const u of [...voiceDirs(recVoice()).map(d => d + 'index.json'), voiceBase(recVoice()) + 'packs.json']) { const r = await fetch(u); if (r.ok) await live.put(u, r); }
    await c.put(READY(), new Response(JSON.stringify({ pack, bank })));
    // מה שכבר לא שייך לחבילה (רישיון קודם, הקלטה שהוחלפה) נמחק רק עכשיו
    const mineAll = new Set(list.map(x => x.url));
    for (const n of await readyCaches()) { const k = await caches.open(n); let left = 0; for (const u of await urlsIn(n)) { if (!u.endsWith('.opus')) continue; if (mineAll.has(u)) left++; else await k.delete(u); } if (!left) await caches.delete(n); }
    st.ready = { pack, bank, size: sum(list), build, miss: 0 }; if (!silent) { st.job = null; j.ok = true; } write();
  } catch { hold(navigator.onLine === false ? 'net' : 'err'); }
  finally {
    run = null;
    if (silent && j.why) caches.delete(name).catch(() => {});
    if (!silent && st.job) { st.job.why = j.why || 'err'; write(); }
    if (j.ok) import('./fx.js').then(m => m.toast('הקול של יעל מותקן, ופועל עכשיו גם בלי קליטה.', 'ok', 4200)).catch(() => {});
    tell();
  }
}
const pause = why => { if (run) { run.stop = why; tell(); } };
async function cancelJob() { const n = st.job?.cache; st.job = null; write(); tell(); if (n && !await isReady(n)) await caches.delete(n); }
async function removeAll() { for (const n of await caches.keys()) if (n.startsWith(PRE)) await caches.delete(n); st = { ready: null, job: null, offer: false }; write(); tell(); }

// פעם אחת בעליית האפליקציה: ממשיכים הורדה שנקטעה (ב-WiFi), ומשלימים עדכון קטן של ההקלטות
export function initVoicePacks(ver) {
  build = ver; if (!has) return;
  const cell = () => navigator.connection?.type !== 'wifi';
  addEventListener('online', () => { if (st.job?.why === 'net' && !run) start(st.job.pack); });
  setTimeout(async () => {
    try {
      for (const n of await caches.keys()) if (n.startsWith(PRE) && n !== st.job?.cache && !run && !await isReady(n)) await caches.delete(n); // שאריות
      if (st.ready && !(await readyCaches()).length) { st.ready = null; write(); tell(); } // הדפדפן מחק את המטמון
      if (!recOn() || navigator.onLine === false || run) return;
      if (st.job) { if (st.job.why !== 'user' && st.job.why !== 'full' && !cell()) start(st.job.pack); return; }
      if (st.ready && (st.ready.build !== build || st.ready.bank !== myBank())) await checkReady();
    } catch {}
  }, 6000);
}
// החבילה המותקנת מול הרישיון והגרסה הנוכחיים: חסר מעט – משלימים בשקט; חסר הרבה – מסמנים שצריך להשלים
async function checkReady() {
  const P = await loadPacks(), have = await readyUrls(), miss = sum(wanted(P, st.ready.pack, myBank()).filter(c => !have.has(c.url)));
  if (miss && miss < SMALL) return start(st.ready.pack, { silent: true });
  st.ready.miss = miss; if (!miss) { st.ready.build = build; st.ready.bank = myBank(); } write(); tell();
}

// ---------------------------------------------------------------- תצוגה
const WHY = { user: 'ההורדה מושהית.', net: 'ההורדה נעצרה כי אין רשת. היא תמשיך לבד כשהרשת תחזור.', closed: 'ההורדה נעצרה באמצע.', full: 'אין מספיק מקום פנוי בטלפון. צריך לפנות מקום ואז להמשיך.', err: 'חלק מהקבצים לא ירדו.' };
const stepsHTML = j => `<ol class="vp-steps">${j.steps.map(s => { const ok = s.got >= s.total, on = !ok && s.got > 0; return `<li class="${ok ? 'ok' : on ? 'on' : ''}"><i>${ok ? ic('check') : ''}</i><span>${s.t}</span><b><bdi>${ok ? '' : on ? Math.floor(100 * s.got / s.total) + '%' : mb(s.total)}</bdi></b></li>`; }).join('')}<li class="${j.end ? 'on' : ''}"><i></i><span>בדיקה והפעלה</span><b></b></li></ol>`;
const meter = p => `<span class="meter vp-m"><i style="width:${p}%"></i></span>`;

export function mountVoicePacks(host) {
  if (!host) return () => {};
  if (!has || !recOn()) { host.innerHTML = ''; return () => {}; }
  let P = null, pick = st.ready?.pack || 'mid', change = false, del = false, have = null;
  const draw = () => {
    if (!host.isConnected) { subs.delete(onTell); return; }
    const J = st.job, act = document.activeElement?.closest?.('#vdl [data-vk]')?.dataset.vk;
    let h;
    if (run && !run.silent) h = `<div class="vp-head"><b>${run.end ? 'בודק ומפעיל…' : run.stop ? 'עוצר…' : run.prep ? 'מכין את ההורדה…' : `מוריד: <bdi>${pct(run)}%</bdi>`}</b>${run.prep || run.end ? '' : `<small><bdi>${Math.round(run.got / 1e6)}</bdi> מתוך ${mb(run.total)}</small>`}</div>${meter(run.prep ? 0 : run.end ? 100 : pct(run))}
      ${run.prep ? '' : stepsHTML(run)}<p class="hint">אפשר להמשיך ללמוד, רק לא לסגור את האפליקציה. הקול יפעל בלי קליטה כשכל השלבים יסתיימו.</p>
      ${run.end ? '' : `<button class="btn wide ghost" type="button" data-vp="pause" data-vk="pause"${run.stop ? ' disabled' : ''}>השהיה</button>`}`;
    else if (J) h = `<div class="vp-warn">${ic('triangle-alert')}<span><b>ההורדה לא הושלמה: <bdi>${pct(J)}%</bdi></b><small>${WHY[J.why]} עד הסיום הקול לא יפעל בלי קליטה.</small></span></div>${meter(pct(J))}
      <button class="btn wide" type="button" data-vp="resume" data-vk="resume">${ic('download')} המשך הורדה${J.total ? ` · נשארו ${mb(J.total - J.got)}` : ''}</button>
      <button class="btn wide quiet" type="button" data-vp="cancel" data-vk="cancel">ביטול ומחיקה</button>`;
    else if (st.ready && !change) {
      const R = st.ready, other = R.bank !== myBank();
      h = `${R.miss ? `<div class="vp-warn">${ic('triangle-alert')}<span><b>${other ? 'הרישיון הוחלף' : 'יש הקלטות חדשות'}</b><small>כדי שהקול יפעל בכל השאלות בלי קליטה, צריך להשלים ${mb(R.miss)}.</small></span></div><button class="btn wide" type="button" data-vp="fill" data-vk="fill">${ic('download')} השלמה · ${mb(R.miss)}</button>`
        : `<div class="vp-done">${ic('check')}<span><b>מותקן, ופועל גם בלי קליטה</b><small>${PACKS[R.pack].t}: ${PACKS[R.pack].d} · ${mb(R.size)}</small></span></div>`}
        ${del ? `<p class="hint">למחוק את הקול מהטלפון? ברשת הוא ימשיך לפעול.</p><div class="vp-two"><button class="btn ghost" type="button" data-vp="del2" data-vk="del2">כן, למחוק</button><button class="btn ghost" type="button" data-vp="del0" data-vk="del0">לא</button></div>`
        : `<div class="vp-two"><button class="btn ghost" type="button" data-vp="change" data-vk="change">שינוי חבילה</button><button class="btn ghost" type="button" data-vp="del" data-vk="del">מחיקה</button></div>`}`;
    } else {
      const size = p => P ? sum(wanted(P, p, myBank())) : 0, left = P ? sum(wanted(P, pick, myBank()).filter(c => !have.has(c.url))) : 0, same = change && pick === st.ready?.pack;
      h = `<p class="hint">ברשת הקול פועל גם בלי הורדה. ההורדה היא למי שלומד גם בלי קליטה.</p>
        <div class="vp-opts" role="radiogroup" aria-label="מה להוריד">${Object.entries(PACKS).map(([k, p]) => `<label class="vp-o${k === pick ? ' on' : ''}"><input type="radio" name="vp-pack" value="${k}" data-vk="p-${k}"${k === pick ? ' checked' : ''}><span><b>${p.t}</b><small>${p.d}</small></span><span class="vp-z">${P ? mb(size(k)) : '…'}</span></label>`).join('')}</div>
        <button class="btn wide" type="button" data-vp="go" data-vk="go"${P && !same ? '' : ' disabled'}>${same ? 'זו החבילה המותקנת' : change && !left ? 'מעבר לחבילה הזו' : `${ic('download')} הורדה${P ? ` · ${mb(left)}` : ''}`}</button>
        ${change ? '<button class="btn wide quiet" type="button" data-vp="back" data-vk="back">חזרה</button>' : licName() ? `<p class="hint">מתאים לרישיון שלך: ${licName()}.</p>` : ''}`;
    }
    host.innerHTML = h;
    if (act) host.querySelector(`[data-vk="${act}"]`)?.focus({ preventScroll: true });
  };
  const load = async () => {
    try { have = await readyUrls(); P = await loadPacks(); draw(); }
    catch { if (host.isConnected && !st.ready && !st.job) host.innerHTML = `<p class="hint">כדי להוריד את הקול צריך רשת.</p><button class="btn wide ghost" type="button" data-vp="retry">לנסות שוב</button>`; }
  };
  const onTell = () => { if (!run && st.ready) change = false; draw(); if (!run) readyUrls().then(h => { have = h; }); };
  const onChange = e => { if (e.target.name !== 'vp-pack') return; e.stopPropagation(); pick = e.target.value; draw(); };
  const onClick = e => {
    const a = e.target.closest('[data-vp]')?.dataset.vp; if (!a) return; e.stopPropagation();
    if (a === 'go') start(pick); else if (a === 'resume') start(st.job.pack); else if (a === 'fill') start(st.ready.pack);
    else if (a === 'pause') pause('user'); else if (a === 'cancel') cancelJob(); else if (a === 'retry') load();
    else if (a === 'change') { change = true; pick = st.ready.pack; draw(); } else if (a === 'back') { change = false; draw(); }
    else if (a === 'del') { del = true; draw(); } else if (a === 'del0') { del = false; draw(); } else if (a === 'del2') { del = false; removeAll(); }
  };
  host.addEventListener('change', onChange); host.addEventListener('click', onClick);
  subs.add(onTell); draw(); load();
  if (st.ready && !run && navigator.onLine !== false && (st.ready.bank !== myBank() || st.ready.build !== build)) checkReady().catch(() => {});
  return () => { subs.delete(onTell); host.removeEventListener('change', onChange); host.removeEventListener('click', onClick); };
}

// דף הבית: שורה רק כשיש מה לעשות – הורדה שרצה, הורדה שלא הושלמה, השלמה אחרי החלפת רישיון, או הצעה אחרי שההקראה נכשלה בלי רשת
export function mountPackRow(host) {
  if (!host) return () => {};
  const draw = () => {
    if (!host.isConnected) { subs.delete(draw); return; }
    const J = st.job, live = run && !run.silent;
    const row = !has || !recOn() ? null : live ? ['download', `מוריד את הקול של יעל: <bdi>${pct(run)}%</bdi>`, 'הקול יפעל בלי קליטה בסיום', pct(run)]
      : J ? ['triangle-alert', `הורדת הקול לא הושלמה: <bdi>${pct(J)}%</bdi>`, 'צריך להמשיך כדי שיפעל בלי קליטה', pct(J)]
      : st.ready?.miss ? ['triangle-alert', 'הקול של יעל צריך השלמה', `חסרים ${mb(st.ready.miss)} לרישיון שלך`]
      : st.offer ? ['download', 'להוריד את הקול של יעל?', 'כך ההקראה תפעל גם בלי קליטה'] : null;
    host.innerHTML = row ? `<div class="vp-home"><a class="rowi" href="#settings/voice">${ic(row[0])}<span class="t"><b>${row[1]}</b><small>${row[2]}</small>${row[3] == null ? '' : meter(row[3])}</span>${ic('chevron-left', 'chev')}</a>${st.offer && !live && !J ? `<button class="x" type="button" aria-label="הסתרה">${ic('x')}</button>` : ''}</div>` : '';
    host.querySelector('.x')?.addEventListener('click', () => { st.offer = false; write(); draw(); });
  };
  subs.add(draw); draw();
  return () => subs.delete(draw);
}
