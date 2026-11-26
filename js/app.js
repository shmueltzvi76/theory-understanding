import { CONCEPTS, PRINCIPLES, TOPICS, LICENSES, GROUP_NAMES, MISCONCEPTIONS, diagnose, findMisconceptions, wordDiff } from './knowledge.js';
import { state, save, reset, item, record, recordMis, passProbability, masteryOf } from './store.js';
import { SIMS, SIM_ORDER } from './sims.js';

const app = document.getElementById('app');
const C = Object.fromEntries(CONCEPTS.map(c => [c.id, c]));
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = x => Math.round(x * 100) + '%';
const GENERIC = {
  law: 'שאלות החוק בודקות בעיקר הגדרות ותנאים. קרא את המילה המכרעת (רשאי/חייב/אסור, רק/גם) – והשאל: מה הכלל מנסה למנוע?',
  signs: 'קודם קרא את שפת התמרור: צורה וצבע = סוג המסר (אזהרה / איסור / חובה / מידע). אחר כך הסמל אומר על מה.',
  safety: 'בשאלות בטיחות התשובה הנכונה כמעט תמיד "קונה זמן ומרחב": מהירות נמוכה יותר, רווח גדול יותר, צפייה מוקדמת.',
  vehicle: 'בשאלות הכרת הרכב – הבן מה המכלול עושה (המרת אנרגיה, העברת כוח, אחיזה) ומה קורה כשהוא נכשל.',
  ebike: 'אופניים חשמליים הם "רכב" לכל דבר בחוק – עם מגבלות מיוחדות כי הרוכב חשוף ושקט.',
};

let Q = [], BY = {};
const lic = () => LICENSES.find(l => l.id === state.license);
const pool = () => { const L = lic(); return L ? Q.filter(q => q.L.includes(L.bank)) : []; };
// "הדלתא": שאלות שבמאגר הרישיון שלך אך לא במאגר B – מה שנהג רכב פרטי לא יודע
const deltaPool = () => { const L = lic(); if (!L || L.bank === 'B' || L.bank === 'A3') return []; return pool().filter(q => !q.L.includes('B')); };
const focusConcepts = () => { const g = lic()?.group; return CONCEPTS.filter(c => c.focus.includes(g) || (c.focus.includes('all') && !(g === 'ebike' && ['vehicle'].includes(c.topic)))); };

