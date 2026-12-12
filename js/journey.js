// מסלול הלמידה: חלוקה דטרמיניסטית של כל תת-המאגר של הרישיון ל-24 תחנות (6 ימים × 4 שבועות).
// גרסה 2 (JOURNEY_V): הסדר מהקל לקשה לפי מדד הקושי (js/difficulty.js), ועדיין לפי נושאים:
//   1. יחידה = נושא אחד (אשכול לפי k[0], או לפי נושא כשאין כלל). יחידת תמרורים מתפצלת לתמרורים הנפוצים
//      ולתמרורים הפחות מוכרים (נדירים במאגר וקשים מהחציון), שנלמדים בנפרד ומאוחר יותר.
//   2. פתיחה קבועה: התמרורים הנפוצים וכללי זכות הקדימה הבסיסיים (OPENING) – תמיד בתחנות הראשונות.
//   3. כל השאר לפי קושי ממוצע, במדרגות של 0.05; בתוך מדרגה – לפי המשפחה (שלב בסדר הלימוד) כדי שנושאים קרובים יישבו יחד.
//   4. חלוקה רציפה ומאוזנת לתחנות (DP), ובתוך כל תחנה השאלות מהקלה לקשה.
// המסלול הקודם (v1) קפוא ב-js/journey-v1.js ומשמש רק להעברת התקדמות שמורה (מיפוי לפי מזהה שאלה).
// "המסלול המהיר" (buildFast): לומד עם רקע – רק השאלות הקשות, תמרורים נדירים, ייחודי לרישיון ושאלות מספרים.
// הקובץ טהור (ללא DOM): נבדק גם ב-Node.
import { scores, features, context, isSign, isNumeric } from './difficulty.js';
export const JOURNEY_V = 2;

