// שני מסלולים נוספים, ליד מפת הלמידה ומפת המבחנים:
//   #examtrack[/id] – מסלול תרגול מבחנים: "חדר כושר" של סוגי מבחן ממוקדים. כל תחנה = runExam עם מאגר/אורך/זמן משלה.
//                     התוצאות נשמרות ב-state.tracks.ex[רישיון][תחנה]; לא נרשמות ב-state.exams (רק המבחן המלא 30/40 נרשם שם).
//   #enrich[/id]    – מסלול העשרה: כרטיסים קצרים, מחשבונים, בדיקה עצמית וסימון "סיימתי". התוכן ב-js/enrich.js.
// המודול לא מייבא את app.js (מניעת תלות מעגלית): app.js קורא ל-mountTracks(ctx) עם העזרים שהוא חושף.
import { state, save, retrievability, loadExamDraft } from './store.js';
import { TOPICS } from './knowledge.js';
import { ic } from './icons.js';
import { sfx } from './fx.js';
import { annotate } from './deep.js';
import { sayBtn } from './say.js';
import { ENRICH, CALC, CALCS, SVG, enrichOrder } from './enrich.js';

let X = null; // { routes, TAB_OF, view, how, runExam, buildExam, pool, deltaPool, lic, myExams, drawRoad, resumePlate, resumeExam, sg, topicSg, esc, plural, pct, shuffle, rstFoot }
export function mountTracks(ctx) {
  X = ctx;
  Object.assign(ctx.routes, { examtrack, enrich });
  Object.assign(ctx.TAB_OF, { examtrack: 'exammap' });
}
const WAVE = [0, 1, 2, 1];
const tracks = () => { if (!state.tracks || typeof state.tracks !== 'object') state.tracks = { ex: {}, en: {} }; state.tracks.ex ||= {}; state.tracks.en ||= {}; return state.tracks; };

// ================================================================ מסלול תרגול מבחנים
const SPQ = 80;                                   // 40 דקות ל-30 שאלות = 80 שניות לשאלה
const needOf = n => Math.ceil(n * 26 / 30);       // אותו יחס מעבר כמו במבחן האמיתי (26/30)
const minOf = n => Math.max(1, Math.round(n * SPQ / 60));
const GROUP_IC = { ebike: 'bike', moto: 'motorbike', car: 'car-front', truck: 'truck', bus: 'bus', tractor: 'tractor' };
const hasNum = q => /\d/.test(q.a[q.c]);