// ------------------------------------------------------------------ router
const routes = { home, practice, exam, learn, concept, lab, sims, sim, settings, onboarding, plan, numbers };
function go(h) { location.hash = h; }
function route() {
  if (!state.license && !location.hash.startsWith('#onboarding')) return go('#onboarding');
  const [name, arg] = location.hash.slice(1).split('/');
  (routes[name] || home)(arg ? decodeURIComponent(arg) : undefined);
  document.querySelectorAll('nav.tabs a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + (name || 'home')));
  window.scrollTo(0, 0);
}
function view(html, nav = true) {
  app.innerHTML = `<main>${html}</main>` + (nav ? `<nav class="tabs">
    <a href="#home"><i>🏠</i>בית</a><a href="#practice"><i>🎯</i>תרגול</a><a href="#learn"><i>💡</i>הבנה</a><a href="#sims"><i>🧪</i>המחשות</a><a href="#lab"><i>🔬</i>הטעויות שלי</a></nav>` : '');
  return app.querySelector('main');
}

// ------------------------------------------------------------------ onboarding
function onboarding() {
  const groups = {};
  LICENSES.forEach(l => (groups[l.group] ||= []).push(l));
  const m = view(`<header class="hero"><h1>תאוריה בהבנה</h1><p>לא לשנן תשובות – להבין את ההיגיון, לזהות איפה החשיבה נשברת, ולתקן אותה.</p></header>
    <h2>לאיזה רישיון אתה לומד?</h2>
    ${Object.entries(groups).map(([g, ls]) => `<h3 class="grp">${GROUP_NAMES[g]}</h3><div class="grid">${ls.map(l => `
      <button class="lic ${state.license === l.id ? 'on' : ''}" data-id="${l.id}"><span class="ic">${l.icon}</span><b>${l.name}</b><small>${l.desc}</small><small class="mute">${l.age}</small></button>`).join('')}</div>`).join('')}
    <p class="note">המאגר הרשמי לכל דרגה שונה – האפליקציה מתאימה את השאלות, הכללים וההמחשות לרישיון שבחרת. אפשר להחליף בכל עת בהגדרות.</p>`, false);
  m.querySelectorAll('.lic').forEach(b => b.onclick = () => { state.license = b.dataset.id; save(); go('#home'); });
}

// ------------------------------------------------------------------ home
function home() {
  const L = lic(), P = pool(), pp = passProbability(P), now = Date.now();
  const due = P.filter(q => state.items[q.id]?.box > 0 && state.items[q.id].due <= now).length;
  const seen = P.filter(q => state.items[q.id]?.seen).length;
  const topics = Object.keys(TOPICS).filter(t => P.some(q => q.t === t));
  const dx = Object.entries(state.mis).filter(([k]) => k.startsWith('dx:')).sort((a, b) => b[1].n - a[1].n)[0];
  const m = view(`<header class="top"><div><small class="mute">לומד ל</small><h1>${L.icon} ${L.name}</h1></div><a class="chip" href="#settings">החלף ⚙️</a></header>
    <section class="card ready">
      <div class="ring" style="--p:${pp.pass || 0}"><b>${pct(pp.pass || 0)}</b><small>סיכוי לעבור</small></div>
      <div><p>מבחן: 30 שאלות · 40 דקות · עוברים ב-26.</p><p class="mute">ההערכה מחושבת בינומית מתוך ${P.length} שאלות המאגר שלך (שאלה שלא ראית = 55%). יעד: 28/30 בעקביות, לא 26.</p>
      <p>נראו: <b>${seen}</b>/${P.length} · לחזרה עכשיו: <b>${due}</b> · רצף: <b>${state.streak.n || 0}</b> ימים</p></div>
    </section>
    ${planCard()}
    <div class="actions">
      <a class="btn big" href="#practice">🎯 תרגול חכם${due ? ` <span class="badge">${due}</span>` : ''}</a>
      <a class="btn big ghost" href="#exam">⏱️ מבחן מלא</a>
    </div>
    ${dx ? `<a class="card insight" href="#lab"><b>🔬 דפוס הטעות הבולט שלך:</b> ${esc(DX_NAMES[dx[0].slice(3)] || dx[0])} (${dx[1].n} פעמים) – לחץ לעבודה ממוקדת</a>` : ''}
    <h2>שליטה לפי נושא</h2>
    ${topics.map(t => { const qs = P.filter(q => q.t === t), ms = masteryOf(qs); return `<a class="bar-row" href="#practice/topic:${t}"><span>${TOPICS[t].icon} ${TOPICS[t].title} <small class="mute">${qs.length}</small></span><span class="bar"><i style="width:${pct(ms)}"></i></span><b>${pct(ms)}</b></a>`; }).join('')}
    <h2>כללים במיקוד ל${GROUP_NAMES[L.group]}</h2>
    <div class="chips">${focusConcepts().filter(c => !c.focus.includes('all')).concat(focusConcepts().filter(c => c.focus.includes('all')).slice(0, 6)).slice(0, 12).map(c => `<a class="chip" href="#concept/${c.id}">${esc(c.title)}</a>`).join('')}</div>
    <p class="note">מבוסס על מאגר השאלות הרשמי של משרד התחבורה (data.gov.il, CC BY). ההסברים, האבחונים וההמחשות הם של האפליקציה ואינם רשמיים.</p>`);
}

// ------------------------------------------------------------------ session builder
function buildSession(filter, n = 15) {
  let P = pool();
  if (filter?.startsWith('topic:')) P = P.filter(q => q.t === filter.slice(6));
  if (filter?.startsWith('concept:')) P = P.filter(q => q.k.includes(filter.slice(8)));
  if (filter === 'mistakes') P = P.filter(q => state.items[q.id]?.bad);
  if (filter === 'delta') P = deltaPool();
  if (filter?.startsWith('walk:')) { // מעבר שיטתי: כל שאלות הכלל, קודם מה שלא נראה
    const cid = filter.slice(5);
    const all = P.filter(q => cid === '_none' ? !q.k.length : q.k[0] === cid);
    return [...shuffle(all.filter(q => !state.items[q.id]?.seen)), ...shuffle(all.filter(q => state.items[q.id]?.seen && state.items[q.id].box < 4))].slice(0, 25);
  }
  if (filter === 'diag') { // אבחון פתיחה: 2 שאלות מכל אחד מ-10 הכללים הגדולים במאגר
    const cnt = {}; P.forEach(q => q.k[0] && (cnt[q.k[0]] = (cnt[q.k[0]] || 0) + 1));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => x[0]);
    const D = deltaPool(); const dIds = new Set(D.map(q => q.id));
    return shuffle(top.flatMap(k => shuffle(P.filter(q => q.k[0] === k)).slice(0, 2)).concat(shuffle(D).slice(0, 6))).filter((q, i, a) => a.findIndex(x => x.id === q.id) === i);
  }
  if (filter?.startsWith('mis:')) { const cid = filter.slice(4); P = P.filter(q => q.k.includes(cid)); }
  const now = Date.now(), fc = new Set(focusConcepts().filter(c => !c.focus.includes('all')).map(c => c.id));
  const due = shuffle(P.filter(q => state.items[q.id]?.box > 0 && state.items[q.id].due <= now)).sort((a, b) => state.items[a.id].box - state.items[b.id].box);
  const weakC = conceptWeakness(); const weakSet = new Set(weakC.slice(0, 4).map(x => x[0]));
  const fresh = shuffle(P.filter(q => !state.items[q.id]?.seen)).sort((a, b) => score(b) - score(a));
  function score(q) { return (q.k.some(k => fc.has(k)) ? 2 : 0) + (q.k.some(k => weakSet.has(k)) ? 1.5 : 0) + Math.random(); }
  const rest = shuffle(P.filter(q => state.items[q.id]?.seen && !(state.items[q.id].due <= now)));
  const out = [], used = new Set();
  const take = arr => { for (const q of arr) { if (out.length >= n) break; if (!used.has(q.id)) { used.add(q.id); out.push(q); } } };
  take(due.slice(0, Math.ceil(n * 0.5))); take(fresh); take(due); take(rest);
  // interleaving: לא שתי שאלות רצופות מאותו נושא אם אפשר
  for (let i = 1; i < out.length; i++) if (out[i].t === out[i - 1].t) { const j = out.findIndex((q, k) => k > i && q.t !== out[i - 1].t); if (j > 0) [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
function conceptWeakness() {
  const agg = {};
  for (const q of pool()) { const it = state.items[q.id]; if (!it?.seen) continue; for (const k of q.k) { const a = agg[k] ||= [0, 0]; a[0] += it.bad; a[1] += it.seen; } }
  return Object.entries(agg).map(([k, [b, s]]) => [k, (b + 0.5) / (s + 1), s]).filter(x => x[2] >= 1).sort((a, b) => b[1] - a[1]);
}

// ------------------------------------------------------------------ practice
function practice(filter) {
  const qs = buildSession(filter);
  if (!qs.length) { view(`<h1>אין שאלות</h1><p>אין שאלות שמתאימות לסינון הזה עדיין.</p><a class="btn" href="#practice">תרגול כללי</a>`); return; }
  if (filter === 'diag') { state.plan = state.plan || {}; state.plan.diag = Date.now(); save(); }
  runSession(qs, { mode: 'practice', title: filterTitle(filter) });
}
function filterTitle(f) {
  if (!f) return 'תרגול חכם';
  if (f.startsWith('topic:')) return TOPICS[f.slice(6)].title;
  if (f.startsWith('concept:') || f.startsWith('mis:')) return C[f.split(':')[1]]?.title || 'כלל';
  if (f === 'mistakes') return 'שאלות שטעיתי בהן';
  if (f === 'delta') return 'מה שייחודי לרישיון שלך';
  if (f === 'diag') return 'אבחון פתיחה';
  if (f.startsWith('walk:')) return 'מעבר שיטתי: ' + (C[f.slice(5)]?.title || 'שאלות כלליות');
  return 'תרגול';
}

function runSession(qs, opt) {
  const res = []; let i = 0;
  const next = () => {
    if (i >= qs.length) return summary(res, opt);
    const q = qs[i];
    const m = view(`<div class="sess-top"><a href="#home" class="x">✕</a><b>${esc(opt.title)}</b><span class="mute">${i + 1}/${qs.length}</span></div>
      <div class="prog"><i style="width:${pct(i / qs.length)}"></i></div><div id="qbox"></div>`);
    ask(m.querySelector('#qbox'), q, { mode: opt.mode, isTransfer: q._transfer, onDone: (r) => {
      res.push(r);
      // בדיקת העברה: שאלה אחרת על אותו כלל, 3 שאלות בהמשך (לא מיד – כדי שזו תהיה שליפה ולא העתקה)
      if (!r.ok && !q._transfer) { const sib = siblingOf(q, qs); if (sib) qs.splice(Math.min(qs.length, i + 4), 0, { ...sib, _transfer: true }); }
      i++; next();
    } });
  };
  next();
}
function siblingOf(q, avoid) {
  const ids = new Set(avoid.map(x => x.id));
  const c = shuffle(pool().filter(x => x.id !== q.id && !ids.has(x.id) && x.k.some(k => q.k.includes(k))));
  return c[0];
}

// ------------------------------------------------------------------ question widget
function ask(el, q, { mode, onDone, isTransfer }) {
  const order = shuffle([0, 1, 2, 3]); // ערבוב: מונע זכירת "תשובה ג'"
  const think = state.settings.thinkFirst && mode !== 'exam';
  const askConf = state.settings.confidence && mode !== 'exam';
  el.innerHTML = `<article class="q">
    ${isTransfer ? '<div class="tag">🔁 בדיקת העברה – אותו כלל, שאלה אחרת</div>' : ''}
    <div class="qmeta"><span>${TOPICS[q.t].icon} ${TOPICS[q.t].title}</span><span class="mute">שאלה ${q.n} במאגר</span></div>
    <h2 class="qt">${esc(q.q)}</h2>
    ${q.img ? `<img class="qimg" src="${q.img}" alt="תמונה לשאלה ${q.n}" loading="lazy">` : ''}
    ${think ? `<div class="think"><p>🧠 <b>חשוב קודם:</b> מה לדעתך התשובה – ולמה? רק אחר כך פתח את האפשרויות.</p><button class="btn" id="reveal">חשבתי – הצג תשובות</button></div>` : ''}
    <ol class="ans ${think ? 'hidden' : ''}">${order.map((k, j) => `<li><button data-k="${k}"><span class="l">${'אבגד'[j]}</span>${esc(q.a[k])}</button></li>`).join('')}</ol>
    <div class="conf hidden"><p>כמה אתה בטוח?</p><div class="row"><button data-c="0">🎲 ניחוש</button><button data-c="1">🤔 די בטוח</button><button data-c="2">💪 בטוח</button></div></div>
    <div class="fb"></div></article>`;
  const ansEl = el.querySelector('.ans'), confEl = el.querySelector('.conf');
  el.querySelector('#reveal')?.addEventListener('click', e => { e.target.closest('.think').remove(); ansEl.classList.remove('hidden'); });
  let chosen = null;
  ansEl.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || ansEl.classList.contains('locked')) return;
    chosen = +b.dataset.k; ansEl.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
    if (askConf) { confEl.classList.remove('hidden'); confEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    else finish(null);
  });
  confEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b && chosen != null) finish(+b.dataset.c); });
  function finish(conf) {
    ansEl.classList.add('locked'); confEl.classList.add('hidden');
    const ok = chosen === q.c;
    if (mode === 'exam') return onDone({ q, ok, chosen, conf });
    record(q, ok, conf);
    ansEl.querySelectorAll('button').forEach(b => { const k = +b.dataset.k; if (k === q.c) b.classList.add('right'); else if (k === chosen) b.classList.add('wrong'); });
    el.querySelector('.fb').innerHTML = feedbackHTML(q, chosen, conf, ok);
    el.querySelector('.fb').scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.querySelector('#nextq').onclick = () => onDone({ q, ok, chosen, conf, why: el.querySelector('#selfx')?.value });
  }
}

