// מצב הלומד + חזרה מרווחת (Leitner) + חישוב מוכנות למבחן. נשמר ב-localStorage.
const KEY = 'teoria-understand.v1';
const DAY = 86400000;
const BOX_DAYS = [0, 0.02, 1, 3, 7, 16, 35]; // תיבה 1 ≈ חצי שעה (חזרה באותו סשן)

const blank = () => ({ license: null, items: {}, mis: {}, log: [], beh: [], exams: [], hz: [], journal: { lessons: [], prior: 0, hasB: false, skills: {}, next: null, reflect: '' }, settings: { thinkFirst: true, confidence: true }, streak: { day: null, n: 0 } });
// הגנה מפני נתונים חלקיים/ישנים/מיובאים: כל שדה במבנה הנכון
function normalize(raw) {
  const o = Object.assign(blank(), raw && typeof raw === 'object' ? raw : {});
  for (const [k, v] of Object.entries(blank())) {
    if (k === 'license') continue;
    if (o[k] === null || typeof o[k] !== typeof v || Array.isArray(o[k]) !== Array.isArray(v)) o[k] = v;
  }
  o.settings = Object.assign(blank().settings, o.settings);
  o.journal = Object.assign(blank().journal, o.journal);
  if (!Array.isArray(o.journal.lessons)) o.journal.lessons = [];
  if (!o.journal.skills || typeof o.journal.skills !== 'object' || Array.isArray(o.journal.skills)) o.journal.skills = {};
  if (o.license != null && typeof o.license !== 'string') o.license = null;
  return o;
}
let S;
try { S = normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = blank(); }
export const state = S;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
export function reset() { S.items = {}; S.mis = {}; S.log = []; S.beh = []; S.exams = []; S.hz = []; S.plan = {}; save(); }
// החלפת כל המצב (שחזור מגיבוי). היומן והפרופיל נשמרים מהגיבוי.
export function replaceState(n) { const o = normalize(n); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, o); save(); }

// יומן התנהגות: זמנים, שינויי תשובה, ביטחון, ביקורים חוזרים – לניתוח דפוסי חשיבה
export function logAttempt(e) { S.beh.push(e); if (S.beh.length > 1500) S.beh.splice(0, S.beh.length - 1500); save(); }

export function item(id) { return S.items[id] || (S.items[id] = { box: 0, due: 0, seen: 0, ok: 0, bad: 0, conf: [], last: 0 }); }

// conf: 0 ניחוש, 1 די בטוח, 2 בטוח
export function record(q, correct, conf, chosenText) {
  const it = item(q.id), now = Date.now();
  it.seen++; it.last = now;
  if (correct) {
    it.ok++;
    // הצלחה בניחוש לא מקדמת הרבה – ההבנה לא הוכחה
    it.box = conf === 0 ? Math.max(1, it.box) : Math.min(6, it.box + (conf === 2 ? 2 : 1));
  } else { it.bad++; it.box = 1; }
  it.due = now + BOX_DAYS[it.box] * DAY;
  it.conf.push(conf ?? -1); if (it.conf.length > 6) it.conf.shift();
  S.log.push({ id: q.id, ok: correct ? 1 : 0, c: conf ?? -1, t: now });
  if (S.log.length > 4000) S.log.splice(0, S.log.length - 4000);
  const d = new Date().toDateString();
  if (S.streak.day !== d) { const y = new Date(now - DAY).toDateString(); S.streak.n = S.streak.day === y ? S.streak.n + 1 : 1; S.streak.day = d; }
  save();
}

export function recordMis(id, conceptId) {
  const m = S.mis[id] || (S.mis[id] = { n: 0, fixed: 0, last: 0, concept: conceptId });
  m.n++; m.last = Date.now(); save();
}

// הסתברות לתשובה נכונה לשאלה (הערכה): לא נראתה → 0.55; אחרת לפי תיבה והיסטוריה
export function pCorrect(id) {
  const it = S.items[id];
  if (!it || !it.seen) return 0.55;
  const base = [0.5, 0.55, 0.7, 0.82, 0.9, 0.95, 0.97][it.box];
  const acc = (it.ok + 1) / (it.seen + 2);
  return Math.min(0.98, 0.5 * base + 0.5 * acc);
}

// P(X ≥ 26 מתוך 30) לפי ממוצע p במאגר (קירוב בינומי)
export function passProbability(pool) {
  if (!pool.length) return 0;
  const p = pool.reduce((s, q) => s + pCorrect(q.id), 0) / pool.length;
  let tot = 0;
  for (let k = 26; k <= 30; k++) tot += binom(30, k) * p ** k * (1 - p) ** (30 - k);
  return { pass: tot, p };
}
function binom(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }

export function masteryOf(qs) {
  if (!qs.length) return 0;
  return qs.reduce((s, q) => s + (S.items[q.id]?.box >= 4 ? 1 : (S.items[q.id]?.box || 0) / 4), 0) / qs.length;
}