// הגדרות התחנות לרישיון הנוכחי. src() = המאגר, pick(src, n) = בחירת השאלות (ברירת מחדל: אקראי)
function defs() {
  const P = X.pool(), L = X.lic(), it = id => state.items[id];
  const D = [];
  const sec = (key, title) => D.push({ sec: key, title });
  sec('topic', 'מבחני נושא');
  for (const t of Object.keys(TOPICS)) {
    const qs = P.filter(q => q.t === t);
    if (qs.length >= 15) D.push({ id: 't-' + t, topic: t, t: `מבחן נושא: ${TOPICS[t].title}`, d: `רק שאלות ${TOPICS[t].title}`, n: 15, src: () => qs });
  }
  sec('focus', 'מבחנים ממוקדים');
  const dP = X.deltaPool();
  if (dP.length >= 10) D.push({ id: 'delta', shape: 'square', icon: GROUP_IC[L.group] || 'target', t: `מבחן ייחודי ל${L.name}`, d: `רק שאלות שאין במאגר של רכב פרטי (${dP.length} במאגר)`, n: 15, src: () => dP });
  const nP = P.filter(hasNum);
  if (nP.length >= 15) D.push({ id: 'nums', shape: 'square', icon: 'hash', t: 'שאלות מספרים', d: 'תשובות עם מספר: מרחקים, משקלים, זמנים וגילים', n: 15, src: () => nP });
  const iP = P.filter(q => q.img);
  if (iP.length >= 15) D.push({ id: 'img', shape: 'tri', icon: 'signpost', t: 'שאלות תמונה ותמרורים', d: 'רק שאלות עם תמונה', n: 15, src: () => iP });
  const seen = P.filter(q => it(q.id)?.seen);
  D.push({ id: 'hard', shape: 'oct', icon: 'flame', t: 'השאלות הקשות שלך', d: 'הכי נשכחות בזיכרון והכי הרבה טעויות', n: 15, src: () => seen,
    lock: seen.length < 15 ? `נפתח אחרי 15 שאלות שענית עליהן (כרגע ${seen.length}).` : '',
    // ציון נמוך = קשה: שליפה צפויה (FSRS) נמוכה ושיעור טעויות גבוה
    pick: (src, n) => { const now = Date.now(); return X.shuffle(src.map(q => { const x = it(q.id); return [retrievability(q.id, now) * 0.5 + (1 - x.bad / Math.max(1, x.seen)) * 0.5 + Math.random() * 0.05, q]; }).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1])); } });
  const bad = P.filter(q => it(q.id)?.bad > 0);
  D.push({ id: 'mist', shape: 'amber', icon: 'target', t: 'רק טעויות', d: 'שאלות שטעית בהן אי פעם, בתנאי מבחן', n: 15, src: () => bad,
    lock: bad.length < 5 ? `נפתח אחרי 5 שאלות שטעית בהן (כרגע ${bad.length}).` : '',
    pick: (src, n) => { const now = Date.now(); return X.shuffle(src.slice().sort((a, b) => retrievability(a.id, now) - retrievability(b.id, now)).slice(0, n)); } });
  D.push({ id: 'speed', shape: 'circle', icon: 'zap', t: 'סבב מהיר', d: 'החלטה מהירה בלי להתעכב', n: 10, min: 5, src: () => P });
  sec('full', 'מבחנים מלאים');
  D.push({ id: 'mock', shape: 'oct', icon: 'flag', t: 'מבחן מלא בתנאי אמת', d: 'עוברים ב-26. נספר בסיכוי לעבור', n: 30, min: 40, mock: true, src: () => P });
  if (P.length >= 60) D.push({ id: 'marathon', shape: 'green', icon: 'trophy', t: 'מרתון: שני מבחנים ברצף', d: 'בלי הפסקה: סיבולת וריכוז', n: 60, min: 80, src: () => P,
    pick: src => { const a = X.buildExam(src), ids = new Set(a.map(q => q.id)), rest = src.filter(q => !ids.has(q.id)); return a.concat(X.buildExam(rest.length >= 30 ? rest : src)); } });
  return D;
}
const stDefs = () => defs().filter(d => d.id);
const exRec = id => tracks().ex[state.license]?.[id] || null;
// מבחן מלא: מהיסטוריית המבחנים האמיתיים
function mockRec() {
  const ex = X.myExams(); if (!ex.length) return null;
  const b = Math.max(...ex.map(e => e.s)), last = ex[ex.length - 1];
  return { s: last.s, n: 30, a: ex.length, bp: Math.round(100 * b / 30), ok: b >= 26 ? 1 : undefined, t: last.t };
}
const recOf = d => d.mock ? mockRec() : exRec(d.id);
function saveEx(id, s, n) {
  const T = tracks(), L = state.license, R = (T.ex[L] ||= {}), p = R[id];
  R[id] = { s, n, t: Date.now(), a: (p?.a || 0) + 1, bp: Math.max(p?.bp || 0, Math.round(100 * s / n)), ...(p?.ok || s >= needOf(n) ? { ok: 1 } : {}) };
}
// אפשרויות runExam לתחנה (גם בהמשך מבחן שנשמר: app.js קורא לזה מ-resumeExam)
export function trackExamOpts(id, n) {
  const d = X ? stDefs().find(x => x.id === id) : null, label = d?.t || 'תרגול מבחן';
  return { kind: 'trk', cp: id, minutes: d?.min || minOf(n), back: `#examtrack/${id}`,
    review: { need: needOf(n), label, okText: 'עברת את היעד בתחנה הזו.', failText: 'תרגל את הטעויות ונסה שוב.', backHref: `#examtrack/${id}`, backLabel: 'למסלול המבחנים' },
    onResult: (s, total) => saveEx(id, s, total) };
}
function startEx(d) {
  const src = d.src(), n = Math.min(d.n, src.length);
  if (!n) return;
  const qs = d.pick ? d.pick(src, n) : X.shuffle(src).slice(0, n);
  X.runExam(qs, trackExamOpts(d.id, qs.length));
}
const resTxt = r => r ? `שיא ${r.bp}% · ${X.plural(r.a, 'ניסיון אחד', 'ניסיונות')}` : '';
const nodeMark = (d, r) => r?.ok ? X.sg('green', 'check', 'jr-n') : d.lock ? X.sg('square', 'lock', 'jr-n tr-locked') : d.topic ? X.topicSg(d.topic, 'jr-n') : X.sg(d.shape, d.icon, 'jr-n');

