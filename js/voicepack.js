// הורדת הקול המוקלט לפי הקשר: רישיון × נושא × סוג תוכן. כל קטע (הקלטה) יודע לאילו רישיונות, נושאים ותכנים הוא שייך
// (packs.json, נבנה ב-scripts/voice-v3/packs.mjs), והפאנל מחשב מה חסר במכשיר ומוריד רק אותו.
// ההורדה רצה מהדף עצמו (לא מה-Service Worker, שהדפדפן עוצר אחרי כמה דקות), ולכן ממשיכה גם כשעוברים מסך.
import { state } from './store.js';
import { ic } from './icons.js';
import { LICENSES, TOPICS } from './knowledge.js';
import { loadRec, voiceDirs, voiceBase, recVoice, recOn } from './tts.js';

const CACHE = 'teoria-voice-v4', KEY = 'teoria-voice-dl', WORKERS = 8;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// שכבות התוכן, לפי הסדר ב-packs.json
const LAYERS = [
  ['שאלות ותשובות', 'כולל מבחן בשמע'],
  ['ההסבר אחרי תשובה', 'למה טעית, והכלל לזכור'],
  ['להעמיק: כל אפשרות', 'למה כל תשובה נכונה או שגויה'],
  ['מדריכים ושאר המסכים', 'כללים, מילון, חנייה, הטסט, בדיקה לפני נסיעה'],
];
export const mb = b => b <= 0 ? '0 מגה' : b < 1e6 ? 'פחות ממגה' : `${Math.round(b / 1e6)} מגה`;

// ---------------------------------------------------------------- נתונים
let packs = null, packsFor = '';
async function loadPacks() {
  const id = recVoice();
  if (packs && packsFor === id) return packs;
  const [set, raw] = await Promise.all([loadRec(), fetch(voiceBase(id) + 'packs.json').then(r => { if (!r.ok) throw new Error('packs'); return r.json(); })]);
  if (!set || !Array.isArray(raw?.groups)) throw new Error('packs');
  const clips = [];
  for (const [q, e, d, s, topics, list] of raw.groups) for (const x of list.split(' ')) {
    const [h, z] = x.split('.'), url = set.get(h);
    if (url) clips.push({ url, size: parseInt(z, 36) || 0, m: [q, e, d, s], t: topics });
  }
  packs = { banks: raw.banks, topics: raw.topics, clips }; packsFor = id;
  return packs;
}
// מה שמור במכשיר. קובץ של הקלטה שהוחלפה בגרסה חדשה (שם אחר) נמחק
async function cached(P) {
  const c = await caches.open(CACHE), have = new Set(), known = new Set(P.clips.map(x => x.url)), base = new URL('.', location.href).pathname;
  for (const r of await c.keys()) {
    const p = new URL(r.url).pathname, u = p.startsWith(base) ? p.slice(base.length) : p.slice(1);
    if (known.has(u)) have.add(u); else if (u.endsWith('.opus') && !/sample-\d\.opus$/.test(u)) c.delete(r);
  }
  return have;
}
const bankOf = id => LICENSES.find(l => l.id === id)?.bank;
export function wanted(P, sel) {
  const b = P.banks.indexOf(bankOf(sel.lic)); if (b < 0) return [];
  const T = topicsOf(P, sel.lic), tm = T.reduce((a, t) => sel.topics.includes(t) ? a | 1 << P.topics.indexOf(t) : a, 0);
  // מדריכים ושאר המסכים לא שייכים לנושא שאלה
  return P.clips.filter(c => sel.layers.some(l => c.m[l] >> b & 1 && (l === 3 || T.length < 2 || c.t & tm)));
}
const topicsOf = (P, lic) => bankOf(lic) === 'A3' ? ['ebike'] : P.topics.filter(t => t !== 'ebike');

// הבחירה נשמרת במכשיר. ברירת מחדל: הרישיון של הלומד, כל הנושאים, שאלות ותשובות + מדריכים
function readSel(P) {
  let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const lic = LICENSES.some(l => l.id === s.lic) && s.of === state.license ? s.lic : state.license || 'B';
  const arr = (a, ok, d) => Array.isArray(a) ? a.filter(ok) : d;
  return { of: state.license, lic, topics: arr(s.topics, t => P.topics.includes(t), P.topics.slice()), layers: arr(s.layers, l => Number.isInteger(l) && l >= 0 && l < LAYERS.length, [0, 3]) };
}
const saveSel = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

