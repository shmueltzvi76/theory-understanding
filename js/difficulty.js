// מדד קושי לשאלה (0 קל – 1 קשה). דטרמיניסטי ומוסבר: סכום משוקלל של 8 תכונות, כל אחת בין 0 ל-1.
// הקלט היחיד: השאלה עצמה + המאגר המלא (לספירת שכיחות תמרור). בלי נתונים שנטענים ברקע, בלי אקראיות,
// ולכן אותה שאלה מקבלת תמיד אותו ציון – והמסלול שנבנה ממנו יציב (ההתקדמות נשמרת לפי מספר תחנה).
// הקובץ טהור (ללא DOM): נבדק גם ב-Node.
//
// התכונות והמשקלים (סכום המשקלים = 1):
//   topic   0.24  בסיס הנושא: תמרורים נפוצים וכללי יסוד קלים; מספרים, משקלים, חוקי רישיון ורכב כבד – קשים
//   sim     0.14  דמיון בין האפשרויות (חפיפת מילים, Jaccard ממוצע בין זוגות): אפשרויות דומות = קשה להבחין
//   num     0.14  תשובה מספרית מדויקת (מרחק, משקל, זמן, גיל, אחוז): צריך לזכור מספר, לא להבין עיקרון
//   neg     0.10  שלילה או ניסוח מכשיל בשאלה: "אינו", "אין", "לא", "למעט", "בלבד" ודומיהם
//   len     0.08  אורך השאלה והתשובות: יותר טקסט = יותר עומס קריאה
//   rare    0.12  נדירות התמרור: כמה שאלות במאגר מלמדות את אותו תמרור (אותה תמונה או אותה משמעות). נדיר = קשה.
//                 שאלה שאינה על תמרור מקבלת ערך ניטרלי (0.35), כך שתמרור נפוץ קל מהממוצע ותמרור נדיר קשה ממנו
//   delta   0.14  שאלה ייחודית לרישיון (לא במאגר של רכב פרטי B): חומר שגם מי שיש לו B לא פגש
//   logic   0.04  ביטחון נמוך בהסבר (c:'l' ב-data/logic): שאלה שגם ההסבר שלה מסובך יותר
export const WEIGHTS = { topic: 0.24, sim: 0.14, num: 0.14, neg: 0.10, len: 0.08, rare: 0.12, delta: 0.14, logic: 0.04 };
export const FEATURE_NAMES = { topic: 'בסיס הנושא', sim: 'אפשרויות דומות', num: 'מספר מדויק', neg: 'שלילה או ניסוח מכשיל', len: 'אורך', rare: 'תמרור נדיר', delta: 'ייחודי לרישיון', logic: 'הסבר מורכב' };

// שאלות שההסבר שלהן מסומן בביטחון נמוך (c:'l') בקובצי data/logic. הועתק כאן כדי שהציון לא יהיה תלוי
// בטעינה ברקע של קובצי ההיגיון (tests: check_journey.mjs מוודא שהרשימה תואמת את הנתונים)
export const LOW_CONF = ['91', '234', '270', '273', '559', '928', '939', '944', '955', '957', '966', '1110', '1123', '1133', '1192', '1467'];
const LOW = new Set(LOW_CONF);

// בסיס הנושא לפי הכלל הראשי (k[0]). מה שלא מופיע כאן – לפי הנושא הכללי (TOPIC_BASE)
const BASE = {
  // יסודות וכללים שכל נהג מכיר
  'lights-traffic': 0.08, 'row-right': 0.15, 'row-yield-stop': 0.12, 'pedestrians': 0.15, 'seatbelt': 0.18, 'emergency': 0.2,
  'road-parts': 0.25, 'hierarchy': 0.2, 'row-green-blocked': 0.2, 'row-roundabout': 0.25, 'row-dirt': 0.3, 'row-narrow-hill': 0.4,
  'fatigue': 0.2, 'weather': 0.25, 'night-lights': 0.3, 'environment': 0.25, 'cyclists': 0.25, 'moto-visibility': 0.3,
  'lane-discipline': 0.3, 'overtaking': 0.35, 'slow-yield': 0.4, 'railway': 0.35, 'road-markings': 0.3, 'parking-slope': 0.35,
  'hazard-perception': 0.3, 'blind-spots': 0.3, 'reversing': 0.35, 'following-distance': 0.4, 'stopping-distance': 0.5,
  'alcohol': 0.45, 'crosswind': 0.4, 'rollover': 0.45, 'moto-cornering': 0.45, 'moto-braking': 0.45, 'ebike': 0.45,
  // רכב: הבנה טכנית
  'tires': 0.45, 'warning-lights': 0.45, 'brakes': 0.5, 'drivetrain': 0.55, 'vehicle-maintenance': 0.5, 'offtracking': 0.55,
  // מספרים, משקלים, רישיונות וחובות של רכב כבד/ציבורי
  'speed-limits': 0.6, 'parking-distances': 0.6, 'new-driver': 0.6, 'accident-docs': 0.6, 'heavy-right-lane': 0.6,
  'air-brakes': 0.7, 'retarder': 0.65, 'heavy-equipment': 0.7, 'load': 0.7, 'heavy-stopped': 0.7, 'heavy-passengers': 0.75,
  'heavy-definitions': 0.8, 'heavy-ladder': 0.85, 'heavy-dimensions': 0.85, 'driving-hours': 0.85, 'hazmat': 0.85,
};
const TOPIC_BASE = { signs: 0.2, safety: 0.4, vehicle: 0.55, law: 0.5, ebike: 0.45 };

