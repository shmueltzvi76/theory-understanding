// מדריך חנייה מודרך: שקופיות עוקבות שבהן הרכב זז ממצב למצב, עם "על מה לשים לב" וכללי אצבע.
// קואורדינטות במטרים (1 מ' = 10px). כיוון 0° = הרכב פונה ימינה במסך. זווית שלילית = האף פונה למעלה.
// הכביש בישראל: נוסעים בצד ימין, ולכן החנייה במקביל היא ליד שפת המדרכה מימין לרכב (למטה במסך).
import { ic } from './icons.js';

const S = 10; // px למטר
const VEH = {
  car:   { L: 4.5, W: 1.8, color: '#0A58B5', label: 'רכב פרטי' },
  truck: { L: 9,   W: 2.5, color: '#0A58B5', label: 'משאית', cab: 2.2 },
  bus:   { L: 12,  W: 2.5, color: '#0A58B5', label: 'אוטובוס' },
  moto:  { L: 2.1, W: 0.8, color: '#0A58B5', label: 'אופנוע' },
  tractor: { L: 3.8, W: 2.0, color: '#0B7F55', label: 'טרקטור' },
};

// ---------------------------------------------------------------- תרחישים
export const MANEUVERS = {
  'car-parallel': {
    group: ['car', 'bus', 'tractor'], title: 'חנייה במקביל (לאחור)', v: 'car',
    scene: { curb: 20.5, parked: [{ x: 23, y: 18.4, L: 4.5, W: 1.8 }, { x: 11, y: 18.4, L: 4.5, W: 1.8 }] },
    rules: ['המקום צריך להיות ארוך מהרכב בערך במטר וחצי לפחות.', 'מהירות הליכה איטית. הגה מסובבים כשהרכב זז לאט – לא כשהוא עומד (שוחק צמיגים ומכביד).', 'שלושה שלבים בלבד: ימינה עד הסוף ← ישר ← שמאלה עד הסוף.', 'לפני כל תזוזה: מראות + מבט מעבר לכתף. הולך רגל יכול להופיע מכל כיוון.'],
    mistakes: ['לא אותת לפני כניסה לחנייה וביציאה ממנה.', 'פגיעה באבן השפה או עלייה עליה.', 'מרחק מאבן השפה גדול מ-40 ס"מ.', 'תיקונים רבים מדי.'],
    steps: [
      { s: { x: 23, y: 15.8, r: 0 }, t: 'עמדת פתיחה', d: 'עצור במקביל לרכב שלפני המקום, במרחק כ-60–100 ס"מ ממנו, כשהפגושים האחוריים בערך בקו אחד. אותת ימינה.', w: 'מראות, ובדיקת שטח מת. הילוך אחורי.' },
      { s: { x: 21, y: 15.8, r: 0 }, t: 'נסיעה לאחור ישר', d: 'סע לאחור לאט, ישר, עד שהמושב האחורי שלך (או הגלגל האחורי) מול הפגוש האחורי של הרכב שלידך.', w: 'הקצב איטי מאוד – כמו הליכה.' },
      { s: { x: 18.6, y: 17.2, r: -42 }, t: 'הגה ימינה עד הסוף', d: 'סובב את ההגה ימינה עד הסוף והמשך לאחור. הרכב נכנס באלכסון לכיוון המדרכה.', w: 'כלל אצבע: עוצרים לסובב חזרה כשהרכב בזווית של כ-45°, או כשבמראה השמאלית רואים את כל חזית הרכב שמאחוריך.', arrow: 'right' },
      { s: { x: 16.8, y: 18.3, r: -42 }, t: 'הגה ישר', d: 'יישר את ההגה ונסע לאחור באלכסון, עד שהפינה הקדמית-ימנית שלך עוברת את הפגוש האחורי של הרכב שלפנים.', w: 'הסתכל על הפינה הקדמית: היא הנקודה הכי קרובה לפגוע ברכב שלפנים.' },
      { s: { x: 16.6, y: 18.5, r: 0 }, t: 'הגה שמאלה עד הסוף', d: 'סובב שמאלה עד הסוף והמשך לאחור. חזית הרכב נכנסת פנימה והרכב מתיישר במקביל למדרכה.', w: 'עקוב אחרי המרחק מהרכב שמאחור – עצור לפני שאתה נוגע.', arrow: 'left' },
      { s: { x: 17, y: 18.6, r: 0 }, t: 'יישור ומירכוז', d: 'יישר הגה ונסע מעט קדימה כדי למרכז בין שני הרכבים. בלם יד, הילוך מתאים.', w: 'עד 40 ס"מ מאבן השפה. גלגלים ישרים.' },
    ],
    exit: ['בלם, הילוך, אותת שמאלה.', 'מראה + מבט מעבר לכתף שמאל – רכב יכול להגיע מהר.', 'סע לאחור מעט כדי לקבל מרווח מהרכב שלפנים.', 'הגה שמאלה תוך כדי נסיעה איטית קדימה, ויישר כשהפינה הימנית-קדמית עוברת את הרכב שלפנים.'],
    videos: [
      { id: 'i9bDlaX1sqQ', title: 'Parallel Parking – שיעור מלא', lang: 'en' },
      { id: 'kjs-oYNhcUs', title: 'How To Parallel Park From The Front', lang: 'en' },
      { id: '6Twk1ng-7Pc', title: 'חניה במקביל וחניה בניצב – כך תעברו חנייה בטסט', lang: 'he' },
      { id: 'iXITcytJ35A', title: 'שיעור נהיגה – חניה במקביל', lang: 'he' },
    ],
  },
  'car-bay': {
    group: ['car'], title: 'חנייה בניצב לאחור (מפרץ)', v: 'car',
    scene: { bays: { x0: 12.5, w: 2.5, n: 5, y0: 15, depth: 5 } },
    rules: ['חנייה לאחור קלה יותר מחנייה קדימה: מיקום ההיגוי אחורי, ולכן הרכב "נכנס" לחלל צר בקלות. וביציאה – נוסעים קדימה עם שדה ראייה מלא.', 'נקודת ייחוס: עוצרים כשהכתף שלך מול הקו השני אחרי המפרץ (משתנה מרכב לרכב – מתרגלים).', 'שתי המראות מראות מרחק שווה לקווים = הרכב ישר במפרץ.'],
    mistakes: ['כניסה עקומה – לא בדק את שתי המראות.', 'עלייה על הקו או נגיעה ברכב הסמוך.', 'לא בדק הולכי רגל מאחור לפני התחלה.'],
    steps: [
      { s: { x: 15, y: 11.5, r: 0 }, t: 'גישה', d: 'נסע לאט במקביל לשורת החניות, כ-1–1.5 מ\' מקצה המפרצים.', w: 'זהה מפרץ פנוי, ובדוק שאין הולכי רגל מאחוריו.' },
      { s: { x: 21.2, y: 11.5, r: 0 }, t: 'עצירה בנקודת הייחוס', d: 'עצור כשהכתף שלך מול הקו השני אחרי המפרץ הרצוי. אותת, הילוך אחורי.', w: 'מבט מעבר לכתף – רכב יכול לעבור מאחוריך.' },
      { s: { x: 18.3, y: 14.2, r: -55 }, t: 'הגה ימינה עד הסוף', d: 'סע לאחור לאט עם הגה ימינה עד הסוף. החלק האחורי פונה אל המפרץ.', w: 'במראה הימנית: הקו הקרוב מתקרב לרכב. במראה השמאלית: הפגוש הקדמי מתרחק מהרכב שליד.', arrow: 'right' },
      { s: { x: 17.6, y: 16.4, r: -90 }, t: 'יישור במפרץ', d: 'כששתי המראות מראות מרחק שווה בין הרכב לקווים – יישר את ההגה.', w: 'זה הרגע הקריטי: יישור מוקדם מדי = עקום; מאוחר מדי = עלייה על קו.' },
      { s: { x: 17.6, y: 17.6, r: -90 }, t: 'נסיעה ישרה לאחור', d: 'המשך לאחור ישר עד שהחזית בתוך המפרץ. עצור, בלם יד.', w: 'השתמש בקו האחורי או בעצירה על המדרכה – אל תסמוך על "הרגשה".' },
    ],
    exit: ['ביציאה מחנייה בניצב (קדימה): התקדם לאט עד שהמראות בקו עם הרכבים שלידך, ורק אז סובב.', 'אם חנית קדימה ויוצא לאחור: הכי מסוכן – אתה לא רואה רכבים שמגיעים. לאט מאוד, מראות וכתפיים.'],
    videos: [
      { id: 'V63paq83Gys', title: 'Reverse Bay Park with Reference Points', lang: 'en' },
      { id: '1g_iN4_6QaQ', title: 'Reverse Bay Parking Using the Mirrors (45°)', lang: 'en' },
      { id: 'OilFL9NloME', title: 'שיעור נהיגה – חניה בניצב', lang: 'he' },
    ],
  },
  'truck-straight': {
    group: ['truck', 'bus'], title: 'נסיעה לאחור בקו ישר (רכב כבד)', v: 'truck',
    scene: { alley: { x0: 6, x1: 30, y: 15, w: 3.6 } },
    rules: ['G.O.A.L – Get Out And Look: ירד והסתכל לפני שאתה נוסע לאחור. מה שלא ראית במו עיניך – לא קיים מבחינתך.', 'ברכב קשיח (משאית רגילה, אוטובוס): מסובבים את ראש ההגה לכיוון שאליו רוצים שהחלק האחורי ילך.', 'ברכב מחובר (גורר-תומך): הפוך – מזיזים את תחתית ההגה לכיוון שאליו רוצים שהגרור ילך.', 'תיקון קטן ומוקדם עדיף על תיקון גדול ומאוחר. משאית מגיבה באיחור.', 'כוון (מכוון) מאחור + תיאום אות עצירה. בלי קשר עין עם הכוון – עוצרים.'],
    mistakes: ['נסיעה לאחור מהירה מדי.', 'תיקונים גדולים שגורמים ל"זיגזג".', 'הסתמכות על מראה אחת בלבד.'],
    steps: [
      { s: { x: 28, y: 16.8, r: 0 }, t: 'ירד והסתכל', d: 'לפני הכול: הלכת סביב הרכב? מכשולים, בורות, קווי חשמל נמוכים, ילדים. הפעל צופר רוורס / אורות מצוקה.', w: 'בדוק את הגובה מעליך – גגונים וכבלים.' },
      { s: { x: 23, y: 16.8, r: 0 }, t: 'נסיעה איטית, מבט בשתי המראות', d: 'קצב הליכה. מסתכלים לסירוגין בשתי המראות: הרווח מהשוליים צריך להיות שווה בשני הצדדים.', w: 'עמוד בהילוך הנמוך ביותר, ושליטה במצמד/בלם.' },
      { s: { x: 18, y: 17.3, r: -3 }, t: 'סטייה קטנה', d: 'החלק האחורי התחיל לסטות לכיוון שוליים אחד (במראה – הרווח קטן בצד אחד).', w: 'כאן מתקנים – כשהסטייה עוד קטנה.' },
      { s: { x: 13, y: 16.8, r: 0 }, t: 'תיקון קטן', d: 'ברכב קשיח: סובב מעט את ההגה לכיוון שאליו אתה רוצה שהחלק האחורי ילך, ומיד החזר למרכז כשהוא מתחיל לזוז.', w: 'סיבוב של רבע סיבוב הגה, לא יותר. חכה לתגובה.', arrow: 'small' },
      { s: { x: 9, y: 16.8, r: 0 }, t: 'עצירה', d: 'עצור במרחק בטוח. בלם חנייה. במקרה של ספק – ירד שוב והסתכל.', w: 'מותר לעצור ולבדוק כמה פעמים שצריך – זה לא כישלון.' },
    ],
    exit: ['ביציאה מחנייה עם רכב ארוך: השלוחה האחורית "מתנדנדת" לצד ההפוך מהפנייה. בדוק במראה שהיא לא פוגעת ברכב, בעמוד או באדם.', 'בפנייה ימינה ביציאה: היכנס עמוק לפני שאתה מסובב – הגלגלים האחוריים חותכים פנימה.'],
    videos: [
      { id: 'bKQ4OGSniV0', title: 'Straight Line Backing – Mooney CDL', lang: 'en' },
      { id: 'zdkuVUA0eVU', title: 'How to Straight Line Back a Tractor Trailer', lang: 'en' },
      { id: 'rWqgyBuDOcU', title: 'Backing Fundamentals: Straight, Angle, Offset', lang: 'en' },
    ],
  },
  'truck-dock': {
    group: ['truck', 'bus'], title: 'כניסה לאחור לרמפה / מפרץ טעינה (90°)', v: 'truck',
    scene: { dock: { x: 18, y0: 3, w: 3.6, depth: 8 } },
    rules: ['נכנסים לאחור מצד הנהג (שמאל) כשאפשר: כך אתה רואה את הכניסה ישירות ובמראה השמאלית.', 'הכנה טובה = חצי עבודה: התרחק מהמפרץ ככל האפשר לפני ההתחלה, כדי לקבל זווית נוחה.', 'בתא הנהג: חלונות פתוחים, רדיו כבוי – שומעים את הכוון ואת הסביבה.', 'אם אתה בספק – עצור, רד והסתכל (G.O.A.L).'],
    mistakes: ['התחלה קרובה מדי למפרץ – אין מקום לזווית.', 'שכחה של השלוחה האחורית ושל הפינה הקדמית שמתנדנדת החוצה.', 'הגעה לרמפה מהר מדי – פגיעה ברמפה.'],
    steps: [
      { s: { x: 12, y: 15.5, r: 0 }, t: 'גישה', d: 'נסע לאט לאורך הרחבה, כשהמפרץ משמאל. השאר מרחק של כמה מטרים מהמפרץ.', w: 'בדוק שהרחבה מימין פנויה – החזית תתנדנד לשם.' },
      { s: { x: 25, y: 16.5, r: 0 }, t: 'עבור את המפרץ', d: 'המשך עד שהגלגלים האחוריים עברו את הכניסה למפרץ במעט. עצור, אותת, אורות מצוקה.', w: 'ירד והסתכל אם צריך. וודא שהכוון במקום.' },
      { s: { x: 21.5, y: 13.5, r: 50 }, t: 'הגה שמאלה, לאחור', d: 'סובב שמאלה ונסע לאט לאחור: החלק האחורי פונה לתוך המפרץ.', w: 'עקוב במראה השמאלית אחרי הפינה האחורית מול קצה המפרץ.', arrow: 'left' },
      { s: { x: 19.8, y: 9.5, r: 90 }, t: 'התיישרות', d: 'כשהרכב כמעט במקביל לקווי המפרץ – יישר את ההגה, ואם צריך תקן מעט.', w: 'השלוחה הקדמית מתנדנדת ימינה – שים עין גם עליה.' },
      { s: { x: 19.8, y: 7, r: 90 }, t: 'עד הרמפה', d: 'נסע לאחור ישר עד הרמפה, באיטיות מקסימלית. עצור, בלם חנייה, כבה מנוע.', w: 'נעלי ביטחון (רכב מעל 5,000 ק"ג).' },
    ],
    exit: ['ביציאה מהרמפה: נסע ישר קדימה עד שכל הרכב מחוץ למפרץ, ורק אז פנה.', 'שלוחה אחורית: בפנייה החלק האחורי זז החוצה לצד ההפוך. מראה!'],
    videos: [
      { id: '6o1DUxUsREs', title: 'Alley Docking / Backing Between Two Trucks', lang: 'en' },
      { id: 'Tj8zdT1FaFE', title: 'CDL: Straight Line, Offset, Alley Dock', lang: 'en' },
    ],
  },
  'moto-park': {
    group: ['moto', 'ebike'], title: 'חניית אופנוע: אלכסון, אחור לשפה', v: 'moto',
    scene: { curb: 20.5, parked: [{ x: 22, y: 18.8, L: 4.5, W: 1.8 }] },
    rules: ['מחנים עם הגלגל האחורי לכיוון המדרכה בזווית – כך יוצאים קדימה, רואים את התנועה, ולא צריך לגרור את האופנוע לאחור במורד.', 'בשיפוע: השאר הילוך ראשון משולב, והחנה כך שהאופנוע נשען בבטחה על הרגלית ולא "רוצה" להתגלגל ממנה.', 'משטח רך (חול, אספלט חם): לוחית מתחת לרגלית – אחרת היא שוקעת והאופנוע נופל.', 'אל תחסום מעבר הולכי רגל, רמפות או יציאות.'],
    mistakes: ['חנייה עם החזית לשפה במורד – אי אפשר להוציא.', 'רגלית על משטח רך.', 'השארת הכידון ישר – האופנוע פחות יציב. מסובבים את הכידון לצד הרגלית.'],
    steps: [
      { s: { x: 14, y: 16, r: 0 }, t: 'בחירת מקום', d: 'עבור לאט, ובחר מקום עם משטח יציב. אותת.', w: 'בדוק שיפוע ומשטח לפני שעוצרים.' },
      { s: { x: 16.5, y: 18, r: -45 }, t: 'עצירה בזווית', d: 'עצור כשהאופנוע בזווית של כ-45° לשפה, החזית לכיוון הכביש. דום מנוע.', w: 'רגליים על הקרקע, ידיים על הכידון.' },
      { s: { x: 15.6, y: 19, r: -45 }, t: 'דחיפה לאחור', d: 'דחוף בעזרת הרגליים לאחור עד שהגלגל האחורי קרוב לשפה.', w: 'בשיפוע במורד לשפה – בלם קדמי לחוץ קלות.' },
      { s: { x: 15.6, y: 19, r: -45 }, t: 'רגלית והילוך', d: 'הורד רגלית, סובב כידון לצד הרגלית, השאר בהילוך ראשון. נעל.', w: 'בדוק שהאופנוע יציב לפני שאתה מתרחק.' },
    ],
    exit: ['ביציאה: מראות ומבט לאחור, אותת, וצא בקו ישר עד שאתה בתוך הנתיב – לא באלכסון לתוך התנועה.'],
    videos: [
      { id: 'F2zc_I8yPYE', title: 'How To Park a Motorcycle – Harley-Davidson Riding Academy', lang: 'en' },
      { id: 'i98bfRJtO78', title: 'Motorcycle Skills: Safe Parking on Inclines', lang: 'en' },
      { id: 'IT9tIMFe_Rg', title: 'Tips On How To Properly Park Your Motorcycle', lang: 'en' },
    ],
  },
};

