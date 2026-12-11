// "שזירה": הכלים והכללים בתוך מסלול 24 התחנות.
//   1. TOOLS – רישום כל כלי: לאן הוא מוביל, מה הוא מראה ואיך משתמשים (שורה אחת לכל אחד).
//   2. stationTools(st, ctx) – 0–2 כלים לתחנה, לפי הכללים והיחידות שלה. דטרמיניסטי, ורק כלים שקיימים לרישיון.
//   3. toolForConcept(id, ctx) – הכלי המתאים לכלל (שכבה 4 במשוב: "נסה בכלי").
//   4. משחק הכללים: פריטים שנבנים רק מנתונים קיימים – CONCEPTS (rule/why), NUMBER_FACTS ושאלות המאגר.
// הקובץ טהור (ללא DOM): נבדק גם ב-Node.

// ---------------------------------------------------------------- 1. רישום הכלים
// key → { href, t: שם, icon, what: מה זה מראה, how: איך משתמשים }
export const TOOLS = {
  'sim:stopping': { href: '#sim/stopping', t: 'המחשה: מרחק עצירה', icon: 'octagon-alert', what: 'כמה מטרים הרכב עוד נוסע אחרי שראית סכנה.', how: 'מזיזים מהירות וזמן תגובה, ורואים איפה הרכב נעצר.' },
  'sim:following': { href: '#sim/following', t: 'המחשה: כלל השניות', icon: 'clock', what: 'כמה זמן יש לך להגיב כשהרכב שלפניך בולם.', how: 'משנים מהירות ורווח בשניות, ובודקים אם הספקת לעצור.' },
  'sim:offtrack': { href: '#sim/offtrack', t: 'המחשה: גלגלים אחוריים חותכים', icon: 'route', what: 'למה הגלגלים האחוריים עולים על המדרכה בפנייה.', how: 'מאריכים את בסיס הגלגלים, ורואים כמה החיתוך גדל.' },
  'sim:blindspot': { href: '#sim/blindspot', t: 'המחשה: שטחים מתים', icon: 'eye', what: 'איפה הנהג לא רואה, לכל סוג רכב.', how: 'בוחרים רכב ומקישים על נקודה בכביש: רואים אותה או לא?' },
  'sim:rollover': { href: '#sim/rollover', t: 'המחשה: עיקול והתהפכות', icon: 'rotate-ccw', what: 'מתי רכב גבוה מתהפך בעיקול.', how: 'מגביהים מטען ומעלים מהירות, ורואים מתי עוברים את הסף.' },
  'sim:descent': { href: '#sim/descent', t: 'המחשה: ירידה ארוכה', icon: 'mountain', what: 'לאן הולכת האנרגיה בירידה, ולמה בלמים דועכים.', how: 'בוחרים סרק או הילוך נמוך, ורואים כמה חום נופל על הבלמים.' },
  'sim:hours': { href: '#sim/hours', t: 'בודק שעות נהיגה', icon: 'timer', what: 'מתי חייבים הפסקה ומתי נגמרות שעות הנהיגה.', how: 'מוסיפים קטעי נהיגה ומנוחה, ורואים מה מותר.' },
  'sim:signs': { href: '#sim/signs', t: 'מפענח תמרורים', icon: 'signpost', what: 'צורה וצבע אומרים מה סוג התמרור, עוד לפני הסמל.', how: 'בוחרים צורה וצבע, וקוראים מה המשמעות.' },
  'sim:slope': { href: '#sim/slope', t: 'המחשה: חנייה בשיפוע', icon: 'traffic-cone', what: 'לאן לסובב את הגלגלים כשחונים בירידה או בעלייה.', how: 'בוחרים כיוון שיפוע ואז כיוון גלגלים, ובודקים.' },
  'sim:lean': { href: '#sim/lean', t: 'המחשה: הטיה באופנוע', icon: 'motorbike', what: 'כמה צריך להטות בעיקול, ולמה בולמים בעיקר מלפנים.', how: 'משנים מהירות ורדיוס, ורואים את זווית ההטיה.' },
  'sim:intersection': { href: '#sim/intersection', t: 'המחשה: מי עובר ראשון בצומת', icon: 'map-pinned', what: 'סדר המעבר בצומת בלי תמרור.', how: 'מקישים על הרכבים לפי הסדר שבו הם עוברים.' },
  'sim:ladder': { href: '#sim/ladder', t: 'סולם המשקלים', icon: 'weight', what: 'אילו חוקים חלים על כל משקל של רכב.', how: 'מזיזים את המשקל, ורואים אילו חוקים נדלקים.' },
  'hazard:ball': { href: '#hazard/ball', t: 'תפיסת סיכונים: רחוב מגורים', icon: 'siren', what: 'לזהות רמז לסכנה לפני שהיא קורית: כדור, ואחריו ילד.', how: 'לוחצים "זיהיתי סכנה" ברגע שרואים רמז. מוקדם = יותר נקודות.' },
  'hazard:bus': { href: '#hazard/bus', t: 'תפיסת סיכונים: אוטובוס בתחנה', icon: 'siren', what: 'הולך רגל עלול לצאת מאחורי אוטובוס עומד.', how: 'לוחצים "זיהיתי סכנה" ברגע שרואים רמז. מוקדם = יותר נקודות.' },
  'hazard:pullout': { href: '#hazard/pullout', t: 'תפיסת סיכונים: רכב יוצא מחנייה', icon: 'siren', what: 'רכב חונה עם איתות עומד להיכנס לנתיב שלך.', how: 'לוחצים "זיהיתי סכנה" ברגע שרואים רמז. מוקדם = יותר נקודות.' },
  'hazard:brake': { href: '#hazard/brake', t: 'תפיסת סיכונים: נסיעה בטור', icon: 'siren', what: 'פנסי בלימה רחוק קדימה הם הרמז הראשון.', how: 'לוחצים "זיהיתי סכנה" ברגע שרואים רמז. מוקדם = יותר נקודות.' },
  'hazard:side': { href: '#hazard/side', t: 'תפיסת סיכונים: כביש צדדי', icon: 'siren', what: 'רכב מכביש צדדי עלול לא לתת לך זכות קדימה.', how: 'לוחצים "זיהיתי סכנה" ברגע שרואים רמז. מוקדם = יותר נקודות.' },
  'hazard:overtake': { href: '#hazard/overtake', t: 'תפיסת סיכונים: עקיפה מולך', icon: 'siren', what: 'רכב מולך יוצא לעקוף לתוך הנתיב שלך.', how: 'לוחצים "זיהיתי סכנה" ברגע שרואים רמז. מוקדם = יותר נקודות.' },
  parking: { href: '#parking', t: 'חנייה ותמרון', icon: 'square-parking', what: 'חנייה צעד אחר צעד, עם ציור של הרכב.', how: 'לוחצים "הבא" ורואים כל שלב, ואז קוראים את כללי האצבע.' },
  pretrip: { href: '#pretrip', t: 'בדיקה לפני נסיעה', icon: 'clipboard-check', what: 'סיבוב מסודר סביב הרכב: מה בודקים ולמה.', how: 'עוברים צד אחרי צד ומסמנים כל פריט שבדקת.' },
  numbers: { href: '#numbers', t: 'מספרים שחשוב לזכור', icon: 'hash', what: 'כל תשובה עם מספר במאגר שלך, לפי הכלל שלה.', how: 'מנסים להיזכר, ורק אז לוחצים כדי לראות.' },
  glossary: { href: '#glossary', t: 'מילון מונחים', icon: 'book-open', what: 'מה פירוש המילים של החוק, במילים פשוטות.', how: 'גוללים או מחפשים מילה.' },
  'enrich:truck': { href: '#enrich/truck', t: 'לעומק: תפעול משאית', icon: 'truck', what: 'מה נהג משאית עושה אחרת, ולמה.', how: 'קוראים כמה כרטיסים קצרים ועונים על 3 שאלות.' },
  'enrich:physics': { href: '#enrich/physics', t: 'לעומק: פיזיקה של נהיגה', icon: 'zap', what: 'אנרגיה, עצירה וחיכוך, במספרים.', how: 'קוראים כרטיס, משחקים במחשבון, ועונים על 3 שאלות.' },
  'enrich:vision': { href: '#enrich/vision', t: 'לעומק: ראייה וזמן תגובה', icon: 'eye', what: 'מה העין באמת רואה, ומה קורה בשנייה של היסח דעת.', how: 'קוראים כמה כרטיסים קצרים ועונים על 3 שאלות.' },
  'enrich:defensive': { href: '#enrich/defensive', t: 'לעומק: נהיגה מונעת', icon: 'shield-check', what: 'איך קונים זמן לפני שצריך להגיב.', how: 'קוראים כמה כרטיסים קצרים ועונים על 3 שאלות.' },
  'enrich:systems': { href: '#enrich/systems', t: 'לעומק: מערכות הרכב', icon: 'wrench', what: 'מצבר, בלמים, נוריות וצמיגים: מה הם אומרים לך.', how: 'קוראים כמה כרטיסים קצרים ועונים על 3 שאלות.' },
  'enrich:newdriver': { href: '#enrich/newdriver', t: 'לעומק: נהג חדש', icon: 'graduation-cap', what: 'מה החוק אומר על השנתיים הראשונות.', how: 'קוראים כמה כרטיסים קצרים ועונים על 3 שאלות.' },
};
// מסכים שהם "כלי": עליהם מוצג פס החזרה, וכותרת "מה זה ואיך משתמשים"
export const TOOL_ROUTES = new Set(['sim', 'sims', 'hazard', 'parking', 'pretrip', 'numbers', 'glossary', 'enrich', 'concept', 'roadtest', 'learn']);
// הכלי שמתאים למסך הנוכחי (לכותרת "מה זה")
export function toolOfRoute(name, arg) {
  if (name === 'sim' && TOOLS['sim:' + arg]) return 'sim:' + arg;
  if (name === 'hazard' && arg && TOOLS['hazard:' + arg]) return 'hazard:' + arg;
  if (name === 'enrich' && arg && TOOLS['enrich:' + arg]) return 'enrich:' + arg;
  if (['parking', 'pretrip', 'numbers', 'glossary'].includes(name)) return name;
  return null;
}