const clamp = x => Math.max(0, Math.min(1, x));
// מילים: אותיות עבריות/לטיניות/ספרות. ו/ה בתחילת מילה ארוכה – מוסרות (ו"הרכב" = "רכב")
const words = s => String(s).toLowerCase().split(/[^0-9a-zא-ת]+/).filter(w => w.length >= 2).map(w => w.length > 3 && /^[וה]/.test(w) ? w.slice(1) : w);
const SIGN_PICK = /^\s*\d{2,4}\s*\.?\s*$/; // "איזה תמרור…?" – התשובות הן מספרי תמרור, לא מספרים לזכור
// שלילה: המילה עצמה או עם תחילית (ו/ש/כש/ה). "לא" לבד, לא כחלק ממילה ("לאט")
const NEG = /(^|[^א-ת])(ו|ש|כש|ה)?(אינו|אינה|אינם|אינן|אין|לא|למעט|בלבד|מלבד|אסור|חוץ)(?=$|[^א-ת])/g;

export const isSignPick = q => q.a.every(a => SIGN_PICK.test(a));
export const isNumeric = q => /\d/.test(q.a[q.c]) && !isSignPick(q);
export const isSign = q => q.t === 'signs' || q.k[0] === 'sign-logic';
// מפתח התמרור: התמונה, ואם אין – משמעות התשובה הנכונה (נורמליזציה של מילים)
const signKeys = q => [q.img ? 'i:' + q.img : null, 'a:' + words(q.a[q.c]).join(' ')].filter(Boolean);

function jaccard(a, b) {
  const A = new Set(a), B = new Set(b); if (!A.size && !B.size) return 1;
  let i = 0; for (const x of A) if (B.has(x)) i++;
  return i / (A.size + B.size - i);
}

// הקשר מהמאגר: שכיחות כל תמרור (כמה שאלות חולקות תמונה או משמעות)
export function context(bank) {
  const cnt = new Map();
  for (const q of bank) if (isSign(q)) for (const k of signKeys(q)) cnt.set(k, (cnt.get(k) || 0) + 1);
  return { cnt };
}

// התכונות של שאלה אחת (כל אחת 0–1)
export function features(q, ctx) {
  const base = BASE[q.k[0]] ?? (q.k[0] === 'sign-logic' ? TOPIC_BASE.signs : TOPIC_BASE[q.t] ?? 0.45);
  const A = q.a.map(words);
  let s = 0, p = 0;
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { s += jaccard(A[i], A[j]); p++; }
  const sim = isSignPick(q) ? 0.5 : clamp((p ? s / p : 0) / 0.6);
  const num = isNumeric(q) ? (q.a.filter(a => /\d/.test(a)).length >= 3 ? 1 : 0.7) : /\d/.test(q.q) && !isSignPick(q) ? 0.3 : 0;
  const neg = clamp(((q.q.match(NEG) || []).length) * 0.5);
  const al = q.a.reduce((t, a) => t + a.length, 0) / Math.max(1, q.a.length);
  const len = clamp((q.q.length / 150 + al / 70) / 2);
  let rare = 0.35;
  if (isSign(q)) { const n = Math.max(...signKeys(q).map(k => ctx.cnt.get(k) || 1)); rare = n >= 4 ? 0.05 : n === 3 ? 0.25 : n === 2 ? 0.55 : 1; }
  const delta = q.L.includes('B') ? 0 : 1;
  const logic = LOW.has(String(q.id)) ? 1 : 0;
  return { topic: base, sim, num, neg, len, rare, delta, logic };
}
export const scoreOf = f => Math.round(Object.entries(WEIGHTS).reduce((t, [k, w]) => t + w * f[k], 0) * 1000) / 1000;

// ציון לכל שאלה במאגר: Map(id → 0..1). נשמר לפי זהות המערך (המאגר נטען פעם אחת)
const memo = new WeakMap();
export function scores(bank) {
  if (memo.has(bank)) return memo.get(bank);
  const ctx = context(bank), m = new Map(bank.map(q => [q.id, scoreOf(features(q, ctx))]));
  memo.set(bank, m);
  return m;
}
// הסבר קריא: התרומה של כל תכונה לציון, מהגדולה לקטנה
export function explain(q, bank) {
  const f = features(q, context(bank));
  return { score: scoreOf(f), parts: Object.entries(WEIGHTS).map(([k, w]) => ({ k, name: FEATURE_NAMES[k], value: Math.round(f[k] * 100) / 100, add: Math.round(w * f[k] * 1000) / 1000 })).sort((a, b) => b.add - a.add) };
}