export const maneuversFor = group => Object.entries(MANEUVERS).filter(([, m]) => m.group.includes(group));

// ---------------------------------------------------------------- רינדור סצנה
const px = m => m * S;
function sceneSVG(m) {
  const sc = m.scene, out = [];
  out.push(`<rect x="0" y="0" width="360" height="240" fill="var(--asphalt)"/>`);
  if (sc.curb != null) {
    out.push(`<rect x="0" y="${px(sc.curb)}" width="360" height="${240 - px(sc.curb)}" fill="#9AA6B4"/><rect x="0" y="${px(sc.curb)}" width="360" height="4" fill="#E9EDF2"/>`);
    out.push(`<line x1="0" x2="360" y1="${px(sc.curb) - 66}" y2="${px(sc.curb) - 66}" stroke="#F2B705" stroke-width="2" stroke-dasharray="16 12" opacity=".8"/>`);
  }
  if (sc.bays) {
    const b = sc.bays;
    out.push(`<rect x="0" y="${px(b.y0 + b.depth)}" width="360" height="40" fill="#9AA6B4"/>`);
    for (let i = 0; i <= b.n; i++) out.push(`<line x1="${px(b.x0 + i * b.w)}" x2="${px(b.x0 + i * b.w)}" y1="${px(b.y0)}" y2="${px(b.y0 + b.depth)}" stroke="#E9EDF2" stroke-width="2.5"/>`);
    [0, 1, 3, 4].forEach(i => out.push(car(b.x0 + i * b.w + b.w / 2, b.y0 + b.depth / 2 + 0.2, 4.4, 1.8, -90, '#5B6879')));
    out.push(`<rect x="${px(b.x0 + 2 * b.w) + 2}" y="${px(b.y0) + 2}" width="${px(b.w) - 4}" height="${px(b.depth) - 4}" fill="#F2B705" opacity=".18"/>`);
  }
  if (sc.alley) { const a = sc.alley; out.push(`<rect x="${px(a.x0)}" y="${px(a.y)}" width="${px(a.x1 - a.x0)}" height="${px(a.w)}" fill="none" stroke="#F2B705" stroke-width="2" stroke-dasharray="3 7"/>`);
    for (let x = a.x0; x <= a.x1; x += 3) { out.push(`<circle cx="${px(x)}" cy="${px(a.y)}" r="3" fill="#F57C00"/><circle cx="${px(x)}" cy="${px(a.y + a.w)}" r="3" fill="#F57C00"/>`); } }
  if (sc.dock) { const d = sc.dock; out.push(`<rect x="${px(d.x)}" y="0" width="${px(d.w)}" height="${px(d.depth + d.y0)}" fill="#3A4757"/><rect x="${px(d.x) - 30}" y="0" width="30" height="${px(d.depth + d.y0)}" fill="#5B6879"/><rect x="${px(d.x + d.w)}" y="0" width="30" height="${px(d.depth + d.y0)}" fill="#5B6879"/><rect x="${px(d.x)}" y="0" width="${px(d.w)}" height="${px(d.y0)}" fill="#7A8696"/><text x="${px(d.x + d.w / 2)}" y="${px(d.y0) - 8}" font-size="10" fill="#fff" text-anchor="middle">רמפה</text>`); }
  (sc.parked || []).forEach(p => out.push(car(p.x, p.y, p.L, p.W, 0, '#5B6879')));
  return out.join('');
}
function car(x, y, L, W, r, color) {
  return `<g transform="translate(${px(x)} ${px(y)}) rotate(${r})"><rect x="${-px(L) / 2}" y="${-px(W) / 2}" width="${px(L)}" height="${px(W)}" rx="4" fill="${color}"/><rect x="${px(L) / 2 - px(L) * 0.32}" y="${-px(W) / 2 + 2}" width="${px(L) * 0.18}" height="${px(W) - 4}" rx="2" fill="#fff" opacity=".35"/></g>`;
}
function vehicleSVG(v) {
  const V = VEH[v] || VEH.car, L = px(V.L), W = px(V.W);
  const cab = V.cab ? `<rect x="${L / 2 - px(V.cab)}" y="${-W / 2}" width="${px(V.cab)}" height="${W}" rx="4" fill="#06397A"/>` : `<rect x="${L / 2 - L * 0.32}" y="${-W / 2 + 2}" width="${L * 0.18}" height="${W - 4}" rx="2" fill="#fff" opacity=".55"/>`;
  return `<rect x="${-L / 2}" y="${-W / 2}" width="${L}" height="${W}" rx="${v === 'moto' ? 4 : 5}" fill="${V.color}"/>${cab}<polygon points="${L / 2 + 6},0 ${L / 2},-4 ${L / 2},4" fill="#F2B705"/>`;
}