// ---------------------------------------------------------------- 2. כלל → כלים (לפי סדר עדיפות)
const BY_CONCEPT = {
  offtracking: ['sim:offtrack', 'enrich:truck'],
  'stopping-distance': ['sim:stopping', 'enrich:physics'],
  'following-distance': ['sim:following', 'hazard:brake', 'enrich:defensive'],
  'speed-limits': ['sim:stopping', 'enrich:physics'],
  weather: ['sim:stopping', 'enrich:physics'],
  'blind-spots': ['sim:blindspot', 'enrich:vision'],
  reversing: ['sim:blindspot', 'parking', 'enrich:vision'],
  'lane-discipline': ['sim:blindspot', 'hazard:pullout'],
  'moto-visibility': ['sim:blindspot', 'enrich:vision'],
  ebike: ['sim:blindspot', 'enrich:vision'],
  'row-right': ['sim:intersection', 'enrich:defensive'],
  'row-dirt': ['hazard:side', 'sim:intersection'],
  'row-yield-stop': ['sim:signs', 'sim:intersection'],
  'sign-logic': ['sim:signs'],
  'road-markings': ['sim:signs'],
  pedestrians: ['hazard:bus', 'hazard:ball', 'enrich:defensive'],
  cyclists: ['hazard:pullout', 'sim:blindspot'],
  'hazard-perception': ['hazard:ball', 'enrich:defensive'],
  overtaking: ['hazard:overtake', 'enrich:defensive'],
  'slow-yield': ['hazard:overtake'],
  'parking-distances': ['parking', 'numbers'],
  'parking-slope': ['sim:slope', 'parking'],
  'heavy-ladder': ['sim:ladder', 'numbers'],
  'heavy-definitions': ['sim:ladder', 'glossary'],
  'heavy-dimensions': ['numbers', 'sim:ladder'],
  load: ['pretrip', 'numbers', 'enrich:truck'],
  'heavy-equipment': ['pretrip', 'enrich:truck'],
  'air-brakes': ['pretrip', 'enrich:truck'],
  retarder: ['sim:descent', 'enrich:truck'],
  brakes: ['sim:descent', 'enrich:systems'],
  tires: ['pretrip', 'enrich:systems'],
  'warning-lights': ['pretrip', 'enrich:systems'],
  'vehicle-maintenance': ['pretrip', 'enrich:systems'],
  drivetrain: ['enrich:systems'],
  rollover: ['sim:rollover', 'enrich:physics'],
  crosswind: ['sim:rollover'],
  'moto-cornering': ['sim:lean', 'enrich:physics'],
  'moto-braking': ['sim:lean', 'enrich:physics'],
  'driving-hours': ['sim:hours', 'enrich:truck'],
  fatigue: ['enrich:defensive', 'enrich:vision'],
  alcohol: ['enrich:newdriver'],
  'new-driver': ['enrich:newdriver'],
  'night-lights': ['enrich:vision'],
  seatbelt: ['enrich:physics'],
  environment: ['enrich:physics'],
  'road-parts': ['glossary'],
  hierarchy: ['glossary'],
};
// יחידות תמרורים במסלול (sign:row, sign:warn …) → מפענח התמרורים
const BY_UNIT = u => u.startsWith('sign:') || u === '_signs' ? ['sim:signs'] : [];