// [מפתח יחידה, שם קצר, "אחרי התחנה תדע…"]. הסדר כאן הוא סדר הלימוד.
const ORDER = [
  // שלב 1: היסודות
  ['road-parts', 'הדרך וחלקיה', 'לזהות את חלקי הדרך ואת ההגדרות שהחוק נשען עליהן'],
  ['hierarchy', 'למי מצייתים', 'להכריע מה גובר: שוטר, רמזור, תמרור או החוק'],
  ['heavy-definitions', 'הגדרות הרכב הכבד', 'להבחין בין משקל עצמי, משקל כולל וסוגי הרכב'],
  ['heavy-ladder', 'סולם המשקלים', 'לשייך כל משקל לכלל ולרישיון הנכון'],
  ['new-driver', 'נהג חדש וליווי', 'לדעת מה מותר לנהג חדש ומתי חייבים מלווה'],
  // שלב 2: זכות קדימה
  ['row-right', 'זכות קדימה בצומת', 'לקבוע מי עובר ראשון בצומת לא מתומרר'],
  ['row-yield-stop', 'תן זכות קדימה ועצור', 'לפעול נכון מול "תן זכות קדימה" ומול "עצור"'],
  ['sign:row', 'תמרורי זכות קדימה', 'לזהות כל תמרור שקובע מי עובר ראשון'],
  ['row-roundabout', 'מעגל תנועה', 'להיכנס ולצאת ממעגל תנועה בלי להתלבט'],
  ['row-dirt', 'יציאה מחצר ומדרך עפר', 'לדעת למי מוותרים כשיוצאים מחצר, מדרך עפר או מתחנת דלק'],
  ['row-narrow-hill', 'דרך צרה ותלולה', 'להכריע מי נסוג בדרך צרה ובעלייה'],
  ['row-green-blocked', 'ירוק אבל חסום', 'לא להיכנס לצומת חסום גם באור ירוק'],
  ['lights-traffic', 'רמזורים', 'לפרש כל אור ברמזור, כולל צהוב מהבהב'],
  ['emergency', 'רכב הצלה', 'לפנות דרך נכון לרכב ביטחון והצלה'],
  // שלב 3: על הכביש
  ['lane-discipline', 'נתיבים ואיתות', 'לבחור נתיב, לעבור נתיב ולאותת לפי הכללים'],
  ['heavy-right-lane', 'רכב כבד בנתיב ימני', 'לדעת מתי רכב כבד חייב בנתיב הימני'],
  ['speed-limits', 'מהירות מרבית', 'לדעת את המהירות המותרת לכל רכב ודרך'],
  ['overtaking', 'עקיפה', 'לדעת מתי מותר לעקוף, ומתי אסור בהחלט'],
  ['slow-yield', 'רכב איטי ומטען חורג', 'לאפשר עקיפה כשאתה הרכב האיטי'],
  ['pedestrians', 'הולכי רגל', 'לנהוג נכון ליד מעבר חצייה והולכי רגל'],
  ['cyclists', 'אופניים ואופנועים', 'לשתף את הדרך עם רוכבי אופניים ואופנועים'],
  ['sign:users', 'תמרורים: משתמשי הדרך', 'לזהות תמרורים על הולכי רגל, רוכבים ומסילות'],
  ['railway', 'מסילת ברזל', 'לחצות מפגש מסילת ברזל בבטחה ולפי החוק'],
  ['ebike', 'אופניים חשמליים', 'לדעת את הכללים המיוחדים לאופניים חשמליים ולקורקינט'],
  ['moto-visibility', 'להיראות על אופנוע', 'לדאוג שיראו אותך על הכביש'],
  // שלב 4: תמרורים וסימונים
  ['sign:warn', 'תמרורי אזהרה', 'לזהות תמרורי אזהרה ולדעת איך להגיב להם'],
  ['sign:ban', 'תמרורי איסור והגבלה', 'לזהות מה אסור ועד היכן ההגבלה חלה'],
  ['sign:must', 'תמרורי חובה והוראה', 'לבצע נכון כל תמרור שמחייב פעולה'],
  ['sign:info', 'תמרורי מידע והכוונה', 'לקרוא תמרורי מידע, הכוונה ושירותים'],
  ['road-markings', 'סימוני דרך', 'לפרש קווים, חיצים ואבני שפה'],
  ['parking-distances', 'איסור חנייה', 'לזכור את מרחקי איסור החנייה ואת ההיגיון שלהם'],
  ['sign:park', 'תמרורי חנייה ועצירה', 'לזהות היכן מותר לעצור ולחנות'],
  ['parking-slope', 'חנייה בשיפוע', 'לסובב את הגלגלים נכון בחנייה בשיפוע'],
  ['_signs', 'תמרורים נוספים', 'לזהות עוד תמרורים מהמאגר'],
  // שלב 5: בטיחות
  ['stopping-distance', 'מרחק עצירה', 'להעריך מרחק עצירה מתוך מהירות ותגובה'],
  ['following-distance', 'שמירת רווח', 'לשמור רווח בטוח לפי כלל השניות'],
  ['hazard-perception', 'תפיסת סיכונים', 'לזהות סכנה לפני שהיא קורית'],
  ['blind-spots', 'שטחים מתים', 'לדעת מה לא רואים, ואיך לבדוק בכל זאת'],
  ['reversing', 'נסיעה לאחור', 'לנסוע לאחור בבטחה ולפי החוק'],
  ['heavy-stopped', 'רכב כבד עומד בלילה', 'לסמן ולהאיר רכב כבד שנעצר בדרך'],
  ['night-lights', 'לילה ואורות', 'להשתמש באורות הנכונים בלילה ובראות לקויה'],
  ['weather', 'גשם וערפל', 'להתאים נהיגה לגשם, ערפל וכביש חלקלק'],
  ['crosswind', 'רוח צד', 'להחזיק רכב גבוה יציב ברוח צד'],
  ['rollover', 'עיקולים והתהפכות', 'להיכנס לעיקול במהירות שלא תהפוך את הרכב'],
  ['moto-cornering', 'הטיה בעיקול', 'להטות נכון ולבחור קו בעיקול'],
  ['fatigue', 'עייפות והיסח דעת', 'לזהות עייפות והיסח דעת לפני שהם מסוכנים'],
  ['alcohol', 'אלכוהול וסמים', 'לדעת את הגבולות ואת השפעת האלכוהול והסמים'],
  ['seatbelt', 'חגורות ומושבי בטיחות', 'לחגור ולהושיב ילדים לפי החוק'],
  ['environment', 'נהיגה חסכונית', 'לנהוג חסכוני ולצמצם זיהום'],
  ['_safety', 'עוד בטיחות', 'להכריע במצבי בטיחות נוספים מהמאגר'],
  // שלב 6: הכרת הרכב
  ['brakes', 'מערכת הבלמים', 'להבין איך הבלמים עובדים ומתי הם דועכים'],
  ['air-brakes', 'בלמי אוויר', 'להפעיל ולבדוק בלמי אוויר נכון'],
  ['retarder', 'מאט ובלמנוע', 'לרדת בירידה ארוכה בלי לשרוף את הבלמים'],
  ['moto-braking', 'בלימה באופנוע', 'לחלק נכון בין הבלם הקדמי לאחורי'],
  ['tires', 'צמיגים', 'לבדוק צמיגים ולזהות צמיג פגום'],
  ['drivetrain', 'מנוע, הילוכים והגה', 'להבין את המנוע, תיבת ההילוכים וההגה'],
  ['warning-lights', 'נוריות ובדיקה יומית', 'לפרש נוריות אזהרה ולבצע בדיקה יומית'],
  ['vehicle-maintenance', 'תחזוקה ותקלות', 'לטפל בתקלה ולהחליף גלגל בבטחה'],
  ['heavy-equipment', 'ציוד חובה ברכב כבד', 'לדעת איזה ציוד חייב להיות ברכב הכבד'],
  ['load', 'מטען וקשירה', 'לקשור, לסמן ולהגביל מטען לפי החוק'],
  ['heavy-dimensions', 'מידות מרביות', 'לזכור את המידות המרביות ואת גובה המטען'],
  ['offtracking', 'גלגלים אחוריים חותכים', 'לפנות עם רכב ארוך בלי לעלות על המדרכה'],
  ['_vehicle', 'עוד הכרת הרכב', 'לענות על שאלות רכב נוספות מהמאגר'],
  // שלב 7: חובות הנהג
  ['driving-hours', 'שעות נהיגה ומנוחה', 'לחשב שעות נהיגה ומנוחה לפי התקנות'],
  ['heavy-passengers', 'נוסעים ברכב מסחרי', 'לדעת מתי מותר להסיע נוסעים ברכב מסחרי'],
  ['hazmat', 'חומרים מסוכנים', 'לזהות ולסמן הובלת חומרים מסוכנים'],
  ['accident-docs', 'תאונה ומסמכים', 'לפעול נכון אחרי תאונה ולהחזיק את המסמכים הנדרשים'],
  ['_law:docs', 'רישוי, רישיונות ועבירות', 'לדעת אילו מסמכים, רישיונות ועבירות החוק קובע'],
  ['_law:pub', 'הסעת נוסעים ורכב ציבורי', 'לעמוד בחובות הנהג כלפי נוסעים ברכב ציבורי'],
  ['_law', 'עוד כללי תנועה', 'לענות על שאלות חוק נוספות מהמאגר'],
  ['_ebike', 'עוד על אופניים חשמליים', 'לענות על שאלות נוספות לאופניים חשמליים'],
];
const META = Object.fromEntries(ORDER.map(([k, s, c], i) => [k, { i, short: s, can: c }]));
// משפחה = שלב בסדר הלימוד (יסודות, זכות קדימה, על הכביש, תמרורים, בטיחות, הרכב, חובות). משמשת לקיבוץ נושאים קרובים
const FAM_START = ['road-parts', 'row-right', 'lane-discipline', 'sign:warn', 'stopping-distance', 'brakes', 'driving-hours'].map(k => META[k].i);
const famOf = k => { const i = META[k.replace(/~rare$/, '')]?.i; if (i === undefined) return FAM_START.length; let f = 0; FAM_START.forEach((s, x) => { if (i >= s) f = x; }); return f; };
// הפתיחה: התמרורים הנפוצים וכללי זכות הקדימה הבסיסיים. תמיד בתחנות הראשונות, מהקל לקשה
const OPENING = ['sign:warn', 'sign:row', 'sign:must', 'lights-traffic', 'row-yield-stop', 'row-right'];
const STEP = 0.05; // מדרגת קושי: בתוך מדרגה מקבצים לפי משפחה

