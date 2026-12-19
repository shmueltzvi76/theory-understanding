// מצב הלומד + חזרה מרווחת (FSRS-5) + חישוב מוכנות למבחן. נשמר ב-localStorage.
const KEY = 'teoria-understand.v1';
const DAY = 86400000;
const BOX_DAYS = [0, 0.02, 1, 3, 7, 16, 35]; // מודל Leitner הישן – רק להמרת נתונים קיימים

const blank = () => ({ license: null, items: {}, mis: {}, log: [], beh: [], exams: [], hz: [], pretrip: {}, journal: { lessons: [], prior: 0, hasB: false, skills: {}, next: null, reflect: '' }, settings: { thinkFirst: false, confidence: true }, streak: { day: null, n: 0 }, journey: { v: 2, by: {}, fast: {} }, learned: [], ui: {}, tracks: { ex: {}, en: {} }, weave: { used: [], seen: [], br: {}, rq: {} }, acq: { g: [], n: [], t: [] } });
// השדות העליונים היחידים שהאפליקציה מכירה. כל מפתח אחר בגיבוי (כולל __proto__) לא מועתק
const TOP = ['license', 'items', 'mis', 'log', 'beh', 'exams', 'hz', 'pretrip', 'journal', 'settings', 'streak', 'profile', 'plan', 'journey', 'learned', 'ui', 'tracks', 'weave', 'acq'];
// הגנה מפני נתונים חלקיים/ישנים/מיובאים: כל שדה במבנה הנכון
function normalize(raw) {
  const src = plainObj(raw) ? raw : {}, o = blank();
  for (const k of TOP) if (Object.hasOwn(src, k)) o[k] = src[k];
  for (const [k, v] of Object.entries(blank())) {
    if (k === 'license') continue;
    if (o[k] === null || typeof o[k] !== typeof v || Array.isArray(o[k]) !== Array.isArray(v)) o[k] = v;
  }
  if (o.license != null && typeof o.license !== 'string') o.license = null;
  sanitizeTyped(o);
  return o;
}