// ---------------------------------------------------------------- רכיב השקופיות
export function renderManeuver(el, key, openVideo) {
  const m = MANEUVERS[key]; let i = 0;
  el.innerHTML = `<div class="pk">
    <svg viewBox="0 0 360 240" class="pk-svg" role="img" aria-label="${m.title}">${sceneSVG(m)}
      <g class="pk-trail"></g><g class="pk-veh">${vehicleSVG(m.v)}</g><g class="pk-ann"></g></svg>
    <div class="pk-nav"><button class="pk-btn" data-step="-1" aria-label="השלב הקודם">${ic('chevron-right')}</button>
      <div class="pk-dots">${m.steps.map((_, k) => `<button data-k="${k}" aria-label="שלב ${k + 1}"></button>`).join('')}</div>
      <button class="pk-btn next" data-step="1" aria-label="השלב הבא">${ic('chevron-left')}</button></div>
    <div class="pk-step" aria-live="polite"></div></div>`;
  const veh = el.querySelector('.pk-veh'), trail = el.querySelector('.pk-trail'), ann = el.querySelector('.pk-ann');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const place = (s, animate) => {
    veh.style.transition = animate && !reduce ? 'transform .9s cubic-bezier(.16,1,.3,1)' : 'none';
    veh.style.transform = `translate(${px(s.x)}px, ${px(s.y)}px) rotate(${s.r}deg)`;
  };
  const draw = (animate = true) => {
    const st = m.steps[i];
    place(st.s, animate);
    // עקבות: מיקומי השלבים הקודמים, שקופים
    trail.innerHTML = m.steps.slice(0, i).map(p => `<g transform="translate(${px(p.s.x)} ${px(p.s.y)}) rotate(${p.s.r})" opacity=".18">${vehicleSVG(m.v)}</g>`).join('')
      + (i ? `<polyline points="${m.steps.slice(0, i + 1).map(p => `${px(p.s.x)},${px(p.s.y)}`).join(' ')}" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 4" opacity=".7"/>` : '');
    ann.innerHTML = st.arrow ? `<g transform="translate(330 24)"><circle r="18" fill="#fff"/><text y="5" font-size="12" font-weight="800" text-anchor="middle" fill="#15202C">${st.arrow === 'right' ? 'ימינה' : st.arrow === 'left' ? 'שמאלה' : 'מעט'}</text></g>` : '';
    el.querySelectorAll('.pk-dots button').forEach((d, k) => d.className = k === i ? 'on' : k < i ? 'done' : '');
    el.querySelector('.pk-step').innerHTML = `<div class="pk-n">שלב ${i + 1} מתוך ${m.steps.length}</div><h3>${st.t}</h3><p>${st.d}</p><p class="pk-watch">${ic('eye')}<span><b>שים לב:</b> ${st.w}</span></p>`;
    el.querySelector('[data-step="-1"]').disabled = i === 0;
    el.querySelector('[data-step="1"]').disabled = i === m.steps.length - 1;
  };
  // ב-RTL: החץ הימני = השלב הקודם, החץ השמאלי = השלב הבא (כיוון הקריאה)
  el.querySelectorAll('.pk-btn').forEach(b => b.onclick = () => { i = Math.max(0, Math.min(m.steps.length - 1, i + +b.dataset.step)); draw(); });
  el.querySelectorAll('.pk-dots button').forEach(s => s.onclick = () => { i = +s.dataset.k; draw(); });
  // החלקה באצבע
  let x0 = null;
  el.querySelector('.pk-svg').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  el.querySelector('.pk-svg').addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { i = Math.max(0, Math.min(m.steps.length - 1, i + (dx > 0 ? 1 : -1))); draw(); } x0 = null; });
  place(m.steps[0].s, false); requestAnimationFrame(() => draw(false));
}