function examtrack(arg) {
  if (arg) return exStation(arg);
  const all = defs(), sts = all.filter(d => d.id), draft = loadExamDraft();
  const passed = sts.filter(d => recOf(d)?.ok).length, tries = sts.reduce((s, d) => s + (recOf(d)?.a || 0), 0);
  let k = 0, curSet = false;
  const node = d => {
    const r = recOf(d), cls = r?.ok ? 'done' : d.lock ? 'later' : !r && !curSet ? (curSet = true, 'cur') : 'next';
    const mins = d.min || minOf(d.n);
    return `<a class="jr-st ${cls}" href="#examtrack/${d.id}" style="--o:${WAVE[k++ % 4]}">${nodeMark(d, r)}<span class="jr-lbl">${cls === 'cur' ? '<em>מומלץ עכשיו</em>' : ''}<b>${X.esc(d.t)}</b><small>${d.lock ? X.esc(d.lock) : `${d.n} שאלות · ${mins} דק' · ${X.esc(d.d)}`}</small>${r ? `<small class="jr-res">${resTxt(r)}${r.ok ? ' · עבר' : ''}</small>` : ''}</span></a>`;
  };
  // סקציות: כותרת + התחנות שאחריה
  const secs = []; for (const x of all) { if (x.sec) secs.push({ ...x, items: [] }); else secs[secs.length - 1].items.push(x); }
  const road = secs.filter(s => s.items.length).map(s => `<section class="jr-week" aria-label="${X.esc(s.title)}"><h2 class="jr-wk"><span>${X.esc(s.title)}</span></h2>${s.items.map(node).join('')}</section>`).join('');
  const m = X.view(`<a href="#exammap" class="back">${ic('chevron-right')} מבחנים</a>
    <h1>מבחני תרגול</h1><p class="sub">בוחרים סוג מבחן ומתאמנים. השיא נשמר.</p>
    <section class="panel"><div class="stat3"><div><b class="num"><bdi>${passed}/${sts.length}</bdi></b><small>תחנות שעברת</small></div><div><b class="num">${tries}</b><small>מבחנים בתרגול</small></div><div><b class="num">${X.myExams().length}</b><small>מבחנים מלאים</small></div></div></section>
    ${draft ? X.resumePlate(draft) : ''}
    <div class="jr-map jr-exams" id="trmap"><svg class="jr-svg" aria-hidden="true"></svg>${road}</div>
    ${X.how('<p>בוחרים תחנה ועונים כמו במבחן: עם שעון, ובלי לראות אם צדקת עד ההגשה. אחר כך רואים הסבר לכל טעות. היעד: 26 מתוך 30 (או אותו יחס).</p><p>רק "מבחן מלא בתנאי אמת" נספר בסיכוי לעבור ובמבחנים ברצף. השאר הם תרגול: התשובות נכנסות לחזרות, והציון נשמר רק כאן.</p>')}`);
  X.drawRoad(m.querySelector('#trmap'));
  m.querySelector('#resume')?.addEventListener('click', () => X.resumeExam());
}

