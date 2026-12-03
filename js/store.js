// מצב הלומד + חזרה מרווחת (FSRS-5) + חישוב מוכנות למבחן. נשמר ב-localStorage.
const KEY = 'teoria-understand.v1';
const DAY = 86400000;
const BOX_DAYS = [0, 0.02, 1, 3, 7, 16, 35]; // מודל Leitner הישן – רק להמרת נתונים קיימים

const blank = () => ({ license: null, items: {}, mis: {}, log: [], beh: [], exams: [], hz: [], pretrip: {}, journal: { lessons: [], prior: 0, hasB: false, skills: {}, next: null, reflect: '' }, settings: { thinkFirst: true, confidence: true }, streak: { day: null, n: 0 } });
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
  for (const [id, it] of Object.entries(o.items)) {
    if (!it || typeof it !== 'object') { delete o.items[id]; continue; }
    migrateItem(it);
  }
  return o;
}

// ---------------------------------------------------------------- FSRS-5
// פרמטרי ברירת המחדל הרשמיים של FSRS-5 (open-spaced-repetition), שימור רצוי 0.9
export const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
export const RETENTION = 0.9;
const DECAY = -0.5, FACTOR = 19 / 81; // R(t=S) = 0.9
const MAX_IVL = 365, RELEARN_MIN = 30; // טעות: חזרה בעוד חצי שעה (באותו סשן), כמו קודם
export const AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;
const clampD = d => Math.min(10, Math.max(1, d));
const initS = g => W[g - 1];
const initD = g => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);
// הסתברות לשליפה אחרי t ימים ביציבות S
export const forgetting = (t, S) => Math.pow(1 + FACTOR * Math.max(0, t) / S, DECAY);
// מרווח (ימים) שבו R יורד לשימור הרצוי. עם 0.9 – בדיוק S
export const nextInterval = S => Math.min(MAX_IVL, Math.max(1, Math.round(S / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1))));
function nextD(D, g) {
  const d = D - W[6] * (g - 3);
  const damped = D + (d - D) * (10 - D) / 9; // ריסון ליניארי (FSRS-5)
  return clampD(W[7] * initD(EASY) + (1 - W[7]) * damped); // חזרה לממוצע
}
function recallS(D, S, R, g) {
  const hard = g === HARD ? W[15] : 1, easy = g === EASY ? W[16] : 1;
  return S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * hard * easy);
}
function forgetS(D, S, R) {
  return Math.min(S, W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
}
const shortS = (S, g) => S * Math.exp(W[17] * (g - 3 + W[18])); // חזרה באותו יום

// תשובה + ביטחון → דירוג. conf: 0 ניחוש, 1 די בטוח, 2 בטוח, null/-1 לא נמדד (מבחן)
export function ratingOf(correct, conf) {
  if (!correct) return AGAIN;
  if (conf === 0) return HARD;   // הצלחה בניחוש: ההבנה לא הוכחה
  if (conf === 2) return EASY;
  return GOOD;
}

// עדכון פריט לפי דירוג (פונקציה טהורה על האובייקט; now במילישניות)
export function review(it, g, now = Date.now()) {
  migrateItem(it);
  const t = it.last ? (now - it.last) / DAY : 0;
  if (!it.reps || !(it.s > 0)) { it.s = initS(g); it.d = initD(g); }
  else {
    const R = forgetting(t, it.s);
    if (t < 1) it.s = shortS(it.s, g);
    else it.s = g === AGAIN ? forgetS(it.d, it.s, R) : recallS(it.d, it.s, R, g);
    it.d = nextD(it.d, g);
  }
  it.s = Math.max(0.1, Math.min(36500, it.s));
  it.reps = (it.reps || 0) + 1;
  if (g === AGAIN) it.lapses = (it.lapses || 0) + 1;
  it.due = now + (g === AGAIN ? RELEARN_MIN * 60000 : nextInterval(it.s) * DAY);
  it.last = now;
  it.box = boxOf(it, g === AGAIN);
  return it;
}

// "תיבה" נגזרת – לתאימות לאחור (גיבויים, מסכים ישנים). לא משמשת לתזמון.
function boxOf(it, lapsed = false) {
  if (!it.reps) return 0;
  if (lapsed) return 1;
  const S = it.s, b = S < 1 ? 1 : S < 3 ? 2 : S < 7 ? 3 : S < 16 ? 4 : S < 35 ? 5 : 6;
  return Math.max(1, Math.min(b, 2 * it.reps)); // שליטה דורשת הוכחה חוזרת, לא תשובה אחת
}

// המרת פריט ישן (Leitner) ל-FSRS בלי לאבד התקדמות: היציבות ≈ המרווח שהיה, הקושי לפי שיעור הטעויות
function migrateItem(it) {
  for (const k of ['box', 'due', 'seen', 'ok', 'bad', 'last']) if (!Number.isFinite(it[k])) it[k] = 0;
  if (!Array.isArray(it.conf)) it.conf = [];
  if (Number.isFinite(it.reps)) { // כבר FSRS
    if (!Number.isFinite(it.s) || it.s < 0) it.s = 0;
    if (!Number.isFinite(it.d)) it.d = 0;
    if (!Number.isFinite(it.lapses)) it.lapses = 0;
    return it;
  }
  if (!it.seen) { it.s = 0; it.d = 0; it.reps = 0; it.lapses = 0; return it; }
  const box = Math.max(1, Math.min(6, it.box | 0));
  it.s = box === 1 ? 0.5 : BOX_DAYS[box];
  it.d = clampD(2 + 8 * (it.bad + 0.5) / (it.seen + 1));
  it.reps = it.seen; it.lapses = it.bad;
  if (!it.due) it.due = (it.last || Date.now()) + it.s * DAY;
  return it;
}

export function retrievability(id, now = Date.now()) {
  const it = S.items[id];
  if (!it?.reps || !(it.s > 0)) return 0;
  return forgetting((now - (it.last || now)) / DAY, it.s);
}
export const isMastered = id => (S.items[id]?.box || 0) >= 4;

let S;
try { S = normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = blank(); }
export const state = S;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
export function reset() { S.items = {}; S.mis = {}; S.log = []; S.beh = []; S.exams = []; S.hz = []; S.plan = {}; save(); }
// החלפת כל המצב (שחזור מגיבוי). היומן והפרופיל נשמרים מהגיבוי.
export function replaceState(n) { const o = normalize(n); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, o); save(); }