// ctx: { group, sims: מפתחות ההמחשות לרישיון (SIM_ORDER), hazards: מזהי תרחישים, parking, pretrip, enrich: מזהי העשרה }
export function toolOk(key, ctx) {
  if (!TOOLS[key]) return false;
  const [kind, id] = key.split(':');
  if (kind === 'sim') return ctx.sims.includes(id);
  if (kind === 'hazard') return ctx.hazards.includes(id);
  if (kind === 'enrich') return ctx.enrich.includes(id);
  if (kind === 'parking') return !!ctx.parking;
  if (kind === 'pretrip') return !!ctx.pretrip;
  return true; // numbers, glossary – לכל רישיון
}
export const toolsForConcept = (id, ctx) => (BY_CONCEPT[id] || []).filter(k => toolOk(k, ctx));
export const toolForConcept = (id, ctx) => toolsForConcept(id, ctx)[0] || null;

// תחנה "כבדת מספרים": לפחות 40% מהתשובות הנכונות בה כוללות מספר (לא מספר תמרור)
const numHeavy = qs => qs.length >= 8 && qs.filter(q => /\d/.test(q.a[q.c]) && !/^\d{3}$/.test(q.a[q.c].trim())).length / qs.length >= 0.4;
// עד 2 כלים: הראשון – כלי אינטראקטיבי (המחשה, תרחיש, חנייה, בדיקה, מספרים, מילון), השני – העשרה (אם יש), אחרת כלי נוסף
export function stationTools(st, qs, ctx) {
  const cand = [];
  for (const k of st.concepts || []) cand.push(...toolsForConcept(k, ctx));
  for (const u of st.units || []) cand.push(...BY_UNIT(u).filter(k => toolOk(k, ctx)));
  for (const u of st.units || []) if (u !== st.concepts?.[0]) cand.push(...toolsForConcept(u, ctx));
  if (numHeavy(qs)) cand.unshift('numbers');
  const uniq = [...new Set(cand)];
  const inter = uniq.filter(k => !k.startsWith('enrich:')), en = uniq.filter(k => k.startsWith('enrich:'));
  const out = [];
  if (inter[0]) out.push(inter[0]);
  if (en[0]) out.push(en[0]); else if (inter[1]) out.push(inter[1]);
  return out;
}
// ההפסקה הפעילה בגבול חלק: כלי מהתחנה שעוד לא הוצע בה, עדיפות לכלי שעוד לא נוסה בכלל
export function pickBreak(tools, used, offeredHere) {
  const free = tools.filter(k => !offeredHere.includes(k));
  return free.find(k => !used.includes(k)) || free[0] || null;
}