function exStation(id) {
  const d = stDefs().find(x => x.id === id);
  if (!d) return examtrack();
  const r = recOf(d), src = d.src(), n = Math.min(d.n, src.length), mins = d.min || minOf(n), draft = loadExamDraft();
  const sign = d.topic ? X.topicSg(d.topic, 'lg') : X.sg(d.shape, d.icon, 'lg');
  const m = X.view(`<a href="#examtrack" class="back">${ic('chevron-right')} מבחני תרגול</a>
    <div class="tr-head">${sign}<h1>${X.esc(d.t)}</h1></div>
    <p class="sub">${X.esc(d.d)}.</p>
    <section class="panel"><div class="stat3"><div><b class="num">${n}</b><small>שאלות</small></div><div><b class="num">${mins}</b><small>דקות</small></div><div><b class="num">${needOf(n)}</b><small>יעד נכונות</small></div></div></section>
    ${r ? `<section class="panel"><div class="stat3"><div><b class="num"><bdi>${r.s}/${r.n}</bdi></b><small>בפעם האחרונה</small></div><div><b class="num">${r.bp}%</b><small>השיא</small></div><div><b class="num">${r.a}</b><small>ניסיונות</small></div></div></section>` : ''}
    ${draft ? X.resumePlate(draft) : ''}
    ${d.lock ? `<div class="verdict warn">${ic('lock')}<div>התחנה עוד סגורה.<br><span>${X.esc(d.lock)}</span></div></div><a class="btn wide ghost" href="#practice">${ic('play')} לתרגול חופשי</a>`
      : d.mock ? `<a class="plate green" href="#exam">${ic('flag')}<span><b>למבחן המלא</b><small>אותו מבחן כמו במסך "מבחן מלא", כולל מבחן בשמע</small></span>${ic('chevron-left')}</a>`
      : `<button class="plate green" id="go" type="button">${ic('flag')}<span><b>${r ? 'עוד ניסיון' : 'התחל'}</b><small>השעון מתחיל ברגע הלחיצה. שאלות אחרות בכל פעם</small></span>${ic('chevron-left')}</button>`}
    ${X.how(`<p>כמו מבחן אמיתי: שעון, אפשר לסמן שאלה ולחזור אליה, ואין משוב עד ההגשה. אחרי ההגשה: הסבר לכל טעות.</p>${d.id === 'marathon' ? '<p>מרתון ארוך: שתה מים לפני, וכבה התראות. אפשר לצאת באמצע, והמבחן נשמר כל עוד הזמן לא נגמר.</p>' : ''}`)}`);
  m.querySelector('#go')?.addEventListener('click', () => startEx(d));
  m.querySelector('#resume')?.addEventListener('click', () => X.resumeExam());
}

// ================================================================ מסלול העשרה
const enRec = id => tracks().en[id] || null;
const group = () => X.lic()?.group || 'car';
// טקסט עשיר: מונחי המילון נפתחים בלחיצה, ונוסחה בין ⟦ ⟧ מוצגת משמאל לימין (שלא תתהפך בתוך עברית)
const fxs = h => h.replace(/⟦(.+?)⟧/g, '<bdi dir="ltr" class="fx">$1</bdi>');
const rich = (s, used) => fxs(annotate(X.esc(s), used));
const plain = s => fxs(X.esc(s));