// שאלת תמרור (k[0] = sign-logic) עוברת ליחידת תמרורים לפי מה שהיא באמת בודקת
const ROW_K = /^(row-|hierarchy$|lights-traffic$|emergency$)/, PARK_K = /^parking-/, USERS_K = /^(pedestrians|cyclists|railway|ebike)$/;
function signUnit(q) {
  const k1 = q.k[1] || '';
  if (ROW_K.test(k1)) return 'sign:row';
  if (PARK_K.test(k1)) return 'sign:park';
  if (USERS_K.test(k1)) return 'sign:users';
  const t = q.q + ' ' + q.a[q.c];
  if (/אסור|אסורה|האיסור|הגבלת|מוגבל|אין כניסה|אין לעבור|אין לעקוף|סוף /.test(t)) return 'sign:ban';
  if (/חובה|חייב|עצור|סע |פנה |המשך|כיוון הנסיעה/.test(t)) return 'sign:must';
  if (/מתקרב|האט|זהירות|סכנה|בקרבת|עלול|לפניך|לפנייך|ירידה|עלייה|עקומה|עיקול|חלקלק|התכונן|היה נכון/.test(t)) return 'sign:warn';
  return 'sign:info';
}
export function unitOf(q) {
  // u: שיבוץ קבוע במסלול (שאלה שהתיוג שלה תוקן – ההתקדמות השמורה בתחנות לא זזה)
  if (typeof q.u === 'string' && q.u) return q.u;
  const k = q.k[0];
  if (k === 'sign-logic') return signUnit(q);
  if (k && META[k]) return k;
  if (!k && q.t === 'law') {
    const t = q.q + ' ' + q.a[q.c];
    if (/רישיון|רישוי|טסט|מסמך|ביטוח|רישום|ניקוד|עביר|קנס|שלילה|פסילה|תעודה|בעל הרכב|אגרה/.test(t)) return '_law:docs';
    if (/מונית|אוטובוס|נוסע|ציבורי|תלמידים|מונה|הסעה|קו שירות/.test(t)) return '_law:pub';
  }
  return '_' + q.t;
}