// ---------------------------------------------------------------- הורדה
// job אחד לכל האפליקציה, לא תלוי במסך הפתוח
let job = null, note = '';
const subs = new Set(), tell = () => subs.forEach(f => { try { f(); } catch {} });
async function start(list, have) {
  if (job) return;
  const todo = list.filter(c => !have.has(c.url)), total = todo.reduce((a, c) => a + c.size, 0);
  if (!todo.length) return;
  const j = job = { total, got: 0, failed: 0, stop: false }; note = ''; tell();
  let i = 0, row = 0, full = false, last = 0;
  try {
    const est = await navigator.storage?.estimate?.().catch(() => null);
    if (est?.quota && est.quota - est.usage < total * 1.1) { note = `אין מספיק מקום פנוי במכשיר: צריך ${mb(total)}, ופנוי ${mb(est.quota - est.usage)}.`; return; }
    navigator.storage?.persist?.().catch(() => {}); // שהדפדפן לא ימחק את ההורדה כשנגמר המקום
    const c = await caches.open(CACHE);
    // הרשימות עצמן, כדי שההקראה תדע גם בלי רשת מה מוקלט
    for (const u of [...voiceDirs(recVoice()).map(d => d + 'index.json'), voiceBase(recVoice()) + 'packs.json']) { const r = await fetch(u); if (r.ok) await c.put(u, r); }
    const one = async x => {
      for (let k = 0; k < 2; k++) {
        try {
          const r = await fetch(x.url + '?dl'); // ?dl: ה-Service Worker לא מתערב, והשמירה נעשית כאן
          if (r.status !== 200) throw new Error('status');
          await c.put(x.url, r); return true;
        } catch (e) { if (e?.name === 'QuotaExceededError') { full = true; return false; } }
      }
      return false;
    };
    const work = async () => {
      while (i < todo.length && !j.stop && !full && row < 12) {
        const x = todo[i++];
        if (await one(x)) { j.got += x.size; have.add(x.url); row = 0; } else { j.failed++; row++; }
        if (performance.now() - last > 250) { last = performance.now(); tell(); }
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, work));
    note = full ? 'נגמר המקום במכשיר. מה שירד נשמר.' : row >= 12 ? 'הרשת נותקה. מה שירד נשמר, ואפשר להמשיך מאותו מקום.'
      : j.stop ? 'ההורדה נעצרה. מה שירד נשמר.' : j.failed ? 'חלק מהקטעים לא ירדו. אפשר ללחוץ שוב.' : 'ההורדה הסתיימה. זה עובד גם בלי קליטה.';
  } catch { note = 'ההורדה נכשלה. נסה שוב כשיש רשת.'; }
  finally { job = null; tell(); }
}