// ---------------------------------------------------------------- טיפוסים קשיחים
// כל ערך שמוצג במסך חייב להיות מהסוג הצפוי. נתון מגיבוי מיובא או מ-localStorage שעבר שינוי
// לא יכול להכניס מחרוזת (ולכן גם HTML) למקום שבו מצופה מספר. ערך לא תקין – נמחק או מוחלף בברירת מחדל.
const fin = (v, d, lo = -Infinity, hi = Infinity) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const int = (v, d, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi ? v : d;
const str = (v, max, re) => typeof v === 'string' && v.length <= max && (!re || re.test(v)) ? v : undefined;
const bool = v => typeof v === 'boolean' ? v : undefined;
function plainObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
// תאריך אמיתי בלבד: "2026-99-99" תואם את התבנית אבל אינו תאריך (Invalid Date במסך)
const realDay = v => { const [y, m, d] = v.slice(0, 10).split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const DATE = { test: v => /^\d{4}-\d{2}-\d{2}$/.test(v) && realDay(v) }, DTL = { test: v => /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(v) && realDay(v) }, HM = /^\d{2}:\d{2}$/, ID = /^[\w-]{1,24}$/;
const QID = /^e?\d{1,6}$/; // מזהה שאלה: מספר במאגר, או e+מספר בשאלון A3
const SAFE = k => k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const SCALES = ['1', '1.12', '1.25'], GOALS = [15, 30, 50, 80, 120];
export const LEVELS = ['zero', 'some', 'prior', 'test']; // שאלת הרמה: מאפס, קצת ידע, רישיון אחר/למד בעבר, בדיקה
export const NOTE_MODES = ['always', 'practice', 'auto'], THEMES = ['auto', 'day', 'dark', 'night', 'car'];
const ents = v => plainObj(v) ? Object.entries(v).filter(([k]) => SAFE(k)) : [];
function pick(src, spec) { const out = {}; for (const [k, f] of Object.entries(spec)) { const v = f(plainObj(src) && Object.hasOwn(src, k) ? src[k] : undefined); if (v !== undefined) out[k] = v; } return out; }
function sanitizeTyped(o) {
  o.settings = pick(o.settings, { thinkFirst: bool, confidence: bool, autoRead: bool, sound: bool, vibrate: bool, focusTimer: bool, writeMode: bool,
    // readDelay נשמר בהגדרות כבוליאני (מתג); מספר מגרסה ישנה נשאר מספר
    readDelay: v => typeof v === 'boolean' ? v : fin(v, undefined, 0, 60),
    focusMin: v => fin(v, undefined, 5, 120),
    ttsRate: v => fin(v, undefined, 0.5, 2),
    // הקראה: קול (שם מהדפדפן), גובה, עוצמה, הקראה אוטומטית של אפשרויות/הסבר, הדגשת המשפט המוקרא
    ttsVoice: v => str(v, 100), ttsSrc: v => v === 'device' || v === 'rec' ? v : undefined, ttsRecVoice: v => /^[a-z]{2,12}$/.test(v) ? v : undefined, ttsPitch: v => fin(v, undefined, 0.5, 2), ttsVol: v => fin(v, undefined, 0, 1),
    readOpts: bool, readFb: bool, ttsHi: bool,
    volume: v => fin(v, undefined, 0, 1), remindAt: v => str(v, 5, HM),
    // הערות מתחת לתמונות (always / practice / auto) ומצב תצוגה (auto / day / dark / night / car): רק ערכים מהרשימה
    imgNotes: v => NOTE_MODES.includes(v) ? v : undefined, theme: v => THEMES.includes(v) ? v : undefined });
  // "חשוב קודם": כבוי למשתמש חדש (פחות נגיעות לשאלה). מי ששמר הגדרה – נשארת כפי שהיא
  if (o.settings.thinkFirst === undefined) o.settings.thinkFirst = false;
  if (o.settings.confidence === undefined) o.settings.confidence = true;
  if (plainObj(o.profile)) {
    o.profile = pick(o.profile, {
      name: v => typeof v === 'string' ? v.trim().slice(0, 24) || undefined : undefined,
      scale: v => SCALES.includes(String(v)) ? String(v) : undefined, // רק הגדלים שבתפריט
      goal: v => GOALS.includes(+v) && (typeof v === 'number' || typeof v === 'string') ? +v : undefined });
  } else delete o.profile;
  if (plainObj(o.plan)) {
    o.plan = pick(o.plan, { date: v => str(v, 10, DATE), sup: v => { const e = pick(v, { m: fin, p: fin, d: fin, no: fin, e: fin, k: x => /^[a-z]{2,10}$/.test(x) ? x : undefined }); return Object.keys(e).length ? e : undefined; }, out: v => { const e = pick(v, { d: x => str(x, 10, DATE), r: x => ['p', 'f', 'x'].includes(x) ? x : undefined, e: x => ['y', 'n'].includes(x) ? x : undefined }); return e.d && e.r ? e : undefined; }, diag: v => fin(v), ladder: v => fin(v), numbers: v => fin(v),
      check: v => plainObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => /^\d{1,2}$/.test(k) && typeof x === 'boolean')) : undefined,
      eve: v => { const e = pick(v, { t: x => fin(x), s: x => int(x, undefined, 0, 30), wrong: x => int(x, undefined, 0, 30), fixed: x => int(x, undefined, 0, 30) }); return 't' in e && 's' in e ? { wrong: 0, fixed: 0, ...e } : undefined; } });
  } else delete o.plan;
  // מסלול הלמידה: התקדמות בתחנות ובבחנים, לכל רישיון בנפרד. מזהים בלבד, בלי טקסט חופשי
  const ids = v => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && QID.test(x)))].slice(0, 400) : [];
  const J0 = o.journey;
  // v: גרסת סדר התחנות (js/journey.js JOURNEY_V). חסר = נתונים מהמסלול הקודם, שהאפליקציה ממירה לפי מזהה שאלה
  // lvl: תשובת שאלת הרמה. fast[רישיון]: המסלול המהיר – st כמו במסלול המלא, on = נבחר, pl = ציון בדיקת הרמה (%)
  o.journey = { by: {}, fast: {} };
  if (int(J0.v, 0, 1, 99)) o.journey.v = J0.v;
  if (fin(J0.intro) !== undefined) o.journey.intro = fin(J0.intro);
  if (LEVELS.includes(J0.lvl)) o.journey.lvl = J0.lvl;
  const stOf = src => {
    const st = {};
    for (const [n, r] of ents(src)) if (/^\d{1,2}$/.test(n) && plainObj(r)) {
      const a = ids(r.a), w = ids(r.w).filter(x => a.includes(x)), m = ids(r.m).filter(x => a.includes(x));
      const x = ids(r.x).filter(id => !a.includes(id)).slice(0, 60); // שאלות העברה לתיקון (מחוץ לתחנה)
      st[n] = { a, w, m, ...(x.length ? { x } : {}), ...(fin(r.d) !== undefined ? { d: fin(r.d) } : {}) };
    }
    return st;
  };
  // בחנים שבועיים (w1..w4) – לכל מסלול בנפרד (המלא והמהיר)
  const cpOf = c => { const cp = {};
    for (const [k, r] of ents(c)) if (/^w\d$/.test(k) && plainObj(r)) {
      const e = pick(r, { s: x => int(x, undefined, 0, 30), n: x => int(x, undefined, 1, 30), b: x => int(x, undefined, 0, 30), t: x => fin(x) });
      if ('s' in e && 'n' in e && 't' in e && e.s <= e.n) cp[k] = { ...e, b: Math.min(e.n, Math.max(e.b ?? 0, e.s)) };
    }
    return cp; };
  for (const [lic, v] of ents(J0.fast).filter(([k, v]) => ID.test(k) && plainObj(v)).slice(0, 16)) {
    const pl = int(v.pl, undefined, 0, 100), cp = cpOf(v.cp);
    o.journey.fast[lic] = { st: stOf(v.st), ...(Object.keys(cp).length ? { cp } : {}), ...(v.on === 1 ? { on: 1 } : {}), ...(pl !== undefined ? { pl } : {}) };
  }
  for (const [lic, v] of ents(J0.by).filter(([k, v]) => ID.test(k) && plainObj(v)).slice(0, 16)) {
    o.journey.by[lic] = { st: stOf(v.st), cp: cpOf(v.cp) };
  }
  // מסלול המבחנים הנוסף (לפי רישיון ותחנה) ומסלול ההעשרה (סימון "סיימתי" וציון הבדיקה העצמית). מזהים ומספרים בלבד
  const T0 = o.tracks;
  o.tracks = { ex: {}, en: {} };
  for (const [lic, v] of ents(T0.ex).filter(([k, v]) => ID.test(k) && plainObj(v)).slice(0, 16)) {
    const m = {};
    for (const [sid, r] of ents(v).filter(([k, r]) => ID.test(k) && plainObj(r)).slice(0, 40)) {
      const e = pick(r, { s: x => int(x, undefined, 0, 60), n: x => int(x, undefined, 1, 60), bp: x => int(x, undefined, 0, 100), a: x => int(x, undefined, 1, 1e6), t: x => fin(x), ok: x => x === 1 ? 1 : undefined });
      if ('s' in e && 'n' in e && 't' in e && e.s <= e.n) m[sid] = { a: 1, ...e, bp: Math.max(e.bp ?? 0, Math.round(100 * e.s / e.n)) };
    }
    o.tracks.ex[lic] = m;
  }
  for (const [eid, r] of ents(T0.en).filter(([k, r]) => ID.test(k) && plainObj(r)).slice(0, 60)) {
    const e = pick(r, { d: x => fin(x), q: x => int(x, undefined, 0, 3) });
    if (Object.keys(e).length) o.tracks.en[eid] = e;
  }
  // שזירה (js/weave.js): כלים שנוסו/הוצגו בהפסקה פעילה, החלטות הפסקה לכל גבול חלק, ותרגול משחק הכללים. מזהים ומספרים בלבד
  const W0 = o.weave, TK = /^[a-z]+(:[\w-]{1,24})?$/;
  const keys = v => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && TK.test(x)))].slice(0, 60) : [];
  o.weave = { used: keys(W0.used), seen: keys(W0.seen), br: {}, rq: {} };
  if (int(W0.best, 0, 0, 1e6) > 0) o.weave.best = W0.best;
  for (const [k, v] of ents(W0.br).filter(([k]) => /^[\w-]{1,24}:\d{1,2}:\d{1,2}$/.test(k)).slice(-300)) if (typeof v === 'string' && /^[a-z]+(:[\w-]{1,24})?[+?-]$/.test(v)) o.weave.br[k] = v;
  for (const [k, v] of ents(W0.rq).filter(([k, v]) => /^[\w-]{1,40}$/.test(k) && plainObj(v)).slice(0, 200)) {
    const e = pick(v, { n: x => int(x, undefined, 0, 1e6), ok: x => int(x, undefined, 0, 1e6), m: x => fin(x), g: x => fin(x), t: x => fin(x) });
    if ('n' in e) o.weave.rq[k] = { ok: 0, ...e, ok: Math.min(e.n, e.ok ?? 0) };
  }
  o.exams = o.exams.filter(plainObj).map(e => pick(e, { t: x => fin(x), s: x => int(x, undefined, 0, 30), audio: x => x === 1 ? 1 : undefined, lic: x => str(x, 24, ID) })).filter(e => 't' in e && 's' in e).slice(-500);
  o.hz = o.hz.filter(plainObj).map(h => pick(h, { id: x => str(x, 24, ID), score: x => fin(x, undefined, 0, 5), t: x => fin(x) })).filter(h => h.id && 'score' in h).slice(-200);
  o.log = o.log.filter(plainObj).map(e => pick(e, { id: x => typeof x === 'number' ? fin(x) : str(x, 12, QID), ok: x => x === 1 ? 1 : x === 0 ? 0 : undefined, c: x => fin(x, -1, -1, 2), t: x => fin(x) })).filter(e => e.id !== undefined && 't' in e && 'ok' in e).slice(-20000);
  const num = x => fin(x), numOrNull = x => x === null ? null : fin(x);
  o.beh = o.beh.filter(plainObj).map(e => pick(e, { id: x => typeof x === 'number' ? fin(x) : str(x, 12, QID), topic: x => str(x, 24, ID), mode: x => x === 'exam' || x === 'practice' ? x : undefined,
    ok: bool, conf: x => fin(x, -1, -1, 2), pos: numOrNull, first: num, total: num, visits: num, changes: num, r2w: bool, w2r: bool, len: num, img: bool, t: num }))
    .filter(e => e.id !== undefined && 't' in e).slice(-1500);
  o.streak = { day: str(o.streak?.day, 40) ?? null, n: int(o.streak?.n, 0, 0, 100000) };
  const J = o.journal;
  o.journal = { prior: Math.round(fin(J.prior, 0, 0, 200)), hasB: J.hasB === true, next: str(J.next, 16, DTL) ?? null, reflect: str(J.reflect, 2000) ?? '',
    skills: Object.fromEntries(ents(J.skills).filter(([k, v]) => k.length <= 120 && [0, 1, 2].includes(v))),
    lessons: (Array.isArray(J.lessons) ? J.lessons : []).filter(plainObj).map(l => pick(l, { d: x => str(x, 10, DATE), min: x => fin(x, undefined, 20, 240), w: x => str(x, 120), n: x => str(x, 400) })).filter(l => l.d && l.min).slice(-400) };
  o.mis = Object.fromEntries(ents(o.mis).filter(([k, v]) => k.length <= 60 && plainObj(v))
    .map(([k, v]) => [k, { n: int(v.n, 0, 0, 1e9), fixed: int(v.fixed, 0, 0, 1e9), last: fin(v.last, 0), concept: str(v.concept, 60) ?? null }]));
  o.pretrip = Object.fromEntries(ents(o.pretrip).filter(([k, v]) => ID.test(k) && plainObj(v))
    .map(([k, v]) => [k, { ...(typeof v.air === 'boolean' ? { air: v.air } : {}), done: Object.fromEntries(ents(v.done).filter(([i, x]) => i.length <= 60 && x === 1)) }]));
  const items = {};
  for (const [k, it] of ents(o.items)) {
    if (!QID.test(k) || !plainObj(it)) continue;
    const x = pick(it, { box: num, due: num, seen: num, ok: num, bad: num, last: num, s: num, d: num, reps: num, lapses: num, conf: v => Array.isArray(v) ? v.filter(c => [-1, 0, 1, 2].includes(c)).slice(-6) : undefined });
    items[k] = migrateItem(x);
  }
  o.items = items;
  // כללים שהלומד סימן "למדתי" (מסלול כללי המיקוד) + דגלי ממשק (התקנה, פתיחות). מזהים ומספרים בלבד
  o.learned = [...new Set(o.learned.filter(x => typeof x === 'string' && /^[\w-]{1,40}$/.test(x) && SAFE(x)))].slice(0, 300);
  // "מה שכבר רכשת": מונחי מילון (g), שורות במפת המספרים (n = מזהה שאלה) וכלים שהשתמשת בהם (t = מפתח כלי). רשימות מזהים בלבד
  const A0 = o.acq, KT = /^[a-z]+(:[\w-]{1,24})?$/;
  const terms = v => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && x.length <= 40 && x.trim() && SAFE(x) && !/[<>&"'\u0000-\u001f]/.test(x)))].slice(0, 400) : [];
  o.acq = { g: terms(A0.g), n: ids(A0.n), t: Array.isArray(A0.t) ? [...new Set(A0.t.filter(x => typeof x === 'string' && KT.test(x)))].slice(0, 80) : [] };
  // noteGone: ההודעה "מעכשיו המבחנים בלי הערות" כבר הוצגה; carTip: תזכורת "רק כנוסע" כבר הוצגה
  o.ui = pick(o.ui, { instOff: v => fin(v), opens: v => int(v, undefined, 0, 1e6), noteGone: v => v === 1 ? 1 : undefined, carTip: v => v === 1 ? 1 : undefined });
  if (o.license != null && !ID.test(o.license)) o.license = null;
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

let S, raw = null;
// נתונים שמורים פגומים (למשל JSON קטוע): לא מוחקים בשקט. העותק הגולמי נשמר במפתח נפרד לפני שמתחילים מחדש,
// והאפליקציה מציגה הודעה עם אפשרות לייצא אותו (corruptRaw)
const CORRUPT_KEY = KEY + '.corrupt';
try { raw = localStorage.getItem(KEY); S = normalize(JSON.parse(raw || '{}')); }
catch { S = blank(); try { if (raw && !localStorage.getItem(CORRUPT_KEY)) localStorage.setItem(CORRUPT_KEY, raw); } catch {} }
export const state = S;
export function corruptRaw() { try { return localStorage.getItem(CORRUPT_KEY); } catch { return null; } }
export function dropCorrupt() { try { localStorage.removeItem(CORRUPT_KEY); } catch {} }
// שתי לשוניות: לשונית אחרת שמרה – טוענים את המצב שלה לכאן (בלי לשמור), כדי שהשמירה הבאה כאן לא תדרוס אותה
export function syncFromStorage() {
  try { const n = normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, n); return true; } catch { return false; }
}
// שמירה. אחסון מלא: מקצצים את היומנים הגדולים (התנהגות, היסטוריית תשובות) ומנסים שוב;
// אם עדיין נכשל – מודיעים לאפליקציה (אירוע) כדי שתציג אזהרה קבועה ולא תאבד נתונים בשקט.
let storageWarned = false;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch {}
  for (const [beh, log] of [[500, 2000], [100, 500]]) {
    if (S.beh.length > beh) S.beh.splice(0, S.beh.length - beh);
    if (S.log.length > log) S.log.splice(0, S.log.length - log);
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch {}
  }
  if (!storageWarned) { storageWarned = true; try { dispatchEvent(new CustomEvent('teoria:storage-full')); } catch {} }
  return false;
}
// איפוס הכול: כל שדה של למידה חוזר לערך של blank() (שאלות, טעויות, יומני תשובות, מבחנים, תפיסת סיכונים, בדיקה לפני נסיעה,
// רצף, כללים, מסלול, שזירה, מסלולי מבחנים והעשרה, "רכשת") + מבחן מושהה. נשמרים: רישיון, הגדרות, דגלי ממשק,
// ההכוונה הראשונה, תאריך המבחן ורשימת ההכנה, השם והיומן. withJournal: גם היומן, הפרופיל (שם ויעד) ותאריך המבחן
export function reset({ withJournal = false } = {}) {
  const b = blank(), keep = withJournal ? {} : pick(S.plan, { date: v => str(v, 10, DATE), check: v => plainObj(v) ? v : undefined });
  for (const k of ['items', 'mis', 'log', 'beh', 'exams', 'hz', 'pretrip', 'streak', 'learned', 'tracks', 'weave', 'acq']) S[k] = b[k];
  // המסלול: ההתקדמות בשני המסלולים מתאפסת. נשמרים: גרסת הסדר, ההכוונה, תשובת שאלת הרמה, והמסלול שנבחר (מלא/מהיר) לכל רישיון
  const J = S.journey || {}, fast = {};
  for (const [lic, f] of Object.entries(J.fast || {})) if (f?.on === 1) fast[lic] = { st: {}, on: 1 };
  S.journey = { v: J.v ?? 2, by: {}, fast, ...(J.intro ? { intro: J.intro } : {}), ...(J.lvl ? { lvl: J.lvl } : {}) };
  S.plan = keep;
  if (S.ui) delete S.ui.noteGone; // "מעכשיו בלי הערות" נקבע לפי מספר המבחנים, שהתאפס
  if (withJournal) { S.journal = b.journal; if (S.profile) { delete S.profile.name; delete S.profile.goal; } }
  clearExamDraft(); save();
}
// מחיקת ההיסטוריה של שאלות מסוימות: מצב החזרה המרווחת שלהן, ורשומות התשובות והזמנים שלהן
export function dropQuestions(ids) {
  const set = new Set(ids);
  for (const id of set) delete S.items[id];
  S.log = S.log.filter(e => !set.has(String(e.id)));
  S.beh = S.beh.filter(e => !set.has(String(e.id)));
}
const yesterday = (now = Date.now()) => { const d = new Date(now); d.setDate(d.getDate() - 1); return d.toDateString(); };
// הרצף להצגה: רק אם היום האחרון שנלמד הוא היום או אתמול; אחרת הרצף כבר נשבר
export function streakNow(now = Date.now()) {
  const d = S.streak.day;
  return d === new Date(now).toDateString() || d === yesterday(now) ? S.streak.n || 0 : 0;
}