function enrich(arg) {
  if (arg && Object.hasOwn(ENRICH, arg)) return enStation(arg);
  const ids = enrichOrder(group()), done = ids.filter(id => enRec(id)?.d).length;
  let k = 0, curSet = false;
  // תחנה שסיימת: לא על הדרך, אלא מקופלת בסוף ("כבר רכשת"), כדי שמה שעוד לא למדת יהיה למעלה
  const doneRows = ids.filter(id => enRec(id)?.d).map(id => `<a class="rowi acq-on" href="#enrich/${id}">${X.sg('green', 'check')}<span class="t"><b>${X.esc(ENRICH[id].title)}</b><small>${X.esc(ENRICH[id].for)}${'q' in enRec(id) ? ` · בדיקה עצמית <bdi>${enRec(id).q}/3</bdi>` : ''}</small></span>${ic('chevron-left', 'chev')}</a>`);
  const nodes = ids.filter(id => !enRec(id)?.d).map(id => {
    const i = ids.indexOf(id), e = ENRICH[id], r = enRec(id), cls = r?.d ? 'done' : !curSet ? (curSet = true, 'cur') : 'next';
    const mark = r?.d ? X.sg('green', 'check', 'jr-n') : `<span class="sg jr-n jr-num ${cls}"><b class="num">${i + 1}</b></span>`;
    return `<a class="jr-st ${cls}" href="#enrich/${id}" style="--o:${WAVE[k++ % 4]}">${mark}<span class="jr-lbl">${cls === 'cur' ? '<em>הבא בתור</em>' : ''}<b>${X.esc(e.title)}</b><small>${X.esc(e.for)} · ${e.cards.length} כרטיסים</small>${r && 'q' in r ? `<small class="jr-res">בדיקה עצמית <bdi>${r.q}/3</bdi></small>` : ''}</span></a>`;
  }).join('');
  const m = X.view(`<a href="#more" class="back">${ic('chevron-right')} עוד</a><h1>להבין יותר לעומק</h1><p class="sub">מעבר למבחן: למה הכללים עובדים ככה.</p>
    <section class="panel jr-pacep"><div class="jr-top"><b>${done}/${ids.length} תחנות</b><span class="mute">מסודר לפי ${X.esc(X.lic()?.name || '')}</span></div>
      <span class="meter green"><i style="width:${X.pct(done / ids.length)}"></i></span></section>
    ${nodes ? `<div class="jr-map" id="enmap"><svg class="jr-svg" aria-hidden="true"></svg>${nodes}</div>` : `<p class="hint">${ic('trophy')} סיימת את כל תחנות ההעשרה.</p>`}
    ${doneRows.length ? `<details class="acq-fold"><summary>${ic('circle-check')}<span>כבר רכשת <b class="num">(${doneRows.length})</b></span>${ic('chevron-left', 'chev')}</summary><div class="acq-in"><div class="rows">${doneRows.join('')}</div></div></details>` : ''}
    ${X.how('<p>בכל תחנה: כמה כרטיסים קצרים, מחשבון או איור, ו-3 שאלות לבדוק את עצמך.</p><p>שאלות הבדיקה נכתבו לאפליקציה, הן לא מהמאגר הרשמי. המספרים במחשבונים הם הערכה בקירוב.</p>')}
    ${X.rstFoot?.('enrich') || ''}`);
  X.drawRoad(m.querySelector('#enmap'));
}