const DX_NAMES = { number: 'בלבול מספרי', overgeneral: 'הכללת יתר', 'invented-condition': 'תנאי שלא קיים', 'missing-condition': 'פספוס התנאי', 'may-must': 'רשאי ↔ חייב', polarity: 'היפוך כיוון', reactive: 'פתרון תגובתי', concept: 'פער בהבנת הכלל' };

function conceptCard(c, open = true) {
  const P = PRINCIPLES[c.principle];
  return `<details class="concept" ${open ? 'open' : ''}><summary>💡 הכלל: <b>${esc(c.title)}</b></summary>
    <p class="rule">${esc(c.rule)}</p>
    <p><b>למה?</b> ${esc(c.why)}</p>
    ${c.physics ? `<p class="phys">⚛️ ${esc(c.physics)}</p>` : ''}
    ${c.model ? `<p class="model">🧩 מודל חשיבה: ${esc(c.model)}</p>` : ''}
    ${c.trap ? `<p class="trap">⚠️ מלכודת: ${esc(c.trap)}</p>` : ''}
    <p class="princ">${P.icon} עיקרון-על: <b>${P.title}</b> – ${esc(P.text)}</p>
    <div class="row">${c.sim ? `<a class="btn sm" href="#sim/${c.sim}">🧪 המחשה: ${SIMS[c.sim].title}</a>` : ''}<a class="btn sm ghost" href="#concept/${c.id}">עוד על הכלל</a></div></details>`;
}