// יומן התנהגות: זמנים, שינויי תשובה, ביטחון, ביקורים חוזרים – לניתוח דפוסי חשיבה
export function logAttempt(e) { S.beh.push(e); if (S.beh.length > 1500) S.beh.splice(0, S.beh.length - 1500); save(); }

export function item(id) { return S.items[id] || (S.items[id] = { box: 0, due: 0, seen: 0, ok: 0, bad: 0, conf: [], last: 0, s: 0, d: 0, reps: 0, lapses: 0 }); }

// conf: 0 ניחוש, 1 די בטוח, 2 בטוח
export function record(q, correct, conf, chosenText) {
  const it = migrateItem(item(q.id)), now = Date.now();
  it.seen++;
  if (correct) it.ok++; else it.bad++;
  review(it, ratingOf(correct, conf), now);
  it.conf.push(conf ?? -1); if (it.conf.length > 6) it.conf.shift();
  S.log.push({ id: q.id, ok: correct ? 1 : 0, c: conf ?? -1, t: now });
  if (S.log.length > 4000) S.log.splice(0, S.log.length - 4000);
  const d = new Date(now).toDateString();
  if (S.streak.day !== d) { const y = new Date(now - DAY).toDateString(); S.streak.n = S.streak.day === y ? S.streak.n + 1 : 1; S.streak.day = d; }
  save();
}

export function recordMis(id, conceptId) {
  const m = S.mis[id] || (S.mis[id] = { n: 0, fixed: 0, last: 0, concept: conceptId });
  m.n++; m.last = Date.now(); save();
}

// הסתברות לתשובה נכונה לשאלה (הערכה): לא נראתה → 0.55.
// אחרת: שליפה לפי FSRS (עם רצפת ניחוש של 1 מ-4) משוקללת עם הדיוק בפועל
export function pCorrect(id) {
  const it = S.items[id];
  if (!it || !it.seen) return 0.55;
  const base = 0.25 + 0.75 * retrievability(id);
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

// שליטה: התקדמות ביציבות (תיבה נגזרת, 4 = יציבות של שבוע+ שהוכחה פעמיים), מוכפלת בשליפה הנוכחית – מה שנשכח יורד
export function masteryOf(qs) {
  if (!qs.length) return 0;
  const now = Date.now();
  return qs.reduce((s, q) => {
    const it = S.items[q.id]; if (!it?.reps) return s;
    return s + Math.min(1, (it.box || 0) / 4) * Math.min(1, retrievability(q.id, now) / RETENTION);
  }, 0) / qs.length;
}