// ---------------------------------------------------------------- 4. משחק הכללים – פריטים מנתונים קיימים בלבד
// מספרים בטקסט: 3,500 / 2.50 / 12. canon → המפתח ב-NUMBER_FACTS
const NUM_RE = /\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?/g;
const canon = s => { const x = s.replace(/,/g, ''); return x.includes('.') ? (+x).toFixed(2) : x; };
const isKg = k => +k >= 1000;
// רק עובדות משקל (ק"ג) ומידות במטרים – שתי "משפחות" שאפשר להחליף בתוכן בלי לשבור את המשפט
const famOk = k => isKg(k) || k.includes('.');
const fmtN = k => isKg(k) ? (+k).toLocaleString('en-US') : String(+k);
// המספרים במשפט שהם עובדה מ-NUMBER_FACTS: משקל בק"ג (≥ 1,000), או מידה עשרונית שאחריה מטר
function factsIn(s, F) {
  const out = []; let m; const re = new RegExp(NUM_RE.source, 'g');
  while ((m = re.exec(s))) {
    const c = canon(m[0]), after = s.slice(m.index + m[0].length);
    if (isKg(c) && F[c]) out.push({ n: m[0], key: c });
    else if (!isKg(c) && /^\s*(מ['׳]|מטר)/.test(after)) { const d = (+c).toFixed(2); if (F[d]) out.push({ n: m[0], key: d }); }
  }
  return out;
}
const valsIn = s => new Set((s.match(NUM_RE) || []).map(x => +x.replace(/,/g, '')));
// משפטים קצרים מתוך הכלל: מפצלים בנקודה (לא בתוך מספר עשרוני) ובנקודה-פסיק
export function ruleClauses(rule) {
  return String(rule).split(/(?<=[.;])\s+(?=\D)/).map(s => s.trim().replace(/[;]$/, '.')).filter(s => s.length >= 18 && s.length <= 190);
}
const okAns = t => !/תשובות|כל האמור|אף אחת|כל התשובות|^\s*[אבגד]['׳]/.test(t) && t.length <= 120;
const okStem = q => !q.img && q.q.length >= 20 && q.q.length <= 170 && q.a.every(okAns);

// rnd: פונקציה שמחזירה [0,1) (בבדיקות – זרע קבוע)
const pickOne = (a, rnd) => a[Math.floor(rnd() * a.length) % Math.max(1, a.length)];
const shuf = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// נכון / לא נכון. שני פורמטים, ובכל אחד גם נכון וגם לא נכון – הפורמט לא מסגיר את התשובה:
//   (1) משפט מהכלל: נכון = כפי שהוא; לא נכון = מספר מ-NUMBER_FACTS של כלל אחר במקום המספר האמיתי (רק כשיש מספר כזה)
//   (2) שאלה מהמאגר + תשובה: נכון = התשובה הרשמית; לא נכון = מסיח אמיתי של אותה שאלה
export function tfItem(c, qs, F, rnd) {
  const swaps = ruleClauses(c.rule).map(s => ({ s, ns: factsIn(s, F) })).filter(x => x.ns.length);
  const useRule = swaps.length && (!qs.length || rnd() < 0.5);
  if (useRule) {
    const { s, ns } = pickOne(swaps, rnd), truth = rnd() < 0.5;
    const asIs = { type: 'tf', c: c.id, ctx: c.title, text: s, ans: true, why: c.why };
    if (truth) return asIs;
    const { n: orig, key } = pickOne(ns, rnd), have = valsIn(s);
    const pool = Object.keys(F).filter(k => k !== key && famOk(k) && isKg(k) === isKg(key) && !have.has(+k));
    if (!pool.length) return asIs;
    const rep = pickOne(pool, rnd);
    return { type: 'tf', c: c.id, ctx: c.title, text: s.replace(orig, fmtN(rep)), ans: false, fix: s, why: `${fmtN(rep)} שייך לכלל אחר: ${F[rep]}` };
  }
  const q = pickOne(qs, rnd); if (!q) return null;
  const truth = rnd() < 0.5, wrong = [0, 1, 2, 3].filter(k => k !== q.c);
  const k = truth ? q.c : pickOne(wrong, rnd);
  return { type: 'tf', c: c.id, ctx: c.title, stem: q.q, text: q.a[k], ans: truth, fix: truth ? null : q.a[q.c], why: c.rule, qn: q.n };
}
// התאם מספר לכלל. (1) עובדה מ-NUMBER_FACTS → המספר שלה. (2) משפט מהכלל עם מספר חסר → המספר האמיתי;
// המסיחים: מספרים אמיתיים מכללים אחרים, עם אותה יחידה, שלא מופיעים במשפט
const UNIT = /^\s*(ק["״]ג|מ['׳]|מטר|ס["״]מ|קמ["״]ש|שניות|שנ['׳]|שעות|שעה|דקות|ק["״]מ|מ["״]ג|%|טון|ימים|שנים|נוסעים)/;
export function numItem(c, all, F, rnd) {
  const facts = [...new Set(ruleClauses(c.rule).flatMap(s => factsIn(s, F).map(x => x.key)))];
  if (facts.length && rnd() < 0.5) {
    const key = pickOne(facts, rnd);
    const others = shuf(Object.keys(F).filter(k => k !== key && famOk(k) && isKg(k) === isKg(key)), rnd).slice(0, 2);
    if (others.length === 2) return { type: 'num', c: c.id, ctx: c.title, text: F[key], opts: shuf([key, ...others], rnd).map(fmtN), ans: fmtN(key), unit: isKg(key) ? 'ק"ג' : 'מ\'', why: c.why };
  }
  // מילוי מספר במשפט מהכלל
  const cands = [];
  for (const s of ruleClauses(c.rule)) {
    let m; const re = new RegExp(NUM_RE.source, 'g');
    while ((m = re.exec(s))) { const u = UNIT.exec(s.slice(m.index + m[0].length)); if (u) cands.push({ s, n: m[0], at: m.index, u: u[1] }); }
  }
  if (!cands.length) return null;
  const x = pickOne(cands, rnd), inS = valsIn(x.s);
  const uKey = u => u.replace(/[״]/g, '"').replace(/[׳]/g, "'").replace(/^מטר$/, "מ'").replace(/^שנ'$/, 'שניות');
  const same = [];
  for (const o of all) { if (o.id === c.id) continue;
    let m; const re = new RegExp(NUM_RE.source, 'g');
    while ((m = re.exec(o.rule))) { const u = UNIT.exec(o.rule.slice(m.index + m[0].length)); if (u && uKey(u[1]) === uKey(x.u) && !inS.has(+m[0].replace(/,/g, '')) && !same.some(y => +y.replace(/,/g, '') === +m[0].replace(/,/g, ''))) same.push(m[0]); } }
  if (same.length < 2) return null;
  const opts = shuf([x.n, ...shuf(same, rnd).slice(0, 2)], rnd);
  return { type: 'num', c: c.id, ctx: c.title, text: x.s.slice(0, x.at) + '___' + x.s.slice(x.at + x.n.length), opts, ans: x.n, why: c.why, full: x.s };
}
// איזה כלל חל כאן? מצב קצר מתוך שאלת מאגר של הכלל, ושלוש כותרות כללים
export function whichItem(c, qs, others, rnd) {
  // רק שאלה שהכלל הוא הראשי שלה ושגם מזכירה מילת מפתח שלו בגוף השאלה (תיוג "חזק", לא רק דרך התשובה).
  // שאלה שנגמרת בנקודתיים ("נהג יורד במורד:") היא חצי משפט – בלי התשובה אין ממנה "מצב" לזהות בו כלל
  const q = pickOne(qs.filter(x => x.k[0] === c.id && !/[:׃]\s*$/.test(x.q) && (c.kw || []).some(w => x.q.includes(w))), rnd); if (!q) return null;
  const bad = shuf(others.filter(o => o.id !== c.id && !q.k.includes(o.id)), rnd).slice(0, 2);
  if (bad.length < 2) return null;
  return { type: 'which', c: c.id, stem: q.q, opts: shuf([c, ...bad], rnd).map(o => ({ id: o.id, t: o.title })), ans: c.id, why: c.rule, qn: q.n };
}
// סט פריטים: לכל כלל (לפי הסדר – הכללים שהוחמצו קודם) פריט אחד, בסוגים מתחלפים, עד n פריטים
// qsOf(id) → שאלות המאגר של הכלל (מסוננות לשאלות טקסט קצרות)
export function buildGame(cs, { n, qsOf, all, others, F, rnd = Math.random }) {
  const items = [], kinds = ['tf', 'which', 'num'];
  if (!cs.length) return items;
  for (let i = 0, guard = 0; items.length < n && guard < n * 6; guard++, i++) {
    const c = cs[i % cs.length], all0 = qsOf(c.id).filter(okStem), prim = all0.filter(q => q.k[0] === c.id), qs = prim.length ? prim : all0;
    const order = [kinds[(i + Math.floor(i / cs.length)) % 3], ...kinds];
    let it = null;
    for (const k of order) { it = k === 'tf' ? tfItem(c, qs, F, rnd) : k === 'num' ? numItem(c, all, F, rnd) : whichItem(c, all0, others, rnd); if (it) break; }
    if (it && !items.some(x => x.text === it.text && x.stem === it.stem && x.type === it.type)) items.push(it);
  }
  return items;
}
// סדר מרווח: כללים שהוחמצו (ועוד לא תוקנו) קודם, אחר כך מה שתורגל הכי מעט / הכי מזמן
export function spacedOrder(cs, rq) {
  const r = id => rq?.[id] || { n: 0, ok: 0, m: 0, t: 0 };
  const missed = c => r(c.id).m > (r(c.id).g || 0);
  return cs.slice().sort((a, b) => (missed(b) - missed(a)) || (r(a.id).n - r(b.id).n) || (r(a.id).t - r(b.id).t));
}