function feedbackHTML(q, chosen, conf, ok) {
  const cs = q.k.map(k => C[k]).filter(Boolean);
  const concepts = cs.length ? cs.map((c, i) => conceptCard(c, i === 0)).join('') : `<div class="concept"><p>💡 ${GENERIC[q.t]}</p></div>`;
  const next = `<button class="btn big" id="nextq">המשך ←</button>`;
  if (ok) {
    const head = conf === 0 ? `<div class="res warn">🎲 צדקת – אבל ניחשת. ההבנה עוד לא הוכחה, השאלה תחזור בקרוב.</div>`
      : conf === 2 ? `<div class="res ok">✓ נכון ובביטחון.</div>` : `<div class="res ok">✓ נכון.</div>`;
    return head + (conf === 2 ? `<details class="concept"><summary>💡 למה זה נכון? (חזרה קצרה)</summary>${cs[0] ? `<p class="rule">${esc(cs[0].rule)}</p><p><b>למה?</b> ${esc(cs[0].why)}</p>` : `<p>${GENERIC[q.t]}</p>`}</details>` : concepts) + next;
  }
  const chT = q.a[chosen], coT = q.a[q.c];
  const dx = diagnose(q.q, chT, coT), mis = findMisconceptions(q.q, chT, coT);
  dx.forEach(d => recordMis('dx:' + d.type, null));
  mis.forEach(m => recordMis(m.id, m.concept));
  const [da, db] = wordDiff(chT, coT);
  const mark = arr => arr.map(([w, d]) => d ? `<mark>${esc(w)}</mark>` : esc(w)).join(' ');
  const hyper = conf === 2 ? `<div class="res bad">💥 טעית בביטחון מלא. זו הטעות הכי חשובה לתקן – מחקרים מראים שטעות "בטוחה" שמקבלת הסבר נזכרת הכי טוב. קרא לאט.</div>` : `<div class="res bad">✗ לא נכון.</div>`;
  return `${hyper}
    <section class="diag"><h3>🔎 איפה החשיבה נשברה?</h3>
      ${mis.map(m => `<div class="dx mis"><b>🎯 מיסקונספציה מוכרת:</b> ${esc(m.statement)}<p>${esc(m.fix)}</p></div>`).join('')}
      ${dx.map(d => `<div class="dx"><b>${d.icon} ${d.title}</b><p>${d.text}</p></div>`).join('')}
    </section>
    ${da.filter(x => !x[1]).length >= 2 ? `<section class="cmp"><h3>🔬 השוואה מילה במילה</h3>
      <div class="cmp-row bad"><small>בחרת</small><p>${mark(da)}</p></div>
      <div class="cmp-row ok"><small>הנכון</small><p>${mark(db)}</p></div>
      <p class="hint">המילים המסומנות הן ההבדל. לעיתים קרובות מילה אחת ("רק", "רשאי", מספר) היא כל השאלה.</p></section>` : ''}
    ${concepts}
    <section class="selfx"><h3>✍️ הסבר לעצמך</h3><p>במשפט אחד: למה התשובה הנכונה נכונה? (הסבר-עצמי מגביר הבנה גם אם לא תכתוב מושלם)</p>
      <textarea id="selfx" rows="2" placeholder="כי..."></textarea></section>
    <p class="hint">🔁 בהמשך הסשן תקבל שאלה אחרת על אותו כלל – כדי לבדוק שהבנת ולא רק זכרת.</p>
    ${next}`;
}

function summary(res, opt) {
  const ok = res.filter(r => r.ok).length, guessed = res.filter(r => r.ok && r.conf === 0).length, sureWrong = res.filter(r => !r.ok && r.conf === 2).length;
  const wrong = res.filter(r => !r.ok);
  const cs = {}; wrong.forEach(r => r.q.k.forEach(k => cs[k] = (cs[k] || 0) + 1));
  const top = Object.entries(cs).sort((a, b) => b[1] - a[1]).slice(0, 3);
  view(`<h1>סיכום</h1><section class="card"><div class="kpis"><div><b>${ok}/${res.length}</b><small>נכונות</small></div><div><b>${guessed}</b><small>ניחושים מוצלחים</small></div><div><b class="badt">${sureWrong}</b><small>טעויות בביטחון</small></div></div></section>
    ${top.length ? `<h2>הכללים שכדאי לחזק</h2>${top.map(([k, n]) => C[k] ? `<a class="bar-row" href="#concept/${k}"><span>💡 ${esc(C[k].title)}</span><b>${n} טעויות</b></a>` : '').join('')}` : '<p class="good">אין כללים חלשים בסשן הזה. 👏</p>'}
    ${guessed ? `<p class="note">${guessed} תשובות נכונות היו ניחוש – הן יחזרו בקרוב, כי ניחוש מוצלח הוא לא הבנה.</p>` : ''}
    <div class="actions"><a class="btn big" href="#practice">סשן נוסף</a><a class="btn big ghost" href="#home">לבית</a></div>`);
}