function enStation(id) {
  const e = ENRICH[id], ids = enrichOrder(group()), i = ids.indexOf(id), g = group(), nx = ids[i + 1];
  const used = new Set();
  const card = (c, j) => `<section class="panel en-card" data-read aria-labelledby="enc-${j}">
      <h2 class="h3" id="enc-${j}">${plain(c.h)}</h2>
      ${c.p.map(p => `<p>${rich(p, used)}</p>`).join('')}
      ${c.svg && SVG[c.svg] ? SVG[c.svg] : ''}
      ${c.calc ? calcHTML(c.calc, g) : ''}
      ${c.link ? `<a class="chip" href="${c.link[0]}">${ic('flask-conical')} ${X.esc(c.link[1])}</a>` : ''}</section>`;
  const quiz = e.quiz.map((q, j) => `<div class="en-q" data-q="${j}"><p class="en-qt"><b class="num">${j + 1}.</b> ${X.esc(q.q)}</p>
      <div class="en-opts">${q.a.map((a, k) => `<button type="button" class="en-opt" data-k="${k}">${X.esc(a)}</button>`).join('')}</div><p class="en-why" hidden></p></div>`).join('');
  const r = enRec(id);
  const m = X.view(`<a href="#enrich" class="back">${ic('chevron-right')} להבין לעומק</a>
    <header class="jr-head"><span class="jr-plate-n num" aria-hidden="true">${i + 1}</span><div><small>העשרה · תחנה ${i + 1} מתוך ${ids.length}</small><h1>${X.esc(e.title)}</h1><small class="jr-est">${ic('lightbulb')} ${X.esc(e.for)}</small></div>${sayBtn('הקראת התחנה', { target: '.en-card' })}</header>
    ${e.cards.map(card).join('')}
    <h2>בדוק את עצמך</h2><p class="hint">3 שאלות קצרות. ההסבר נפתח אחרי שבוחרים.</p>
    <section class="panel en-quiz">${quiz}<p class="en-score" id="enscore" aria-live="polite">${r && 'q' in r ? `בפעם הקודמת: <bdi>${r.q}/3</bdi>` : ''}</p></section>
    <button class="btn wide ${r?.d ? 'ghost' : ''}" id="endone" type="button" aria-pressed="${!!r?.d}">${ic(r?.d ? 'check' : 'badge-check')} ${r?.d ? 'התחנה הושלמה (לחיצה מבטלת)' : 'סימון: סיימתי את התחנה'}</button>
    ${nx ? `<a class="plate ${r?.d ? '' : 'outline'}" href="#enrich/${nx}" style="margin-top:12px">${ic('milestone')}<span><b>התחנה הבאה: ${X.esc(ENRICH[nx].title)}</b><small>${X.esc(ENRICH[nx].for)}</small></span>${ic('chevron-left')}</a>`
      : `<a class="plate ${r?.d ? 'green' : 'outline'}" href="#enrich" style="margin-top:12px">${ic('map')}<span><b>למפת ההעשרה</b><small>זו התחנה האחרונה במסלול</small></span>${ic('chevron-left')}</a>`}
    <p class="note">מקורות: ${X.esc(e.src)}</p>`);
  m.querySelectorAll('.en-calc').forEach(wireCalc);
  // בדיקה עצמית: בחירה אחת לשאלה, משוב מיידי; אחרי 3 – נשמר הציון
  const picked = new Array(e.quiz.length).fill(null);
  m.querySelectorAll('.en-q').forEach(box => {
    const j = +box.dataset.q, q = e.quiz[j];
    box.querySelectorAll('.en-opt').forEach(b => b.addEventListener('click', () => {
      if (picked[j] != null) return;
      const k = +b.dataset.k; picked[j] = k;
      box.querySelectorAll('.en-opt').forEach(x => { x.disabled = true; const kk = +x.dataset.k; if (kk === q.c) x.classList.add('right'); else if (kk === k) x.classList.add('wrong'); });
      const w = box.querySelector('.en-why'); w.hidden = false; w.innerHTML = `<b class="${k === q.c ? 'good' : 'badt'}">${k === q.c ? 'נכון.' : 'לא בדיוק.'}</b> ${plain(q.why)}`;
      sfx(k === q.c ? 'ok' : 'bad');
      if (picked.every(x => x != null)) {
        const s = picked.filter((x, jj) => x === e.quiz[jj].c).length, T = tracks();
        T.en[id] = { ...(T.en[id] || {}), q: s }; save();
        // 3/3 = עברת את הבדיקה: התחנה מסומנת ✓ מעצמה (אפשר לבטל)
        const auto = s === 3 && !T.en[id].d;
        if (auto) { T.en[id].d = Date.now(); save(); const b = m.querySelector('#endone'); b.setAttribute('aria-pressed', 'true'); b.classList.add('ghost'); b.innerHTML = `${ic('check')} התחנה הושלמה (לחיצה מבטלת)`; }
        m.querySelector('#enscore').innerHTML = `<b>${s}/3</b> ${s === 3 ? (auto ? 'מצוין. התחנה סומנה ✓ ועברה ל"מה שכבר רכשת".' : 'מצוין.') : s === 2 ? 'כמעט. קרא שוב את הכרטיס שעליו טעית.' : 'כדאי לעבור שוב על הכרטיסים.'}`;
        if (s === 2 && !T.en[id].d) m.querySelector('#endone').classList.add('pulse');
      }
    }));
  });
  m.querySelector('#endone').addEventListener('click', () => {
    const T = tracks(), cur = T.en[id] || {};
    if (cur.d) { delete cur.d; } else { cur.d = Date.now(); sfx('done'); }
    if (Object.keys(cur).length) T.en[id] = cur; else delete T.en[id];
    save();
    const y = scrollY; enStation(id); window.scrollTo(0, y);
  });
}

