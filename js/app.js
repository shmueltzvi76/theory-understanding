import { CONCEPTS, PRINCIPLES, TOPICS, LICENSES, GROUP_NAMES, MISCONCEPTIONS, diagnose, findMisconceptions, wordDiff } from './knowledge.js';
import { state, save, reset, replaceState, record, recordMis, passProbability, masteryOf, logAttempt, retrievability, streakNow, saveExamDraft, loadExamDraft, clearExamDraft } from './store.js';
import { GLOSSARY, DEEP, annotate } from './deep.js';
import { analyzeBehavior, MIN_SAMPLE } from './insight.js';
import { gradeFreeText } from './freetext.js';
import { SIMS, SIM_ORDER } from './sims.js';
import { ic } from './icons.js';
import { LURES, NUMBER_FACTS } from './lures.js';
import { prefetchLogic, logicFor } from './logic.js';
import { MANEUVERS, maneuversFor, renderManeuver } from './parking.js';
import { SCENARIOS, runScenario } from './hazard.js';
import { ttsSupported, hasHebrewVoice, speak, stop as stopSpeech, speaking, questionText } from './tts.js';
import { exportBackup, readBackup } from './backup.js';
import { sectionsFor, walkSVG, variantOf, airDefault } from './pretrip.js';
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
const routes = { home, practice, exam, learn, concept, lab, sims, sim, settings, onboarding, plan, numbers, glossary, me, share, tools, parking, hazard, journal, examday, eve, pretrip };
// איזו לשונית מסומנת לכל מסך
const TAB_OF = { sims: 'tools', sim: 'tools', parking: 'tools', hazard: 'tools', journal: 'tools', examday: 'tools', eve: 'tools', pretrip: 'tools', numbers: 'tools', glossary: 'tools', concept: 'learn', me: 'home', share: 'home', settings: 'home', plan: 'home' };
function go(h) { if (location.hash === h) route(); else location.hash = h; }
function route() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  stopSpeech(); document.querySelector('dialog[open]')?.close();
  if (!lic() && !location.hash.startsWith('#onboarding')) { state.license = null; return go('#onboarding'); }
  const [name, ...rest] = location.hash.slice(1).split('/');
  let arg; if (rest.length) { arg = rest.join('/'); try { arg = decodeURIComponent(arg); } catch {} }
  try { (own(routes, name) || home)(arg); }
  catch (e) { console.error(e); view(`<h1>משהו השתבש במסך הזה</h1><p class="lede">הנתונים שלך שמורים. חזור למסך הבית ונסה שוב.</p><a class="btn" href="#home">${ic('house')} למסך הבית</a>`); }
  const tab = '#' + (own(TAB_OF, name) || (own(routes, name) ? name : 'home'));
  document.querySelectorAll('.tabs a').forEach(a => { const on = a.getAttribute('href') === tab; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
}
const FOOT = `<footer class="foot">
  <button class="maker" type="button" data-about aria-haspopup="dialog"><span class="av" aria-hidden="true">שצ</span><span><b>שמואל צבי כהן</b><small>מפתח Full-stack, בונה מערכות ואפליקציות לעסקים, מורה לתכנות</small></span>${ic('chevron-left', 'chev')}</button>
  <p>השאלות והתמונות: המאגר הרשמי של משרד התחבורה, <bdi>data.gov.il</bdi> ברישיון <bdi>CC BY</bdi>. ההסברים, האבחונים וההמחשות אינם רשמיים.</p></footer>`;
function view(html, nav = true) {
  app.innerHTML = `<main id="main">${html}${FOOT}</main>` + (nav ? `<nav class="tabs" aria-label="ניווט ראשי">
    <a href="#home">${ic('house')}בית</a><a href="#practice">${ic('target')}תרגול</a><a href="#learn">${ic('lightbulb')}הבנה</a><a href="#tools">${ic('layout-grid')}כלים</a><a href="#lab">${ic('microscope')}הטעויות שלי</a></nav>` : '');
  return app.querySelector('main');
}
// חלון "על המפתח"
function about() {
  let d = document.getElementById('about');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'about'; d.className = 'sheet'; d.setAttribute('aria-labelledby', 'about-h');
    d.innerHTML = `<div class="sheet-in">
      <button class="x" type="button" aria-label="סגירה">${ic('x')}</button>
      <div class="who"><span class="av big" aria-hidden="true">שצ</span><div><h2 id="about-h">שמואל צבי כהן</h2><p>מפתח Full-stack ומורה לתכנות</p></div></div>
      <p>אני בונה מערכות ואפליקציות שעושות עבודה אמיתית בעסק: ניהול לקוחות והצעות מחיר, מערכות פנימיות, אתרים ואפליקציות שמותקנות בטלפון (PWA), ואוטומציות עם בינה מלאכותית. מהאפיון ועד ההעלאה לאוויר.</p>
      <p>הרקע שלי בהנדסת חשמל, ולכן אני ניגש לכל מערכת כמו למעגל: קודם מבינים איך הזרם זורם, ורק אחר כך מחברים רכיבים.</p>
      <p>אני גם מלמד תכנות – יחיד וקבוצות קטנות, מהצעד הראשון ועד פרויקט שעולה לאוויר. כמו באפליקציה הזו: להבין, לא לשנן.</p>
      <h3>האפליקציה הזו</h3>
      <p>נבנתה כדי ללמוד למבחן התאוריה דרך הבנה: לכל טעות יש היגיון, ולכל היגיון יש תיקון.</p>
      <div class="contact">
        <a class="btn" href="mailto:shmueltzvi76@gmail.com?subject=${encodeURIComponent('פנייה מאפליקציית תאוריה בהבנה')}">${ic('mail')} שליחת מייל</a>
        <a class="btn ghost" href="https://github.com/shmueltzvi76" target="_blank" rel="noopener">${ic('code-xml')} GitHub</a>
      </div>
      <p class="hint">shmueltzvi76@gmail.com</p></div>`;
    document.body.appendChild(d);
    d.querySelector('.x').onclick = () => d.close();
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
  }
  d.showModal(); sfx('tap');
}

// ---------------------------------------------------------------- onboarding
function onboarding() {
  const groups = {};
  LICENSES.forEach(l => (groups[l.group] ||= []).push(l));
  const code = l => l.id === 'CE' ? 'C+E' : l.id === 'T1' ? '1' : l.id;
  const m = view(`${lic() ? `<a href="#settings" class="back">${ic('chevron-right')} חזרה להגדרות</a>` : ''}<header class="ob-hero">
      <div class="ob-sign"><span class="ob-mark" aria-hidden="true">${ic('route')}</span>
        <h1>תאוריה<br>בהבנה</h1></div>
      <p class="ob-lede">לא לשנן תשובות. להבין את ההיגיון של כל כלל, לראות איפה החשיבה נשברת, ולתקן אותה.</p>
      <ul class="ob-how">
        <li>${ic('microscope')}<span>כל טעות מקבלת אבחון: למה התשובה השגויה פיתתה אותך</span></li>
        <li>${ic('flask-conical')}<span>המחשות, חנייה מודרכת ותפיסת סיכונים</span></li>
        <li>${ic('shield-check')}<span>מאגר השאלות הרשמי, ההתקדמות נשמרת רק אצלך</span></li>
      </ul></header>
    <h2 class="ob-q">לאיזה רישיון אתה לומד?</h2>
    <div class="ob-groups">${Object.entries(groups).map(([g, ls]) => `<section class="ob-grp" aria-labelledby="g-${g}">
      <h3 id="g-${g}">${ic(GROUP_IC[g])}${GROUP_NAMES[g]}</h3>
      ${ls.map(l => `<button class="ob-lic ${state.license === l.id ? 'on' : ''}" data-id="${l.id}" aria-pressed="${state.license === l.id}">
        <span class="code">${code(l)}</span><span class="t"><b>${l.name}</b><small>${esc(l.desc)}</small></span><span class="age">${esc(l.age)}</span></button>`).join('')}
    </section>`).join('')}</div>
    <p class="note">לכל דרגה יש תת-מאגר רשמי משלה. השאלות, הכללים וההמחשות מותאמים לרישיון שבחרת. אפשר להחליף בכל עת בהגדרות.</p>`, false);
  m.querySelectorAll('.ob-lic').forEach(b => b.onclick = () => { state.license = b.dataset.id; save(); sfx('tap'); go('#home'); });
}

// ---------------------------------------------------------------- home
function home() {
  const L = lic(), P = pool(), pp = passProbability(P);
  const due = dueCount(P), seen = P.filter(q => state.items[q.id]?.seen).length;
  const steps = planSteps(), done = steps.filter(s => s.p >= 1).length, next = steps.find(s => s.p < 1);
  const progress = Math.min(0.94, Math.max(0.04, (done + (next ? next.p : 0)) / steps.length));
  const dl = daysLeft();
  const topics = Object.keys(TOPICS).filter(t => P.some(q => q.t === t));
  const dx = Object.entries(state.mis).filter(([k]) => k.startsWith('dx:')).sort((a, b) => b[1].n - a[1].n)[0];
  const pass = pp.pass || 0, draft = loadExamDraft();
  const sign = dl == null ? `<b>מבחן</b><small>קבע תאריך ←</small>` : dl < 0 ? `<b>מבחן</b><small>התאריך עבר – עדכן ←</small>`
    : dl === 0 ? `<b>מבחן</b><span>היום</span>` : `<b>מבחן</b><span>${dl}</span> <small>${dl === 1 ? 'יום' : 'ימים'}</small>`;
  const m = view(`
    <section class="road-hero">
      <div class="trip">
        <div><h1>${state.profile?.name ? esc(state.profile.name) : L.name}</h1><div class="chips"><a class="chip" href="#me">${ic('gauge')} הפרופיל שלי</a>${state.profile?.name ? `<span class="chip quiet">${L.name}</span>` : ''}</div></div>
        <a class="guide-sign" href="#plan">${sign}</a>
      </div>
      <div class="road" role="img" aria-label="התקדמות במסלול: ${done} מתוך ${steps.length} שלבים">
        <div class="lane"></div>
        ${steps.map((s, i) => `<span class="milestone ${s.p >= 1 ? 'done' : s === next ? 'cur' : ''}" style="inset-inline-start:${8 + i * 84 / Math.max(1, steps.length - 1)}%" title="${esc(s.t)}">${ic(s.p >= 1 ? 'check' : s.icon)}</span>`).join('')}
        <span class="vehicle" id="veh" style="inset-inline-start:${roadPos(0.04)}">${ic(GROUP_IC[L.group])}</span>
        <span class="finish"></span>
      </div>
      <div class="road-caption"><span>סיכוי לעבור היום <b class="num">${pct(pass)}</b></span><span>נראו <b class="num">${seen}</b>/${P.length}</span><span>רצף <b class="num">${streakNow()}</b> ימים</span></div>
    </section>
    ${draft ? resumePlate(draft) : ''}

    <a class="plate" href="#practice" style="margin-top:18px">${ic('play')}<span><b>${due ? 'להמשיך – חזרות מחכות' : 'תרגול חכם'}</b><small>${due ? (due >= 15 ? `${due} חזרות מחכות. הסשן: 15 הדחופות ביותר` : `${plural(due, 'חזרה אחת', 'חזרות')}, ואז שאלות חדשות`) : next ? 'הצעד הבא: ' + esc(next.t) : 'חזרות + שאלות חדשות לפי החולשות שלך'}</small></span>${due ? `<span class="count num">${due}</span>` : ''}</a>
    <div class="duo"><a class="btn ghost" href="#exam">${ic('timer')} מבחן מלא</a><a class="btn ghost" href="#plan">${ic('route')} המסלול</a></div>

    ${topInsight() || (dx ? `<a class="panel tint-amber" href="#lab" style="display:flex;gap:12px;align-items:center">${sg('amber', DX_IC[dx[0].slice(3)] || 'microscope')}<span><b>דפוס הטעות הבולט שלך: ${esc(DX_NAMES[dx[0].slice(3)] || '')}</b><br><small>${nn(dx[1].n)} פעמים. יש תרגיל ממוקד במעבדת הטעויות.</small></span></a>` : '')}

    <h2>שליטה לפי נושא</h2>
    <div class="rows">${topics.map(t => { const qs = P.filter(q => q.t === t), ms = masteryOf(qs); return `<a class="rowi" href="#practice/topic:${t}">${topicSg(t)}<span class="t"><b>${TOPICS[t].title}</b><small>${qs.length} שאלות</small><span class="meter"><i style="width:${pct(ms)}"></i></span></span><span class="end">${pct(ms)}</span></a>`; }).join('')}</div>

    <h2>כללים במיקוד ל${GROUP_NAMES[L.group]}</h2>
    <div class="chips">${focusConcepts().filter(c => !c.focus.includes('all')).concat(focusConcepts().filter(c => c.focus.includes('all')).slice(0, 6)).slice(0, 12).map(c => `<a class="chip" href="#concept/${c.id}">${esc(c.title)}</a>`).join('')}</div>
    <p class="note">מבוסס על מאגר השאלות הרשמי של משרד התחבורה (data.gov.il, CC BY). הסיכוי לעבור מחושב בינומית: שאלה שלא ראית נספרת כ-55%. ההסברים, האבחונים וההמחשות הם של האפליקציה ואינם רשמיים.</p>`);
  // הרגע היחיד של תנועה בבית: הרכב נוסע למקומו במסלול
  requestAnimationFrame(() => requestAnimationFrame(() => { const v = m.querySelector('#veh'); if (v) v.style.insetInlineStart = roadPos(progress); }));
  m.querySelector('#resume')?.addEventListener('click', () => resumeExam(draft));
}
// מיקום הרכב בכביש: הרכב (46px) תמיד בתוך הכביש, גם ב-0% וב-100%
const roadPos = p => `clamp(23px, ${(p * 100).toFixed(2)}%, calc(100% - 23px))`;
function resumePlate(d) {
  const answered = d.ans.filter(a => a != null).length, mins = Math.max(1, Math.ceil((d.end - Date.now()) / 60000));
  return `<button class="plate green" id="resume" type="button" style="margin-top:18px">${ic('flag')}<span><b>להמשיך את המבחן</b><small>${d.kind === 'eve' ? 'ערב לפני · ' : ''}נענו <bdi>${answered}/${d.ids.length}</bdi> · נותרו ${plural(mins, 'דקה אחת', 'דקות')}</small></span>${ic('chevron-left')}</button>`;
}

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
  const qs = buildSession(filter);
  if (!qs.length) {
    view(`<h1>אין כאן שאלות כרגע</h1><p class="lede">${filter === 'mistakes' ? 'עוד לא טעית באף שאלה – אין מה לתקן.' : 'אין שאלות שמתאימות לבחירה הזו במאגר של הרישיון שלך.'}</p><a class="btn" href="#practice">${ic('target')} לתרגול החכם</a>`);
    return;
  }
  if (filter === 'diag') { state.plan = state.plan || {}; state.plan.diag = Date.now(); save(); }
  runSession(qs, { mode: 'practice', write, title: (write ? 'כתיבה חופשית · ' : '') + filterTitle(filter) });
}
function filterTitle(f) {
  if (!f) return 'תרגול חכם';
  if (f.startsWith('topic:')) return own(TOPICS, f.slice(6))?.title || 'תרגול';
  if (f.startsWith('concept:')) return own(C, f.slice(8))?.title || 'כלל';
  if (f === 'mistakes') return 'שאלות שטעיתי בהן';
  if (f === 'delta') return 'מה שייחודי לרישיון שלך';
  if (f === 'diag') return 'אבחון פתיחה';
  if (f.startsWith('walk:')) return own(C, f.slice(5))?.title || 'שאלות כלליות';
  return 'תרגול';
}