// ------------------------------------------------------------------ exam
function exam() {
  const P = pool();
  const m = view(`<h1>⏱️ מבחן מלא</h1><section class="card"><p>30 שאלות אקראיות ממאגר ${lic().name} · 40 דקות · עוברים ב-26 (עד 4 טעויות).</p>
    <p class="mute">במבחן אין משוב בזמן אמת – כמו במבחן האמיתי. בסוף תקבל ניתוח טעויות מלא.</p>
    <button class="btn big" id="go">התחל מבחן</button></section>
    ${state.exams.length ? `<h2>מבחנים קודמים</h2>${state.exams.slice(-8).reverse().map(e => `<div class="bar-row"><span>${new Date(e.t).toLocaleDateString('he-IL')}</span><b class="${e.s >= 26 ? 'good' : 'badt'}">${e.s}/30 ${e.s >= 26 ? 'עבר' : 'נכשל'}</b></div>`).join('')}` : ''}`);
  m.querySelector('#go').onclick = () => {
    const topics = {}; P.forEach(q => (topics[q.t] ||= []).push(q));
    let qs = []; for (const [t, arr] of Object.entries(topics)) qs.push(...shuffle(arr).slice(0, Math.round(30 * arr.length / P.length)));
    qs = shuffle(qs).slice(0, 30); if (qs.length < 30) qs.push(...shuffle(P.filter(q => !qs.includes(q))).slice(0, 30 - qs.length));
    const ans = new Array(qs.length).fill(null), end = Date.now() + 40 * 60000; let i = 0, timer;
    const render = () => {
      const mm = view(`<div class="sess-top"><button class="x" id="quit">✕</button><b id="clock"></b><span class="mute">${i + 1}/${qs.length}</span></div>
        <div class="dots">${qs.map((_, k) => `<button data-i="${k}" class="${k === i ? 'cur' : ''} ${ans[k] != null ? 'done' : ''}">${k + 1}</button>`).join('')}</div><div id="qbox"></div>
        <div class="row"><button class="btn ghost" id="prev" ${i ? '' : 'disabled'}>→ הקודמת</button><button class="btn" id="fin">הגש מבחן</button></div>`, false);
      const q = qs[i];
      ask(mm.querySelector('#qbox'), q, { mode: 'exam', onDone: r => { ans[i] = r.chosen; if (i < qs.length - 1) { i++; render(); } else render(); } });
      if (ans[i] != null) mm.querySelectorAll('.ans button').forEach(b => b.classList.toggle('sel', +b.dataset.k === ans[i]));
      mm.querySelector('.ans').classList.remove('locked');
      mm.querySelectorAll('.dots button').forEach(b => b.onclick = () => { i = +b.dataset.i; render(); });
      mm.querySelector('#prev').onclick = () => { i--; render(); };
      mm.querySelector('#fin').onclick = () => { if (ans.includes(null) && !confirmInline(mm, `נותרו ${ans.filter(a => a == null).length} שאלות ללא תשובה (נחשבות שגויות). להגיש?`)) return; done(); };
      mm.querySelector('#quit').onclick = () => { clearInterval(timer); go('#home'); };
    };
    const tick = () => { const left = end - Date.now(); if (left <= 0) return done(); const c = document.getElementById('clock'); if (c) c.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`; };
    const done = () => {
      clearInterval(timer);
      const res = qs.map((q, k) => ({ q, chosen: ans[k], ok: ans[k] === q.c }));
      res.forEach(r => record(r.q, r.ok, r.ok ? 1 : null));
      const s = res.filter(r => r.ok).length; state.exams.push({ t: Date.now(), s }); save();
      examReview(res, s);
    };
    timer = setInterval(tick, 1000); render(); tick();
  };
}
let pendingConfirm = null;
function confirmInline(m, msg) {
  if (pendingConfirm === msg) { pendingConfirm = null; return true; }
  pendingConfirm = msg; const p = document.createElement('p'); p.className = 'warnt'; p.textContent = msg + ' (לחץ שוב על "הגש" לאישור)'; m.appendChild(p); return false;
}
function examReview(res, s) {
  const wrong = res.filter(r => !r.ok);
  const m = view(`<h1>${s >= 26 ? '✅ עברת' : '❌ לא עברת'} – ${s}/30</h1>
    <section class="card"><p>${s >= 26 ? (s >= 28 ? 'מצוין – אתה בטווח הבטוח.' : 'עברת, אבל קרוב לגבול. היעד הבטוח: 28+.') : `חסרו ${26 - s} תשובות נכונות.`}</p></section>
    <h2>ניתוח הטעויות (${wrong.length})</h2>
    ${wrong.map((r, k) => `<details class="rev"><summary>${esc(r.q.q)}</summary><div id="rv${k}"></div></details>`).join('') || '<p>אין טעויות!</p>'}
    <div class="actions"><a class="btn big" href="#practice/mistakes">תרגול הטעויות</a><a class="btn big ghost" href="#home">לבית</a></div>`);
  wrong.forEach((r, k) => {
    const d = m.querySelector('#rv' + k);
    d.parentElement.addEventListener('toggle', () => {
      if (d.innerHTML) return;
      if (r.chosen == null) { d.innerHTML = `<p class="badt">לא נענתה.</p><p class="rule">התשובה הנכונה: ${esc(r.q.a[r.q.c])}</p>` + (r.q.k.map(x => C[x]).filter(Boolean).map(c => conceptCard(c)).join('') || `<p>${GENERIC[r.q.t]}</p>`); return; }
      d.innerHTML = (r.q.img ? `<img class="qimg" src="${r.q.img}" alt="">` : '') + feedbackHTML(r.q, r.chosen, null, false).replace(/<button class="btn big" id="nextq">.*?<\/button>/, '').replace(/<section class="selfx">[\s\S]*?<\/section>/, '');
    });
  });
}

// ------------------------------------------------------------------ learn
function learn() {
  const P = pool(), fc = focusConcepts();
  const byTopic = {};
  fc.forEach(c => (byTopic[c.topic] ||= []).push(c));
  const g = lic().group;
  view(`<h1>💡 הבנה – כללים והיגיון</h1><p class="mute">כל כלל: מה הוא אומר, למה הוא קיים, ואיך מזהים אותו בכל ניסוח. מסודר לפי המיקוד של ${GROUP_NAMES[g]}.</p>
    <div class="row"><a class="btn sm" href="#plan">🗓️ מסלול למבחן</a><a class="btn sm ghost" href="#plan/walk">🗺️ מעבר שיטתי</a><a class="btn sm ghost" href="#numbers">🔢 מפת המספרים</a>${['truck', 'bus'].includes(g) ? '<a class="btn sm ghost" href="#sim/ladder">⚖️ סולם המשקלים</a>' : ''}</div>
    <section class="card"><h3>שישה עקרונות-על</h3><p class="mute">כמעט כל שאלה במבחן היא מקרה פרטי של אחד מהם. כשאתה מתלבט – שאל איזה עיקרון השאלה בודקת.</p>
      <div class="princ-grid">${Object.values(PRINCIPLES).map(p => `<div><span>${p.icon}</span><b>${p.title}</b><small>${p.text}</small></div>`).join('')}</div></section>
    ${Object.entries(byTopic).map(([t, cs]) => `<h2>${TOPICS[t].icon} ${TOPICS[t].title}</h2>${cs.sort((a, b) => (b.focus.includes(g) ? 1 : 0) - (a.focus.includes(g) ? 1 : 0)).map(c => {
      const qs = P.filter(q => q.k.includes(c.id)); const ms = masteryOf(qs);
      return `<a class="bar-row" href="#concept/${c.id}"><span>${c.focus.includes(g) ? '⭐ ' : ''}${esc(c.title)} <small class="mute">${qs.length} שאלות</small></span><span class="bar"><i style="width:${pct(ms)}"></i></span><b>${pct(ms)}</b></a>`; }).join('')}`).join('')}`);
}
function concept(id) {
  const c = C[id]; if (!c) return home();
  const qs = pool().filter(q => q.k.includes(id));
  const m = view(`<a href="#learn" class="back">→ כל הכללים</a><h1>${esc(c.title)}</h1>
    ${conceptCard(c, true).replace('<details class="concept" open>', '<div class="concept">').replace(/<summary>.*?<\/summary>/, '').replace('</details>', '</div>')}
    ${c.sim ? `<section class="card simcard"><h3>${SIMS[c.sim].icon} ${SIMS[c.sim].title}</h3><p class="mute">${SIMS[c.sim].lesson}</p><div id="simhost"></div></section>` : ''}
    <section class="card"><h3>דוגמה מהמאגר</h3><div id="ex"></div></section>
    <div class="actions"><a class="btn big" href="#practice/concept:${id}">🎯 תרגל את הכלל (${qs.length})</a></div>`);
  if (c.sim) SIMS[c.sim].render(m.querySelector('#simhost'), lic().group);
  const ex = shuffle(qs)[0];
  if (ex) ask(m.querySelector('#ex'), ex, { mode: 'practice', onDone: () => concept(id) });
  else m.querySelector('#ex').innerHTML = '<p class="mute">אין שאלות לכלל הזה בתת-המאגר של הרישיון שלך.</p>';
}

// ------------------------------------------------------------------ lab (mistakes)
function lab() {
  const dx = Object.entries(state.mis).filter(([k]) => k.startsWith('dx:')).sort((a, b) => b[1].n - a[1].n);
  const mis = Object.entries(state.mis).filter(([k]) => k.startsWith('mc-')).sort((a, b) => b[1].n - a[1].n);
  const weak = conceptWeakness().slice(0, 8);
  const badQs = pool().filter(q => state.items[q.id]?.bad);
  const total = dx.reduce((s, [, v]) => s + v.n, 0) || 1;
  view(`<h1>🔬 מעבדת הטעויות</h1><p class="mute">לא "כמה טעית" – אלא <b>איך</b> אתה טועה. דפוס חשיבה שחוזר הוא מה שמפיל במבחן.</p>
    <h2>דפוסי טעות חשיבה</h2>
    ${dx.length ? dx.map(([k, v]) => `<div class="bar-row"><span>${esc(DX_NAMES[k.slice(3)] || k)}</span><span class="bar"><i style="width:${pct(v.n / total)};background:var(--bad)"></i></span><b>${v.n}</b></div>`).join('') + `<div class="card">${dxAdvice(dx[0][0].slice(3))}</div>` : '<p class="mute">עוד אין נתונים – תרגל כמה שאלות.</p>'}
    ${mis.length ? `<h2>מיסקונספציות שזוהו אצלך</h2>${mis.map(([id, v]) => { const M = CONCEPTS && MIS_BY[id]; return M ? `<div class="dx mis"><b>🎯 ${esc(M.statement)}</b> <small class="mute">×${v.n}</small><p>${esc(M.fix)}</p><a class="btn sm" href="#practice/concept:${M.concept}">תרגל את הכלל</a></div>` : ''; }).join('')}` : ''}
    <h2>הכללים החלשים שלך</h2>
    ${weak.length ? weak.filter(([k]) => C[k]).map(([k, r, s]) => `<a class="bar-row" href="#concept/${k}"><span>💡 ${esc(C[k].title)} <small class="mute">${s} ניסיונות</small></span><span class="bar"><i style="width:${pct(r)};background:var(--bad)"></i></span><b>${pct(r)}</b></a>`).join('') : '<p class="mute">עוד אין נתונים.</p>'}
    ${badQs.length ? `<div class="actions"><a class="btn big" href="#practice/mistakes">🎯 תרגל ${badQs.length} שאלות שטעית בהן</a></div>` : ''}`);
}
const MIS_BY = Object.fromEntries(MISCONCEPTIONS.map(m => [m.id, m]));
function dxAdvice(t) {
  return {
    number: '<b>איך לתקן בלבול מספרי:</b> לכל מספר – שאל "מה הוא מגן עליו?". 12 מ\' מצומת = קו ראייה; 20 מ\' מתחנה = מקום לאוטובוס; 2 מ\' מברז = כבאית. מספר עם סיבה לא מתבלבל.',
    overgeneral: '<b>איך לתקן הכללת יתר:</b> כשאתה רואה "תמיד / בכל מקרה" – חפש דוגמה נגדית אחת. אם מצאת – התשובה כנראה שגויה.',
    'invented-condition': '<b>איך לתקן "תנאי שלא קיים":</b> מסיחים רבים בנויים כ"הכלל + תנאי מומצא". שאל: האם החוק באמת דורש את התנאי הזה, או שזה נשמע רק הגיוני?',
    'missing-condition': '<b>איך לתקן פספוס תנאי:</b> קרא את השאלה עד הסוף וסמן את הנסיבות (סוג רכב, סוג דרך, שעה, משקל). התשובה הנכונה תלויה בדיוק בהן.',
    'may-must': '<b>איך לתקן רשאי↔חייב:</b> לפני שאתה קורא תוכן – סמן את הפועל: רשאי / חייב / אסור. ואז שאל: האם החוק משאיר כאן שיקול דעת?',
    polarity: '<b>איך לתקן היפוך כיוון:</b> נסח את הכלל במילים שלך עם הנימוק. אם אתה לא מוצא נימוק לכיוון שבחרת – כנראה הפכת.',
    reactive: '<b>איך לתקן פתרון תגובתי:</b> בכל תרחיש סיכון שאל "מה קונה לי זמן ומרחב?". האטה, רווח, ויתור – כמעט תמיד מנצחים האצה, צפירה או עקיפה.',
    concept: '<b>איך לתקן פער בכלל:</b> היכנס לכרטיס הכלל, הפעל את ההמחשה, ותרגל שאלות של אותו כלל בניסוחים שונים.',
  }[t] || '';
}

// ------------------------------------------------------------------ sims
function sims() {
  const order = SIM_ORDER[lic().group] || SIM_ORDER.all;
  view(`<h1>🧪 המחשות</h1><p class="mute">להרגיש את הפיזיקה שמאחורי הכלל – לשנות פרמטר ולראות מה קורה.</p>
    <div class="grid">${order.map(k => `<a class="lic" href="#sim/${k}"><span class="ic">${SIMS[k].icon}</span><b>${SIMS[k].title}</b><small>${SIMS[k].lesson}</small></a>`).join('')}</div>
    <p class="note">ההמחשות מבוססות על נוסחאות פיזיקליות מקורבות לצורך הבנה. במבחן – התשובה המחייבת היא של המאגר הרשמי.</p>`);
}
function sim(id) {
  const s = SIMS[id]; if (!s) return sims();
  const rel = CONCEPTS.filter(c => c.sim === id);
  const m = view(`<a href="#sims" class="back">→ כל ההמחשות</a><h1>${s.icon} ${s.title}</h1><p class="lesson">${s.lesson}</p><section class="card simcard" id="host"></section>
    ${rel.length ? `<h2>כללים קשורים</h2><div class="chips">${rel.map(c => `<a class="chip" href="#concept/${c.id}">${esc(c.title)}</a>`).join('')}</div>` : ''}`);
  s.render(m.querySelector('#host'), lic().group);
  if (id === 'ladder') { state.plan = state.plan || {}; state.plan.ladder = Date.now(); save(); m.insertAdjacentHTML('beforeend', '<div class="actions"><a class="btn big" href="#numbers">🔢 מפת המספרים</a><a class="btn big ghost" href="#practice/concept:heavy-ladder">🎯 תרגל שאלות משקל</a></div>'); }
}


// ------------------------------------------------------------------ plan (מסלול למבחן)
function daysLeft() { const d = state.plan?.date; if (!d) return null; const t = new Date(d + 'T08:00:00'); return Math.max(0, Math.ceil((t - Date.now()) / 86400000)); }
function planSteps() {
  const P = pool(), D = deltaPool(), seenP = P.filter(q => state.items[q.id]?.seen).length;
  const mast = qs => masteryOf(qs);
  const ex = state.exams.slice(-3), now = Date.now();
  const due = P.filter(q => state.items[q.id]?.box > 0 && state.items[q.id].due <= now).length;
  const steps = [
    { id: 'diag', icon: '🩺', t: 'אבחון פתיחה', d: '26 שאלות מכל הכללים המרכזיים – כדי לדעת מאיפה להתחיל.', p: state.plan?.diag ? 1 : 0, go: '#practice/diag' },
  ];
  if (D.length) steps.push({ id: 'delta', icon: '🚛', t: `הדלתא של ${lic().name} (${D.length} שאלות)`, d: 'השאלות שנהג רכב פרטי לא מכיר: משקלים, מידות, ציוד, שעות, בלמים. כאן רוב הנקודות שתלויות בך.', p: mast(D), go: '#practice/delta' });
  if (['truck', 'bus'].includes(lic().group)) steps.push({ id: 'ladder', icon: '⚖️', t: 'סולם המשקלים + מפת המספרים', d: 'במקום לשנן 40 מספרים – לבנות סולם אחד עם היגיון לכל מדרגה.', p: state.plan?.ladder ? (state.plan?.numbers ? 1 : 0.5) : 0, go: '#sim/ladder' });
  steps.push({ id: 'walk', icon: '🗺️', t: `מעבר שיטתי על כל המאגר (${seenP}/${P.length})`, d: 'לפי כללים, לא אקראי. כל כלל: קורא את ההסבר → עונה על כל השאלות שלו.', p: seenP / P.length, go: '#plan/walk' });
  steps.push({ id: 'fix', icon: '🔬', t: 'סגירת טעויות', d: due ? `${due} שאלות ממתינות לחזרה.` : 'אין חזרות פתוחות כרגע.', p: due ? Math.max(0, 1 - due / 50) : (seenP ? 1 : 0), go: '#practice' });
  const good = ex.filter(e => e.s >= 28).length;
  steps.push({ id: 'exams', icon: '🏁', t: `3 מבחנים ברצף ב-28+ (${good}/3)`, d: 'רק כשזה קורה – אתה מוכן. 26 זה הגבול, לא היעד.', p: ex.length === 3 && good === 3 ? 1 : good / 3, go: '#exam' });
  return steps;
}
function planCard() {
  const dl = daysLeft(), st = planSteps(), next = st.find(x => x.p < 1);
  return `<a class="card plan-card" href="#plan"><b>🗓️ מסלול למבחן${dl != null ? ` · עוד ${dl} ימים` : ''}</b>
    <div class="steps-mini">${st.map(x => `<span class="${x.p >= 1 ? 'done' : x === next ? 'cur' : ''}" title="${esc(x.t)}">${x.icon}</span>`).join('')}</div>
    ${next ? `<small>הצעד הבא: ${esc(next.t)}</small>` : '<small>✅ כל השלבים הושלמו</small>'}</a>`;
}
function plan(sub) {
  state.plan = state.plan || {};
  if (sub === 'walk') return planWalk();
  const P = pool(), dl = daysLeft(), unseen = P.filter(q => !state.items[q.id]?.seen).length;
  const perDay = dl ? Math.ceil(unseen / Math.max(1, dl)) : null;
  const m = view(`<h1>🗓️ מסלול למבחן</h1>
    <section class="card"><label>תאריך המבחן: <input type="date" id="dt" value="${state.plan.date || ''}"></label>
      ${dl != null ? `<p>נותרו <b>${dl}</b> ימים · ${unseen} שאלות שלא ראית → כ-<b>${perDay}</b> ביום.</p>
      <p class="mute">${perDay > 300 ? 'זה הרבה. סדר העדיפויות למטה בנוי כך שגם אם לא תספיק הכול – תכסה קודם את מה ששווה הכי הרבה נקודות.' : 'קצב סביר. היצמד לסדר.'}</p>` : '<p class="mute">קבע תאריך כדי לקבל קצב יומי.</p>'}
    </section>
    <ol class="steps">${planSteps().map(x => `<li class="${x.p >= 1 ? 'done' : ''}"><a href="${x.go}"><span class="si">${x.p >= 1 ? '✅' : x.icon}</span><div><b>${esc(x.t)}</b><small>${esc(x.d)}</small><span class="bar"><i style="width:${pct(x.p)}"></i></span></div></a></li>`).join('')}</ol>
    <section class="card"><h3>שגרת יום לפני מבחן (מבוססת מחקר)</h3>
      <ul class="tight"><li>בלוקים של 25 דק' עם הפסקה של 5 – הקשב יורד אחרי 20–30 דקות.</li>
      <li>פותחים כל בלוק בחזרות (🎯 תרגול חכם) – שליפה של מה שלמדת אתמול חזקה פי כמה מקריאה חוזרת.</li>
      <li>ערב לפני: מבחן מלא אחד + חזרה על "הטעויות שלי". לא ללמוד חומר חדש בלילה – לישון. השינה מקבעת את הזיכרון.</li>
      <li>במבחן: קרא את השאלה עד הסוף, סמן לעצמך את הפועל (רשאי/חייב/אסור) ואת הנסיבות (משקל, סוג דרך) – ורק אז את התשובות.</li></ul></section>`);
  m.querySelector('#dt').onchange = e => { state.plan.date = e.target.value; save(); plan(); };
}
function planWalk() {
  const P = pool(), cnt = {};
  P.forEach(q => { const k = q.k[0] || '_none'; (cnt[k] ||= []).push(q); });
  const g = lic().group;
  const rows = Object.entries(cnt).map(([k, qs]) => ({ k, qs, seen: qs.filter(q => state.items[q.id]?.seen).length, ms: masteryOf(qs), focus: C[k]?.focus.includes(g) }))
    .sort((a, b) => ((b.focus ? 1 : 0) - (a.focus ? 1 : 0)) || ((a.k === '_none') - (b.k === '_none')) || (b.qs.length - a.qs.length));
  view(`<a href="#plan" class="back">→ המסלול</a><h1>🗺️ מעבר שיטתי</h1><p class="mute">כל המאגר שלך מחולק לכללים. בכל כלל: קרא את ההסבר, הפעל את ההמחשה – ואז "עבור" על השאלות שלו. ⭐ = מיקוד לרישיון שלך.</p>
    ${rows.map(r => `<div class="walk-row"><div><b>${r.focus ? '⭐ ' : ''}${esc(C[r.k]?.title || 'שאלות כלליות (הגדרות ומנהלה)')}</b><small class="mute">${r.seen}/${r.qs.length} נראו · שליטה ${pct(r.ms)}</small><span class="bar"><i style="width:${pct(r.seen / r.qs.length)}"></i></span></div>
      <div class="row">${C[r.k] ? `<a class="btn sm ghost" href="#concept/${r.k}">💡</a>` : ''}<a class="btn sm" href="#practice/walk:${r.k}">${r.seen < r.qs.length ? 'עבור ▶' : 'חזק ↻'}</a></div></div>`).join('')}`);
}

// ------------------------------------------------------------------ numbers (מפת המספרים)
function numbers() {
  state.plan = state.plan || {}; state.plan.numbers = Date.now(); save();
  const P = pool().filter(q => /\d/.test(q.a[q.c]) && !/^\d{3}$/.test(q.a[q.c].trim()) && !q.img);
  const D = new Set(deltaPool().map(q => q.id));
  const by = {}; P.forEach(q => (by[q.k[0] || '_none'] ||= []).push(q));
  const m = view(`<h1>🔢 מפת המספרים</h1><p class="mute">כל תשובה במאגר שלך שהיא מספר – מקובצת לפי הכלל שמסביר אותה. לחץ על כרטיס כדי לחשוף. נסה קודם לשלוף, ושאל: <b>מה המספר הזה מגן עליו?</b></p>
    ${['truck', 'bus'].includes(lic().group) ? '<a class="btn" href="#sim/ladder">⚖️ קודם: סולם המשקלים</a>' : ''}
    ${Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([k, qs]) => `<h2>${esc(C[k]?.title || 'כללי')} <small class="mute">${qs.length}</small></h2>
      ${C[k] ? `<p class="hint">💡 ${esc(C[k].why)}</p>` : ''}
      ${qs.map(q => `<button class="flip ${D.has(q.id) ? 'delta' : ''}"><span>${esc(q.q)}</span><b>${esc(q.a[q.c])}</b></button>`).join('')}`).join('')}`);
  m.querySelectorAll('.flip').forEach(b => b.onclick = () => b.classList.toggle('open'));
}

// ------------------------------------------------------------------ settings
function settings() {
  const m = view(`<h1>⚙️ הגדרות</h1>
    <section class="card"><h3>רישיון</h3><p>${lic().icon} ${lic().name}</p><a class="btn" href="#onboarding">החלף רישיון</a></section>
    <section class="card"><h3>שיטת לימוד</h3>
      <label class="tog"><input type="checkbox" id="tf" ${state.settings.thinkFirst ? 'checked' : ''}> 🧠 "חשוב קודם" – להסתיר אפשרויות עד שחשבת על תשובה (שליפה פעילה)</label>
      <label class="tog"><input type="checkbox" id="cf" ${state.settings.confidence ? 'checked' : ''}> 💪 לשאול כמה אני בטוח (מזהה ניחושים וטעויות בביטחון)</label></section>
    <section class="card"><h3>נתונים</h3><button class="btn ghost" id="rs">איפוס התקדמות</button></section>
    <section class="card"><h3>מקורות ורישוי</h3><p>שאלות, תשובות ותמונות: <a href="https://data.gov.il/dataset/tqhe" target="_blank" rel="noopener">מאגר השאלות והתשובות הרשמי – משרד התחבורה והבטיחות בדרכים</a>, data.gov.il, ברישיון CC BY. הנוסח ומספרי השאלות לא שונו.</p>
      <p>שאלון A3 (אופניים חשמליים): data.gov.il (רישיון other-open).</p><p>עקרונות-העל מבוססים על "חוברת חינוך תעבורתי" של משרד התחבורה והרלב"ד. ההסברים, האבחונים וההמחשות הם של האפליקציה בלבד, אינם רשמיים, ואינם תחליף ללוח התמרורים ולתקנות התעבורה.</p><p class="mute">עובדות רגולטוריות (דרגות, מהירויות, שעות נהיגה, אלכוהול) נבדקו מול gov.il ותקנות התעבורה ב-26.11.2026. במקרה של סתירה – התשובה במאגר הרשמי קובעת.</p></section>`);
  m.querySelector('#tf').onchange = e => { state.settings.thinkFirst = e.target.checked; save(); };
  m.querySelector('#cf').onchange = e => { state.settings.confidence = e.target.checked; save(); };
  let armed = false;
  m.querySelector('#rs').onclick = e => { if (!armed) { armed = true; e.target.textContent = 'לחץ שוב לאישור איפוס'; return; } reset(); go('#home'); };
}

// ------------------------------------------------------------------ boot
(async function boot() {
  app.innerHTML = '<p class="loading">טוען את המאגר…</p>';
  Q = await (await fetch('data/questions.json')).json();
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