// ---------------------------------------------------------------- מחשבון: מחוונים → CALC[key] → תוצאות
const fmt = (x, dec) => Number.isFinite(x) ? x.toLocaleString('he-IL', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : '—';
function calcHTML(key, g) {
  const C = CALCS[key]; if (!C) return '';
  const d = C.def(g);
  const ins = C.in.map(x => {
    if (x[0] === 'seg') { const [, k, opts] = x; return `<div class="seg" data-k="${k}" role="group">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(v) === String(d[k]) ? 'on' : ''}" aria-pressed="${String(v) === String(d[k])}">${X.esc(l)}</button>`).join('')}</div>`; }
    const [k, label, min, max, step, unit] = x;
    return `<label class="sl"><span>${X.esc(label)}: <b data-v="${k}">${d[k]}</b> ${X.esc(unit)}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${d[k]}"></label>`;
  }).join('');
  const outs = `<div class="kpis en-kpis">${C.out.map(([k, l, u]) => `<div><b data-o="${k}">—</b><small>${X.esc(l)}${u ? ` (${X.esc(u)})` : ''}</small></div>`).join('')}</div>`;
  return `<div class="en-calc" data-read-skip data-calc="${key}"><h3 class="h4">${ic('gauge')} ${X.esc(C.title)}</h3>${ins}${outs}${C.note ? '<p class="hint en-note" data-note></p>' : ''}</div>`;
}
function wireCalc(el) {
  const key = el.dataset.calc, C = CALCS[key], dec = Object.fromEntries(C.out.map(o => [o[0], o[3]]));
  const vals = () => {
    const v = {};
    el.querySelectorAll('input[type=range]').forEach(i => v[i.dataset.k] = +i.value);
    el.querySelectorAll('.seg').forEach(s => v[s.dataset.k] = s.querySelector('.on')?.dataset.v);
    return v;
  };
  const dyn = (v, rescale) => {
    for (const [k, f] of Object.entries(C.dyn || {})) {
      const i = el.querySelector(`input[data-k="${k}"]`), [lo, hi] = f(v), oLo = +i.min, oHi = +i.max;
      if (+i.min === lo && +i.max === hi) continue;
      const x = rescale ? lo + (+i.value - oLo) * (hi - lo) / (oHi - oLo) : +i.value;
      i.min = lo; i.max = hi; i.value = Math.min(hi, Math.max(lo, Math.round(x * 10) / 10));
    }
  };
  const upd = () => {
    const v = vals(), r = CALC[key](v);
    el.querySelectorAll('b[data-v]').forEach(b => { const i = el.querySelector(`input[data-k="${b.dataset.v}"]`), st = +i.step; b.textContent = fmt(v[b.dataset.v], st >= 1 ? 0 : st >= 0.1 ? 1 : 2); });
    el.querySelectorAll('[data-o]').forEach(b => { const x = r[b.dataset.o]; b.dataset.raw = x == null ? '' : String(x); b.textContent = x == null ? '—' : fmt(x, dec[b.dataset.o]); });
    const n = el.querySelector('[data-note]'); if (n) n.textContent = C.note(r) || '';
  };
  dyn(vals(), false);
  el.querySelectorAll('input[type=range]').forEach(i => i.addEventListener('input', upd));
  el.querySelectorAll('.seg').forEach(s => s.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    s.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    dyn(vals(), true); upd();
  }));
  upd();
}