function runSession(qs, opt) {
  const res = []; let i = 0;
  sfx('start'); startFocusTimer();
  setCleanup(() => { stopFocusTimer(); document.onkeydown = null; });
  const next = () => {
    if (i >= qs.length) { stopFocusTimer(); document.onkeydown = null; return opt.onEnd ? opt.onEnd(res) : summary(res, opt); }
    const q = qs[i];
    const m = view(`<div class="sbar"><a href="${opt.back || '#home'}" class="x" aria-label="יציאה מהסשן">${ic('x')}</a><span class="title">${esc(opt.title)}</span><span class="count">${i + 1}/${qs.length}</span>
      <span class="track"><i style="width:${pct(i / qs.length)}"></i></span></div><div id="qbox"></div>`, false);
    ask(m.querySelector('#qbox'), q, { mode: opt.mode, write: opt.write, pos: i, isTransfer: q._transfer, onDone: r => {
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
function ask(el, q, { mode, onDone, isTransfer, preset, pos, track, write, audio, guardMs = 0 }) {
  const order = shuffle([0, 1, 2, 3]);
  const exam = mode === 'exam';
  write = !!write && !exam;
  const think = (state.settings.thinkFirst || write) && !exam;
  const askConf = state.settings.confidence && !exam;
  prefetchLogic(q.id); // ההיגיון לשאלה ייטען ברקע עד שתענה
  el.innerHTML = `<article class="q">
    ${isTransfer ? `<div class="tag">${ic('refresh-cw')} בדיקת העברה: אותו כלל, שאלה אחרת</div>` : ''}
    <div class="meta"><span>${topicSg(q.t)} ${TOPICS[q.t].title}</span><span class="num">שאלה ${q.n} במאגר</span>${ttsSupported() && !audio ? `<button class="ttsb" type="button" aria-label="הקראת השאלה" aria-pressed="false">${ic('volume-2')}</button>` : ''}</div>
    <h2 class="qt" id="qt-${q.id}">${annotate(esc(q.q))}</h2>
    ${q.img ? `<img class="qimg" src="${q.img}" alt="תמונה לשאלה ${q.n}" loading="eager" decoding="async">` : ''}
    ${write ? `<div class="think write"><p>${ic('pencil-line')}<span><b>כתוב את התשובה במילים שלך.</b> משפט קצר מספיק. חשוב לדייק בפרטים שמכריעים: מספרים, ו"מותר" מול "אסור".</span></p>
      <textarea id="wtxt" rows="3" placeholder="התשובה שלי…" aria-label="התשובה שלך"></textarea>
      <div class="duo"><button class="btn" id="wcheck">${ic('check')} בדוק</button><button class="btn ghost" id="reveal">${ic('eye')} הצג אפשרויות</button></div></div>`
    : think ? `<div class="think"><p>${ic('brain')}<span><b>חשוב קודם.</b> מה התשובה לדעתך, ולמה? רק אחר כך פתח את האפשרויות. ניסיון שליפה לפני שרואים תשובות מחזק את הזיכרון.</span></p><button class="btn wide" id="reveal">${ic('eye')} חשבתי, הצג תשובות</button></div>` : ''}
    ${audio ? `<div class="audiobar" role="group" aria-label="הקראה"><button class="btn sm" type="button" id="again">${ic('repeat')} הקרא שוב</button><button class="btn sm ghost" type="button" id="hush" aria-label="עצירת ההקראה">${ic('square-stop')} עצור</button><span class="astat" aria-live="polite"></span></div>` : ''}
    <ol class="ans ${think ? 'hidden' : ''} ${audio ? 'audio' : ''}" aria-labelledby="qt-${q.id}">${order.map((k, j) => `<li><button data-k="${k}"><span class="l">${'אבגד'[j]}</span><span>${esc(q.a[k])}</span><span class="mk">${ic(k === q.c ? 'check' : 'x')}</span></button>${audio ? `<button class="say" type="button" data-say="${j}" aria-label="הקראת אפשרות ${'אבגד'[j]}">${ic('volume-2')}</button>` : ''}</li>`).join('')}</ol>
    <div class="conf hidden"><p>כמה אתה בטוח בתשובה?</p><div class="row">
      <button data-c="0">${ic('dices')}ניחוש</button><button data-c="1">${ic('circle-help')}די בטוח</button><button data-c="2">${ic('shield-check')}בטוח</button></div></div>
    <div class="fb" aria-live="polite"></div></article>`;
  // תמונה שלא נטענה: מציגים הודעה, והתשובה לא תיספר (בלי התמונה השאלה לא הוגנת)
  let imgBad = false;
  const img = el.querySelector('.qimg');
  if (img) {
    const bad = () => { if (imgBad) return; imgBad = true; brokenImg.add(q.id); img.classList.add('broken'); img.insertAdjacentHTML('afterend', `<p class="hint imgfail">${ic('triangle-alert')} התמונה לשאלה לא נטענה (בדוק חיבור לרשת). התשובה לשאלה הזו לא תיספר בתרגול.</p>`); };
    img.onerror = bad; img.onload = () => brokenImg.delete(q.id);
    if (img.complete && !img.naturalWidth) bad();
  }
  const ansEl = el.querySelector('.ans'), confEl = el.querySelector('.conf');
  // הקראה: את השאלה, ואם האפשרויות כבר גלויות – גם אותן
  const ttsb = el.querySelector('.ttsb');
  const readAloud = () => {
    if (!ttsb) return;
    if (speaking()) { stopSpeech(); ttsb.setAttribute('aria-pressed', 'false'); return; }
    if (!hasHebrewVoice()) toast('לא נמצא קול עברי במכשיר. ההקראה עשויה להישמע במבטא זר. אפשר להוסיף קול עברי בהגדרות ההקראה של הטלפון.', 'warn');
    const txt = ansEl.classList.contains('hidden') ? q.q : questionText(q, order);
    ttsb.setAttribute('aria-pressed', 'true');
    speak(txt, { onend: () => ttsb.setAttribute('aria-pressed', 'false') });
  };
  ttsb?.addEventListener('click', readAloud);
  if (state.settings.autoRead && ttsb && hasHebrewVoice()) setTimeout(readAloud, 250);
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
  const delay = !exam && state.settings.readDelay ? 3000 : 0;
  const gate = () => {
    if (!delay) return;
    ansEl.classList.add('gated'); ansEl.insertAdjacentHTML('beforebegin', `<div class="delaybar" aria-hidden="true"><i style="animation-duration:${delay}ms"></i></div><p class="hint delaytxt">קרא את השאלה עד הסוף. התשובות נפתחות בעוד רגע.</p>`);
    setTimeout(() => { ansEl.classList.remove('gated'); el.querySelector('.delaybar')?.remove(); el.querySelector('.delaytxt')?.remove(); }, delay);
  };
  if (!think) gate();
  const reveal = () => { const t = el.querySelector('.think'); if (t) { t.remove(); ansEl.classList.remove('hidden'); tShown = performance.now(); sfx('tap'); gate(); } };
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
    if (askConf) { confEl.classList.remove('hidden'); confEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    else finish(null);
  };
  ansEl.addEventListener('click', e => pick(e.target.closest('button[data-k]')));
  confEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b && chosen != null) finish(+b.dataset.c); });
  // מקלדת: 1-4 בחירה, Q/W/E ביטחון, רווח – הצג תשובות, Enter – המשך
  document.onkeydown = e => {
    if (e.target.closest?.('textarea,input')) return;
    if (e.key === ' ' && el.querySelector('#reveal')) { e.preventDefault(); reveal(); return; }
    if (/^[1-4]$/.test(e.key) && !ansEl.classList.contains('hidden')) pick(ansEl.querySelectorAll('button[data-k]')[+e.key - 1]);
    if (audio && e.key.toLowerCase() === 'r') el.querySelector('#again')?.click();
    if (!confEl.classList.contains('hidden') && 'qwe'.includes(e.key.toLowerCase()) && e.key.length === 1) confEl.querySelectorAll('button')['qwe'.indexOf(e.key.toLowerCase())]?.click();
    if (e.key === 'Enter') el.querySelector('#nextq')?.click();
  };
  function finish(conf) {
    if (finished) return;
    finished = !exam;
    confEl.classList.add('hidden');
    const ok = chosen === q.c;
    if (exam) { sfx('tap'); return onDone({ q, ok, chosen, conf }); }
    ansEl.classList.add('locked');
    const counted = !imgBad;
    if (counted) { record(q, ok, conf); markStudied(); }
    const ks = picks.map(p => p.k);
    if (counted) logAttempt({ id: q.id, topic: q.t, mode: 'practice', ok, conf: conf ?? -1, pos: pos ?? null,
      first: picks.length ? Math.round(picks[0].t - (tShown ?? tStart)) : 0, total: Math.round(performance.now() - (tShown ?? tStart)),
      changes: ks.filter((k, j) => j && k !== ks[j - 1]).length, r2w: ks.includes(q.c) && !ok, w2r: ks[0] !== q.c && ok,
      len: q.q.length + q.a.join('').length, img: !!q.img, t: Date.now() });
    sfx(ok ? (conf === 0 ? 'guess' : 'ok') : 'bad');
    ansEl.querySelectorAll('button').forEach(b => { const k = +b.dataset.k; if (k === q.c) b.classList.add('right'); else if (k === chosen) b.classList.add('wrong'); });
    const fb = el.querySelector('.fb');
    const show = () => {
      if (!el.isConnected) return;
      fb.innerHTML = (counted ? '' : `<p class="hint imgfail">${ic('triangle-alert')} התמונה לא נטענה, ולכן התשובה לא נספרה.</p>`) + writeVerdict(q, wr) + feedbackHTML(q, chosen, conf, ok, false, !counted);
      fb.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.querySelector('#nextq').onclick = () => onDone({ q, ok, chosen, conf, why: el.querySelector('#selfx')?.value });
    };
    // ההיגיון לשאלה עוד לא נטען: מחכים לו עד 1.5 שניות, ורק אז מציגים משוב (פעם אחת – בלי רישום כפול של טעויות)
    if (logicFor(q.id)) return show();
    fb.innerHTML = `<p class="hint fbwait">${ic('clock')} טוען הסבר…</p>`;
    withLogic(q.id).then(show);
  }
}

// ממתין לקובץ ההיגיון של השאלה, לכל היותר ms
const withLogic = (id, ms = 1500) => logicFor(id) ? Promise.resolve() : Promise.race([Promise.resolve(prefetchLogic(id)).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
function writeVerdict(q, wr) {
  if (!wr || wr.level === 'unclear') return '';
  const mine = `<div class="cmp-row"><small>מה שכתבת</small>${esc(wr.text)}</div>`;
  if (wr.level === 'quote') return `<section class="block">${mine}<p class="good"><b>כמעט מילה במילה כמו התשובה הרשמית.</b></p></section>`;
  if (wr.level === 'idea') return `<section class="block">${mine}<p class="good"><b>הרעיון נכון.</b> השווה לניסוח הרשמי, ובדוק שלא חסר פרט:</p><div class="cmp-row ok"><small>הניסוח הרשמי</small>${esc(q.a[q.c])}</div></section>`;
  return `<section class="block">${mine}<p><b>מה שכתבת קרוב לאפשרות הזו, והיא שגויה:</b></p><div class="cmp-row bad"><small>האפשרות הקרובה</small>${esc(q.a[wr.best])}</div><p class="hint">אם התכוונת למשהו אחר, השווה לתשובה הנכונה למטה. ההתאמה נעשית לפי מילים ומספרים, לא לפי כוונה.</p></section>`;
}

function conceptCard(c, open = true, isStatic = false) {
  const P = PRINCIPLES[c.principle], used = new Set(), A = t => annotate(esc(t), used);
  const deep = DEEP[c.id];
  const body = `<p class="rule">${A(c.rule)}</p>
    <div class="facet">${ic('circle-help')}<span><b>למה?</b> ${A(c.why)}</span></div>
    ${c.physics ? `<div class="facet">${ic('gauge')}<span><b>הפיזיקה:</b> ${A(c.physics)}</span></div>` : ''}
    ${c.model ? `<div class="facet">${ic('lightbulb')}<span><b>מודל חשיבה:</b> ${A(c.model)}</span></div>` : ''}
    ${c.trap ? `<div class="facet trap">${ic('triangle-alert')}<span><b>מלכודת:</b> ${A(c.trap)}</span></div>` : ''}
    <div class="facet">${ic(PRINC_IC[c.principle])}<span><b>עיקרון-על: ${P.title}.</b> ${esc(P.text)}</span></div>
    ${deep ? `<details class="deep"><summary>${ic('lightbulb')}<span><b>הסבר מעמיק</b><small>למי שרוצה להבין עד הסוף, צעד אחר צעד</small></span>${ic('chevron-left', 'chev')}</summary>${deep.map(p => `<p>${A(p)}</p>`).join('')}</details>` : ''}
    <p class="hint termhint">מילה עם קו מנוקד: לחץ עליה להסבר.</p>
    <div class="row">${c.sim ? `<a class="btn sm" href="#sim/${c.sim}">${ic(SIM_IC[c.sim] || 'flask-conical')} המחשה</a>` : ''}${isStatic ? '' : `<a class="btn sm ghost" href="#concept/${c.id}">עוד על הכלל</a>`}</div>`;
  if (isStatic) return `<div class="concept static">${body}</div>`;
  return `<details class="concept" ${open ? 'open' : ''}><summary>${topicSg(c.topic)}<span>${esc(c.title)}</span>${ic('chevron-left', 'chev')}</summary>${body}</details>`;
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
function optionsHTML(q, chosen, open) {
  const others = [0, 1, 2, 3].filter(k => k !== q.c);
  const rows = others.map(k => { const w = optionWhy(q, k); return `<li class="opt-why ${k === chosen ? 'mine' : ''}"><div class="opt-a">${ic('x')}<span>${esc(q.a[k])}${k === chosen ? '<em>הבחירה שלך</em>' : ''}</span></div>
    ${w.lure ? `<p><b>למה זה מפתה:</b> ${esc(w.lure)}</p><p><b>למה זה שגוי:</b> ${esc(w.flaw)}</p>` : `<p><b>ההבדל:</b> ${esc(w.flaw)}</p>`}</li>`; }).join('');
  return `<details class="opts" ${open ? 'open' : ''}><summary>${ic('list-checks')}<span><b>כל האפשרויות, אחת-אחת</b><small>מה מפתה בכל תשובה שגויה, ואיפה היא נשברת</small></span>${ic('chevron-left', 'chev')}</summary>
    <ol class="opt-list"><li class="opt-why right"><div class="opt-a">${ic('check')}<span>${esc(q.a[q.c])}</span></div>${logicFor(q.id)?.right ? `<p><b>למה זה נכון:</b> ${esc(logicFor(q.id).right)}</p>` : q.k[0] && C[q.k[0]] ? `<p><b>למה זה נכון:</b> ${esc(C[q.k[0]].rule)}</p>` : ''}</li>${rows}</ol></details>`;
}

// הכלל שצריך לזכור – לא הפרט. מופיע בראש המשוב בכל מצב
function ruleHTML(q) {
  const G = logicFor(q.id);
  if (!G) return '';
  return `<section class="block keyrule"><h3>${ic('lightbulb')} הכלל לזכור</h3><p class="rule">${esc(G.rule)}</p>${G.c === 'l' ? '<p class="hint">ההסבר כאן מנוסח בזהירות: הרציונל של התשובה הרשמית פחות ודאי. התשובה עצמה היא של המאגר הרשמי.</p>' : ''}</section>`;
}
function feedbackHTML(q, chosen, conf, ok, forReview = false, noRecord = false) {
  const cs = q.k.map(k => C[k]).filter(Boolean);
  const G = logicFor(q.id), keyRule = ruleHTML(q);
  const concepts = cs.length ? cs.map((c, i) => conceptCard(c, i === 0)).join('') : `<div class="block"><div class="facet">${ic('lightbulb')}<span>${GENERIC[q.t]}</span></div></div>`;
  const next = forReview ? '' : `<button class="btn wide" id="nextq" style="min-height:52px;margin-top:6px">המשך ${ic('chevron-left')}</button>`;
  if (ok) {
    const head = conf === 0 ? `<div class="verdict warn">${ic('dices')}<div>צדקת, אבל ניחשת.<br><span>ההבנה עוד לא הוכחה. השאלה תחזור בקרוב.</span></div></div>`
      : `<div class="verdict ok">${ic('check')}<div>${conf === 2 ? 'נכון, ובביטחון.' : 'נכון.'}</div></div>`;
    const brief = conf === 2
      ? `<details class="concept"><summary>${ic('lightbulb')}<span>למה זה נכון? חזרה של 10 שניות</span>${ic('chevron-left', 'chev')}</summary>${cs[0] ? `<p class="rule">${esc(cs[0].rule)}</p><div class="facet">${ic('circle-help')}<span>${esc(cs[0].why)}</span></div>` : `<p>${GENERIC[q.t]}</p>`}</details>`
      : concepts;
    // גם כשצדקת: לראות למה האחרות שגויות. ניחוש מוצלח פותח את זה מראש
    return head + (G ? keyRule + (conf === 2 ? '' : concepts) : brief) + optionsHTML(q, null, conf === 0) + next;
  }
  if (chosen == null) return `<div class="verdict bad">${ic('x')}<div>לא נענתה.</div></div><p class="rule">התשובה הנכונה: ${esc(q.a[q.c])}</p>${keyRule}${concepts}${optionsHTML(q, null, false)}`;
  const chT = q.a[chosen], coT = q.a[q.c];
  const dx = diagnose(q.q, chT, coT), mis = findMisconceptions(q.q, chT, coT);
  if (!forReview && !noRecord) { dx.forEach(d => recordMis('dx:' + d.type, null)); mis.forEach(m => recordMis(m.id, m.concept)); }
  const [da, db] = wordDiff(chT, coT);
  const mark = arr => arr.map(([w, d]) => d ? `<mark>${esc(w)}</mark>` : esc(w)).join(' ');
  const why = optionWhy(q, chosen);
  const head = conf === 2
    ? `<div class="verdict bad">${ic('octagon-x')}<div>טעית בביטחון מלא.<br><span>זו הטעות הכי שווה לתקן: טעות "בטוחה" שמקבלת הסבר נזכרת הכי טוב. קרא לאט.</span></div></div>`
    : `<div class="verdict bad">${ic('x')}<div>לא נכון.</div></div>`;
  // ההיגיון של הבחירה עצמה: הסבר ידני או מספרי מוצג ראשון; אבחון אוטומטי כבר מופיע למטה ולא חוזר
  const logic = ['logic', 'hand', 'num', 'auto'].includes(why.src) ? `<section class="block lure"><h3>${ic('brain')} ההיגיון שמאחורי הבחירה שלך</h3>
      <div class="lure-row"><span class="lbl">למה זה פיתה</span><p>${esc(why.lure)}</p></div>
      <div class="lure-row bad"><span class="lbl">איפה זה נשבר</span><p>${esc(why.flaw)}</p></div></section>` : '';
  // כשיש היגיון כתוב לשאלה, האבחון האוטומטי הכללי מיותר; נשארות רק טעויות חשיבה מוכרות
  const dxShow = G ? [] : dx;
  return `${head}${logic}${keyRule}
    ${mis.length || dxShow.length ? `<section class="block"><h3>${ic('microscope')} איפה החשיבה נשברה?</h3>
      ${mis.map(m => `<div class="dx">${sg('tri', 'target')}<div><b>טעות חשיבה מוכרת: ${esc(m.statement)}</b><p>${esc(m.fix)}</p></div></div>`).join('')}
      ${dxShow.map(d => `<div class="dx">${sg('amber', DX_IC[d.type] || 'brain')}<div><b>${d.title}</b><p>${d.text}</p></div></div>`).join('')}
    </section>` : ''}
    ${da.filter(x => !x[1]).length >= 2 ? `<section class="block"><h3>${ic('eye')} השוואה מילה במילה</h3>
      <div class="cmp-row bad"><small>בחרת</small>${mark(da)}</div>
      <div class="cmp-row ok"><small>התשובה הנכונה</small>${mark(db)}</div>
      <p class="hint">המילים המסומנות הן ההבדל. לעיתים קרובות מילה אחת ("רק", "רשאי", מספר) היא כל השאלה.</p></section>` : ''}
    ${concepts}
    ${optionsHTML(q, chosen, false)}
    ${forReview ? '' : `<section class="block"><h3>${ic('pencil-line')} הסבר לעצמך</h3><p class="hint">במשפט אחד: למה התשובה הנכונה נכונה? הסבר-עצמי מחזק הבנה גם אם הניסוח לא מושלם.</p>
      <textarea id="selfx" rows="2" placeholder="כי…" aria-label="הסבר עצמי"></textarea></section>
    <p class="hint">${ic('refresh-cw')} בהמשך הסשן תקבל שאלה אחרת על אותו כלל, כדי לבדוק שהבנת ולא רק זכרת.</p>`}
    ${next}`;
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
  const m = view(`<h1>מבחן מלא</h1>
    ${draft ? resumePlate(draft) : ''}
    <section class="panel"><p class="lede">30 שאלות ממאגר ${lic().name}, 40 דקות, עוברים ב-26 (עד 4 טעויות). כמו במבחן האמיתי, אין משוב בזמן אמת. בסוף מקבלים ניתוח מלא של כל טעות.</p>
    <p class="hint">${ic('bell')} התראות בזמן המבחן: 10, 5 ודקה לסיום. ${notifState() === 'granted' ? 'יופיעו גם אם תצא מהמסך.' : 'כדי לקבל אותן גם מחוץ לאפליקציה, הפעל התראות בהגדרות.'}</p>
    <button class="plate green" id="go">${ic('flag')}<span><b>התחל מבחן</b><small>השעון מתחיל ברגע הלחיצה</small></span></button></section>
    <section class="panel audio-intro"><h2 class="h3">${ic('headphones')} מבחן בשמע</h2>
      <p>אותו מבחן, אבל כל שאלה וארבע האפשרויות מוקראות אוטומטית. אפשר להקריא שוב את הכול או אפשרות אחת. מומלץ עם אוזניות.</p>
      ${ttsSupported() ? `<button class="btn wide" id="go-audio">${ic('headphones')} התחל מבחן בשמע</button><div id="voicehelp"></div>`
        : `<p class="hint">הדפדפן הזה לא תומך בהקראה. נסה בכרום (אנדרואיד) או בספארי (אייפון).</p>`}</section>
    ${last.length ? `<h2>מבחנים קודמים</h2><div class="rows">${last.map(e => `<div class="rowi">${sg(e.s >= 26 ? 'green' : 'oct', e.s >= 26 ? 'check' : 'x')}<span class="t"><b class="num"><bdi>${nn(e.s)}/30</bdi></b><small>${new Date(e.t).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}${e.audio ? ' · בשמע' : ''}</small></span><span class="end ${e.s >= 26 ? 'good' : 'badt'}">${e.s >= 26 ? 'עבר' : 'לא עבר'}</span></div>`).join('')}</div>` : ''}`);
  m.querySelector('#resume')?.addEventListener('click', () => resumeExam(draft));
  m.querySelector('#go').onclick = () => runExam(buildExam(P));
  m.querySelector('#go-audio')?.addEventListener('click', () => {
    // הקולות נטענים באיחור בחלק מהדפדפנים: בודקים ברגע הלחיצה
    if (hasHebrewVoice()) return runExam(buildExam(P), { audio: true });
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
  const d = loadExamDraft();
  if (!d) { toast('הזמן של המבחן הזה כבר נגמר.', 'warn'); return go('#exam'); }
  const byId = new Map(Q.map(q => [q.id, q])), qs = d.ids.map(id => byId.get(id));
  if (qs.some(q => !q)) { clearExamDraft(); toast('לא ניתן לשחזר את המבחן הזה.', 'warn'); return go('#exam'); }
  runExam(qs, { audio: d.audio, resume: d, ...(d.kind === 'eve' ? { back: '#eve', after: eveReview } : {}) });
}
// opt.audio – מבחן בשמע; opt.back – לאן היציאה מובילה; opt.after(res, s) – ממשיך זרימה אחרי הסיכום; opt.resume – טיוטה שמורה
function runExam(qs, opt = {}) {
  const R = opt.resume;
  const ans = R ? R.ans.slice() : new Array(qs.length).fill(null), flags = R ? R.flags.slice() : new Array(qs.length).fill(false);
  const end = R ? R.end : Date.now() + 40 * 60000, kind = opt.after ? 'eve' : 'exam';
  // מעקב התנהגות במבחן: זמן מצטבר לשאלה, מספר ביקורים, היסטוריית בחירות (כולל חזרה ושינוי)
  const tr = qs.map(() => ({ ms: 0, visits: 0, picks: [] }));
  let cur = null;
  const leave = () => { if (cur) { tr[cur.i].ms += performance.now() - cur.t; cur = null; } };
  // ביקור נספר כשהלומד בחר לחזור לשאלה (ניווט), לא כשהמבחן התקדם אוטומטית אליה אחרי תשובה בשאלה קודמת
  let auto = false;
  const enter = k => { if (cur && cur.i === k) return; leave(); if (!tr[k].visits || !auto) tr[k].visits++; auto = false; cur = { i: k, t: performance.now() }; };
  let i = R ? R.i : 0, timer = null, finished = false, armed = false;
  // המבחן נשמר בכל שינוי: רענון או סגירה לא מאבדים אותו, והשעון ממשיך לפי מועד הסיום השמור
  const persist = () => { if (!finished) saveExamDraft({ v: 1, lic: state.license, ids: qs.map(q => q.id), ans, flags, end, i, audio: !!opt.audio, kind }); };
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
    const mm = view(`<div class="sbar"><button class="x" id="quit" aria-label="יציאה מהמבחן">${ic('x')}</button><span class="title">${opt.audio ? 'מבחן בשמע' : 'מבחן'} · <bdi>${answered}/${qs.length}</bdi> נענו</span><span class="clock" id="clock" aria-live="off"></span>
      <span class="track"><i style="width:${pct(answered / qs.length)}"></i></span></div>
      <div class="dots" role="navigation" aria-label="מעבר בין שאלות">${qs.map((_, k) => `<button data-i="${k}" class="${k === i ? 'cur' : ''} ${ans[k] != null ? 'done' : ''} ${flags[k] ? 'flag' : ''}" aria-label="שאלה ${k + 1}${ans[k] != null ? ', נענתה' : ''}${flags[k] ? ', מסומנת לחזרה' : ''}">${k + 1}</button>`).join('')}</div>
      <button class="flagb" id="flag" type="button" aria-pressed="${flags[i]}">${ic('flag')} ${flags[i] ? 'מסומנת לחזרה' : 'סמן לחזרה'}</button>
      <div id="qbox"></div>
      <div class="duo"><button class="btn ghost" id="prev" ${i ? '' : 'disabled'}>${ic('chevron-right')} הקודמת</button>${i < qs.length - 1 ? `<button class="btn ghost" id="nxt">הבאה ${ic('chevron-left')}</button>` : '<span></span>'}</div>
      ${fl.length ? `<p class="hint" style="margin-bottom:0">${ic('flag')} מסומנות לחזרה:</p><div class="flaglist" id="fl">${fl.map(k => `<button type="button" data-i="${k}" aria-label="מעבר לשאלה ${k + 1}">${k + 1}</button>`).join('')}</div>` : ''}
      <button class="btn wide" id="fin" style="min-height:52px">${ic('flag')} הגשת המבחן</button><p class="hint" id="finmsg"></p>`, false);
    enter(i);
    ask(mm.querySelector('#qbox'), qs[i], { mode: 'exam', audio: !!opt.audio, preset: ans[i], guardMs: autoAdvanced ? 350 : 0, track: k => tr[i].picks.push(k),
      onDone: r => { ans[i] = r.chosen; let adv = false; if (i < qs.length - 1) { i++; auto = true; adv = true; } persist(); render(adv); } });
    const jump = k => { i = k; persist(); render(); };
    mm.querySelectorAll('.dots button, .flaglist button').forEach(b => b.onclick = () => jump(+b.dataset.i));
    mm.querySelector('#prev').onclick = () => { if (i > 0) jump(i - 1); };
    mm.querySelector('#nxt')?.addEventListener('click', () => jump(i + 1));
    mm.querySelector('#flag').onclick = () => { flags[i] = !flags[i]; sfx('tap'); persist(); const y = scrollY; render(); window.scrollTo(0, y); };
    mm.querySelector('#fin').onclick = () => {
      const empty = ans.filter(a => a == null).length, f2 = flagged();
      if ((empty || f2.length) && !armed) {
        armed = true;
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
      finished = true; navGuard = null; clearExamDraft();
      go(opt.back || '#exam');
    };
    tick();
  };
  const done = (timeout) => {
    if (finished) return; finished = true;
    clearInterval(timer); setCleanup(null); document.onkeydown = null; stopSpeech();
    navGuard = null; clearExamDraft();
    leave();
    const res = qs.map((q, k) => ({ q, chosen: ans[k], ok: ans[k] === q.c }));
    // שאלה שהתמונה שלה לא נטענה נספרת בציון, אבל לא נרשמת בחזרה המרווחת
    res.forEach(r => { if (!brokenImg.has(r.q.id)) record(r.q, r.ok, r.ok ? 1 : null); }); markStudied();
    res.forEach((r, k) => { const ks = tr[k].picks; if (!ks.length || brokenImg.has(r.q.id)) return;
      logAttempt({ id: r.q.id, topic: r.q.t, mode: 'exam', ok: r.ok, conf: -1, pos: k, first: 0, total: Math.round(tr[k].ms), visits: tr[k].visits,
        changes: ks.filter((x, j) => j && x !== ks[j - 1]).length, r2w: ks.includes(r.q.c) && !r.ok, w2r: ks[0] !== r.q.c && r.ok,
        len: r.q.q.length + r.q.a.join('').length, img: !!r.q.img, t: Date.now() }); });
    const s = res.filter(r => r.ok).length; state.exams.push({ t: Date.now(), s, lic: state.license, ...(opt.audio ? { audio: 1 } : {}) }); save();
    sfx(s >= 26 ? 'pass' : 'fail');
    if (document.hidden) notify('המבחן הסתיים', `${s}/30 – ${s >= 26 ? 'עברת' : 'לא עברת'}.`, 'exam');
    examReview(res, s, timeout, opt.after);
  };
  // יציאה בלי אישור (חזרה בדפדפן/אנדרואיד): שואלים. המבחן נשאר שמור וניתן להמשיך
  navGuard = { hash: location.hash, ask: () => confirm('לצאת מהמבחן?\nהתשובות והשעון נשמרים: אפשר להמשיך מהמסך "מבחן מלא" או מהבית, כל עוד הזמן לא נגמר.') };
  setCleanup(() => { clearInterval(timer); document.onkeydown = null; stopSpeech(); navGuard = null; leave(); });
  persist();
  timer = setInterval(tick, 1000);
  if (end - Date.now() <= 0) return done(true);
  render();
}
function examReview(res, s, timeout, after) {
  const wrong = res.filter(r => !r.ok), passed = s >= 26;
  const m = view(`<div class="center"><div class="score-sign ${passed ? '' : 'fail'} num">${s}</div>
    <h1>${passed ? 'עברת' : 'לא עברת'}</h1>
    <p class="lede" style="margin-inline:auto">${timeout ? 'הזמן נגמר. ' : ''}${passed ? (s >= 28 ? 'אתה בטווח הבטוח. עוד שני מבחנים כאלה ברצף, ואתה מוכן.' : 'עברת, אבל קרוב לגבול. היעד הבטוח הוא 28 ומעלה.') : `חסרו ${plural(26 - s, 'תשובה נכונה אחת', 'תשובות נכונות')}.`}</p></div>
    ${wrong.length ? `<h2>ניתוח הטעויות (${wrong.length})</h2>${wrong.map((r, k) => `<details class="rev"><summary>${esc(r.q.q)}</summary><div id="rv${k}"></div></details>`).join('')}` : ''}
    ${after ? `<button class="plate" id="after" type="button">${ic(wrong.length ? 'target' : 'moon')}<span><b>${wrong.length ? `שלב 2: חזרה על ${plural(wrong.length, 'הטעות', 'הטעויות')}` : 'אין טעויות. שלב אחרון: לישון'}</b><small>${wrong.length ? 'רק השאלות שטעית בהן במבחן הזה, עם הסבר מלא' : 'אין מה לתקן הערב'}</small></span>${ic('chevron-left')}</button>`
      : `<div class="duo">${wrong.length ? `<a class="btn" href="#practice/mistakes">${ic('target')} לתרגל את הטעויות</a>` : `<a class="btn" href="#exam">${ic('flag')} מבחן נוסף</a>`}<a class="btn ghost" href="#home">${ic('house')} לבית</a></div>`}`);
  m.querySelector('#after')?.addEventListener('click', () => after(res, s));
  wrong.forEach((r, k) => {
    const d = m.querySelector('#rv' + k);
    d.parentElement.addEventListener('toggle', () => {
      if (d.dataset.state) return; d.dataset.state = 'loading';
      d.innerHTML = `<p class="hint">${ic('clock')} טוען הסבר…</p>`;
      withLogic(r.q.id).then(() => { d.dataset.state = 'done'; d.innerHTML = (r.q.img ? `<img class="qimg" src="${r.q.img}" alt="תמונה לשאלה ${r.q.n}">` : '') + feedbackHTML(r.q, r.chosen, null, false, true); });
    });
  });
}

// ---------------------------------------------------------------- learn
function learn() {
  const P = pool(), byTopic = {}, g = lic().group;
  focusConcepts().forEach(c => (byTopic[c.topic] ||= []).push(c));
  view(`<h1>הבנה</h1><p class="lede">כל כלל: מה הוא אומר, למה הוא קיים, ואיך מזהים אותו בכל ניסוח. מסודר לפי המיקוד של ${GROUP_NAMES[g]}.</p>
    <div class="chips"><a class="chip" href="#plan">${ic('route')} מסלול למבחן</a><a class="chip" href="#plan/walk">${ic('map')} מעבר שיטתי</a><a class="chip" href="#numbers">${ic('hash')} מפת המספרים</a><a class="chip" href="#glossary">${ic('book-open')} מילון מונחים</a>${isHeavy() ? `<a class="chip" href="#sim/ladder">${ic('weight')} סולם המשקלים</a>` : ''}</div>
    <h2>שישה עקרונות-על</h2><p class="hint">כמעט כל שאלה במבחן היא מקרה פרטי של אחד מהם. כשאתה מתלבט, שאל איזה עיקרון השאלה בודקת.</p>
    <div class="princ-grid">${Object.entries(PRINCIPLES).map(([k, p]) => `<div class="princ">${sg('circle', PRINC_IC[k])}<span><b>${p.title}</b><small>${p.text}</small></span></div>`).join('')}</div>
    ${Object.entries(byTopic).map(([t, cs]) => `<h2>${TOPICS[t].title}</h2><div class="rows">${cs.sort((a, b) => (b.focus.includes(g) ? 1 : 0) - (a.focus.includes(g) ? 1 : 0)).map(c => {
      const qs = P.filter(q => q.k.includes(c.id)), ms = masteryOf(qs);
      return `<a class="rowi" href="#concept/${c.id}">${topicSg(t)}<span class="t"><b>${esc(c.title)}</b><small>${c.focus.includes(g) ? 'מיקוד לרישיון שלך · ' : ''}${qs.length} שאלות</small><span class="meter"><i style="width:${pct(ms)}"></i></span></span><span class="end">${pct(ms)}</span></a>`; }).join('')}</div>`).join('')}`);
}
function concept(id) {
  const c = own(C, id); if (!c) return learn();
  const qs = pool().filter(q => q.k.includes(id));
  const m = view(`<a href="#learn" class="back">${ic('chevron-right')} כל הכללים</a>
    <div style="display:flex;gap:14px;align-items:center">${topicSg(c.topic, 'lg')}<h1 style="margin:0">${esc(c.title)}</h1></div>
    ${conceptCard(c, true, true)}
    ${c.sim ? `<section class="panel simcard"><h3>${ic(SIM_IC[c.sim] || 'flask-conical')} ${SIMS[c.sim].title}</h3><p class="hint">${SIMS[c.sim].lesson}</p><div id="simhost"></div></section>` : ''}
    <h2>דוגמה מהמאגר</h2><div id="ex"></div>
    ${qs.length ? `<a class="plate" href="#practice/concept:${id}" style="margin-top:16px">${ic('target')}<span><b>לתרגל את הכלל</b><small>${qs.length} שאלות במאגר שלך</small></span></a>` : ''}`);
  if (c.sim) SIMS[c.sim].render(m.querySelector('#simhost'), lic().group);
  const ex = shuffle(qs)[0];
  if (ex) ask(m.querySelector('#ex'), ex, { mode: 'practice', onDone: () => concept(id) });
  else m.querySelector('#ex').innerHTML = '<p class="hint">אין שאלות לכלל הזה בתת-המאגר של הרישיון שלך.</p>';
  setCleanup(() => { document.onkeydown = null; });
}

// ---------------------------------------------------------------- lab
function lab() {
  const dx = Object.entries(state.mis).filter(([k]) => k.startsWith('dx:')).sort((a, b) => b[1].n - a[1].n);
  const mis = Object.entries(state.mis).filter(([k]) => k.startsWith('mc-') && MIS_BY[k]).sort((a, b) => b[1].n - a[1].n);
  const weak = conceptWeakness().filter(([k]) => C[k]).slice(0, 8);
  const badQs = pool().filter(q => state.items[q.id]?.bad);
  const total = dx.reduce((s, [, v]) => s + v.n, 0) || 1;
  const B = analyzeBehavior(state.beh);
  const m = view(`<h1>הטעויות שלי</h1><p class="lede">לא "כמה טעית", אלא <b>איך</b> אתה טועה. דפוס חשיבה שחוזר על עצמו הוא מה שמפיל במבחן.</p>
    <h2>פרופיל החשיבה שלך</h2>
    ${B.ready ? (B.insights.length ? B.insights.map(x => `<section class="block insight ${x.good ? 'good' : ''}"><div class="dx">${sg(x.good ? 'green' : 'amber', x.icon)}<div><b>${esc(x.title)}${x.topic ? ': ' + esc(TOPICS[x.topic]?.title || '') : ''}</b><p class="evidence">${esc(x.evidence)}</p><p>${esc(x.why)}</p>
        <ul class="tight">${x.plan.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
        ${x.action && !state.settings[x.action.setting] ? `<button class="btn sm" data-set="${x.action.setting}">${esc(x.action.label)}</button>` : ''}${x.link ? `<a class="btn sm ghost" href="${x.link}">לתרגול ממוקד</a>` : ''}</div></div></section>`).join('')
        : `<div class="verdict ok">${ic('check')}<div>לא זוהה דפוס בעייתי בזמנים, בשינויי תשובה או בביטחון.<br><span>על בסיס ${nn(B.n)} תשובות.</span></div></div>`)
      : `<section class="panel"><p>הניתוח בודק <b>איך</b> אתה עונה: כמה מהר, מתי אתה משנה תשובה, האם הביטחון שלך מכויל, האם הריכוז יורד לקראת סוף, ואיך אתה מתנהג במבחן (חזרות ושינויים).</p><p class="hint">נדרשות לפחות ${MIN_SAMPLE} תשובות. יש כרגע ${nn(B.n)}.</p><span class="meter"><i style="width:${pct(B.n / MIN_SAMPLE)}"></i></span></section>`}
    ${badQs.length ? `<a class="plate" href="#practice/mistakes">${ic('target')}<span><b>לתרגל את השאלות שטעיתי בהן</b><small>אחרי הסבר – שליפה מחדש</small></span><span class="count num">${badQs.length}</span></a><a class="btn ghost wide" href="#practice/write:mistakes" style="margin-top:10px">${ic('pencil-line')} חזרה על הטעויות בכתיבה חופשית</a>` : ''}
    <h2>דפוסי טעות חשיבה</h2>
    ${dx.length ? `<div class="rows">${dx.map(([k, v]) => `<div class="rowi">${sg('amber', DX_IC[k.slice(3)] || 'brain')}<span class="t"><b>${esc(DX_NAMES[k.slice(3)] || k)}</b><span class="meter red"><i style="width:${pct(v.n / total)}"></i></span></span><span class="end">${nn(v.n)}</span></div>`).join('')}</div>
      <div class="panel tint-amber">${dxAdvice(dx[0][0].slice(3))}</div>` : '<p class="hint">עוד אין נתונים. אחרי כמה שאלות יופיעו כאן דפוסי החשיבה שלך.</p>'}
    ${mis.length ? `<h2>טעויות חשיבה מוכרות שזוהו אצלך</h2>${mis.map(([id, v]) => { const M = MIS_BY[id]; return `<div class="block"><div class="dx">${sg('tri', 'target')}<div><b>${esc(M.statement)}</b> <small class="mute">(${nn(v.n)} פעמים)</small><p>${esc(M.fix)}</p><a class="btn sm" href="#practice/concept:${M.concept}">לתרגל את הכלל</a></div></div></div>`; }).join('')}` : ''}
    <h2>הכללים החלשים שלך</h2>
    ${weak.length ? `<div class="rows">${weak.map(([k, , s, b]) => `<a class="rowi" href="#concept/${k}">${topicSg(C[k].topic)}<span class="t"><b>${esc(C[k].title)}</b><small><bdi>${nn(b)}/${nn(s)}</bdi> טעויות</small><span class="meter red"><i style="width:${pct(b / s)}"></i></span></span>${ic('chevron-left', 'chev')}</a>`).join('')}</div>` : '<p class="hint">עוד אין נתונים.</p>'}`);
  m.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { state.settings[b.dataset.set] = true; save(); toast('הופעל. אפשר לכבות בהגדרות.'); lab(); });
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
  const order = SIM_ORDER[lic().group] || SIM_ORDER.all;
  view(`<h1>המחשות</h1><p class="lede">להרגיש את הפיזיקה שמאחורי הכלל: משנים פרמטר ורואים מה קורה.</p>
    <div class="sim-grid">${order.map(k => `<a class="sim-tile" href="#sim/${k}">${sg(k === 'ladder' || k === 'hours' ? 'square' : k === 'signs' || k === 'blindspot' ? 'tri' : 'circle', SIM_IC[k] || 'flask-conical')}<b>${SIMS[k].title}</b><small>${SIMS[k].lesson}</small></a>`).join('')}</div>
    <p class="note">ההמחשות מבוססות על נוסחאות פיזיקליות מקורבות לצורך הבנה. במבחן התשובה המחייבת היא של המאגר הרשמי.</p>`);
}
function sim(id) {
  const s = own(SIMS, id); if (!s) return sims();
  const rel = CONCEPTS.filter(c => c.sim === id);
  const m = view(`<a href="#sims" class="back">${ic('chevron-right')} כל ההמחשות</a><h1>${s.title}</h1><p class="lesson">${s.lesson}</p><section class="panel simcard" id="host"></section>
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
  const steps = [{ id: 'diag', icon: 'gauge', shape: 'circle', t: 'אבחון פתיחה', d: 'כ-26 שאלות מכל הכללים המרכזיים, כדי לדעת מאיפה להתחיל.', p: state.plan?.diag ? 1 : 0, go: '#practice/diag' }];
  if (D.length) steps.push({ id: 'delta', icon: GROUP_IC[lic().group], shape: 'square', t: `מה שייחודי ל${lic().name} (${D.length} שאלות)`, d: 'השאלות שנהג רכב פרטי לא מכיר. כאן רוב הנקודות שתלויות בך.', p: masteryOf(D), go: '#practice/delta' });
  if (isHeavy()) steps.push({ id: 'ladder', icon: 'weight', shape: 'square', t: 'סולם המשקלים ומפת המספרים', d: 'במקום לשנן 40 מספרים: סולם אחד עם היגיון לכל מדרגה.', p: state.plan?.ladder ? (state.plan?.numbers ? 1 : 0.5) : 0, go: '#sim/ladder' });
  steps.push({ id: 'walk', icon: 'map', shape: 'circle', t: `מעבר שיטתי על המאגר (${seenP}/${P.length})`, d: 'לפי כללים, לא באקראי. קוראים את ההסבר, ואז עונים על כל השאלות של הכלל.', p: P.length ? seenP / P.length : 0, go: '#plan/walk' });
  steps.push({ id: 'fix', icon: 'microscope', shape: 'amber', t: 'סגירת טעויות', d: due ? `${due} שאלות ממתינות לחזרה.` : 'אין חזרות פתוחות כרגע.', p: due ? Math.max(0, 1 - due / 50) : (seenP ? 1 : 0), go: '#practice' });
  const good = ex.filter(e => e.s >= 28).length;
  steps.push({ id: 'exams', icon: 'flag', shape: 'green', t: `3 מבחנים ברצף ב-28 ומעלה (${good}/3)`, d: 'רק כשזה קורה אתה מוכן. 26 זה הגבול, לא היעד.', p: ex.length === 3 && good === 3 ? 1 : good / 3, go: '#exam' });
  return steps;
}
function plan(sub) {
  state.plan = state.plan || {};
  if (sub === 'walk') return planWalk();
  const P = pool(), dl = daysLeft(), unseen = P.filter(q => !state.items[q.id]?.seen).length;
  const perDay = dl > 0 ? Math.ceil(unseen / dl) : null;
  const pace = dl == null ? ''
    : dl < 0 ? `<p class="warnt"><b>תאריך המבחן שקבעת כבר עבר.</b></p><p class="hint">אם נקבע מועד חדש, עדכן אותו למעלה. אם עברת – מזל טוב!</p>`
    : dl === 0 ? `<p><b>המבחן היום.</b> לא לומדים חומר חדש: חימום קצר של חזרות, ולצאת בזמן.</p><a class="btn sm" href="#examday">${ic('calendar-check')} רשימת יום המבחן</a>`
    : `<p>${dl === 1 ? 'המבחן מחר' : `נותרו <b class="num">${dl}</b> ימים`}${unseen ? ` ו-${unseen} שאלות שלא ראית: כ-<b class="num">${perDay}</b> ביום.` : '. ראית את כל המאגר – עכשיו חזרות ומבחנים.'}</p>
      ${unseen ? `<p class="hint">${perDay > 300 ? 'זה הרבה. סדר השלבים בנוי כך שגם אם לא תספיק הכול, תכסה קודם את מה ששווה הכי הרבה נקודות.' : 'קצב סביר. היצמד לסדר.'}</p>` : ''}
      <button class="btn sm ghost" id="ics-exam">${ic('calendar-days')} הוסף את המבחן ליומן (עם תזכורת)</button>`;
  const m = view(`<h1>המסלול למבחן</h1>
    <section class="panel"><label class="tog"><span><b>תאריך המבחן</b><small>הקצב היומי מחושב לפיו</small></span><input type="date" id="dt" min="${todayISO()}" value="${esc(state.plan.date || '')}"></label>
      ${pace}
    </section>
    <ol class="steps">${planSteps().map(x => `<li class="${x.p >= 1 ? 'done' : ''}"><a href="${x.go}">${sg(x.p >= 1 ? 'green' : x.shape, x.p >= 1 ? 'check' : x.icon)}<span class="t"><b>${esc(x.t)}</b><small>${esc(x.d)}</small><span class="meter ${x.p >= 1 ? 'green' : ''}"><i style="width:${pct(x.p)}"></i></span></span></a></li>`).join('')}</ol>
    <h2>שגרת יום לפני מבחן</h2>
    <div class="rows">
      <div class="rowi">${sg('circle', 'timer')}<span class="t"><b>בלוקים של 25 דקות</b><small>עם הפסקה של 5. הקשב יורד אחרי 20‎–‎30 דקות. האפליקציה מזכירה לך לעצור.</small></span></div>
      <div class="rowi">${sg('circle', 'refresh-cw')}<span class="t"><b>כל בלוק נפתח בחזרות</b><small>שליפה של מה שלמדת אתמול חזקה הרבה יותר מקריאה חוזרת.</small></span></div>
      <div class="rowi">${sg('circle', 'brain')}<span class="t"><b>ערב לפני: מבחן אחד וחזרה על הטעויות</b><small>לא חומר חדש בלילה. השינה מקבעת את הזיכרון.</small></span></div>
      <div class="rowi">${sg('circle', 'eye')}<span class="t"><b>במבחן: הפועל והנסיבות קודם</b><small>רשאי/חייב/אסור, ומשקל, סוג דרך ושעה. רק אז התשובות.</small></span></div>
    </div>`);
  m.querySelector('#dt').onchange = e => { state.plan.date = e.target.value || null; save(); plan(); };
  m.querySelector('#ics-exam')?.addEventListener('click', () => {
    const d = new Date(state.plan.date + 'T08:00:00');
    downloadICS({ title: `מבחן תאוריה – ${lic().name}`, desc: 'להגיע 15 דקות לפני עם תעודה מזהה בתוקף.\nערב לפני: מבחן אחד מלא + חזרה על הטעויות.', start: d, minutes: 60, alarmMin: 24 * 60, filename: 'מבחן-תאוריה' });
  });
}
function planWalk() {
  const P = pool(), cnt = {}, g = lic().group;
  P.forEach(q => { const k = q.k[0] || '_none'; (cnt[k] ||= []).push(q); });
  const rows = Object.entries(cnt).map(([k, qs]) => ({ k, qs, seen: qs.filter(q => state.items[q.id]?.seen).length, ms: masteryOf(qs), focus: !!C[k]?.focus.includes(g) }))
    .sort((a, b) => (b.focus - a.focus) || ((a.k === '_none') - (b.k === '_none')) || (b.qs.length - a.qs.length));
  view(`<a href="#plan" class="back">${ic('chevron-right')} המסלול</a><h1>מעבר שיטתי</h1><p class="lede">כל המאגר שלך מחולק לכללים. בכל כלל: קרא את ההסבר, הפעל את ההמחשה, ואז עבור על השאלות שלו.</p>
    <div class="rows">${rows.map(r => `<div class="walk">${C[r.k] ? topicSg(C[r.k].topic) : sg('square', 'book-open')}<span class="t"><b>${esc(C[r.k]?.title || 'שאלות כלליות: הגדרות ומנהלה')}</b><small class="mute">${r.focus ? 'מיקוד · ' : ''}${r.seen}/${r.qs.length} נראו · שליטה ${pct(r.ms)}</small><span class="meter"><i style="width:${pct(r.seen / r.qs.length)}"></i></span></span>
      ${C[r.k] ? `<a class="btn sm ghost" href="#concept/${r.k}" aria-label="הסבר הכלל">${ic('lightbulb')}</a>` : ''}<a class="btn sm" href="#practice/walk:${r.k}">${r.seen < r.qs.length ? 'עבור' : 'חזק'}</a></div>`).join('')}</div>`);
}
function numbers() {
  state.plan = state.plan || {}; state.plan.numbers = Date.now(); save();
  const P = pool().filter(q => /\d/.test(q.a[q.c]) && !/^\d{3}$/.test(q.a[q.c].trim()) && !q.img);
  const D = new Set(deltaPool().map(q => q.id));
  const by = {}; P.forEach(q => (by[q.k[0] || '_none'] ||= []).push(q));
  const m = view(`<h1>מפת המספרים</h1><p class="lede">כל תשובה מספרית במאגר שלך, מקובצת לפי הכלל שמסביר אותה. נסה לשלוף, ורק אז לחץ לחשיפה. שאל את עצמך: <b>מה המספר הזה מגן עליו?</b></p>
    ${isHeavy() ? `<a class="btn" href="#sim/ladder">${ic('weight')} קודם: סולם המשקלים</a>` : ''}
    ${Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([k, qs]) => `<h2>${esc(C[k]?.title || 'כללי')} <small class="mute num">${qs.length}</small></h2>
      ${C[k] ? `<p class="hint">${esc(C[k].why)}</p>` : ''}
      ${qs.map(q => `<button class="flip" aria-expanded="false"><span>${esc(q.q)}${D.has(q.id) ? `<span class="only">ייחודי ל-${esc(lic().id)}</span>` : ''}</span><b>${esc(q.a[q.c])}</b></button>`).join('')}`).join('')}`);
  m.querySelectorAll('.flip').forEach(b => b.onclick = () => { const o = b.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
}

// ---------------------------------------------------------------- settings
function settings() {
  const st = state.settings;
  const ns = notifState();
  const nsText = { granted: 'פעיל', denied: 'חסום בדפדפן', default: 'לא הופעל', unsupported: 'לא נתמך במכשיר' }[ns];
  const sw = (id, on, title, sub) => `<label class="tog"><span><b>${title}</b><small>${sub}</small></span><input type="checkbox" class="switch" id="${id}" ${on ? 'checked' : ''}></label>`;
  const m = view(`<h1>הגדרות</h1>
    <section class="panel"><div class="rowi" style="padding:0">${ic(GROUP_IC[lic().group])}<span class="t"><b>${lic().name}</b><small>${esc(lic().desc)}</small></span><a class="btn sm ghost" href="#onboarding">החלפה</a></div></section>

    <h2>שיטת לימוד</h2>
    <section class="panel">
      ${sw('tf', st.thinkFirst, 'חשוב קודם', 'האפשרויות מוסתרות עד שחשבת על תשובה. שליפה פעילה.')}
      ${sw('cf', st.confidence, 'מדד ביטחון', 'מזהה ניחושים מוצלחים וטעויות "בטוחות".')}
      ${sw('wm', !!st.writeMode, 'תשובה בכתיבה חופשית', 'במקום לבחור – כותבים את התשובה, והאפליקציה בודקת אם צדקת ברמת הרעיון או ברמת הניסוח.')}
      ${sw('rd', !!st.readDelay, 'השהיית קריאה', 'התשובות נפתחות רק אחרי 3 שניות. למי שנוטה לענות לפני שקרא עד הסוף.')}
      ${sw('ft', st.focusTimer !== false, 'תזכורת הפסקה', 'אחרי 25 דקות לימוד ברצף: צליל והודעה להפסקה של 5 דקות.')}
    </section>

    <h2>הקראה בקול</h2>
    <section class="panel">
      ${ttsSupported() ? `${sw('ar', !!st.autoRead, 'הקראה אוטומטית', 'כל שאלה מוקראת כשהיא מופיעה. בכל שאלה יש גם כפתור הקראה ידני.')}
      <label class="sl" style="display:block;padding:6px 0 12px"><span>קצב הקראה</span><input type="range" id="rate" min="0.6" max="1.4" step="0.05" value="${nn(st.ttsRate) || 0.95}" aria-label="קצב הקראה"></label>
      <div class="row"><button class="btn sm ghost" id="t-tts">${ic('volume-2')} דוגמה</button></div>
      <p class="hint">${hasHebrewVoice() ? 'נמצא קול עברי במכשיר.' : 'לא נמצא קול עברי במכשיר. באנדרואיד: הגדרות ← נגישות ← המרת טקסט לדיבור ← שפה עברית. באייפון: הגדרות ← נגישות ← תוכן מוקרא ← קולות ← עברית.'} למי שזקוק לכך יש גם מבחן תאוריה רשמי בשמע.</p>`
      : '<p class="hint">הדפדפן הזה לא תומך בהקראה.</p>'}
    </section>

    <h2>צלילים ורטט</h2>
    <section class="panel">
      ${sw('snd', st.sound !== false, 'צלילי משוב', 'צליל לתשובה נכונה ושגויה, מנגינה בסיום מבחן, התראות זמן.')}
      <label class="sl" style="display:block;padding:6px 0 12px"><span>עוצמה</span><input type="range" id="vol" min="0.1" max="1" step="0.1" value="${Number.isFinite(st.volume) ? st.volume : 0.6}" aria-label="עוצמת צלילים"></label>
      ${'vibrate' in navigator ? sw('vib', st.vibrate !== false, 'רטט', 'רטט קצר עם כל משוב.') : ''}
      <div class="row"><button class="btn sm ghost" id="t-ok">${ic('music-2')} נכון</button><button class="btn sm ghost" id="t-bad">${ic('music-2')} שגוי</button><button class="btn sm ghost" id="t-pass">${ic('trophy')} עברת</button></div>
    </section>

    <h2>התראות ותזכורות</h2>
    <section class="panel">
      <div class="tog"><span><b>התראות מערכת</b><small>התראות זמן במבחן גם מחוץ לאפליקציה, ותזכורת יומית ללמוד.</small></span><span class="badge-state ${ns === 'granted' ? 'on' : ''}">${nsText}</span></div>
      ${ns === 'default' ? `<button class="btn wide" id="perm">${ic('bell-ring')} לאפשר התראות</button>` : ''}
      ${ns === 'denied' ? '<p class="hint">ההתראות נחסמו. כדי לאפשר: הגדרות הדפדפן ← הרשאות אתר ← התראות ← לאפשר לאתר הזה.</p>' : ''}
      ${ns === 'unsupported' ? '<p class="hint">במכשיר הזה אין התראות לאתרים. באייפון: התקן את האפליקציה למסך הבית (iOS 16.4 ומעלה) ופתח אותה משם. בכל מכשיר אפשר להשתמש בתזכורת ביומן למטה.</p>' : ''}
      ${ns === 'granted' ? `<div class="row"><button class="btn sm ghost" id="t-notif">${ic('bell')} שלח התראת בדיקה</button></div><p class="hint">${periodicSupported() ? 'תזכורת יומית ברקע פעילה כשהאפליקציה מותקנת (המערכת קובעת את השעה המדויקת).' : 'תזכורת יומית ברקע לא נתמכת בדפדפן הזה. השתמש בתזכורת ביומן.'}</p>` : ''}
      <div class="tog"><span><b>תזכורת יומית ביומן</b><small>מדויקת לשעה שתבחר, עובדת בכל טלפון.</small></span><input type="time" id="rtime" value="${esc(st.remindAt || '20:30')}" aria-label="שעת תזכורת"></div>
      <button class="btn wide ghost" id="ics-daily">${ic('calendar-days')} הוסף תזכורת יומית ליומן</button>
    </section>

    <h2>נתונים</h2>
    <section class="panel"><p class="hint">ההתקדמות שלך שמורה רק במכשיר הזה. שום מידע לא נשלח לשרת. כדי להעביר אותה לטלפון אחר, או לשמור עותק – צור קובץ גיבוי.</p>
      <label class="tog"><span><b>סיסמה לגיבוי</b><small>מצפינה את הקובץ (AES-256). בלי הסיסמה אי אפשר לפתוח אותו – שמור אותה.</small></span><input type="password" id="bpass" class="field" autocomplete="new-password" placeholder="לא חובה" maxlength="64"></label>
      <div class="duo"><button class="btn" id="bexp">${ic('download')} ייצוא גיבוי</button><button class="btn ghost" id="bimp">${ic('upload')} שחזור מגיבוי</button></div>
      <input type="file" id="bfile" accept="application/json,.json" hidden>
      <p class="hint" id="bmsg" role="status"></p><div class="bconf" id="bconf" hidden></div>
      <button class="btn ghost" id="rs" style="margin-top:8px">${ic('rotate-ccw')} איפוס התקדמות</button></section>

    <h2>מקורות ורישוי</h2>
    <section class="panel"><p class="hint">שאלות, תשובות ותמונות: <a href="https://data.gov.il/dataset/tqhe" target="_blank" rel="noopener">מאגר השאלות הרשמי של משרד התחבורה</a>, data.gov.il, ברישיון CC BY. הנוסח ומספרי השאלות לא שונו. שאלון A3: data.gov.il.</p>
      <p class="hint">עקרונות-העל מבוססים על "חוברת חינוך תעבורתי" של משרד התחבורה והרלב"ד. עובדות רגולטוריות נבדקו מול gov.il ב-26.11.2026. ההסברים, האבחונים וההמחשות הם של האפליקציה, אינם רשמיים ואינם תחליף לתקנות התעבורה. במקרה של סתירה, המאגר הרשמי קובע.</p>
      <p class="hint">גופנים: Secular One ו-Assistant (SIL OFL). אייקונים: Lucide (ISC).</p></section>`);
  const bind = (id, fn) => m.querySelector('#' + id)?.addEventListener('change', e => { fn(e.target.checked); save(); });
  bind('tf', v => st.thinkFirst = v); bind('cf', v => st.confidence = v); bind('ft', v => st.focusTimer = v); bind('rd', v => st.readDelay = v); bind('wm', v => st.writeMode = v);
  bind('snd', v => { st.sound = v; if (v) sfx('ok'); }); bind('vib', v => { st.vibrate = v; if (v) navigator.vibrate?.(30); });
  m.querySelector('#vol').addEventListener('change', e => { st.volume = +e.target.value; save(); sfx('ok'); });
  m.querySelector('#t-ok').onclick = () => sfx('ok'); m.querySelector('#t-bad').onclick = () => sfx('bad'); m.querySelector('#t-pass').onclick = () => sfx('pass');
  m.querySelector('#perm')?.addEventListener('click', async () => { const r = await askNotifications(); toast(r === 'granted' ? 'התראות הופעלו.' : 'ההתראות לא אושרו.', r === 'granted' ? 'info' : 'warn'); settings(); });
  m.querySelector('#t-notif')?.addEventListener('click', async () => { const ok = await notify('בדיקת התראה', 'ככה תיראה תזכורת הלימוד שלך.'); if (!ok) toast('ההתראה לא נשלחה. בדוק הרשאות.', 'warn'); });
  m.querySelector('#rtime').addEventListener('change', e => { st.remindAt = e.target.value; save(); });
  bind('ar', v => st.autoRead = v);
  m.querySelector('#rate')?.addEventListener('change', e => { st.ttsRate = +e.target.value; save(); speak('כך תישמע ההקראה.'); });
  m.querySelector('#t-tts')?.addEventListener('click', () => speak('אילו מהתמרורים הבאים מורה על חובת עצירה?'));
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
    replaceState(pendingImport); pendingImport = null; applyScale(); toast('ההתקדמות שוחזרה מהגיבוי.'); go('#home');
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
  m.querySelector('#rs').onclick = e => { if (!armed) { armed = true; e.currentTarget.innerHTML = `${ic('triangle-alert')} לחץ שוב כדי למחוק את כל ההתקדמות`; e.currentTarget.style.color = 'var(--red)'; return; } reset(); toast('ההתקדמות אופסה.'); go('#home'); };
}


// ---------------------------------------------------------------- כלים
function tools() {
  const L = lic(), mv = maneuversFor(L.group), hz = state.hz.slice(-6), J = state.journal;
  const row = (href, shape, icon, t, d, end = '') => `<a class="rowi" href="${href}">${sg(shape, icon)}<span class="t"><b>${t}</b><small>${d}</small></span>${end ? `<span class="end">${end}</span>` : ''}</a>`;
  const done = nn(J.prior) + J.lessons.length, min = lessonMin();
  view(`<h1>כלים</h1>
    <h2>להבין את הדרך</h2>
    <div class="rows">
      ${row('#sims', 'circle', 'flask-conical', 'המחשות', 'משנים פרמטר ורואים את הפיזיקה שמאחורי הכלל')}
      ${row('#hazard', 'tri', 'siren', 'תפיסת סיכונים', 'תרחישים מונפשים: לזהות סכנה לפני שהיא קורית', hz.length ? `${avg(hz.map(h => h.score)).toFixed(1)}/5` : '')}
      ${mv.length ? row('#parking', 'square', 'square-parking', `חנייה ותמרון ל${GROUP_NAMES[L.group]}`, 'שלב אחר שלב, עם כללי אצבע וסרטונים') : ''}
    </div>
    <h2>הדרך לרישיון</h2>
    <div class="rows">
      ${row('#journal', 'square', 'notebook-pen', 'יומן שיעורי נהיגה', 'שיעורים, מיומנויות לטסט והשיעור הבא', min ? `${done}/${min}` : String(done || ''))}
      ${PRETRIP_FOR(L) ? row('#pretrip', 'square', 'clipboard-check', PRETRIP_FOR(L) === 'car' ? 'בדיקת רכב לפני נסיעה' : `בדיקת ${L.group === 'bus' ? 'אוטובוס' : 'משאית'} לפני נסיעה`, 'סיבוב מודרך סביב הרכב: מה בודקים ולמה', pretripDone()) : ''}
      ${row('#examday', 'green', 'calendar-check', 'יום המבחן', 'רשימת הכנה, נשימה ותוכנית לערב שלפני')}
      ${row('#plan', 'circle', 'route', 'המסלול למבחן', 'השלבים מאבחון ועד 3 מבחנים ב-28')}
    </div>
    <h2>עזרים</h2>
    <div class="rows">
      ${row('#numbers', 'square', 'hash', 'מפת המספרים', 'כל תשובה מספרית, לפי הכלל שמסביר אותה')}
      ${row('#glossary', 'square', 'book-open', 'מילון מונחים', 'מונחים וראשי תיבות בשפה פשוטה')}
    </div>`);
}
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

// ---------------------------------------------------------------- חנייה
function parking(key) {
  const L = lic(), list = maneuversFor(L.group);
  if (!list.length) { view(`<a href="#tools" class="back">${ic('chevron-right')} כלים</a><h1>חנייה ותמרון</h1><p class="lede">אין עדיין מדריך חנייה לסוג הרכב הזה.</p>`); return; }
  const k = list.some(([id]) => id === key) ? key : list[0][0], M = MANEUVERS[k];
  const vids = M.videos.slice().sort((a, b) => (a.lang === 'he') - (b.lang === 'he'));
  const m = view(`<a href="#tools" class="back">${ic('chevron-right')} כלים</a><h1>${esc(M.title)}</h1>
    ${list.length > 1 ? `<div class="seg" role="tablist">${list.map(([id, x]) => `<a role="tab" aria-selected="${id === k}" class="${id === k ? 'on' : ''}" href="#parking/${id}">${esc(x.title)}</a>`).join('')}</div>` : ''}
    <p class="lede">החץ השמאלי מקדם שלב, הימני מחזיר. אפשר גם להחליק על האיור. הרכב הכחול הוא אתה, העקבות מראים את הדרך שעשית.</p>
    <section class="panel pk-host" id="pk"></section>
    <h2>כללי אצבע</h2>
    <ol class="thumbs">${M.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ol>
    <h2>יציאה מהחנייה</h2>
    <ol class="steps-plain">${M.exit.map(r => `<li>${esc(r)}</li>`).join('')}</ol>
    <h2>טעויות שמכשילות בטסט</h2>
    <ul class="mistakes">${M.mistakes.map(r => `<li>${ic('triangle-alert')}<span>${esc(r)}</span></li>`).join('')}</ul>
    <h2>סרטוני הדגמה</h2>
    <p class="hint">הסרטונים נפתחים כאן, בנגן של יוטיוב. ${vids.some(v => v.lang === 'he') ? 'הסרטונים הראשונים באנגלית; המסומנים "עברית" – בעברית.' : 'כל הסרטונים באנגלית. התנועות זהות, רק לזכור שבחלק מהמדינות נוסעים בצד שמאל.'}</p>
    <div class="vids">${vids.map(v => `<button class="vcard" type="button" data-vid="${esc(v.id)}" data-title="${esc(v.title)}">
      <span class="thumb"><img src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="play">${ic('play')}</span></span>
      <span class="vt"><b>${esc(v.title)}</b><span class="lang ${v.lang}">${v.lang === 'he' ? 'עברית' : 'אנגלית'}</span></span></button>`).join('')}</div>
    <p class="note">המדריך הוא עזר להבנה ולזיכרון, לא תחליף לשיעור. בטסט קובעת ההנחיה של הבוחן, והמורה שלך יודע מה מתאים לרכב שלך.</p>`);
  m.querySelectorAll('.vcard img').forEach(img => img.onerror = () => img.closest('.thumb').classList.add('noimg'));
  renderManeuver(m.querySelector('#pk'), k);
}
function openVideo(id, title) {
  if (!/^[\w-]{6,20}$/.test(id)) return;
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
  if (!sc) {
    const best = {}; state.hz.forEach(h => best[h.id] = Math.max(best[h.id] ?? 0, h.score));
    view(`<a href="#tools" class="back">${ic('chevron-right')} כלים</a><h1>תפיסת סיכונים</h1>
      <p class="lede">המיומנות שהכי מנבאת תאונות היא לזהות סכנה <b>לפני</b> שהיא מתממשת. בכל תרחיש לחץ על "זיהיתי סכנה" ברגע שאתה רואה רמז שמשהו עומד לקרות. מוקדם יותר = יותר נקודות. לחיצות סרק בלי רמז נחשבות ניחוש.</p>
      <div class="rows">${SCENARIOS.map((s, i) => `<a class="rowi" href="#hazard/${s.id}">${sg(best[s.id] >= 4 ? 'green' : 'tri', best[s.id] >= 4 ? 'check' : 'siren')}<span class="t"><b>${i + 1}. ${esc(s.title)}</b><small>${best[s.id] != null ? `הכי טוב: ${nn(best[s.id])}/5` : 'עוד לא ניסית'}</small></span>${ic('chevron-left')}</a>`).join('')}</div>
      <p class="note">התרחישים הם הדמיה במבט-על, לא מבחן רשמי. המטרה: לאמן את העין לחפש רמזים – כדור, פנסי בלימה, גלגלים שפונים, דלת שנפתחת.</p>`);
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
        <section class="block"><h3>${ic('eye')} מה היה צריך לראות</h3>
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
  truck: ['בדיקת רכב לפני נסיעה: צמיגים, אורות, לחץ אוויר', 'כוונון מראות ומושב, חגורה', 'יציאה מהשפה ושילוב בתנועה', 'מבט במראות כל 5‎–‎8 שניות', 'פנייה ימינה רחבה (סטייה לאחור)', 'פנייה שמאלה בצומת', 'נתיב ימני בצומת (מעל 10,000 ק"ג)', 'כיכר עם רכב ארוך', 'רווח של 4 שניות לפחות', 'התחלת נסיעה בעלייה', 'ירידה עם בלמנוע ומאט', 'נסיעה לאחור בקו ישר', 'כניסה לאחור לרמפה / מפרץ', 'עצירה ליד שפה וחנייה'],
  bus: ['בדיקת רכב לפני נסיעה', 'כוונון מראות', 'עצירה בתחנה ויציאה ממנה', 'פנייה ימינה רחבה', 'כיכר עם רכב ארוך', 'רווח של 4 שניות לפחות', 'נסיעה חלקה (נוסעים עומדים)', 'נסיעה לאחור בקו ישר', 'כניסה לאחור למפרץ'],
  car: ['כוונון מושב, מראות וחגורה', 'יציאה מהשפה ושילוב בתנועה', 'מבט במראות ושטח מת', 'פנייה ימינה ושמאלה', 'כיכר', 'זכות קדימה בצומת', 'רווח של 3 שניות לפחות', 'התחלת נסיעה בעלייה', 'עקיפה בטוחה', 'חנייה במקביל', 'חנייה בניצב', 'פרסה / סיבוב בשלוש תנועות'],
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
  const m = view(`<a href="#tools" class="back">${ic('chevron-right')} כלים</a><h1>יומן שיעורי נהיגה</h1>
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
    <p class="note">היומן נשמר במכשיר בלבד ונכלל בקובץ הגיבוי. מינימום השיעורים לפי משרד התחבורה; ייתכנו שינויים – המורה ומשרד הרישוי קובעים.</p>`);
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

// ---------------------------------------------------------------- יום המבחן
const EXAM_CHECK = ['תעודה מזהה בתוקף (תעודת זהות / רישיון / דרכון)', 'שעה ומקום של התור – בדקתי במסרון', 'יוצא עם 15 דקות מרווח', 'משקפיים / עדשות, אם צריך', 'אכלתי ושתיתי משהו קל', 'טלפון על שקט'];
function examday() {
  state.plan = state.plan || {}; const ck = state.plan.check ||= {};
  const dl = daysLeft(), P = pool(), pp = passProbability(P).pass || 0, ex = myExams().slice(-3);
  const m = view(`<a href="#tools" class="back">${ic('chevron-right')} כלים</a><h1>יום המבחן</h1>
    <section class="panel countdown">${dl == null ? `<p>עוד לא קבעת תאריך מבחן.</p><a class="btn sm" href="#plan">${ic('calendar-days')} קביעת תאריך</a>`
      : dl < 0 ? `<p><b>תאריך המבחן שקבעת כבר עבר.</b> נקבע מועד חדש?</p><a class="btn sm" href="#plan">${ic('calendar-days')} עדכון תאריך</a>`
      : `<div class="cd">${dl === 0 ? `<span><b>המבחן היום.</b> בהצלחה!</span>` : `<b class="num">${dl}</b><span>${dl === 1 ? 'יום למבחן' : 'ימים למבחן'}</span>`}</div>
      <p class="hint">סיכוי לעבור לפי מה שתרגלת: <b class="num">${pct(pp)}</b>. ${ex.length ? `${ex.length === 1 ? 'המבחן האחרון' : `${ex.length} המבחנים האחרונים`}: <bdi>${ex.map(e => nn(e.s)).join(', ')}</bdi>.` : 'עוד לא עשית מבחן מלא.'}</p>`}</section>

    <h2>מה לוקחים</h2>
    <div class="checks">${EXAM_CHECK.map((t, i) => `<label class="chk"><input type="checkbox" data-i="${i}" ${ck[i] ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>

    <h2>הערב שלפני</h2>
    <a class="plate" href="#eve">${ic('moon')}<span><b>מצב "ערב לפני"</b><small>לחיצה אחת: מבחן מלא, חזרה על הטעויות שלו בלבד, ולישון</small></span>${state.plan.eve && dayKey(state.plan.eve.t) === dayKey(Date.now()) ? `<span class="count num">${ic('check')}</span>` : ''}</a>
    <p class="hint">או שלב אחר שלב:</p>
    <ol class="steps-plain">
      <li>מבחן אחד מלא, לא יותר. <a href="#exam">למבחן</a></li>
      <li>חזרה על הטעויות מהמבחן בלבד, בלי חומר חדש. <a href="#lab">לטעויות שלי</a></li>
      <li>מעבר מהיר על מפת המספרים. <a href="#numbers">למפה</a></li>
      <li>לישון בזמן. השינה היא חלק מהלמידה: בה הזיכרון מתקבע.</li></ol>

    <h2>לפני שנכנסים: דקה של נשימה</h2>
    <section class="panel breath">
      <div class="br-circle" id="br" aria-hidden="true"><span id="brt">מוכן</span></div>
      <p class="hint">נשימת קופסה: 4 שניות שאיפה, 4 עצירה, 4 נשיפה, 4 עצירה. מורידה דופק ומחזירה ריכוז. 4 סבבים מספיקים.</p>
      <button class="btn wide ghost" id="brgo">${ic('wind')} להתחיל נשימה</button></section>

    <h2>בתוך המבחן</h2>
    <div class="rows">
      <div class="rowi">${sg('circle', 'eye')}<span class="t"><b>הפועל והנסיבות קודם</b><small>רשאי / חייב / אסור, משקל, סוג דרך ושעה. רק אז התשובות.</small></span></div>
      <div class="rowi">${sg('circle', 'flag')}<span class="t"><b>שאלה תקועה? סמן ודלג</b><small>40 דקות ל-30 שאלות: יותר מדקה לשאלה. חוזרים לסומנות בסוף.</small></span></div>
      <div class="rowi">${sg('circle', 'refresh-cw')}<span class="t"><b>אל תחליף תשובה בלי סיבה</b><small>שינוי רק כשמצאת פרט שפספסת, לא בגלל תחושה.</small></span></div>
      <div class="rowi">${sg('circle', 'volume-2')}<span class="t"><b>אפשר לבקש הקראה</b><small>במבחן הממוחשב יש שמע. מי שזקוק לכך יכול לבקש מבחן בעל-פה עם אישור מתאים.</small></span></div>
    </div>
    <a class="plate" href="#practice" style="margin-top:20px">${ic('play')}<span><b>חימום של 15 שאלות</b><small>בבוקר המבחן: חזרות על מה שכבר יודעים, לביטחון</small></span></a>`);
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
      const [cls, t] = ph[n % 4]; m.querySelector('#br').className = 'br-circle ' + cls; m.querySelector('#brt').textContent = t; navigator.vibrate?.(20);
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
    <p class="lede">שלושה שלבים ברצף, בלי חומר חדש. הכול כאן, בלי לחפש בין מסכים.</p>
    <ol class="eve-steps">
      <li class="cur">${sg('green', 'flag')}<span><b>מבחן אחד מלא</b><small>30 שאלות, 40 דקות, כמו מחר</small></span></li>
      <li>${sg('amber', 'target')}<span><b>חזרה על הטעויות של המבחן הזה בלבד</b><small>עם הסבר מלא לכל טעות</small></span></li>
      <li>${sg('circle', 'moon')}<span><b>לישון</b><small>בשינה הזיכרון מתקבע</small></span></li></ol>
    ${ttsSupported() ? `<section class="panel"><label class="tog"><span><b>מבחן בשמע</b><small>כל שאלה וארבע האפשרויות מוקראות אוטומטית</small></span><input type="checkbox" class="switch" id="aud"></label></section>` : ''}
    <button class="plate green" id="go" type="button">${ic('flag')}<span><b>להתחיל: מבחן מלא</b><small>השעון מתחיל ברגע הלחיצה · כ-50 דקות בסך הכול</small></span></button>
    ${last ? `<p class="hint">בפעם הקודמת (${new Date(last.t).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}): <bdi>${nn(last.s)}/30</bdi> במבחן, ${last.wrong ? `<bdi>${nn(last.fixed)}/${nn(last.wrong)}</bdi> טעויות תוקנו בחזרה` : 'בלי טעויות'}.</p>` : ''}`);
  m.querySelector('#go').onclick = () => {
    const audio = !!m.querySelector('#aud')?.checked;
    if (audio && !hasHebrewVoice()) toast('לא נמצא קול עברי במכשיר. ההקראה עלולה לא להישמע; הטקסט מוצג על המסך. הוראות התקנה במסך המבחן.', 'warn', 5000);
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
  const head = s >= 28 ? 'אתה מוכן.' : s >= 26 ? 'עברת.' : 'המבחן הערב הוא תרגול, לא תחזית.';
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
  if (!x) { view(`<a href="#tools" class="back">${ic('chevron-right')} כלים</a><h1>בדיקה לפני נסיעה</h1><p class="lede">הסיבוב המודרך זמין לרכב פרטי, למשאית ולאוטובוס.</p>`); return; }
  const { v, P, secs } = x, all = secs.flatMap(s => s.items);
  const secDone = s => s.items.every(it => P.done[it.id]);
  const n = all.filter(it => P.done[it.id]).length, cur = secs.find(s => !secDone(s))?.id;
  const name = v === 'car' ? 'הרכב' : v === 'bus' ? 'האוטובוס' : 'המשאית';
  const m = view(`<a href="#tools" class="back">${ic('chevron-right')} כלים</a><h1>בדיקת ${name} לפני נסיעה</h1>
    <p class="lede">סיבוב קבוע סביב ${name}, באותו סדר בכל פעם, כך ששום דבר לא נשכח. לכל בדיקה: מה מסתכלים, ולמה זה חשוב.</p>
    <section class="panel pt-head">
      ${walkSVG(v, secs, secDone, cur)}
      <div class="pt-sum"><div class="goal"><span class="num"><b>${n}</b>/${all.length}</span><span class="meter green"><i style="width:${pct(n / all.length)}"></i></span></div>
        <p class="hint">${n === all.length ? 'הבדיקה הושלמה. נסיעה טובה.' : cur ? `התחנה הבאה: ${esc(secs.find(s => s.id === cur).title)}` : ''}</p>
        ${v !== 'car' ? `<label class="tog"><span><b>לרכב יש בלמי אוויר</b><small>מוסיף את בדיקת בניית הלחץ</small></span><input type="checkbox" class="switch" id="air" ${P.air ? 'checked' : ''}></label>` : ''}</div>
    </section>
    ${secs.map((s, i) => `<section class="pt-sec ${secDone(s) ? 'done' : ''}" id="pt-${s.id}" aria-labelledby="pth-${s.id}">
      <h2 id="pth-${s.id}"><span class="pt-n num" aria-hidden="true">${secDone(s) ? ic('check') : i + 1}</span>${esc(s.title)}<small class="mute num"><bdi>${s.items.filter(it => P.done[it.id]).length}/${s.items.length}</bdi></small></h2>
      <div class="checks">${s.items.map(it => `<label class="chk pt"><input type="checkbox" data-id="${it.id}" ${P.done[it.id] ? 'checked' : ''}><span><b>${esc(it.t)}</b><span class="what">${esc(it.d)}</span><small class="why">${ic('lightbulb')}${esc(it.why)}</small></span></label>`).join('')}</div></section>`).join('')}
    <div class="duo"><button class="btn ghost" id="ptreset" type="button">${ic('rotate-ccw')} איפוס לבדיקה חדשה</button><a class="btn ghost" href="#journal">${ic('notebook-pen')} יומן שיעורים</a></div>
    <p class="note">הרשימה היא עזר כללי לסדר הבדיקה ולהבנתה, לא תחליף להוראות היצרן, להנחיית המורה או לבדיקה של איש מקצוע. ערכי לחץ ומפלסים – לפי הסימון ברכב ובמדריך שלו.</p>`);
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
  const log = state.log.filter(e => ids.has(e.id));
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
  const topics = Object.keys(TOPICS).filter(t => P.some(q => q.t === t)).map(t => { const qs = P.filter(q => q.t === t); return { t, ms: masteryOf(qs), n: qs.length }; });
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
  const m = view(`<h1>הפרופיל שלי</h1>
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
      <div class="tile"><b class="num">${S.mastered}</b><small>שאלות שנשלטו</small></div>
      <div class="tile"><b class="num">${S.seen}/${S.P.length}</b><small>כיסוי המאגר</small></div>
      <div class="tile"><b class="num">${S.minutes}</b><small>דקות לימוד</small></div>
      <div class="tile"><b class="num">${S.days}</b><small>ימי לימוד</small></div>
      <div class="tile"><b class="num">${S.calib == null ? '—' : pct(S.calib)}</b><small>כש"בטוח" – צודק</small></div>
    </div>

    <h2>ימי לימוד</h2>
    <section class="panel">${heatmap(S.heat)}<div class="legend"><span>פחות</span>${[0, 1, 2, 3, 4].map(i => `<i class="h${i}"></i>`).join('')}<span>יותר</span></div></section>

    <h2>קצב ודיוק לפי שבוע</h2>
    <section class="panel">${S.weeks.some(w => w.n) ? weekChart(S.weeks) : '<p class="hint">אין עדיין נתונים.</p>'}<p class="hint">גובה העמודה = כמות שאלות. הצבע: ירוק 87% ומעלה (קצב של מבחן עובר), צהוב 70‎–‎86%, אדום מתחת.</p></section>

    <h2>מבחנים</h2>
    <section class="panel">${examChart(S.exams)}</section>

    <h2>מחוץ למאגר</h2>
    <div class="tiles">
      <a class="tile" href="#hazard"><b class="num">${S.hz == null ? '—' : S.hz.toFixed(1) + '/5'}</b><small>תפיסת סיכונים${S.hzN ? ` (${S.hzN} ניסיונות)` : ''}</small></a>
      <a class="tile" href="#journal"><b class="num">${S.lessons}${S.lessonMin ? '/' + S.lessonMin : ''}</b><small>שיעורי נהיגה</small></a>
    </div>

    ${S.concepts.length ? `<h2>שליטה לפי כלל</h2><div class="rows cl">${S.concepts.slice(0, 6).concat(S.concepts.length > 6 ? S.concepts.slice(-4) : []).filter((c, i, a) => a.indexOf(c) === i).map(c => `<a class="rowi" href="#concept/${c.k}">${topicSg(C[c.k].topic)}<span class="t"><b>${esc(C[c.k].title)}</b><span class="meter ${c.acc >= 0.8 ? 'green' : ''}"><i style="width:${pct(c.acc)}"></i></span></span><span class="end">${pct(c.acc)}</span></a>`).join('')}</div><p class="hint">דיוק לכלל, מכלל הניסיונות (לפחות 3). למעלה החזקים, למטה מה שכדאי לחזק.</p>` : ''}

    <h2>שליטה לפי נושא</h2>
    <div class="rows">${S.topics.map(x => `<div class="rowi">${topicSg(x.t)}<span class="t"><b>${TOPICS[x.t].title}</b><span class="meter"><i style="width:${pct(x.ms)}"></i></span></span><span class="end">${pct(x.ms)}</span></div>`).join('')}</div>

    <a class="plate green" href="#share" style="margin-top:22px">${ic('trophy')}<span><b>כרטיס ההתקדמות שלי</b><small>תמונה מעוצבת לשיתוף עם המשפחה</small></span></a>
    <div class="duo"><a class="btn ghost" href="#settings">${ic('settings')} הגדרות</a><a class="btn ghost" href="#lab">${ic('microscope')} פרופיל החשיבה</a></div>`);
  m.querySelector('#pname').addEventListener('change', e => { const v = e.target.value.trim().slice(0, 24); if (v === (pr.name || '')) return; pr.name = v; save(); toast('השם נשמר.'); });
  m.querySelector('#goal').addEventListener('change', e => { pr.goal = nn(e.target.value) || 30; save(); me(); });
  m.querySelector('#tsize').addEventListener('change', e => { pr.scale = e.target.value; save(); applyScale(); });
}
// רק הגדלים שבתפריט (ערך משובש מגיבוי לא יכול להגדיל את הטקסט עד מסך ריק)
function applyScale() { const v = +state.profile?.scale; document.documentElement.style.fontSize = ([1, 1.12, 1.25].includes(v) ? v * 100 : 100) + '%'; }

// ---------------------------------------------------------------- כרטיס התקדמות לשיתוף
function share() {
  const S = stats(), L = lic(), name = state.profile?.name || '';
  // "כללים חזקים" = כללים עם דיוק 80%+; בלעדיהם – הנושאים שהכי התקדמו בהם. לא לבלבל עם "שאלות שנשלטו" (יציבות בחזרה המרווחת)
  const strong = S.strong.length ? S.strong.map(x => C[x.k].title) : S.topics.filter(t => t.ms > 0).sort((a, b) => b.ms - a.ms).slice(0, 2).map(t => TOPICS[t.t].title);
  const strongTitle = S.strong.length ? 'כללים חזקים' : strong.length ? 'הנושאים שהכי התקדמו' : 'הדרך התחילה';
  const growing = S.growing.map(x => C[x.k].title);
  const bestExam = S.exams.length ? Math.max(...S.exams.map(e => e.s)) : null;
  const data = { name, lic: L.name, strong, strongTitle, growing, bestExam, answered: S.answered, acc: S.acc, mastered: S.mastered, streak: Math.max(S.streak, S.best), seen: S.seen, total: S.P.length, group: L.group, days28: S.heat.slice(-28), activeDays: S.days, lessons: S.lessons, lessonMin: S.lessonMin, hz: S.hz };
  const m = view(`<a href="#me" class="back">${ic('chevron-right')} הפרופיל שלי</a><h1>כרטיס ההתקדמות</h1>
    <p class="lede">תמונה מוכנה לשיתוף. מציגה את מה שכבר כבשת, ואת מה שבתהליך חיזוק – בלי ציונים מביכים.</p>
    ${!name ? `<p class="hint">טיפ: הוסף שם בפרופיל כדי שיופיע בכרטיס.</p>` : ''}
    <div class="sharewrap"><canvas id="card" width="1080" height="1350" aria-label="כרטיס התקדמות"></canvas></div>
    <div class="duo"><button class="btn" id="sh">${ic('download')} שיתוף / שמירה</button><a class="btn ghost" href="#me">חזרה</a></div>
    <p class="hint">הכרטיס נוצר במכשיר שלך. שום מידע לא נשלח לשרת.</p>`);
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
  const vs = 54, vx = Math.max(40 + 12 + vs / 2, Math.min(W - 40 - 12 - vs / 2, W - 80 - p * (W - 160)));
  const v2 = await svgImg(GROUP_IC[d.group] || 'car-front', '#ffffff', vs, 2.2);
  if (v2) { x.save(); x.translate(vx + vs / 2, ry + 3); x.scale(-1, 1); x.drawImage(v2, 0, 0); x.restore(); }
  // ארבעה נתונים
  // מסגור מחזק: דיוק מוצג רק כשהוא כבר הישג (60%+); אחרת – מספר השאלות שתרגל
  const tiles = [[String(d.answered), 'שאלות שענה'], d.acc >= 0.6 ? [Math.round(d.acc * 100) + '%', 'דיוק'] : [String(d.seen), 'שאלות שונות שתרגל'], [String(d.mastered), 'שאלות שנשלטו'], [d.bestExam != null ? `${d.bestExam}/30` : String(d.streak), d.bestExam != null ? 'מבחן הכי טוב' : 'ימי לימוד ברצף']];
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

// ---------------------------------------------------------------- תובנה מובילה לבית
function topInsight() {
  const B = analyzeBehavior(state.beh);
  const x = B.ready && B.insights.find(i => !i.good);
  if (!x) return '';
  return `<a class="panel tint-amber" href="#lab" style="display:flex;gap:12px;align-items:center">${sg('amber', x.icon)}<span><b>${esc(x.title)}</b><br><small>${esc(x.evidence)}</small></span></a>`;
}

// ---------------------------------------------------------------- מילון מונחים
function glossary() {
  const terms = Object.entries(GLOSSARY).sort((a, b) => a[0].localeCompare(b[0], 'he'));
  const m = view(`<a href="#learn" class="back">${ic('chevron-right')} הבנה</a><h1>מילון מונחים</h1>
    <p class="lede">כל מונח, ראשי תיבות ויחידת מידה שמופיעים בהסברים – בשפה פשוטה. בכל מקום באפליקציה, מילה עם קו מנוקד נפתחת בלחיצה.</p>
    <input type="search" id="gq" placeholder="חיפוש מונח…" aria-label="חיפוש מונח" class="search">
    <div class="rows" id="gl">${terms.map(([t, [d, ex]]) => `<div class="gl-row" data-t="${esc(t)}"><b>${esc(t)}</b><p>${esc(d)}</p>${ex ? `<p class="hint">${esc(ex)}</p>` : ''}</div>`).join('')}</div>`);
  m.querySelector('#gq').addEventListener('input', e => { const v = e.target.value.trim(); m.querySelectorAll('.gl-row').forEach(r => r.hidden = v && !r.dataset.t.includes(v) && !r.textContent.includes(v)); });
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
}

// ---------------------------------------------------------------- boot
(async function boot() {
  app.innerHTML = `<div class="loading">${ic('route')}<p>טוען את המאגר…</p></div>`;
  try {
    const r = await fetch('data/questions.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    Q = await r.json();
  } catch {
    app.innerHTML = `<main><h1>המאגר לא נטען</h1><p class="lede">אין חיבור לרשת, והמאגר עוד לא נשמר במכשיר. התחבר לרשת ונסה שוב. אחרי טעינה ראשונה האפליקציה עובדת גם בלי רשת.</p><button class="btn" id="retry" type="button">נסה שוב</button></main>`;
    app.querySelector('#retry').addEventListener('click', () => location.reload());
    return;
  }
  applyScale();
  window.addEventListener('hashchange', () => {
    // מבחן פעיל: "חזרה" או קישור חיצוני דורשים אישור; ביטול מחזיר את הכתובת בלי לנתב מחדש
    if (navGuard && location.hash !== navGuard.hash) {
      if (!navGuard.ask()) { history.pushState(null, '', location.pathname + location.search + navGuard.hash); return; }
      navGuard = null;
    }
    document.querySelector('.pop')?.remove(); route();
  });
  addEventListener('teoria:storage-full', () => toast('האחסון במכשיר מלא, וחלק מההתקדמות לא נשמר. ייצא גיבוי בהגדרות ופנה מקום בדפדפן.', 'warn', 0));
  addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelector('.pop')?.remove(); });
  // קישור לאותו hash (למשל "סשן נוסף" כשכבר ב-#practice) לא מפעיל hashchange – מנתבים ידנית
  document.addEventListener('click', e => {
    if (e.target.closest?.('[data-about]')) { about(); return; }
    const vid = e.target.closest?.('[data-vid]');
    if (vid) { e.preventDefault(); openVideo(vid.dataset.vid, vid.dataset.title); return; }
    const term = e.target.closest?.('.term');
    if (term) { e.preventDefault(); e.stopPropagation(); termPopover(term); return; }
    if (!e.target.closest?.('.pop') || e.target.closest?.('.pop button')) document.querySelector('.pop')?.remove();
    const a = e.target.closest?.('a[href^="#"]');
    if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
  });
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => { if (notifState() === 'granted') registerPeriodic(); }).catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
})();