// מספר התחנות: 24 (6 ימים × 4 שבועות). תת-מאגר קטן מאוד (A3, 58 שאלות) – שבוע אחד של 6 תחנות,
// כדי שלא תהיה תחנה של שתי שאלות.
export const stationCount = N => N >= 240 ? 24 : N >= 6 ? 6 : Math.max(1, N);
export const PART = 15; // חלק אחד בישיבה: 15 שאלות חדשות (+ שאלות העברה אחרי טעות)
const HEB = 'אבגדהוזחטי';

// חלוקה רציפה של יחידות ל-S קבוצות, מינימום סכום ריבועי הסטייה מהגודל היעד (DP). שומר על סדר הלימוד.
function partition(sizes, S, T) {
  const m = sizes.length, pre = [0];
  for (const s of sizes) pre.push(pre[pre.length - 1] + s);
  const INF = Infinity, cost = Array.from({ length: S + 1 }, () => new Array(m + 1).fill(INF)), cut = Array.from({ length: S + 1 }, () => new Array(m + 1).fill(-1));
  cost[0][0] = 0;
  for (let g = 1; g <= S; g++) for (let j = g; j <= m - (S - g); j++) for (let i = g - 1; i < j; i++) {
    if (cost[g - 1][i] === INF) continue;
    const d = pre[j] - pre[i] - T, c = cost[g - 1][i] + d * d;
    if (c < cost[g][j] - 1e-9) { cost[g][j] = c; cut[g][j] = i; }
  }
  const bounds = []; let j = m;
  for (let g = S; g >= 1; g--) { const i = cut[g][j]; bounds.unshift([i, j]); j = i; }
  return bounds;
}

const avg = (qs, D) => qs.reduce((t, q) => t + D.get(q.id), 0) / Math.max(1, qs.length);
const byEase = D => (a, b) => D.get(a.id) - D.get(b.id) || a.n - b.n || String(a.id).localeCompare(String(b.id));
// אחוזון של ציוני הקושי בתת-המאגר (הסף לתמרור "פחות מוכר" ולשאלה "קשה")
const pctl = (P, D, x) => { const s = P.map(q => D.get(q.id)).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * x))] : 0; };
// תמרור פחות מוכר: רק שאלה אחת במאגר מלמדת אותו, והשאלה קשה מ-60% מתת-המאגר
const rareSigns = (P, D, ctx) => { const t = pctl(P, D, 0.6); return new Set(P.filter(q => isSign(q) && features(q, ctx).rare >= 1 && D.get(q.id) >= t).map(q => q.id)); };