// ---------------------------------------------------------------- מבחן בתהליך (מפתח נפרד): שורד רענון וסגירה
const EXAM_KEY = 'teoria-understand.exam';
export function saveExamDraft(d) { try { localStorage.setItem(EXAM_KEY, JSON.stringify(d)); } catch {} }
export function clearExamDraft() { try { localStorage.removeItem(EXAM_KEY); } catch {} }
// טיוטה תקינה בלבד, לרישיון הנוכחי ולפני תום הזמן; אחרת null (וטיוטה שפגה נמחקת)
// allowExpired: מבחן שהזמן שלו נגמר כשהאפליקציה הייתה סגורה (עד 7 ימים) – מוחזר עם expired, כדי להגיש ולשמור ציון
export function loadExamDraft(now = Date.now(), allowExpired = false) {
  let d; try { d = JSON.parse(localStorage.getItem(EXAM_KEY) || 'null'); } catch { d = null; }
  if (!plainObj(d)) return null;
  // מסלול המבחנים (kind 'trk'): עד 60 שאלות ו-80 דקות (מרתון); cp = מזהה התחנה
  const trk = d.kind === 'trk' && typeof d.cp === 'string' && ID.test(d.cp);
  const ids = Array.isArray(d.ids) && d.ids.length >= 1 && d.ids.length <= (trk ? 60 : 30) && d.ids.every(x => typeof x === 'string' && QID.test(x)) ? d.ids : null;
  // מבחן מושהה של רישיון אחר: לא מוחקים (חזרה לרישיון ההוא תציע להמשיך אותו)
  if (ids && Number.isFinite(d.end) && d.lic !== S.license && typeof d.lic === 'string') return null;
  if (!ids || d.lic !== S.license || !Number.isFinite(d.end)) { clearExamDraft(); return null; }
  if (d.end > now + (trk ? 81 : 41) * 60000 || d.end <= now - 7 * 864e5) { clearExamDraft(); return null; }
  if (d.end <= now && !allowExpired) return null;
  const n = ids.length, arr = (a, f) => Array.from({ length: n }, (_, k) => f(Array.isArray(a) ? a[k] : undefined));
  return { lic: d.lic, ids, end: d.end, i: int(d.i, 0, 0, n - 1), audio: d.audio === true, kind: trk ? 'trk' : d.kind === 'eve' || d.kind === 'cp' || d.kind === 'lvl' ? d.kind : 'exam', ...(trk ? { cp: d.cp } : d.kind === 'cp' && /^w\d$/.test(d.cp) ? { cp: d.cp } : {}),
    ans: arr(d.ans, v => int(v, null, 0, 3)), flags: arr(d.flags, v => v === true), ...(d.end <= now ? { expired: true } : {}) };
}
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
  if (S.streak.day !== d) { S.streak.n = S.streak.day === yesterday(now) ? S.streak.n + 1 : 1; S.streak.day = d; }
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
