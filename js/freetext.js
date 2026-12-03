// בדיקת תשובה חופשית (כתובה) מול 4 האפשרויות של השאלה.
// אין כאן "בינה" – יש השוואה שקופה וניתנת להסבר:
//  1. נרמול עברית (ניקוד, פיסוק, אותיות שימוש) ומילות-עצירה.
//  2. דמיון משולב: 60% טריגרמות של תווים (עמיד לשגיאות כתיב ולנטיות) + 40% מילים משותפות.
//  3. "שומרי משמעות": מספרים ושלילה. תשובה עם מספר שגוי או עם "מותר" במקום "אסור" לא תיחשב נכונה,
//     גם אם רוב המילים דומות – כי בשאלות התאוריה בדיוק שם נמצא ההבדל.
// התוצאה תמיד מוצגת ללומד עם האפשרות שאליה הותאמה, כך שהוא יכול לאשר או לתקן.

const STOP = new Set('של את על עם או גם כי אם לא רק כל זה זו זאת הוא היא הם הן אני אתה יש אין אשר לפי כאשר מה מי איך כמו בין עד יותר פחות אחד אחת שני שתי עליו עליה להם לו לה ידי'.split(' '));
const NEG = /(^|\s)(לא|אסור|אין|אינו|אינה|אינם|בלי|ללא|שום|אף)(\s|$)/;
const PERMIT = /(מותר|רשאי|רשאית|יכול|ניתן)/;
const OBLIG = /(חייב|חובה|חייבת|יש ל)/;

export function norm(s) {
  return String(s).replace(/[֑-ׇ]/g, '').replace(/["'״׳`]/g, '').replace(/[.,;:!?()\[\]{}\-–—/\\]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
const stem = w => w.length > 3 ? w.replace(/^(וה|שה|וב|ול|ומ|וש|כש|מה|לה|בה|ה|ו|ב|ל|מ|ש|כ)(?=[א-ת]{3,})/, '') : w;
const tokens = s => norm(s).split(' ').filter(w => w && !STOP.has(w)).map(stem);
const nums = s => (String(s).match(/\d[\d,.]*/g) || []).map(x => x.replace(/,/g, '').replace(/\.0+$/, ''));
function tri(s) { const t = ' ' + norm(s).replace(/\s+/g, ' ') + ' ', m = new Map(); for (let i = 0; i < t.length - 2; i++) { const g = t.slice(i, i + 3); m.set(g, (m.get(g) || 0) + 1); } return m; }
function cos(a, b) { let d = 0, na = 0, nb = 0; for (const [, v] of a) na += v * v; for (const [, v] of b) nb += v * v; for (const [k, v] of a) if (b.has(k)) d += v * b.get(k); return na && nb ? d / Math.sqrt(na * nb) : 0; }
function dice(a, b) { const A = new Set(a), B = new Set(b); if (!A.size || !B.size) return 0; let i = 0; for (const x of A) if (B.has(x)) i++; return 2 * i / (A.size + B.size); }

const base = (a, b) => 0.6 * cos(tri(a), tri(b)) + 0.4 * dice(tokens(a), tokens(b));
// מילים שמופיעות ב-3 מתוך 4 האפשרויות לא מבחינות ביניהן ("בנסיעה בקטע דרך שמוצב לפניו...").
// משווים גם מול החלק המבחין בלבד – כך תשובה קצרה כמו "ירידה תלולה" מזוהה נכון.
function distinctive(options) {
  const cnt = new Map(); options.forEach(o => new Set(tokens(o)).forEach(t => cnt.set(t, (cnt.get(t) || 0) + 1)));
  return options.map(o => tokens(o).filter(t => cnt.get(t) < 3).join(' '));
}
export function similarity(user, option, distinct = '') {
  let s = base(user, option);
  if (distinct) s = Math.max(s, 0.35 * s + 0.65 * base(user, distinct));
  const nu = nums(user), no = nums(option);
  if (no.length) { const hit = no.filter(n => nu.includes(n)).length; s *= hit === no.length ? 1.15 : hit ? 0.75 : 0.45; }
  else if (nu.length) s *= 0.85;
  const u = norm(user), o = norm(option);
  if (NEG.test(u) !== NEG.test(o)) s *= 0.6;
  if (PERMIT.test(o) && OBLIG.test(u) && !OBLIG.test(o)) s *= 0.7;
  if (OBLIG.test(o) && PERMIT.test(u) && !PERMIT.test(o)) s *= 0.7;
  return Math.min(1, s);
}

// level: 'quote' (כמעט מילה במילה), 'idea' (אותו רעיון), 'wrong' (קרוב לאפשרות שגויה), 'unclear' (לא ניתן להתאים)
export function gradeFreeText(user, q) {
  const text = String(user || '').trim();
  // התאמה מדויקת (כולל תשובות קצרות כמו "כן." / "לא.")
  const exact = q.a.findIndex(o => norm(o) === norm(text));
  if (exact >= 0 && q.a.filter(o => norm(o) === norm(text)).length === 1) return { level: exact === q.c ? 'quote' : 'wrong', best: exact, scores: q.a.map((_, i) => i === exact ? 1 : 0) };
  if (norm(text).length < 3) return { level: 'empty', best: -1, scores: [] };
  const D = distinctive(q.a);
  const scores = q.a.map((o, i) => similarity(text, o, D[i]));
  const order = scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
  const [top, second] = order;
  const margin = top[0] - (second ? second[0] : 0);
  if (top[0] < 0.22 || margin < 0.04) return { level: 'unclear', best: top[0] >= 0.22 ? top[1] : -1, scores };
  if (top[1] !== q.c) return { level: 'wrong', best: top[1], scores };
  return { level: top[0] >= 0.72 ? 'quote' : 'idea', best: top[1], scores };
}