// הליבה המשותפת לשני המסלולים: יחידות → סדר קושי → חלוקה ל-S תחנות. weekly: תחנות בשבועות של 6
function build(P, concepts, S, D, ctx, weekly) {
  const CT = Object.fromEntries(concepts.map(c => [c.id, c]));
  const N = P.length, T = N / S, RS = rareSigns(P, D, ctx);
  // 1. יחידות. יחידת תמרורים: הנפוצים לחוד והפחות מוכרים לחוד (~rare)
  const by = {};
  for (const q of P) { const u = unitOf(q); (by[u.startsWith('sign:') && RS.has(q.id) ? u + '~rare' : u] ||= []).push(q); }
  let units = Object.keys(by).sort().map(k => ({ k, qs: by[k].slice().sort(byEase(D)) }));
  // 2. יחידה גדולה מדי מתפצלת לחלקים שווים ברצף – מהקל לקשה, וכל חלק מקבל מקום לפי הקושי שלו
  units = units.flatMap(u => {
    const parts = u.qs.length > 1.3 * T ? Math.ceil(u.qs.length / T) : 1;
    if (parts === 1) return [u];
    const sz = Math.ceil(u.qs.length / parts);
    return Array.from({ length: parts }, (_, i) => ({ k: u.k, part: i, of: parts, qs: u.qs.slice(i * sz, (i + 1) * sz) })).filter(x => x.qs.length);
  });
  // 3. סדר: פתיחה קבועה, ואז מדרגות קושי; בתוך מדרגה לפי משפחה, ואז לפי קושי. שובר שוויון: מפתח היחידה
  for (const u of units) { u.d = avg(u.qs, D); u.open = OPENING.includes(u.k) ? 0 : 1; u.f = famOf(u.k); u.b = Math.floor(u.d / STEP); }
  units.sort((a, b) => a.open - b.open || a.b - b.b || a.f - b.f || a.d - b.d || a.k.localeCompare(b.k) || (a.part || 0) - (b.part || 0));
  // פחות יחידות מתחנות: מפצלים את הגדולה ביותר עד שיש מספיק
  while (units.length < S) {
    let bi = 0; units.forEach((u, i) => { if (u.qs.length > units[bi].qs.length) bi = i; });
    const u = units[bi], h = Math.ceil(u.qs.length / 2);
    units.splice(bi, 1, { ...u, qs: u.qs.slice(0, h) }, { ...u, qs: u.qs.slice(h), part: (u.part || 0) + 1, of: Math.max(2, (u.of || 1) + 1) });
  }
  // 4. חלוקה מאוזנת לתחנות
  const bounds = partition(units.map(u => u.qs.length), S, T);
  const stations = bounds.map(([i, j], s) => {
    const us = units.slice(i, j), ids = us.flatMap(u => u.qs).sort(byEase(D)).map(q => q.id);
    const nameOf = u => { const r = /~rare$/.test(u.k), k = u.k.replace(/~rare$/, ''); return (META[k]?.short || CT[k.replace(/^_/, '')]?.title || 'שאלות נוספות') + (r ? ' פחות מוכרים' : '') + (u.of > 1 ? ` (${HEB[u.part] || u.part + 1})` : ''); };
    const canOf = u => /~rare$/.test(u.k) ? 'לזהות גם את התמרורים הפחות מוכרים' : META[u.k]?.can;
    const ranked = us.map((u, x) => ({ u, x })).sort((a, b) => b.u.qs.length - a.u.qs.length || a.x - b.x);
    const main = ranked[0].u, second = ranked[1] && ranked[1].u.qs.length >= 0.2 * ids.length && ranked[1].u.k !== main.k ? ranked[1].u : null;
    const pair = [main, second].filter(Boolean).sort((a, b) => us.indexOf(a) - us.indexOf(b));
    // שני נושאים: "X וY" (ו החיבור צמודה); כשהשני לא מתחיל באות עברית רגילה – פסיק
    // שני חלקים של "פחות מוכרים" (למשל אזהרה + זכות קדימה): שם אחד קצר
    const names = pair.length > 1 && pair.every(u => /~rare$/.test(u.k)) ? ['תמרורים פחות מוכרים'] : pair.map(nameOf);
    const title = names.length < 2 ? names[0] : /^[א-ת]/.test(names[1]) && !/^ו/.test(names[1]) && !/[:,]| ו/.test(names[1]) ? `${names[0]} ו${names[1]}` : `${names[0]}, ${names[1]}`;
    const can1 = canOf(main), can2 = second && canOf(second);
    const can = can1 && can2 && can1 !== can2 && (can1.length + can2.length) < 96 ? `${can1}, וגם ${can2}` : can1 || 'לענות בביטחון על שאלות התחנה';
    // כרטיסים: קודם הכללים הראשיים (k[0]); רק אם יש פחות משניים – גם כלל משני נפוץ
    const c0 = {}, c1 = {};
    // שאלה עם שיבוץ קבוע (u, תיוג שתוקן) לא קובעת את כרטיסי התחנה: שאלה בודדת לא מכניסה כלל זר לתחנה
    for (const u of us) for (const q of u.qs) if (!q.u) q.k.forEach((k, r) => { if (CT[k]) (r === 0 ? c0 : c1)[k] = ((r === 0 ? c0 : c1)[k] || 0) + 1; });
    const rank = o => Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]);
    const cs = rank(c0).slice(0, 4);
    for (const k of rank(c1)) { if (cs.length >= 2) break; if (!cs.includes(k) && c1[k] >= 3) cs.push(k); }
    return { n: s + 1, week: weekly ? Math.floor(s / 6) + 1 : 0, title, can, ids, concepts: cs, units: [...new Set(us.map(u => u.k))], d: Math.round(avg(ids.map(id => ({ id })), D) * 1000) / 1000 };
  });
  return { S, weeks: weekly ? Math.ceil(S / 6) : 0, stations };
}
const sorted = pool => pool.slice().sort((a, b) => a.n - b.n || String(a.id).localeCompare(String(b.id)));