// ---------------------------------------------------------------- הפאנל
export function mountVoicePacks(host) {
  if (!host) return () => {};
  if (!('caches' in window) || !recOn()) { host.innerHTML = ''; return () => {}; }
  let P = null, have = null, sel = null;
  host.innerHTML = '<p class="hint">בודק מה כבר שמור במכשיר…</p>';
  const sum = a => a.reduce((x, c) => x + c.size, 0);
  const bar = () => `<div class="vp-job"><span class="meter"><i style="width:${(100 * job.got / job.total).toFixed(1)}%"></i></span><div class="vp-line"><span role="status">ירדו <bdi>${Math.round(job.got / 1e6)}</bdi> מתוך ${mb(job.total)}</span><button class="btn sm ghost" type="button" data-vp="stop">עצירה</button></div><p class="hint">אפשר להמשיך ללמוד. רק לא לסגור את האפליקציה.</p></div>`;
  const draw = () => {
    if (!host.isConnected || !P) return;
    const lock = job ? ' disabled' : '', T = topicsOf(P, sel.lic), list = wanted(P, sel), left = sum(list.filter(c => !have.has(c.url)));
    const keep = new Set(list.map(c => c.url)), saved = P.clips.filter(c => have.has(c.url)), extra = saved.filter(c => !keep.has(c.url));
    const act = document.activeElement?.closest?.('[data-vk]')?.dataset.vk;
    host.innerHTML = `<label class="rdp-l" for="vp-lic">רישיון</label>
      <select id="vp-lic" class="field vp-lic" data-vk="lic"${lock}>${LICENSES.map(l => `<option value="${l.id}"${l.id === sel.lic ? ' selected' : ''}>${esc(l.name)}${l.id === state.license ? ' (שלי)' : ''}</option>`).join('')}</select>
      ${T.length > 1 ? `<div class="rdp-l" id="vp-tl">נושאי השאלות</div><div class="seg vp-t" role="group" aria-labelledby="vp-tl">${T.map(t => { const on = sel.topics.includes(t); return `<button type="button" data-vp="topic" data-t="${t}" data-vk="t-${t}" aria-pressed="${on}" class="${on ? 'on' : ''}"${lock}>${esc(TOPICS[t].title)}</button>`; }).join('')}</div>` : ''}
      <div class="rdp-l">מה להוריד</div>
      ${LAYERS.map(([t, d], l) => { const a = wanted(P, { ...sel, layers: [l] }), all = sum(a), rest = sum(a.filter(c => !have.has(c.url))), on = sel.layers.includes(l);
        return `<label class="vp-row"><input type="checkbox" data-l="${l}" data-vk="l-${l}"${on ? ' checked' : ''}${lock}><span><b>${t}</b><small>${d}</small></span><span class="vp-z">${!a.length ? '–' : !rest ? `<span class="vp-ok">${ic('check')} שמור</span>` : rest < all * .97 ? (rest < 1e6 ? 'נשאר מעט' : `נשארו ${mb(rest)}`) : mb(all)}</span></label>`; }).join('')}
      ${job ? bar() : `<button class="btn wide" type="button" data-vp="go" data-vk="go"${left ? '' : ' disabled'}>${left ? `${ic('download')} הורדה · ${mb(left)}` : list.length ? `${ic('check')} כל מה שסימנת שמור` : 'סמן מה להוריד'}</button>`}
      ${note && !job ? `<p class="hint" role="status">${esc(note)}</p>` : ''}
      ${saved.length && !job ? `<div class="vp-line"><span class="hint">שמור במכשיר: ${mb(sum(saved))}</span>${extra.length ? `<button class="btn sm quiet" type="button" data-vp="trim" data-vk="trim">${list.length ? 'מחיקת מה שלא סימנתי' : 'מחיקת הכול'} · ${mb(sum(extra))}</button>` : ''}</div>` : ''}`;
    if (act) host.querySelector(`[data-vk="${act}"]`)?.focus({ preventScroll: true });
  };
  // בזמן הורדה מתעדכן רק הפס, כדי לא לצייר את הפאנל מחדש ארבע פעמים בשנייה
  const tick = () => {
    if (!host.isConnected) { subs.delete(tick); return; }
    const old = host.querySelector('.vp-job');
    if (job && old) { old.querySelector('i').style.width = (100 * job.got / job.total).toFixed(1) + '%'; old.querySelector('bdi').textContent = Math.round(job.got / 1e6); }
    // ההורדה נגמרה: בודקים שוב מה שמור (ייתכן שהפאנל נפתח באמצע)
    else if (!job && P) cached(P).then(h => { have = h; draw(); }).catch(draw);
    else draw();
  };
  const init = async () => {
    try { P = await loadPacks(); have = await cached(P); sel = readSel(P); draw(); }
    catch { if (host.isConnected) host.innerHTML = `<p class="hint">אי אפשר לטעון את רשימת ההקלטות כרגע. צריך רשת.</p><button class="btn sm ghost" type="button" data-vp="retry">${ic('refresh-cw')} לנסות שוב</button>`; }
  };
  const onChange = e => {
    if (!sel || job) return;
    if (e.target.id === 'vp-lic') sel.lic = e.target.value;
    else if (e.target.dataset.l) { const l = +e.target.dataset.l; sel.layers = e.target.checked ? [...sel.layers, l].sort() : sel.layers.filter(x => x !== l); }
    else return;
    e.stopPropagation(); note = ''; saveSel(sel); draw();
  };
  const onClick = async e => {
    const b = e.target.closest('[data-vp]'); if (!b) return; e.stopPropagation();
    const a = b.dataset.vp;
    if (a === 'retry') return init();
    if (a === 'stop') { if (job) { job.stop = true; b.disabled = true; } return; }
    if (job || !sel) return;
    if (a === 'topic') { const t = b.dataset.t; sel.topics = sel.topics.includes(t) ? sel.topics.filter(x => x !== t) : [...sel.topics, t]; note = ''; saveSel(sel); return draw(); }
    if (a === 'go') return start(wanted(P, sel), have);
    if (a === 'trim') {
      const keep = new Set(wanted(P, sel).map(c => c.url)), c = await caches.open(CACHE); b.disabled = true;
      for (const u of [...have]) if (!keep.has(u)) { await c.delete(u); have.delete(u); }
      note = 'נמחק מהמכשיר. אפשר להוריד שוב בכל רגע.'; draw();
    }
  };
  host.addEventListener('change', onChange); host.addEventListener('click', onClick);
  subs.add(tick); init();
  return () => { subs.delete(tick); host.removeEventListener('change', onChange); host.removeEventListener('click', onClick); };
}
