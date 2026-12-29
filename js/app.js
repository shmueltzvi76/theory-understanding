import { CONCEPTS, PRINCIPLES, TOPICS, LICENSES, GROUP_NAMES, MISCONCEPTIONS, diagnose, findMisconceptions, wordDiff } from './knowledge.js';
import { state, save, reset, replaceState, corruptRaw, dropCorrupt, syncFromStorage, record, recordMis, passProbability, masteryOf, logAttempt, retrievability, streakNow, saveExamDraft, loadExamDraft, clearExamDraft, isMastered, dropQuestions, THEMES } from './store.js';
import { GLOSSARY, DEEP, annotate, termsIn } from './deep.js';
import { analyzeBehavior, MIN_SAMPLE } from './insight.js';
import { gradeFreeText } from './freetext.js';
import { SIMS, SIM_ORDER } from './sims.js';
import { ic } from './icons.js';
import { LURES, NUMBER_FACTS } from './lures.js';
import { prefetchLogic, logicFor, prefetchImgRoles, imgRoleFor } from './logic.js';
import { MANEUVERS, maneuversFor, renderManeuver } from './parking.js';
import { SCENARIOS, runScenario } from './hazard.js';
import { ttsSupported, hasHebrewVoice, speak, stop as stopSpeech, ttsOpts, recOn } from './tts.js';
import { sayBtn, tuneBtn, autoSay, mountTtsSettings, speakRecSample } from './say.js';
import { initVoicePacks, mountPackRow } from './voicepack.js';
import { MENU, BIT_PHONE, BANK, APP_NAME, bitText, bankText, copy } from './support.js';
import { exportBackup, readBackup } from './backup.js';
import { roadtestFor } from './roadtest.js';
import { sectionsFor, walkSVG, variantOf, airDefault } from './pretrip.js';
import { buildJourney, buildFast, migrateStations, stationStatus, PART, JOURNEY_V } from './journey.js';
import { scores as diffScores, isNumeric, isSign } from './difficulty.js';
import { mountTracks, trackExamOpts } from './tracks.js';
import { fine, installSlot, shareAppBtns } from './grow.js';
import { TOOLS, TOOL_ROUTES, toolOfRoute, toolOk, toolForConcept, stationTools, pickBreak, buildGame, spacedOrder } from './weave.js';
import { enrichOrder, ENRICH } from './enrich.js';
import { car as vCar, van as vVan, truck as vTruck, bus as vBus, moto as vMoto, tractor as vTractor, ebike as vEbike, at as vAt } from './vehicles.js';
import { sfx, toast, notify, notifState, askNotifications, registerPeriodic, periodicSupported, markStudied, downloadICS, startFocusTimer, stopFocusTimer } from './fx.js';

const app = document.getElementById('app');
const C = Object.fromEntries(CONCEPTS.map(c => [c.id, c]));
const MIS_BY = Object.fromEntries(MISCONCEPTIONS.map(m => [m.id, m]));
// טווח מספרים עם קו מפריד (3,500–12,000) מתהפך בטקסט עברי: סימני LRM סביב הקו שומרים על הסדר
const bd = s => String(s ?? '').replace(/(\d)\s?–\s?(\d)/g, '$1\u200E–\u200E$2');
const esc = s => bd(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = x => Math.round((Number.isFinite(x) ? x : 0) * 100) + '%';
const plural = (n, one, many) => n === 1 ? one : `${n} ${many}`;
// ערך שמקורו בנתונים שמורים ומוצג כמספר: תמיד מספר (גם אם הנתון שובש), לעולם לא מחרוזת/HTML
const nn = v => { const x = +v; return Number.isFinite(x) ? x : 0; };
// חיפוש במילון לפי מפתח מבחוץ (hash): רק מפתחות של האובייקט עצמו, לא constructor/__proto__/toString
const own = (o, k) => k != null && Object.hasOwn(o, k) ? o[k] : undefined;
// מבחנים של הרישיון הנוכחי. מבחן ישן בלי רישיון נחשב לרישיון הנוכחי
const myExams = () => state.exams.filter(e => !e.lic || e.lic === state.license);
// תמונות שלא נטענו (בעיקר בלי רשת): תשובה לשאלה כזו לא נרשמת בחזרה המרווחת
const brokenImg = new Set();

// ---------------------------------------------------------------- visual vocabulary: צורה = סוג תוכן (כמו בתמרורים)
const TOPIC_SG = { law: ['circle', 'scale'], signs: ['tri', 'signpost'], safety: ['amber', 'shield-check'], vehicle: ['square', 'wrench'], ebike: ['green', 'bike'] };
const GROUP_IC = { ebike: 'bike', moto: 'motorbike', car: 'car-front', truck: 'truck', bus: 'bus', tractor: 'tractor' };
const SIM_IC = { stopping: 'octagon-alert', following: 'clock', offtrack: 'route', blindspot: 'eye', rollover: 'rotate-ccw', descent: 'mountain', hours: 'timer', signs: 'signpost', slope: 'traffic-cone', lean: 'motorbike', intersection: 'map-pinned', ladder: 'weight' };
const PRINC_IC = { 1: 'eye', 2: 'map', 3: 'traffic-cone', 4: 'circle-help', 5: 'shield-check', 6: 'brain' };
const DX_IC = { number: 'hash', overgeneral: 'zap', 'invented-condition': 'sparkles', 'missing-condition': 'eye', 'may-must': 'scale', polarity: 'refresh-cw', reactive: 'siren', concept: 'brain' };
const sg = (shape, icon, extra = '') => `<span class="sg ${shape} ${extra}">${ic(icon)}</span>`;
const topicSg = (t, extra) => sg(...(TOPIC_SG[t] || ['circle', 'info']), extra);

const GENERIC = {
  law: 'שאלות החוק בודקות בעיקר הגדרות ותנאים. קרא את המילה המכרעת (רשאי/חייב/אסור, רק/גם) ושאל: מה הכלל מנסה למנוע?',
  signs: 'קודם קרא את שפת התמרור: צורה וצבע = סוג המסר (אזהרה / איסור / חובה / מידע). אחר כך הסמל אומר על מה.',
  safety: 'בשאלות בטיחות התשובה הנכונה כמעט תמיד "קונה זמן ומרחב": מהירות נמוכה יותר, רווח גדול יותר, צפייה מוקדמת.',
  vehicle: 'בשאלות הכרת הרכב הבן מה המכלול עושה (המרת אנרגיה, העברת כוח, אחיזה) ומה קורה כשהוא נכשל.',
  ebike: 'אופניים חשמליים הם "רכב" לכל דבר בחוק, עם מגבלות מיוחדות כי הרוכב חשוף ושקט.',
};
const DX_NAMES = { number: 'בלבול מספרי', overgeneral: 'הכללת יתר', 'invented-condition': 'תנאי שלא קיים', 'missing-condition': 'פספוס התנאי', 'may-must': 'רשאי או חייב', polarity: 'היפוך כיוון', reactive: 'פתרון תגובתי', concept: 'פער בהבנת הכלל' };

let Q = [];
const lic = () => LICENSES.find(l => l.id === state.license);
const pool = () => { const L = lic(); return L ? Q.filter(q => q.L.includes(L.bank)) : []; };
// "הדלתא": שאלות במאגר הרישיון שלך שאינן במאגר B
const deltaPool = () => { const L = lic(); if (!L || L.bank === 'B' || L.bank === 'A3') return []; return pool().filter(q => !q.L.includes('B')); };
const focusConcepts = () => { const g = lic()?.group; return CONCEPTS.filter(c => c.focus.includes(g) || (c.focus.includes('all') && !(g === 'ebike' && c.topic === 'vehicle'))); };
const isHeavy = () => ['truck', 'bus'].includes(lic()?.group);
const dueCount = P => { const now = Date.now(); return P.filter(q => state.items[q.id]?.box > 0 && state.items[q.id].due <= now).length; };

// ---------------------------------------------------------------- router + lifecycle
// cleanup: כל מסך שמפעיל טיימר רושם כאן פונקציית ניקוי – נקראת בכל ניווט (מונע טיימר "רפאים" של מבחן)
let cleanup = null;
const setCleanup = fn => { cleanup = fn; };
// שומר ניווט: בזמן מבחן, "חזרה" של הדפדפן/אנדרואיד או שינוי hash דורשים אישור
let navGuard = null; // { hash, ask: () => boolean }
const routes = { home, support, practice, exam, learn, concept, lab, sims, sim, settings, onboarding, plan, numbers, glossary, me, share, tools, more, parking, hazard, journal, examday, eve, pretrip };
// איזו לשונית מסומנת לכל מסך. ארבע לשוניות: בית, המסלול, מבחנים, עוד. כל מסך שלא מופיע כאן – תחת "עוד"
const TAB_OF = { home: 'home', onboarding: 'home', start: 'home', map: 'map', station: 'map', exammap: 'exammap', exam: 'exammap', examtrack: 'exammap', eve: 'exammap', plan: 'exammap' };
function go(h) { if (location.hash === h) route(); else location.hash = h; }
// המסלול הפעיל במסכי המסלול: מלא או מהיר. נקבע בכל ניווט לפי הכתובת (#station/fN = מהיר), אחרת לפי מה שהלומד בחר
let TK = 'full';
function route() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  stopSpeech(); document.querySelector('dialog[open]')?.close(); flowRet = null; TK = trackOfHash();
  if (!lic() && !location.hash.startsWith('#onboarding')) { state.license = null; return go('#onboarding'); }
  const [name, ...rest] = location.hash.slice(1).split('/');
  // מאיזה דף נכנסו להגדרות (כפתור "חזרה"): כל כניסה מדף אחר, לא רק מהחלונית
  if (name === 'settings' && lastRoute && !/^(settings|onboarding)$/.test(lastRoute.slice(1).split('/')[0])) setFrom = lastRoute;
  lastRoute = location.hash || '#home';
  let arg; if (rest.length) { arg = rest.join('/'); try { arg = decodeURIComponent(arg); } catch {} }
  try { (own(routes, name) || home)(arg); }
  catch (e) { console.error(e); view(`<h1>משהו השתבש במסך הזה</h1><p class="lede">הנתונים שלך שמורים. חזור למסך הבית ונסה שוב.</p><a class="btn" href="#home">${ic('house')} למסך הבית</a>`); }
  window.scrollTo(0, 0);
  // קישור לקבוצה מסוימת בהגדרות (#settings/read וכו'): גוללים אליה
  if (name === 'settings' && arg) app.querySelector(`[data-sec="${arg === 'tts' || arg === 'voice' ? 'read' : CSS.escape(arg)}"]`)?.scrollIntoView({ block: 'start' });
}
let lastRoute = '';
// כתובת עמוקה לא תקינה (#station/99, #rule/zzz): הכתובת מתעדכנת למסך שמוצג בפועל
const fallback = h => { if (location.hash !== h) history.replaceState(null, '', h); };
// הלשונית המסומנת: לפי הכתובת הנוכחית. נקרא מכל view() – גם מסכים שמוצגים בלי ניתוב (סוף חלק, סוף משחק)
function markTab() {
  const name = location.hash.slice(1).split('/')[0];
  const tab = '#' + (own(TAB_OF, name) || (own(routes, name) ? 'more' : 'home'));
  const qsB = document.querySelector('.tabs [data-qs]'); if (qsB) { qsB.classList.toggle('on', name === 'settings'); name === 'settings' ? qsB.setAttribute('aria-current', 'page') : qsB.removeAttribute('aria-current'); }
  document.querySelectorAll('.tabs a').forEach(a => { const on = name !== 'settings' && a.getAttribute('href') === tab; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
}
// הקשה כפולה: הלחיצה השנייה לא "נופלת" על כפתור במסך החדש שהופיע מתחתיה (למשל "על המפתח" בתחתית)
let viewAt = 0;
const FOOT = `<footer class="foot">
  <button class="maker" type="button" data-about aria-haspopup="dialog"><span class="av" aria-hidden="true">שצ</span><span><b>שמואל צבי כהן</b><small>מפתח Full-stack, בונה מערכות ואפליקציות לעסקים, מורה לתכנות</small></span>${ic('chevron-left', 'chev')}</button>
  <div class="foot-fine">${fine('data', 'מקורות ורישיון: המאגר הרשמי, <bdi>CC BY</bdi>')}</div></footer>`;
function view(html, nav = true, foot = true) {
  app.innerHTML = `${nav ? '<a class="skip" href="#main" data-skip>דילוג לתוכן</a>' : ''}<main id="main" tabindex="-1">${html}${foot ? FOOT : ''}</main>` + (nav ? `<nav class="tabs" aria-label="ניווט ראשי">
    <a href="#home">${ic('house')}בית</a><a href="#map">${ic('map')}המסלול</a><a href="#exammap">${ic('flag')}מבחנים</a><a href="#more">${ic('layout-grid')}עוד</a><button type="button" class="tab-qs" data-qs aria-haspopup="dialog">${ic('settings')}הגדרות</button></nav>` : '');
  const main = app.querySelector('main');
  viewAt = performance.now();
  decorateTool(main);
  markTab();
  return main;
}
// הסבר ארוך: מקופל תחת "איך זה עובד?" כדי שהמסך יישאר נקי
const how = (html, label = 'איך זה עובד?') => `<details class="how"><summary>${ic('circle-help')}<span>${label}</span>${ic('chevron-left', 'chev')}</summary><div class="how-in">${html}</div></details>`;
// ---------------------------------------------------------------- אחרי המבחן ותמיכה
// משפך התמיכה. שני רגעים בלבד, כל אחד פעם אחת, תמיד עם "לא עכשיו":
// 1. חצי מהמסלול (כרטיס בסיכום התחנה, לא חלון קופץ) – הצעה קטנה. 2. אחרי שעבר את המבחן ונהנה – הצעה מלאה.
// מי שסימן "שילמתי" לא נשאל שוב.
// גרסת חנות Google Play (TWA): אסור להפנות לתשלום חיצוני (גם לא דרך דף בדפדפן) – רק Google Play Billing
// (Digital Goods API + Payment Request). המוצרים: "מוצרים חד-פעמיים" בקונסולת Play, נצרכים (consume) כדי שאפשר יהיה לתמוך שוב.
// אין שרת: התמיכה לא פותחת כלום. כל עוד אין מוצרים / API – בגרסת Play רק דירוג ושיתוף, בלי שום הפניה לתשלום
const SUPPORT_LIVE = true;
const inPlay = (() => { try { if (document.referrer.startsWith('android-app://') || /[?&]src=twa\b/.test(location.search)) localStorage.setItem('teoria-twa', '1'); return localStorage.getItem('teoria-twa') === '1'; } catch { return false; } })();
const PLAY_PKG = 'app.vercel.theory_understanding'; // לעדכן לשם החבילה האמיתי כשבונים את ה-TWA
const PLAY_SKU = { roll: 'tip_roll', coffee: 'tip_coffee', ice: 'tip_ice', falafel: 'tip_falafel', shawarma: 'tip_shawarma', pizza: 'tip_pizza' };
let playSvc = null;
const playPrice = {};
async function initPlay() {
  if (!inPlay || !('getDigitalGoodsService' in window)) return;
  try {
    const svc = await window.getDigitalGoodsService('https://play.google.com/billing');
    const det = await svc.getDetails(Object.values(PLAY_SKU));
    if (!det?.length) return;
    det.forEach(d => { playPrice[d.itemId] = new Intl.NumberFormat('he-IL', { style: 'currency', currency: d.price.currency, maximumFractionDigits: Number.isInteger(+d.price.value) ? 0 : 2 }).format(+d.price.value); });
    // רכישה שלא נצרכה (האפליקציה נסגרה באמצע): צורכים, כדי שאפשר יהיה לתמוך שוב
    for (const p of await svc.listPurchases().catch(() => [])) await svc.consume(p.purchaseToken).catch(() => {});
    playSvc = svc;
  } catch { playSvc = null; }
}
initPlay();
async function playBuy(k) {
  const sku = PLAY_SKU[k]; if (!playSvc || !sku) return false;
  try {
    const req = new PaymentRequest([{ supportedMethods: 'https://play.google.com/billing', data: { sku } }], { total: { label: 'Total', amount: { currency: 'ILS', value: '0' } } });
    const res = await req.show(), token = res.details?.purchaseToken;
    if (!token) { await res.complete('fail'); return false; }
    await playSvc.consume(token); await res.complete('success'); return true;
  } catch { return false; }
}
const playOk = () => inPlay && !!playSvc;
const canAsk = () => SUPPORT_LIVE && (!inPlay || playOk()) && !state.plan?.sup?.d;
// בגרסת Play בלי תשלומים: עזרה בלי כסף – דירוג בחנות ושיתוף
const rateHTML = () => `<a class="btn" href="https://play.google.com/store/apps/details?id=${PLAY_PKG}" target="_blank" rel="noopener">${ic('star')} לדרג בחנות</a>`;
const supRec = () => ((state.plan ||= {}).sup ||= {});
// מועד המבחן לשירות הרקע (בלי localStorage שם): כך הוא יכול לשאול "איך היה המבחן?" גם כשהאפליקציה סגורה
// (Periodic Background Sync – כרום/אנדרואיד באפליקציה מותקנת עם התראות מאושרות)
function syncExamMeta() {
  const d = state.plan?.date || '';
  caches?.open('teoria-meta').then(c => c.put('/__exam', new Response(JSON.stringify({ d, asked: !!d && state.plan.out?.d === d })))).catch(() => {});
}
// מועד מבחן שעבר (או היום אחרי 15:00), ולא נשאלנו עליו
function afterExamDue() {
  const d = state.plan?.date, dl = daysLeft(); if (!d || dl == null) return false;
  if (dl > 0 || (dl === 0 && new Date().getHours() < 15) || dl < -60) return false;
  return state.plan.out?.d !== d;
}
function afterExamAsk() {
  if (document.querySelector('dialog[open]')) return;
  const d = document.createElement('dialog'); d.className = 'sheet'; d.id = 'aft'; d.setAttribute('aria-labelledby', 'aft-h'); document.body.appendChild(d);
  const date = state.plan.date, out = (r, e) => { state.plan.out = { d: date, r, ...(e ? { e } : {}) }; save(); syncExamMeta(); };
  const when = new Date(date + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'long' });
  const step = (html) => { d.innerHTML = `<div class="sheet-in aft">${'<button class="x" type="button" aria-label="סגירה">' + ic('x') + '</button>'}${html}</div>`; d.querySelector('.x').onclick = () => d.close(); d.querySelector('button:not(.x), a')?.focus(); };
  const enjoy = passed => {
    step(`<h2 id="aft-h">נהנית ללמוד כאן?</h2><p class="hint">התשובה עוזרת לי לדעת אם האפליקציה עושה את מה שהיא אמורה.</p>
      <div class="duo"><button class="btn" type="button" data-e="y">${ic('heart')} כן, מאוד</button><button class="btn ghost" type="button" data-e="n">לא במיוחד</button></div>`);
    d.querySelectorAll('[data-e]').forEach(b => b.onclick = () => {
      out(passed ? 'p' : 'f', b.dataset.e);
      if (b.dataset.e === 'n') return step(`<h2 id="aft-h">תודה על הכנות</h2><p>מה היה חסר או מפריע? כל הערה עוזרת לשפר.</p><a class="btn" href="mailto:${REPORT_TO}?subject=${encodeURIComponent('משוב על ' + APP_NAME)}">${ic('mail')} לכתוב לי</a>`);
      if (!passed) return step(`<h2 id="aft-h">שמח לשמוע</h2><p>במבחן הבא זה יעבוד. ההתקדמות שלך שמורה, וכדאי להתחיל מהטעויות.</p><a class="btn" href="#lab" data-close>${ic('target')} לתרגל את הטעויות</a>`);
      if (!canAsk()) return step(`<h2 id="aft-h">שמח לשמוע!</h2><p>${inPlay ? 'הדרך הכי טובה לעזור: דירוג בחנות, וסיפור לחבר שלומד לתאוריה.' : 'הדרך הכי טובה לעזור: לספר לחבר שלומד לתאוריה.'}</p>${inPlay ? rateHTML() : ''}<button class="btn${inPlay ? ' ghost' : ''}" type="button" data-spread>${ic('share-2')} לשתף עם חברים</button>`);
      supRec().p = Date.now(); save();
      step(`<h2 id="aft-h">שמח לשמוע!</h2><p>${esc(APP_NAME)} חינמית, פתוחה ובלי פרסומות, ותישאר כך. אם בא לך לעזור לשמור עליה כזאת, אפשר לפנק את צוות הפיתוח :)</p>
        <a class="btn" href="#support/pass" data-close>${ic('heart')} לפנק</a><button class="btn ghost" type="button" data-spread>${ic('share-2')} לשתף עם חברים</button>`);
    });
  };
  step(`<h2 id="aft-h">איך היה המבחן ב-${esc(when)}?</h2>
    <div class="aft-opts"><button class="btn" type="button" data-r="p">${ic('party-popper')} עברתי!</button><button class="btn ghost" type="button" data-r="f">לא עברתי הפעם</button><button class="btn ghost" type="button" data-r="x">עוד לא נבחנתי</button></div>`);
  d.addEventListener('click', e => {
    if (e.target === d) return d.close();
    if (e.target.closest('[data-close]')) d.close();
    const r = e.target.closest('[data-r]')?.dataset.r; if (!r) return;
    if (r === 'x') { out('x'); d.close(); toast('בהצלחה! אפשר לעדכן את התאריך במסך המבחנים.', 'info'); return go('#exammap'); }
    if (r === 'p') { sfx('ok'); step(`<h2 id="aft-h">מזל טוב! 🎉</h2><p>עבדת על זה, וזה השתלם. נסיעות בטוחות.</p><button class="btn" type="button" data-next>המשך</button>`); d.querySelector('[data-next]').onclick = () => enjoy(true); return; }
    step(`<h2 id="aft-h">זה קורה להרבה אנשים</h2><p>רוב מי שלא עובר בפעם הראשונה עובר בפעם השנייה. המסלול והטעויות שלך שמורים.</p><button class="btn" type="button" data-next>המשך</button>`);
    d.querySelector('[data-next]').onclick = () => enjoy(false);
  });
  d.addEventListener('close', () => { if (!state.plan.out || state.plan.out.d !== date) out('x'); d.remove(); });
  d.showModal(); d.querySelector('[data-r]')?.focus();
}
// #support[/mid|/pass]: "בא לך לפנק את צוות הפיתוח?"
// מבנה: (1) כותרת חגיגית + פס "כמה מהדרך עברת", (2) הסיפור – למה חינמי ומה זה עולה, (3) רשימת פינוקים במילים של המשתמש
// (מהזול ליקר, בחירה מסומנת מראש), (4) "בע"ה אפנק בהמשך" + כפתור דביק → חלון תשלום (ביט / פייבוקס / העברה), (5) "שילמתי" → תודה
function support(arg) {
  if (inPlay && !playOk()) return go('#more');
  // mid: באמצע המסלול · end: סוף המסלול (שואלים אם כבר עבר) · pass: דיווח שעבר את המבחן
  const ctx = ['mid', 'end', 'pass'].includes(arg) ? arg : '', sup = state.plan?.sup || {};
  // ברירת מחדל ("מומלץ"): באמצע הדרך – פלאפל, בסוף המסלול/אחרי מבחן – שווארמה. מי שכבר בחר – הבחירה שלו
  const rec = ctx === 'mid' ? 'falafel' : 'shawarma', pre = sup.k && MENU.some(x => x.k === sup.k) ? sup.k : rec;
  // פס התקדמות בכותרת
  const trip = ctx === 'mid' ? ['עברת חצי דרך', 50] : ctx === 'end' ? ['סוף המסלול 🏁', 100] : ctx === 'pass' ? ['עברת את המבחן 🏁', 100] : null;
  const hooray = `<div class="spa-yay" role="status"><span class="spa-conf" aria-hidden="true"></span><b>מזל טוב! עברת את המבחן! 🎉</b><span>עבדת על זה, וזה השתלם. נסיעות בטוחות!</span></div>`;
  const ask = `<div class="spa-ask"><b>כבר עברת את המבחן?</b><div class="spa-ask-b"><button type="button" class="spa-yes">כן, עברתי! 🎉</button><button type="button" class="spa-notyet">עוד לא נבחנתי</button></div></div>`;
  // בגרסת Play: בלי "סכום אחר" (רק מוצרים מוגדרים), ומחיר מ-Google בפורמט המקומי
  const items = MENU.filter(x => !playOk() || PLAY_SKU[x.k]);
  const price = x => (playOk() && playPrice[PLAY_SKU[x.k]]) || `${x.p} ₪`;
  const m = view(`<div class="spa">
    <a href="${ctx ? '#home' : '#more'}" class="back spa-back">${ic('chevron-right')} ${ctx ? 'לבית' : 'עוד'}</a>
    <header class="spa-top">
      ${trip ? `<div class="spa-trip"><span>${trip[0]}</span><div class="spa-rd" style="--p:${trip[1]}%"><i aria-hidden="true">🚗</i></div><b>${trip[1]}%</b></div>` : ''}
      <h1>בא לך לפנק<em>את צוות הפיתוח?</em></h1>
    </header>
    <div class="spa-slot">${ctx === 'pass' ? hooray : ctx === 'end' ? ask : ''}</div>
    ${sup.d ? `<p class="spa-thx">${ic('heart', 'inl')} כבר פינקת אותנו – תודה מכל הלב! אפשר כמובן שוב.</p>` : ''}
    <div class="spa-story">
      <p>מאחורי כל שאלה כאן יש לילות בלי שינה, שרת שעולה כסף כל חודש, ואינסוף שעות של תיקונים – כדי שתבין את החוקים, ולא רק תשנן אותם.</p>
      <p>בניתי את האפליקציה חינמית, בלי פרסומות ובלי פיצ'רים נעולים, כי אני מאמין שכל אחד ראוי ללמוד לנהוג בבטחה – גם מי שאין לו כסף לקורס.</p>
      <p>אם עזרתי לך – זה הרגע לפנק. בכל מקרה היא נשארת חינמית.</p>
    </div>
    <div class="spa-list" role="radiogroup" aria-label="במה לפנק">${items.map(x => `<button class="spa-it${x.k === pre ? ' on' : ''}" type="button" role="radio" aria-checked="${x.k === pre}" data-item="${x.k}">
      <span class="spa-img">${x.svg}</span>${x.k === rec ? '<span class="spa-rec">מומלץ</span>' : ''}<span class="spa-tx"><q>${esc(x.q)}</q><span class="spa-p">${x.p ? `<bdi>${esc(price(x))}</bdi>` : 'סכום אחר'}</span></span></button>`).join('')}</div>
    <button class="spa-later" id="sup-no" type="button">בע"ה אפנק אתכם בהמשך, לא כעת</button>
    <button class="spa-cta" id="sup-go" type="button"></button></div>`);
  let cur = items.some(x => x.k === pre) ? pre : items[0].k;
  const cta = () => {
    const x = MENU.find(i => i.k === cur);
    m.querySelector('#sup-go').innerHTML = `<span><b>${x.p ? `לפנק ב-<bdi>${esc(price(x))}</bdi>` : 'לפנק בסכום שאבחר'}</b><small>${esc(x.t)}${playOk() ? ' · דרך Google Play' : ''}</small></span>${ic('chevron-left')}`;
  };
  cta();
  m.querySelectorAll('[data-item]').forEach(b => b.onclick = () => {
    if (cur === b.dataset.item) return;
    cur = b.dataset.item; m.querySelectorAll('[data-item]').forEach(o => { o.classList.toggle('on', o === b); o.setAttribute('aria-checked', o === b); }); cta(); sfx('tap');
  });
  m.querySelector('#sup-go').onclick = async () => {
    supRec().k = cur; save();
    if (!playOk()) return paySheet(MENU.find(i => i.k === cur));
    if (await playBuy(cur)) { supRec().d = Date.now(); save(); sfx('pass'); toast('תודה רבה! זה באמת עוזר.', 'ok', 3500); go('#home'); }
  };
  m.querySelector('#sup-no').onclick = () => { supRec().no = Date.now(); save(); go(ctx ? '#home' : '#more'); };
  // סוף המסלול: "כבר עברת?" – כן → חגיגה מעל הדף (ונרשם, כדי שלא נשאל שוב אחרי מועד המבחן); עוד לא → נשאל אחרי המבחן
  const slot = m.querySelector('.spa-slot');
  m.querySelector('.spa-yes')?.addEventListener('click', () => {
    if (state.plan?.date) { state.plan.out = { d: state.plan.date, r: 'p' }; save(); syncExamMeta(); }
    slot.innerHTML = hooray; sfx('pass'); slot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  m.querySelector('.spa-notyet')?.addEventListener('click', () => {
    slot.innerHTML = `<div class="spa-ask"><b>בהצלחה במבחן! 🍀</b><span>${state.plan?.date ? 'אחרי מועד המבחן נשאל אותך איך היה.' : 'אפשר לקבוע תאריך מבחן, ואחריו נשאל אותך איך היה.'} ואם בא לך לפנק כבר עכשיו – הרשימה כאן למטה.</span></div>`;
  });
}
// חלון התשלום: ביט / פייבוקס (מעתיק את המספר ופותח את האפליקציה באנדרואיד), העברה בנקאית עם "העתק" לכל פרט, "שילמתי" → תודה
const PAY_APPS = { bit: 'com.bnhp.payments.paymentsapp', pbx: 'com.payboxapp' };
const BUILD = 58; // לעדכן יחד עם V ב-sw.js – מוצג ב'על האפליקציה' כדי לדעת איזו גרסה רצה
// אישור העתקה: מילוי ירוק שמתפשט מנקודת הנגיעה, טבעת שנסגרת ו-✓ שנכתב בקו, ותווית קצרה
function copiedFx(b, e, label) {
  const r = b.getBoundingClientRect(), x = e.clientX ? e.clientX - r.left : r.width / 2, y = e.clientY ? e.clientY - r.top : r.height / 2;
  b.querySelector('.cfx')?.remove(); clearTimeout(b._t);
  const f = document.createElement('span'); f.className = 'cfx'; f.setAttribute('aria-hidden', 'true');
  f.style.setProperty('--x', x + 'px'); f.style.setProperty('--y', y + 'px');
  f.innerHTML = `<svg viewBox="0 0 40 40"><circle class="cfx-r" cx="20" cy="20" r="17"/><path class="cfx-c" d="M12.5 20.5l5 5 10-11"/></svg><span class="cfx-t">${label}</span>`;
  b.appendChild(f); b.classList.add('cfx-on');
  b._t = setTimeout(() => { f.classList.add('out'); b.classList.remove('cfx-on'); setTimeout(() => f.remove(), 350); }, 2200);
}
function paySheet(x) {
  const d = document.createElement('dialog'); d.className = 'sheet spa-sheet'; d.setAttribute('aria-labelledby', 'pay-h'); document.body.appendChild(d);
  const android = /Android/i.test(navigator.userAgent);
  const row = (k, label, val) => `<div class="spa-br"><span>${label}</span><b><bdi>${esc(val)}</bdi></b><button class="spa-cp" type="button" data-copy="${k}" aria-label="העתקת ${label}">העתק</button></div>`;
  const app = (k, nm) => `<button class="spa-app ${k}" type="button" data-copy="${k}" aria-label="העתקת מספר הטלפון ל${nm}${android ? ' ופתיחת האפליקציה' : ''}"><span class="nm">${nm}</span><span class="tx"><bdi>${BIT_PHONE}</bdi></span><span class="hn">${ic('copy', 'inl')} ${android ? 'העתקה ופתיחה' : 'העתקת המספר'}</span></button>`;
  d.innerHTML = `<div class="sheet-in spa-pay">
    <button class="x" type="button" aria-label="סגירה">${ic('x')}</button>
    <h2 id="pay-h" class="spa-ph">איך נוח לך<em>לפנק?</em></h2>
    <div class="spa-sum"><span class="spa-img">${x.svg}</span><span><b>${esc(x.t)}</b><span class="spa-amt">${x.p ? `<bdi>${x.p} ₪</bdi>` : 'בסכום שתבחר'}</span></span></div>
    <div class="spa-apps">${app('bit', 'bit')}${app('pbx', 'PayBox')}</div>
    <div class="spa-bank"><div class="spa-bh">${ic('landmark', 'inl')} העברה בנקאית</div>
      ${row('b-bank', 'בנק', BANK.bank)}${row('b-branch', 'סניף', BANK.branch)}${row('b-acc', 'חשבון', BANK.account)}${row('b-name', 'על שם', BANK.name)}${row('b-why', 'סיבת ההעברה', BANK.why)}
      <button class="spa-cpall" type="button" data-copy="bank">${ic('copy')} העתק את כל הפרטים</button></div>
    <p id="pay-live" class="sr-only" aria-live="polite"></p>
    <button class="spa-done" type="button" id="paid">שילמתי – תודה! 💛</button></div>`;
  const VAL = { 'b-bank': BANK.bank, 'b-branch': BANK.branch, 'b-acc': BANK.account, 'b-name': BANK.name, 'b-why': BANK.why };
  d.addEventListener('click', async e => {
    if (e.target === d || e.target.closest('.x')) return d.close();
    const b = e.target.closest('[data-copy]'), k = b?.dataset.copy;
    if (k) {
      if (e.detail === 0) copyFeel(); // מקלדת: אין pointerdown
      const app = PAY_APPS[k], ok = await copy(app ? bitText() : k === 'bank' ? bankText() : VAL[k]);
      if (!ok) { toast('לא הצלחתי להעתיק. אפשר לסמן ולהעתיק ידנית.', 'warn'); return; }
      copiedFx(b, e, app ? (android ? `הועתק!<small>פותח את ${k === 'bit' ? 'ביט' : 'פייבוקס'}…</small>` : 'המספר הועתק') : k === 'bank' ? 'הכל הועתק' : 'הועתק');
      d.querySelector('#pay-live').textContent = app ? 'המספר הועתק' : k === 'bank' ? 'כל הפרטים הועתקו' : 'הועתק';
      // אנדרואיד: אחרי שהאישור נראה – פותחים את האפליקציה עצמה (MAIN/LAUNCHER; בלי זה כרום שולח לחנות)
      if (app && android) setTimeout(() => { location.href = `intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${app};end`; }, 1300);
      return;
    }
    if (e.target.closest('#paid')) {
      supRec().d = Date.now(); save(); sfx('pass');
      d.querySelector('.sheet-in').innerHTML = `<div class="center">${sg('green', 'heart', 'lg')}<h2 id="pay-h">תודה רבה!</h2><p>זה באמת עוזר להשאיר את האפליקציה חינמית ונקייה. בהצלחה בכביש!</p><button class="btn" type="button" id="pay-ok">סגירה</button></div>`;
      d.querySelector('#pay-ok').onclick = () => { d.close(); go('#home'); };
    }
  });
  // צליל ורטט כבר בנגיעה (pointerdown) – לא מחכים ל-click ולהעתקה, כדי שלא יגיעו באיחור
  const copyFeel = () => { sfx('ok'); if (state.settings.vibrate !== false && document.documentElement.dataset.theme !== 'night') { try { navigator.vibrate?.([14, 50, 26]); } catch {} } };
  d.addEventListener('pointerdown', e => { if (e.button === 0 && e.target.closest('[data-copy]')) copyFeel(); });
  d.addEventListener('close', () => d.remove());
  d.showModal(); d.querySelector('[data-copy="bit"]').focus();
}
// הגדרות מהירות: גלגל השיניים בתפריט התחתון, בכל דף. רק מה שמשנים הרבה; כל השאר ב"כל ההגדרות"
const QS_RATES = [0.85, 1, 1.15, 1.3];
let setFrom = '#home', qsAt = 0; // setFrom: מאיזה דף נכנסו להגדרות – לשם חוזרים
function quickSettings() {
  let d = document.getElementById('qs');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'qs'; d.className = 'sheet'; d.setAttribute('aria-labelledby', 'qs-h');
    document.body.appendChild(d);
    d.addEventListener('click', e => {
      // הקשה כפולה על גלגל השיניים: הלחיצה השנייה לא נופלת על "כל ההגדרות" שמתחתיו
      if (performance.now() - qsAt < 450) return;
      if (e.target === d || e.target.closest('.x')) return d.close();
      const st = state.settings, b = e.target.closest('button'); if (!b) return;
      if (b.dataset.qsTheme) { setTheme(b.dataset.qsTheme); sfx('tap'); document.querySelectorAll('.thm').forEach(h => h.outerHTML = themeBtn()); }
      else if (b.dataset.qsRate) { st.ttsRate = +b.dataset.qsRate; save(); if (recOn()) speakRecSample(); else if (hasHebrewVoice()) speak('כך נשמעת ההקראה במהירות הזו.'); }
      else if (b.id === 'qs-all') { d.close(); if (!location.hash.startsWith('#settings')) go('#settings'); return; }
      else return;
      fill(); d.querySelector(`[data-qs-theme="${b.dataset.qsTheme}"], [data-qs-rate="${b.dataset.qsRate}"]`)?.focus();
    });
    d.addEventListener('change', e => {
      const st = state.settings, k = e.target.dataset.qsTog; if (!k) return;
      st[k] = e.target.checked; save(); if (k === 'sound' && st.sound) sfx('ok'); if (k === 'vibrate' && st.vibrate) navigator.vibrate?.(30);
    });
    // סגירה: אם מתחת פתוח מסך ההגדרות – מציירים אותו מחדש עם הערכים החדשים
    d.addEventListener('close', () => { stopSpeech(); if (location.hash.startsWith('#settings')) { const y = scrollY; settings(location.hash.split('/')[1]); scrollTo(0, y); } });
  }
  const fill = () => {
    // המהירות בפועל (ברירת המחדל 0.95), ומסומן הערך הקרוב ביותר ברשימה
    const st = state.settings, night = themeNow() === 'night', rr = ttsOpts().rate, r = QS_RATES.find(v => Math.abs(v - rr) < 0.01);
    const tog = (k, t, sub, on, dis = false) => `<label class="tog"><span><b>${t}</b><small>${sub}</small></span><input type="checkbox" class="switch" data-qs-tog="${k}" ${on ? 'checked' : ''}${dis ? ' disabled' : ''}></label>`;
    const again = !!d.firstChild;
    d.innerHTML = `<div class="sheet-in qs-in${again ? ' still' : ''}">
      <button class="x" type="button" aria-label="סגירה">${ic('x')}</button>
      <h2 id="qs-h">${ic('settings')} הגדרות מהירות</h2>
      <p class="qs-l">מצב תצוגה</p>
      <div class="seg thm-seg" role="radiogroup" aria-label="מצב תצוגה">${Object.entries(THEME_UI).map(([k, [i, t]]) => { const on = themeNow() === k; return `<button type="button" role="radio" data-qs-theme="${k}" aria-checked="${on}" class="${on ? 'on' : ''}">${ic(i)}<span>${t}</span></button>`; }).join('')}</div>
      ${tog('sound', 'צלילים', night ? 'במצב לילה הצלילים כבויים' : 'צליל קצר לתשובה נכונה ושגויה', st.sound !== false && !night, night)}
      ${'vibrate' in navigator ? tog('vibrate', 'רטט', night ? 'במצב לילה הרטט כבוי' : 'רטט קצר בתשובה', st.vibrate !== false && !night, night) : ''}
      ${ttsSupported() ? `<p class="qs-l" id="qs-rl">מהירות ההקראה</p><div class="seg" role="radiogroup" aria-labelledby="qs-rl">${QS_RATES.map(v => `<button type="button" role="radio" data-qs-rate="${v}" aria-checked="${v === r}" class="${v === r ? 'on' : ''}"><bdi>×${v}</bdi></button>`).join('')}</div>` : ''}
      ${tog('thinkFirst', 'חשוב קודם', 'קודם עונים בראש, ורק אחר כך רואים את התשובות', !!st.thinkFirst)}
      <button class="btn ghost wide" id="qs-all" type="button">${ic('sliders-horizontal')} כל ההגדרות</button></div>`;
  };
  fill(); if (!d.open) { d.showModal(); qsAt = performance.now(); d.querySelector('.x')?.focus(); } sfx('tap');
}
// חלון "על המפתח" + קביעת פגישה: קודם בוחרים נושא, ואז ערוץ (וואטסאפ / וואטסאפ עסקי / SMS) עם הודעה מוכנה
const MEET_PHONE = '0539311073', MEET_INTL = '972539311073';
const MEET_TOPICS = [
  ['lesson', 'שיעור פרטי בתכנות', 'שיעור פרטי בתכנות'],
  ['build', 'בניית אפליקציה או מערכת אישית / עסקית', 'בניית אפליקציה או מערכת אישית / עסקית'],
  ['ai', 'אוטומציה ובינה מלאכותית לעסק', 'אוטומציה ובינה מלאכותית לעסק'],
  ['other', 'משהו אחר', ''],
];
// *כוכביות* = הדגשה בוואטסאפ; ב-SMS הן מוסרות
const meetText = (k, name) => { const t = MEET_TOPICS.find(x => x[0] === k);
  return `שלום שמואל 👋\n${name ? `כאן *${name}*, ` : ''}הגעתי אליך דרך האפליקציה *תאוריה בהבנה*.\n${t?.[2] ? `אשמח לקבוע שיחת היכרות קצרה בנושא: *${t[2]}*.` : 'אשמח לקבוע שיחת היכרות קצרה. רציתי להתייעץ איתך על: '}\nמתי נוח לך השבוע?`; };
function meetHref(ch, text) {
  let enc = encodeURIComponent(text); const wa = `https://wa.me/${MEET_INTL}?text=${enc}`;
  if (ch === 'sms') { enc = encodeURIComponent(text.replace(/\*/g, '')); return `sms:${MEET_PHONE}${/iPhone|iPad|iPod/i.test(navigator.userAgent) ? '&' : '?'}body=${enc}`; }
  if (!/Android/i.test(navigator.userAgent)) return wa;
  // אנדרואיד: בוחרים בדיוק איזו אפליקציה תיפתח; בלי האפליקציה – wa.me בדפדפן
  return `intent://send?phone=${MEET_INTL}&text=${enc}#Intent;scheme=whatsapp;package=${ch === 'wab' ? 'com.whatsapp.w4b' : 'com.whatsapp'};S.browser_fallback_url=${encodeURIComponent(wa)};end`;
}
function about() {
  let d = document.getElementById('about');
  if (!d) {
    const android = /Android/i.test(navigator.userAgent);
    d = document.createElement('dialog'); d.id = 'about'; d.className = 'sheet'; d.setAttribute('aria-labelledby', 'about-h');
    d.innerHTML = `<div class="sheet-in">
      <button class="x" type="button" aria-label="סגירה">${ic('x')}</button>
      <div class="who"><span class="av big" aria-hidden="true">שצ</span><div><h2 id="about-h">שמואל צבי כהן</h2><p>מפתח Full-stack ומורה לתכנות</p></div></div>
      <div class="ab-main">
      <p>אני בונה מערכות ואפליקציות שעושות עבודה אמיתית בעסק: ניהול לקוחות והצעות מחיר, מערכות פנימיות, אתרים ואפליקציות שמותקנות בטלפון (PWA), ואוטומציות עם בינה מלאכותית. מהאפיון ועד ההעלאה לאוויר.</p>
      <p class="ab-why">מעולם לא שיננתי. בכל נושא חיפשתי קודם את השורש – למה זה עובד, ומאיפה הבעיה באמת מגיעה. ככה פותרים פעם אחת במקום להטליא שוב ושוב, ומגלים כמה רחוק אפשר להגיע. את הדרך הזו אני מביא לכל מערכת שאני בונה ולכל תלמיד שאני מלמד.</p>
      <p>אני גם מלמד תכנות – יחיד וקבוצות קטנות, מהצעד הראשון ועד פרויקט שעולה לאוויר. כמו באפליקציה הזו: להבין, לא לשנן.</p>
      <h3>האפליקציה הזו</h3>
      <p>נבנתה כדי ללמוד למבחן התאוריה דרך הבנה: לכל טעות יש היגיון, ולכל היגיון יש תיקון.</p>
      <div class="contact">
        <button class="btn" type="button" id="meet-open">${ic('calendar-days')} לקבוע פגישה</button>
        <a class="btn ghost" href="mailto:${REPORT_TO}?subject=${encodeURIComponent('פנייה מאפליקציית תאוריה בהבנה')}">${ic('mail')} שליחת מייל</a>
      </div></div>
      <div class="meet" id="meet" hidden>
        <button class="meet-back" type="button" id="meet-back">${ic('chevron-right')} חזרה</button>
        <h3 id="meet-h">על מה נדבר?</h3>
        <div class="meet-topics" role="radiogroup" aria-labelledby="meet-h">${MEET_TOPICS.map(([k, t]) => `<button type="button" role="radio" aria-checked="false" data-mt="${k}">${t}</button>`).join('')}</div>
        <div class="meet-go" id="meet-go" hidden>
          <label class="meet-lbl" for="meet-name">השם שלך</label>
          <input class="meet-name" id="meet-name" type="text" autocomplete="name" maxlength="40" placeholder="איך לפנות אליך?">
          <label class="meet-lbl" for="meet-msg">ההודעה – אפשר לערוך</label>
          <textarea class="meet-msg" id="meet-msg" rows="5" dir="rtl"></textarea>
          <p class="meet-tip">מילים בין *כוכביות* יופיעו מודגשות בוואטסאפ.</p>
          <div class="meet-ch">
            <a class="mch wa" data-ch="wa" href="#" target="_blank" rel="noopener">${ic('message-circle')}<span><b>WhatsApp</b></span></a>
            ${android ? `<a class="mch wab" data-ch="wab" href="#" target="_blank" rel="noopener">${ic('message-circle')}<span><b>WhatsApp Business</b></span></a>` : ''}
            <a class="mch sms" data-ch="sms" href="#">${ic('smartphone')}<span><b>הודעת SMS</b></span></a>
          </div>
        </div>
      </div></div>`;
    document.body.appendChild(d);
    const show = (meet, focus = true) => { d.querySelector('.ab-main').hidden = meet; d.querySelector('#meet').hidden = !meet; if (focus) d.querySelector(meet ? '#meet-back' : '#meet-open').focus(); };
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('.x')) return d.close();
      if (e.target.closest('#meet-open')) { sfx('tap'); return show(true); }
      if (e.target.closest('#meet-back')) { sfx('tap'); return show(false); }
      const t = e.target.closest('[data-mt]');
      if (t) {
        sfx('tap'); d.querySelectorAll('[data-mt]').forEach(b => b.setAttribute('aria-checked', b === t));
        d._mt = t.dataset.mt; d._edited = false; d.querySelector('#meet-msg').value = meetText(d._mt, d.querySelector('#meet-name').value.trim());
        const g = d.querySelector('#meet-go'); g.hidden = false; g.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }
      // הקישור נבנה ברגע הלחיצה – מהטקסט כפי שהמשתמש ערך אותו
      const a = e.target.closest('[data-ch]');
      if (a) { const txt = d.querySelector('#meet-msg').value.trim(); if (!txt) { e.preventDefault(); return; } a.href = meetHref(a.dataset.ch, txt); }
    });
    // שינוי שם: מעדכנים את ההודעה רק אם המשתמש עוד לא ערך אותה ידנית
    d.addEventListener('input', e => {
      if (e.target.id === 'meet-msg') { d._edited = true; return; }
      if (e.target.id === 'meet-name') {
        const n = e.target.value.trim();
        if (d._mt && !d._edited) d.querySelector('#meet-msg').value = meetText(d._mt, n);
      }
    });
    d.addEventListener('close', () => show(false, false));
    d.querySelector('#meet-name').value = state.profile?.name || '';
  }
  d.showModal(); sfx('tap');
}

// ---------------------------------------------------------------- onboarding
// איור הרכב לכל דרגה: מבט-על מ-js/vehicles.js, על "נתיב" אספלט, נוסע בכיוון הקריאה (שמאלה)
const LIC_ART = {
  A3: [vEbike, { color: '#0A7550' }, 3.6], A2: [vMoto, { color: '#0B7F55' }, 3.0], A1: [vMoto, { color: '#0A58B5' }, 3.3], A: [vMoto, { color: '#C8203A', len: 23, w: 9 }, 3.4],
  B: [vCar, { color: '#0A58B5' }, 1.95], C1: [vTruck, { len: 76, w: 24, color: '#0B7F55' }, 1.4], C: [vTruck, { len: 96, w: 26, color: '#C8203A', cargo: 'tipper', rearAxles: 2 }, 1.25],
  D1: [vVan, { color: '#F2B705' }, 1.75], D: [vBus, { len: 120, w: 25 }, 1.2], T1: [vTractor, {}, 2.1],
};
function licArt(id) {
  let body;
  if (id === 'CE') {
    // גורר-תומך: ראש גורר קצר + נתמך ארוך עם צירים כפולים
    const trailer = `<rect x="-62" y="-13" width="86" height="26" rx="2" fill="#E6EAEF" stroke="rgba(0,0,0,.38)" stroke-width=".7"/>${[-54, -45, -36].map(x => `<rect x="${x}" y="-15.5" width="7" height="4" rx="1.4" fill="#0F1318"/><rect x="${x}" y="11.5" width="7" height="4" rx="1.4" fill="#0F1318"/>`).join('')}<rect x="-58" y="-3" width="78" height="6" rx="1" fill="#fff" opacity=".35"/>`;
    body = vAt(84, 32, 180, `<g transform="scale(1.12)">${trailer}${vAt(38, 0, 0, vTruck({ len: 34, w: 24, color: '#0A58B5', cargo: 'flat', cargoColor: '#2B323B', mirrors: true }))}</g>`);
  } else {
    const [fn, o, k] = LIC_ART[id] || LIC_ART.B;
    body = vAt(84, 32, 180, `<g transform="scale(${k})">${fn(o)}</g>`);
    if (id === 'D1') body += `<rect x="79" y="28" width="11" height="8" rx="1.5" fill="#15202C" stroke="#fff" stroke-width=".6"/>`;
  }
  return `<svg viewBox="0 0 168 64" focusable="false"><rect class="ob-asph" width="168" height="64" rx="12"/><line class="ob-lane" x1="6" y1="7" x2="162" y2="7"/><line class="ob-edge" x1="0" y1="58" x2="168" y2="58"/><g class="ob-veh">${body}</g></svg>`;
}
function onboarding() {
  // סדר לפי שכיחות: רכב פרטי, משאית, אופנוע, אוטובוס, ואז השאר
  const G_ORDER = ['car', 'truck', 'moto', 'bus'], gi = g => { const i = G_ORDER.indexOf(g); return i < 0 ? 99 : i; };
  const groups = {};
  LICENSES.slice().sort((a, b) => gi(a.group) - gi(b.group)).forEach(l => (groups[l.group] ||= []).push(l));
  const code = l => l.id === 'CE' ? 'C+E' : l.id === 'T1' ? '1' : l.id;
  const m = view(`${lic() ? `<a href="#settings" class="back">${ic('chevron-right')} חזרה להגדרות</a>` : ''}<header class="ob-hero">
      <div class="ob-sign ob-compact"><span class="ob-mark" aria-hidden="true">${ic('route')}</span>
        <h1>תאוריה בהבנה</h1></div>
      <p class="ob-lede">לא לשנן תשובות. להבין את ההיגיון של כל כלל, ולתקן את החשיבה איפה שהיא נשברת.</p>
      <ul class="ob-how">
        <li>${ic('microscope')}<span>כל טעות מקבלת אבחון: למה התשובה השגויה פיתתה אותך</span></li>
        <li>${ic('flask-conical')}<span>המחשות, חנייה מודרכת ותפיסת סיכונים</span></li>
        <li>${ic('shield-check')}<span>מאגר השאלות הרשמי, ההתקדמות נשמרת רק אצלך</span></li>
      </ul></header>
    <div class="ob-qwrap"><h2 class="ob-q">לאיזה רישיון אתה לומד?</h2><p class="ob-qsub">לכל דרגה תת-מאגר רשמי משלה · אפשר להחליף בכל עת</p></div>
    <div class="ob-groups">${Object.entries(groups).map(([g, ls]) => `<section class="ob-grp g-${g}" aria-labelledby="g-${g}">
      <h3 id="g-${g}">${ic(GROUP_IC[g])}${GROUP_NAMES[g]}</h3><div class="ob-cards">
      ${ls.map(l => `<button class="ob-lic ${state.license === l.id ? 'on' : ''}" data-id="${l.id}" aria-pressed="${state.license === l.id}">
        <span class="ob-art" aria-hidden="true">${licArt(l.id)}</span>
        <span class="t"><span class="ob-name"><span class="plate-il" dir="ltr"><i>IL</i>${code(l)}</span><b>${l.name}</b></span><small>${esc(l.desc)}</small><span class="age">${ic('calendar-clock')}${esc(l.age)}</span></span>
        <span class="ob-go" aria-hidden="true">${ic(state.license === l.id ? 'check' : 'chevron-left')}</span></button>`).join('')}
    </div></section>`).join('')}</div>`, false);
  m.querySelectorAll('.ob-lic').forEach(b => b.onclick = () => { state.license = b.dataset.id; save(); sfx('tap'); go(state.journey?.intro ? '#home' : '#start'); });
}

// ---------------------------------------------------------------- home: דבר אחד ברור – התחנה הבאה
function home() {
  const L = lic(), o = jOverview(), draft = loadExamDraft(), xDraft = !draft && loadExamDraft(Date.now(), true), name = state.profile?.name;
  const h = new Date().getHours(), hi = h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : 'ערב טוב';
  const m = view(`<header class="hi">${themeBtn()}<h1>${hi}${name ? `, ${esc(name)}` : ''}</h1><p class="sub"><a class="lic-pill" href="#onboarding" aria-label="רישיון ${esc(L.name)} – להחלפת רישיון">${ic(GROUP_IC[L.group])} רישיון ${esc(L.name)}</a></p></header>
    ${homeCard(o)}
    ${draft ? resumeRow(draft) : xDraft ? expiredRow(xDraft) : examStepRow(o)}
    <div id="vph"></div>
    ${homeProgress()}
    ${(o.ss.some(x => x.s.done) || (state.ui.opens || 0) >= 3) ? installSlot('home') : ''}`, true, false);
  m.querySelector('#resume')?.addEventListener('click', () => resumeExam(draft));
  mountPackRow(m.querySelector('#vph'));
  syncExamMeta();
  if (afterExamDue()) setTimeout(() => location.hash.startsWith('#home') || !location.hash ? afterExamAsk() : 0, 900);
}
// הכרטיס הגדול: התחנה הבאה (או זו שבאמצע). כל הכרטיס לחיץ, ובתוכו כפתור אחד
function homeCard(o) {
  const { j, cur } = o;
  if (!j.S) return `<section class="jr-home road-hero"><a class="hcard jr-plate" href="#practice"><b class="hc-t">תרגול</b><span class="btn hc-go">${ic('play')} להתחיל</span></a></section>`;
  const done = `<span class="meter green hc-bar" aria-hidden="true"><i style="width:100%"></i></span>`;
  if (!cur) return `<section class="jr-home road-hero"><a class="hcard jr-plate done" href="#exammap"><span class="hc-kick">${ic('trophy')} כל התחנות הושלמו</span>
    <b class="hc-t">עכשיו: מבחנים</b><span class="hc-n">${j.S} מתוך ${j.S} תחנות</span>${done}<span class="btn hc-go">${ic('flag')} למבחנים</span></a></section>`;
  const s = cur.s, n = cur.st.n;
  // חזרה אחרי כמה ימים: קודם החזרות שמחכות (החימום של התחנה מתחיל בהן)
  const lastT = nn(state.log[state.log.length - 1]?.t), due = lastT && Date.now() - lastT >= 2 * 864e5 ? dueCount(pool()) : 0;
  // באמצע תחנה: הפס מראה את התחנה; אחרת את כל המסלול
  const bar = `<span class="meter green hc-bar" aria-hidden="true"><i style="width:${pct(o.open ? s.progress : o.done / j.S)}"></i></span>`;
  const go = o.open ? (s.phase === 'fix' ? 'לתקן את הטעויות' : 'להמשיך את התחנה') : 'להתחיל את התחנה';
  const kick = o.open ? (s.phase === 'fix' ? `סבב תיקון: ${plural(s.wrong, 'שאלה אחת', 'שאלות')}` : 'באמצע') : 'התחנה הבאה';
  return `<section class="jr-home road-hero" aria-label="המסלול שלך"><a class="hcard jr-plate" href="${stHref(n)}">
    <span class="hc-kick">${due ? `${ic('refresh-cw')} ברוך שובך · ${plural(due, 'חזרה אחת מחכה', 'חזרות מחכות')}` : `${ic(o.open ? 'play' : 'milestone')} ${kick}`}</span>
    <b class="hc-t">${esc(cur.st.title)}</b>
    ${chips(`${j.fast ? 'המסלול המהיר · ' : ''}תחנה ${n} מתוך ${j.S} · ${s.phase === 'fix' ? stEst(s) : partEst(s)}`, 'hc-n')}${bar}
    <span class="btn hc-go">${ic('play')} ${go}</span></a></section>`;
}
// ההתקדמות שלך בקטן: מד מוכנות, רצף ושבוע, טבעת לכל נושא, הישג אחרון ואבן הדרך הקרובה, שורת מבחנים.
// אותן פונקציות כמו ב-#me (topicProgress, readiness, recentWin, heatDays/poolLog, myExams), כדי שהמספרים יהיו זהים
function homeProgress() {
  const P = pool(), rows = topicProgress(P), ex = myExams(), R = readiness(P), win = recentWin(P), fresh = !rows.some(r => r.ms > 0);
  const best = ex.length ? Math.max(...ex.map(e => nn(e.s))) : 0, ez = easyTopic(rows);
  const near = rows.filter(r => r.ms > 0 && r.next).sort((a, b) => a.next.need - b.next.need)[0];
  // הכותרת עצמה היא הקישור לכל הנתונים – בלי טקסט נוסף לידה
  const top = `<div class="hp-top"><h2 id="hp-h" class="h3"><a class="hd-link" href="#me">${ic('trending-up')} ההתקדמות שלך ${ic('chevron-left', 'hd-chev')}</a></h2></div>`;
  const exLine = `<a class="hp-ex" href="#exam">${ic('flag')}<span>${ex.length ? `מבחנים מלאים: שיא <b class="num"><bdi>${best}/30</bdi></b> · אחרונים ${ex.slice(-3).map(e => `<span class="xd ${nn(e.s) >= 26 ? 'ok' : 'no'} num" title="${nn(e.s) >= 26 ? 'עבר' : 'לא עבר'}">${nn(e.s)}</span>`).join('')}` : 'מבחנים מלאים: עוד לא נבחנת'}</span></a>`;
  const rings = `<div class="mv-rings">${rows.map(r => `<a class="mv-ra tc-${r.t}" href="${r.ms > 0 ? r.href : r.href + '*5'}" aria-label="${esc(r.title)}: ${r.ms > 0 ? pctTxt(r) + ' שליטה' : 'עוד לא התחלת'}">${ringBox(r, 46)}<span class="mv-rl">${esc(r.title)}</span></a>`).join('')}</div>`;
  if (fresh) return `<section class="panel hprog mv fresh" aria-labelledby="hp-h">${top}
    <p class="hp-cheer"><b>${rows.length} נושאים מחכים לך.</b> <span>כל תשובה נכונה ממלאת את הטבעת של הנושא.</span></p>
    ${ez ? `<a class="btn wide mv-start tc-${ez.t}" href="${ez.href}*5">${ic('play')}<span class="cta2"><b>מתחילים!</b><small>5 שאלות ראשונות ${inTopic(ez)}</small></span>${ic('chevron-left')}</a>` : ''}
    ${rings}${exLine}</section>`;
  return `<section class="panel hprog mv" aria-labelledby="hp-h">${top}
    <a class="mv-ready" href="#me">${fuelGauge(R.r)}<span class="mv-rt"><small>מוכנות למבחן</small><b><span class="num">${pct(R.r)}</span> · ${R.label}</b><small>${R.ex.length ? `ידע במאגר ${pct(R.K)} + ${plural(R.ex.length, 'המבחן האחרון', 'המבחנים האחרונים')}` : 'לפי הידע בנושאים. מבחן מלא ישלים את התמונה.'}</small></span></a>
    ${weekRow(P)}${rings}
    ${win ? `<p class="mv-win">${ic('sparkles')}<span>${win.when} ענית נכון על ${plural(win.n, 'שאלה חדשה אחת', 'שאלות חדשות')}</span></p>` : ''}
    ${near ? `<a class="mv-next tc-${near.t}" href="${near.href}*${Math.min(15, near.next.need)}">${ic('milestone')}<span>${near.next.nt} ${inTopic(near)}</span>${ic('chevron-left')}</a>` : ''}
    ${exLine}</section>`;
}
// אבני דרך לכל נושא (באחוזי שליטה). need: בערך כמה תשובות נכונות חסרות – שאלה חדשה שנענתה נכון מוסיפה חצי שאלה לשליטה (masteryOf)
const MILES = [10, 25, 50, 75, 90], EARLY = [5, 15, 30];
// התקדמות לפי נושא (בבית וב-#me): known = שאלות שאתה כבר יודע (כמו ב"מה שכבר רכשת"), ms = שליטה (masteryOf), pc = האחוז המוצג
function topicProgress(P = pool()) {
  const row = (title, qs, href) => {
    // קודם אבני דרך מוחלטות (5/15/30 שאלות שענית עליהן נכון לאחרונה), ואז האחוזים. need בתשובות; lbl/nt – אותו נוסח בבית וב-#me
    const ms = masteryOf(qs), pc = Math.round(ms * 100), m = MILES.find(x => x > pc);
    const ok = qs.filter(q => (state.items[q.id]?.box || 0) >= 2).length, early = EARLY.filter(x => x <= qs.length / 2), ea = early.find(x => x > ok);
    const next = ea ? { m: ea, abs: 1, lbl: `${ea} שאלות ראשונות`, need: ea - ok } : m ? { m, lbl: `${m}%`, need: Math.max(1, Math.ceil(((m - 0.5) / 100 - ms) * qs.length / 0.5)) } : null;
    if (next) next.nt = `עוד ${plural(next.need, next.abs ? 'תשובה אחת' : 'תשובה נכונה אחת', next.abs ? 'תשובות' : 'תשובות נכונות')} ל-${next.lbl}`;
    const marks = [...early.map(x => ({ l: String(x), on: ok >= x, nx: !!next?.abs && next.m === x, a: 1 })), ...MILES.map(x => ({ l: x + '%', on: x <= pc, nx: !next?.abs && next?.m === x }))];
    return { title, n: qs.length, known: qs.filter(q => isMastered(q.id)).length, ms, pc, ok, href, marks, got: marks.filter(x => x.on).map(x => x.l), next };
  };
  const rows = Object.keys(TOPICS).filter(t => P.some(q => q.t === t)).map(t => ({ t, ...row(TOPICS[t].title, P.filter(q => q.t === t), `#practice/topic:${t}`) }));
  const D = deltaPool(); if (D.length) rows.push({ t: 'delta', ...row(`ייחודי ל-${lic().id}`, D, '#practice/delta') });
  return rows;
}
const pctTxt = r => (r.ms > 0 && !r.pc ? '<1' : r.pc) + '%';
const inTopic = r => r.t === 'delta' ? `בשאלות הייחודיות ל-${lic().id}` : 'ב' + r.title;
// הנושא הכי קל להתחלה (תמרורים: חזותי וקצר), לפי מה שקיים במאגר
const easyTopic = rows => ['signs', 'ebike', 'vehicle', 'safety', 'law', 'delta'].map(t => rows.find(r => r.t === t)).find(Boolean) || rows[0];
// מוכנות למבחן: הערכה, לא הבטחה. ידע = שליטה בכל המאגר (יורדת כששוכחים), 70% שליטה = מלא.
// מבחנים = 3 המבחנים המלאים האחרונים (27/30 = מלא; ציון נמוך נענש בחדות). בלי מבחן מלא המדד נעצר ב-60%
function readiness(P = pool()) {
  const K = masteryOf(P), ex = myExams().slice(-3), k = Math.min(1, K / 0.7);
  const E = ex.length ? avg(ex.map(e => Math.min(1, nn(e.s) / 27) ** 3)) : null;
  const r = E == null ? 0.6 * k : 0.5 * k + 0.5 * E, passed = ex.filter(e => nn(e.s) >= 26).length;
  const label = r >= 0.85 && passed >= 2 ? 'מוכן למבחן' : r >= 0.65 ? 'כמעט שם' : r >= 0.4 ? 'באמצע הדרך' : r >= 0.15 ? 'צובר קילומטרים' : r > 0 ? 'יצאת לדרך' : 'רגע לפני ההתנעה';
  return { r, K, ex, passed, label, avgS: ex.length ? avg(ex.map(e => nn(e.s))) : null };
}
// הישג אחרון: שאלות שענית עליהן נכון בפעם הראשונה, היום או אתמול
function recentWin(P = pool()) {
  const first = new Map(); for (const e of poolLog(P)) if (e.ok && !first.has(String(e.id))) first.set(String(e.id), e.t);
  const d = new Date(), k0 = dayKey(d); d.setDate(d.getDate() - 1); const k1 = dayKey(d);
  let a = 0, b = 0; for (const t of first.values()) { const k = dayKey(t); if (k === k0) a++; else if (k === k1) b++; }
  return a ? { n: a, when: 'היום' } : b ? { n: b, when: 'אתמול' } : null;
}
// רצף + 7 הימים האחרונים כ"קווי הפרדה" בכביש (דולק = יום שלמדת) + כמה ענית השבוע
function weekRow(P = pool(), big = false) {
  const days = heatDays(poolLog(P), 7), wk = days.reduce((a, x) => a + x.n, 0), act = days.filter(x => x.n).length, st = streakNow(), DOW = 'אבגדהוש';
  return `<div class="mv-week${big ? ' big' : ''}"><span class="mv-streak${st ? ' on' : ''}">${ic('flame')}${st ? `<b class="num">${st}</b><small>${st === 1 ? 'יום ברצף' : 'ימים ברצף'}</small>` : '<small>היום מתחילים רצף</small>'}</span>
    <span class="mv-road" role="img" aria-label="ימי לימוד בשבוע האחרון: ${act} מתוך 7">${days.map((x, i) => `<i class="${x.n ? 'on' : ''}${i === 6 ? ' today' : ''}">${big ? `<small>${DOW[x.dow]}</small>` : ''}</i>`).join('')}</span>
    <span class="mv-wk">${wk ? `השבוע ענית על ${plural(wk, 'שאלה אחת', 'שאלות')}` : 'השבוע עוד לא ענית'}</span></div>`;
}
// טבעת לנושא: ציור בצבע התמרור של הנושא, האחוז במרכז (או "להתחיל"), ותג קטן כשעברת אבן דרך
function ringSvg(p, size) {
  const sw = size > 50 ? 6 : 5, c0 = size / 2, rr = (size - sw) / 2, L = 2 * Math.PI * rr;
  return `<svg class="mv-ring" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="trk" cx="${c0}" cy="${c0}" r="${rr}" stroke-width="${sw}"/>${p > 0 ? `<circle class="val" cx="${c0}" cy="${c0}" r="${rr}" stroke-width="${sw}" stroke-dasharray="${(L * Math.max(p, 0.03)).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 ${c0} ${c0})"/>` : ''}</svg>`;
}
const ringBox = (r, size) => `<span class="mv-rb" style="--sz:${size}px">${ringSvg(r.ms, size)}<span class="mv-rc">${r.ms > 0 ? `<b class="num" dir="ltr">${pctTxt(r)}</b>` : ic('play')}</span>${r.got.length ? `<span class="mv-medal" title="אבן דרך: ${r.got[r.got.length - 1]}">${ic('badge-check')}</span>` : ''}</span>`;
// מד דלק: חצי עיגול E→F עם מחוג
function fuelGauge(r) {
  const v = Math.max(0, Math.min(1, r)), th = Math.PI * (1 - v), R = 46, cx = 60, cy = 58, X = (a, q) => (cx + q * Math.cos(a)).toFixed(1), Y = (a, q) => (cy - q * Math.sin(a)).toFixed(1);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => { const a = Math.PI * (1 - t); return `<line class="tk" x1="${X(a, R - 9)}" y1="${Y(a, R - 9)}" x2="${X(a, R - 14)}" y2="${Y(a, R - 14)}"/>`; }).join('');
  return `<svg class="mv-gauge ${v >= 0.7 ? 'hi' : v >= 0.35 ? 'mid' : 'lo'}" viewBox="0 0 120 66" aria-hidden="true"><path class="trk" d="M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}"/>${v > 0.004 ? `<path class="val" d="M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${X(th, R)} ${Y(th, R)}"/>` : ''}${ticks}
    <text class="ef" x="${cx - R}" y="${cy + 8}" text-anchor="middle">E</text><text class="ef" x="${cx + R}" y="${cy + 8}" text-anchor="middle">F</text>
    <line class="ndl" x1="${cx}" y1="${cy}" x2="${X(th, R - 12)}" y2="${Y(th, R - 12)}"/><circle class="hub" cx="${cx}" cy="${cy}" r="5"/></svg>`;
}
// #me: הגרסה המלאה – מד מוכנות עם הפירוק, רצף ושבוע, הישג אחרון, ושורה לכל נושא עם טבעת, אבן הדרך הבאה ותגים.
// ⋯ או לחיצה ארוכה על נושא: "אפס נושא זה" (אותו מנגנון אישור בשתי לחיצות כמו כל האיפוסים)
function meProgress(P, rows) {
  const R = readiness(P), win = recentWin(P);
  const row = r => { const has = topicHas(r.t);
    return `<div class="mv-trow tc-${r.t}" data-topic="${r.t}">
    <a class="mv-tl" href="${r.ms > 0 ? r.href : r.href + '*5'}">${ringBox(r, 56)}<span class="t"><b>${esc(r.title)}</b><small>${r.known ? `<bdi>${r.known}/${r.n}</bdi> שאלות שאתה כבר יודע` : `${r.n} שאלות בנושא`}</small>
      <span class="mv-nx">${r.ms > 0 ? (r.next ? `${ic('milestone')} ${r.next.nt}` : `${ic('trophy')} כל אבני הדרך. עכשיו שומרים על זה בחזרות.`) : `${ic('play')} מתחילים! 5 שאלות ראשונות`}</span>
      ${r.ms > 0 ? `<span class="mv-badges" aria-label="אבני דרך: ${r.got.length ? r.got.join(', ') : 'עוד אין'}">${r.marks.filter(x => r.next?.abs ? x.a : !x.a).map(x => `<i class="${x.on ? 'on' : x.nx ? 'nx' : ''}${x.a ? ' ab' : ''}"${x.a ? ` title="${x.l} שאלות ראשונות"` : ''}>${x.on ? ic('check') : ''}${x.l}</i>`).join('')}</span>` : ''}</span></a>
    <button type="button" class="mv-more" aria-label="אפשרויות: ${esc(r.title)}" aria-expanded="false" aria-controls="mvm-${r.t}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>
    <div class="mv-menu rst-box" id="mvm-${r.t}" hidden><b>${esc(r.title)}: להתחיל מחדש?</b><small>${has ? `נמחקים החזרות, התשובות וסימוני הטעויות של ${r.n} השאלות בנושא. ההתקדמות בתחנות נשארת.` : 'אין כאן עדיין נתונים לאפס.'}</small>
      <label class="rst-opt"><input type="checkbox" data-reset-opt${has ? '' : ' disabled'}> גם את ההתקדמות בתחנות של שאלות אלו</label>
      <button class="btn sm ghost rst" type="button" data-reset="topic:${r.t}"${has ? '' : ' disabled'}>${ic('rotate-ccw')}<span>אפס נושא זה</span></button></div></div>`; };
  const ez = easyTopic(rows), fresh = !rows.some(r => r.ms > 0) && !R.ex.length;
  return `<h2>מוכנות למבחן</h2>
    <section class="panel mv mv-me${fresh ? ' fresh' : ''}"><div class="mv-ready big">${fuelGauge(R.r)}<span class="mv-rt"><small>מוכנות למבחן</small>${fresh ? '<b>המיכל מחכה לדלק</b><small>כל תשובה נכונה ממלאת אותו, ומבחן מלא משלים את התמונה.</small>' : `<b><span class="num">${pct(R.r)}</span> · ${R.label}</b>`}</span></div>
      ${fresh ? (ez ? `<a class="btn wide mv-start" href="${ez.href}*5">${ic('play')}<span class="cta2"><b>מתחילים!</b><small>5 שאלות ראשונות ${inTopic(ez)}</small></span>${ic('chevron-left')}</a>` : '') : `<div class="mv-parts"><div><small>ידע במאגר</small><b class="num">${pct(R.K)}</b><span>כמה מהשאלות אתה זוכר היום. מה שנשכח – יורד.</span></div>
        <div><small>מבחנים מלאים</small><b class="num">${R.ex.length ? `<bdi>${R.avgS.toFixed(1).replace(/\.0$/, '')}/30</bdi>` : '—'}</b><span>${R.ex.length ? `ממוצע ${plural(R.ex.length, 'המבחן האחרון', 'המבחנים האחרונים')} · ${R.passed ? `עברת ${R.passed}` : 'עוד לא עברת'}` : 'עוד לא. בלי מבחן מלא המדד נעצר ב-60%.'}</span></div></div>`}
      ${weekRow(P, true)}
      ${win ? `<p class="mv-win">${ic('sparkles')}<span>${win.when} ענית נכון על ${plural(win.n, 'שאלה חדשה אחת', 'שאלות חדשות')}</span></p>` : ''}
      <p class="hint mv-honest">זו הערכה, לא הבטחה. כדי לעבור צריך 26 מתוך 30, ולכן "מוכן למבחן" מופיע רק אחרי שעברת לפחות 2 מ-3 המבחנים המלאים האחרונים.</p></section>
    <h2>שליטה לפי נושא</h2>
    <p class="hint">לחיצה על נושא: תרגול רק שלו. ⋯ או לחיצה ארוכה: איפוס הנושא.</p>
    <div class="mv-topics">${rows.map(row).join('')}</div>`;
}
function bindTopicMenus(m) {
  const setOpen = (row, show) => { const mn = row.querySelector('.mv-menu'); mn.hidden = !show; row.querySelector('.mv-more').setAttribute('aria-expanded', String(show)); row.classList.toggle('open', show); };
  const open = (row, only) => { const show = only || row.querySelector('.mv-menu').hidden; m.querySelectorAll('.mv-trow.open').forEach(x => x !== row && setOpen(x, false)); setOpen(row, show); };
  m.querySelectorAll('.mv-trow').forEach(row => {
    const a = row.querySelector('.mv-tl'); let tm = 0, long = false, sx = 0, sy = 0;
    row.querySelector('.mv-more').onclick = () => open(row);
    const stop = () => clearTimeout(tm);
    a.addEventListener('pointerdown', e => { if (e.button) return; long = false; sx = e.clientX; sy = e.clientY; stop(); tm = setTimeout(() => { long = true; open(row, true); navigator.vibrate?.(15); }, 550); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => a.addEventListener(ev, stop));
    a.addEventListener('pointermove', e => { if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 10) stop(); });
    a.addEventListener('contextmenu', e => { e.preventDefault(); stop(); long = true; open(row, true); });
    a.addEventListener('click', e => { if (long) { e.preventDefault(); long = false; } });
  });
  m.addEventListener('keydown', e => { const row = e.key === 'Escape' && e.target.closest?.('.mv-trow.open'); if (row) { setOpen(row, false); row.querySelector('.mv-more').focus(); } });
}
// יומן התשובות של המאגר הנוכחי (הבסיס לכל ספירת תשובות)
const poolLog = P => { const ids = new Set(P.map(q => q.id)); return state.log.filter(e => ids.has(e.id)); };
// שורה משנית: הצעד הבא במסלול המבחנים
function nextExamStep(o) {
  const xs = examNodes(o).filter(x => !x.done && !x.opt), ready = xs.find(x => o.done >= x.after);
  const x = ready || xs[0];
  return x ? { ...x, ready: !!ready } : null;
}
function examStepRow(o) {
  const x = o.j.S && nextExamStep(o); if (!x) return '';
  return `<div class="rows hstep"><a class="rowi" href="${x.href}">${sg(x.shape, x.icon)}<span class="t"><small class="lbl">המבחן הבא</small><b class="ttl">${esc(x.t)}</b></span><span class="st-pill ${x.ready ? 'go' : ''}">${x.ready ? 'פתוח' : `אחרי תחנה ${x.after}`}</span>${ic('chevron-left', 'chev')}</a></div>`;
}
// מבחן שהזמן שלו נגמר כשהאפליקציה הייתה סגורה: התשובות נשמרו, מגישים ורואים ציון
function expiredRow(d) {
  const answered = d.ans.filter(a => a != null).length;
  return `<div class="rows hstep"><button class="rowi" id="resume" type="button">${sg('amber', 'flag')}<span class="t"><small>הזמן של המבחן נגמר כשהאפליקציה הייתה סגורה</small><b>לראות את התוצאה</b><small>נענו <bdi>${answered}/${d.ids.length}</bdi></small></span>${ic('chevron-left', 'chev')}</button></div>`;
}
// מבחן מושהה בבית: שורה קטנה (הכפתור הראשי נשאר התחנה)
function resumeRow(d) {
  const answered = d.ans.filter(a => a != null).length, mins = Math.max(1, Math.ceil((d.end - Date.now()) / 60000));
  return `<div class="rows hstep"><button class="rowi" id="resume" type="button">${sg('green', 'flag')}<span class="t"><small>מבחן מושהה${d.kind === 'eve' ? ' · ערב לפני' : d.kind === 'cp' ? ` · בוחן שבוע ${esc(String(d.cp).slice(1))}` : d.kind === 'trk' ? ' · מסלול המבחנים' : d.kind === 'lvl' ? ' · אתגר הרמה' : ''}</small><b>להמשיך את המבחן</b><small>נענו <bdi>${answered}/${d.ids.length}</bdi> · נותרו ${plural(mins, 'דקה אחת', 'דקות')}</small></span>${ic('chevron-left', 'chev')}</button></div>`;
}
// סיכוי לעבור: רק אחרי מבחן מלא ראשון (לפני כן ההערכה נשענת בעיקר על שאלות שלא נראו ומטעה)
const passChance = pp => myExams().length ? `<b class="num">${pct(pp.pass || 0)}</b>` : '<small>יוצג אחרי המבחן המלא הראשון</small>';
function resumePlate(d) {
  const answered = d.ans.filter(a => a != null).length, mins = Math.max(1, Math.ceil((d.end - Date.now()) / 60000));
  return `<button class="plate green" id="resume" type="button" style="margin-top:18px">${ic('flag')}<span><b>להמשיך את המבחן</b><small>${d.kind === 'eve' ? 'ערב לפני · ' : d.kind === 'cp' ? `בוחן שבוע ${esc(String(d.cp).slice(1))} · ` : d.kind === 'trk' ? 'מסלול המבחנים · ' : d.kind === 'lvl' ? 'אתגר הרמה · ' : ''}נענו <bdi>${answered}/${d.ids.length}</bdi> · נותרו ${plural(mins, 'דקה אחת', 'דקות')}</small></span>${ic('chevron-left')}</button>`;
}

// ---------------------------------------------------------------- "מה שכבר רכשת" (#acquired)
// מה נחשב "רכשת": מונח שסימנת "הבנתי" (או שנפתח בחלונית ונקרא) · כלל שסימנת / עברת את המשחק שלו / אתה כבר יודע 70%+ ממנו ·
// מספר שסימנת או שאת השאלה שלו אתה כבר יודע · תחנת העשרה שסימנת (או 3/3 בבדיקה העצמית) · כלי שהשתמשת בו · שאלה שאתה כבר יודע (FSRS).
// בכל רשימה: מה שעוד לא רכשת קודם, ומה שרכשת מקופל בשורה אחת בסוף: "כבר רכשת (N)"
const acq = () => { const a = state.acq && typeof state.acq === 'object' ? state.acq : (state.acq = {}); a.g ||= []; a.n ||= []; a.t ||= []; return a; };
const ACQ_TOOL = k => /^(sim|hazard):/.test(k) || k === 'parking' || k === 'pretrip'; // "כלים" במרכז (המילון/המספרים/ההעשרה – קטגוריות משלהם)
const isNumQ = q => /\d/.test(q.a[q.c]) && !/^\d{3}$/.test(q.a[q.c].trim()) && !q.img;
const numDone = id => acq().n.includes(id) || isMastered(id);
function cDone(c, P = pool()) {
  const qs = P.filter(q => q.k.includes(c.id)), ms = masteryOf(qs), marked = state.learned.includes(c.id);
  return { qs, ms, marked, done: marked || (qs.length > 0 && ms >= FOCUS_DONE) };
}
function setAcq(k, id, on) {
  if (k === 'c') { const s = new Set(state.learned); on ? s.add(id) : s.delete(id); state.learned = [...s]; }
  else if (k === 'e') { const T = (state.tracks ||= { ex: {}, en: {} }).en ||= {}, cur = T[id] || {}; if (on) cur.d ||= Date.now(); else delete cur.d; if (Object.keys(cur).length) T[id] = cur; else delete T[id]; }
  else if (k === 'g' || k === 'n' || k === 't') { const a = acq()[k], i = a.indexOf(id); if (on && i < 0) a.push(id); if (!on && i >= 0) a.splice(i, 1); }
  save();
}
// ✓ קטן: מסמן/מבטל. auto = נרכש מעצמו (שאלות שאתה כבר יודע) – לחיצה רק מסבירה
const togIn = on => `${ic(on ? 'circle-check' : 'circle')}<span>${on ? 'רכשתי' : 'הבנתי'}</span>`;
const togLbl = (on, name) => on ? `רכשת: ${name}. לחיצה מבטלת` : `סמן שהבנתי: ${name}`;
const acqTog = (k, id, on, name, auto = false, rr = false) => `<button class="acq-tog" type="button" data-acq="${k}" data-id="${esc(id)}" aria-pressed="${on}"${auto ? ' data-auto="1"' : ''}${rr ? ' data-rr="1"' : ''} aria-label="${esc(togLbl(on, name))}">${togIn(on)}</button>`;
// השורה המקופלת בסוף רשימה. תמיד קיימת (גם ריקה, מוסתרת), כדי שסימון במקום יעביר אליה שורה
const acqFold = (n, inner, open = false) => `<details class="acq-fold"${n ? '' : ' hidden'}${open ? ' open' : ''}><summary>${ic('circle-check')}<span>כבר רכשת <b class="num">(${n})</b></span>${ic('chevron-left', 'chev')}</summary><div class="acq-in">${inner}</div></details>`;
// העברת שורה במקום: לקיפול (נרכש) או חזרה לבית שלה ברשימה (בוטל), לפי הסדר המקורי (data-ord)
function acqPlace(row, on) {
  const m = row.closest('main'), fold = m?.querySelector('.acq-fold'); if (!fold) return;
  const home = on ? (fold.querySelector('.acq-box') || fold.querySelector('.acq-in')) : m.querySelector('#' + CSS.escape(row.dataset.home || ''));
  if (!home) return;
  const ord = +row.dataset.ord, after = [...home.children].find(x => x.dataset.ord != null && +x.dataset.ord > ord);
  home.insertBefore(row, after || null);
  row.classList.remove('acq-going', 'hl');
  const n = fold.querySelectorAll('.acq-in [data-ord]').length;
  fold.hidden = !n; fold.querySelector('summary .num').textContent = `(${n})`;
  m.querySelectorAll('.acq-sec').forEach(sec => { sec.hidden = !sec.querySelector('[data-ord]'); });
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-acq]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const was = b.getAttribute('aria-pressed') === 'true', on = !was, k = b.dataset.acq, id = b.dataset.id;
  if (was && b.dataset.auto) { toast(k === 'c' ? 'אתה כבר עונה נכון על 70% מהשאלות של הכלל, ולכן הוא נחשב נרכש.' : 'ענית נכון על השאלה הזו כמה פעמים, במרווחים, ולכן היא נחשבת נרכשת.', 'info', 3500); return; }
  setAcq(k, id, on); sfx(on ? 'ok' : 'tap');
  if (b.dataset.rr) { const y = scrollY, [name, ...rest] = location.hash.slice(1).split('/'); let a = rest.length ? rest.join('/') : undefined; try { if (a) a = decodeURIComponent(a); } catch {} (own(routes, name) || home)(a); scrollTo(0, y); return; }
  const name = (b.getAttribute('aria-label') || '').replace(/^(רכשת|סמן שהבנתי): /, '').replace(/\. לחיצה מבטלת$/, '');
  b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', togLbl(on, name)); b.innerHTML = togIn(on);
  const row = b.closest('[data-ord]'); if (!row) return;
  row.classList.toggle('acq-on', on);
  if (on) { row.classList.add('acq-going'); setTimeout(() => { if (row.isConnected) acqPlace(row, true); }, 500); }
  else acqPlace(row, false);
}, true);

// המרכז: הכל לפי סוג, כל פריט נפתח בלחיצה, ✓ מבטל
function acquired() {
  const P = pool(), A = acq(), g = lic().group;
  const sec = (t, n, rows, note = '') => n ? `<h2 class="acq-h">${t} <small class="mute num">${n}</small></h2>${note}<div class="rows">${rows.join('')}</div>` : '';
  const item = (href, sgn, t, small, tog) => `<div class="acq-r"><a class="rowi" href="${href}">${sgn}<span class="t"><b>${t}</b>${small ? `<small>${small}</small>` : ''}</span></a>${tog}</div>`;
  const terms = A.g.filter(t => own(GLOSSARY, t)).sort((a, b) => a.localeCompare(b, 'he'));
  const rules = focusConcepts().map(c => ({ c, ...cDone(c, P) })).filter(x => x.done);
  const nums = P.filter(isNumQ).filter(q => numDone(q.id));
  const en = enrichOrder(g).filter(id => state.tracks?.en?.[id]?.d);
  const ctx = wctx(), tools = A.t.filter(k => ACQ_TOOL(k) && TOOLS[k] && toolOk(k, ctx));
  const best = {}; state.hz.forEach(h => best[h.id] = Math.max(best[h.id] ?? 0, h.score));
  const mq = P.filter(q => isMastered(q.id)), byT = {}; P.forEach(q => { const r = byT[q.t] ||= { n: 0, m: 0 }; r.n++; if (isMastered(q.id)) r.m++; });
  const total = terms.length + rules.length + nums.length + en.length + tools.length;
  view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>מה שכבר רכשת</h1>
    <p class="sub">מה שסימנת שהבנת, או שאתה כבר יודע. לחיצה על פריט פותחת אותו.</p>
    <div class="stat3 panel acq-sum"><div><b class="num">${total}</b><small>מונחים, כללים ועוד</small></div><div><b class="num">${mq.length}</b><small>שאלות שאתה כבר יודע</small></div><div><b class="num"><bdi>${rules.length}/${focusConcepts().length}</bdi></b><small>כללים</small></div></div>
    ${total || mq.length ? '' : `<div class="panel tint-blue acq-empty">${ic('info')}<p>עוד אין כאן כלום. בכל רשימה (מילון, כללים, מספרים) יש ${ic('circle', 'inl')} ליד כל פריט: מסמנים "הבנתי", והוא עובר לכאן, ולא מפריע ברשימה.</p></div>`}
    ${sec('כללים', rules.length, rules.map(x => item(`#concept/${x.c.id}`, topicSg(x.c.topic), esc(x.c.title), x.marked ? '' : `שליטה ${pct(x.ms)}`, acqTog('c', x.c.id, true, x.c.title, !x.marked, true))))}
    ${sec('מונחים', terms.length, terms.map(t => item(`#glossary/${encodeURIComponent(t)}`, sg('square', 'book-open'), esc(t), '', acqTog('g', t, true, t, false, true))))}
    ${sec('מספרים', nums.length, nums.map(q => item(`#numbers/${q.id}`, sg('square', 'hash'), esc(q.a[q.c]), esc(q.q), acqTog('n', q.id, true, q.a[q.c], !A.n.includes(q.id), true))))}
    ${sec('העשרה', en.length, en.map(id => item(`#enrich/${id}`, sg('circle', 'sparkles'), esc(ENRICH_T(id)), '', acqTog('e', id, true, ENRICH_T(id), false, true))))}
    ${sec('כלים', tools.length, tools.map(k => item(TOOLS[k].href, sg('circle', TOOLS[k].icon), esc(TOOLS[k].t), k.startsWith('hazard:') && best[k.slice(7)] != null ? `הכי טוב: ${nn(best[k.slice(7)])}/5` : '', acqTog('t', k, true, TOOLS[k].t, false, true))))}
    ${mq.length ? `<h2 class="acq-h">שאלות שאתה כבר יודע <small class="mute num">${mq.length}</small></h2><p class="hint">שאלה נחשבת ידועה כשענית עליה נכון כמה פעמים, במרווחים של ימים. אין צורך לעבור עליהן שוב, אבל אפשר.</p>
      <div class="rows">${Object.keys(TOPICS).filter(t => byT[t]?.m).map(t => `<a class="rowi" href="#practice/topic:${t}">${topicSg(t)}<span class="t"><b>${TOPICS[t].title}</b><small><bdi>${byT[t].m}/${byT[t].n}</bdi> כבר ידועות · לתרגל את הנושא</small><span class="meter green"><i style="width:${pct(byT[t].m / byT[t].n)}"></i></span></span>${ic('chevron-left', 'chev')}</a>`).join('')}</div>` : ''}
    ${rstFoot('acquired')}`);
}
const ENRICH_T = id => own(ENRICH, id)?.title || id;
Object.assign(routes, { acquired });
// שימוש בכלי: כלי שנשאר פתוח 4 שניות נחשב "השתמשת בו" (לא סתם מעבר)
let toolTimer = null;
function markToolSoon(key) {
  clearTimeout(toolTimer);
  if (!key || !ACQ_TOOL(key) || acq().t.includes(key)) return;
  const h = location.hash;
  toolTimer = setTimeout(() => { if (location.hash === h && document.visibilityState !== 'hidden') setAcq('t', key, true); }, 4000);
}

// ---------------------------------------------------------------- מסלול הכללים (#focus): כל כלל של הרישיון = תחנה: כרטיס ← משחק קצר ← סומן
// הסדר: כללים ייחודיים לרישיון, ואחריהם 6 הכללים הכלליים עם הכי הרבה שאלות במאגר. "נלמד" = סומן (ידנית או במשחק), או שליטה 70%+
const FOCUS_DONE = .7;
function focusPath() {
  const fc = focusConcepts(), P = pool(), L = new Set(state.learned);
  const cnt = id => P.filter(q => q.k[0] === id).length;
  const general = fc.filter(c => c.focus.includes('all')).map((c, i) => [c, cnt(c.id), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 6).map(x => x[0]);
  const list = fc.filter(c => !c.focus.includes('all')).concat(general).slice(0, 12);
  const rows = list.map(c => { const qs = P.filter(q => q.k.includes(c.id)), ms = masteryOf(qs), marked = L.has(c.id);
    return { c, qs, ms, marked, done: marked || (qs.length > 0 && ms >= FOCUS_DONE) }; });
  const next = rows.find(r => !r.done) || null;
  return { rows, next, done: rows.filter(r => r.done).length };
}
function toggleLearned(id, on) {
  const s = new Set(state.learned); on ? s.add(id) : s.delete(id); state.learned = [...s]; save(); sfx('tap');
}
function focus() {
  const f = focusPath(), G = GROUP_NAMES[lic().group], li = focusLi(f);
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a>
    <h1>מסלול הכללים</h1><p class="sub">הכללים הכי חשובים ל${G}. כל כלל: כרטיס קצר, משחק של 30 שניות, וסימון.</p>
    <div class="fp-sum"><span class="num"><b>${f.done}</b>/${f.rows.length}</span><span class="meter green"><i style="width:${pct(f.rows.length ? f.done / f.rows.length : 0)}"></i></span><small>${f.next ? 'נלמדו' : 'כל הכללים נלמדו'}</small></div>
    ${f.next ? `<a class="plate" href="#rule/${f.next.c.id}">${ic('play')}<span><b>הכלל הבא: ${esc(f.next.c.title)}</b><small>כרטיס + משחק קצר · כ-1 דק'</small></span>${ic('chevron-left')}</a>` : ''}
    <a class="plate outline" href="#rulegame">${ic('dices')}<span><b>משחק הכללים</b><small>6 שאלות מהירות על כל הכללים. מה שפספסת חוזר ראשון${wst().best ? ` · שיא ${nn(wst().best)}` : ''}</small></span>${ic('chevron-left')}</a>
    ${how('<p>כלל נחשב "נלמד" כשעברת את המשחק שלו (2 מתוך 3), כשאתה עונה נכון על 70% מהשאלות שלו, או כשסימנת שלמדת אותו.</p><p>הכללים האלה מופיעים גם בתחנות המסלול: בסוף תחנה שיש בה אחד מהם מחכה משחק קצר.</p>')}
    ${f.rows.some(r => !r.done) ? `<ol class="fpath">${f.rows.map((r, i) => r.done ? '' : li(r, i)).join('')}</ol>` : ''}
    ${acqFold(f.done, `<ol class="fpath fp-acq">${f.rows.map((r, i) => r.done ? li(r, i) : '').join('')}</ol>`)}
    ${rstFoot('rules')}`);
  m.querySelectorAll('[data-mark]').forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; toggleLearned(b.dataset.mark, on); const y = scrollY, open = m.querySelector('.acq-fold')?.open; focus(); if (open) app.querySelector('.acq-fold')?.setAttribute('open', ''); scrollTo(0, y); });
}
function focusLi(f) {
  return (r, i) => { const cur = r === f.next, st = r.done ? 'done' : cur ? 'cur' : '';
      return `<li class="fp-st ${st}"><span class="fp-n num" aria-hidden="true">${r.done ? ic('check') : i + 1}</span>
        <div class="fp-body">${cur ? '<em class="fp-tag">הכלל הבא</em>' : ''}
          <a class="fp-t" href="#rule/${r.c.id}">${esc(r.c.title)}</a>
          <small>${r.marked ? 'נלמד' : r.qs.length ? `שליטה ${pct(r.ms)} · ${r.qs.length} שאלות` : 'כלל הבנה, בלי שאלות ייעודיות'}</small>
          <button class="fp-mark" type="button" data-mark="${r.c.id}" aria-pressed="${r.marked}" aria-label="${r.marked ? 'סומן כנלמד – לחץ לביטול' : 'סמן שלמדתי: ' + esc(r.c.title)}">${ic(r.marked ? 'circle-check' : 'circle')}<span>${r.marked ? 'סומן כנלמד' : 'סמן שלמדתי'}</span></button>
        </div></li>`; };
}
// בעמוד כלל שנמצא במסלול: מיקום במסלול, סימון "למדתי", והכלל הבא
function focusNav(id) {
  const f = focusPath(), i = f.rows.findIndex(r => r.c.id === id); if (i < 0) return '';
  const r = f.rows[i], nx = f.rows.slice(i + 1).find(x => !x.done) || f.rows.find(x => !x.done && x !== r);
  return `<section class="fnav"><a class="fnav-pos" href="#focus">${ic('route')} כלל ${i + 1} מתוך ${f.rows.length} במסלול הכללים</a>
    <div class="fnav-row"><button class="btn sm ${r.marked ? '' : 'ghost'}" type="button" id="fn-mark" data-id="${id}" aria-pressed="${r.marked}">${ic(r.marked ? 'circle-check' : 'circle')} ${r.marked ? 'סומן כנלמד' : 'סמן שלמדתי'}</button>
    ${nx ? `<a class="btn sm ghost fnav-next" href="#rule/${nx.c.id}">הכלל הבא: ${esc(nx.c.title)} ${ic('chevron-left')}</a>` : `<a class="btn sm ghost" href="#focus">${ic('flag')} למסלול הכללים</a>`}</div></section>`;
}
function bindFocusNav(m) {
  const b = m.querySelector('#fn-mark'); if (!b) return;
  b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; toggleLearned(b.dataset.id, on);
    b.setAttribute('aria-pressed', on); b.classList.toggle('ghost', !on); b.innerHTML = `${ic(on ? 'circle-check' : 'circle')} ${on ? 'סומן כנלמד' : 'סמן שלמדתי'}`; if (on) toast('סומן כנלמד. הכלל הבא מחכה במסלול.'); };
}
// תחנה במסלול הכללים (#rule/id): 1. הכרטיס  2. משחק של 3 פריטים על הכלל  3. עבר (2/3) → נלמד, והכלל הבא
function rule(id) {
  const c = own(C, id); if (!c) { fallback('#focus'); return focus(); }
  const f = focusPath(), i = f.rows.findIndex(r => r.c.id === id), nx = f.rows.slice(i + 1).find(x => !x.done) || f.rows.find(x => !x.done && x.c.id !== id);
  const items = gameItems([c], 3);
  const m = view(`<a href="#focus" class="back">${ic('chevron-right')} מסלול הכללים</a>
    <header class="jr-head"><span class="jr-plate-n num" aria-hidden="true">${i >= 0 ? i + 1 : ic('lightbulb')}</span><div><small>מסלול הכללים${i >= 0 ? ` · כלל ${i + 1} מתוך ${f.rows.length}` : ''}</small><h1>${esc(c.title)}</h1></div></header>
    <p class="hint rg-step"><b>1.</b> קרא את הכלל. <b>2.</b> משחק קצר. <b>3.</b> הכלל מסומן.</p>
    ${conceptCard(c, true, true)}
    ${items.length ? `<button class="plate sticky-go" id="rg-go" type="button">${ic('dices')}<span><b>למשחק: ${plural(items.length, 'שאלה אחת', 'שאלות')}</b><small>כ-30 שניות · 2 נכונות = הכלל נלמד</small></span>${ic('chevron-left')}</button>`
      : `<button class="plate" id="rg-mark" type="button">${ic('circle-check')}<span><b>קראתי. סמן שלמדתי</b><small>לכלל הזה אין עדיין משחק</small></span></button>`}
    ${nx ? `<a class="btn ghost wide" href="#rule/${nx.c.id}" style="margin-top:10px">הכלל הבא: ${esc(nx.c.title)} ${ic('chevron-left')}</a>` : ''}`);
  m.querySelector('#rg-mark')?.addEventListener('click', () => { toggleLearned(id, true); toast('סומן כנלמד.'); go(nx ? `#rule/${nx.c.id}` : '#focus'); });
  m.querySelector('#rg-go')?.addEventListener('click', () => playGame(items, { title: c.title, back: `#rule/${id}`, onEnd: r => {
    const pass = r.ok >= Math.min(2, r.n);
    if (pass && !state.learned.includes(id)) toggleLearned(id, true);
    const f2 = focusPath(), nx2 = f2.rows.find(x => !x.done);
    gameEnd(r, { pass, title: pass ? 'הכלל נלמד' : 'כמעט', text: pass ? `${esc(c.title)}: סומן כנלמד במסלול הכללים.` : 'קרא שוב את הכרטיס ונסה עוד פעם. מה שפספסת יחזור ראשון.',
      primary: pass ? (nx2 ? { href: `#rule/${nx2.c.id}`, icon: 'milestone', t: `הכלל הבא: ${nx2.c.title}` } : { href: '#focus', icon: 'trophy', t: 'כל הכללים נלמדו' }) : { href: `#rule/${id}`, icon: 'refresh-cw', t: 'לנסות שוב' },
      secondary: { href: '#focus', t: 'למסלול הכללים' } });
  } }));
}
// משחק הכללים המלא (#rulegame): 6 פריטים על כל כללי הרישיון, מה שפספסת קודם
function rulegame() {
  const cs = spacedOrder(focusPath().rows.map(r => r.c), wst().rq), items = gameItems(cs, 6);
  if (!items.length) { view(`<a href="#focus" class="back">${ic('chevron-right')} מסלול הכללים</a><h1>משחק הכללים</h1><p class="lede">אין עדיין פריטים למשחק ברישיון הזה.</p>`); return; }
  const m = view(`<a href="#focus" class="back">${ic('chevron-right')} מסלול הכללים</a>
    <div class="center">${sg('amber', 'dices', 'lg')}<h1>משחק הכללים</h1><p class="lede" style="margin-inline:auto">${items.length} שאלות מהירות, כדקה. נכון ברצף = בונוס.</p></div>
    <ul class="rg-kinds"><li>${ic('check')}<span><b>נכון או לא נכון?</b> משפט מהכלל או ממבחן</span></li><li>${ic('hash')}<span><b>איזה מספר?</b> מתאימים מספר לכלל</span></li><li>${ic('lightbulb')}<span><b>איזה כלל חל כאן?</b> מצב מהמבחן ושלושה כללים</span></li></ul>
    <button class="plate" id="rg-go" type="button">${ic('play')}<span><b>להתחיל</b><small>${wst().best ? `השיא שלך: ${nn(wst().best)} נקודות` : 'השיא הראשון שלך מחכה'}</small></span>${ic('chevron-left')}</button>`);
  m.querySelector('#rg-go').onclick = () => playGame(items, { title: 'משחק הכללים', back: '#focus', onEnd: r => {
    const W = wst(), rec = r.pts > (W.best || 0); if (rec) { W.best = r.pts; save(); }
    gameEnd(r, { pass: r.ok >= Math.ceil(r.n / 2), title: rec ? 'שיא חדש' : r.ok === r.n ? 'מושלם' : 'סיימת', text: rec ? `${r.pts} נקודות. השיא הקודם נשבר.` : 'מה שפספסת יחזור ראשון במשחק הבא.',
      primary: { href: '#rulegame', icon: 'refresh-cw', t: 'עוד סבב' }, secondary: { href: '#focus', t: 'למסלול הכללים' } });
  } });
}
Object.assign(routes, { focus, rule, rulegame });

// ---------------------------------------------------------------- שזירה: כלים וכללים בתוך המסלול (js/weave.js)
const wst = () => { const w = state.weave && typeof state.weave === 'object' ? state.weave : (state.weave = {}); w.used ||= []; w.seen ||= []; w.br ||= {}; w.rq ||= {}; return w; };
const wctx = () => { const g = lic()?.group || 'car'; return { group: g, sims: SIM_ORDER[g] || SIM_ORDER.all, hazards: SCENARIOS.map(x => x.id), parking: maneuversFor(g).length > 0, pretrip: !!PRETRIP_FOR(lic()), enrich: enrichOrder(g) }; };
// פריטי משחק לכללים נתונים: רק מנתונים קיימים (כללים, NUMBER_FACTS לרכב כבד, שאלות המאגר)
function gameItems(cs, n) {
  const P = pool();
  return buildGame(cs, { n, qsOf: id => P.filter(q => q.k.includes(id)), all: CONCEPTS, others: focusConcepts(), F: isHeavy() ? NUMBER_FACTS : {} });
}
// ---------- פס החזרה: כלי שנפתח מתוך הלמידה מציג "חזרה ל…". נשמר ב-sessionStorage, נמחק במסך שאינו כלי
const RET_KEY = 'tu.ret';
let flowRet = null; // ההקשר של הלמידה כרגע (תחנה/תרגול/כלל): לאן "נסה בכלי" מחזיר
function getRet() { try { const r = JSON.parse(sessionStorage.getItem(RET_KEY) || 'null'); if (r && typeof r.href === 'string' && /^#[\w/:-]*$/.test(r.href) && typeof r.label === 'string' && Date.now() - (r.t || 0) < 6 * 3600e3) return r; } catch {} return null; }
function setRet(href, label) { try { sessionStorage.setItem(RET_KEY, JSON.stringify({ href, label: String(label).slice(0, 80), t: Date.now() })); } catch {} }
function clearRet() { try { sessionStorage.removeItem(RET_KEY); } catch {} }
// שאלה שנענתה ועוד לא לחצו "המשך" (משוב פתוח). חזרה מכלי ל-#station/n/go מציגה אותה שוב, לא שואלת מחדש
const PEND_KEY = 'tu.pend';
function setPend(p) { try { sessionStorage.setItem(PEND_KEY, JSON.stringify({ ...p, t: Date.now() })); } catch {} }
function clearPend() { try { sessionStorage.removeItem(PEND_KEY); } catch {} }
function getPend(href) {
  try { const p = JSON.parse(sessionStorage.getItem(PEND_KEY) || 'null'); if (p && p.href === href && typeof p.id === 'string' && Date.now() - (p.t || 0) < 6 * 3600e3 && validRestore(p) && qById(p.id)) return p; } catch {}
  return null;
}
function hereRet() {
  if (flowRet) return flowRet;
  const [nm, a] = location.hash.slice(1).split('/');
  if (nm === 'station' && a) { const n = parseInt(a.replace(/^f/, ''), 10); return { href: stHref(n), label: `חזרה לתחנה ${n}` }; }
  if (nm === 'rule' && a) return { href: `#rule/${a}`, label: 'חזרה למסלול הכללים' };
  return { href: location.hash || '#home', label: 'חזרה' };
}
const toolLink = (key, ret, cls, label, href) => { const T = TOOLS[key]; return `<a class="${cls}" href="${esc(href || T.href)}" data-tool="${key}"${ret ? ` data-ret="${esc(ret.href)}" data-retl="${esc(ret.label)}"` : ''}>${ic(T.icon)}<span>${label || esc(T.t)}</span></a>`; };
function decorateTool(main) {
  const [name, ...rest] = location.hash.slice(1).split('/'), arg = rest.join('/');
  if (!TOOL_ROUTES.has(name)) { clearRet(); return; }
  const r = getRet();
  if (r) {
    main.insertAdjacentHTML('afterbegin', `<a class="retbar" href="${esc(r.href)}">${ic('chevron-right')}<span>${esc(r.label)}</span></a>`);
    // "חזרה" רגיל שמוביל החוצה (למשל "עוד") מוסתר: יש יציאה אחת ברורה – חזרה ללמידה
    main.querySelectorAll('a.back').forEach(a => { if (!TOOL_ROUTES.has((a.getAttribute('href') || '').slice(1).split('/')[0])) a.hidden = true; });
  }
  const key = toolOfRoute(name, arg), T = key && TOOLS[key], h1 = main.querySelector('h1');
  markToolSoon(key);
  if (!T || !h1 || main.querySelector('.toolwhat')) return;
  const at = h1.closest('header') || h1, long = (T.what + T.how).length > 110;
  // המחשה: שורה אחת "מה זה?" עם הרעיון (בלי כרטיס צהוב נפרד); "איך" נמצא בהסבר המקופל של ההמחשה עצמה
  if (name === 'sim' && own(SIMS, arg)) { at.insertAdjacentHTML('afterend', `<p class="toolwhat">${ic('circle-help')}<span><b>מה זה?</b> ${esc(SIMS[arg].lesson)}</span></p>`); return; }
  at.insertAdjacentHTML('afterend', long ? `<details class="how toolwhat"><summary>${ic('circle-help')}<span><b>מה זה?</b> ${esc(T.what)}</span>${ic('chevron-left', 'chev')}</summary><div class="how-in"><p><b>איך משתמשים:</b> ${esc(T.how)}</p></div></details>`
    : `<p class="toolwhat">${ic('circle-help')}<span><b>מה זה?</b> ${esc(T.what)} <b>איך?</b> ${esc(T.how)}</span></p>`);
}
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[data-tool]');
  if (a && a.dataset.ret) setRet(a.dataset.ret, a.dataset.retl || 'חזרה');
  const rb = e.target.closest?.('a.retbar'); if (rb) clearRet();
  const rs = e.target.closest?.('[data-rulesheet]'); if (rs) { e.preventDefault(); ruleSheet(rs.dataset.rulesheet); }
});
// שכבה 3: "הכלל המלא" בחלון, בלי לצאת מהשאלה
function ruleSheet(id) {
  const c = own(C, id); if (!c) return;
  let d = document.getElementById('rsheet');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'rsheet'; d.className = 'sheet'; d.setAttribute('aria-labelledby', 'rs-h');
    document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x')) d.close(); });
  }
  d.innerHTML = `<div class="sheet-in"><button class="x" type="button" aria-label="סגירה">${ic('x')}</button>
    <p class="rs-kick">${ic('lightbulb')} הכלל המלא</p><h2 id="rs-h">${esc(c.title)}</h2>${conceptCard(c, true, true)}</div>`;
  d.showModal(); sfx('tap');
}
// שכבות 3 ו-4 בסוף המשוב
function layersHTML(q, forReview) {
  const cs = q.k.map(k => C[k]).filter(Boolean).slice(0, 2);
  const l3 = cs.map(c => `<button type="button" class="lay lay3" data-rulesheet="${c.id}">${ic('lightbulb')}<span><small>הכלל המלא</small>${esc(c.title)}</span></button>`).join('');
  const ctx = wctx(), tk = forReview ? null : cs.map(c => toolForConcept(c.id, ctx)).find(Boolean);
  // המילון: ישר למונח מהשאלה (ולא לראש המילון)
  const term = tk === 'glossary' ? ctxTerm([q]) : null, nq = tk === 'numbers' && isNumQ(q) ? q.id : null;
  const l4 = tk ? toolLink(tk, hereRet(), 'lay lay4', `<small>נסה בכלי</small>${esc(term ? `מילון: ${term}` : TOOLS[tk].t)}`, term ? `#glossary/${encodeURIComponent(term)}` : nq ? `#numbers/${nq}` : null) : '';
  return l3 || l4 ? `<nav class="layers" aria-label="להבין עוד">${l3}${l4}</nav>` : '';
}
// כלי מתוך הקשר: היעד בתוך הכלי. מונח מהשאלות (קודם מה שעוד לא רכשת), שורת מספר של התחנה שעוד לא רכשת
function ctxTerm(qs, fresh = false) {
  const A = new Set(acq().g), all = [...new Set(qs.flatMap(q => termsIn(`${q.q} ${q.a[q.c]}`)))].filter(t => own(GLOSSARY, t));
  return all.find(t => !A.has(t)) || (fresh ? null : all[0]) || null;
}
function toolHref(t, st) {
  const qs = st.ids.map(qById).filter(Boolean);
  if (t === 'glossary') { const term = ctxTerm(qs, true); return term ? `#glossary/${encodeURIComponent(term)}` : null; }
  if (t === 'numbers') { const q = qs.find(q => isNumQ(q) && !numDone(q.id)); return q ? `#numbers/${q.id}` : null; }
  return null;
}
// ---------- כלים לתחנה + הפסקה פעילה בגבול חלק
const ST_TOOLS = new Map();
function stationToolsOf(st) {
  const k = bk() + ':' + st.n;
  if (!ST_TOOLS.has(k)) ST_TOOLS.set(k, stationTools(st, st.ids.map(qById).filter(Boolean), wctx()));
  return ST_TOOLS.get(k);
}
function breakCard(n, k) {
  const st = journey().stations[n - 1]; if (!st) return '';
  // W.br[key]: '<כלי>+' נוסה · '<כלי>-' דולג · '<כלי>?' הוצע (בלי תגובה) – לא יוצע שוב בחלק הבא של התחנה
  const W = wst(), key = `${bk()}:${n}:${k}`, dec = W.br[key];
  if (dec && !dec.endsWith('?')) { const T = dec.endsWith('+') && TOOLS[dec.slice(0, -1)]; return T ? `<p class="brk-done">${ic('check')}<span>הפסקה פעילה: ${esc(T.t)}. עכשיו ממשיכים.</span></p>` : ''; }
  const here = Object.entries(W.br).filter(([x]) => x !== key && x.startsWith(`${bk()}:${n}:`)).map(([, v]) => v.slice(0, -1));
  const t = dec && TOOLS[dec.slice(0, -1)] ? dec.slice(0, -1) : pickBreak(stationToolsOf(st), W.used, here); if (!t) return '';
  const T = TOOLS[t], first = !W.seen.includes(t), ctx = wctx();
  if (first) W.seen.push(t);
  if (!dec) W.br[key] = t + '?';
  save();
  const cid = st.concepts.find(c => toolForConcept(c, ctx) === t) || st.concepts.find(c => (TOOLS[t] && toolOk(t, ctx) && toolForConcept(c, ctx)));
  const why = `למה עכשיו: זה ${cid && C[cid] ? `הכלל «${C[cid].title}»` : `הנושא «${st.title}»`} מהתחנה, מזווית אחרת.`;
  return `<section class="panel brk" id="brk" data-k="${key}" data-t="${t}" aria-labelledby="brk-h">
    <div class="brk-top"><h2 class="h3" id="brk-h">${ic('coffee')} הפסקה פעילה</h2><span class="brk-min">~2 דק'</span></div>
    <div class="brk-t">${sg('circle', T.icon)}<b>${esc(T.t)}</b></div>
    <p class="brk-l">${esc(T.what)} ${esc(why)}</p>
    <p class="brk-l brk-how">${ic('play')}<span><b>איך:</b> ${esc(T.how)}</span></p>
    ${first ? `<p class="hint brk-first">${ic('info')} תמיד אפשר לפתוח את זה גם מ"עוד".</p>` : ''}
    <div class="brk-act">${toolLink(t, { href: `${stHref(n)}/break`, label: `חזרה לתחנה ${n} · חלק ${k + 1}` }, 'btn sm', 'לנסות', toolHref(t, st))}<button class="btn sm quiet" type="button" id="brk-skip">דלג</button></div></section>`;
}
function bindBreak(m) {
  const b = m.querySelector('#brk'); if (!b) return;
  const W = wst(), key = b.dataset.k, t = b.dataset.t;
  b.querySelector('a[data-tool]').addEventListener('click', () => { W.br[key] = t + '+'; if (!W.used.includes(t)) W.used.push(t); save(); });
  b.querySelector('#brk-skip').addEventListener('click', () => { W.br[key] = t + '-'; save(); sfx('tap'); b.remove(); });
}
// ---------- משחק הכללים: מנוע אחד לכל המקומות (תחנה, מסלול הכללים, משחק מלא)
function rqMark(id, ok) {
  const W = wst(), r = W.rq[id] || { n: 0, ok: 0 }, now = Date.now();
  r.n++; if (ok) { r.ok++; r.g = now; } else r.m = now; r.t = now; W.rq[id] = r; save();
}
function playGame(items, opt) {
  let i = 0, pts = 0, streak = 0, best = 0, ok = 0, answered = false;
  sfx('start'); flowRet = null;
  setCleanup(() => { document.onkeydown = null; });
  const next = () => {
    if (i >= items.length) { document.onkeydown = null; return opt.onEnd({ n: items.length, ok, pts, best }); }
    const it = items[i];
    const opts = it.type === 'tf' ? [[true, 'נכון'], [false, 'לא נכון']] : it.type === 'num' ? it.opts.map(o => [o, o]) : it.opts.map(o => [o.id, o.t]);
    const kind = { tf: 'נכון או לא נכון?', num: 'איזה מספר?', which: 'איזה כלל חל כאן?' }[it.type];
    const body = it.type === 'which' ? `<p class="rg-stem">${esc(it.stem)}</p>`
      : it.type === 'num' ? `<p class="rg-ctx">${esc(it.ctx)}</p><p class="rg-text">${esc(it.text).replace('___', '<span class="rg-blank">___</span>')}${it.unit ? ` <small>(${esc(it.unit)})</small>` : ''}</p>`
      : it.stem ? `<p class="rg-ctx">שאלה מהמאגר</p><p class="rg-stem">${esc(it.stem)}</p><p class="rg-text">«${esc(it.text)}»</p>` : `<p class="rg-ctx">${esc(it.ctx)}</p><p class="rg-text">${esc(it.text)}</p>`;
    const m = view(`<div class="sbar"><a href="${opt.back}" class="x" aria-label="יציאה מהמשחק">${ic('x')}</a><span class="title">${esc(opt.title)}</span><span class="rg-pts num" aria-label="ניקוד">${pts}</span><span class="count"><bdi>${i + 1}/${items.length}</bdi></span>
      <span class="track"><i style="width:${pct(i / items.length)}"></i></span></div>
      <article class="rg-card"><div class="rg-kind">${ic(it.type === 'num' ? 'hash' : it.type === 'which' ? 'lightbulb' : 'check')}<span>${kind}</span>${streak >= 2 ? `<span class="rg-streak">${ic('flame')} ${streak} ברצף</span>` : ''}</div>
      ${body}
      <div class="rg-opts ${it.type === 'tf' ? 'tf' : ''}">${opts.map(([v, l], j) => `<button type="button" class="rg-o" data-j="${j}">${esc(l)}</button>`).join('')}</div>
      <div class="rg-fb" aria-live="polite"></div></article>`, false, false);
    const btns = [...m.querySelectorAll('.rg-o')];
    const pick = j => {
      if (m.querySelector('.rg-o[disabled]')) return;
      const good = opts[j][0] === it.ans;
      btns.forEach((b, x) => { b.disabled = true; if (opts[x][0] === it.ans) b.classList.add('right'); else if (x === j) b.classList.add('wrong'); });
      if (good) { ok++; streak++; best = Math.max(best, streak); pts += 10 + (streak >= 2 ? 5 * (streak - 1) : 0); } else streak = 0;
      if (!answered) { answered = true; opt.onFirst?.(); }
      rqMark(it.c, good); sfx(good ? 'ok' : 'bad');
      const truth = it.type === 'tf' ? (it.ans ? 'המשפט נכון.' : it.fix ? `הנכון: «${esc(it.fix)}»` : '') : it.type === 'num' ? `התשובה: ${esc(it.ans)}.` : `הכלל: ${esc(C[it.ans]?.title || '')}.`;
      m.querySelector('.rg-fb').innerHTML = `<p class="rg-v ${good ? 'good' : 'badt'}"><b>${good ? (streak >= 2 ? `נכון! ${streak} ברצף` : 'נכון!') : 'לא הפעם.'}</b> ${truth}</p>
        <p class="rg-why">${ic('lightbulb')}<span>${esc(it.why)}</span></p>
        <button class="btn wide" id="rg-next" type="button">${i + 1 < items.length ? 'הבא' : 'לתוצאה'} ${ic('chevron-left')}</button>`;
      m.querySelector('.rg-pts').textContent = pts;
      let went = false;
      m.querySelector('#rg-next').onclick = () => { if (went) return; went = true; i++; next(); };
      m.querySelector('#rg-next').focus({ preventScroll: true });
    };
    btns.forEach((b, j) => b.onclick = () => pick(j));
    document.onkeydown = e => { const ki = keyIndex(e.key); if (ki >= 0 && btns[ki]) pick(ki); if (e.key === 'Enter' && focusFree()) { const nx = m.querySelector('#rg-next'); if (nx) { e.preventDefault(); nx.click(); } } };
  };
  next();
}
function gameEnd(r, o) {
  sfx(o.pass ? 'pass' : 'done');
  view(`<div class="center">${sg(o.pass ? 'green' : 'amber', o.pass ? 'trophy' : 'refresh-cw', 'lg')}<h1>${esc(o.title)}</h1><p class="lede" style="margin-inline:auto">${o.text}</p></div>
    <section class="panel"><div class="stat3"><div><b class="num"><bdi>${r.ok}/${r.n}</bdi></b><small>נכונות</small></div><div><b class="num">${r.pts}</b><small>נקודות</small></div><div><b class="num">${r.best}</b><small>הרצף הכי ארוך</small></div></div></section>
    <a class="plate" href="${o.primary.href}">${ic(o.primary.icon)}<span><b>${esc(o.primary.t)}</b></span>${ic('chevron-left')}</a>
    ${o.secondary ? `<a class="btn ghost wide" href="${o.secondary.href}" style="margin-top:10px">${esc(o.secondary.t)}</a>` : ''}`);
}
// כללי מסלול הכללים שנמצאים בתחנה
const stationRules = st => { const ids = new Set(focusPath().rows.map(r => r.c.id)); return st.concepts.filter(k => ids.has(k)).map(k => C[k]).filter(Boolean); };

// ---------------------------------------------------------------- session builder
function buildSession(filter, n = 15) {
  let P = pool();
  if (filter?.startsWith('topic:')) P = P.filter(q => q.t === filter.slice(6));
  if (filter?.startsWith('concept:')) P = P.filter(q => q.k.includes(filter.slice(8)));
  if (filter === 'mistakes') P = P.filter(q => state.items[q.id]?.bad);
  if (filter === 'delta') P = deltaPool();
  if (filter?.startsWith('walk:')) {
    const cid = filter.slice(5);
    const all = P.filter(q => cid === '_none' ? !q.k.length : q.k[0] === cid);
    return [...shuffle(all.filter(q => !state.items[q.id]?.seen)), ...shuffle(all.filter(q => state.items[q.id]?.seen && state.items[q.id].box < 4))].slice(0, 25);
  }
  if (filter === 'diag') {
    const cnt = {}; P.forEach(q => q.k[0] && (cnt[q.k[0]] = (cnt[q.k[0]] || 0) + 1));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => x[0]);
    const picked = top.flatMap(k => shuffle(P.filter(q => q.k[0] === k)).slice(0, 2)).concat(shuffle(deltaPool()).slice(0, 6));
    return shuffle(picked.filter((q, i, a) => a.findIndex(x => x.id === q.id) === i));
  }
  const now = Date.now(), fc = new Set(focusConcepts().filter(c => !c.focus.includes('all')).map(c => c.id));
  const due = shuffle(P.filter(q => state.items[q.id]?.box > 0 && state.items[q.id].due <= now)).sort((a, b) => retrievability(a.id, now) - retrievability(b.id, now)); // הכי נשכח קודם
  const weakSet = new Set(conceptWeakness().slice(0, 4).map(x => x[0]));
  const score = q => (q.k.some(k => fc.has(k)) ? 2 : 0) + (q.k.some(k => weakSet.has(k)) ? 1.5 : 0) + Math.random();
  const fresh = P.filter(q => !state.items[q.id]?.seen).map(q => [score(q), q]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const rest = shuffle(P.filter(q => state.items[q.id]?.seen && !(state.items[q.id].due <= now)));
  const out = [], used = new Set();
  const take = arr => { for (const q of arr) { if (out.length >= n) break; if (!used.has(q.id)) { used.add(q.id); out.push(q); } } };
  // כל החזרות שהגיע זמנן קודם (עד גודל הסשן) – כמו שמסך הבית מבטיח – ואז שאלות חדשות
  take(due); take(fresh); take(rest);
  for (let i = 1; i < out.length; i++) if (out[i].t === out[i - 1].t) { const j = out.findIndex((q, k) => k > i && q.t !== out[i - 1].t); if (j > 0) [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
function conceptWeakness() {
  const agg = {};
  for (const q of pool()) { const it = state.items[q.id]; if (!it?.seen) continue; for (const k of q.k) { const a = agg[k] ||= [0, 0]; a[0] += it.bad; a[1] += it.seen; } }
  // [כלל, שיעור טעויות מוחלק (למיון), ניסיונות, טעויות בפועל]
  return Object.entries(agg).map(([k, [b, s]]) => [k, (b + 0.5) / (s + 1), s, b]).filter(x => x[2] >= 1).sort((a, b) => b[1] - a[1]);
}

// ---------------------------------------------------------------- practice
function practice(filter) {
  let write = !!state.settings.writeMode;
  if (filter === 'write' || filter?.startsWith('write:')) { write = true; filter = filter === 'write' ? undefined : filter.slice(6); }
  // "*N" בסוף: סשן קצר של N שאלות (למשל "5 שאלות ראשונות" מההתקדמות שלך)
  let size; const cut = /^(.+)\*(\d{1,2})$/.exec(filter || ''); if (cut) { filter = cut[1]; size = Math.max(1, Math.min(30, +cut[2])); }
  const qs = buildSession(filter, size);
  if (!qs.length) {
    view(`<h1>אין כאן שאלות כרגע</h1><p class="lede">${filter === 'mistakes' ? 'עוד לא טעית באף שאלה – אין מה לתקן.' : 'אין שאלות שמתאימות לבחירה הזו במאגר של הרישיון שלך.'}</p><a class="btn" href="#practice">${ic('target')} לתרגול החכם</a>`);
    return;
  }
  // בדיקת הפתיחה נחשבת "בוצעה" רק אחרי תשובה ראשונה: כניסה ויציאה בלי לענות לא משנות את "המבחן הבא" בבית
  const onAnswer = filter === 'diag' ? () => { if (state.plan?.diag) return; state.plan = state.plan || {}; state.plan.diag = Date.now(); save(); } : null;
  runSession(qs, { mode: 'practice', write, title: (write ? 'כתיבה חופשית · ' : '') + filterTitle(filter), ret: { href: '#practice' + (filter && filter !== 'diag' ? '/' + filter : ''), label: 'חזרה לתרגול' }, ...(onAnswer ? { onAnswer } : {}) });
}
function filterTitle(f) {
  if (!f) return 'תרגול חכם';
  if (f.startsWith('topic:')) return own(TOPICS, f.slice(6))?.title || 'תרגול';
  if (f.startsWith('concept:')) return own(C, f.slice(8))?.title || 'כלל';
  if (f === 'mistakes') return 'שאלות שטעיתי בהן';
  if (f === 'delta') return 'מה שייחודי לרישיון שלך';
  if (f === 'diag') return 'בדיקת פתיחה';
  if (f.startsWith('walk:')) return own(C, f.slice(5))?.title || 'שאלות כלליות';
  return 'תרגול';
}

function runSession(qs, opt) {
  const res = []; let i = 0;
  flowRet = opt.ret || null; // "נסה בכלי" מתוך המשוב חוזר לכאן
  // המונה סופר רק את שאלות הסשן המקוריות (X/15). שאלות העברה שנוספו אחרי טעות מוצגות בנפרד: "+1 חזרה"
  const N0 = qs.length;
  sfx('start'); startFocusTimer();
  setCleanup(() => { stopFocusTimer(); document.onkeydown = null; });
  const next = () => {
    if (i >= qs.length) { stopFocusTimer(); document.onkeydown = null; return opt.onEnd ? opt.onEnd(res) : summary(res, opt); }
    const q = qs[i], b0 = opt.base || 0; // base: שאלות שכבר נענו בחלק הזה (המשך אחרי הפסקה)
    const extra = qs.length - N0, pos = qs.slice(0, i + 1).filter(x => !x._transfer).length, done = qs.slice(0, i).filter(x => !x._transfer).length;
    const m = view(`<div class="sbar"><a href="${opt.back || '#home'}" class="x" aria-label="יציאה מהסשן">${ic('x')}</a><span class="title">${esc(opt.title)}</span>${extra ? `<span class="rep-tag">+${extra} ${extra === 1 ? 'חזרה' : 'חזרות'}</span>` : ''}<button class="x sb-qs" type="button" data-qs aria-haspopup="dialog" aria-label="הגדרות מהירות">${ic('settings')}</button><span class="count"><bdi>${b0 + Math.max(1, pos)}/${b0 + N0}</bdi></span>
      <span class="track"><i style="width:${pct((b0 + done) / (b0 + N0))}"></i></span></div><div id="qbox"></div>`, false, false);
    // כל תשובה נשמרת מיד; היציאה רק מאשרת את זה
    m.querySelector('.sbar .x').addEventListener('click', () => toast('ההתקדמות נשמרה', 'info', 2200));
    const rs = i === 0 && opt.restore?.id === q.id ? opt.restore : null;
    ask(m.querySelector('#qbox'), q, { mode: opt.mode, write: opt.write, pos: i, isTransfer: q._transfer, restore: rs,
      // התשובה נרשמת ברגע המענה; אם יוצאים מהמשוב לכלי ("נסה בכלי"), החזרה מציגה את אותו משוב (setPend)
      onFinish: r => { opt.onAnswer?.(r); if (opt.ret && opt.pend) setPend({ href: opt.ret.href, ctx: opt.pend, id: q.id, tr: !!q._transfer, chosen: r.chosen, conf: r.conf ?? null, order: r.order }); },
      onDone: r => {
      clearPend();
      res.push(r);
      // בדיקת העברה: שאלה אחרת על אותו כלל, 3 שאלות בהמשך – שליפה, לא העתקה
      if (!r.ok && !q._transfer && !opt.noTransfer) { const sib = siblingOf(q, qs); if (sib) qs.splice(Math.min(qs.length, i + 4), 0, { ...sib, _transfer: true }); }
      i++; next();
    } });
  };
  next();
}
function siblingOf(q, avoid) {
  const ids = new Set(avoid.map(x => x.id));
  return shuffle(pool().filter(x => x.id !== q.id && !ids.has(x.id) && x.k.some(k => q.k.includes(k))))[0];
}

// ---------------------------------------------------------------- question widget
// restore: { chosen, conf, order } – שאלה שכבר נענתה (חזרה מכלי): מציגים את אותו משוב באותו סדר אפשרויות, בלי לרשום שוב
// onFinish(r): נקרא ברגע המענה (לפני "המשך") – כך התשובה נרשמת גם אם יוצאים מהמשוב לכלי
// notes: הערות מתחת לתמונה במבחן – 'show' / 'first' (עם שורת הסבר) / 'hide'. בתרגול ובתחנות תמיד מוצגות
function ask(el, q, { mode, onDone, onFinish, isTransfer, preset, pos, track, write, audio, guardMs = 0, restore, notes }) {
  const exam = mode === 'exam';
  notes = exam && notes ? notes : 'show';
  if (exam || !validRestore(restore)) restore = null;
  const order = restore ? restore.order.slice() : shuffle([0, 1, 2, 3]);
  write = !!write && !exam && !restore;
  const think = (state.settings.thinkFirst || write) && !exam && !restore;
  const askConf = state.settings.confidence && !exam;
  prefetchLogic(q.id); // ההיגיון לשאלה ייטען ברקע עד שתענה
  window.scrollTo(0, 0); // כל שאלה חדשה מתחילה מלמעלה (אחרת השאלה נשארת מתחת לכותרת)
  el.innerHTML = `<article class="q" data-read-scope>
    ${isTransfer ? `<div class="tag">${ic('refresh-cw')} בדיקת העברה: אותו כלל, שאלה אחרת</div>` : ''}
    <div class="meta"><span>${topicSg(q.t)} ${TOPICS[q.t].title}</span><span class="num ${exam ? 'vh' : ''}">שאלה ${q.n} במאגר</span>${!audio ? sayBtn('הקראת השאלה והתשובות', { target: '.qt, .ans', bcls: 'ttsb' }) : ''}${exam ? '' : reportLink(q)}</div>
    <h2 class="qt" id="qt-${q.id}">${annotate(esc(q.q))}</h2>
    ${q.img ? `<img class="qimg" src="${q.img}" alt="תמונה לשאלה ${q.n}" loading="eager" decoding="async">${imgRoleHTML(q, notes)}` : ''}
    ${write ? `<div class="think write"><p>${ic('pencil-line')}<span><b>כתוב את התשובה במילים שלך.</b> משפט קצר מספיק. חשוב לדייק בפרטים שמכריעים: מספרים, ו"מותר" מול "אסור".</span></p>
      <textarea id="wtxt" rows="3" placeholder="התשובה שלי…" aria-label="התשובה שלך"></textarea>
      <div class="duo"><button class="btn" id="wcheck">${ic('check')} בדוק</button><button class="btn ghost" id="reveal">${ic('eye')} הצג אפשרויות</button></div></div>`
    : think ? `<div class="think"><p>${ic('brain')}<span><b>חשוב קודם.</b> מה התשובה לדעתך, ולמה? רק אחר כך פתח את האפשרויות. לנסות להיזכר לבד מחזק את הזיכרון.</span></p><button class="btn wide" id="reveal">${ic('eye')} חשבתי, הצג תשובות</button></div>` : ''}
    ${audio ? `<div class="audiobar" role="group" aria-label="הקראה"><button class="btn sm" type="button" id="again">${ic('repeat')} הקרא שוב</button><button class="btn sm ghost" type="button" id="hush" aria-label="עצירת ההקראה">${ic('square-stop')} עצור</button>${tuneBtn()}<span class="astat" aria-live="polite"></span></div>` : ''}
    ${askConf ? `<div class="cchips ${think ? 'hidden' : ''}" role="group" aria-label="ביטחון בתשובה, לא חובה"><span>${ic('gauge')} לפני שעונים, אם רוצים:</span><button type="button" data-c="0" aria-pressed="false">${ic('dices')}ניחשתי</button><button type="button" data-c="2" aria-pressed="false">${ic('shield-check')}בטוח</button></div>` : ''}
    <ol class="ans ${think ? 'hidden' : ''} ${audio ? 'audio' : ''}" aria-labelledby="qt-${q.id}">${order.map((k, j) => `<li><button data-k="${k}"><span class="l" data-read-text="אפשרות ${'אבגד'[j]}.">${'אבגד'[j]}</span><span>${esc(q.a[k])}</span><span class="mk"></span></button>${audio ? `<button class="say" type="button" data-say="${j}" aria-label="הקראת אפשרות ${'אבגד'[j]}">${ic('volume-2')}</button>` : ''}</li>`).join('')}</ol>
    <div class="fb" aria-live="polite" data-read-scope></div></article>`;
  // תפקיד התמונה עוד לא נטען (פעם ראשונה): מוסיפים את ההערה כשהקובץ מגיע, אם השאלה עדיין על המסך
  if (q.img && notes !== 'hide' && !el.querySelector('.imgrole')) prefetchImgRoles().then(() => { const im = el.querySelector('.qimg'); if (im && el.isConnected && el.querySelector(`#qt-${CSS.escape(q.id)}`) && !el.querySelector('.imgrole')) im.insertAdjacentHTML('afterend', imgRoleHTML(q, notes)); });
  // תמונה שלא נטענה: מציגים הודעה, והתשובה לא תיספר (בלי התמונה השאלה לא הוגנת)
  let imgBad = false;
  const img = el.querySelector('.qimg');
  if (img) {
    const bad = () => { if (imgBad) return; imgBad = true; brokenImg.add(q.id); img.classList.add('broken'); img.insertAdjacentHTML('afterend', `<p class="hint imgfail">${ic('triangle-alert')} התמונה לשאלה לא נטענה (בדוק חיבור לרשת). התשובה לשאלה הזו לא תיספר בתרגול.</p>`); };
    img.onerror = bad; img.onload = () => brokenImg.delete(q.id);
    if (img.complete && !img.naturalWidth) bad();
  }
  // ביטחון: מסמנים (לא חובה) לפני הבחירה, כך שתשובה = נגיעה אחת. ברירת מחדל: 1 (די בטוח). 0 ניחשתי, 2 בטוח
  const ansEl = el.querySelector('.ans'), confEl = el.querySelector('.cchips');
  let confSel = 1;
  const setConf = c => { confSel = confSel === c ? 1 : c; confEl?.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.c === confSel))); };
  // הקראה (say.js): את השאלה, ואם האפשרויות כבר גלויות – גם אותן. אוטומטית לפי ההגדרות
  const ttsb = el.querySelector('.meta [data-rdb]');
  const autoRd = sel => setTimeout(() => { if (el.isConnected) autoSay(ttsb, sel); }, 250);
  if (ttsb && state.settings.autoRead) autoRd();
  else if (ttsb && state.settings.readOpts && !think) autoRd('.ans');
  // מבחן בשמע: השאלה ואז כל אפשרות בתורה, עם הדגשת האפשרות המוקראת; כפתור הקראה לכל אפשרות
  if (audio) {
    const lis = [...ansEl.children], astat = el.querySelector('.astat');
    const mark = j => { lis.forEach((li, x) => li.classList.toggle('reading', x === j)); astat.textContent = j == null ? '' : j < 0 ? 'מקריא את השאלה…' : `מקריא אפשרות ${'אבגד'[j]}`; };
    const optText = j => `אפשרות ${'אבגד'[j]}. ${q.a[order[j]]}`;
    const readOpt = (j, chain) => { mark(j); speak(optText(j), { onend: () => chain && j < 3 ? readOpt(j + 1, true) : mark(null) }); };
    const readAll = () => { mark(-1); speak(q.q, { onend: () => readOpt(0, true) }); };
    el.querySelector('#again').onclick = () => { sfx('tap'); readAll(); };
    el.querySelector('#hush').onclick = () => { stopSpeech(); mark(null); };
    ansEl.querySelectorAll('.say').forEach(b => b.onclick = () => readOpt(+b.dataset.say, false));
    if (preset == null) setTimeout(() => { if (el.isConnected) readAll(); }, 300);
  }
  // מדידה: מתי האפשרויות הוצגו, אילו בחירות נעשו ומתי – לניתוח דפוסי חשיבה
  const tStart = performance.now(); let tShown = think ? null : tStart; const picks = [];
  const delay = !exam && !restore && state.settings.readDelay ? 3000 : 0;
  const gate = () => {
    if (!delay) return;
    ansEl.classList.add('gated'); ansEl.insertAdjacentHTML('beforebegin', `<div class="delaybar" aria-hidden="true"><i style="animation-duration:${delay}ms"></i></div><p class="hint delaytxt">קרא את השאלה עד הסוף. התשובות נפתחות בעוד רגע.</p>`);
    setTimeout(() => { ansEl.classList.remove('gated'); el.querySelector('.delaybar')?.remove(); el.querySelector('.delaytxt')?.remove(); }, delay);
  };
  if (!think) gate();
  const reveal = () => { const t = el.querySelector('.think'); if (t) { t.remove(); ansEl.classList.remove('hidden'); confEl?.classList.remove('hidden'); tShown = performance.now(); sfx('tap'); gate(); if (ttsb && state.settings.readOpts) autoRd('.ans'); } };
  el.querySelector('#reveal')?.addEventListener('click', reveal);
  let wr = null;
  el.querySelector('#wcheck')?.addEventListener('click', () => {
    const text = el.querySelector('#wtxt').value;
    const g = gradeFreeText(text, q);
    if (g.level === 'empty') { toast('כתוב לפחות כמה מילים, או לחץ "הצג אפשרויות".', 'warn'); return; }
    wr = { ...g, text };
    reveal();
    if (g.level === 'unclear') {
      ansEl.insertAdjacentHTML('beforebegin', `<div class="verdict warn">${ic('circle-help')}<div>לא הצלחתי להתאים בבטחה את מה שכתבת לאחת האפשרויות.<br><span>בחר את האפשרות שהכי קרובה למה שהתכוונת.</span></div></div>`);
      return;
    }
    if (delay) { ansEl.classList.remove('gated'); el.querySelector('.delaybar')?.remove(); el.querySelector('.delaytxt')?.remove(); }
    chosen = g.best; picks.push({ k: chosen, t: performance.now() });
    ansEl.querySelectorAll('button').forEach(x => x.classList.toggle('sel', +x.dataset.k === chosen));
    finish(g.level === 'quote' ? 2 : 1);
  });
  let chosen = preset ?? null, finished = false;
  if (chosen != null) ansEl.querySelectorAll('button[data-k]').forEach(b => b.classList.toggle('sel', +b.dataset.k === chosen));
  const pick = b => {
    if (finished || !b || ansEl.classList.contains('gated')) return;
    // אחרי מעבר אוטומטי לשאלה הבאה: נגיעה כפולה לא תענה גם על השאלה החדשה
    if (guardMs && performance.now() - tStart < guardMs) return;
    chosen = +b.dataset.k; picks.push({ k: chosen, t: performance.now() });
    track?.(chosen); ansEl.querySelectorAll('button[data-k]').forEach(x => x.classList.toggle('sel', x === b));
    finish(askConf ? confSel : null);
  };
  ansEl.addEventListener('click', e => pick(e.target.closest('button[data-k]')));
  confEl?.addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b && !finished && !ansEl.classList.contains('locked')) { setConf(+b.dataset.c); sfx('tap'); } });
  // מקלדת: 1-4 (או א-ד) בחירה, Q ניחשתי / E בטוח (לפני הבחירה), רווח – הצג תשובות,
  // Enter – המשך, רק כשהפוקוס לא על כפתור/קישור אחר (Tab ל"להעמיק" + Enter פותח אותו, לא מדלג לשאלה הבאה)
  document.onkeydown = e => {
    if (e.target.closest?.('textarea,input,select')) return;
    if (e.key === ' ' && el.querySelector('#reveal')) { e.preventDefault(); reveal(); return; }
    const ki = keyIndex(e.key);
    if (ki >= 0 && !ansEl.classList.contains('hidden')) pick(ansEl.querySelectorAll('button[data-k]')[ki]);
    if (audio && e.key.toLowerCase() === 'r') el.querySelector('#again')?.click();
    if (confEl && !confEl.classList.contains('hidden') && 'qe'.includes(e.key.toLowerCase()) && e.key.length === 1) confEl.querySelector(`button[data-c="${e.key.toLowerCase() === 'q' ? 0 : 2}"]`)?.click();
    if (e.key === 'Enter' && focusFree()) { const nx = el.querySelector('#nextq'); if (nx) { e.preventDefault(); nx.click(); } }
  };
  function finish(conf) {
    if (finished) return;
    finished = !exam;
    confEl?.classList.add('locked');
    const ok = chosen === q.c;
    if (exam) { sfx('tap'); return onDone({ q, ok, chosen, conf }); }
    const counted = !imgBad;
    if (counted) { record(q, ok, conf); markStudied(); }
    const ks = picks.map(p => p.k);
    if (counted) logAttempt({ id: q.id, topic: q.t, mode: 'practice', ok, conf: conf ?? -1, pos: pos ?? null,
      first: picks.length ? Math.round(picks[0].t - (tShown ?? tStart)) : 0, total: Math.round(performance.now() - (tShown ?? tStart)),
      changes: ks.filter((k, j) => j && k !== ks[j - 1]).length, r2w: ks.includes(q.c) && !ok, w2r: ks[0] !== q.c && ok,
      len: q.q.length + q.a.join('').length, img: !!q.img, t: Date.now() });
    sfx(ok ? (conf === 0 ? 'guess' : 'ok') : 'bad');
    onFinish?.({ q, ok, chosen, conf, order });
    feedback(conf, ok, counted, false);
  }
  // המשוב: סימון האפשרויות (✓/✗ נכנסים ל-DOM רק עכשיו – לא לפני המענה) והסבר. again: חזרה מכלי – בלי רישום טעויות חשיבה שוב
  function feedback(conf, ok, counted, again) {
    ansEl.classList.add('locked');
    ansEl.querySelectorAll('button[data-k]').forEach(b => { const k = +b.dataset.k; b.querySelector('.mk').innerHTML = ic(k === q.c ? 'check' : 'x'); if (k === q.c) b.classList.add('right'); else if (k === chosen) b.classList.add('wrong'); });
    const fb = el.querySelector('.fb');
    let sent = false;
    const show = () => {
      if (!el.isConnected) return;
      fb.innerHTML = FB_SAY() + (counted ? '' : `<p class="hint imgfail">${ic('triangle-alert')} התמונה לא נטענה, ולכן התשובה לא נספרה.</p>`) + writeVerdict(q, wr) + feedbackHTML(q, chosen, conf, ok, false, !counted || again);
      fb.scrollIntoView({ behavior: again ? 'auto' : 'smooth', block: 'start' });
      if (state.settings.readFb && !again) setTimeout(() => { if (fb.isConnected) autoSay(fb.querySelector('[data-rdb]')); }, 350);
      // פעם אחת בלבד (Enter + לחיצה, או הקשה כפולה, לא מדלגים על שאלה)
      el.querySelector('#nextq').onclick = () => { if (sent) return; sent = true; onDone({ q, ok, chosen, conf, why: el.querySelector('#selfx')?.value }); };
    };
    // ההיגיון לשאלה עוד לא נטען: מחכים לו עד 1.5 שניות, ורק אז מציגים משוב (פעם אחת – בלי רישום כפול של טעויות)
    if (logicFor(q.id)) return show();
    fb.innerHTML = `<p class="hint fbwait">${ic('clock')} טוען הסבר…</p>`;
    withLogic(q.id).then(show);
  }
  if (restore) {
    chosen = restore.chosen; finished = true; confEl?.classList.add('locked');
    ansEl.querySelectorAll('button[data-k]').forEach(b => b.classList.toggle('sel', +b.dataset.k === chosen));
    feedback(restore.conf, chosen === q.c, true, true);
  }
}
const validRestore = r => !!r && Number.isInteger(r.chosen) && r.chosen >= 0 && r.chosen <= 3 && Array.isArray(r.order) && r.order.length === 4 && [0, 1, 2, 3].every(k => r.order.includes(k)) && (r.conf == null || [0, 1, 2].includes(r.conf));
// מקש → אפשרות: 1-4 או א-ד (מקלדת עברית)
const keyIndex = k => { const i = '1234'.indexOf(k), j = 'אבגד'.indexOf(k); return k && k.length === 1 ? (i >= 0 ? i : j) : -1; };
// Enter "חופשי": הפוקוס על הגוף/main או על כפתור ההמשך עצמו (שם הדפדפן מפעיל אותו בעצמו – לא מפעילים פעמיים)
const focusFree = () => { const a = document.activeElement; return !a || a === document.body || a.id === 'main' || a.tagName === 'ARTICLE'; };

// "דווח על בעיה בשאלה": מייל מוכן עם מספר השאלה, המזהה, הנוסח והרישיון. בלי סימון התשובה הנכונה (הקישור קיים גם במבחן)
const REPORT_TO = 'theory.app.feedback@gmail.com'; // כתובת ייעודית למשוב ולדיווחים (לא הכתובת הפרטית)
const reportLink = q => `<a class="qrep" href="${reportHref(q)}">${ic('flag')}<span>דווח על בעיה בשאלה</span></a>`;
// הערה עדינה מתחת לתמונה (data/imgrole.json): "רקע" – התמונה רק ממחישה; "מרכזית" – התשובה בתמונה. גם במבחן: אותן תמונות במבחן הרשמי
// במבחן האמיתי אין הערות: ההגדרה "הערות מתחת לתמונות" קובעת אם מוצגות במבחן (examNotes)
function imgRoleHTML(q, notes = 'show') {
  const r = notes !== 'hide' && q.img && imgRoleFor(q.id); if (!r) return '';
  const x = notes === 'first' ? '<small class="imgrole-x">ההערות יופיעו רק במבחנים הראשונים – במבחן האמיתי אין אותן</small>' : '';
  return r.r === 'central' ? `<p class="imgrole central">${ic('eye')}<span>התשובה בתמונה – הסתכל היטב${x}</span></p>`
    : `<p class="imgrole">${ic('info')}<span>${esc(r.note || 'התמונה רק ממחישה את המצב – ענה לפי השאלה')}${x}</span></p>`;
}
// אוטומטי: ההערות מוצגות רק ב-3 המבחנים המלאים הראשונים של הלומד; מהרביעי – כמו במבחן האמיתי
const NOTES_FREE_EXAMS = 3;
function examNotes() {
  const m = state.settings.imgNotes || 'auto';
  return m === 'always' ? 'show' : m === 'practice' ? 'hide' : state.exams.length < NOTES_FREE_EXAMS ? 'first' : 'hide';
}
function reportHref(q) {
  const body = [`מספר שאלה במאגר: ${q.n}`, `מזהה: ${q.id}`, `רישיון: ${lic()?.name || ''} (${state.license || ''})`, q.img ? `תמונה: ${q.img}` : '', '',
    `השאלה: ${q.q}`, ...q.a.map((x, k) => `${'אבגד'[k]}. ${x}`), '', 'מה הבעיה?', ''].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
  return `mailto:${REPORT_TO}?subject=${encodeURIComponent(`בעיה בשאלה ${q.n}`)}&body=${encodeURIComponent(body)}`;
}
// ממתין לקובץ ההיגיון של השאלה, לכל היותר ms
const withLogic = (id, ms = 1500) => logicFor(id) ? Promise.resolve() : Promise.race([Promise.resolve(prefetchLogic(id)).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
function writeVerdict(q, wr) {
  if (!wr || wr.level === 'unclear') return '';
  const mine = `<div class="cmp-row" data-read-skip><small>מה שכתבת</small>${esc(wr.text)}</div>`;
  if (wr.level === 'quote') return `<section class="block">${mine}<p class="good"><b>כמעט מילה במילה כמו התשובה הרשמית.</b></p></section>`;
  if (wr.level === 'idea') return `<section class="block">${mine}<p class="good"><b>הרעיון נכון.</b> השווה לניסוח הרשמי, ובדוק שלא חסר פרט:</p><div class="cmp-row ok"><small>הניסוח הרשמי</small>${esc(q.a[q.c])}</div></section>`;
  return `<section class="block">${mine}<p><b>מה שכתבת קרוב לאפשרות הזו, והיא שגויה:</b></p><div class="cmp-row bad"><small>האפשרות הקרובה</small>${esc(q.a[wr.best])}</div><p class="hint">אם התכוונת למשהו אחר, השווה לתשובה הנכונה למטה. ההתאמה נעשית לפי מילים ומספרים, לא לפי כוונה.</p></section>`;
}

function conceptCard(c, open = true, isStatic = false, say = true) {
  // "(תקנה 36(ה))" נשאר יחידה אחת: בלי שבירת שורה אחרי הסוגר הפותח (אחרת "(" נשאר לבד בסוף השורה)
  const reg = h => h.replace(/\((תקנה [^()]{1,12}(?:\([^()]{1,3}\))?)\)/g, '<span class="nobr">($1)</span>');
  const P = PRINCIPLES[c.principle], used = new Set(), A = t => annotate(reg(esc(t)), used);
  const deep = DEEP[c.id];
  const body = `${say ? sayBtn('הקראת הכלל וההסבר') : ''}<p class="rule">${A(c.rule)}</p>
    <div class="facet">${ic('circle-help')}<span><b>למה?</b> ${A(c.why)}</span></div>
    ${c.physics ? `<div class="facet">${ic('gauge')}<span><b>הפיזיקה:</b> ${A(c.physics)}</span></div>` : ''}
    ${c.model ? `<div class="facet">${ic('lightbulb')}<span><b>מודל חשיבה:</b> ${A(c.model)}</span></div>` : ''}
    ${c.trap ? `<div class="facet trap">${ic('triangle-alert')}<span><b>מלכודת:</b> ${A(c.trap)}</span></div>` : ''}
    <div class="facet">${ic(PRINC_IC[c.principle])}<span><b>הרעיון הגדול: ${P.title}.</b> ${esc(P.text)}</span></div>
    ${deep && isStatic ? `<details class="deep"><summary>${ic('lightbulb')}<span><b>הסבר מעמיק</b><small>למי שרוצה להבין עד הסוף, צעד אחר צעד</small></span>${ic('chevron-left', 'chev')}</summary>${deep.map(p => `<p>${A(p)}</p>`).join('')}</details>` : ''}
    <p class="hint termhint">מילה עם קו מנוקד: לחץ עליה להסבר.</p>
    <div class="row">${c.sim ? `<a class="btn sm" href="#sim/${c.sim}" data-tool="sim:${c.sim}" data-ret="${esc(hereRet().href)}" data-retl="${esc(hereRet().label)}">${ic(SIM_IC[c.sim] || 'flask-conical')} המחשה</a>` : ''}${isStatic ? '' : `<button class="btn sm ghost" type="button" data-rulesheet="${c.id}">${ic('book-open')} הכלל המלא${deep ? ' והסבר מעמיק' : ''}</button>`}</div>`;
  if (isStatic) return `<div class="concept static" data-read>${body}</div>`;
  return `<details class="concept" data-read ${open ? 'open' : ''}><summary>${topicSg(c.topic)}<span>${esc(c.title)}</span>${ic('chevron-left', 'chev')}</summary>${body}</details>`;
}

// ---------------------------------------------------------------- ההיגיון שמאחורי כל מסיח
// מספרים בתשובה (3,500 → 3500). מספר שלא מופיע בתשובה הנכונה ושייך לכלל מוכר – מסביר מאיפה הבלבול.
const numsIn = t => (String(t).replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(?:\.\d+)?/g) || []);
function numberFact(n, text) {
  const f = NUMBER_FACTS[n] || (n.includes('.') ? NUMBER_FACTS[(+n).toFixed(2)] : null);
  if (!f) return null;
  // רק כשההקשר מתאים: משקל בק"ג, מידה עשרונית במטרים, או מרחקים ברכב כבד
  const kg = +n >= 3500 && /ק["״]ג|קילוגרם|טון/.test(text);
  const dim = n.includes('.') && /מ['׳]|מטר/.test(text);
  const heavy = isHeavy() && ['210', '400', '150'].includes(n);
  return kg || dim || heavy ? f : null;
}
function numberLure(q, k) {
  const right = new Set(numsIn(q.a[q.c])), inQ = new Set(numsIn(q.q));
  for (const n of numsIn(q.a[k])) { if (right.has(n) || inQ.has(n)) continue; const f = numberFact(n, q.a[k]); if (f) return { n, f }; }
  return null;
}
// למה מסיח k מפתה ולמה הוא שגוי. סדר עדיפויות: הסבר ידני ← בלבול מספרי מוכר ← אבחון אוטומטי ← השוואת מילים
function optionWhy(q, k) {
  // ההיגיון שנכתב לשאלה הזו (כל המאגר) קודם לכל ניתוח אוטומטי
  const G = logicFor(q.id)?.d?.[k];
  if (G) return { lure: G[0], flaw: G[1], src: 'logic' };
  const L = LURES[q.n]?.[k];
  if (L) return { lure: L[0], flaw: L[1], src: 'hand' };
  const nl = numberLure(q, k);
  if (nl) return { lure: `המספר ${Number(nl.n).toLocaleString('he-IL')} באמת קיים בחוק – וזה בדיוק מה שהופך אותו למפתה.`, flaw: `אבל הוא שייך לכלל אחר: ${nl.f}`, src: 'num' };
  const d = diagnose(q.q, q.a[k], q.a[q.c])[0];
  // ניסוח האבחון נכתב למי שבחר; ברשימת האפשרויות מנסחים בגוף שלישי
  const third = t => t.replace(/התשובה שבחרת/g, 'התשובה הזו').replace(/^בחרת את /, 'זו ').replace(/^בחרת /, 'זו ').replace(/ שבחרת/g, '');
  if (d && d.type !== 'concept') return { lure: d.title, flaw: third(d.text), src: 'dx' };
  // ניתוח מבני מול התשובה הנכונה: מה נוסף, מה חסר, ומה הועתק מהשאלה
  const W = t => String(t).replace(/[.,:;()"״'׳?!–-]/g, ' ').split(/\s+/).filter(w => w.length > 1);
  const STOP = new Set(['של', 'את', 'על', 'עם', 'או', 'גם', 'כל', 'לא', 'הוא', 'היא', 'זה', 'יש', 'אין', 'אם', 'כי', 'רק', 'בו', 'לו', 'אשר', 'כאשר', 'בין', 'אל', 'מן', 'עד', 'הם', 'יותר', 'פחות']);
  const content = t => W(t).filter(w => !STOP.has(w));
  const opt = content(q.a[k]), cor = content(q.a[q.c]), qs = new Set(content(q.q)), cs = new Set(cor), os = new Set(opt);
  const extra = opt.filter(w => !cs.has(w)), missing = cor.filter(w => !os.has(w));
  const shared = opt.length - extra.length, short = arr => arr.slice(0, 5).join(' ');
  if (/כל התשובות|כל האמור|אף אחת|אף תשובה/.test(q.a[k])) return { lure: 'תשובה "כוללת" מרגישה בטוחה כשכמה אפשרויות נשמעות נכונות.', flaw: `רק אפשרות אחת עומדת בכל התנאים: "${q.a[q.c]}".`, src: 'auto' };
  if (/משרד|שוטר|רשות|מורשה|אישור|היתר|בוחן|פקח/.test(q.a[k]) && !/משרד|שוטר|רשות|מורשה|אישור|היתר|בוחן|פקח/.test(q.a[q.c]))
    return { lure: 'אישור של גורם רשמי נשמע כמו פתרון שמכסה הכול.', flaw: `השאלה בודקת מה הכלל עצמו קובע, לא מי יכול לאשר חריגה ממנו. הנכון: "${q.a[q.c]}".`, src: 'auto' };
  if (opt.length >= 3 && cor.length >= 2 && shared / opt.length >= 0.6 && extra.length && extra.length <= 6)
    return { lure: 'רוב המילים זהות לתשובה הנכונה, ולכן העין "מאשרת" אותה.', flaw: `ההבדל הוא ב"${short(extra)}"${missing.length && missing.length <= 6 ? ` במקום "${short(missing)}"` : ''}. זה בדיוק הפרט שהשאלה בודקת.`, src: 'diff' };
  if (opt.length >= 2 && !extra.length && missing.length)
    return { lure: 'כל מה שכתוב בה נכון, ולכן היא נראית בטוחה.', flaw: `אבל היא חלקית: חסר "${short(missing)}". תשובה חלקית נחשבת שגויה.`, src: 'auto' };
  if (/תמיד|לעולם|בכל מקרה|בכל מצב|בשום מקרה|אסור בהחלט/.test(q.a[k]) && !/תמיד|לעולם|בכל מקרה|בכל מצב|בשום מקרה/.test(q.a[q.c]))
    return { lure: 'ניסוח מוחלט נשמע זהיר ובטוח.', flaw: `החוק כמעט תמיד תלוי בנסיבות. כאן הנכון: "${q.a[q.c]}".`, src: 'auto' };
  // ברירת מחדל: אמירה כנה ולא ממציאה – מה כן נכון, ולמה
  return { lure: null, flaw: missing.length && missing.length <= 8 ? `התשובה הזו לא כוללת את מה שקובע כאן: "${short(missing)}".` : 'היא עוסקת בדבר אחר ממה שהשאלה בודקת. השווה לתשובה הנכונה למעלה.', src: 'base' };
}
function optionsHTML(q, chosen) {
  const others = [0, 1, 2, 3].filter(k => k !== q.c);
  const rows = others.map(k => { const w = optionWhy(q, k); return `<li class="opt-why ${k === chosen ? 'mine' : ''}"><div class="opt-a">${ic('x')}<span>${esc(q.a[k])}${k === chosen ? '<em>הבחירה שלך</em>' : ''}</span></div>
    ${w.lure ? `<p><b>למה זה מפתה:</b> ${esc(w.lure)}</p><p><b>למה זה שגוי:</b> ${esc(w.flaw)}</p>` : `<p><b>ההבדל:</b> ${esc(w.flaw)}</p>`}</li>`; }).join('');
  return `<ol class="opt-list"><li class="opt-why right"><div class="opt-a">${ic('check')}<span>${esc(q.a[q.c])}</span></div>${logicFor(q.id)?.right ? `<p><b>למה זה נכון:</b> ${esc(logicFor(q.id).right)}</p>` : q.k[0] && C[q.k[0]] ? `<p><b>למה זה נכון:</b> ${esc(C[q.k[0]].rule)}</p>` : ''}</li>${rows}</ol>`;
}

// "הקרא את ההסבר": תוצאה ← הכלל לזכור ← למה פיתה ← הסברים ← כל אפשרות (לפי סדר הסלקטורים, בתוך המשוב)
const FB_SAY = () => sayBtn('הקרא את ההסבר', { text: true, cls: 'rdbar', target: '.imgfail, .verdict, .keyrule, .lure, .block, .concept, .opts' });
// הכלל שצריך לזכור – לא הפרט. מופיע בראש המשוב בכל מצב
function ruleHTML(q) {
  const G = logicFor(q.id);
  if (!G) return '';
  return `<section class="block keyrule"><h3>${ic('lightbulb')} הכלל לזכור</h3><p class="rule">${esc(G.rule)}</p>${G.c === 'l' ? '<p class="hint">ההסבר כאן מנוסח בזהירות: הרציונל של התשובה הרשמית פחות ודאי. התשובה עצמה היא של המאגר הרשמי.</p>' : ''}</section>`;
}
function feedbackHTML(q, chosen, conf, ok, forReview = false, noRecord = false) {
  const cs = q.k.map(k => C[k]).filter(Boolean);
  const G = logicFor(q.id), keyRule = ruleHTML(q);
  // שכבות הבצל: 1 גלוי (תשובה + הכלל לזכור) · 2 "להעמיק" (כל אפשרות) · 3 הכלל המלא (חלון) · 4 נסה בכלי (עם פס חזרה)
  const concepts = cs.length ? '' : `<div class="block"><div class="facet">${ic('lightbulb')}<span>${GENERIC[q.t]}</span></div></div>`;
  const lay = layersHTML(q, forReview);
  const next = forReview ? '' : `<button class="btn wide" id="nextq" style="min-height:52px;margin-top:6px">המשך ${ic('chevron-left')}</button>`;
  // מבנה אחיד ופשוט: מה קרה → למה (ההיגיון) → הכלל לזכור → להעמיק (מקופל)
  // בסקירת מבחן המשוב כבר בתוך פריט מקופל: שכבה 2 שטוחה (בלי אקורדיון בתוך אקורדיון)
  const more = inner => forReview ? `<section class="opts deeper flat"><h3>${ic('book-open')} להעמיק: כל אפשרות</h3>${inner}</section>`
    : `<details class="opts deeper"><summary>${ic('book-open')}<span><b>להעמיק</b><small>למה כל אפשרות נכונה או שגויה</small></span>${ic('chevron-left', 'chev')}</summary>${inner}</details>`;
  const selfx = forReview ? '' : `<section class="block" data-read-skip><h3>${ic('pencil-line')} הסבר לעצמך</h3><p class="hint">במשפט אחד: למה התשובה הנכונה נכונה? (לא חובה)</p><textarea id="selfx" rows="2" placeholder="כי…" aria-label="הסבר עצמי"></textarea></section>`;
  if (ok) {
    const head = conf === 0 ? `<div class="verdict warn">${ic('dices')}<div>צדקת, אבל ניחשת.<br><span>השאלה תחזור בקרוב כדי לוודא שהבנת.</span></div></div>`
      : `<div class="verdict ok">${ic('check')}<div>${conf === 2 ? 'נכון, ובביטחון.' : 'נכון.'}</div></div>`;
    const rule = G ? keyRule : cs[0] ? `<section class="block keyrule"><h3>${ic('lightbulb')} הכלל לזכור</h3><p class="rule">${esc(cs[0].rule)}</p></section>` : '';
    return head + rule + more(optionsHTML(q, null) + concepts) + lay + next;
  }
  if (chosen == null) return `<div class="verdict bad">${ic('x')}<div>לא נענתה.<br><span>התשובה הנכונה: ${esc(q.a[q.c])}</span></div></div>${keyRule}${more(optionsHTML(q, null) + concepts)}${lay}`;
  const chT = q.a[chosen], coT = q.a[q.c];
  const dx = diagnose(q.q, chT, coT), mis = findMisconceptions(q.q, chT, coT);
  if (!forReview && !noRecord) { dx.forEach(d => recordMis('dx:' + d.type, null)); mis.forEach(m => recordMis(m.id, m.concept)); }
  const why = optionWhy(q, chosen);
  const head = `<div class="verdict bad">${ic(conf === 2 ? 'octagon-x' : 'x')}<div>${conf === 2 ? 'טעית בביטחון מלא – שווה לקרוא לאט.' : 'לא נכון.'}<br><span>התשובה הנכונה: ${esc(coT)}</span></div></div>`;
  const logic = why && why.lure ? `<section class="block lure"><h3>${ic('brain')} למה זה פיתה, ואיפה זה נשבר</h3>
      <div class="lure-row"><span class="lbl">למה זה פיתה</span><p>${esc(why.lure)}</p></div>
      <div class="lure-row bad"><span class="lbl">איפה זה נשבר</span><p>${esc(why.flaw)}</p></div></section>`
    : why ? `<section class="block lure"><div class="lure-row bad"><span class="lbl">ההבדל</span><p>${esc(why.flaw)}</p></div></section>` : '';
  // בלי היגיון כתוב: אבחון אוטומטי וטעויות חשיבה מוכרות (בתוך "להעמיק")
  const dxBlock = !G && (mis.length || dx.length) ? `<section class="block"><h3>${ic('microscope')} איפה החשיבה נשברה?</h3>
      ${mis.map(m => `<div class="dx">${sg('tri', 'target')}<div><b>${esc(m.statement)}</b><p>${esc(m.fix)}</p></div></div>`).join('')}
      ${dx.map(d => `<div class="dx">${sg('amber', DX_IC[d.type] || 'brain')}<div><b>${d.title}</b><p>${d.text}</p></div></div>`).join('')}</section>` : '';
  return `${head}${logic}${keyRule}${more(optionsHTML(q, chosen) + dxBlock + concepts + selfx)}${lay}${next}`;
}

function summary(res, opt) {
  const ok = res.filter(r => r.ok).length, guessed = res.filter(r => r.ok && r.conf === 0).length, sureWrong = res.filter(r => !r.ok && r.conf === 2).length;
  const cs = {}; res.filter(r => !r.ok).forEach(r => r.q.k.forEach(k => cs[k] = (cs[k] || 0) + 1));
  const top = Object.entries(cs).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([k]) => C[k]);
  sfx('done');
  view(`<h1>סיכום הסשן</h1>
    <section class="panel"><div class="stat3"><div><b>${ok}/${res.length}</b><small>נכונות</small></div><div><b>${guessed}</b><small>ניחושים מוצלחים</small></div><div><b class="${sureWrong ? 'badt' : ''}">${sureWrong}</b><small>טעויות בביטחון</small></div></div></section>
    ${top.length ? `<h2>הכללים שכדאי לחזק</h2><div class="rows">${top.map(([k, n]) => `<a class="rowi" href="#concept/${k}">${topicSg(C[k].topic)}<span class="t"><b>${esc(C[k].title)}</b><small>${plural(n, 'טעות אחת', 'טעויות')}</small></span>${ic('chevron-left', 'chev')}</a>`).join('')}</div>`
      : `<div class="verdict ok">${ic('trophy')}<div>אין כללים חלשים בסשן הזה.</div></div>`}
    ${guessed ? `<p class="note">${plural(guessed, 'תשובה נכונה אחת הייתה', 'תשובות נכונות היו')} ניחוש. הן יחזרו בקרוב, כי ניחוש מוצלח הוא לא הבנה.</p>` : ''}
    <div class="duo"><a class="btn" href="#practice">${ic('play')} סשן נוסף</a><a class="btn ghost" href="#home">${ic('house')} לבית</a></div>`);
}

// ---------------------------------------------------------------- exam
function buildExam(P) {
  const topics = {}; P.forEach(q => (topics[q.t] ||= []).push(q));
  let qs = []; for (const arr of Object.values(topics)) qs.push(...shuffle(arr).slice(0, Math.round(30 * arr.length / P.length)));
  qs = shuffle(qs).slice(0, 30);
  if (qs.length < 30) { const ids = new Set(qs.map(q => q.id)); qs.push(...shuffle(P.filter(q => !ids.has(q.id))).slice(0, 30 - qs.length)); }
  return qs;
}
function exam() {
  const P = pool();
  const last = myExams().slice(-8).reverse(), draft = loadExamDraft();
  const m = view(`<a href="#exammap" class="back">${ic('chevron-right')} מבחנים</a><h1>מבחן מלא</h1><p class="sub">30 שאלות, 40 דקות. עוברים ב-26.</p>
    ${draft ? resumePlate(draft) : ''}
    <button class="plate green" id="go">${ic('flag')}<span><b>התחל מבחן</b><small>השעון מתחיל ברגע הלחיצה</small></span></button>
    ${how(`<p>כמו במבחן האמיתי: אין משוב בזמן המבחן. בסוף רואים הסבר לכל טעות.</p><p>${ic('bell')} תזכורות זמן: 10, 5 ודקה לסיום. ${notifState() === 'granted' ? 'יופיעו גם אם תצא מהמסך.' : 'כדי לקבל אותן גם מחוץ לאפליקציה, הפעל התראות: הגדרות ← כל ההגדרות ← צלילים ותזכורות.'}</p>`)}
    <section class="panel audio-intro"><h2 class="h3">${ic('headphones')} מבחן בשמע</h2>
      <p>כל שאלה והתשובות מוקראות בקול. מומלץ עם אוזניות.</p>
      ${ttsSupported() ? `<button class="btn wide ghost" id="go-audio">${ic('headphones')} התחל מבחן בשמע</button><div id="voicehelp"></div>`
        : `<p class="hint">הדפדפן הזה לא תומך בהקראה. נסה בכרום (אנדרואיד) או בספארי (אייפון).</p>`}</section>
    ${last.length ? `<h2>מבחנים קודמים</h2><div class="rows">${last.map(e => `<div class="rowi">${sg(e.s >= 26 ? 'green' : 'oct', e.s >= 26 ? 'check' : 'x')}<span class="t"><b class="num"><bdi>${nn(e.s)}/30</bdi></b><small>${new Date(e.t).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}${e.audio ? ' · בשמע' : ''}</small></span><span class="end ${e.s >= 26 ? 'good' : 'badt'}">${e.s >= 26 ? 'עבר' : 'לא עבר'}</span></div>`).join('')}</div>` : ''}`);
  m.querySelector('#resume')?.addEventListener('click', () => resumeExam(draft));
  const other = () => { const dr = loadExamDraft(); return dr && !confirm('יש מבחן מושהה. מבחן חדש יחליף אותו כשתענה על השאלה הראשונה. להמשיך?'); };
  m.querySelector('#go').onclick = () => { if (other()) return; runExam(buildExam(P)); };
  m.querySelector('#go-audio')?.addEventListener('click', () => {
    // הקולות נטענים באיחור בחלק מהדפדפנים: בודקים ברגע הלחיצה
    if (hasHebrewVoice() || recOn()) return runExam(buildExam(P), { audio: true });
    const h = m.querySelector('#voicehelp');
    h.innerHTML = `<div class="verdict warn">${ic('volume-x')}<div>לא נמצא קול עברי במכשיר.<br><span>בלי קול עברי ההקראה תישמע במבטא זר או לא תישמע בכלל.</span></div></div>
      <ol class="steps-plain">
        <li><b>אנדרואיד:</b> הגדרות ← נגישות ← המרת טקסט לדיבור ← מנוע Google ← התקנת נתוני קול ← עברית.</li>
        <li><b>אייפון:</b> הגדרות ← נגישות ← תוכן מוקרא ← קולות ← עברית ← הורדת קול (למשל כרמית).</li>
        <li><b>מחשב:</b> ב-Windows: הגדרות ← זמן ושפה ← דיבור ← הוספת קולות ← עברית. ב-Mac: הגדרות מערכת ← נגישות ← תוכן מוקרא ← קול המערכת.</li>
        <li>אחרי ההתקנה סגור ופתח מחדש את האפליקציה.</li></ol>
      <button class="btn ghost wide" id="go-anyway">${ic('play')} להתחיל בכל זאת (הטקסט מוצג על המסך)</button>`;
    h.querySelector('#go-anyway').onclick = () => runExam(buildExam(P), { audio: true });
    h.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
// המשך מבחן שנשמר (רענון / סגירה / יציאה): אותן שאלות, אותן תשובות וסימונים, ואותו מועד סיום
function resumeExam() {
  // גם מבחן שהזמן שלו נגמר כשהאפליקציה הייתה סגורה: runExam מגיש אותו מיד ושומר ציון
  const d = loadExamDraft(Date.now(), true);
  if (!d) { toast('הזמן של המבחן הזה כבר נגמר.', 'warn'); return go('#exam'); }
  const byId = new Map(Q.map(q => [q.id, q])), qs = d.ids.map(id => byId.get(id));
  if (qs.some(q => !q)) { clearExamDraft(); toast('לא ניתן לשחזר את המבחן הזה.', 'warn'); return go('#exam'); }
  runExam(qs, { audio: d.audio, resume: d, ...(d.kind === 'eve' ? { back: '#eve', after: eveReview } : d.kind === 'cp' ? cpOpts(d.cp, qs.length) : d.kind === 'trk' ? trackExamOpts(d.cp, qs.length) : d.kind === 'lvl' ? placeOpts(qs.length) : {}) });
}
// opt.audio – מבחן בשמע; opt.back – לאן היציאה מובילה; opt.after(res, s) – ממשיך זרימה אחרי הסיכום; opt.resume – טיוטה שמורה
function runExam(qs, opt = {}) {
  const R = opt.resume;
  const ans = R ? R.ans.slice() : new Array(qs.length).fill(null), flags = R ? R.flags.slice() : new Array(qs.length).fill(false);
  // opt.minutes / opt.kind / opt.cp / opt.onResult / opt.review: בוחן שבועי (מאגר ואורך מותאמים, לא נרשם כמבחן מלא)
  const end = R ? R.end : Date.now() + (opt.minutes || 40) * 60000, kind = opt.kind || (opt.after ? 'eve' : 'exam');
  const notes = kind === 'lvl' ? 'hide' : examNotes();
  // אוטומטי, מהמבחן המלא הרביעי: הודעה חד-פעמית שההערות ירדו
  if (!R && kind !== 'lvl' && (state.settings.imgNotes || 'auto') === 'auto' && notes === 'hide' && !state.ui.noteGone) { state.ui.noteGone = 1; save(); toast('מעכשיו המבחנים בלי הערות – כמו במבחן האמיתי', 'info', 5000); }
  // מעקב התנהגות במבחן: זמן מצטבר לשאלה, מספר ביקורים, היסטוריית בחירות (כולל חזרה ושינוי)
  const tr = qs.map(() => ({ ms: 0, visits: 0, picks: [] }));
  let cur = null;
  const leave = () => { if (cur) { tr[cur.i].ms += performance.now() - cur.t; cur = null; } };
  // ביקור נספר כשהלומד בחר לחזור לשאלה (ניווט), לא כשהמבחן התקדם אוטומטית אליה אחרי תשובה בשאלה קודמת
  let auto = false;
  const enter = k => { if (cur && cur.i === k) return; leave(); if (!tr[k].visits || !auto) tr[k].visits++; auto = false; cur = { i: k, t: performance.now() }; };
  let i = R ? R.i : 0, timer = null, finished = false, armed = false, dotsOpen = false; // רשת 30 המספרים מקופלת ל-"1/30"

  // המבחן נשמר בכל שינוי: רענון או סגירה לא מאבדים אותו, והשעון ממשיך לפי מועד הסיום השמור.
  // טיוטה נוצרת רק אחרי תשובה ראשונה: כניסה ויציאה בלי לענות לא משאירות "מבחן מושהה"
  const anyAns = () => ans.some(a => a != null);
  // (מבחן מושהה אחר שכבר שמור לא נדרס עד שעונים כאן על שאלה)
  const persist = () => { if (finished || !anyAns()) return; saveExamDraft({ v: 1, lic: state.license, ids: qs.map(q => q.id), ans, flags, end, i, audio: !!opt.audio, kind, ...(opt.cp ? { cp: opt.cp } : {}) }); };
  const warned = new Set([10, 5, 1].filter(w => end - Date.now() <= w * 60000)); // בהמשך מבחן: לא להציף באזהרות שכבר עברו
  sfx(R ? 'tap' : 'start');
  const tick = () => {
    const left = end - Date.now();
    if (left <= 0) return done(true);
    for (const w of [10, 5, 1]) if (left <= w * 60000 && !warned.has(w)) {
      warned.add(w); sfx('warn');
      const msg = w === 1 ? 'דקה אחרונה במבחן.' : `נותרו ${w} דקות במבחן.`;
      toast(msg, 'warn'); if (document.hidden) notify('מבחן תאוריה', msg, 'exam');
    }
    const c = document.getElementById('clock');
    if (c) { c.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`; c.classList.toggle('low', left < 5 * 60000); }
  };
  const flagged = () => flags.map((f, k) => f ? k : -1).filter(k => k >= 0);
  const render = (autoAdvanced = false) => {
    armed = false; stopSpeech();
    const answered = ans.filter(a => a != null).length, fl = flagged();
    const mm = view(`<div class="sbar"><button class="x" id="quit" aria-label="${kind === 'lvl' ? 'יציאה מהאתגר' : 'יציאה מהמבחן'}">${ic('x')}</button><span class="title">${opt.audio ? 'מבחן בשמע' : kind === 'lvl' ? 'אתגר הרמה' : 'מבחן'} · <bdi>${answered}/${qs.length}</bdi> נענו</span><button class="x sb-qs" type="button" data-qs aria-haspopup="dialog" aria-label="הגדרות מהירות">${ic('settings')}</button><span class="clock" id="clock" aria-live="off"></span>
      <span class="track"><i style="width:${pct(answered / qs.length)}"></i></span></div>
      <div class="ex-top"><details class="dotsd" ${dotsOpen ? 'open' : ''}><summary aria-label="מעבר בין שאלות: שאלה ${i + 1} מתוך ${qs.length}"><bdi>${i + 1}/${qs.length}</bdi>${ic('chevron-left', 'chev')}</summary>
      <div class="dots" role="navigation" aria-label="מעבר בין שאלות">${qs.map((_, k) => `<button data-i="${k}" class="${k === i ? 'cur' : ''} ${ans[k] != null ? 'done' : ''} ${flags[k] ? 'flag' : ''}" aria-label="שאלה ${k + 1}${ans[k] != null ? ', נענתה' : ''}${flags[k] ? ', מסומנת לחזרה' : ''}">${k + 1}</button>`).join('')}</div></details>
      <button class="flagb" id="flag" type="button" aria-pressed="${flags[i]}">${ic('flag')} ${flags[i] ? 'מסומנת לחזרה' : 'סמן לחזרה'}</button></div>
      <div id="qbox"></div>
      <div class="duo"><button class="btn ghost" id="prev" ${i ? '' : 'disabled'}>${ic('chevron-right')} הקודמת</button>${i < qs.length - 1 ? `<button class="btn ghost" id="nxt">הבאה ${ic('chevron-left')}</button>` : '<span></span>'}</div>
      ${fl.length ? `<p class="hint" style="margin-bottom:0">${ic('flag')} מסומנות לחזרה:</p><div class="flaglist" id="fl">${fl.map(k => `<button type="button" data-i="${k}" aria-label="מעבר לשאלה ${k + 1}">${k + 1}</button>`).join('')}</div>` : ''}
      <button class="btn wide" id="fin" style="min-height:52px">${ic('flag')} הגשת המבחן</button><p class="hint" id="finmsg"></p>`, false, false);
    enter(i);
    mm.querySelector('.dotsd').addEventListener('toggle', e => { dotsOpen = e.target.open; });
    ask(mm.querySelector('#qbox'), qs[i], { mode: 'exam', notes, audio: !!opt.audio, preset: ans[i], guardMs: autoAdvanced ? 350 : 0, track: k => tr[i].picks.push(k),
      onDone: r => { ans[i] = r.chosen; let adv = false; if (i < qs.length - 1) { i++; auto = true; adv = true; } persist(); render(adv); } });
    const jump = k => { i = k; persist(); render(); };
    mm.querySelectorAll('.dots button, .flaglist button').forEach(b => b.onclick = () => { dotsOpen = false; jump(+b.dataset.i); });
    mm.querySelector('#prev').onclick = () => { if (i > 0) jump(i - 1); };
    mm.querySelector('#nxt')?.addEventListener('click', () => jump(i + 1));
    mm.querySelector('#flag').onclick = () => { flags[i] = !flags[i]; sfx('tap'); persist(); const y = scrollY; render(); window.scrollTo(0, y); };
    let armedAt = 0;
    mm.querySelector('#fin').onclick = e => {
      if (e.detail >= 2) return; // לחיצה כפולה/הקשה כפולה: רק הלחיצה הראשונה נחשבת
      const empty = ans.filter(a => a == null).length, f2 = flagged(), answered = qs.length - empty;
      // לחיצה כפולה לא מגישה: אישור שני רק אחרי 600ms. פחות מ-5 תשובות – רק באישור מפורש
      if (armed && answered < Math.min(5, qs.length)) { if (!confirm(`ענית רק על ${plural(answered, 'שאלה אחת', 'שאלות')} מתוך ${qs.length}. להגיש בכל זאת? כל שאלה שלא נענתה נחשבת שגויה.`)) return; }
      else if (armed && performance.now() - armedAt < 600) return;
      if ((empty || f2.length) && !armed) {
        armed = true; armedAt = performance.now();
        mm.querySelector('#finmsg').innerHTML = (empty ? `<b class="warnt">${plural(empty, 'שאלה אחת לא נענתה ותיחשב כשגויה', 'שאלות לא נענו וייחשבו כשגויות')}.</b> ` : '')
          + (f2.length ? `${plural(f2.length, 'שאלה אחת מסומנת', 'שאלות מסומנות')} לחזרה (${f2.length === 1 ? 'מספר' : 'מספרים'} <bdi>${f2.map(k => k + 1).join(', ')}</bdi>) – אפשר לחזור אליהן מהרשימה למעלה. ` : '')
          + 'לחץ שוב על "הגשת המבחן" כדי להגיש בכל זאת.';
        return;
      }
      done(false);
    };
    let quitArmed = false;
    mm.querySelector('#quit').onclick = () => {
      if (!quitArmed) { quitArmed = true; toast('לחץ שוב על כפתור היציאה כדי לצאת. המבחן לא יישמר.', 'warn', 3500); setTimeout(() => quitArmed = false, 3500); return; }
      finished = true; navGuard = null; if (R || anyAns()) clearExamDraft();
      go(opt.back || '#exam');
    };
    tick();
  };
  const done = (timeout) => {
    if (finished) return; finished = true;
    clearInterval(timer); setCleanup(null); document.onkeydown = null; stopSpeech();
    navGuard = null; if (R || anyAns()) clearExamDraft();
    leave();
    const res = qs.map((q, k) => ({ q, chosen: ans[k], ok: ans[k] === q.c }));
    // שאלה שהתמונה שלה לא נטענה נספרת בציון, אבל לא נרשמת בחזרה המרווחת
    // שאלה שלא נענתה נספרת כטעות בציון, אבל לא נרשמת כטעות בלימוד (לא ראית אותה)
    res.forEach(r => { if (r.chosen != null && !brokenImg.has(r.q.id)) record(r.q, r.ok, r.ok ? 1 : null); }); markStudied();
    res.forEach((r, k) => { const ks = tr[k].picks; if (!ks.length || brokenImg.has(r.q.id)) return;
      logAttempt({ id: r.q.id, topic: r.q.t, mode: 'exam', ok: r.ok, conf: -1, pos: k, first: 0, total: Math.round(tr[k].ms), visits: tr[k].visits,
        changes: ks.filter((x, j) => j && x !== ks[j - 1]).length, r2w: ks.includes(r.q.c) && !r.ok, w2r: ks[0] !== r.q.c && r.ok,
        len: r.q.q.length + r.q.a.join('').length, img: !!r.q.img, t: Date.now() }); });
    const s = res.filter(r => r.ok).length, need = opt.review?.need ?? 26;
    if (opt.onResult) opt.onResult(s, qs.length); else state.exams.push({ t: Date.now(), s, lic: state.license, ...(opt.audio ? { audio: 1 } : {}) }); save();
    sfx(s >= need ? 'pass' : 'fail');
    if (document.hidden) notify(kind === 'lvl' ? 'אתגר הרמה הסתיים' : 'המבחן הסתיים', `${s}/${qs.length} – ${s >= need ? 'עברת' : 'לא עברת'}.`, 'exam');
    examReview(res, s, timeout, opt.after, opt.review);
  };
  // יציאה בלי אישור (חזרה בדפדפן/אנדרואיד): שואלים. המבחן נשאר שמור וניתן להמשיך
  navGuard = { hash: location.hash, ask: () => !anyAns() || confirm(kind === 'lvl' ? 'לצאת מהאתגר?\nהתשובות והשעון נשמרים: אפשר להמשיך ממסך "אתגר הרמה" או מהבית, כל עוד הזמן לא נגמר.' : 'לצאת מהמבחן?\nהתשובות והשעון נשמרים: אפשר להמשיך מהמסך "מבחן מלא" או מהבית, כל עוד הזמן לא נגמר.') };
  setCleanup(() => { clearInterval(timer); document.onkeydown = null; stopSpeech(); navGuard = null; leave(); });
  persist();
  timer = setInterval(tick, 1000);
  if (end - Date.now() <= 0) return done(true);
  render();
}
function examReview(res, s, timeout, after, cfg) {
  const wrong = res.filter(r => !r.ok), passed = s >= (cfg?.need ?? 26);
  const m = view(`<div class="center"><div class="score-sign ${passed ? '' : 'fail'} num">${s}</div>
    <h1>${passed ? 'עברת' : 'לא עברת'}</h1>
    ${cfg ? `<p class="lede" style="margin-inline:auto">${timeout ? 'הזמן נגמר. ' : ''}${esc(cfg.label)}: <bdi>${s}/${res.length}</bdi>. ${passed ? (cfg.okText || 'עברת את הבוחן. השלב הזה יושב טוב.') : `היעד: ${cfg.need}. חסרו ${plural(cfg.need - s, 'תשובה נכונה אחת', 'תשובות נכונות')}. ${cfg.failText || 'סבב התיקון בתחנות יחזק את זה.'}`}</p></div>` : `<p class="lede" style="margin-inline:auto">${timeout ? 'הזמן נגמר. ' : ''}${passed ? `עברת${s >= 28 ? ', עם מרווח' : ''}. המטרה: 3 מבחנים ברצף ב-26 ומעלה (כרגע <bdi>${Math.min(3, fullStreak())}/3</bdi>).${s < 28 ? ' יעד מתיחה, לא חובה: 28 ומעלה, למרווח ביטחון.' : ''}` : `חסרו ${plural(26 - s, 'תשובה נכונה אחת', 'תשובות נכונות')}.`}</p></div>`}
    ${wrong.length ? `<h2>ניתוח הטעויות (${wrong.length})</h2>${wrong.map((r, k) => `<details class="rev"><summary>${esc(r.q.q)}</summary><div id="rv${k}" data-read-scope></div></details>`).join('')}` : ''}
    ${cfg ? `<div class="duo">${wrong.length ? `<button class="btn" type="button" data-redo>${ic('target')} לתרגל את הטעויות</button>` : `<a class="btn" href="#map">${ic('map')} למסלול</a>`}<a class="btn ghost" href="${cfg.backHref || '#exammap'}">${ic('flag')} ${cfg.backLabel || 'למבחנים'}</a></div>`
      : after ? `<button class="plate" id="after" type="button">${ic(wrong.length ? 'target' : 'moon')}<span><b>${wrong.length ? `שלב 2: חזרה על ${plural(wrong.length, 'הטעות', 'הטעויות')}` : 'אין טעויות. שלב אחרון: לישון'}</b><small>${wrong.length ? 'רק השאלות שטעית בהן במבחן הזה, עם הסבר מלא' : 'אין מה לתקן הערב'}</small></span>${ic('chevron-left')}</button>`
      : `<div class="duo">${wrong.length ? `<button class="btn" type="button" data-redo>${ic('target')} לתרגל את הטעויות</button>` : `<a class="btn" href="#exam">${ic('flag')} מבחן נוסף</a>`}<a class="btn ghost" href="#home">${ic('house')} לבית</a></div>`}`);
  m.querySelector('#after')?.addEventListener('click', () => after(res, s));
  // תרגול הטעויות של המבחן הזה בדיוק (לא כל הטעויות אי פעם)
  m.querySelectorAll('[data-redo]').forEach(b => b.addEventListener('click', () => { const w = wrong.filter(r => r.chosen != null).map(r => r.q); runSession(shuffle(w.length ? w : wrong.map(r => r.q)), { title: 'הטעויות מהמבחן', back: location.hash || '#exam' }); }));
  wrong.forEach((r, k) => {
    const d = m.querySelector('#rv' + k);
    d.parentElement.addEventListener('toggle', () => {
      if (d.dataset.state) return; d.dataset.state = 'loading';
      d.innerHTML = `<p class="hint">${ic('clock')} טוען הסבר…</p>`;
      withLogic(r.q.id).then(() => { d.dataset.state = 'done'; d.innerHTML = reportLink(r.q) + FB_SAY() + (r.q.img ? `<img class="qimg" src="${r.q.img}" alt="תמונה לשאלה ${r.q.n}">` : '') + feedbackHTML(r.q, r.chosen, null, false, true); });
    });
  });
}

// ---------------------------------------------------------------- learn
function learn() {
  const P = pool(), byTopic = {}, g = lic().group;
  focusConcepts().forEach(c => (byTopic[c.topic] ||= []).push(c));
  // כלל שרכשת (סימנת / משחק / 70%+) מקופל בסוף העמוד, לא בין הכללים שעוד לא למדת
  let ord = 0; const done = [];
  const row = (c, t, d, home) => `<div class="acq-r${d.done ? ' acq-on' : ''}" data-ord="${ord++}" data-home="${home}"><a class="rowi" href="#concept/${c.id}">${topicSg(t)}<span class="t"><b>${esc(c.title)}</b><small>${c.focus.includes(g) ? 'חשוב לרישיון שלך · ' : ''}${d.qs.length} שאלות</small><span class="meter"><i style="width:${pct(d.ms)}"></i></span></span><span class="end">${pct(d.ms)}</span></a>${acqTog('c', c.id, d.done, c.title, d.done && !d.marked)}</div>`;
  const topics = Object.entries(byTopic).map(([t, cs]) => {
    const home = 'lt-' + t, rows = cs.sort((a, b) => (b.focus.includes(g) ? 1 : 0) - (a.focus.includes(g) ? 1 : 0)).map(c => { const d = cDone(c, P), h = row(c, t, d, home); if (d.done) { done.push(h); return ''; } return h; }).join('');
    return `<section class="acq-sec"${rows ? '' : ' hidden'}><h2>${TOPICS[t].title}</h2><div class="rows" id="${home}">${rows}</div></section>`;
  }).join('');
  view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>כל הכללים</h1><p class="lede sub" data-read>${sayBtn('הקראת ההקדמה')}כל כלל: מה הוא אומר, ולמה.</p>
    <h2>6 רעיונות מאחורי כל הכללים${sayBtn('הקראת ששת הרעיונות', { target: '.princ-hint, .princ-grid' })}</h2><p class="hint princ-hint">כמעט כל שאלה במבחן בודקת אחד מהם. מתלבט? שאל את עצמך איזה מהם השאלה בודקת.</p>
    <div class="princ-grid">${Object.entries(PRINCIPLES).map(([k, p]) => `<div class="princ">${sg('circle', PRINC_IC[k])}<span><b>${p.title}</b><small>${p.text}</small></span></div>`).join('')}</div>
    ${topics}
    ${acqFold(done.length, `<div class="rows acq-box">${done.join('')}</div>`)}`);
}
function concept(id) {
  const c = own(C, id); if (!c) { fallback('#learn'); return learn(); }
  const qs = pool().filter(q => q.k.includes(id));
  const m = view(`<a href="#learn" class="back">${ic('chevron-right')} כל הכללים</a>
    <div style="display:flex;gap:14px;align-items:center">${topicSg(c.topic, 'lg')}<h1 style="margin:0">${esc(c.title)}</h1></div>
    ${conceptCard(c, true, true)}
    ${c.sim ? `<section class="panel simcard"><h3>${ic(SIM_IC[c.sim] || 'flask-conical')} ${SIMS[c.sim].title}</h3><p class="hint">${SIMS[c.sim].lesson}</p><div id="simhost"></div></section>` : ''}
    <h2>דוגמה מהמאגר</h2><div id="ex"></div>
    ${qs.length ? `<a class="plate" href="#practice/concept:${id}" style="margin-top:16px">${ic('target')}<span><b>לתרגל את הכלל</b><small>${qs.length} שאלות במאגר שלך</small></span></a>` : ''}
    ${focusNav(id) || (() => { const d = cDone(c); return `<p class="acq-bar">${acqTog('c', id, d.done, c.title, d.done && !d.marked)}<small>${d.done ? 'הכלל ברשימת "מה שכבר רכשת"' : 'הבנת את הכלל? סמן, והוא יעבור לסוף הרשימות'}</small></p>`; })()}`);
  bindFocusNav(m);
  if (c.sim) SIMS[c.sim].render(m.querySelector('#simhost'), lic().group);
  const ex = shuffle(qs)[0];
  flowRet = { href: `#concept/${id}`, label: 'חזרה לכלל' };
  if (ex) ask(m.querySelector('#ex'), ex, { mode: 'practice', onDone: () => concept(id) });
  else m.querySelector('#ex').innerHTML = '<p class="hint">אין שאלות לכלל הזה בתת-המאגר של הרישיון שלך.</p>';
  setCleanup(() => { document.onkeydown = null; });
}

// ---------------------------------------------------------------- lab
function lab() {
  const dx = Object.entries(state.mis).filter(([k]) => k.startsWith('dx:')).sort((a, b) => b[1].n - a[1].n);
  const mis = Object.entries(state.mis).filter(([k]) => k.startsWith('mc-') && MIS_BY[k]).sort((a, b) => b[1].n - a[1].n);
  const weak = conceptWeakness().filter(([k, , , b]) => C[k] && b > 0).slice(0, 8); // רק כללים שבאמת טעית בהם
  const badQs = pool().filter(q => state.items[q.id]?.bad);
  const total = dx.reduce((s, [, v]) => s + v.n, 0) || 1;
  const B = analyzeBehavior(state.beh);
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>הטעויות שלי</h1><p class="sub">לא כמה טעית, אלא <b>איך</b> אתה טועה.</p>
    <h2>איך אתה עונה</h2>
    ${B.ready ? (B.insights.length ? B.insights.map(x => `<section class="block insight ${x.good ? 'good' : ''}"><div class="dx">${sg(x.good ? 'green' : 'amber', x.icon)}<div><b>${esc(x.title)}${x.topic ? ': ' + esc(TOPICS[x.topic]?.title || '') : ''}</b><p class="evidence">${esc(x.evidence)}</p><p>${esc(x.why)}</p>
        <ul class="tight">${x.plan.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
        ${x.action && !state.settings[x.action.setting] ? `<button class="btn sm" data-set="${x.action.setting}">${esc(x.action.label)}</button>` : ''}${x.link ? `<a class="btn sm ghost" href="${x.link}">לתרגול ממוקד</a>` : ''}</div></div></section>`).join('')
        : `<div class="verdict ok">${ic('check')}<div>לא מצאנו בעיה בקצב, בשינויי תשובה או בביטחון.<br><span>על בסיס ${nn(B.n)} תשובות.</span></div></div>`)
      : `<section class="panel"><p>אחרי ${MIN_SAMPLE} תשובות נראה לך כאן איך אתה עונה. יש כרגע ${nn(B.n)}.</p><span class="meter"><i style="width:${pct(B.n / MIN_SAMPLE)}"></i></span>${how('<p>בודקים כמה מהר אתה עונה, מתי אתה משנה תשובה, אם אתה צודק כשאתה בטוח, ואם הריכוז יורד לקראת הסוף.</p>')}</section>`}
    ${badQs.length ? `<a class="plate" href="#practice/mistakes">${ic('target')}<span><b>לתרגל את השאלות שטעיתי בהן</b><small>${plural(badQs.length, 'שאלה אחת', 'שאלות')} שטעית בהן אי פעם, בכל האפליקציה</small></span><span class="count num">${badQs.length}</span></a><a class="btn ghost wide" href="#practice/write:mistakes" style="margin-top:10px">${ic('pencil-line')} חזרה על הטעויות בכתיבה חופשית</a>` : ''}
    <h2>סוגי הטעויות שלך</h2>
    ${dx.length ? `<div class="rows">${dx.map(([k, v]) => `<div class="rowi">${sg('amber', DX_IC[k.slice(3)] || 'brain')}<span class="t"><b>${esc(DX_NAMES[k.slice(3)] || k)}</b><span class="meter red"><i style="width:${pct(v.n / total)}"></i></span></span><span class="end">${nn(v.n)}</span></div>`).join('')}</div>
      <div class="panel tint-amber">${dxAdvice(dx[0][0].slice(3))}</div>` : '<p class="hint">עוד אין נתונים. אחרי כמה שאלות יופיע כאן איפה אתה נוטה לטעות.</p>'}
    ${mis.length ? `<h2>טעויות נפוצות שמצאנו אצלך</h2>${mis.map(([id, v]) => { const M = MIS_BY[id]; return `<div class="block"><div class="dx">${sg('tri', 'target')}<div><b>${esc(M.statement)}</b> <small class="mute">(${nn(v.n)} פעמים)</small><p>${esc(M.fix)}</p><a class="btn sm" href="#practice/concept:${M.concept}">לתרגל את הכלל</a></div></div></div>`; }).join('')}` : ''}
    <h2>הכללים החלשים שלך</h2>
    ${weak.length ? `<div class="rows">${weak.map(([k, , s, b]) => `<a class="rowi" href="#concept/${k}">${topicSg(C[k].topic)}<span class="t"><b>${esc(C[k].title)}</b><small>${nn(b) === 1 ? 'טעות אחת' : `${nn(b)} טעויות`} מתוך ${nn(s)}</small><span class="meter red"><i style="width:${pct(b / s)}"></i></span></span>${ic('chevron-left', 'chev')}</a>`).join('')}</div>` : '<p class="hint">עוד אין נתונים.</p>'}
    ${rstFoot('lab')}`);
  m.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { state.settings[b.dataset.set] = true; save(); toast('הופעל. אפשר לכבות בהגדרות ← כל ההגדרות ← הלימוד.'); lab(); });
}
function dxAdvice(t) {
  return {
    number: '<b>לתקן בלבול מספרי:</b> לכל מספר שאל "מה הוא מגן עליו?". 12 מ\' מצומת = קו ראייה; 20 מ\' מתחנה = מקום לאוטובוס; 2 מ\' מברז = כבאית. מספר עם סיבה לא מתבלבל.',
    overgeneral: '<b>לתקן הכללת יתר:</b> כשאתה רואה "תמיד" או "בכל מקרה", חפש דוגמה נגדית אחת. אם מצאת, התשובה כנראה שגויה.',
    'invented-condition': '<b>לתקן "תנאי שלא קיים":</b> מסיחים רבים בנויים כ"הכלל + תנאי מומצא". שאל: האם החוק באמת דורש את התנאי הזה, או שהוא רק נשמע הגיוני?',
    'missing-condition': '<b>לתקן פספוס תנאי:</b> קרא את השאלה עד הסוף וסמן את הנסיבות (סוג רכב, סוג דרך, שעה, משקל). התשובה תלויה בדיוק בהן.',
    'may-must': '<b>לתקן רשאי או חייב:</b> לפני התוכן, סמן את הפועל: רשאי / חייב / אסור. ואז שאל: האם החוק משאיר כאן שיקול דעת?',
    polarity: '<b>לתקן היפוך כיוון:</b> נסח את הכלל במילים שלך עם הנימוק. אם אין נימוק לכיוון שבחרת, כנראה הפכת.',
    reactive: '<b>לתקן פתרון תגובתי:</b> בכל תרחיש סיכון שאל "מה קונה לי זמן ומרחב?". האטה, רווח וויתור כמעט תמיד מנצחים האצה, צפירה או עקיפה.',
    concept: '<b>לתקן פער בכלל:</b> היכנס לכרטיס הכלל, הפעל את ההמחשה, ותרגל שאלות של אותו כלל בניסוחים שונים.',
  }[t] || '';
}

// ---------------------------------------------------------------- sims
function sims() {
  const order = SIM_ORDER[lic().group] || SIM_ORDER.all, A = new Set(acq().t);
  // המחשה שכבר השתמשת בה: ✓, ומקופלת בסוף
  const tile = k => `<a class="sim-tile${A.has('sim:' + k) ? ' acq-on' : ''}" href="#sim/${k}">${A.has('sim:' + k) ? sg('green', 'check') : sg(k === 'ladder' || k === 'hours' ? 'square' : k === 'signs' || k === 'blindspot' ? 'tri' : 'circle', SIM_IC[k] || 'flask-conical')}<b>${SIMS[k].title}</b><small>${SIMS[k].lesson}</small></a>`;
  const used = order.filter(k => A.has('sim:' + k)), fresh = order.filter(k => !A.has('sim:' + k));
  view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>המחשות</h1><p class="sub">משנים מספר ורואים מה קורה בכביש.</p>
    ${fresh.length ? `<div class="sim-grid">${fresh.map(tile).join('')}</div>` : ''}
    ${acqFold(used.length, `<div class="sim-grid">${used.map(tile).join('')}</div>`)}
    <div class="fine-row">${fine('sims', 'על ההמחשות')}</div>`);
}
function sim(id) {
  const s = own(SIMS, id); if (!s) { fallback('#sims'); return sims(); }
  const rel = CONCEPTS.filter(c => c.sim === id);
  const m = view(`<a href="#sims" class="back">${ic('chevron-right')} כל ההמחשות</a><h1>${s.title}</h1><section class="panel simcard" id="host"></section>
    ${rel.length ? `<h2>כללים קשורים</h2><div class="chips">${rel.map(c => `<a class="chip" href="#concept/${c.id}">${esc(c.title)}</a>`).join('')}</div>` : ''}`);
  s.render(m.querySelector('#host'), lic().group);
  if (id === 'ladder') { state.plan = state.plan || {}; state.plan.ladder = Date.now(); save(); m.insertAdjacentHTML('beforeend', `<div class="duo"><a class="btn" href="#numbers">${ic('hash')} מפת המספרים</a><a class="btn ghost" href="#practice/concept:heavy-ladder">${ic('target')} שאלות משקל</a></div>`); }
}

// ---------------------------------------------------------------- plan
// ימים קלנדריים עד המבחן: 0 = היום (כל היום, גם לפני 08:00), שלילי = התאריך עבר, null = לא נקבע
function daysLeft() {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(state.plan?.date || ''); if (!m) return null;
  const n = new Date(), t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return isNaN(t) ? null : Math.round((t - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
}
const todayISO = () => new Date().toLocaleDateString('en-CA');
function planSteps() {
  const P = pool(), D = deltaPool(), seenP = P.filter(q => state.items[q.id]?.seen).length;
  const ex = myExams().slice(-3), due = dueCount(P);
  const opt = !state.plan?.diag && jStarted();
  const steps = [{ id: 'diag', icon: 'gauge', shape: 'circle', t: opt ? 'בדיקת פתיחה (לא חובה)' : 'בדיקת פתיחה', d: opt ? 'כבר התחלת את התחנות, אז אפשר לדלג.' : 'כ-26 שאלות, כדי לדעת מאיפה להתחיל.', p: state.plan?.diag ? 1 : 0, go: '#practice/diag' }];
  if (D.length) steps.push({ id: 'delta', icon: GROUP_IC[lic().group], shape: 'square', t: `מה שייחודי ל${lic().name} (${D.length} שאלות)`, d: 'השאלות שנהג רכב פרטי לא מכיר. כאן רוב הנקודות שתלויות בך.', p: masteryOf(D), go: '#practice/delta' });
  if (isHeavy()) steps.push({ id: 'ladder', icon: 'weight', shape: 'square', t: 'סולם המשקלים ומפת המספרים', d: 'במקום לשנן 40 מספרים: סולם אחד עם היגיון לכל מדרגה.', p: state.plan?.ladder ? (state.plan?.numbers ? 1 : 0.5) : 0, go: '#sim/ladder' });
  steps.push({ id: 'walk', icon: 'map', shape: 'circle', t: `מעבר שיטתי על המאגר (${seenP}/${P.length})`, d: 'לפי כללים, לא באקראי. קוראים את ההסבר, ואז עונים על כל השאלות של הכלל.', p: P.length ? seenP / P.length : 0, go: '#plan/walk' });
  steps.push({ id: 'fix', icon: 'microscope', shape: 'amber', t: 'סגירת טעויות', d: due ? `${due} שאלות ממתינות לחזרה.` : 'אין חזרות פתוחות כרגע.', p: due ? Math.max(0, 1 - due / 50) : (seenP ? 1 : 0), go: '#practice' });
  const streak = Math.min(3, fullStreak());
  steps.push({ id: 'exams', icon: 'flag', shape: 'green', t: `מוכן למבחן: 3 מבחנים ברצף ב-26 ומעלה (${streak}/3)`, d: '26 הוא ציון המעבר במבחן האמיתי. יעד מתיחה (לא חובה): 28 ומעלה, למרווח ביטחון.', p: streak / 3, go: '#exam' });
  return steps;
}
// #plan הישן = "שלבי ההכנה" בתוך מסך המבחנים (מקופל). #plan/walk נשאר מסך משלו
function plan(sub) {
  if (sub === 'walk') return planWalk();
  history.replaceState(null, '', '#exammap/steps');
  return exammap('steps');
}
// שלבי ההכנה: קצב לפי התאריך, השלבים, ושגרת יום. מוצג מקופל במסך המבחנים
function stepsHTML(open) {
  state.plan = state.plan || {};
  const P = pool(), dl = daysLeft(), unseen = P.filter(q => !state.items[q.id]?.seen).length;
  const perDay = dl > 0 ? Math.ceil(unseen / dl) : null;
  const pace = dl == null ? '<p class="hint">קבע תאריך מבחן למעלה, ונחשב לך קצב יומי.</p>'
    : dl < 0 ? `<p class="warnt"><b>תאריך המבחן שקבעת כבר עבר.</b></p><p class="hint">יש מועד חדש? עדכן אותו למעלה. עברת? מזל טוב!</p>`
    : dl === 0 ? `<p><b>המבחן היום.</b> לא לומדים חומר חדש: כמה חזרות קצרות, ולצאת בזמן.</p><a class="btn sm" href="#examday">${ic('calendar-check')} רשימת יום המבחן</a>`
    : `<p>${dl === 1 ? 'המבחן מחר' : `נשארו <b class="num">${dl}</b> ימים`}${unseen ? ` ו-${unseen} שאלות שעוד לא ראית: בערך <b class="num">${perDay}</b> ביום.` : '. ראית את כל המאגר. עכשיו חזרות ומבחנים.'}</p>
      ${unseen && perDay > 300 ? '<p class="hint">זה הרבה. הסדר בנוי כך שקודם תלמד את מה ששווה הכי הרבה נקודות.</p>' : ''}
      <button class="btn sm ghost" id="ics-exam">${ic('calendar-days')} להוסיף את המבחן ליומן</button>`;
  return `<details class="how steps-d" id="steps" ${open ? 'open' : ''}><summary>${ic('list-checks')}<span>שלבי ההכנה ושגרת לימוד</span>${ic('chevron-left', 'chev')}</summary><div class="how-in">
    ${pace}
    <ol class="steps">${planSteps().map(x => `<li class="${x.p >= 1 ? 'done' : ''}"><a href="${x.go}">${sg(x.p >= 1 ? 'green' : x.shape, x.p >= 1 ? 'check' : x.icon)}<span class="t"><b>${esc(x.t)}</b><small>${esc(x.d)}</small><span class="meter ${x.p >= 1 ? 'green' : ''}"><i style="width:${pct(x.p)}"></i></span></span></a></li>`).join('')}</ol>
    <h3>שגרת לימוד</h3>
    <div class="rows">
      <div class="rowi">${sg('circle', 'timer')}<span class="t"><b>25 דקות, ואז 5 דקות הפסקה</b><small>אחרי חצי שעה הריכוז יורד. האפליקציה תזכיר לך לעצור.</small></span></div>
      <div class="rowi">${sg('circle', 'refresh-cw')}<span class="t"><b>מתחילים בחזרות</b><small>לנסות להיזכר במה שלמדת אתמול עדיף על לקרוא שוב.</small></span></div>
      <div class="rowi">${sg('circle', 'brain')}<span class="t"><b>ערב לפני: מבחן אחד והטעויות שלו</b><small>בלי חומר חדש בלילה. בשינה הזיכרון נקבע.</small></span></div>
      <div class="rowi">${sg('circle', 'eye')}<span class="t"><b>במבחן: קודם המילה החשובה</b><small>מותר, חייב או אסור? איזה רכב, איזו דרך? רק אז התשובות.</small></span></div>
    </div></div></details>`;
}
function planWalk() {
  const P = pool(), cnt = {}, g = lic().group;
  P.forEach(q => { const k = q.k[0] || '_none'; (cnt[k] ||= []).push(q); });
  const rows = Object.entries(cnt).map(([k, qs]) => ({ k, qs, seen: qs.filter(q => state.items[q.id]?.seen).length, ms: masteryOf(qs), focus: !!C[k]?.focus.includes(g) }))
    .sort((a, b) => (b.focus - a.focus) || ((a.k === '_none') - (b.k === '_none')) || (b.qs.length - a.qs.length));
  view(`<a href="#exammap/steps" class="back">${ic('chevron-right')} שלבי ההכנה</a><h1>מעבר על כל המאגר</h1><p class="sub">כלל אחרי כלל: קוראים הסבר, ואז עונים על השאלות שלו.</p>
    <div class="rows">${rows.map(r => `<div class="walk">${C[r.k] ? topicSg(C[r.k].topic) : sg('square', 'book-open')}<span class="t"><b>${esc(C[r.k]?.title || 'שאלות כלליות: הגדרות ומנהלה')}</b><small class="mute">${r.focus ? 'מיקוד · ' : ''}${r.seen}/${r.qs.length} נראו · שליטה ${pct(r.ms)}</small><span class="meter"><i style="width:${pct(r.seen / r.qs.length)}"></i></span></span>
      ${C[r.k] ? `<a class="btn sm ghost" href="#concept/${r.k}" aria-label="הסבר הכלל">${ic('lightbulb')}</a>` : ''}<a class="btn sm" href="#practice/walk:${r.k}">${r.seen < r.qs.length ? 'עבור' : 'חזק'}</a></div>`).join('')}</div>`);
}
// #numbers/<מזהה שאלה>: גלילה לשורה והדגשה (מהפסקה או מ"מה שכבר רכשת"). מה שרכשת – מקופל בסוף, אלא אם זו השורה המבוקשת
function numbers(want) {
  state.plan = state.plan || {}; state.plan.numbers = Date.now(); save();
  const P = pool().filter(isNumQ);
  const D = new Set(deltaPool().map(q => q.id)), An = new Set(acq().n);
  if (want != null && !P.some(q => q.id === want)) { fallback('#numbers'); want = null; }
  const by = {}; P.forEach(q => (by[q.k[0] || '_none'] ||= []).push(q));
  let ord = 0; const done = [];
  const row = (q, home, on) => `<div class="nrow${on ? ' acq-on' : ''}" id="n-${q.id}" data-ord="${ord++}" data-home="${home}"><button class="flip" aria-expanded="false"><span>${esc(q.q)}${D.has(q.id) ? `<span class="only">ייחודי ל-${esc(lic().id)}</span>` : ''}</span><b>${esc(q.a[q.c])}</b></button>${acqTog('n', q.id, on, q.a[q.c], on && !An.has(q.id))}</div>`;
  const groups = Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([k, qs], gi) => {
    const home = 'nb-' + gi, rows = qs.map(q => { const on = numDone(q.id), h = row(q, home, on); if (on && q.id !== want) { done.push(h); return ''; } return h; }).join('');
    return `<section class="acq-sec"${rows ? '' : ' hidden'}><h2>${esc(C[k]?.title || 'כללי')} <small class="mute num">${qs.length}</small></h2>
      ${C[k] ? `<p class="hint">${esc(C[k].why)}</p>` : ''}<div id="${home}">${rows}</div></section>`;
  }).join('');
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>מספרים שחשוב לזכור</h1><p class="sub">נסה להיזכר, ורק אז לחץ כדי לראות. זוכר? סמן ${ic('circle-check', 'inl')} והוא יעבור לסוף.</p>
    ${how('<p>כל תשובה עם מספר במאגר שלך, לפי הכלל שמסביר אותה. טיפ: שאל את עצמך <b>על מה המספר הזה שומר?</b> מספר עם סיבה לא שוכחים.</p><p>מספר נחשב "נרכש" כשסימנת אותו, או כשענית נכון על השאלה שלו כמה פעמים, במרווחים.</p>')}
    ${isHeavy() ? `<a class="btn" href="#sim/ladder">${ic('weight')} קודם: סולם המשקלים</a>` : ''}
    ${groups}
    ${acqFold(done.length, `<div class="acq-box">${done.join('')}</div>`)}`);
  m.querySelectorAll('.flip').forEach(b => b.onclick = () => { const o = b.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
  focusTarget(m.querySelector(want ? `#n-${CSS.escape(want)}` : null));
}
// גלילה ליעד והדגשה (כלי שנפתח מהקשר)
function focusTarget(row) {
  if (!row) return;
  row.classList.add('hl'); row.setAttribute('tabindex', '-1');
  requestAnimationFrame(() => { row.scrollIntoView({ block: 'center' }); row.focus({ preventScroll: true }); });
}

// ---------------------------------------------------------------- מסלול הלמידה: 24 תחנות, תחנה, מפת המבחנים, הכוונה ראשונה
// המסלול נגזר מהמאגר (js/journey.js). ההתקדמות נשמרת ב-state.journey.by[רישיון]: st[n] = {a,w,m,d}, cp[wN] = {s,n,b,t}
Object.assign(routes, { map, station, exammap, start, roadtest, level });
// מסלול תרגול מבחנים (#examtrack) ומסלול העשרה (#enrich): js/tracks.js
mountTracks({ routes, TAB_OF, view, how, runExam, buildExam, pool, deltaPool, lic, myExams, drawRoad, resumePlate, resumeExam: () => resumeExam(), sg, topicSg, esc, plural, pct, shuffle, rstFoot: k => rstFoot(k) });
const JR = new Map();
let QB = null;
const qById = id => { if (!QB || QB.size !== Q.length) QB = new Map(Q.map(q => [q.id, q])); return QB.get(id); };
// tk: 'full' – 24 התחנות; 'fast' – המסלול המהיר (js/journey.js buildFast). שניהם נגזרים מהמאגר המלא (Q) לקושי
function jOf(tk = TK) {
  const L = lic(); if (!L || !Q.length) return { S: 0, weeks: 0, stations: [] };
  jMigrate();
  const key = L.id + ':' + tk;
  if (!JR.has(key)) JR.set(key, tk === 'fast' ? buildFast(pool(), CONCEPTS, Q) : buildJourney(pool(), CONCEPTS, Q));
  return JR.get(key);
}
const journey = () => jOf(TK);
const fastOn = () => state.journey?.fast?.[state.license]?.on === 1 && jOf('fast').S > 0;
const chosenTrack = () => fastOn() ? 'fast' : 'full';
function trackOfHash() { const h = location.hash; return /^#station\/f/.test(h) ? 'fast' : /^#station\//.test(h) ? 'full' : chosenTrack(); }
const stHref = (n, tk = TK) => `#station/${tk === 'fast' ? 'f' : ''}${n}`;
// מפתח לשזירה (הפסקות, משחק כללים) לפי רישיון ומסלול: תחנה 3 במהיר אינה תחנה 3 במלא
const bk = () => state.license + (TK === 'fast' ? '-f' : '');
function jrec(tk = TK) {
  if (!state.journey || typeof state.journey !== 'object') state.journey = { v: JOURNEY_V, by: {}, fast: {} };
  const J = state.journey; J.by ||= {}; J.fast ||= {};
  const r = (tk === 'fast' ? J.fast : J.by)[state.license] ||= { st: {}, cp: {} };
  r.st ||= {}; r.cp ||= {};
  return r;
}
// העברה חד-פעמית: התקדמות ששמורה לפי סדר התחנות הקודם (בלי v) עוברת לסדר החדש לפי מזהה שאלה (js/journey.js migrateStations).
// בוחני השבוע (cp) נשארים לפי שבוע. החלטות ההפסקה (weave.br) היו לפי מספר תחנה ישן – נמחקות
function jMigrate() {
  const J = state.journey;
  if (!J || typeof J !== 'object' || (J.v | 0) >= JOURNEY_V || !Q.length) return;
  for (const [id, r] of Object.entries(J.by || {})) {
    const L = LICENSES.find(l => l.id === id); if (!L || !r?.st || !Object.keys(r.st).length) continue;
    r.st = migrateStations(r.st, buildJourney(Q.filter(q => q.L.includes(L.bank)), CONCEPTS, Q));
  }
  const W = state.weave; if (W?.br) for (const k of Object.keys(W.br)) if (/^[\w]+:\d+:\d+$/.test(k)) delete W.br[k];
  try { sessionStorage.removeItem(PEND_KEY); } catch {}
  J.v = JOURNEY_V; JR.clear(); save();
}
const stRec = (n, make) => { const r = jrec(); return r.st[n] || (make ? (r.st[n] = { a: [], w: [], m: [] }) : null); };
const stStat = st => stationStatus(st, stRec(st.n));
const WAVE = [0, 1, 2, 1];
function jOverview() {
  const j = journey(), ss = j.stations.map(st => ({ st, s: stStat(st) }));
  const done = ss.filter(x => x.s.done).length, today = new Date().toDateString();
  const open = ss.find(x => x.s.started && !x.s.done), nxt = ss.find(x => !x.s.done);
  const doneToday = ss.filter(x => { const d = stRec(x.st.n)?.d; return x.s.done && d && new Date(d).toDateString() === today; }).length;
  return { j, ss, done, cur: open || nxt || null, open: !!open, doneToday };
}
const fmtDay = t => new Date(t).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
// קצב מומלץ. היחידה היא חלק (כ-15 שאלות, כ-8 דק'), לא תחנה: תחנה = כ-3–5 חלקים (לפי גודלה).
// בלי תאריך: 2–3 חלקים ביום. עם תאריך: מה שצריך כדי לסיים יומיים לפני המבחן. הכל מחושב מהמספרים האמיתיים של המסלול
const partMin = () => Math.max(1, Math.round(PART * SEC_PER_Q / 60)); // כ-8 דק' לחלק
const daysTxt = n => n === 1 ? 'יום' : n === 2 ? 'יומיים' : `${n} ימים`;
function jPace(o) {
  const left = o.ss.filter(x => !x.s.done);
  if (!left.length) return { text: 'עברת את כל התחנות. מכאן: מבחנים.' };
  const rem = left.reduce((a, x) => a + Math.max(1, Math.ceil(stLeft(x.s) / PART)), 0); // חלקים שנשארו
  const avg = o.ss.reduce((a, x) => a + x.s.parts, 0) / Math.max(1, o.ss.length);   // חלקים בתחנה, בממוצע
  // כל כמה ימים תחנה, בקצב של lo–hi חלקים ביום
  const every = (lo, hi) => {
    if (lo / avg >= 1.75) { const a = Math.round(lo / avg), b = Math.round(hi / avg); return `כ-${a === b ? a : `${a}–${b}`} תחנות ביום`; }
    if (lo / avg >= 1.15) return '1–2 תחנות ביום';
    const d = avg / lo, near = Math.abs(d - Math.round(d)) < 0.2;
    const d1 = Math.max(1, lo === hi ? (near ? Math.round(d) : Math.floor(d)) : Math.round(avg / hi)), d2 = Math.max(d1, lo === hi ? (near ? Math.round(d) : Math.ceil(d)) : Math.round(avg / lo));
    return `תחנה בכל ${d1 === d2 ? daysTxt(d1) : `${d1}–${d2} ימים`}`;
  };
  const dl = daysLeft();
  // בלי תאריך מבחן: התוכנית המקורית – 24 תחנות, תחנה ביום, 6 ימים בשבוע (4 שבועות)
  if (dl == null && o.j.fast) return { text: `המסלול המהיר: נשארו ${plural(left.length, 'תחנה אחת', 'תחנות')}, כ-${rem} חלקים קצרים (כ-${rem * partMin()} דק')` };
  if (dl == null) { const per = Math.max(1, Math.round(rem / left.length)); return { text: `מסלול של 4 שבועות: תחנה ביום, 6 ימים בשבוע · תחנה = כ-${per} חלקים קצרים (כ-${per * partMin()} דק') · נשארו ${left.length} תחנות. ממהר? אפשר יותר מתחנה ביום` }; }
  if (dl < 0) return { text: 'תאריך המבחן שקבעת עבר. עדכן אותו במסך המבחנים.' };
  const days = dl - 2;
  if (days < 1) return { text: dl === 0 ? 'המבחן היום: חזרות קצרות בלבד, בלי חומר חדש.' : `המבחן בעוד ${dl === 1 ? 'יום' : 'יומיים'}. עבור על מה שנשאר כמה שאפשר, ותן עדיפות לבוחנים ולטעויות.` };
  const per = Math.max(1, Math.ceil(rem / days)), end = new Date(); end.setDate(end.getDate() + Math.min(days, Math.ceil(rem / per)));
  return { text: `קצב מומלץ: ${per === 1 ? 'חלק אחד' : `${per} חלקים`} ביום (כ-${per * partMin()} דק') · ${every(per, per)} · סיום עד ${fmtDay(end)}, יומיים לפני המבחן` };
}

// ---------- מפה מצוירת: כביש מתפתל דרך מרכזי הצמתים (.jr-n), מחושב אחרי הפריסה
function drawRoad(el) {
  if (!el) return;
  const draw = () => {
    if (!el.isConnected) return;
    const svg = el.querySelector('.jr-svg'), box = el.getBoundingClientRect();
    const pts = [...el.querySelectorAll('.jr-n')].map(n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top]; });
    if (pts.length < 2 || !box.width) { svg.innerHTML = ''; return; }
    let d = `M${pts[0][0].toFixed(1)},${(pts[0][1] - 26).toFixed(1)}L${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], my = (y0 + y1) / 2; d += `C${x0.toFixed(1)},${my.toFixed(1)} ${x1.toFixed(1)},${my.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`; }
    const last = pts[pts.length - 1]; d += `L${last[0].toFixed(1)},${(last[1] + 26).toFixed(1)}`;
    svg.setAttribute('viewBox', `0 0 ${box.width.toFixed(0)} ${box.height.toFixed(0)}`);
    svg.setAttribute('width', box.width.toFixed(0)); svg.setAttribute('height', box.height.toFixed(0));
    svg.innerHTML = `<path class="jr-edge" d="${d}"/><path class="jr-asph" d="${d}"/><path class="jr-dash" d="${d}"/>`;
  };
  draw();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(draw) : null; ro?.observe(el);
  document.fonts?.ready.then(draw).catch(() => {});
  setCleanup(() => ro?.disconnect());
}
// הערכת גודל וזמן: כ-30 שניות לשאלה, לפי מה שבאמת נשאר בתחנה (שאלות שלא נענו + טעויות לתיקון)
const SEC_PER_Q = 30;
// לא יותר מגודל התחנה (טעויות בשאלות העברה מחוץ לתחנה לא "מגדילות" אותה)
const stLeft = s => s.done ? s.total : Math.min(s.total, s.total - s.answered + s.wrong);
const stEst = s => { const n = stLeft(s); return `כ-${n} שאלות · כ-${Math.max(1, Math.round(n * SEC_PER_Q / 60))} דק'`; };
// החלק הנוכחי בסבב הלימוד: גודלו, כמה כבר נענו בו וכמה נשארו
const partInfo = s => { const start = (s.part - 1) * PART, size = Math.max(0, Math.min(PART, s.total - start)), done = Math.min(size, Math.max(0, s.answered - start)); return { size, done, rem: size - done }; };
// יחידת הלימוד היומיומית: חלק של כ-15 שאלות (לא כל התחנה)
// שורת פרטים "א · ב · ג" → תגיות קטנות שאפשר לסרוק בעין; הטקסט עצמו לא משתנה
const chips = (t, cls = '') => { const [h, ...r] = t.split(' · '); return `<span class="mchips ${cls}"><span class="mchip lead">${h}</span>${r.map(x => `<span class="mchip">${x}</span>`).join('')}</span>`; };
const partEst = s => { const r = s.phase === 'fix' ? s.wrong : partInfo(s).rem || PART; return `חלק ${s.part} מתוך ${s.parts} · ${plural(r, 'שאלה אחת', 'שאלות')} · כ-${Math.max(1, Math.round(r * SEC_PER_Q / 60))} דק'`; };
const jrStateTag = (cls, open) => cls === 'cur' ? `<em>${open ? 'באמצע' : 'הצעד הבא'}</em>` : '';

// ---------- המסלול המלא / המסלול המהיר: מתג בראש המפה (רק כשיש מסלול מהיר לרישיון)
const jSize = j => j.stations.reduce((t, s) => t + s.ids.length, 0);
function trackSeg(j) {
  const f = jOf('fast'); if (!f.S) return '';
  const cur = j.fast ? 'fast' : 'full';
  return `<div class="seg jr-seg" role="radiogroup" aria-label="בחירת מסלול">${[['full', 'map', 'המסלול המלא'], ['fast', 'zap', 'המסלול המהיר']].map(([k, i, t]) => `<button type="button" role="radio" aria-checked="${cur === k}" class="${cur === k ? 'on' : ''}" data-track="${k}">${ic(i)}<span>${t}</span></button>`).join('')}</div>
    ${j.fast ? `<p class="hint jr-save">${ic('zap')}<span>כ-${jSize(f)} שאלות במקום ${jSize(jOf('full'))}</span></p>` : ''}`;
}
// ---------- מפת הלמידה (#map)
function map() {
  const o = jOverview(), { j, ss, cur } = o;
  if (!j.S) { view(`<h1>המסלול</h1><p class="lede">אין שאלות לרישיון הזה.</p>`); return; }
  const R = jrec(), pace = jPace(o);
  let k = 0;
  const node = x => {
    const { st, s } = x, cls = s.done ? 'done' : x === cur ? 'cur' : s.started ? 'prog' : 'next';
    const mark = s.done ? `<span class="sg green jr-n">${ic('check')}</span>` : `<span class="sg jr-n jr-num ${cls}"><b class="num">${st.n}</b></span>`;
    const sub = s.done ? `${pct(s.firstTry)} נכון בניסיון הראשון` : s.started ? (s.phase === 'fix' ? `סבב תיקון: ${plural(s.wrong, 'שאלה אחת נשארה', 'שאלות נשארו')}` : `חלק ${s.part}/${s.parts} · נשארו ${stEst(s)}`)
      : `${stEst(s)} · ${s.parts === 1 ? 'חלק אחד' : `${s.parts} חלקים`}`;
    return `<a class="jr-st ${cls}" href="${stHref(st.n)}" style="--o:${WAVE[k++ % 4]}">${mark}<span class="jr-lbl">${jrStateTag(cls, o.open)}<b>${esc(st.title)}</b><small>${sub}</small>${s.started && !s.done ? `<span class="meter"><i style="width:${pct(s.progress)}"></i></span>` : ''}</span></a>`;
  };
  const rest = w => {
    const c = R.cp['w' + w];
    return `<a class="jr-st jr-rest" href="#exammap/w${w}" style="--o:${WAVE[k++ % 4]}"><span class="sg jr-n jr-restn">${ic(w < j.weeks ? 'coffee' : 'flag')}</span><span class="jr-lbl"><b>בוחן קצר על השבוע</b><small>${c ? `בוחן: <bdi>${c.s}/${c.n}</bdi>${c.b >= cpNeed(c.n) ? ' · עבר' : ''}` : 'שאלות מתחנות השבוע, בתנאי מבחן'}</small></span></a>`;
  };
  const weeks = j.fast ? `<section class="jr-week" aria-label="המסלול המהיר">${ss.map(node).join('')}</section>` : Array.from({ length: j.weeks }, (_, w) => {
    const xs = ss.slice(w * 6, w * 6 + 6), d = xs.filter(x => x.s.done).length;
    return `<section class="jr-week" aria-label="שבוע ${w + 1}"><h2 class="jr-wk"><span>שבוע ${w + 1}</span><small>תחנות <bdi>${xs[0].st.n}–${xs[xs.length - 1].st.n}</bdi> · ${d}/${xs.length}</small></h2>${xs.map(node).join('')}${rest(w + 1)}</section>`;
  }).join('');
  const m = view(`<h1>המסלול</h1>${trackSeg(j)}<p class="sub">${j.fast ? `רק מה שחדש למי שיש לו רקע: ${j.S} תחנות.` : `כל החומר ב-${j.S} תחנות, מהקל לקשה.`}</p>
    <section class="panel jr-pacep"><div class="jr-top"><b>${o.done}/${j.S} תחנות</b><span class="mute">${o.doneToday ? `היום: ${plural(o.doneToday, 'תחנה אחת', 'תחנות')}` : ''}</span></div>
      <span class="meter green"><i style="width:${pct(o.done / j.S)}"></i></span>
      <p class="hint jr-pace">${ic('calendar-clock')}<span>${esc(pace.text)}</span></p>
      ${daysLeft() == null ? `<a class="btn sm ghost" href="#exammap">${ic('calendar-days')} קביעת תאריך מבחן</a>` : ''}
      ${how(j.fast ? `<p>במסלול המהיר רק מה שמי שיש לו רקע עוד לא יודע: השאלות הקשות, תמרורים פחות מוכרים, מספרים, ומה שמיוחד לרישיון ${esc(lic().id)}.</p><p>מה שענית כאן נשמר לחזרות, בדיוק כמו במסלול המלא. אפשר לעבור מסלול בכל רגע.</p>`
        : `<p>התחנות מסודרות מהקל לקשה: מתחילים בתמרורים נפוצים ובזכות קדימה, ומסיימים במספרים, במשקלים ובכללים המיוחדים לרישיון.</p><p>אפשר לפתוח כל תחנה, גם לא לפי הסדר. שום דבר לא נעול.</p>`)}</section>
    ${cur ? `<a class="plate jr-plate" href="${stHref(cur.st.n)}">${ic(o.open ? 'play' : 'milestone')}<span><b>${o.open ? 'להמשיך' : 'התחנה הבאה'}: ${esc(cur.st.title)}</b><small>תחנה ${cur.st.n} מתוך ${j.S}</small></span>${ic('chevron-left')}</a>` : ''}
    <div class="jr-map" id="jrmap"><svg class="jr-svg" aria-hidden="true"></svg>${weeks}</div>
    ${rstFoot('path')}`);
  drawRoad(m.querySelector('#jrmap'));
  m.querySelectorAll('[data-track]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-checked') === 'true') return; setTrack(b.dataset.track); sfx('tap'); TK = chosenTrack(); map(); app.querySelector(`[data-track="${b.dataset.track}"]`)?.focus(); });
  const c = m.querySelector('.jr-st.cur');
  if (c && cur.st.n > 3) requestAnimationFrame(() => c.scrollIntoView({ block: 'center' }));
}

// ---------- תחנה (#station/n)
const warmed = {}; // לפי מסלול/רישיון + תחנה (bk():n)
function warmupQs(n) {
  const now = Date.now(), ids = journey().stations.slice(0, n - 1).flatMap(s => s.ids);
  return ids.filter(id => { const it = state.items[id]; return it?.box > 0 && it.due <= now; })
    .sort((a, b) => retrievability(a, now) - retrievability(b, now)).slice(0, 8).map(qById).filter(Boolean);
}
function station(arg) {
  const j = journey(), n = parseInt(String(arg ?? '').replace(/^f/, ''), 10), st = j.stations[n - 1], sub = String(arg ?? '').split('/')[1];
  if (!st) { fallback('#map'); return map(); }
  // חזרה מכלי: /go – ממשיכים את הזרימה בדיוק מאיפה שעצרה; /break – חזרה למסך סוף החלק
  if (sub === 'go' || sub === 'break') {
    const p = sub === 'go' ? getPend(`${stHref(n)}/go`) : null;
    history.replaceState(null, '', `${stHref(n)}`);
    const s0 = stStat(st);
    if (sub === 'break' && s0.phase === 'learn' && s0.answered % PART === 0) return partDone(n, null, s0.part - 1, s0.parts);
    // המשוב שהיה פתוח כשיצאו לכלי: אותה שאלה, אותה תשובה ואותו סדר – ואז ממשיכים
    if (p) return resumePend(n, p);
    if (sub === 'go' && !s0.done) return s0.phase === 'fix' ? fixRound(n) : stationRun(n);
  }
  const s = stStat(st), cs = st.concepts.map(k => C[k]).filter(Boolean);
  const prev = j.stations.slice(0, n - 1).find(x => !stStat(x).done);
  const due = s.done ? 0 : warmupQs(n).length, nx = j.stations[n];
  const step = (on, ok, icon, t, d) => `<li class="${ok ? 'ok' : on ? 'on' : ''}">${sg(ok ? 'green' : on ? 'circle' : 'square', ok ? 'check' : icon)}<span><b>${t}</b><small>${d}</small></span></li>`;
  const learnOk = s.answered >= s.total, pi = partInfo(s);
  const steps = `<ol class="jr-flow" aria-label="שלבי התחנה">
    ${step(!!due, false, 'refresh-cw', 'חימום', due ? `${plural(due, 'חזרה אחת', 'חזרות')} מתחנות קודמות` : 'אין חזרות שמחכות. מדלגים.')}
    ${step(!s.started, s.started, 'lightbulb', 'מה לומדים בתחנה', cs.length ? `${plural(cs.length, 'כלל אחד', 'כללים')}, למטה` : 'טיפים לנושא, למטה')}
    ${step(!learnOk, learnOk, 'list-checks', 'סבב לימוד', `נענו <bdi>${s.answered}/${s.total}</bdi> · ${s.parts === 1 ? 'חלק אחד' : `${s.parts} חלקים`} של כ-${PART} שאלות + חזרות`)}
    ${step(s.phase === 'fix', learnOk && !s.wrong, 'refresh-cw', 'סבב תיקון', s.missed ? `${plural(s.missed, 'טעות אחת', 'טעויות')} · ${s.wrong ? `${s.wrong} עוד לתקן` : 'כולן תוקנו'}` : 'כל טעות חוזרת עד שתענה עליה נכון')}
    ${step(false, s.done, 'trophy', 'סיכום', s.done ? 'התחנה הושלמה' : 'מה אתה כבר יודע ומה עוד חלש')}</ol>`;
  const plate = s.done ? (nx ? `<a class="plate" href="${stHref(n + 1)}">${ic('milestone')}<span><b>התחנה הבאה: ${esc(nx.title)}</b><small>תחנה ${n + 1}</small></span>${ic('chevron-left')}</a>`
      : `<a class="plate green" href="#exammap">${ic('flag')}<span><b>למבחנים</b><small>סיימת את כל התחנות</small></span>${ic('chevron-left')}</a>`)
    : `<button class="plate sticky-go" id="go" type="button">${ic('play')}<span><b>${s.phase === 'new' ? (cs.length ? 'הבנתי, לשאלות' : 'להתחיל את התחנה') : s.phase === 'fix' ? 'לסבב התיקון' : `להמשיך: חלק ${s.part} מתוך ${s.parts}`}</b>
      <small>${s.phase === 'fix' ? plural(s.wrong, 'שאלה אחת', 'שאלות') : `${due && !(warmed[bk() + ':' + n] > Date.now() - 3600e3) ? 'חימום קצר, ואז ' : ''}${pi.done ? `נשארו ${pi.rem} שאלות בחלק` : `${pi.rem} שאלות`} + חזרות. אפשר לעצור באמצע`}</small></span>${ic('chevron-left')}</button>`;
  // איפוס התחנה: רק כשיש בה התקדמות. אפשרות: גם ההיסטוריה של השאלות שלה (החזרה המרווחת והתשובות)
  const stRst = stRec(n)?.a?.length || stRec(n)?.x?.length ? `<div class="rst-st"><p class="hint">רוצה להתחיל את התחנה מההתחלה?</p>${rstBtn('station:' + n, 'אפס תחנה', '<label class="rst-opt"><input type="checkbox" data-reset-opt> גם את ההיסטוריה של השאלות בתחנה</label>')}</div>` : '';
  const topics = [...new Set(st.ids.map(id => qById(id)?.t).filter(Boolean))];
  const cards = `<h2>מה לומדים בתחנה</h2><div class="jr-cards">${cs.length ? `<p class="hint">${s.started ? 'הכללים של התחנה, לרענון.' : 'קרא קודם את הכללים, ואז לשאלות.'}</p>${cs.map((c, i) => conceptCard(c, !s.started && i === 0, false, false)).join('')}`
    : topics.map(t => `<div class="block"><div class="facet">${topicSg(t)}<span><b>${esc(TOPICS[t].title)}:</b> ${GENERIC[t]}</span></div></div>`).join('')}</div>`;
  const m = view(`<a href="#map" class="back">${ic('chevron-right')} המסלול</a>
    <header class="jr-head"><span class="jr-plate-n num" aria-hidden="true">${n}</span><div><small>${j.fast ? 'המסלול המהיר' : `שבוע ${st.week}`} · תחנה ${n} מתוך ${j.S}</small><h1>${esc(st.title)}</h1><small class="jr-est">${ic('clock')} ${s.done ? `${s.total} שאלות` : s.phase === 'fix' ? `סבב תיקון: ${plural(s.wrong, 'שאלה אחת', 'שאלות')}` : `${partEst(s)}. אפשר לעצור בסוף כל חלק`}</small></div>${sayBtn('הקראת התחנה', { target: '.jr-head h1, .jr-can, .jr-cards .concept[open] .rule, .jr-cards .concept[open] .facet, .jr-cards .block' })}</header>
    <p class="jr-can">${ic('target')}<span><b>אחרי התחנה:</b> ${esc(st.can)}.</span></p>
    ${prev && !s.done ? `<a class="panel tint-amber jr-soft" href="${stHref(prev.n)}">${ic('info')}<span>כדאי קודם את תחנה ${prev.n}: ${esc(prev.title)}. אפשר גם להמשיך כאן.</span></a>` : ''}
    <section class="panel jr-prog"><div class="jr-top"><small>${s.done ? 'התחנה הושלמה' : `נענו <bdi>${s.answered}/${s.total}</bdi>${s.wrong ? ` · ${s.wrong} לתיקון` : ''}`}</small></div><span class="meter ${s.done ? 'green' : ''}"><i style="width:${pct(s.progress)}"></i></span>${how(steps + stRst, 'מה קורה בתחנה?')}</section>
    ${s.started || s.done ? plate + cards : cards + plate}
    ${s.done ? `<div class="duo"><button class="btn ghost" id="sum" type="button">${ic('trophy')} סיכום התחנה</button><button class="btn ghost" id="rev" type="button">${ic('refresh-cw')} חזרה על התחנה</button></div>` : ''}`);
  m.querySelector('#go')?.addEventListener('click', () => stationRun(n));
  m.querySelector('#sum')?.addEventListener('click', () => stationSummary(n));
  m.querySelector('#rev')?.addEventListener('click', () => {
    const now = Date.now(), miss = new Set(stRec(n)?.m || []);
    const qs = st.ids.map(qById).filter(Boolean).map(q => [(miss.has(q.id) ? 0 : 1) + retrievability(q.id, now) + Math.random() * 0.2, q]).sort((a, b) => a[0] - b[0]).slice(0, PART).map(x => x[1]);
    runSession(shuffle(qs), { mode: 'practice', title: `חזרה · תחנה ${n}`, back: `${stHref(n)}` });
  });
  setCleanup(() => { document.onkeydown = null; });
}
// מסמן תשובה בתחנה. סבב לימוד: נענתה (+טעות ראשונה). סבב תיקון: תשובה נכונה מוציאה מרשימת התיקון
function stMark(n, r, fixing) {
  const st = journey().stations[n - 1], id = r.q.id;
  if (!st) return;
  const rec = stRec(n, true);
  // שאלה מחוץ לתחנה (בדיקת העברה, או שאלה כזו בסבב התיקון): טעות נכנסת לתיקון, תשובה נכונה בסבב התיקון מוציאה
  if (!st.ids.includes(id)) {
    if (!r.ok && !fixing && r.q._transfer) { rec.x ||= []; if (!rec.x.includes(id)) rec.x.push(id); }
    else if (fixing && r.ok && rec.x) rec.x = rec.x.filter(x => x !== id);
  } else if (r.q._transfer) return;
  else if (!rec.a.includes(id)) { rec.a.push(id); if (!r.ok) { rec.m.push(id); rec.w.push(id); } }
  else if (fixing && r.ok) rec.w = rec.w.filter(x => x !== id);
  if (!rec.d && stStat(st).done) rec.d = Date.now();
  save();
}
function stationRun(n) {
  const st = journey().stations[n - 1]; if (!st) return go('#map');
  const s = stStat(st), back = `${stHref(n)}`;
  if (s.done) return stationSummary(n);
  // (א) חימום: עד 8 חזרות שהגיע זמנן מתחנות קודמות – פעם אחת בישיבה
  if (!(warmed[bk() + ':' + n] > Date.now() - 3600e3)) {
    warmed[bk() + ':' + n] = Date.now();
    const wq = warmupQs(n);
    if (wq.length) return runSession(wq, { mode: 'practice', title: 'חימום · חזרות מתחנות קודמות', back, noTransfer: true, ret: { href: `${stHref(n)}/go`, label: `חזרה לתחנה ${n}` }, pend: 'warm', onEnd: () => stationRun(n) });
  }
  // (ג) סבב לימוד בחלקים של כ-15 (+ שאלות העברה אחרי טעות)
  if (s.answered < s.total) {
    // רק מה שנשאר בחלק הנוכחי, והמונה ממשיך מאיפה שעצרת (7/15 אחרי הפסקה)
    const pi = partInfo(s), a = new Set(stRec(n)?.a || []), part = st.ids.filter(id => !a.has(id)).slice(0, pi.rem || PART).map(qById).filter(Boolean);
    const k = s.part, K = s.parts;
    return runSession(part, { mode: 'practice', write: !!state.settings.writeMode, title: `תחנה ${n} · חלק ${k}/${K}`, back, ret: { href: `${stHref(n)}/go`, label: `חזרה לתחנה ${n} · חלק ${k}` }, pend: 'learn', base: pi.rem ? pi.done : 0, onAnswer: r => stMark(n, r, false), onEnd: res => partDone(n, res, k, K) });
  }
  return fixIntro(n);
}
function resumePend(n, p) {
  const q = { ...qById(p.id), ...(p.tr ? { _transfer: true } : {}) }, st = journey().stations[n - 1], s = stStat(st), back = `${stHref(n)}`;
  const ret = { href: `${stHref(n)}/go`, label: `חזרה לתחנה ${n}` };
  // חימום: השאלה, ואז התחנה
  if (p.ctx === 'warm') return runSession([q], { mode: 'practice', title: 'חימום · חזרות מתחנות קודמות', back, noTransfer: true, ret, pend: 'warm', restore: p, onEnd: () => stationRun(n) });
  // סבב תיקון: השאלה קודם, ואחריה מה שעוד פתוח
  if (p.ctx === 'fix') return fixRound(n, p);
  // סבב לימוד: השאלה + מה שנשאר בחלק שלה. אם היא סגרה חלק (או את כל הסבב) – רק היא, ואז מסך סוף החלק
  const K = s.parts, k = Math.min(K, Math.ceil(s.answered / PART)) || 1, edge = s.answered >= s.total || s.answered % PART === 0;
  const a = new Set(stRec(n)?.a || []), pi = partInfo(s);
  const rest = edge ? [] : st.ids.filter(id => !a.has(id)).slice(0, pi.rem).map(qById).filter(Boolean);
  const done = edge ? (s.answered - (k - 1) * PART) - 1 : pi.done - 1;
  return runSession([q, ...rest], { mode: 'practice', write: !!state.settings.writeMode, title: `תחנה ${n} · חלק ${k}/${K}`, back, ret: { href: `${stHref(n)}/go`, label: `חזרה לתחנה ${n} · חלק ${k}` }, pend: 'learn', restore: p,
    base: Math.max(0, done), onAnswer: r => stMark(n, r, false), onEnd: res => partDone(n, res, k, K) });
}
function partDone(n, res, k, K) {
  const st = journey().stations[n - 1], s = stStat(st);
  if (s.answered >= s.total) return s.wrong ? fixIntro(n) : stationSummary(n, true);
  // תוצאת החלק כולו (גם מה שנענה לפני הפסקה), לפי סדר המענה בתחנה – לא רק הישיבה האחרונה
  const rec = stRec(n) || { a: [], m: [] }, ids = rec.a.filter(id => st.ids.includes(id)).slice((k - 1) * PART, k * PART);
  const mine = ids, ok = ids.filter(id => !(rec.m || []).includes(id)).length;
  sfx('done');
  const m = view(`<div class="center jr-break">${sg('green', 'check', 'lg')}<h1>חלק ${k} מתוך ${K} הושלם</h1>
      <p class="lede" style="margin-inline:auto">בחלק הזה: <bdi>${ok}/${mine.length}</bdi> נכון בניסיון הראשון.</p></div>
    <section class="panel"><span class="meter"><i style="width:${pct(s.progress)}"></i></span><p class="hint">בתחנה הזו נשארו ${plural(s.total - s.answered, 'שאלה אחת', 'שאלות')}${s.wrong ? ` + ${s.wrong} לתיקון` : ''}. אפשר לעצור עכשיו ולהמשיך בדיוק מכאן.</p></section>
    ${breakCard(n, k)}
    <button class="plate" id="go" type="button">${ic('play')}<span><b>לחלק ${s.part}</b><small>${plural(partInfo(s).rem, 'שאלה אחת', 'שאלות')}</small></span>${ic('chevron-left')}</button>
    <div class="duo"><a class="btn ghost" href="#map">${ic('map')} למפה</a><a class="btn ghost" href="#home">${ic('house')} לבית</a></div>`);
  bindBreak(m);
  m.querySelector('#go').onclick = () => stationRun(n);
}
// (ד) סבב תיקון: כל טעות חוזרת עד שנענית נכון פעם אחת
function fixIntro(n) {
  const s = stStat(journey().stations[n - 1]);
  if (!s.wrong) return stationSummary(n, true);
  const m = view(`<div class="center jr-break">${sg('amber', 'refresh-cw', 'lg')}<h1>סבב תיקון</h1>
      <p class="lede" style="margin-inline:auto">${plural(s.wrong, 'שאלה אחת', 'שאלות')} בתחנה ${n} עוד לא ${s.wrong === 1 ? 'נענתה' : 'נענו'} נכון. כל אחת חוזרת עד שתענה עליה נכון פעם אחת, ואז התחנה הושלמה.</p></div>
    <button class="plate" id="go" type="button">${ic('target')}<span><b>לתקן ${s.wrong === 1 ? 'אותה' : 'אותן'}</b><small>עם הסבר מלא אחרי כל תשובה</small></span>${ic('chevron-left')}</button>
    <div class="duo"><a class="btn ghost" href="#map">${ic('map')} למפה</a><a class="btn ghost" href="${stHref(n)}">${ic('milestone')} לתחנה</a></div>`);
  m.querySelector('#go').onclick = () => fixRound(n);
}
function fixRound(n, p) {
  const rec = stRec(n, true), pq = p && qById(p.id);
  const qs = shuffle(rec.w.concat(rec.x || []).filter(id => id !== pq?.id).map(qById).filter(Boolean));
  if (pq) qs.unshift(pq); // חזרה מכלי: השאלה שהמשוב שלה היה פתוח, קודם
  if (!qs.length) { rec.w = []; rec.x = []; save(); return stationSummary(n, true); }
  runSession(qs, { mode: 'practice', title: `תחנה ${n} · סבב תיקון`, back: `${stHref(n)}`, noTransfer: true, ret: { href: `${stHref(n)}/go`, label: `חזרה לתחנה ${n} · סבב תיקון` }, pend: 'fix', restore: pq ? p : null, onAnswer: r => stMark(n, r, true),
    onEnd: () => (stStat(journey().stations[n - 1]).wrong ? fixIntro(n) : stationSummary(n, true)) });
}
// (ה) סיכום: מה אתה כבר יודע (≥80% בניסיון הראשון), מה עוד חלש, והתחנה הבאה
function stationSummary(n, fresh, played) {
  const j = journey(), st = j.stations[n - 1], s = stStat(st), miss = new Set(stRec(n)?.m || []), nx = j.stations[n];
  // רגע לפני הסיכום: משחק כללים של 30 שניות על כללי מסלול הכללים שבתחנה (פעם אחת, אפשר לדלג)
  if (fresh && s.done && !played) {
    const key = `${bk()}:${n}:0`, rs = stationRules(st);
    if (rs.length && !wst().br[key]) { const items = gameItems(spacedOrder(rs, wst().rq), 3); if (items.length) return rulesIntro(n, rs, items, key); }
  }
  const by = {};
  st.ids.forEach(id => { const k = qById(id)?.k.find(x => C[x]); if (!k) return; const a = by[k] ||= [0, 0]; a[1]++; if (!miss.has(id)) a[0]++; });
  const rows = Object.entries(by).filter(([, [, t]]) => t >= 2).map(([k, [ok, t]]) => [k, ok / t, t]);
  const good = rows.filter(r => r[1] >= 0.8).sort((a, b) => b[2] - a[2]).slice(0, 4), weak = rows.filter(r => r[1] < 0.8).sort((a, b) => a[1] - b[1]).slice(0, 4);
  const row = ([k, p, t], bad) => `<a class="rowi" href="#concept/${k}">${topicSg(C[k].topic)}<span class="t"><b>${esc(C[k].title)}</b><small>${pct(p)} נכון בניסיון הראשון · ${t} שאלות</small><span class="meter ${bad ? 'red' : 'green'}"><i style="width:${pct(bad ? 1 - p : p)}"></i></span></span>${ic('chevron-left', 'chev')}</a>`;
  if (fresh && s.done) sfx('pass');
  const weekEnd = !j.fast && s.done && (n % 6 === 0 || n === j.S);
  // חצי מהמסלול: פעם אחת בלבד, כרטיס רגוע בסיכום (לא חלון קופץ)
  const midAsk = fresh && s.done && n === Math.ceil(j.S / 2) && canAsk() && !state.plan?.sup?.m && !state.plan?.sup?.no;
  if (midAsk) { supRec().m = Date.now(); save(); }
  // סוף המסלול: פעם אחת, כרטיס בסיכום התחנה האחרונה → דף הפינוק בגרסת "סוף הדרך" (שואל אם כבר עבר את המבחן)
  const endAsk = fresh && s.done && n === j.S && !nx && canAsk() && !state.plan?.sup?.e;
  if (endAsk) { supRec().e = Date.now(); save(); }
  view(`<a href="#map" class="back">${ic('chevron-right')} המסלול</a>
    <div class="center">${sg(s.done ? 'green' : 'amber', s.done ? 'trophy' : 'clock', 'lg')}<h1>${s.done ? `תחנה ${n} הושלמה` : `תחנה ${n} עוד לא הושלמה`}</h1><p class="lede" style="margin-inline:auto">${esc(st.title)}</p>${sayBtn('הקראת הסיכום', { target: 'main .center h1, main .center .lede, main .stat3, main h2, main .rows .t b, main .jr-soft' })}</div>
    <section class="panel"><div class="stat3"><div><b>${pct(s.firstTry)}</b><small>נכון בניסיון הראשון</small></div><div><b>${Math.max(0, s.fixedMain)}</b><small>טעויות שתוקנו</small></div><div><b class="${s.wrong ? 'badt' : ''}">${s.wrong}</b><small>עוד לתקן בתחנה</small></div></div></section>
    ${good.length ? `<h2>מה אתה כבר יודע</h2><div class="rows">${good.map(r => row(r, false)).join('')}</div>` : ''}
    ${weak.length ? `<h2>מה עוד חלש</h2><p class="hint">השאלות האלה יחזרו בחזרות לפי הזמן שנקבע להן בזיכרון (בחימום של תחנה או בתרגול החופשי), לא מיד.</p><div class="rows">${weak.map(r => row(r, true)).join('')}</div>` : ''}
    ${midAsk ? `<section class="panel sup-mid">${sg('amber', 'heart')}<div><b>עברת חצי מהמסלול!</b><p>${esc(APP_NAME)} חינמית ובלי פרסומות. אם היא עוזרת לך, אפשר לפנק את צוות הפיתוח.</p><div class="duo"><a class="btn sm" href="#support/mid">${ic('heart')} לפנק</a><button class="btn sm quiet" type="button" id="mid-no">לא עכשיו</button></div></div></section>` : ''}
    ${endAsk ? `<section class="panel sup-mid">${sg('amber', 'flag')}<div><b>הגעת לסוף המסלול! 🏁</b><p>עשית את כל הדרך. אם האפליקציה עזרה לך, זה הרגע לפנק את צוות הפיתוח.</p><div class="duo"><a class="btn sm" href="#support/end">${ic('heart')} לפנק</a><button class="btn sm quiet" type="button" id="mid-no">לא עכשיו</button></div></div></section>` : ''}
    ${weekEnd ? `<a class="panel tint-amber jr-soft" href="#exammap/w${st.week}">${sg('amber', 'list-checks')}<span><b>סיימת את שבוע ${st.week}</b><br><small>עכשיו: בוחן שבוע ${st.week} קצר, שאלות מתחנות השבוע בתנאי מבחן.</small></span></a>` : ''}
    ${!s.done ? `<a class="plate" href="${stHref(n)}">${ic('play')}<span><b>להשלים את התחנה</b><small>${s.wrong ? `סבב תיקון: ${plural(s.wrong, 'שאלה אחת', 'שאלות')}` : `נענו ${s.answered}/${s.total}`}</small></span>${ic('chevron-left')}</a>`
      : nx ? `<a class="plate" href="${stHref(n + 1)}">${ic('milestone')}<span><b>התחנה הבאה: ${esc(nx.title)}</b><small>תחנה ${n + 1} מתוך ${j.S}</small></span>${ic('chevron-left')}</a>`
      : `<a class="plate green" href="#exammap">${ic('flag')}<span><b>למבחנים</b><small>סיימת את כל התחנות</small></span>${ic('chevron-left')}</a>`}
    <div class="duo"><a class="btn ghost" href="#map">${ic('map')} המסלול</a><a class="btn ghost" href="#home">${ic('house')} לבית</a></div>`);
  app.querySelector('#mid-no')?.addEventListener('click', e => { supRec().no = Date.now(); save(); e.target.closest('.sup-mid').remove(); });
}

function rulesIntro(n, rs, items, key) {
  const done = v => { wst().br[key] = v; save(); };
  const m = view(`<div class="center jr-break">${sg('amber', 'dices', 'lg')}<h1>רגע לפני הסיכום</h1>
      <p class="lede" style="margin-inline:auto">משחק כללים קצר, כ-30 שניות: ${plural(items.length, 'שאלה אחת', 'שאלות')} על ${rs.length === 1 ? 'הכלל' : 'הכללים'} של התחנה.</p></div>
    <ul class="rg-rules">${rs.map(c => `<li>${topicSg(c.topic)}<span>${esc(c.title)}</span></li>`).join('')}</ul>
    <button class="plate" id="rg-go" type="button">${ic('dices')}<span><b>לשחק</b><small>נכון ברצף = בונוס</small></span>${ic('chevron-left')}</button>
    <button class="btn quiet wide" id="rg-skip" type="button" style="margin-top:8px">דלג לסיכום</button>`);
  m.querySelector('#rg-skip').onclick = () => { done('rules-'); stationSummary(n, true, true); };
  // "שיחקתי" נרשם רק אחרי תשובה ראשונה במשחק: כניסה ויציאה בלי לענות לא מדלגות על המשחק בפעם הבאה
  m.querySelector('#rg-go').onclick = () => { playGame(items, { title: `כללי תחנה ${n}`, back: `${stHref(n)}`, onFirst: () => done('rules+'), onEnd: r => {
    toast(`${r.ok}/${r.n} במשחק הכללים · ${r.pts} נקודות`, r.ok >= Math.ceil(r.n / 2) ? 'ok' : 'info', 2600);
    stationSummary(n, true, true); } }); };
}

// ---------- מפת המבחנים (#exammap, #exammap/wN)
const weekIds = w => journey().stations.filter(s => s.week === w).flatMap(s => s.ids);
const cpSize = w => Math.min(20, weekIds(w).length);
const cpNeed = n => Math.ceil(n * 0.85);
const cpMin = n => Math.max(5, Math.round(n * 4 / 3));
function cpQs(w) {
  const sts = journey().stations.filter(s => s.week === w), n = cpSize(w), per = Math.ceil(n / Math.max(1, sts.length));
  return shuffle(sts.flatMap(s => shuffle(s.ids).slice(0, per)).map(qById).filter(Boolean)).slice(0, n);
}
function cpOpts(cp, n) {
  const ok = /^w\d$/.test(cp || ''), w = ok ? +cp.slice(1) : 0;
  return { kind: 'cp', ...(ok ? { cp } : {}), minutes: cpMin(n), back: ok ? `#exammap/w${w}` : '#exammap', review: { need: cpNeed(n), label: ok ? `בוחן שבוע ${w}` : 'בוחן' },
    onResult: (s, total) => { if (!ok) return; const R = jrec('full'), p = R.cp[cp]; R.cp[cp] = { s, n: total, t: Date.now(), b: Math.max(s, p && p.n === total ? p.b : 0) }; } };
}
// "הצעד הבא" לפי מפת הלמידה: בוחן שבוע שהגיע זמנו (כל תחנות השבוע הושלמו והוא עוד לא עבר), אחרת התחנה הנוכחית
function nextPointer(o = jOverview()) {
  const R = jrec();
  for (let w = 1; w <= o.j.weeks; w++) {
    const xs = o.ss.slice((w - 1) * 6, w * 6), c = R.cp['w' + w];
    if (xs.length && xs.every(x => x.s.done) && !(c && c.b >= cpNeed(c.n))) return { href: `#exammap/w${w}`, icon: 'list-checks', t: `בוחן שבוע ${w}`, d: 'כל תחנות השבוע הושלמו: בוחן קצר בתנאי מבחן' };
  }
  if (o.cur) return { href: stHref(o.cur.st.n), icon: o.open ? 'play' : 'milestone', t: `תחנה ${o.cur.st.n}: ${o.cur.st.title}`, d: o.open ? `להמשיך מאיפה שעצרת · נשארו ${stEst(o.cur.s)}` : stEst(o.cur.s) };
  return { href: '#exam', icon: 'flag', t: 'מבחנים מלאים', d: 'המטרה: 3 מבחנים ברצף ב-26 ומעלה' };
}
const jStarted = (o = jOverview()) => o.ss.some(x => x.s.started || x.s.done);
const nextPlate = np => `<a class="plate jr-plate" href="${np.href}">${ic(np.icon)}<span><b>הצעד הבא: ${esc(np.t)}</b><small>${esc(np.d)}</small></span>${ic('chevron-left')}</a>`;
const fullStreak = () => { const ex = myExams(); let k = 0; for (let i = ex.length - 1; i >= 0 && ex[i].s >= 26; i--) k++; return k; };
function examNodes(o) {
  const { j } = o, R = jrec(), ex = myExams(), W = j.weeks, S = j.S, streak = fullStreak();
  const opt = jStarted(o) && !state.plan?.diag; // כבר בתחנות: האבחון לא חובה, וה"הצעד הבא" עובר למסלול
  const N = [{ shape: 'circle', icon: 'gauge', t: 'בדיקת פתיחה', d: opt ? 'כבר התחלת את התחנות, אז אפשר לדלג.' : 'כ-26 שאלות, כדי לדעת מאיפה מתחילים. בלי ציון.', after: 0, done: !!state.plan?.diag, opt, res: state.plan?.diag ? 'בוצע' : '', href: '#practice/diag' }];
  for (let w = 1; w <= W; w++) {
    const c = R.cp['w' + w], n = cpSize(w), a = (w - 1) * 6 + 1, b = Math.min(S, w * 6);
    N.push({ shape: 'amber', icon: 'list-checks', t: `בוחן שבוע ${w}`, d: `${n} שאלות, ${cpMin(n)} דקות. היעד: ${cpNeed(n)} נכונות.`, after: b,
      done: !!c && c.b >= cpNeed(c.n), res: c ? `אחרון ${c.s}/${c.n} · שיא ${c.b}/${c.n}` : '', href: `#exammap/w${w}` });
    if (w === Math.min(2, W)) N.push({ shape: 'oct', icon: 'flag', t: 'מבחן מלא ראשון', d: '30 שאלות, 40 דקות. רק להכיר את התחושה.', after: b, done: ex.length >= 1, res: ex.length ? `אחרון ${ex[ex.length - 1].s}/30` : '', href: '#exam' });
  }
  N.push({ shape: 'oct', icon: 'timer', t: 'מבחנים מלאים בשלב האחרון', d: 'לפחות שניים, ואחרי כל אחד לתרגל את הטעויות.', after: W > 1 ? S - 6 : S, done: ex.length >= 3, res: ex.length ? `${Math.min(3, ex.length)}/3 מבחנים מלאים` : '', href: '#exam' });
  N.push({ shape: 'green', icon: 'trophy', t: 'מוכן למבחן', d: '3 מבחנים מלאים ברצף ב-26 ומעלה.', after: S, done: streak >= 3, res: `${Math.min(3, streak)}/3 ברצף`, href: '#exam' });
  N.push({ shape: 'circle', icon: 'moon', t: 'ערב לפני המבחן', d: 'מבחן אחד, הטעויות שלו, ולישון.', after: S, done: !!state.plan?.eve, res: state.plan?.eve ? `${nn(state.plan.eve.s)}/30` : '', href: '#eve' });
  N.push({ shape: 'green', icon: 'calendar-check', t: 'יום המבחן', d: 'מה לוקחים, חימום קצר, ולצאת בזמן.', after: S, done: false, res: '', href: '#examday' });
  return N.map((x, i) => ({ ...x, i })).sort((a, b) => a.after - b.after || a.i - b.i);
}
function exammap(arg) {
  TK = chosenTrack(); // במסלול המהיר אין בוחני שבוע, והמבחנים המלאים נפתחים בסופו
  if (/^w\d$/.test(arg || '')) return cpIntro(+arg.slice(1));
  state.plan = state.plan || {};
  const o = jOverview(), nodes = examNodes(o), draft = loadExamDraft(), pp = passProbability(pool());
  let curSet = false, k = 0;
  const rows = nodes.filter(x => !x.opt).map(x => { // אחרי שהתחלת תחנות: בדיקת הפתיחה לא מוצגת
    const ready = o.done >= x.after, cls = x.done ? 'done' : x.opt ? 'next' : ready && !curSet ? (curSet = true, 'cur') : ready ? 'next' : 'later';
    const mark = x.done ? `<span class="sg green jr-n">${ic('check')}</span>` : `<span class="sg ${x.shape} jr-n">${ic(x.icon)}</span>`;
    const when = !x.done && x.after > o.done ? `אחרי תחנה ${x.after}` : '';
    return `<a class="jr-st ${cls}" href="${x.href}" style="--o:${WAVE[k++ % 4]}">${mark}<span class="jr-lbl">${x.opt ? '<em class="opt">לא חובה</em>' : jrStateTag(cls)}<b>${esc(x.t)}</b><small>${esc(x.d)}</small>${x.res || when ? `<small class="jr-res">${[x.res, when].filter(Boolean).map(esc).join(' · ')}</small>` : ''}</span></a>`;
  }).join('');
  const pace = jPace(o), np = curSet ? null : nextPointer(o);
  const m = view(`<h1>מבחנים</h1><p class="sub">בוחן קצר אחרי כל שלב של 6 תחנות, ומבחנים מלאים בסוף.</p>
    ${draft ? resumePlate(draft) : ''}
    <section class="panel"><div class="stat3"><div><b class="num"><bdi>${o.done}/${o.j.S}</bdi></b><small>תחנות</small></div><div>${myExams().length ? `<b class="num">${pct(pp.pass || 0)}</b><small>סיכוי לעבור היום</small>` : '<b>—</b><small>סיכוי לעבור: אחרי מבחן מלא</small>'}</div><div><b class="num"><bdi>${Math.min(3, fullStreak())}/3</bdi></b><small>מבחנים ברצף ב-26+</small></div></div>
      <label class="tog"><span><b>תאריך המבחן</b><small>${esc(pace.text)}</small></span><input type="date" id="dt" min="${todayISO()}" value="${esc(state.plan.date || '')}"></label>
      ${state.plan.date && notifState() === 'default' && periodicSupported() ? `<button class="btn sm ghost" type="button" id="dt-ntf">${ic('bell')} תזכורת לפני המבחן ושאלה קצרה אחריו</button>` : ''}</section>
    ${np ? nextPlate(np) : ''}
    <div class="jr-map jr-exams" id="jrmap"><svg class="jr-svg" aria-hidden="true"></svg>${rows}</div>
    <a class="plate outline" href="#examtrack">${ic('timer')}<span><b>רוצה עוד מבחני תרגול?</b><small>לפי נושא, שאלות קשות, סבב מהיר ועוד</small></span>${ic('chevron-left')}</a>
    ${stepsHTML(arg === 'steps')}
    ${how('<p>מבחן מלא: 30 שאלות ב-40 דקות. עוברים עם 26 תשובות נכונות, כלומר מותר לטעות עד 4.</p><p>שום דבר לא נעול: אפשר לעשות כל מבחן מתי שרוצים.</p>')}
    ${rstFoot('exams')}`);
  drawRoad(m.querySelector('#jrmap'));
  m.querySelector('#resume')?.addEventListener('click', () => resumeExam());
  m.querySelector('#dt-ntf')?.addEventListener('click', async e => { const r = await askNotifications(); e.target.closest('button').remove(); toast(r === 'granted' ? 'מעולה. נשאל אותך אחרי המבחן.' : 'בלי התראות: נשאל כשתיכנס לאפליקציה אחרי המבחן.', 'info'); });
  m.querySelector('#dt').onchange = e => { state.plan.date = e.target.value || null; save(); syncExamMeta(); if (state.plan.date && notifState() === 'granted') registerPeriodic(); const y = scrollY; exammap(m.querySelector('#steps')?.open ? 'steps' : undefined); scrollTo(0, y); };
  m.querySelector('#ics-exam')?.addEventListener('click', () => {
    const d = new Date(state.plan.date + 'T08:00:00');
    downloadICS({ title: `מבחן תאוריה – ${lic().name}`, desc: 'להגיע 15 דקות לפני עם תעודה מזהה בתוקף.\nערב לפני: מבחן אחד מלא + חזרה על הטעויות.', start: d, minutes: 60, alarmMin: 24 * 60, filename: 'מבחן-תאוריה' });
  });
  if (arg === 'steps') requestAnimationFrame(() => m.querySelector('#steps')?.scrollIntoView({ block: 'start' }));
}
function cpIntro(w) {
  TK = 'full';
  const j = journey();
  if (!(w >= 1 && w <= j.weeks)) { fallback('#exammap'); return exammap(); }
  const sts = j.stations.filter(s => s.week === w), ss = sts.map(stStat), doneN = ss.filter(s => s.done).length, c = jrec().cp['w' + w];
  const n = cpSize(w), need = cpNeed(n), draft = loadExamDraft();
  const m = view(`<a href="#exammap" class="back">${ic('chevron-right')} מבחנים</a>
    <div style="display:flex;gap:14px;align-items:center">${sg('amber', 'list-checks', 'lg')}<h1 style="margin:0">בוחן שבוע ${w}</h1></div>
    <p class="sub">${n} שאלות, ${cpMin(n)} דקות. היעד: ${need} נכונות.</p>
    ${how(`<p>שאלות מתחנות ${sts[0].n}–${sts[sts.length - 1].n}. כמו מבחן אמיתי: לא רואים אם צדקת עד ההגשה, ואז מקבלים הסבר לכל טעות.</p>`)}
    ${doneN < sts.length ? `<div class="panel tint-amber jr-soft">${ic('info')}<span>כדאי אחרי תחנות השבוע (${doneN}/${sts.length}). אפשר גם עכשיו.</span></div>` : ''}
    ${c ? `<section class="panel"><div class="stat3"><div><b class="num"><bdi>${c.s}/${c.n}</bdi></b><small>בפעם האחרונה</small></div><div><b class="num"><bdi>${c.b}/${c.n}</bdi></b><small>השיא</small></div><div><b class="${c.b >= cpNeed(c.n) ? 'good' : 'badt'}">${c.b >= cpNeed(c.n) ? 'עבר' : 'עוד לא'}</b><small>${new Date(c.t).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}</small></div></div></section>` : ''}
    ${draft ? resumePlate(draft) : ''}
    <button class="plate green" id="go" type="button" style="margin-top:12px">${ic('flag')}<span><b>${c ? 'בוחן נוסף' : 'התחל בוחן'}</b><small>השעון מתחיל ברגע הלחיצה. שאלות אחרות בכל פעם</small></span>${ic('chevron-left')}</button>
    <h2>התחנות של שבוע ${w}</h2>
    <div class="rows">${sts.map((st, i) => `<a class="rowi" href="#station/${st.n}">${ss[i].done ? sg('green', 'check') : `<span class="sg square jr-num-sm num">${st.n}</span>`}<span class="t"><b>${esc(st.title)}</b><small>${ss[i].done ? `${pct(ss[i].firstTry)} נכון בניסיון הראשון` : ss[i].started ? `נענו ${ss[i].answered}/${ss[i].total}` : 'עוד לא התחלת'}</small></span>${ic('chevron-left', 'chev')}</a>`).join('')}</div>`);
  m.querySelector('#resume')?.addEventListener('click', () => resumeExam());
  m.querySelector('#go').onclick = () => { const dr = loadExamDraft(); if (dr && !confirm('יש מבחן מושהה. הבוחן יחליף אותו כשתענה על השאלה הראשונה. להמשיך?')) return; const qs = cpQs(w); runExam(qs, cpOpts('w' + w, qs.length)); };
}

// ---------- הכוונה ראשונה (#start): פעם אחת אחרי בחירת רישיון; נפתחת שוב מההגדרות
function start(arg) {
  if (!state.journey || typeof state.journey !== 'object') state.journey = { v: JOURNEY_V, by: {}, fast: {} };
  const fresh = !state.journey.intro;
  if (!state.journey.intro) { state.journey.intro = Date.now(); save(); }
  // לומד חדש: קודם שאלת הרמה (מסך אחד), ואז ההכוונה (#start/how) או המסלול המהיר
  if (fresh && !state.journey.lvl && arg !== 'how') return level(undefined, true);
  const j = journey(), st1 = j.stations[0];
  const m = view(`<header class="ob-sign jr-orient"><span class="ob-mark" aria-hidden="true">${ic('map')}</span><h1>איך לומדים כאן</h1></header>
    <p class="ob-lede">${sayBtn('הקראת ההסבר', { target: '.jr-orient h1, .ob-lede, .jr-how' })}שלושה צעדים, ואתה בדרך לרישיון.</p>
    <ol class="jr-how short">
      <li>${sg('circle', 'map')}<span><b>${j.S} תחנות. כל ישיבה: חלק אחד של כ-${PART} שאלות (כ-${Math.round(PART * SEC_PER_Q / 60)} דקות)</b></span></li>
      <li>${sg('square', 'milestone')}<span><b>בכל תחנה: קוראים כלל, עונים, מתקנים טעויות</b></span></li>
      <li>${sg('green', 'flag')}<span><b>אחרי כל 6 תחנות בוחן קצר, ובסוף מבחן מלא</b></span></li></ol>
    <button class="plate" id="go" type="button">${ic('play')}<span><b>יאללה, מתחילים</b><small>תחנה 1: ${esc(st1?.title || '')}${st1 ? ` · ${partEst(stStat(st1))}` : ''}</small></span>${ic('chevron-left')}</button>
    <a class="btn quiet wide" id="start-skip" href="#home" style="margin-top:8px">דילוג: למסך הבית</a>`);
  m.querySelector('#go').onclick = () => go('#station/1');
}

// ---------- שאלת הרמה (#level), המסלול המהיר (#level/fast) ובדיקת רמה (#level/test)
// מתי: אחרי בחירת רישיון ללומד חדש (לפני ההכוונה), ושוב מ"עוד" ומההגדרות. 4 תשובות, מסך אחד
const LEVELS_UI = [['zero', 'signpost', 'מתחיל מאפס', 'לומדים הכול, מהקל לקשה'], ['some', 'book-open', 'יש לי קצת ידע', 'המסלול המלא, בקצב שלך'],
  ['prior', 'badge-check', 'יש לי רישיון אחר / למדתי בעבר', 'למשל: יש לך B ואתה לומד C1'], ['test', 'gauge', 'רוצה לבדוק את עצמי', 'אתגר קשה: 30 שאלות ב-30 דקות']];
// אתגר הרמה: קשה מהמבחן האמיתי – 30 שאלות מרמה בינונית ומעלה, 30 דקות (במבחן: 40), בלי הערות לתמונות.
// 24 נכונות (80%) על שאלות קשות = בסיס חזק → הצעת המסלול המהיר
const PLACE_N = 30, PLACE_MIN = 30, PLACE_NEED = 24;
function setTrack(tk) {
  const F = (state.journey ||= { v: JOURNEY_V, by: {}, fast: {} }).fast ||= {}, r = F[state.license] ||= { st: {} };
  if (tk === 'fast') r.on = 1; else delete r.on;
  save();
}
function level(arg, fresh = false) {
  if (arg === 'fast') return fastOffer();
  if (arg === 'test' || arg === 'test/go') return placement(arg === 'test/go' ? 'go' : '');
  if (arg === 'full') { setTrack('full'); history.replaceState(null, '', '#start/how'); return route(); }
  const cur = state.journey?.lvl;
  const m = view(`${fresh ? '' : `<a href="#more" class="back">${ic('chevron-right')} עוד</a>`}
    <header class="lv-head"><span class="sg amber lg" aria-hidden="true">${ic('zap')}</span><h1>מה הרמה שלך?</h1></header>
    <p class="lede">ככה נדע מאיפה להתחיל. אפשר לשנות אחר כך ב"עוד".</p>
    <div class="lv-opts">${LEVELS_UI.map(([k, i, t, d]) => `<button class="lv-opt${cur === k ? ' on' : ''}" type="button" data-lvl="${k}">${sg(k === 'prior' || k === 'test' ? 'amber' : 'circle', i)}<span class="t"><b>${t}</b><small>${d}</small></span>${ic(cur === k ? 'check' : 'chevron-left', 'chev')}</button>`).join('')}</div>
    ${fresh ? '<a class="btn quiet wide" id="start-skip" href="#home">דילוג: למסך הבית</a>' : ''}`);
  m.querySelectorAll('[data-lvl]').forEach(b => b.onclick = () => {
    const k = b.dataset.lvl; state.journey.lvl = k; save(); sfx('tap');
    if (k === 'test') return go('#level/test');
    if (k === 'prior' && jOf('fast').S) return go('#level/fast');
    setTrack('full'); go(fresh ? '#start/how' : '#map');
  });
}
// בחירת השאלות: רק מהטווח הבינוני-קשה של המאגר (אחוזון 50–95 במדד הקושי), עם מכסות מינימום לכל סוג ידע:
// ייחודי לרישיון, מספרים, תמרורים (הנדירים קודם), תמונות מצב, ניסוח מכשיל, וכל נושא. בלי שני מושגים זהים כשאפשר
const NEG_RX = /(^|[^א-ת])(ו|ש|כש|ה)?(אינו|אינה|אינם|אינן|אין|לא|למעט|בלבד|מלבד|אסור|חוץ)(?=$|[^א-ת])/;
function placementQs() {
  const P = pool(), D = diffScores(Q), L = lic(); if (!P.length) return [];
  const by = P.slice().sort((a, b) => D.get(a.id) - D.get(b.id));
  const band = shuffle(by.slice(Math.floor(by.length * 0.5), Math.ceil(by.length * 0.95)));
  const n = Math.min(PLACE_N, band.length), out = [], used = new Set(), kUse = new Map();
  const take = q => { used.add(q.id); out.push(q); kUse.set(q.k[0], (kUse.get(q.k[0]) || 0) + 1); };
  // מועמד: שעוד לא נבחר; קודם מושג שעוד לא הופיע, אחר כך מושג שהופיע פעם אחת
  const pickOf = (test, pref = band) => [0, 1, 9].map(cap => pref.find(q => !used.has(q.id) && test(q) && (kUse.get(q.k[0]) || 0) <= cap)).find(Boolean);
  const rareSigns = band.filter(isSign).sort((a, b) => D.get(b.id) - D.get(a.id));
  const quota = [
    [L.bank === 'B' ? 0 : 7, q => !q.L.includes('B')],          // מה שמיוחד לרישיון שלך
    [5, isNumeric],                                              // מספרים, מרחקים, משקלים
    [6, isSign, rareSigns],                                      // תמרורים, הנדירים קודם
    [3, q => q.img && !isSign(q)],                               // תמונת מצב בכביש
    [3, q => NEG_RX.test(q.q)],                                  // ניסוח מכשיל
    ...[...new Set(P.map(q => q.t))].map(t => [2, q => q.t === t]), // כל נושא לפחות פעמיים
  ];
  for (const [k, test, pref] of quota) {
    let have = out.filter(test).length;
    while (have < k && out.length < n) { const q = pickOf(test, pref); if (!q) break; take(q); have++; }
  }
  while (out.length < n) { const q = pickOf(() => true) || band.find(q => !used.has(q.id)); if (!q) break; take(q); }
  return shuffle(out);
}
const placeOpts = (n, prev) => {
  const review = { need: Math.min(PLACE_NEED, Math.ceil(n * 0.8)), label: 'אתגר הרמה', backHref: '#level', backLabel: 'הרמה שלי' };
  return { kind: 'lvl', minutes: PLACE_MIN, back: '#level', review,
    onResult: (s, total) => {
      const F = (state.journey.fast ||= {}), r = F[state.license] ||= { st: {} }; r.pl = Math.round(100 * s / Math.max(1, total));
      const pass = s >= review.need && jOf('fast').S;
      review.okText = jOf('fast').S ? 'עברת אתגר קשה מהמבחן האמיתי. המסלול המהיר מתאים לך.' : 'עברת אתגר קשה מהמבחן האמיתי. יש לך בסיס חזק.';
      review.failText = 'השאלות כאן קשות מהמבחן האמיתי, אז זו לא תוצאה רעה. כדאי לך המסלול המלא: מה שענית נכון לא יחזור כחדש.';
      Object.assign(review, pass ? { backHref: '#level/fast', backLabel: 'למסלול המהיר' } : { backHref: '#level/full', backLabel: 'למסלול המלא' });
    } };
};
function placement(arg) {
  const d = loadExamDraft(), lvlD = d && d.kind === 'lvl' ? d : null;
  // כניסה ישירה ל-#level/test/go (קישור, סימנייה) כשיש מבחן אחר מושהה: מציגים קודם את הפתיחה עם האישור
  if (arg === 'go' && (lvlD || !d)) return startPlacement(lvlD);
  if (arg === 'go') fallback('#level/test');
  // מספר השאלות והסף לפי המאגר בפועל (ברישיון עם מאגר קטן – פחות מ-30)
  const n = lvlD ? lvlD.ids.length : Math.min(PLACE_N, placementQs().length), need = Math.min(PLACE_NEED, Math.ceil(n * 0.8)), L = lic();
  const code = L.id === 'CE' ? 'C+E' : L.id === 'T1' ? '1' : L.id;
  const m = view(`<a href="#level" class="back">${ic('chevron-right')} הרמה שלי</a>
    <header class="lv-head"><span class="sg amber lg" aria-hidden="true">${ic('gauge')}</span><h1>אתגר הרמה</h1></header>
    <p class="lede">קשה יותר מהמבחן האמיתי. אם תעבור אותו, יש לך בסיס חזק.</p>
    <ul class="lv-in">
      <li>${ic('trending-up')}<span>${n} שאלות מרמה בינונית ומעלה, בלי שאלות קלות</span></li>
      <li>${ic('layers')}<span>מכל סוגי הידע: ${L.bank === 'B' ? '' : `מה שמיוחד לרישיון ${esc(code)}, `}מספרים, תמרורים נדירים, תמונות מצב וניסוחים מכשילים</span></li>
      <li>${ic('clock')}<span>${PLACE_MIN} דקות במקום 40, בלי הערות על התמונות</span></li>
      <li>${ic('target')}<span>${need} נכונות ומעלה${jOf('fast').S ? ': מוצע לך המסלול המהיר' : ''}. במבחן האמיתי צריך 26 מ-30, אבל כאן כל השאלות קשות</span></li></ul>
    <button class="plate" id="go" type="button">${ic('play')}<span><b>${lvlD ? 'להמשיך את האתגר' : 'להתחיל את האתגר'}</b><small>${lvlD ? `נענו <bdi>${lvlD.ans.filter(a => a != null).length}/${lvlD.ids.length}</bdi>` : 'התשובות נרשמות: מה שתענה נכון לא יחזור כחדש'}</small></span>${ic('chevron-left')}</button>`);
  m.querySelector('#go').onclick = () => {
    const dr = loadExamDraft();
    if (dr && dr.kind !== 'lvl' && !confirm('יש מבחן מושהה. התחלת האתגר תחליף אותו כשתענה על השאלה הראשונה. להמשיך?')) return;
    startPlacement(dr && dr.kind === 'lvl' ? dr : null);
  };
}
// הכתובת נשארת #level/test (בלי רשומה נוספת בהיסטוריה): רענון/חזרה לא מתחילים אתגר חדש
function startPlacement(lvlD) {
  fallback('#level/test');
  if (lvlD) return resumeExam();
  const qs = placementQs(); if (!qs.length) return go('#map');
  return runExam(qs, placeOpts(qs.length));
}
// הצעת המסלול המהיר: מסומן מראש. כמה שאלות במקום כמה, ומה יש בו
function fastOffer(res) {
  const f = jOf('fast'), full = jOf('full'), n = f.stations.reduce((t, s) => t + s.ids.length, 0), N = full.stations.reduce((t, s) => t + s.ids.length, 0);
  if (!f.S) return go('#map');
  const hrs = h => h < 1.5 ? 'כשעה' : `כ-${Math.round(h)} שעות`, saved = hrs((N - n) * SEC_PER_Q / 3600);
  let pick = 'fast';
  const opt = (k, i, t, d) => `<button class="lv-opt lv-pick${pick === k ? ' on' : ''}" type="button" role="radio" aria-checked="${pick === k}" data-pick="${k}">${sg(k === 'fast' ? 'amber' : 'circle', i)}<span class="t"><b>${t}</b><small>${d}</small></span><span class="lv-dot" aria-hidden="true"></span></button>`;
  const m = view(`${res ? '' : `<a href="#level" class="back">${ic('chevron-right')} הרמה שלי</a>`}
    <header class="lv-head"><span class="sg amber lg" aria-hidden="true">${ic('zap')}</span><h1>${res ? `<bdi>${res.ok}/${res.n}</bdi>. יש לך בסיס!` : 'המסלול המהיר'}</h1></header>
    <p class="lede">${res ? 'אפשר לדלג על מה שקל ולהתמקד במה שחדש.' : 'יש לך רקע, אז מדלגים על מה שקל.'}</p>
    <section class="panel lv-save"><b class="num">כ-${n} שאלות במקום ${N}</b><small>${f.S} תחנות במקום ${full.S} · חוסך ${saved}</small></section>
    <ul class="lv-in">
      <li>${ic('trending-up')}<span>השאלות הכי קשות</span></li><li>${ic('signpost')}<span>תמרורים פחות מוכרים</span></li>
      <li>${ic('badge-check')}<span>${lic().bank === 'B' ? 'כללים של רכב פרטי בלבד' : `מה שמיוחד ל-${esc(lic().id)}`}</span></li><li>${ic('hash')}<span>מספרים ומרחקים</span></li></ul>
    <div class="lv-opts" role="radiogroup" aria-label="בחירת מסלול">${opt('fast', 'zap', 'המסלול המהיר', `${f.S} תחנות · מומלץ לך`)}${opt('full', 'map', 'המסלול המלא', `${full.S} תחנות, הכול מההתחלה`)}</div>
    <button class="plate" id="go" type="button">${ic('play')}<span><b>יאללה, מתחילים</b><small id="go-sub"></small></span>${ic('chevron-left')}</button>`);
  const sub = () => { m.querySelector('#go-sub').textContent = pick === 'fast' ? `תחנה 1: ${f.stations[0].title}` : `תחנה 1: ${full.stations[0]?.title || ''}`; };
  m.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { pick = b.dataset.pick; m.querySelectorAll('[data-pick]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); sub(); sfx('tap'); });
  sub();
  m.querySelector('#go').onclick = () => {
    setTrack(pick);
    if (pick === 'fast') return go('#station/f1');
    go('#start/how');
  };
}

// ---------------------------------------------------------------- settings
// הקבוצה שהכי בשימוש פתוחה כברירת מחדל
const setOpen = new Set(['learn']);
function settings(arg) {
  // #settings/tts (מחלון ההקראה) או #settings/<קבוצה>: פותחים את הקבוצה הזו
  const want = arg === 'tts' || arg === 'voice' ? 'read' : arg;
  if (['learn', 'display', 'read', 'sound', 'data', 'reset', 'about'].includes(want)) setOpen.add(want);
  const st = state.settings;
  const ns = notifState();
  const nsText = { granted: 'פעיל', denied: 'חסום בדפדפן', default: 'לא הופעל', unsupported: 'לא נתמך במכשיר' }[ns];
  const sw = (id, on, title, sub) => `<label class="tog"><span><b>${title}</b><small>${sub}</small></span><input type="checkbox" class="switch" id="${id}" ${on ? 'checked' : ''}></label>`;
  const sec = (id, icon, title, body) => `<details class="set-sec" data-sec="${id}" ${setOpen.has(id) ? 'open' : ''}><summary>${ic(icon)}<span>${title}</span>${ic('chevron-left', 'chev')}</summary><div class="set-in">${body}</div></details>`;
  const from = own(routes, (setFrom || '').slice(1).split('/')[0]) && !setFrom.startsWith('#settings') && !setFrom.startsWith('#onboarding') ? setFrom : '#home';
  const m = view(`<a href="${esc(from)}" class="back">${ic('chevron-right')} חזרה</a><h1>הגדרות</h1>
    ${sec('learn', 'brain', 'הלימוד', `
    <section class="panel"><div class="rowi" style="padding:0">${ic(GROUP_IC[lic().group])}<span class="t"><b>${lic().name}</b><small>${esc(lic().desc)}</small></span><a class="btn sm ghost" href="#onboarding">החלפה</a></div>
      <a class="rowi lv-set" href="#level">${sg('amber', 'zap')}<span class="t"><b>הרמה שלי</b><small>${fastOn() ? 'המסלול המהיר' : 'המסלול המלא'} · אפשר לשנות</small></span>${ic('chevron-left', 'chev')}</a></section>
    <section class="panel">
      ${sw('tf', st.thinkFirst, 'חשוב קודם', 'התשובות מוסתרות עד שחשבת על תשובה לבד. עוזר לזכור.')}
      ${sw('cf', st.confidence, 'כמה אני בטוח?', 'לפני שעונים אפשר לסמן "ניחשתי" או "בטוח". ככה יודעים מה באמת ידעת.')}
      ${sw('wm', !!st.writeMode, 'לכתוב את התשובה', 'במקום לבחור, כותבים במילים שלך, והאפליקציה בודקת.')}
      ${sw('rd', !!st.readDelay, 'לקרוא עד הסוף', 'התשובות נפתחות רק אחרי 3 שניות. למי שממהר לענות.')}
      ${sw('ft', st.focusTimer !== false, 'תזכורת הפסקה', 'אחרי 25 דקות ברצף: צליל והודעה לעשות הפסקה.')}
    </section>
    <section class="panel"><div class="tog" style="padding-bottom:0"><span><b id="inl">הערות מתחת לתמונות</b><small>במבחן האמיתי אין הערות. באוטומטי: בתרגול תמיד, ובמבחנים רק ב-3 הראשונים.</small></span></div>
      <div class="seg" role="radiogroup" aria-labelledby="inl">${[['always', 'תמיד'], ['practice', 'רק בתרגול'], ['auto', 'אוטומטי']].map(([v, t]) => { const on = (st.imgNotes || 'auto') === v; return `<button type="button" role="radio" data-imgnotes="${v}" aria-checked="${on}" class="${on ? 'on' : ''}">${t}</button>`; }).join('')}</div></section>`)}
    ${sec('display', 'sun-moon', 'מצב תצוגה', `<section class="panel"><div class="seg thm-seg" role="radiogroup" aria-label="מצב תצוגה">${Object.entries(THEME_UI).map(([k, [i, t]]) => { const on = themeNow() === k; return `<button type="button" role="radio" data-theme-set="${k}" aria-checked="${on}" class="${on ? 'on' : ''}">${ic(i)}<span>${t}</span></button>`; }).join('')}</div>
      <p class="hint">${esc(THEME_UI[themeNow()][2])}.${themeNow() === 'car' ? ' רק כנוסע – לא לימוד בזמן נהיגה.' : ''} אפשר להחליף גם מהכפתור ${ic(THEME_UI[themeNow()][0], 'inl')} בראש מסך הבית.</p></section>`)}
    ${sec('read', 'volume-2', 'הקראה בקול', `<section class="panel" id="rdset"></section>`)}
    ${sec('sound', 'bell', 'צלילים ותזכורות', `
    <section class="panel">
      ${sw('snd', st.sound !== false, 'צלילים', 'צליל לתשובה נכונה ושגויה ובסוף מבחן.')}
      <label class="sl" style="display:block;padding:6px 0 12px"><span>עוצמה</span><input type="range" id="vol" min="0.1" max="1" step="0.1" value="${Number.isFinite(st.volume) ? st.volume : 0.6}" aria-label="עוצמת צלילים"></label>
      ${'vibrate' in navigator ? sw('vib', st.vibrate !== false, 'רטט', 'רטט קצר עם כל תשובה.') : ''}
      <div class="row"><button class="btn sm ghost" id="t-ok">${ic('music-2')} נכון</button><button class="btn sm ghost" id="t-bad">${ic('music-2')} שגוי</button><button class="btn sm ghost" id="t-pass">${ic('trophy')} עברת</button></div>
    </section>
    <section class="panel">
      <div class="tog"><span><b>התראות</b><small>תזכורות זמן במבחן, ותזכורת יומית ללמוד.</small></span><span class="badge-state ${ns === 'granted' ? 'on' : ''}">${nsText}</span></div>
      ${ns === 'default' ? `<button class="btn wide ghost" id="perm">${ic('bell-ring')} לאפשר התראות</button>` : ''}
      ${ns === 'denied' ? '<p class="hint">ההתראות נחסמו. כדי לאפשר: הגדרות הדפדפן ← הרשאות אתר ← התראות ← לאפשר לאתר הזה.</p>' : ''}
      ${ns === 'unsupported' ? '<p class="hint">במכשיר הזה אין התראות לאתרים. באייפון: התקן את האפליקציה למסך הבית (iOS 16.4 ומעלה) ופתח אותה משם. בכל מכשיר אפשר להשתמש בתזכורת ביומן למטה.</p>' : ''}
      ${ns === 'granted' ? `<div class="row"><button class="btn sm ghost" id="t-notif">${ic('bell')} שלח התראת בדיקה</button></div><p class="hint">${periodicSupported() ? 'תזכורת יומית ברקע פעילה כשהאפליקציה מותקנת (המערכת קובעת את השעה המדויקת).' : 'תזכורת יומית ברקע לא נתמכת בדפדפן הזה. השתמש בתזכורת ביומן.'}</p>` : ''}
      <div class="tog"><span><b>תזכורת יומית ביומן</b><small>בשעה שתבחר, עובדת בכל טלפון.</small></span><input type="time" id="rtime" value="${esc(st.remindAt || '20:30')}" aria-label="שעת תזכורת"></div>
      <button class="btn wide ghost" id="ics-daily">${ic('calendar-days')} הוסף תזכורת יומית ליומן</button>
    </section>`)}
    ${sec('data', 'download', 'נתונים וגיבוי', `
    <section class="panel">
      <p class="hint">רוצה לתרגל בלי קליטה? הורד את כל תמונות השאלות (רצוי ב-Wi-Fi). השאלות וההסברים כבר שמורים.</p>
      <button class="btn wide ghost" id="offimg">${ic('download')} הורדת כל התמונות (כ-4.5MB)</button>
      <p class="hint" id="offmsg" role="status"></p>
    </section>
    <section class="panel"><p class="hint">ההתקדמות שמורה רק בטלפון הזה, ושום דבר לא נשלח לשרת. כדי לעבור לטלפון אחר: צור קובץ גיבוי.</p>
      <label class="tog"><span><b>סיסמה לגיבוי</b><small>לא חובה. בלי הסיסמה אי אפשר לפתוח את הקובץ, אז שמור אותה.</small></span><input type="password" id="bpass" class="field" autocomplete="new-password" placeholder="לא חובה" maxlength="64"></label>
      <div class="duo"><button class="btn" id="bexp">${ic('download')} ייצוא גיבוי</button><button class="btn ghost" id="bimp">${ic('upload')} שחזור מגיבוי</button></div>
      <input type="file" id="bfile" accept="application/json,.json" hidden>
      <p class="hint" id="bmsg" role="status"></p><div class="bconf" id="bconf" hidden></div>
      </section>
`)}
    ${sec('reset', 'rotate-ccw', 'איפוס ומחיקה', `
    <p class="hint" style="margin-top:0">כל חלק מתאפס לבד, וכל השאר נשאר. לוחצים פעמיים: פעם לבחירה ופעם לאישור.</p>
    <section class="panel rst-list">${Object.entries(RESETS).map(([k, r]) => { const has = r.has(); return `<div class="rst-row"><span class="t"><b>${r.t}</b><small>${r.d}${has ? '' : ' · אין כאן נתונים'}</small></span><button class="btn sm ghost rst" type="button" data-reset="${k}"${has ? '' : ' disabled'}>${ic('rotate-ccw')}<span>איפוס</span></button></div>`; }).join('')}</section>
    <p class="hint">${ic('milestone', 'inl')} תחנה אחת: נכנסים לתחנה ← "מה קורה בתחנה?" ← "אפס תחנה".</p>
    ${topicRstPanel()}
    <section class="panel rst-all"><div class="tog" style="padding-top:0"><span><b>איפוס הכול</b><small>מוחק את כל הלמידה: שאלות, תחנות, מבחנים, כללים, העשרה, טעויות וסימונים. הרישיון וההגדרות נשמרים.</small></span></div>
      <label class="rst-opt"><input type="checkbox" id="rs-all"> גם היומן והפרופיל (שם, יעד יומי ותאריך המבחן)</label>
      <button class="btn ghost" id="rs" style="margin-top:8px">${ic('rotate-ccw')} איפוס הכול</button></section>`)}
    ${sec('about', 'info', 'על האפליקציה', `
    <section class="panel grow-panel">${installSlot('settings')}${shareAppBtns()}</section>
    <section class="panel"><p class="hint">שאלות, תשובות ותמונות: <a href="https://data.gov.il/dataset/tqhe" target="_blank" rel="noopener">מאגר השאלות הרשמי של משרד התחבורה</a>, data.gov.il, ברישיון CC BY. הנוסח ומספרי השאלות לא שונו. שאלון A3: data.gov.il.</p>
      <p class="hint">עקרונות-העל מבוססים על "חוברת חינוך תעבורתי" של משרד התחבורה והרלב"ד. עובדות רגולטוריות נבדקו מול gov.il ב-26.11.2026. ההסברים, האבחונים וההמחשות הם של האפליקציה, אינם רשמיים ואינם תחליף לתקנות התעבורה. במקרה של סתירה, המאגר הרשמי קובע.</p>
      <p class="hint">גופנים: Secular One ו-Assistant (SIL OFL). אייקונים: Lucide (ISC).</p>
      <p class="hint">גרסה <bdi>${BUILD}</bdi></p>
      <p class="hint">הקול הטבעי נוצר במחשב (קול סינתטי) בעזרת <a href="https://github.com/maxmelichov/BlueTTS" target="_blank" rel="noopener noreferrer" dir="ltr">BlueTTS</a> של מקס מליחוב (רישיון MIT). רוב ההקלטות בגרסה 3 והשאר בגרסה 2.5. בגרסה 3 מפענח השמע מבוסס על Supertonic 3 של Supertone Inc., ברישיון <a href="https://huggingface.co/notmax123/BlueV3-onnx/blob/main/LICENSE.OpenRAIL-M" target="_blank" rel="noopener noreferrer" dir="ltr">OpenRAIL-M</a>. קולות הדוברים מבוססים על מאגר ההקלטות LibriTTS-R (Koizumi ואחרים, 2023), ברישיון <a href="https://creativecommons.org/licenses/by/4.0/deed.he" target="_blank" rel="noopener noreferrer" dir="ltr">CC BY 4.0</a>. תודה גם לצוות Phonikud – יעקב קולני, מקס מליחוב ומוריס אלפר – על הכלים להגייה עברית.</p></section>`)}`);
  // אילו קבוצות פתוחות: נשמר לאורך הביקור (המסך מצויר מחדש אחרי חלק מהפעולות)
  m.querySelectorAll('details.set-sec').forEach(d => d.addEventListener('toggle', () => { d.open ? setOpen.add(d.dataset.sec) : setOpen.delete(d.dataset.sec); }));
  const bind = (id, fn) => m.querySelector('#' + id)?.addEventListener('change', e => { fn(e.target.checked); save(); });
  m.querySelectorAll('[data-imgnotes]').forEach(b => b.onclick = () => { st.imgNotes = b.dataset.imgnotes; save(); settings(); app.querySelector(`[data-imgnotes="${b.dataset.imgnotes}"]`)?.focus(); });
  m.querySelectorAll('[data-theme-set]').forEach(b => b.onclick = () => { setTheme(b.dataset.themeSet); settings(); app.querySelector(`[data-theme-set="${b.dataset.themeSet}"]`)?.focus(); });
  bind('tf', v => st.thinkFirst = v); bind('cf', v => st.confidence = v); bind('ft', v => st.focusTimer = v); bind('rd', v => st.readDelay = v); bind('wm', v => st.writeMode = v);
  bind('snd', v => { st.sound = v; if (v) sfx('ok'); }); bind('vib', v => { st.vibrate = v; if (v) navigator.vibrate?.(30); });
  m.querySelector('#vol').addEventListener('change', e => { st.volume = +e.target.value; save(); sfx('ok'); });
  m.querySelector('#t-ok').onclick = () => sfx('ok'); m.querySelector('#t-bad').onclick = () => sfx('bad'); m.querySelector('#t-pass').onclick = () => sfx('pass');
  m.querySelector('#perm')?.addEventListener('click', async () => { const r = await askNotifications(); toast(r === 'granted' ? 'התראות הופעלו.' : 'ההתראות לא אושרו.', r === 'granted' ? 'info' : 'warn'); settings(); });
  m.querySelector('#t-notif')?.addEventListener('click', async () => { const ok = await notify('בדיקת התראה', 'ככה תיראה תזכורת הלימוד שלך.'); if (!ok) toast('ההתראה לא נשלחה. בדוק הרשאות.', 'warn'); });
  m.querySelector('#rtime').addEventListener('change', e => { st.remindAt = e.target.value; save(); });
  const offTts = mountTtsSettings(m.querySelector('#rdset')); // הקראה בקול: say.js
  setCleanup(() => offTts?.());
  // הורדת כל תמונות המאגר דרך ה-service worker (מתקדם גם אם עוברים מסך)
  const offBtn = m.querySelector('#offimg'), offMsg = m.querySelector('#offmsg');
  offBtn.onclick = async () => {
    const reg = await navigator.serviceWorker?.ready.catch(() => null);
    if (!reg?.active) { offMsg.textContent = 'אי אפשר להוריד כרגע. פתח את האפליקציה שוב כשיש רשת ונסה שוב.'; return; }
    const urls = [...new Set(Q.filter(q => q.img).map(q => q.img))];
    offBtn.disabled = true; offMsg.textContent = `מוריד 0 מתוך ${urls.length}…`;
    const onMsg = e => {
      if (e.data?.type !== 'cache-progress') return;
      offMsg.textContent = e.data.done >= e.data.total ? (e.data.failed ? `נשמרו ${e.data.total - e.data.failed} מתוך ${e.data.total} תמונות. חלק לא ירדו – אפשר ללחוץ שוב כשיש רשת.` : `הושלם: ${e.data.total} תמונות שמורות במכשיר.`) : `מוריד ${e.data.done} מתוך ${e.data.total}…`;
      if (e.data.done >= e.data.total) { offBtn.disabled = false; navigator.serviceWorker.removeEventListener('message', onMsg); }
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    setCleanup(() => { offTts?.(); navigator.serviceWorker.removeEventListener('message', onMsg); });
    reg.active.postMessage({ type: 'cache-images', urls });
  };
  const bmsg = m.querySelector('#bmsg');
  m.querySelector('#bexp').onclick = async () => {
    try { await exportBackup(state, m.querySelector('#bpass').value); bmsg.textContent = m.querySelector('#bpass').value ? 'נוצר קובץ גיבוי מוצפן. שמור אותו ואת הסיסמה.' : 'נוצר קובץ גיבוי (לא מוצפן).'; sfx('ok'); }
    catch { bmsg.textContent = 'יצירת הגיבוי נכשלה. נסה שוב.'; }
  };
  // שחזור בשני שלבים: בחירת קובץ → בדיקה → אישור. אחרי הבחירה אפשר לבטל או לבחור קובץ אחר
  const bimp = m.querySelector('#bimp'), bfile = m.querySelector('#bfile'), bconf = m.querySelector('#bconf'), bimpHTML = bimp.innerHTML;
  let pendingImport = null;
  const resetImport = (msg = '') => { pendingImport = null; bimp.innerHTML = bimpHTML; bimp.style.color = ''; bconf.hidden = true; bconf.innerHTML = ''; bmsg.textContent = msg; };
  bimp.onclick = () => {
    if (!pendingImport) return bfile.click();
    replaceState(pendingImport); pendingImport = null; applyTheme(); toast('ההתקדמות שוחזרה מהגיבוי.'); go('#home');
  };
  bfile.onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    resetImport();
    if (f.size > 8e6) { bmsg.textContent = 'הקובץ גדול מדי לגיבוי של האפליקציה.'; return; }
    try {
      const n = await readBackup(await f.text(), m.querySelector('#bpass').value);
      const cnt = Object.keys(n?.items && typeof n.items === 'object' ? n.items : {}).length;
      pendingImport = n;
      bmsg.textContent = `הקובץ תקין: ${cnt} שאלות בגיבוי. ההתקדמות במכשיר הזה תוחלף.`;
      bimp.innerHTML = `${ic('triangle-alert')} לחץ כדי להחליף את ההתקדמות`; bimp.style.color = 'var(--red)';
      bconf.innerHTML = `<button class="btn sm ghost" type="button" id="bother">${ic('upload')} קובץ אחר</button><button class="btn sm ghost" type="button" id="bcancel">${ic('x')} ביטול</button>`;
      bconf.hidden = false;
      bconf.querySelector('#bother').onclick = () => bfile.click();
      bconf.querySelector('#bcancel').onclick = () => resetImport('השחזור בוטל. ההתקדמות לא השתנתה.');
    } catch (err) { resetImport(err?.message || 'הקובץ לא נקרא.'); sfx('bad'); }
  };
  m.querySelector('#ics-daily').onclick = () => {
    const [h, mi] = (st.remindAt || '20:30').split(':').map(Number), d = new Date(); d.setHours(h, mi, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1);
    downloadICS({ title: 'תאוריה בהבנה – 15 דקות לימוד', desc: 'פותחים את האפליקציה ועושים את החזרות של היום.', start: d, minutes: 15, daily: true, filename: 'תזכורת-לימוד' });
  };
  let armed = false;
  m.querySelector('#rs').onclick = e => {
    if (e.detail >= 2) return; // הקשה כפולה לא מאשרת
    if (!armed) { armed = true; e.currentTarget.innerHTML = `${ic('triangle-alert')} לחץ שוב לאישור: למחוק את כל ההתקדמות`; e.currentTarget.style.color = 'var(--red)'; return; }
    const all = !!m.querySelector('#rs-all')?.checked;
    resetAll(all); toast(all ? 'הכול אופס, כולל היומן והפרופיל.' : 'ההתקדמות אופסה.'); go('#home');
  };
}

// ---------------------------------------------------------------- איפוס: הכול, או כל חלק בלמידה לבד (אישור בשתי לחיצות)
// כל איפוס חלקי נוגע רק בשדות של החלק שלו, ולרישיון הנוכחי כשהנתונים נשמרים לפי רישיון (מסלול, מבחנים)
const trk = () => { const T = state.tracks && typeof state.tracks === 'object' ? state.tracks : (state.tracks = {}); T.ex ||= {}; T.en ||= {}; return T; };
// לקריאה בלבד (בלי ליצור רשומה ריקה במצב, כמו jrec): מסך ההגדרות לא משנה את הנתונים רק כי הוצג
const jpeek = () => { const r = state.journey?.by?.[state.license], f = state.journey?.fast?.[state.license]; return { st: r?.st || {}, cp: { ...(f?.cp || {}), ...(r?.cp || {}) } }; };
const brDrop = pre => { const W = wst(); for (const k of Object.keys(W.br)) if (k.startsWith(pre)) delete W.br[k]; };
// משוב פתוח שנשמר לחזרה מכלי (sessionStorage): נמחק אם הוא שייך למה שאופס
const pendDrop = pre => { try { const p = JSON.parse(sessionStorage.getItem(PEND_KEY) || 'null'); if (p && (!pre || String(p.href).startsWith(pre))) clearPend(); } catch { clearPend(); } };
const RESETS = {
  path: { t: 'המסלול', d: 'ההתקדמות בכל התחנות', has: () => Object.keys(jpeek().st).length > 0 || Object.keys(state.journey?.fast?.[state.license]?.st || {}).length > 0,
    run: () => { jrec('full').st = {}; const F = state.journey?.fast?.[state.license]; if (F) F.st = {}; brDrop(state.license + '-f:'); brDrop(state.license + ':'); for (const k of Object.keys(warmed)) delete warmed[k]; pendDrop('#station/'); }, ok: 'המסלול אופס. מתחילים מתחנה 1.' },
  exams: { t: 'המבחנים', d: 'מלאים, בוחני שבוע, תרגול ומושהה',
    has: () => !!(myExams().length || Object.keys(jpeek().cp).length || Object.keys(state.tracks?.ex?.[state.license] || {}).length || state.plan?.diag || state.plan?.eve || loadExamDraft()),
    run: () => { state.exams = state.exams.filter(e => e.lic && e.lic !== state.license); jrec('full').cp = {}; if (state.journey?.fast?.[state.license]) jrec('fast').cp = {}; delete trk().ex[state.license];
      if (state.plan) { delete state.plan.diag; delete state.plan.eve; } if (loadExamDraft()) clearExamDraft(); delete state.ui.noteGone; }, ok: 'היסטוריית המבחנים נמחקה.' },
  rules: { t: 'מסלול הכללים', d: 'כללים שלמדת ושיא המשחק', has: () => !!(state.learned.length || Object.keys(state.weave?.rq || {}).length || state.weave?.best),
    run: () => { state.learned = []; const W = wst(); W.rq = {}; delete W.best; }, ok: 'מסלול הכללים אופס.' },
  enrich: { t: 'העשרה', d: 'תחנות שסיימת וציונים', has: () => Object.keys(state.tracks?.en || {}).length > 0, run: () => { trk().en = {}; }, ok: 'מסלול ההעשרה אופס.' },
  acquired: { t: 'מה שכבר רכשת', d: 'כל הסימונים "הבנתי"',
    has: () => { const A = state.acq || {}; return !!(A.g?.length || A.n?.length || A.t?.length || state.learned.length || Object.values(state.tracks?.en || {}).some(e => e.d)); },
    run: () => { state.acq = { g: [], n: [], t: [] }; state.learned = []; const T = trk().en; for (const [id, e] of Object.entries(T)) { delete e.d; if (!Object.keys(e).length) delete T[id]; } }, ok: 'הסימונים נמחקו.' },
  lab: { t: 'סוגי הטעויות', d: 'מה שנאסף ב"הטעויות שלי"', has: () => Object.keys(state.mis).length > 0, run: () => { state.mis = {}; }, ok: 'סוגי הטעויות נמחקו.' },
  hazard: { t: 'תפיסת סיכונים', d: 'הציונים בתרחישים', has: () => state.hz.length > 0, run: () => { state.hz = []; }, ok: 'הציונים בתפיסת סיכונים נמחקו.' },
  journal: { t: 'יומן השיעורים', d: 'שיעורים ומיומנויות', has: () => { const J = state.journal; return !!(J.lessons.length || J.prior || Object.keys(J.skills).length || J.next || J.reflect || J.hasB); },
    run: () => { state.journal = { lessons: [], prior: 0, hasB: false, skills: {}, next: null, reflect: '' }; }, ok: 'היומן נמחק.' },
};
function resetStation(n, withQs) {
  const st = journey().stations[n - 1]; if (!st) return false;
  // המסלול הפעיל (TK, לפי הכתובת #station/n או #station/fn): רק ההתקדמות, ההפסקות והמשוב הפתוח של התחנה במסלול הזה
  delete jrec().st[n]; brDrop(`${bk()}:${n}:`); delete warmed[n]; pendDrop(`${stHref(n)}/`);
  if (withQs) dropQuestions(st.ids);
  return true;
}
// נושא אחד (תמרורים / חוקי התנועה / בטיחות / הכרת הרכב / ייחודי לרישיון), במאגר של הרישיון הנוכחי:
// מצב החזרה המרווחת, יומני התשובות וההתנהגות, וסוגי הטעויות של כללי הנושא. withSt: גם השאלות האלו בתחנות (נענו/טעויות/תיקון)
const topicQs = t => t === 'delta' ? deltaPool() : own(TOPICS, t) ? pool().filter(q => q.t === t) : [];
const topicName = t => t === 'delta' ? `ייחודי ל-${lic().id}` : own(TOPICS, t)?.title;
function topicHas(t) {
  const ids = new Set(topicQs(t).map(q => q.id));
  if ([...ids].some(id => state.items[id]) || state.log.some(e => ids.has(String(e.id)))) return true;
  return t !== 'delta' && Object.values(state.mis).some(v => v?.concept && own(C, v.concept)?.topic === t);
}
function resetTopic(t, withSt) {
  const qs = topicQs(t); if (!qs.length) return null;
  const set = new Set(qs.map(q => q.id));
  dropQuestions([...set]);
  if (t !== 'delta') for (const [k, v] of Object.entries(state.mis)) if (v?.concept && own(C, v.concept)?.topic === t) delete state.mis[k];
  // המסלול המלא (by) והמסלול המהיר (fast), כל אחד עם קידומת ההחלטות שלו בשזירה
  if (withSt) for (const [r, pre] of [[state.journey?.by?.[state.license], `${state.license}:`], [state.journey?.fast?.[state.license], `${state.license}-f:`]]) if (r?.st) for (const [n, s] of Object.entries(r.st)) {
    const n0 = (s.a?.length || 0) + (s.x?.length || 0);
    for (const f of ['a', 'w', 'm', 'x']) if (Array.isArray(s[f])) s[f] = s[f].filter(id => !set.has(id));
    if (s.x && !s.x.length) delete s.x;
    if ((s.a?.length || 0) + (s.x?.length || 0) === n0) continue;
    const f = pre.endsWith('-f:') ? 'f' : ''; delete s.d; delete warmed[`${pre.slice(0, -1)}:${n}`]; pendDrop(`#station/${f}${n}/`);
    if (!s.a?.length && !s.x) { delete r.st[n]; brDrop(`${pre}${n}:`); }
  }
  return topicName(t);
}
// "איפוס ומחיקה" בהגדרות: נושא אחד. תיבת סימון אחת לכל הרשימה (rst-tp)
function topicRstPanel() {
  const rows = topicProgress(); if (!rows.length) return '';
  return `<h3 class="rst-h">נושא אחד</h3><section class="panel rst-tp"><p class="hint">כל השאלות של הנושא במאגר של ${esc(lic().name)}: החזרות, התשובות וסימוני הטעויות. ההתקדמות בתחנות נשארת, אלא אם מסמנים:</p>
    <label class="rst-opt"><input type="checkbox" data-reset-opt> גם את ההתקדמות בתחנות של שאלות אלו</label>
    ${rows.map(r => { const has = topicHas(r.t); return `<div class="rst-row"><span class="t"><b>${esc(r.title)}</b><small>${r.n} שאלות${has ? '' : ' · אין כאן נתונים'}</small></span><button class="btn sm ghost rst" type="button" data-reset="topic:${r.t}"${has ? '' : ' disabled'}>${ic('rotate-ccw')}<span>איפוס</span></button></div>`; }).join('')}</section>`;
}
function resetAll(withJournal) {
  reset({ withJournal }); for (const k of Object.keys(warmed)) delete warmed[k]; pendDrop(); clearRet();
}
// כפתור איפוס קטן. extra: אפשרות נוספת (תיבת סימון) באותה קופסה
const rstBtn = (key, label, extra = '') => `<div class="rst-box">${extra}<button class="btn quiet sm rst" type="button" data-reset="${key}">${ic('rotate-ccw')}<span>${label}</span></button></div>`;
const rstFoot = key => RESETS[key].has() ? rstBtn(key, `איפוס: ${RESETS[key].t}`) : '';
document.addEventListener('click', e => {
  const b = e.target.closest?.('button[data-reset]'); if (!b || b.disabled || e.detail >= 2) return;
  const lbl = b.querySelector('span');
  if (b.dataset.armed !== '1') {
    b.dataset.armed = '1'; b.dataset.at = String(performance.now()); b.dataset.orig = lbl.textContent;
    lbl.textContent = 'לחץ שוב לאישור'; b.classList.add('armed'); sfx('warn');
    clearTimeout(b._rt); b._rt = setTimeout(() => { if (!b.isConnected) return; b.dataset.armed = ''; lbl.textContent = b.dataset.orig; b.classList.remove('armed'); }, 4000);
    return;
  }
  if (performance.now() - +b.dataset.at < 400) return; // לחיצה שנייה מהירה מדי = הקשה כפולה, לא אישור
  clearTimeout(b._rt);
  const [key, arg] = b.dataset.reset.split(':'), withQs = !!b.closest('.rst-box, .rst-tp')?.querySelector('input[data-reset-opt]')?.checked;
  let msg;
  if (key === 'station') { if (!resetStation(+arg, withQs)) return; msg = withQs ? `תחנה ${+arg} אופסה, כולל ההיסטוריה של השאלות.` : `תחנה ${+arg} אופסה.`; }
  else if (key === 'topic') { const T = resetTopic(arg, withQs); if (!T) return; msg = withQs ? `${T}: הנושא אופס, כולל ההתקדמות בתחנות של שאלותיו.` : `${T}: הנושא אופס. התחנות לא השתנו.`; }
  else { const r = own(RESETS, key); if (!r) return; r.run(); msg = r.ok; }
  save(); toast(msg);
  const y = scrollY, inSettings = location.hash.startsWith('#settings');
  route(); if (inSettings) scrollTo(0, y);
});


// ---------------------------------------------------------------- "עוד": רשימה אחת לכל מה שלא בבית, במסלול או במבחנים
function more() {
  const L = lic(), P = pool(), due = dueCount(P), mv = maneuversFor(L.group), hz = state.hz.slice(-6), J = state.journal;
  const f = focusPath(), bad = P.filter(q => state.items[q.id]?.bad).length, min = lessonMin(), done = nn(J.prior) + J.lessons.length;
  const row = (href, shape, icon, t, end = '') => `<a class="rowi" href="${href}">${sg(shape, icon)}<span class="t"><b>${t}</b></span>${end !== '' ? `<span class="end">${end}</span>` : ''}${ic('chevron-left', 'chev')}</a>`;
  const act = (attr, shape, icon, t) => `<button class="rowi" type="button" ${attr}>${sg(shape, icon)}<span class="t"><b>${t}</b></span>${ic('chevron-left', 'chev')}</button>`;
  const sec = (id, t, rows) => `<h2 id="${id}">${t}</h2><div class="rows hub" aria-labelledby="${id}">${rows.filter(Boolean).join('')}</div>`;
  // ✓ ליד כלי שכבר השתמשת בו; מונה "רכשת/סה"כ" לרשימות
  const A = acq(), ctx = wctx(), got = (a, b) => a ? `<bdi>${a}/${b}</bdi>` : '', usedK = k => A.t.includes(k) ? `<span class="acq-ck" title="השתמשת">${ic('circle-check')}</span>` : '';
  const simN = (SIM_ORDER[L.group] || SIM_ORDER.all).filter(k => A.t.includes('sim:' + k)).length, simT = (SIM_ORDER[L.group] || SIM_ORDER.all).length;
  const glN = A.g.filter(t => own(GLOSSARY, t)).length, numP = P.filter(isNumQ), numN = numP.filter(q => numDone(q.id)).length;
  const fc = focusConcepts(), lN = fc.filter(c => cDone(c, P).done).length, en = enrichOrder(L.group), enN = en.filter(id => state.tracks?.en?.[id]?.d).length;
  const acqN = glN + lN + numN + enN + A.t.filter(k => ACQ_TOOL(k) && TOOLS[k] && toolOk(k, ctx)).length;
  // קבוצות מתקפלות: רואים רק את שמות הנושאים, לוחצים ונפתח מה ששייך. מה שנפתח נשאר פתוח לאורך הביקור
  const grp = (id, icon, t, rows, badge = '') => { const r = rows.filter(Boolean); if (!r.length) return '';
    return `<details class="set-sec mo-sec" data-mo="${id}"${moreOpen.has(id) ? ' open' : ''}><summary>${ic(icon)}<span>${t}</span>${badge ? `<span class="badge">${badge}</span>` : ''}${ic('chevron-left', 'chev')}</summary><div class="rows hub">${r.join('')}</div></details>`; };
  const m = view(`${themeBtn()}<h1>עוד</h1><p class="sub">לוחצים על נושא והוא נפתח</p>
    ${grp('learn', 'play', 'ללמוד ולתרגל', [
      row('#practice', 'circle', 'play', 'תרגול חופשי', due ? `<span class="badge">${due}</span>` : ''),
      f.rows.length ? row('#focus', 'circle', 'route', 'מסלול הכללים', `<bdi>${f.done}/${f.rows.length}</bdi>`) : '',
      f.rows.length ? row('#rulegame', 'amber', 'dices', 'משחק הכללים') : '',
      row('#learn', 'circle', 'lightbulb', 'כל הכללים, בהסבר פשוט', got(lN, fc.length)),
      row('#lab', 'amber', 'microscope', 'הטעויות שלי', bad || ''),
      row('#numbers', 'square', 'hash', 'מספרים שחשוב לזכור', got(numN, numP.length)),
      // חומר הלימוד הרשמי: קישור בלבד (הטקסט מוגן בזכויות המדינה – ממתינים לאישור הרלב"ד להטמעה)
      `<a class="rowi" href="https://www.gov.il/he/pages/driving_textbook" target="_blank" rel="noopener noreferrer">${sg('green', 'book-open')}<span class="t"><b>ספר הלימוד הרשמי (הרלב"ד)</b><small>"נוהגים אחרת נוהגים נכון" · נפתח באתר gov.il</small></span>${ic('external-link', 'chev')}</a>`,
    ], due || '')}
    ${grp('deep', 'sparkles', 'להבין לעומק', [
      row('#enrich', 'circle', 'sparkles', 'העשרה: להבין יותר', got(enN, en.length)),
      row('#sims', 'circle', 'flask-conical', 'המחשות: משחקים עם הפיזיקה', got(simN, simT)),
      row('#hazard', 'tri', 'siren', 'לזהות סכנות בכביש', hz.length ? `${avg(hz.map(h => h.score)).toFixed(1)}/5` : ''),
      mv.length ? row('#parking', 'square', 'square-parking', 'חנייה ותמרון', usedK('parking')) : '',
      row('#glossary', 'square', 'book-open', 'מילון מונחים', got(glN, Object.keys(GLOSSARY).length)),
    ])}
    ${grp('road', 'badge-check', 'הדרך לרישיון', [
      row('#exammap/steps', 'circle', 'list-checks', 'שלבי ההכנה למבחן'),
      row('#journal', 'square', 'notebook-pen', 'יומן שיעורי נהיגה', min ? `<bdi>${done}/${min}</bdi>` : done || ''),
      PRETRIP_FOR(L) ? row('#pretrip', 'square', 'clipboard-check', 'בדיקה לפני נסיעה', pretripDone() || usedK('pretrip')) : '',
      roadtestFor(RT_GROUP[L.group]) ? row('#roadtest', 'green', 'badge-check', 'הטסט המעשי') : '',
      row('#examday', 'green', 'calendar-check', 'יום המבחן'),
    ])}
    ${grp('me', 'gauge', 'אני והמסלול שלי', [
      row('#me', 'circle', 'gauge', 'ההתקדמות שלי'),
      row('#acquired', 'green', 'circle-check', 'מה שכבר רכשת', acqN || ''),
      row('#level', 'amber', 'zap', 'הרמה שלי והמסלול המהיר', fastOn() ? 'מהיר' : ''),
      row('#start', 'circle', 'map', 'איך לומדים כאן'),
    ])}
    ${grp('info', 'info', 'שיתוף ומידע', [
      act('data-spread', 'circle', 'share-2', 'לשתף עם חברים'),
      row('#settings/data', 'square', 'download', 'נתונים וגיבוי'),
      row('#settings/about', 'circle', 'info', 'על האפליקציה'),
    ])}
    ${SUPPORT_LIVE && (!inPlay || playOk()) ? `<a class="mo-sup" href="#support"><span class="mo-sup-i">${ic('heart')}</span><span><b>בא לך לפנק את צוות הפיתוח?</b><small>${state.plan?.sup?.d ? 'כבר פינקת – תודה מכל הלב!' : 'האפליקציה חינמית ובלי פרסומות – פינוק קטן שומר עליה כזאת'}</small></span>${ic('chevron-left')}</a>` : ''}
    <p class="hint mo-set">${ic('settings', 'inl')} ההגדרות: בכפתור "הגדרות" בתפריט, בכל דף.</p>`);
  m.querySelectorAll('details.mo-sec').forEach(d => d.addEventListener('toggle', () => { d.open ? moreOpen.add(d.dataset.mo) : moreOpen.delete(d.dataset.mo); }));
}
const moreOpen = new Set();
// #tools הישן: אותו מרכז, כתובת חדשה
function tools() { history.replaceState(null, '', '#more'); more(); }
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

// ---------------------------------------------------------------- חנייה
function parking(key) {
  const L = lic(), list = maneuversFor(L.group);
  if (!list.length) { view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>חנייה ותמרון</h1><p class="lede">אין עדיין מדריך חנייה לסוג הרכב הזה.</p>`); return; }
  const k = list.some(([id]) => id === key) ? key : list[0][0], M = MANEUVERS[k];
  if (key != null && key !== k) fallback('#parking');
  const vids = M.videos.slice().sort((a, b) => (a.lang === 'he') - (b.lang === 'he'));
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>${esc(M.title)}</h1>
    ${list.length > 1 ? `<div class="seg" role="tablist">${list.map(([id, x]) => `<a role="tab" aria-selected="${id === k}" class="${id === k ? 'on' : ''}" href="#parking/${id}">${esc(x.title)}</a>`).join('')}</div>` : ''}
    <p class="sub">חץ שמאלה = השלב הבא. הרכב הכחול הוא אתה.</p>
    <section class="panel pk-host" id="pk"></section>
    <div class="pk-say">${sayBtn('הקראת השלב', { target: '#pk .pk-step', text: true })}</div>
    <h2>כללי אצבע${sayBtn('הקראת כללי האצבע', { target: '.thumbs' })}</h2>
    <ol class="thumbs">${M.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ol>
    <h2>יציאה מהחנייה${sayBtn('הקראת היציאה מהחנייה', { target: '.pk-exit' })}</h2>
    <ol class="steps-plain pk-exit">${M.exit.map(r => `<li>${esc(r)}</li>`).join('')}</ol>
    <h2>טעויות שמכשילות בטסט${sayBtn('הקראת הטעויות', { target: '.mistakes' })}</h2>
    <ul class="mistakes">${M.mistakes.map(r => `<li>${ic('triangle-alert')}<span>${esc(r)}</span></li>`).join('')}</ul>
    <h2>סרטוני הדגמה</h2>
    <p class="hint">הסרטונים נפתחים כאן, בנגן של יוטיוב. ${vids.some(v => v.lang === 'he') ? 'הסרטונים הראשונים באנגלית; המסומנים "עברית" – בעברית.' : 'כל הסרטונים באנגלית. התנועות זהות, רק לזכור שבחלק מהמדינות נוסעים בצד שמאל.'}</p>
    <div class="vids">${vids.map(v => `<button class="vcard" type="button" data-vid="${esc(v.id)}" data-title="${esc(v.title)}">
      <span class="thumb"><img src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="play">${ic('play')}</span></span>
      <span class="vt"><b>${esc(v.title)}</b><span class="lang ${v.lang}">${v.lang === 'he' ? 'עברית' : 'אנגלית'}</span></span></button>`).join('')}</div>
    <p class="note crit">${ic('shield-alert')}<span>המדריך הוא עזר להבנה ולזיכרון, לא תחליף לשיעור. בטסט קובעת ההנחיה של הבוחן, והמורה שלך יודע מה מתאים לרכב שלך.</span></p>`);
  m.querySelectorAll('.vcard img').forEach(img => img.onerror = () => img.closest('.thumb').classList.add('noimg'));
  renderManeuver(m.querySelector('#pk'), k);
}
function openVideo(id, title) {
  if (!/^[\w-]{6,20}$/.test(id)) return;
  if (navigator.onLine === false) { toast('סרטונים צריכים חיבור לאינטרנט.', 'warn'); return; }
  let d = document.getElementById('vdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'vdlg'; d.className = 'vmodal';
    document.body.appendChild(d);
    d.addEventListener('close', () => { d.innerHTML = ''; });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x')) d.close(); });
  }
  d.innerHTML = `<div class="vm-in"><div class="vm-bar"><b>${esc(title || '')}</b><button class="x" type="button" aria-label="סגירת הסרטון">${ic('x')}</button></div>
    <div class="vframe"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="${esc(title || 'סרטון')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <a class="vm-ext" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">${ic('external-link')} הסרטון לא נטען? פתח ביוטיוב</a></div>`;
  d.showModal();
}

// ---------------------------------------------------------------- תפיסת סיכונים
function hazard(id) {
  const sc = SCENARIOS.find(s => s.id === id);
  if (!sc && id != null) fallback('#hazard');
  if (!sc) {
    const best = {}; state.hz.forEach(h => best[h.id] = Math.max(best[h.id] ?? 0, h.score));
    view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>לזהות סכנות בכביש</h1>
      <p class="lede sub" data-read>${sayBtn('הקראת ההסבר')}לחץ "זיהיתי סכנה" ברגע שאתה רואה רמז. מוקדם יותר = יותר נקודות.</p>
      ${how('<p><b>מה לוחצים:</b> את הכפתור "זיהיתי סכנה" מתחת לאיור (או על האיור), ברגע שאתה רואה רמז: כדור, פנסי בלימה, דלת שנפתחת.</p><p><b>הניקוד, 0 עד 5:</b> מיד אחרי הרמז = 5, ממש ברגע האחרון = 1, אחרי שהסכנה קרתה = 0. כל לחיצה לפני שיש רמז מורידה נקודה.</p>')}
      <div class="rows">${SCENARIOS.map((s, i) => `<a class="rowi" href="#hazard/${s.id}">${sg(best[s.id] >= 4 ? 'green' : 'tri', best[s.id] >= 4 ? 'check' : 'siren')}<span class="t"><b>${i + 1}. ${esc(s.title)}</b><small>${best[s.id] != null ? `הכי טוב: ${nn(best[s.id])}/5` : 'עוד לא ניסית'}</small></span>${ic('chevron-left')}</a>`).join('')}</div>
      ${rstFoot('hazard')}
      <div class="fine-row">${fine('hazard', 'על התרחישים')}</div>`);
    return;
  }
  const m = view(`<a href="#hazard" class="back">${ic('chevron-right')} כל התרחישים</a><h1>${esc(sc.title)}</h1>
    <div id="hzhost" class="hz-host"><div class="hz-start"><p>אתה ברכב הכחול. התמקד בכביש שלפניך ולחץ ברגע שאתה מזהה סכנה מתפתחת.</p><button class="btn" id="go">${ic('play')} התחל</button></div></div>
    <div id="hzres" aria-live="polite"></div>`);
  const host = m.querySelector('#hzhost');
  m.querySelector('#go').onclick = () => {
    sfx('start');
    // מעבר לרקע באמצע תרחיש (שיחה, מסך נעול): עוצרים בלי לשמור – אחרת הזמן "רץ" והתוצאה 0/5 נשמרת
    let running = true;
    const onVis = () => {
      if (!document.hidden || !running) return;
      stopAll(); setCleanup(null); hazard(sc.id);
      const res = document.getElementById('hzres');
      if (res) res.innerHTML = `<div class="verdict warn">${ic('pause')}<div>התרחיש הופסק – נסה שוב.<br><span>האפליקציה עברה לרקע באמצע התרחיש, ולכן התוצאה לא נשמרה.</span></div></div>`;
    };
    const stopAll = () => { running = false; document.removeEventListener('visibilitychange', onVis); try { stopRun?.(); } catch {} };
    document.addEventListener('visibilitychange', onVis);
    const stopRun = runScenario(host, sc, r => {
      if (!running) return;
      running = false; document.removeEventListener('visibilitychange', onVis);
      state.hz.push({ id: sc.id, score: r.score, t: Date.now() }); if (state.hz.length > 200) state.hz.shift(); save();
      sfx(r.score >= 4 ? 'ok' : r.score ? 'guess' : 'bad');
      const i = SCENARIOS.indexOf(sc), nx = SCENARIOS[i + 1];
      m.querySelector('#hzres').innerHTML = `<div class="verdict ${r.score >= 4 ? 'ok' : r.score ? 'warn' : 'bad'}">${ic(r.score >= 4 ? 'check' : r.score ? 'eye' : 'x')}<div><span class="num">${nn(r.score)}/5</span> ${esc(r.why)}</div></div>
        <section class="block"><h3>${ic('eye')} מה היה צריך לראות${sayBtn('הקראת ההסבר', { target: '#hzres .verdict, #hzres .block' })}</h3>
          <div class="sa"><span class="lbl">הרמז</span><p>${esc(sc.cue)}</p></div>
          <div class="sa"><span class="lbl">המשמעות</span><p>${esc(sc.meaning)}</p></div>
          <div class="sa"><span class="lbl">מה עלול לקרות</span><p>${esc(sc.predict)}</p></div>
          <div class="sa"><span class="lbl">מה עושים</span><p>${esc(sc.act)}</p></div></section>
        <div class="duo"><a class="btn ghost" href="#hazard/${sc.id}">${ic('refresh-cw')} שוב</a>${nx ? `<a class="btn" href="#hazard/${nx.id}">התרחיש הבא ${ic('chevron-left')}</a>` : `<a class="btn" href="#hazard">${ic('list-checks')} כל התרחישים</a>`}</div>`;
      m.querySelector('#hzres').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    setCleanup(stopAll);
  };
}

// ---------------------------------------------------------------- יומן שיעורים
// מינימום שיעורים לפי gov.il (נבדק 26.11.2026): [בסיס, מופחת, תנאי ההפחתה]
const LESSON_MIN = { A2: [15], A1: [15, 8, 'יש לי רישיון A2'], A: [8], B: [28], C1: [32, 20, 'יש לי רישיון B'], C: [20], CE: [12], D: [40, 30, 'יש לי רישיון C1'] };
const lessonMin = () => { const r = LESSON_MIN[state.license]; if (!r) return null; return state.journal.hasB && r[1] ? r[1] : r[0]; };
const SKILLS = {
  truck: ['בדיקת רכב לפני נסיעה: צמיגים, אורות, לחץ אוויר', 'כוונון מראות ומושב, חגורה', 'יציאה מהשפה ושילוב בתנועה', 'מבט במראות כל 5‎–‎8 שניות', 'פנייה ימינה: נכנסים עמוק בצומת והגלגלים האחוריים לא עולים על המדרכה', 'פנייה שמאלה בצומת', 'נתיב ימני בצומת (מעל 10,000 ק"ג)', 'כיכר עם רכב ארוך', 'רווח של 3–4 שניות לפחות', 'התחלת נסיעה בעלייה', 'ירידה עם בלמנוע ומאט', 'נסיעה לאחור בקו ישר', 'כניסה לאחור לרמפה / מפרץ', 'עצירה ליד שפה וחנייה'],
  bus: ['בדיקת רכב לפני נסיעה', 'כוונון מראות', 'עצירה בתחנה ויציאה ממנה', 'פנייה ימינה רחבה', 'כיכר עם רכב ארוך', 'רווח של 3–4 שניות לפחות', 'נסיעה חלקה (נוסעים עומדים)', 'נסיעה לאחור בקו ישר', 'כניסה לאחור למפרץ'],
  car: ['כוונון מושב, מראות וחגורה', 'יציאה מהשפה ושילוב בתנועה', 'מבט במראות ושטח מת', 'פנייה ימינה ושמאלה', 'כיכר', 'זכות קדימה בצומת', 'רווח של 2 שניות לפחות', 'התחלת נסיעה בעלייה', 'עקיפה בטוחה', 'חנייה במקביל', 'חנייה בניצב', 'פרסה / סיבוב בשלוש תנועות'],
  moto: ['ציוד מגן', 'בדיקת אופנוע לפני רכיבה', 'מבט רחוק ומבט לפנייה', 'בלימה משולבת', 'השתלבות ומיקום בנתיב', 'פנייה בהטיה', 'רכיבה איטית ושליטה', 'חנייה ורגלית'],
  tractor: ['בדיקה לפני נסיעה', 'נסיעה איטית בשול', 'פנייה עם נגרר', 'סימון והארה', 'חנייה'],
  ebike: ['קסדה ותאורה', 'רכיבה בשביל אופניים', 'מעבר צומת', 'הולכי רגל', 'חנייה'],
};
const SKILL_LV = ['לא תרגלתי', 'תרגלתי', 'בטוח בזה'];
function journal() {
  const J = state.journal, L = lic(), r = LESSON_MIN[state.license], min = lessonMin();
  const done = (+J.prior || 0) + J.lessons.length, skills = SKILLS[L.group] || SKILLS.car;
  const sk = skills.map(t => J.skills[t] || 0), conf = sk.filter(x => x === 2).length;
  const today = new Date().toLocaleDateString('en-CA');
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>יומן שיעורי נהיגה</h1>
    <section class="panel jsum">
      <div class="goal"><span class="num"><b>${done}</b>${min ? `/${min}` : ''}</span><span class="meter green"><i style="width:${min ? pct(Math.min(1, done / min)) : '0%'}"></i></span></div>
      <p class="hint">${min ? (done >= min ? 'השלמת את מינימום השיעורים לדרגה. ההחלטה על טסט היא של המורה.' : `עוד ${min - done} שיעורים למינימום של ${L.name}.`) : 'לדרגה הזו אין מינימום שיעורים שאומת. המורה קובע.'}</p>
      <label class="tog"><span><b>שיעורים שעשיתי לפני היומן</b><small>מהמסמך של המורה</small></span><input type="number" id="prior" class="field num" min="0" max="200" value="${+J.prior || 0}" inputmode="numeric"></label>
      ${r?.[2] ? `<label class="tog"><span><b>${r[2]}</b><small>מוריד את המינימום ל-${r[1]} שיעורים</small></span><input type="checkbox" class="switch" id="hasb" ${J.hasB ? 'checked' : ''}></label>` : ''}
    </section>

    <h2>השיעור הבא</h2>
    <section class="panel">
      <label class="tog"><span><b>מועד</b><small>תזכורת ביומן שעה לפני</small></span><input type="datetime-local" id="nxt" value="${esc(J.next || '')}"></label>
      ${J.next ? `<button class="btn sm ghost" id="ics-lesson">${ic('calendar-days')} הוסף ליומן</button>` : ''}
      ${skills.some((t, i) => sk[i] < 2) ? `<p class="hint"><b>להציע למורה לתרגל:</b> ${esc(skills.filter((t, i) => sk[i] === 0).slice(0, 3).join(', ') || skills.filter((t, i) => sk[i] === 1).slice(0, 3).join(', '))}</p>` : ''}
    </section>

    <h2>מיומנויות לטסט <small class="mute num">${conf}/${skills.length}</small></h2>
    <p class="hint">לחיצה מעבירה בין: לא תרגלתי ← תרגלתי ← בטוח בזה.</p>
    <div class="skills">${skills.map((t, i) => `<button class="skill lv${sk[i]}" data-i="${i}" aria-label="${esc(t)}: ${SKILL_LV[sk[i]]}"><span class="dot">${ic(sk[i] === 2 ? 'check' : sk[i] === 1 ? 'activity' : 'square')}</span><span>${esc(t)}</span><small>${SKILL_LV[sk[i]]}</small></button>`).join('')}</div>

    <h2>הוספת שיעור</h2>
    <section class="panel">
      <div class="duo"><label class="fld"><span>תאריך</span><input type="date" id="ld" value="${today}" max="${today}"></label><label class="fld"><span>דקות</span><input type="number" id="lm" value="40" min="20" max="240" step="5" inputmode="numeric"></label></div>
      <label class="fld"><span>מה תרגלנו</span><input type="text" id="lw" maxlength="120" placeholder="למשל: רמפה, כיכרות בקריית שמונה"></label>
      <label class="fld"><span>מה אמר המורה לשפר</span><textarea id="ln" rows="2" maxlength="400" placeholder="מה שחשוב לזכור לשיעור הבא"></textarea></label>
      <button class="btn wide" id="ladd">${ic('notebook-pen')} שמירת השיעור</button>
    </section>

    ${J.lessons.length ? `<h2>שיעורים ביומן</h2><ol class="lessons">${J.lessons.slice().reverse().map((l, ri) => { const i = J.lessons.length - 1 - ri; return `<li><div><b>שיעור ${(+J.prior || 0) + i + 1}</b><small>${new Date(l.d + 'T12:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })}, ${nn(l.min)} דק'</small></div>${l.w ? `<p>${esc(l.w)}</p>` : ''}${l.n ? `<p class="hint">${ic('pencil-line')} ${esc(l.n)}</p>` : ''}<button class="lx" data-del="${i}" aria-label="מחיקת שיעור">${ic('x')}</button></li>`; }).join('')}</ol>` : `<h2>שיעורים ביומן</h2><p class="empty">${ic('notebook-pen')}עוד אין שיעורים ביומן. אחרי כל שיעור, רשום כאן מה תרגלתם ומה המורה ביקש לשפר.</p>`}
    ${rstFoot('journal')}
    <div class="fine-row">${fine('journal', 'על היומן והמינימום')}</div>`);
  m.querySelector('#prior').onchange = e => { J.prior = Math.max(0, Math.min(200, Math.round(+e.target.value) || 0)); save(); journal(); };
  m.querySelector('#hasb')?.addEventListener('change', e => { J.hasB = e.target.checked; save(); journal(); });
  m.querySelector('#nxt').onchange = e => { J.next = e.target.value || null; save(); journal(); };
  m.querySelector('#ics-lesson')?.addEventListener('click', () => downloadICS({ title: `שיעור נהיגה – ${L.name}`, desc: 'לפני השיעור: לעבור על "מה אמר המורה לשפר" ביומן.', start: new Date(J.next), minutes: 45, alarmMin: 60, filename: 'שיעור-נהיגה' }));
  m.querySelectorAll('.skill').forEach(b => b.onclick = () => { const t = skills[+b.dataset.i]; J.skills[t] = ((J.skills[t] || 0) + 1) % 3; save(); sfx('tap'); journal(); });
  m.querySelector('#ladd').onclick = () => {
    const d = m.querySelector('#ld').value || today, min = Math.max(20, Math.min(240, +m.querySelector('#lm').value || 40));
    J.lessons.push({ d, min, w: m.querySelector('#lw').value.trim().slice(0, 120), n: m.querySelector('#ln').value.trim().slice(0, 400) });
    J.lessons.sort((a, b) => a.d.localeCompare(b.d)); save(); sfx('ok'); toast('השיעור נשמר.'); journal();
  };
  let armed = null;
  m.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (armed !== b) { armed = b; b.classList.add('armed'); b.setAttribute('aria-label', 'לחץ שוב כדי למחוק'); toast('לחץ שוב כדי למחוק את השיעור.', 'warn'); return; }
    J.lessons.splice(+b.dataset.del, 1); save(); journal();
  });
}

// ---------------------------------------------------------------- הטסט המעשי
const RT_GROUP = { truck: 'truck', bus: 'bus', car: 'car', moto: 'moto' };
const RT_KIND = { fail: ['octagon-x', 'עבירה שהבוחן יסמן'], check: ['badge-check', 'נבדק בטסט'], tip: ['lightbulb', 'טיפ'] };
function roadtest() {
  const L = lic(), R = roadtestFor(RT_GROUP[L.group]);
  if (!R) { view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>הטסט המעשי</h1><p class="lede">אין עדיין מדריך טסט מעשי לסוג הרישיון הזה.</p>`); return; }
  view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>הטסט המעשי – ${esc(L.name)}</h1>
    ${sayBtn('הקראת כל המדריך', { text: true, cls: 'rdbar', target: '.rt-intro, .rt-list' })}
    <div class="rt-intro"><p class="lede">${esc(R.intro)}</p></div>
    <div class="legend rt-legend">${Object.entries(RT_KIND).map(([k, [i, t]]) => `<span class="rt-k ${k}">${ic(i)}${t}</span>`).join('')}</div>
    ${R.sections.map(sec => `<h2>${esc(sec.title)}</h2><ul class="rt-list">${sec.items.map(it => { const [i, t] = RT_KIND[it.kind] || RT_KIND.tip; const src = it.src != null && R.sources[it.src];
      return `<li class="rt-i ${esc(it.kind)}"><span class="rt-ic" title="${t}">${ic(i)}</span><span><b>${esc(it.t)}</b>${it.d ? `<small>${esc(it.d)}</small>` : ''}${src ? `<a class="rt-src" href="${esc(src.url)}" target="_blank" rel="noopener">מקור: ${esc(src.title)}</a>` : ''}</span></li>`; }).join('')}</ul>`).join('')}
    <p class="note crit">${ic('shield-alert')}<span>אין רשימה רשמית מפורסמת של "טעויות פוסלות": הבוחן מסמן ליקויים בטופס ממוחשב, והמחשב קובע את התוצאה. העבירות המסומנות כאן הן הוראות מפורשות בחוק. בכל שאלה – המורה שלך והבוחן קובעים.</span></p>`);
}

// ---------------------------------------------------------------- יום המבחן
const EXAM_CHECK = ['תעודה מזהה בתוקף (תעודת זהות / רישיון / דרכון)', 'שעה ומקום של התור – בדקתי במסרון', 'יוצא עם 15 דקות מרווח', 'משקפיים / עדשות, אם צריך', 'אכלתי ושתיתי משהו קל', 'טלפון על שקט'];
function examday() {
  state.plan = state.plan || {}; const ck = state.plan.check ||= {};
  const dl = daysLeft(), P = pool(), pp = passProbability(P).pass || 0, ex = myExams().slice(-3);
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>יום המבחן</h1>
    <section class="panel countdown">${dl == null ? `<p>עוד לא קבעת תאריך מבחן.</p><a class="btn sm" href="#exammap">${ic('calendar-days')} קביעת תאריך</a>`
      : dl < 0 ? `<p><b>תאריך המבחן שקבעת כבר עבר.</b> נקבע מועד חדש?</p><a class="btn sm" href="#exammap">${ic('calendar-days')} עדכון תאריך</a>`
      : `<div class="cd">${dl === 0 ? `<span><b>המבחן היום.</b> בהצלחה!</span>` : `<b class="num">${dl}</b><span>${dl === 1 ? 'יום למבחן' : 'ימים למבחן'}</span>`}</div>
      <p class="hint">${ex.length ? `סיכוי לעבור לפי מה שתרגלת: <b class="num">${pct(pp)}</b>. ` : ''}${ex.length ? `${ex.length === 1 ? 'המבחן האחרון' : `${ex.length} המבחנים האחרונים`}: <bdi>${ex.map(e => nn(e.s)).join(', ')}</bdi>.` : 'הסיכוי לעבור יוצג אחרי המבחן המלא הראשון.'}</p>`}</section>

    <h2>מה לוקחים${sayBtn('הקראת הרשימה', { target: '.checks' })}</h2>
    <div class="checks">${EXAM_CHECK.map((t, i) => `<label class="chk"><input type="checkbox" data-i="${i}" ${ck[i] ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>

    <h2>הערב שלפני</h2>
    <a class="plate" href="#eve">${ic('moon')}<span><b>מצב "ערב לפני"</b><small>לחיצה אחת: מבחן מלא, חזרה על הטעויות שלו בלבד, ולישון</small></span>${state.plan.eve && dayKey(state.plan.eve.t) === dayKey(Date.now()) ? `<span class="count num">${ic('check')}</span>` : ''}</a>
    <p class="hint">או שלב אחר שלב:${sayBtn('הקראת השלבים', { target: '.ed-eve' })}</p>
    <ol class="steps-plain ed-eve">
      <li>מבחן אחד מלא, לא יותר. <a href="#exam">למבחן</a></li>
      <li>חזרה על הטעויות מהמבחן בלבד, בלי חומר חדש. <a href="#lab">לטעויות שלי</a></li>
      <li>מעבר מהיר על המספרים שחשוב לזכור. <a href="#numbers">למספרים</a></li>
      <li>לישון בזמן. השינה היא חלק מהלמידה: בה הזיכרון מתקבע.</li></ol>

    <h2>לפני שנכנסים: דקה של נשימה${sayBtn('הקראת ההסבר', { target: '.breath .hint' })}</h2>
    <section class="panel breath">
      <div class="br-circle" id="br" aria-hidden="true"><span id="brt">מוכן</span></div>
      <p class="hint">נשימת קופסה: 4 שניות שאיפה, 4 עצירה, 4 נשיפה, 4 עצירה. מורידה דופק ומחזירה ריכוז. 4 סבבים מספיקים.</p>
      <button class="btn wide ghost" id="brgo">${ic('wind')} להתחיל נשימה</button></section>

    <h2>בתוך המבחן${sayBtn('הקראת הטיפים', { target: '.ed-tips' })}</h2>
    <div class="rows ed-tips">
      <div class="rowi">${sg('circle', 'eye')}<span class="t"><b>הפועל והנסיבות קודם</b><small>רשאי / חייב / אסור, משקל, סוג דרך ושעה. רק אז התשובות.</small></span></div>
      <div class="rowi">${sg('circle', 'target')}<span class="t"><b>שאלה עמומה? חפש את התשובה השונה</b><small>אם שלוש תשובות נשענות על אותו עיקרון, הן כמעט תמיד המסיחים. הרביעית, השונה מהן, היא מה שבודקים.</small></span></div>
      <div class="rowi">${sg('circle', 'flag')}<span class="t"><b>שאלה תקועה? סמן ודלג</b><small>40 דקות ל-30 שאלות: יותר מדקה לשאלה. חוזרים לשאלות המסומנות בסוף.</small></span></div>
      <div class="rowi">${sg('circle', 'refresh-cw')}<span class="t"><b>אל תחליף תשובה בלי סיבה</b><small>שינוי רק כשמצאת פרט שפספסת, לא בגלל תחושה.</small></span></div>
      <div class="rowi">${sg('circle', 'volume-2')}<span class="t"><b>אפשר לבקש הקראה</b><small>במבחן הממוחשב יש שמע. מי שזקוק לכך יכול לבקש מבחן בעל-פה עם אישור מתאים.</small></span></div>
    </div>
    <a class="plate outline" href="#practice" style="margin-top:20px">${ic('play')}<span><b>חימום של 15 שאלות</b><small>בבוקר המבחן: חזרות על מה שכבר יודעים, לביטחון</small></span></a>`);
  m.querySelectorAll('.chk input').forEach(c => c.onchange = () => { ck[c.dataset.i] = c.checked; save(); if (EXAM_CHECK.every((_, i) => ck[i])) { sfx('ok'); toast('הכול מוכן. בהצלחה!'); } });
  // נשימת קופסה
  let tm = null;
  const stopBr = () => { clearTimeout(tm); tm = null; const c = m.querySelector('#br'); if (c) { c.className = 'br-circle'; m.querySelector('#brt').textContent = 'מוכן'; } };
  setCleanup(stopBr);
  m.querySelector('#brgo').onclick = e => {
    if (tm) { stopBr(); e.currentTarget.innerHTML = `${ic('wind')} להתחיל נשימה`; return; }
    e.currentTarget.innerHTML = `${ic('square-stop')} עצירה`;
    const ph = [['in', 'שאיפה'], ['hold', 'עצירה'], ['out', 'נשיפה'], ['hold2', 'עצירה']]; let n = 0;
    const step = () => {
      if (n >= 16) { stopBr(); m.querySelector('#brgo').innerHTML = `${ic('wind')} עוד סבב`; sfx('done'); return; }
      const [cls, t] = ph[n % 4]; m.querySelector('#br').className = 'br-circle ' + cls; m.querySelector('#brt').textContent = t; if (document.documentElement.dataset.theme !== 'night') navigator.vibrate?.(20);
      n++; tm = setTimeout(step, 4000);
    };
    step();
  };
}

// ---------------------------------------------------------------- ערב לפני: מבחן → טעויות המבחן → לישון
function eve() {
  state.plan = state.plan || {};
  const P = pool(), last = state.plan.eve;
  const m = view(`<a href="#examday" class="back">${ic('chevron-right')} יום המבחן</a><h1>ערב לפני המבחן</h1>
    <p class="sub">שלושה שלבים, בלי חומר חדש.</p>
    <ol class="eve-steps">
      <li class="cur">${sg('green', 'flag')}<span><b>מבחן אחד מלא</b><small>30 שאלות, 40 דקות, כמו מחר</small></span></li>
      <li>${sg('amber', 'target')}<span><b>חזרה על הטעויות של המבחן הזה בלבד</b><small>עם הסבר מלא לכל טעות</small></span></li>
      <li>${sg('circle', 'moon')}<span><b>לישון</b><small>בשינה הזיכרון מתקבע</small></span></li></ol>
    ${ttsSupported() ? `<section class="panel"><label class="tog"><span><b>מבחן בשמע</b><small>כל שאלה וארבע האפשרויות מוקראות אוטומטית</small></span><input type="checkbox" class="switch" id="aud"></label></section>` : ''}
    <button class="plate green" id="go" type="button">${ic('flag')}<span><b>להתחיל: מבחן מלא</b><small>השעון מתחיל ברגע הלחיצה · כ-50 דקות בסך הכול</small></span></button>
    ${last ? `<p class="hint">בפעם הקודמת (${new Date(last.t).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}): <bdi>${nn(last.s)}/30</bdi> במבחן, ${last.wrong ? `<bdi>${nn(last.fixed)}/${nn(last.wrong)}</bdi> טעויות תוקנו בחזרה` : 'בלי טעויות'}.</p>` : ''}`);
  m.querySelector('#go').onclick = () => {
    const audio = !!m.querySelector('#aud')?.checked;
    if (audio && !hasHebrewVoice() && !recOn()) toast('לא נמצא קול עברי במכשיר. ההקראה עלולה לא להישמע; הטקסט מוצג על המסך. הוראות התקנה במסך המבחן.', 'warn', 5000);
    runExam(buildExam(P), { audio, back: '#eve', after: eveReview });
  };
}
function eveReview(res, s) {
  const wrong = res.filter(r => !r.ok).map(r => r.q);
  if (!wrong.length) return sleepScreen(s, 0, 0);
  runSession(shuffle(wrong), { mode: 'practice', title: 'ערב לפני · הטעויות מהמבחן', noTransfer: true, back: '#eve', onEnd: r2 => sleepScreen(s, wrong.length, r2.filter(x => x.ok).length) });
}
// הניסוח לפי המספרים בפועל: לא לומר "הכול תוקן" כשנשארו טעויות פתוחות
function sleepText(s, nWrong, fixed) {
  const head = s >= 26 ? (s >= 28 ? 'עברת, עם מרווח.' : 'עברת.') : 'המבחן הערב הוא תרגול, לא תחזית.';
  if (!nWrong) return `${head} לא היו טעויות לתקן.`;
  if (fixed >= nWrong) return `${head} ${nWrong === 1 ? 'הטעות היחידה תוקנה' : `כל ${nWrong} הטעויות תוקנו`} בחזרה.`;
  const open = nWrong - fixed;
  return `${head} ${fixed ? `${fixed} מתוך ${nWrong} טעויות תוקנו בחזרה; ` : 'הטעויות עברו חזרה עם הסבר, אבל עוד לא נענו נכון; '}${open === 1 ? 'השאלה שנשארה פתוחה תחזור' : `${open} השאלות שנשארו פתוחות יחזרו`} בתרגול הבא – לא הערב.`;
}
function sleepScreen(s, nWrong, fixed) {
  state.plan = state.plan || {}; state.plan.eve = { t: Date.now(), s, wrong: nWrong, fixed }; save();
  sfx('done'); stopFocusTimer();
  view(`<section class="night"><span class="moon" aria-hidden="true">${ic('moon')}</span>
      <h1>זהו להערב. לישון.</h1>
      <p>${sleepText(s, nWrong, fixed)} עוד שעה של לימוד עכשיו תוסיף פחות משנת לילה טובה.</p>
      <div class="stat3"><div><b class="num"><bdi>${s}/30</bdi></b><small>במבחן</small></div><div><b class="num">${nWrong}</b><small>טעויות</small></div><div><b class="num">${nWrong ? `<bdi>${fixed}/${nWrong}</bdi>` : '—'}</b><small>תוקנו בחזרה</small></div></div></section>
    <h2>עד הבוקר</h2>
    <div class="rows">
      <div class="rowi">${sg('circle', 'bed')}<span class="t"><b>מסך כבוי, לישון בזמן</b><small>הזיכרון מתקבע בשינה. אור מסך מאחר את ההירדמות.</small></span></div>
      <div class="rowi">${sg('circle', 'brain')}<span class="t"><b>בלי חומר חדש</b><small>מה שלא נכנס עד עכשיו לא ייכנס בלילה, וזה בסדר.</small></span></div>
      <div class="rowi">${sg('green', 'calendar-check')}<span class="t"><b>בבוקר: ארוחה קלה, תעודה מזהה, ולצאת בזמן</b><small>רשימת ההכנה ותרגיל נשימה מחכים במסך "יום המבחן".</small></span></div>
    </div>
    <div class="duo"><a class="btn" href="#examday">${ic('list-checks')} יום המבחן</a><a class="btn ghost" href="#home">${ic('house')} לבית</a></div>`);
}

// ---------------------------------------------------------------- בדיקת רכב לפני נסיעה
const PRETRIP_FOR = L => variantOf(L);
function pretripState() {
  const v = variantOf(lic()); if (!v) return null;
  const P = state.pretrip[v] ||= {};
  if (!P.done || typeof P.done !== 'object') P.done = {};
  if (typeof P.air !== 'boolean') P.air = airDefault(state.license);
  return { v, P, secs: sectionsFor(v, state.license, P.air) };
}
function pretripDone() {
  const x = pretripState(); if (!x) return '';
  const all = x.secs.flatMap(s => s.items), n = all.filter(it => x.P.done[it.id]).length;
  return n ? `${n}/${all.length}` : '';
}
function pretrip() {
  const x = pretripState();
  if (!x) { view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>בדיקה לפני נסיעה</h1><p class="lede">הסיבוב המודרך זמין לרכב פרטי, למשאית ולאוטובוס.</p>`); return; }
  const { v, P, secs } = x, all = secs.flatMap(s => s.items);
  const secDone = s => s.items.every(it => P.done[it.id]);
  const n = all.filter(it => P.done[it.id]).length, cur = secs.find(s => !secDone(s))?.id;
  const name = v === 'car' ? 'הרכב' : v === 'bus' ? 'האוטובוס' : 'המשאית';
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>בדיקת ${name} לפני נסיעה</h1>
    <p class="sub">סיבוב קבוע סביב ${name}, כדי ששום דבר לא יישכח.</p>
    <section class="panel pt-head">
      ${walkSVG(v, secs, secDone, cur)}
      <div class="pt-sum"><div class="goal"><span class="num"><b>${n}</b>/${all.length}</span><span class="meter green"><i style="width:${pct(n / all.length)}"></i></span></div>
        <p class="hint">${n === all.length ? 'הבדיקה הושלמה. נסיעה טובה.' : cur ? `התחנה הבאה: ${esc(secs.find(s => s.id === cur).title)}` : ''}</p>
        ${v !== 'car' ? `<label class="tog"><span><b>לרכב יש בלמי אוויר</b><small>מוסיף את בדיקת בניית הלחץ</small></span><input type="checkbox" class="switch" id="air" ${P.air ? 'checked' : ''}></label>` : ''}</div>
    </section>
    ${secs.map((s, i) => `<section class="pt-sec ${secDone(s) ? 'done' : ''}" id="pt-${s.id}" aria-labelledby="pth-${s.id}" data-read>
      <h2 id="pth-${s.id}"><span class="pt-n num" aria-hidden="true">${secDone(s) ? ic('check') : i + 1}</span>${esc(s.title)}<small class="mute num" data-read-skip><bdi>${s.items.filter(it => P.done[it.id]).length}/${s.items.length}</bdi></small>${sayBtn('הקראת הבדיקות: ' + s.title)}</h2>
      <div class="checks">${s.items.map(it => `<label class="chk pt"><input type="checkbox" data-id="${it.id}" ${P.done[it.id] ? 'checked' : ''}><span><b>${esc(it.t)}</b><span class="what">${esc(it.d)}</span><small class="why">${ic('lightbulb')}${esc(it.why)}</small></span></label>`).join('')}</div></section>`).join('')}
    <div class="duo"><button class="btn ghost" id="ptreset" type="button">${ic('rotate-ccw')} איפוס לבדיקה חדשה</button><a class="btn ghost" href="#journal">${ic('notebook-pen')} יומן שיעורים</a></div>
    <p class="note crit">${ic('shield-alert')}<span>הרשימה היא עזר כללי לסדר הבדיקה ולהבנתה, לא תחליף להוראות היצרן, להנחיית המורה או לבדיקה של איש מקצוע. ערכי לחץ ומפלסים – לפי הסימון ברכב ובמדריך שלו.</span></p>`);
  m.querySelectorAll('.chk.pt input').forEach(c => c.onchange = () => {
    if (c.checked) P.done[c.dataset.id] = 1; else delete P.done[c.dataset.id];
    save(); sfx('tap');
    const nowAll = all.every(it => P.done[it.id]);
    if (nowAll) { sfx('ok'); toast('כל הבדיקות הושלמו. נסיעה טובה.'); }
    const y = scrollY; pretrip(); window.scrollTo(0, y);
    document.querySelector(`.chk.pt input[data-id="${c.dataset.id}"]`)?.focus({ preventScroll: true });
  });
  m.querySelector('#air')?.addEventListener('change', e => { P.air = e.target.checked; save(); const y = scrollY; pretrip(); window.scrollTo(0, y); });
  let armed = false;
  m.querySelector('#ptreset').onclick = e => {
    if (!n) return toast('אין עדיין סימונים לאפס.');
    if (!armed) { armed = true; e.currentTarget.innerHTML = `${ic('triangle-alert')} לחץ שוב לאיפוס`; e.currentTarget.classList.add('danger'); return; }
    P.done = {}; save(); toast('הרשימה אופסה.'); pretrip();
  };
}

// ---------------------------------------------------------------- סטטיסטיקה אישית
const dayKey = t => new Date(t).toLocaleDateString('en-CA');
function stats() {
  const P = pool(), ids = new Set(P.map(q => q.id));
  const log = poolLog(P);
  const now = Date.now(), wk = log.filter(e => now - e.t < 7 * 864e5);
  const days = [...new Set(log.map(e => dayKey(e.t)))].sort();
  let best = 0, run = 0, prev = null;
  for (const d of days) { const dt = new Date(d); run = prev && (dt - prev) / 864e5 === 1 ? run + 1 : 1; best = Math.max(best, run); prev = dt; }
  const today = log.filter(e => dayKey(e.t) === dayKey(now)).length;
  const seen = P.filter(q => state.items[q.id]?.seen).length, mastered = P.filter(q => state.items[q.id]?.box >= 4).length;
  const beh = state.beh.filter(e => ids.has(e.id) && e.total > 400 && e.total < 15 * 60000);
  const minutes = Math.round(beh.reduce((s, e) => s + e.total, 0) / 60000);
  const sure = beh.filter(e => e.conf === 2);
  const exams = myExams().slice(-12);
  const topics = topicProgress(P);
  const cAgg = {};
  for (const q of P) { const it = state.items[q.id]; if (!it?.seen) continue; for (const k of q.k.slice(0, 1)) { const a = cAgg[k] ||= { ok: 0, n: 0 }; a.ok += it.ok; a.n += it.seen; } }
  const cList = Object.entries(cAgg).filter(([k, a]) => C[k] && a.n >= 3).map(([k, a]) => ({ k, acc: a.ok / a.n, n: a.n }));
  return {
    P, answered: log.length, acc: log.length ? log.filter(e => e.ok).length / log.length : 0, acc7: wk.length ? wk.filter(e => e.ok).length / wk.length : null, n7: wk.length,
    days: days.length, streak: streakNow(), best, today, goal: nn(state.profile?.goal) || 30, seen, mastered, minutes,
    calib: sure.length >= 5 ? sure.filter(e => e.ok).length / sure.length : null, exams, topics,
    strong: cList.filter(c => c.acc >= 0.8).sort((a, b) => b.acc - a.acc || b.n - a.n).slice(0, 3),
    growing: cList.filter(c => c.acc < 0.8).sort((a, b) => a.acc - b.acc).slice(0, 2),
    pass: passProbability(P).pass || 0,
    heat: heatDays(log, 84), weeks: weekly(log, 8),
    hz: state.hz.length ? avg(state.hz.slice(-12).map(h => h.score)) : null, hzN: state.hz.length,
    lessons: (+state.journal.prior || 0) + state.journal.lessons.length, lessonMin: lessonMin(),
    concepts: cList.sort((a, b) => b.acc - a.acc),
  };
}
// פעילות יומית ל-N ימים אחרונים (מסתיים היום)
function heatDays(log, n) {
  const cnt = {}; log.forEach(e => { const k = dayKey(e.t); cnt[k] = (cnt[k] || 0) + 1; });
  const out = [], d = new Date(); d.setHours(12, 0, 0, 0);
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d - i * 864e5); out.push({ k: dayKey(x), n: cnt[dayKey(x)] || 0, dow: x.getDay() }); }
  return out;
}
function weekly(log, n) {
  const now = Date.now(), out = [];
  for (let w = n - 1; w >= 0; w--) { const es = log.filter(e => now - e.t >= w * 7 * 864e5 && now - e.t < (w + 1) * 7 * 864e5); out.push({ n: es.length, acc: es.length ? es.filter(e => e.ok).length / es.length : null }); }
  return out;
}
// מפת חום: עמודה = שבוע, שורה = יום (א' למעלה). העוצמה לפי רבעונים של הימים הפעילים
function heatmap(days) {
  const act = days.map(d => d.n).filter(Boolean).sort((a, b) => a - b), q = p => act.length ? act[Math.min(act.length - 1, Math.floor(p * act.length))] : 1;
  const lv = n => !n ? 0 : n <= q(0.25) ? 1 : n <= q(0.5) ? 2 : n <= q(0.75) ? 3 : 4;
  const pad = days[0].dow, cells = Array(pad).fill(null).concat(days), cols = Math.ceil(cells.length / 7), cs = 14, gap = 3;
  const W = cols * (cs + gap) + 22, H = 7 * (cs + gap);
  return `<svg viewBox="0 0 ${W} ${H}" class="heat" role="img" aria-label="ימי לימוד ב-12 השבועות האחרונים: ${act.length} ימים פעילים">
    ${['א', 'ג', 'ה'].map((t, i) => `<text x="${W - 4}" y="${(i * 2) * (cs + gap) + cs - 3}" font-size="9" text-anchor="end" fill="var(--mute)">${t}</text>`).join('')}
    ${cells.map((c, i) => c ? `<rect x="${W - 22 - (Math.floor(i / 7) + 1) * (cs + gap)}" y="${(i % 7) * (cs + gap)}" width="${cs}" height="${cs}" rx="3" class="h${lv(c.n)}"><title>${new Date(c.k + 'T12:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })}: ${c.n} שאלות</title></rect>` : '').join('')}</svg>`;
}
function weekChart(ws) {
  const W = 320, H = 110, bw = 26, gap = (W - ws.length * bw) / (ws.length + 1), maxN = Math.max(1, ...ws.map(w => w.n));
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="שאלות ודיוק לפי שבוע, 8 שבועות">
    ${ws.map((w, i) => { const x = W - gap - (i + 1) * (bw + gap) + gap, h = (w.n / maxN) * (H - 34); return `<rect x="${x}" y="${H - 18 - h}" width="${bw}" height="${Math.max(h, w.n ? 2 : 0)}" rx="4" class="${w.acc == null ? '' : w.acc >= 0.87 ? 'b-good' : w.acc >= 0.7 ? 'b-mid' : 'b-low'}" fill="var(--line)"/>
      ${w.acc != null ? `<text x="${x + bw / 2}" y="${H - 22 - h}" font-size="9" text-anchor="middle" fill="var(--ink)">${Math.round(w.acc * 100)}%</text>` : ''}
      <text x="${x + bw / 2}" y="${H - 5}" font-size="9" text-anchor="middle" fill="var(--mute)">${i === ws.length - 1 ? 'השבוע' : `-${ws.length - 1 - i}`}</text>`; }).join('')}</svg>`;
}
function examChart(exams) {
  if (!exams.length) return '<p class="hint">עוד לא עשית מבחן מלא.</p>';
  const W = 320, H = 120, bw = Math.min(24, (W - 20) / exams.length - 6);
  const y = s => H - 18 - (s / 30) * (H - 30);
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="ציוני מבחנים">
    <line x1="0" x2="${W}" y1="${y(26)}" y2="${y(26)}" stroke="var(--green)" stroke-dasharray="4 4"/><text x="${W - 2}" y="${y(26) - 4}" font-size="9" text-anchor="end" fill="var(--green)">עובר 26</text>
    ${exams.map((e, i) => { const x = W - 14 - i * (bw + 6) - bw; return `<rect x="${x}" y="${y(e.s)}" width="${bw}" height="${H - 18 - y(e.s)}" rx="4" fill="${e.s >= 26 ? 'var(--green)' : 'var(--red)'}"/><text x="${x + bw / 2}" y="${H - 5}" font-size="9" text-anchor="middle" fill="var(--mute)">${nn(e.s)}</text>`; }).join('')}</svg>`;
}
function me() {
  const S = stats(), L = lic(), pr = state.profile ||= {};
  const goalP = Math.min(1, S.today / S.goal);
  const pp = passProbability(S.P), dl = daysLeft();
  const sign = dl == null ? `<b>מבחן</b><small>קבע תאריך ←</small>` : dl < 0 ? `<b>מבחן</b><small>התאריך עבר – עדכן ←</small>`
    : dl === 0 ? `<b>מבחן</b><span>היום</span>` : `<b>מבחן</b><span>${dl}</span> <small>${dl === 1 ? 'יום' : 'ימים'}</small>`;
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a>
    <div class="me-top"><h1>ההתקדמות שלי</h1><a class="guide-sign" href="#exammap">${sign}</a></div>
    <div class="road-caption"><span>סיכוי לעבור ${passChance(pp)}${fine('data', '')}</span><span>נראו <b class="num">${S.seen}</b>/${S.P.length}</span><span>רצף <b class="num">${S.streak}</b> ימים</span></div>
    <a class="plate green" href="#share" style="margin-top:14px">${ic('trophy')}<span><b>כרטיס ההתקדמות שלי</b><small>תמונה לשיתוף עם המשפחה</small></span></a>
    <a class="plate outline" href="#acquired" style="margin-top:10px">${ic('circle-check')}<span><b>מה שכבר רכשת</b><small>מונחים, כללים, מספרים, העשרה, כלים ושאלות שאתה כבר יודע</small></span>${ic('chevron-left')}</a>
    ${meProgress(S.P, S.topics)}
    <h2>פרטים</h2>
    <section class="panel">
      <label class="tog"><span><b>שם</b><small>יופיע בבית ובכרטיס ההתקדמות</small></span><input type="text" id="pname" value="${esc(pr.name || '')}" maxlength="24" placeholder="השם שלך" class="field"></label>
      <div class="tog"><span><b>רישיון</b><small>${esc(L.desc)}</small></span><a class="btn sm ghost" href="#onboarding">${esc(L.name)}</a></div>
      <label class="tog"><span><b>יעד יומי</b><small>שאלות ביום</small></span><select id="goal">${[15, 30, 50, 80, 120].map(g => `<option ${g === S.goal ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
      <label class="tog"><span><b>גודל טקסט</b><small>לקריאה נוחה</small></span><select id="tsize">${[['1', 'רגיל'], ['1.12', 'גדול'], ['1.25', 'גדול מאוד']].map(([v, l]) => `<option value="${v}" ${String(pr.scale || '1') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </section>

    <h2>היום</h2>
    <section class="panel"><div class="goal"><span class="num"><b>${S.today}</b>/${S.goal}</span><span class="meter green"><i style="width:${pct(goalP)}"></i></span></div>
      <p class="hint">${S.today >= S.goal ? 'עמדת ביעד היומי.' : `עוד ${S.goal - S.today} שאלות ליעד.`} רצף נוכחי: ${S.streak} ימים · הרצף הארוך ביותר: ${S.best}.</p></section>

    <h2>תמונת מצב</h2>
    <div class="tiles">
      <div class="tile"><b class="num">${S.answered}</b><small>תשובות</small></div>
      <div class="tile"><b class="num">${pct(S.acc)}</b><small>דיוק כולל</small></div>
      <div class="tile"><b class="num">${S.acc7 == null ? '—' : pct(S.acc7)}</b><small>דיוק ב-7 ימים</small></div>
      <div class="tile"><b class="num">${S.mastered}</b><small>שאלות שאתה כבר יודע</small></div>
      <div class="tile"><b class="num">${S.seen}/${S.P.length}</b><small>כיסוי המאגר</small></div>
      <div class="tile"><b class="num">${S.minutes}</b><small>דקות לימוד</small></div>
      <div class="tile"><b class="num">${S.days}</b><small>ימי לימוד</small></div>
      <div class="tile"><b class="num">${S.calib == null ? '—' : pct(S.calib)}</b><small>כש"בטוח" – צודק</small></div>
    </div>

    <h2>ימי לימוד</h2>
    <section class="panel">${heatmap(S.heat)}<div class="legend"><span>פחות</span>${[0, 1, 2, 3, 4].map(i => `<i class="h${i}"></i>`).join('')}<span>יותר</span></div></section>

    <h2>קצב ודיוק לפי שבוע</h2>
    <section class="panel">${S.weeks.some(w => w.n) ? weekChart(S.weeks) : '<p class="hint">אין עדיין נתונים.</p>'}<p class="hint">גובה = כמה שאלות. ירוק: 87% נכון ומעלה (כמו מבחן עובר).</p></section>

    <h2>מבחנים</h2>
    <section class="panel">${examChart(S.exams)}</section>

    <h2>מחוץ למאגר</h2>
    <div class="tiles">
      <a class="tile" href="#hazard"><b class="num">${S.hz == null ? '—' : S.hz.toFixed(1) + '/5'}</b><small>תפיסת סיכונים${S.hzN ? ` (${S.hzN} ניסיונות)` : ''}</small></a>
      <a class="tile" href="#journal"><b class="num">${S.lessons}${S.lessonMin ? '/' + S.lessonMin : ''}</b><small>שיעורי נהיגה</small></a>
    </div>

    ${S.concepts.length ? `<h2>שליטה לפי כלל</h2><div class="rows cl">${S.concepts.slice(0, 6).concat(S.concepts.length > 6 ? S.concepts.slice(-4) : []).filter((c, i, a) => a.indexOf(c) === i).map(c => `<a class="rowi" href="#concept/${c.k}">${topicSg(C[c.k].topic)}<span class="t"><b>${esc(C[c.k].title)}</b><span class="meter ${c.acc >= 0.8 ? 'green' : ''}"><i style="width:${pct(c.acc)}"></i></span></span><span class="end">${pct(c.acc)}</span></a>`).join('')}</div><p class="hint">למעלה החזקים, למטה מה שכדאי לחזק.</p>` : ''}`);
  bindTopicMenus(m);
  m.querySelector('#pname').addEventListener('change', e => { const v = e.target.value.trim().slice(0, 24); if (v === (pr.name || '')) return; pr.name = v; save(); toast('השם נשמר.'); });
  m.querySelector('#goal').addEventListener('change', e => { pr.goal = nn(e.target.value) || 30; save(); me(); });
  m.querySelector('#tsize').addEventListener('change', e => { pr.scale = e.target.value; save(); applyScale(); });
}
// רק הגדלים שבתפריט (ערך משובש מגיבוי לא יכול להגדיל את הטקסט עד מסך ריק)
// מצב "בנסיעה": כל הטקסט פי 1.15 (מעל גודל הטקסט שנבחר)
function applyScale() {
  const v = +state.profile?.scale, h = document.documentElement, car = h.dataset.theme === 'car' ? 1.15 : 1;
  h.style.fontSize = Math.round(([1, 1.12, 1.25].includes(v) ? v * 100 : 100) * car) + '%';
  // טקסט גדול (מההגדרות או מהדפדפן): כפתורים דביקים תופסים חלק גדול מדי מהמסך – מבוטלים (css: html.bigtext)
  h.classList.toggle('bigtext', parseFloat(getComputedStyle(h).fontSize) > 18);
}

// ---------------------------------------------------------------- מצב תצוגה
// js/theme.js מחיל את המצב השמור כבר ב-<head> (לפני הציור הראשון); כאן – בחירה, שמירה וכפתור מהיר בכותרת
const THEME_UI = { auto: ['sun-moon', 'אוטומטי', 'לפי הטלפון: בהיר ביום, כהה בלילה'], day: ['sun', 'יום', 'בהיר'], dark: ['moon', 'כהה', 'לחדר חשוך או לעיניים עייפות'], night: ['bed', 'לילה – לפני שינה', 'חם ועמום, בלי אור כחול ובלי צלילים'], car: ['car-front', 'בנסיעה', 'כנוסע: טקסט וכפתורים גדולים, בלי אנימציות'] };
const themeNow = () => THEMES.includes(state.settings.theme) ? state.settings.theme : 'auto';
function applyTheme() { window.tuTheme?.apply(themeNow()); applyScale(); }
function setTheme(t) {
  if (!THEMES.includes(t)) return;
  state.settings.theme = t; save(); applyTheme();
  if (t === 'car' && !state.ui.carTip) { state.ui.carTip = 1; save(); toast('רק כנוסע – לא לימוד בזמן נהיגה', 'warn', 6000); }
}
const themeBtn = () => { const [i, t] = THEME_UI[themeNow()]; return `<div class="thm"><button type="button" class="thm-b" data-thm aria-haspopup="menu" aria-expanded="false" aria-label="מצב תצוגה: ${t}">${ic(i)}</button></div>`; };
const themeMenuClose = () => { document.querySelectorAll('.thm-menu').forEach(x => x.remove()); document.querySelectorAll('[data-thm]').forEach(b => b.setAttribute('aria-expanded', 'false')); };
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-thm]'), t = e.target.closest?.('.thm-menu [data-t]');
  if (t) { setTheme(t.dataset.t); const host = t.closest('.thm'); themeMenuClose(); if (host) { host.outerHTML = themeBtn(); document.querySelector('[data-thm]')?.focus(); } return; }
  if (b) {
    const open = b.getAttribute('aria-expanded') === 'true'; themeMenuClose(); if (open) return;
    b.setAttribute('aria-expanded', 'true');
    b.insertAdjacentHTML('afterend', `<div class="thm-menu" role="menu" aria-label="מצב תצוגה">${Object.entries(THEME_UI).map(([k, [i, n, d]]) => `<button type="button" role="menuitemradio" aria-checked="${k === themeNow()}" data-t="${k}">${ic(i)}<span><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>`);
    b.nextElementSibling.querySelector('[aria-checked=true]')?.focus();
    return;
  }
  if (!e.target.closest?.('.thm-menu')) themeMenuClose();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.thm-menu')) { themeMenuClose(); document.querySelector('[data-thm]')?.focus(); } });

// ---------------------------------------------------------------- כרטיס התקדמות לשיתוף
function share() {
  const S = stats(), L = lic(), name = state.profile?.name || '';
  // "כללים חזקים" = כללים עם דיוק 80%+; בלעדיהם – הנושאים שהכי התקדמו בהם. לא לבלבל עם "שאלות שאתה כבר יודע" (יציבות בחזרה המרווחת)
  const strong = S.strong.length ? S.strong.map(x => C[x.k].title) : S.topics.filter(t => t.ms > 0 && t.t !== 'delta').sort((a, b) => b.ms - a.ms).slice(0, 2).map(t => t.title);
  const strongTitle = S.strong.length ? 'כללים חזקים' : strong.length ? 'הנושאים שהכי התקדמו' : 'הדרך התחילה';
  const growing = S.growing.map(x => C[x.k].title);
  const bestExam = S.exams.length ? Math.max(...S.exams.map(e => e.s)) : null;
  const data = { name, lic: L.name, strong, strongTitle, growing, bestExam, answered: S.answered, acc: S.acc, mastered: S.mastered, streak: Math.max(S.streak, S.best), seen: S.seen, total: S.P.length, group: L.group, days28: S.heat.slice(-28), activeDays: S.days, lessons: S.lessons, lessonMin: S.lessonMin, hz: S.hz };
  const m = view(`<a href="#me" class="back">${ic('chevron-right')} ההתקדמות שלי</a><h1>כרטיס ההתקדמות</h1>
    <p class="sub">תמונה מוכנה לשיתוף, בלי ציונים מביכים.</p>
    ${!name ? `<p class="hint">טיפ: הוסף שם בפרופיל כדי שיופיע בכרטיס.</p>` : ''}
    <div class="sharewrap"><canvas id="card" width="1080" height="1350" aria-label="כרטיס התקדמות"></canvas></div>
    <div class="duo"><button class="btn" id="sh">${ic('download')} שיתוף / שמירה</button><a class="btn ghost" href="#me">חזרה</a></div>
    <p class="hint">הכרטיס נוצר במכשיר שלך. שום מידע לא נשלח לשרת.</p>
    <h2>שתף את האפליקציה עצמה</h2>${shareAppBtns()}`);
  const cv = m.querySelector('#card');
  drawCard(cv, data).catch(() => {});
  m.querySelector('#sh').onclick = async () => {
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const file = new File([blob], 'ההתקדמות-שלי.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'ההתקדמות שלי בתאוריה' }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
}
const svgImg = (name, color, size = 48, sw = 2) => new Promise(res => {
  const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null);
  const tmp = document.createElement('div'); tmp.innerHTML = ic(name); const svg = tmp.firstElementChild;
  svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('stroke', color); svg.setAttribute('stroke-width', sw); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML);
});
// טקסט בקנבס ברוחב מוגבל: מקטינים את הגופן עד min, ואם עדיין לא נכנס – חותכים עם "…"
// suffix (למשל " בדרך") נשאר שלם; רק הטקסט שלפניו נחתך
function fitText(x, t, X, Y, maxW, size, min, family, weight, suffix = '') {
  t = String(t);
  let s = size; x.font = `${weight} ${s}px ${family}`;
  while (s > min && x.measureText(t + suffix).width > maxW) { s -= 2; x.font = `${weight} ${s}px ${family}`; }
  if (x.measureText(t + suffix).width > maxW) { while (t.length > 1 && x.measureText(t + '…' + suffix).width > maxW) t = t.slice(0, -1); t = t.trimEnd() + '…'; }
  x.fillText(t + suffix, X, Y);
}
async function drawCard(cv, d, fitted = false) {
  await Promise.all([document.fonts.load('400 60px "Secular One"'), document.fonts.load('700 30px Assistant'), document.fonts.load('400 30px Assistant')]).catch(() => {});
  const x = cv.getContext('2d'), W = 1080, H = cv.height, R = W - 80;
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };
  x.direction = 'rtl'; x.textAlign = 'right';
  // רקע
  x.fillStyle = '#EEF2F7'; x.fillRect(0, 0, W, H);
  // שלט כותרת כחול עם קו פנימי לבן
  x.fillStyle = '#0A58B5'; rr(40, 40, W - 80, 330, 36); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 6; rr(56, 56, W - 112, 298, 26); x.stroke();
  x.fillStyle = '#fff'; x.font = '400 40px "Secular One"'; x.fillText('תאוריה בהבנה', R - 40, 130);
  // השם מוקטן עד שהוא נכנס בין קצה השלט לאיור הרכב (x≈420), ואם עדיין ארוך – נחתך עם "…"
  if (d.name) fitText(x, d.name, R - 40, 230, R - 40 - 430, 78, 44, '"Secular One"', '400', ' בדרך');
  else { x.font = '400 78px "Secular One"'; x.fillText('בדרך', R - 40, 230); }
  fitText(x, `לרישיון ${d.lic}`, R - 40, 305, R - 40 - 430, 56, 36, '"Secular One"', '400');
  const veh = await svgImg(GROUP_IC[d.group] || 'car-front', '#ffffff', 150, 1.6);
  if (veh) { x.save(); x.translate(250, 120); x.scale(-1, 1); x.drawImage(veh, -150, 0); x.restore(); }
  // כביש התקדמות
  const p = d.total ? d.seen / d.total : 0, ry = 410;
  x.fillStyle = '#2B3440'; rr(40, ry, W - 80, 120, 26); x.fill();
  // קו הפרדה לבן מקווקו; הרכב נוסע שמאלה ולכן בנתיב העליון (נסיעה בימין הדרך), הטקסט בנתיב התחתון
  x.fillStyle = '#E9EDF2'; for (let i = 0; i < 18; i++) x.fillRect(80 + i * 54, ry + 57, 30, 6);
  x.fillStyle = '#fff'; x.font = '700 30px Assistant'; x.fillText(`כוסו ${Math.round(p * 100)}% מהמאגר`, R - 30, ry + 102);
  const vs = 44, vx = Math.max(40 + 20 + vs / 2, Math.min(W - 40 - 20 - vs / 2, W - 80 - p * (W - 160))); // ממורכז בנתיב העליון (ry..ry+57), לא נוגע בקו ובשוליים
  const v2 = await svgImg(GROUP_IC[d.group] || 'car-front', '#ffffff', vs, 2.2);
  if (v2) { x.save(); x.translate(vx + vs / 2, ry + (57 - vs) / 2); x.scale(-1, 1); x.drawImage(v2, 0, 0); x.restore(); }
  // ארבעה נתונים
  // מסגור מחזק: דיוק מוצג רק כשהוא כבר הישג (60%+); אחרת – מספר השאלות שתרגל
  const tiles = [[String(d.answered), 'שאלות שענה'], d.acc >= 0.6 ? [Math.round(d.acc * 100) + '%', 'דיוק'] : [String(d.seen), 'שאלות שונות שתרגל'], [String(d.mastered), 'שאלות שכבר יודע'], [d.bestExam != null ? `${d.bestExam}/30` : String(d.streak), d.bestExam != null ? 'מבחן הכי טוב' : 'ימי לימוד ברצף']];
  tiles.forEach(([v, l], i) => {
    const tw = (W - 80 - 3 * 20) / 4, tx = W - 40 - (i + 1) * tw - i * 20, ty = 570;
    x.fillStyle = '#fff'; rr(tx, ty, tw, 170, 26); x.fill();
    x.textAlign = 'center'; x.fillStyle = '#15202C'; x.font = '400 64px "Secular One"'; x.fillText(v, tx + tw / 2, ty + 92);
    x.fillStyle = '#5B6879'; x.font = '700 26px Assistant'; x.fillText(l, tx + tw / 2, ty + 136); x.textAlign = 'right';
  });
  // רצועת פעילות: 28 הימים האחרונים (ימין = היום, כמו כיוון הקריאה)
  let y = 790;
  if (d.days28?.length) {
    const act = d.days28.filter(z => z.n).length;
    x.fillStyle = '#15202C'; x.font = '400 36px "Secular One"'; x.fillText(`${act === 1 ? 'יום לימוד אחד' : act + ' ימי לימוד'} בארבעת השבועות האחרונים`, R, y);
    const cw = (W - 80 - 27 * 8) / 28, mx = Math.max(1, ...d.days28.map(z => z.n));
    d.days28.forEach((z, i) => {
      const cx = W - 40 - (28 - i) * (cw + 8) + 8;
      x.fillStyle = z.n ? `rgba(11,127,85,${0.35 + 0.65 * Math.min(1, z.n / mx)})` : '#DCE3EC';
      rr(cx, y + 24, cw, 54, 8); x.fill();
    });
    y += 78;
  }
  const extra = [d.lessons ? `${d.lessons}${d.lessonMin ? '/' + d.lessonMin : ''} שיעורי נהיגה` : '', d.hz != null ? `תפיסת סיכונים ${d.hz.toFixed(1)}/5` : ''].filter(Boolean);
  if (extra.length) { y += 52; x.fillStyle = '#5B6879'; x.font = '700 30px Assistant'; x.fillText(extra.join('   |   '), R, y); }
  y += 30;
  // נכבש
  const ok = await svgImg('check', '#ffffff', 34, 3), grow = await svgImg('route', '#5C4300', 34, 2.4);
  y += 70;
  x.fillStyle = '#15202C'; x.font = '400 44px "Secular One"'; x.fillText(d.strongTitle || 'כללים חזקים', R, y); y += 26;
  (d.strong.length ? d.strong : ['התחלתי את הדרך']).slice(0, 3).forEach(t => {
    y += 70; x.fillStyle = '#0B7F55'; x.beginPath(); x.arc(R - 26, y - 12, 26, 0, Math.PI * 2); x.fill();
    if (ok) x.drawImage(ok, R - 43, y - 29);
    x.fillStyle = '#15202C'; fitText(x, t, R - 72, y, R - 72 - 40, 34, 26, 'Assistant', '700');
  });
  if (d.growing.length) {
    y += 90; x.fillStyle = '#15202C'; x.font = '400 44px "Secular One"'; x.fillText('כללים בתהליך חיזוק', R, y); y += 26;
    d.growing.forEach(t => {
      y += 70; x.fillStyle = '#F2B705'; rr(R - 52, y - 38, 52, 52, 12); x.fill();
      if (grow) x.drawImage(grow, R - 43, y - 29);
      x.fillStyle = '#15202C'; fitText(x, t, R - 72, y, R - 72 - 40, 34, 26, 'Assistant', '700');
    });
  }
  // תחתית
  // התאמת גובה הכרטיס לתוכן (בלי שטח ריק), מינימום ריבוע
  const need = Math.max(1080, Math.ceil(y + 130));
  if (!fitted && need !== cv.height) { cv.height = need; return drawCard(cv, d, true); }
  x.fillStyle = '#5B6879'; x.font = '400 26px Assistant';
  x.fillText(`${new Date().toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' })} · לומד/ת בהבנה, לא בשינון`, R, cv.height - 50);
}

// ---------------------------------------------------------------- מילון מונחים
// מונח שרכשת ("הבנתי", או נפתח בחלונית ונקרא) מקופל בסוף. #glossary/מונח: גלילה למונח והדגשה; המונח המבוקש תמיד במקומו ברשימה
function glossary(want) {
  const terms = Object.entries(GLOSSARY).sort((a, b) => a[0].localeCompare(b[0], 'he'));
  if (want != null && !own(GLOSSARY, want)) { fallback('#glossary'); want = null; }
  const A = new Set(acq().g), done = [];
  const rows = terms.map(([t, [d, ex]], i) => { const on = A.has(t);
    const h = `<div class="gl-row${on ? ' acq-on' : ''}" data-t="${esc(t)}" data-ord="${i}" data-home="gl" data-read>${sayBtn('הקראת ההסבר: ' + t, { tune: false })}<b>${esc(t)}</b><p>${esc(d)}</p>${ex ? `<p class="hint">${esc(ex)}</p>` : ''}${acqTog('g', t, on, t)}</div>`;
    if (on && t !== want) { done.push(h); return ''; } return h; }).join('');
  const m = view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>מילון מונחים</h1>
    <p class="sub">מילה עם קו מנוקד בכל מקום באפליקציה נפתחת בלחיצה. הבנת? סמן ${ic('circle-check', 'inl')} והיא עוברת לסוף.</p>
    <input type="search" id="gq" placeholder="חיפוש מונח…" aria-label="חיפוש מונח" class="search">
    <div class="rows" id="gl">${rows}</div>
    ${acqFold(done.length, `<div class="rows acq-box">${done.join('')}</div>`)}`);
  // חיפוש: גם במה שכבר רכשת (הקיפול נפתח בזמן חיפוש וחוזר למצבו כשמנקים)
  const fold = m.querySelector('.acq-fold'); let wasOpen = null;
  m.querySelector('#gq').addEventListener('input', e => {
    const v = e.target.value.trim();
    m.querySelectorAll('.gl-row').forEach(r => r.hidden = v && !r.dataset.t.includes(v) && !r.textContent.includes(v));
    if (v) { if (wasOpen == null) wasOpen = fold.open; fold.open = true; } else if (wasOpen != null) { fold.open = wasOpen; wasOpen = null; }
  });
  focusTarget(want && [...m.querySelectorAll('.gl-row')].find(r => r.dataset.t === want));
}
function termPopover(btn) {
  document.querySelector('.pop')?.remove();
  const g = GLOSSARY[btn.dataset.term]; if (!g) return;
  const p = document.createElement('div'); p.className = 'pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', btn.dataset.term);
  p.innerHTML = `<b>${esc(btn.dataset.term)}</b><p>${esc(g[0])}</p>${g[1] ? `<p class="hint">${esc(g[1])}</p>` : ''}<button class="btn sm ghost" type="button">הבנתי</button>`;
  document.body.appendChild(p);
  const r = btn.getBoundingClientRect(), w = Math.min(340, innerWidth - 24);
  p.style.width = w + 'px';
  p.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
  const below = r.bottom + 10 + p.offsetHeight < innerHeight;
  p.style.top = (below ? r.bottom + 8 : Math.max(12, r.top - p.offsetHeight - 8)) + scrollY + 'px';
  p.querySelector('button').focus({ preventScroll: true });
  sfx('tap');
  // "הבנתי", או חלונית שנשארה פתוחה 4 שניות (נקראה) → המונח נרכש, ויורד לסוף המילון
  const term = btn.dataset.term, got = () => { if (!acq().g.includes(term)) setAcq('g', term, true); };
  p.querySelector('button').addEventListener('click', got);
  setTimeout(() => { if (p.isConnected) got(); }, 4000);
}

// ---------------------------------------------------------------- boot
(async function boot() {
  app.innerHTML = `<div class="loading">${ic('route')}<p>טוען את המאגר…</p></div>`;
  // שרת שלא עונה בכלל: אחרי 10 שניות בלי תשובה – מסך שגיאה עם "נסה שוב", לא טעינה אינסופית
  // (רק עד שמתחילה תשובה: הורדה איטית של הקובץ עצמו לא נקטעת)
  const ac = 'AbortController' in window ? new AbortController() : null, to = setTimeout(() => ac?.abort(), 10000);
  try {
    const r = await fetch('data/questions.json', ac ? { signal: ac.signal } : {});
    clearTimeout(to);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const to2 = setTimeout(() => ac?.abort(), 90000); // הורדה שנתקעה באמצע
    try { Q = await r.json(); } finally { clearTimeout(to2); }
  } catch {
    clearTimeout(to);
    app.innerHTML = `<main><h1>המאגר לא נטען</h1><p class="lede">אין חיבור לרשת, והמאגר עוד לא נשמר במכשיר. התחבר לרשת ונסה שוב. אחרי טעינה ראשונה האפליקציה עובדת גם בלי רשת.</p><button class="btn" id="retry" type="button">נסה שוב</button></main>`;
    app.querySelector('#retry').addEventListener('click', () => location.reload());
    return;
  }
  applyTheme();
  window.addEventListener('hashchange', () => {
    // מבחן פעיל: "חזרה" או קישור חיצוני דורשים אישור; ביטול מחזיר את הכתובת בלי לנתב מחדש
    if (navGuard && location.hash !== navGuard.hash) {
      if (!navGuard.ask()) { history.pushState(null, '', location.pathname + location.search + navGuard.hash); return; }
      navGuard = null;
    }
    document.querySelector('.pop')?.remove(); route();
  });
  // לשונית אחרת שמרה התקדמות: טוענים אותה לכאן (אחרת השמירה הבאה כאן דורסת אותה). באמצע שאלה/מבחן לא מחליפים מסך
  addEventListener('storage', e => {
    if (e.storageArea !== localStorage || (e.key && e.key !== 'teoria-understand.v1')) return;
    const lic0 = state.license;
    if (!syncFromStorage()) return;
    applyTheme();
    if (!navGuard && !document.querySelector('.sbar, .hz-tap, dialog[open], input:focus, textarea:focus')) { if (state.license !== lic0) JR.clear(); route(); }
    toast('ההתקדמות עודכנה מלשונית אחרת של האפליקציה.', 'info', 3500);
  });
  // נתונים שמורים פגומים: העותק הגולמי נשמר בצד (store.js). הודעה קבועה עם ייצוא שלו
  const bad = corruptRaw();
  if (bad) {
    const t = toast('הנתונים השמורים במכשיר נפגמו ולא נטענו, ולכן האפליקציה התחילה מחדש. עותק של הנתונים הפגומים נשמר: אפשר לייצא אותו ולשלוח לבדיקה.', 'warn', 0);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = 'ייצוא הנתונים הפגומים';
    b.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bad], { type: 'text/plain' })); a.download = 'teoria-corrupt-data.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    const d = document.createElement('button'); d.type = 'button'; d.className = 'btn sm ghost'; d.textContent = 'מחיקת העותק';
    d.onclick = () => { dropCorrupt(); t.remove(); };
    t.insertBefore(b, t.lastChild); t.insertBefore(d, t.lastChild);
  }
  // מקלדת פתוחה: פס הלשוניות מוסתר כל עוד שדה טקסט בפוקוס (גיבוי ל-:has ב-CSS)
  const isField = t => t?.matches?.('input[type=text], input[type=search], input[type=password], input[type=number], input:not([type]), textarea');
  document.addEventListener('focusin', e => { if (isField(e.target)) document.body.classList.add('kb'); });
  document.addEventListener('focusout', e => { if (isField(e.target)) document.body.classList.remove('kb'); });
  addEventListener('teoria:storage-full', () => toast('האחסון במכשיר מלא, וחלק מההתקדמות לא נשמר. ייצא גיבוי (הגדרות ← כל ההגדרות ← נתונים וגיבוי) ופנה מקום בדפדפן.', 'warn', 0));
  addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelector('.pop')?.remove(); });
  // קישור לאותו hash (למשל "סשן נוסף" כשכבר ב-#practice) לא מפעיל hashchange – מנתבים ידנית
  // הקשה כפולה (detail ≥ 2) מיד אחרי החלפת מסך: הלחיצה השנייה שייכת למסך הקודם – לא מפעילים בה כלום
  document.addEventListener('click', e => {
    if (e.isTrusted && e.detail >= 2 && performance.now() - viewAt < 450 && !e.target.closest?.('dialog')) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  document.addEventListener('click', e => {
    if (e.target.closest?.('[data-skip]')) { e.preventDefault(); document.getElementById('main')?.focus(); return; }
    if (e.target.closest?.('[data-about]')) { about(); return; }
    if (e.target.closest?.('[data-qs]')) { quickSettings(); return; }
    const vid = e.target.closest?.('[data-vid]');
    if (vid) { e.preventDefault(); openVideo(vid.dataset.vid, vid.dataset.title); return; }
    const term = e.target.closest?.('.term');
    if (term) { e.preventDefault(); e.stopPropagation(); termPopover(term); return; }
    if (!e.target.closest?.('.pop') || e.target.closest?.('.pop button')) document.querySelector('.pop')?.remove();
    const a = e.target.closest?.('a[href^="#"]');
    if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
  });
  route();
  // תמונת סרטון שלא נטענה (בלי רשת): מסתירים במקום אייקון שבור
  document.addEventListener('error', e => { if (e.target?.matches?.('.thumb img')) e.target.hidden = true; }, true);
  // גרסה חדשה נכנסה (skipWaiting + claim): טוענים מחדש כדי להריץ את הקוד החדש – לא באמצע מבחן/סשן.
  // רק אם כבר היה SW קודם (בביקור הראשון claim הוא לא "עדכון")
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => {
    const doIt = () => location.reload();
    if (!navGuard && !document.querySelector('.sbar')) return doIt();
    toast('יש גרסה חדשה. היא תיטען כשתסיים.', 'info');
    const t = setInterval(() => { if (!navGuard && !document.querySelector('.sbar')) { clearInterval(t); doIt(); } }, 3000);
  }, { once: true });
  initVoicePacks(BUILD);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => { if (notifState() === 'granted') registerPeriodic(); }).catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
})();