// pool: שאלות תת-המאגר. bank: המאגר המלא (לשכיחות תמרור; ברירת מחדל – pool).
// מחזיר { S, weeks, stations:[{ n, week, title, can, ids, concepts, units, d }] }
export function buildJourney(pool, concepts = [], bank = pool) {
  const P = sorted(pool), N = P.length, S = Math.min(stationCount(N), N);
  if (!N) return { S: 0, weeks: 0, stations: [] };
  return build(P, concepts, S, scores(bank), context(bank), true);
}

// ---------------------------------------------------------------- המסלול המהיר
// לומד עם רקע (רישיון אחר, למד בעבר, או 70%+ בבדיקה): רק מה שלא סביר שהוא כבר יודע.
//   ייחודי לרישיון: לא במאגר של B. ל-B עצמו: שאלות של רכב פרטי בלבד (עד 2 רישיונות) הקשות מהחציון
//   מספרים: תשובה מספרית מדויקת · תמרורים פחות מוכרים · הקשות: 15% העליונים בקושי
// מסלול מהיר רק לתת-מאגר מלא (240+); לתת-מאגר קטן (A3) אין מה לקצר
export const FAST_PER = 45; // גודל יעד לתחנה במסלול המהיר
export function fastPick(pool, bank = pool) {
  const P = sorted(pool); if (P.length < 240) return [];
  const D = scores(bank), ctx = context(bank), med = pctl(P, D, 0.5), top = pctl(P, D, 0.85), RS = rareSigns(P, D, ctx);
  const isB = P.every(q => q.L.includes('B'));
  return P.filter(q => (isB ? q.L.length <= 2 && D.get(q.id) >= med : !q.L.includes('B')) || isNumeric(q) || RS.has(q.id) || D.get(q.id) >= top);
}
export function buildFast(pool, concepts = [], bank = pool) {
  const P = fastPick(pool, bank), N = P.length;
  if (!N) return { S: 0, weeks: 0, stations: [], fast: true, of: pool.length };
  const S = Math.max(6, Math.min(10, Math.round(N / FAST_PER)));
  return { ...build(P, concepts, S, scores(bank), context(bank), false), fast: true, of: pool.length };
}

// ---------------------------------------------------------------- התקדמות בתחנה (נתון גולמי מ-state.journey)
// rec: { a:[נענו], w:[טעויות שעוד לא תוקנו], m:[טעויות בניסיון הראשון], d: מועד סיום }
export function stationStatus(st, rec) {
  const a = new Set(rec?.a || []), w0 = (rec?.w || []).filter(id => st.ids.includes(id)), m = (rec?.m || []).filter(id => st.ids.includes(id));
  // x: שאלות העברה (מחוץ לתחנה) שנענו לא נכון בתחנה – נכנסות לסבב התיקון יחד עם הטעויות של התחנה
  const x = (rec?.x || []).filter(id => !st.ids.includes(id)), w = w0.concat(x);
  const answered = st.ids.filter(id => a.has(id)).length, total = st.ids.length;
  const done = answered >= total && !w.length;
  const phase = done ? 'done' : answered < total ? (answered ? 'learn' : 'new') : 'fix';
  return { answered, total, wrong: w.length, fixedMain: m.length - w0.length, missed: m.length, done, phase, started: answered > 0,
    parts: Math.max(1, Math.ceil(total / PART)), part: Math.min(Math.ceil(total / PART), Math.floor(answered / PART) + 1),
    firstTry: answered ? Math.max(0, (answered - m.length) / answered) : 0, progress: total ? Math.min(1, answered / total) * (w.length ? 0.95 : 1) : 0 };
}

// ---------------------------------------------------------------- העברת התקדמות בין גרסאות של סדר התחנות
// st: ההתקדמות לפי מספר תחנה במסלול הישן ({ a, w, m, x, d }). כל שאלה עוברת לתחנה שבה היא נמצאת עכשיו (לפי מזהה):
// נענתה (a), טעות בניסיון הראשון (m) ועוד לתיקון (w) – נשמרים לכל שאלה. שאלה נספרת פעם אחת בלבד (גם אם הופיעה בשתי רשומות).
// x (טעות בשאלת העברה מחוץ לתחנה): עוברת לתחנה החדשה שקיבלה את רוב השאלות של הרשומה, ובתנאי שהשאלה לא בתוכה.
// d (מועד סיום): נשמר רק לתחנה חדשה שהושלמה כולה, והוא המאוחר מבין התחנות הישנות שתרמו לה. oldJ לא נדרש: הכול לפי מזהה.
export function migrateStations(st, newJ) {
  const where = new Map(), pos = new Map();
  for (const s of newJ.stations) s.ids.forEach((id, i) => { where.set(id, s.n); pos.set(id, i); });
  const out = {}, seen = new Set(), xs = [], dmax = {};
  const rec = n => out[n] ||= { a: [], w: [], m: [] };
  const keys = Object.keys(st || {}).filter(k => /^\d{1,2}$/.test(k)).sort((a, b) => a - b);
  for (const k of keys) {
    const r = st[k] || {}, m = new Set(r.m || []), w = new Set(r.w || []), got = {};
    for (const id of r.a || []) {
      const n = where.get(id); if (!n || seen.has(id)) continue;
      seen.add(id); got[n] = (got[n] || 0) + 1;
      const o = rec(n); o.a.push(id); if (m.has(id)) o.m.push(id); if (w.has(id)) o.w.push(id);
      if (Number.isFinite(r.d)) dmax[n] = Math.max(dmax[n] || 0, r.d);
    }
    const tgt = Object.entries(got).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(x => +x[0]);
    for (const id of r.x || []) if (where.has(id)) xs.push([id, tgt]);
  }
  const xSeen = new Set();
  for (const [id, tgt] of xs) {
    if (xSeen.has(id)) continue;
    const n = tgt.find(n => where.get(id) !== n) ?? newJ.stations.find(s => s.n !== where.get(id))?.n;
    if (!n) continue;
    xSeen.add(id); (rec(n).x ||= []).push(id);
  }
  for (const [n, o] of Object.entries(out)) {
    for (const f of ['a', 'w', 'm']) o[f].sort((x, y) => pos.get(x) - pos.get(y));
    const s = newJ.stations[n - 1];
    if (dmax[n] && stationStatus(s, o).done) o.d = dmax[n];
  }
  return out;
}
