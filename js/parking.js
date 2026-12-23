// מדריך חנייה מודרך: שקופיות עוקבות שבהן הרכב זז ממצב למצב, עם "על מה לשים לב" וכללי אצבע.
// קואורדינטות במטרים (1 מ' = 10px). כיוון 0° = הרכב פונה ימינה במסך. זווית שלילית = האף פונה למעלה.
// הכביש בישראל: נוסעים בצד ימין, ולכן החנייה במקביל היא ליד שפת המדרכה מימין לרכב (למטה במסך).
// התנועה מחושבת במודל קינמטי (אופניים): כל שלב = רצף [היגוי, מרחק]. היגוי: ‎+1 = ימינה עד הסוף, ‎-1 = שמאלה עד הסוף.
// מרחק שלילי = נסיעה לאחור. נקודת הייחוס היא הסרן האחורי, ולכן ברוורס עם הגה ימינה – החלק האחורי זז ימינה (כמו במציאות).
import { ic } from './icons.js';
import { car as carV, truck as truckV, bus as busV, moto as motoV, at, AXLES } from './vehicles.js';
import { state } from './store.js';
import { LICENSES } from './knowledge.js';
import { howto } from './sims.js';

const S = 10; // px למטר
const YOU = '#1463CC';
// R = רדיוס הסיבוב המינימלי של הסרן האחורי (מ')
const VEH = {
  car:   { L: 4.5, W: 1.8, R: 4.6, label: 'רכב פרטי', draw: lt => carV({ len: 45, w: 18, color: YOU, lights: lt }) },
  truck: { L: 9,   W: 2.5, R: 8,   label: 'משאית', draw: lt => truckV({ len: 90, w: 25, color: YOU, cargoColor: '#8DB6EC', lights: lt }) },
  // אוטובוס (מידיבוס 9 מ'): אותן מידות וקינמטיקה כמו המשאית בתרגולים – רק הציור שונה, ללומדי D/D1
  bus:   { L: 9,   W: 2.5, R: 8,   label: 'אוטובוס', draw: lt => busV({ len: 90, w: 25, color: YOU, roof: '#8DB6EC', lights: lt }) },
  moto:  { L: 2.1, W: 0.8, R: 2.2, label: 'אופנוע', draw: lt => motoV({ len: 21, w: 8, color: YOU, lights: lt }) },
};

// ---------------------------------------------------------------- תרחישים
export const MANEUVERS = {
  'car-parallel': {
    group: ['car'], title: 'חנייה במקביל (לאחור)', v: 'car',
    scene: { curb: 20.5, centre: 14.2, parked: [{ x: 23, y: 19.3, c: '#5B6879' }, { x: 11, y: 19.3, c: '#8A5A3C' }] }, start: { x: 23, y: 16.7, r: 0 },
    rules: ['המקום צריך להיות ארוך מהרכב בערך במטר וחצי לפחות.', 'מהירות הליכה איטית. הגה מסובבים כשהרכב זז לאט – לא כשהוא עומד (שוחק צמיגים ומכביד).', 'שלושה שלבים בלבד: ימינה עד הסוף ← ישר ← שמאלה עד הסוף.', 'לפני כל תזוזה: מראות + מבט מעבר לכתף. הולך רגל יכול להופיע מכל כיוון.'],
    mistakes: ['לא אותת לפני כניסה לחנייה וביציאה ממנה.', 'פגיעה באבן השפה או עלייה עליה.', 'מרחק מאבן השפה גדול מ-40 ס"מ.', 'תיקונים רבים מדי.'],
    steps: [
      { go: [], lt: { indR: 1, brake: 1 }, t: 'עמדת פתיחה', d: 'עצור במקביל לרכב שלפני המקום, במרחק כ-60–100 ס"מ ממנו, כשהפגושים האחוריים בערך בקו אחד. אותת ימינה.', w: 'מראות, ובדיקת שטח מת. הילוך אחורי.' },
      { go: [[0, -0.7]], lt: { indR: 1 }, t: 'נסיעה לאחור ישר', d: 'סע לאחור לאט, ישר, עד שהמושב האחורי שלך (או הגלגל האחורי) מול הפגוש האחורי של הרכב שלידך.', w: 'הקצב איטי מאוד – כמו הליכה.' },
      { go: [[1, -3.21]], lt: { indR: 1 }, t: 'הגה ימינה עד הסוף', d: 'סובב את ההגה ימינה עד הסוף והמשך לאחור. החלק האחורי נכנס באלכסון לכיוון המדרכה, והחזית פונה החוצה לכביש.', w: 'כלל אצבע: עוצרים כשהרכב בזווית של כ-40–45°, או כשבמראה השמאלית רואים את כל חזית הרכב שמאחוריך.' },
      { go: [[0, -0.7]], lt: { indR: 1 }, t: 'הגה ישר', d: 'יישר את ההגה וסע לאחור באלכסון, עד שהפינה הקדמית-ימנית שלך עוברת את הפגוש האחורי של הרכב שלפנים.', w: 'הסתכל על הפינה הקדמית: היא הנקודה הכי קרובה לפגוע ברכב שלפנים.' },
      { go: [[-1, -3.21]], lt: { indR: 1, brake: 1 }, t: 'הגה שמאלה עד הסוף', d: 'סובב שמאלה עד הסוף והמשך לאחור. חזית הרכב נכנסת פנימה והרכב מתיישר במקביל למדרכה.', w: 'עקוב אחרי המרחק מהרכב שמאחור – עצור לפני שאתה נוגע.' },
      { go: [[0, 1.16]], lt: { brake: 1 }, t: 'יישור ומרכוז', d: 'יישר הגה וסע מעט קדימה כדי למרכז בין שני הרכבים. בלם יד, הילוך מתאים.', w: 'עד 40 ס"מ מאבן השפה. גלגלים ישרים.' },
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
    scene: { bays: { x0: 12.5, w: 2.5, n: 5, y0: 15, depth: 5, target: 2 } }, start: { x: 19, y: 12.6, r: 0 },
    rules: ['חנייה לאחור קלה יותר מחנייה קדימה: הגלגלים המכוונים מלפנים, ולכן ברוורס החלק האחורי "נכנס" לחלל צר בקלות. וביציאה – נוסעים קדימה עם שדה ראייה מלא.', 'נקודת ייחוס: עוצרים כשהכתף שלך עברה את הקו השני אחרי המפרץ (המיקום המדויק משתנה מרכב לרכב – מתרגלים).', 'שתי המראות מראות מרחק שווה לקווים = הרכב ישר במפרץ.'],
    mistakes: ['כניסה עקומה – לא בדק את שתי המראות.', 'עלייה על הקו או נגיעה ברכב הסמוך.', 'לא בדק הולכי רגל מאחור לפני התחלה.'],
    steps: [
      { go: [], gear: 'D', t: 'גישה', d: 'סע לאט במקביל לשורת החניות, כ-1–1.5 מ\' מקצה המפרצים. המפרץ הפנוי מימינך.', w: 'זהה מפרץ פנוי, ובדוק שאין הולכי רגל מאחוריו.' },
      { go: [[0, 5.73]], lt: { indR: 1, brake: 1 }, t: 'עצירה בנקודת הייחוס', d: 'עצור כשהכתף שלך מגיעה בערך לקו השני אחרי המפרץ הרצוי. אותת ימינה, הילוך אחורי.', w: 'מבט מעבר לכתף – רכב יכול לעבור מאחוריך.' },
      { go: [[1, -3.6]], lt: { indR: 1 }, t: 'הגה ימינה עד הסוף', d: 'סע לאחור לאט עם הגה ימינה עד הסוף. החלק האחורי פונה אל המפרץ, והחזית מתנדנדת החוצה לשביל.', w: 'במראה הימנית: הקו הקרוב מתקרב לרכב. ומבט קדימה – החזית מתנדנדת לכיוון רכבים בשביל.' },
      { go: [[1, -3.626], [0, 0]], lt: { indR: 1 }, t: 'יישור במפרץ', d: 'כששתי המראות מראות מרחק שווה בין הרכב לקווים – יישר את ההגה.', w: 'זה הרגע הקריטי: יישור מוקדם מדי = עקום; מאוחר מדי = עלייה על קו.' },
      { go: [[0, -1.8]], lt: { brake: 1 }, t: 'נסיעה ישרה לאחור', d: 'המשך לאחור ישר עד שכל הרכב בתוך המפרץ. עצור, בלם יד.', w: 'השתמש בקו האחורי או בעצירה על המדרכה – אל תסמוך על "הרגשה".' },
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
    scene: { alley: { x0: 3, x1: 34, y: 14.8, w: 4 } }, start: { x: 28, y: 16.8, r: 0 },
    rules: ['G.O.A.L – Get Out And Look: רד והסתכל לפני שאתה נוסע לאחור. מה שלא ראית במו עיניך – לא קיים מבחינתך.', 'ברכב קשיח (משאית רגילה, אוטובוס): מסובבים את ראש ההגה לכיוון שאליו רוצים שהחלק האחורי ילך.', 'ברכב מורכב (גורר-תומך ונתמך): הפוך – מזיזים את תחתית ההגה לכיוון שאליו רוצים שהגרור ילך.', 'תיקון קטן ומוקדם עדיף על תיקון גדול ומאוחר. משאית מגיבה באיחור.', 'כוון (מכוון) מאחור + תיאום אות עצירה. בלי קשר עין עם הכוון – עוצרים.'],
    mistakes: ['נסיעה לאחור מהירה מדי.', 'תיקונים גדולים שגורמים ל"זיגזג".', 'הסתמכות על מראה אחת בלבד.'],
    steps: [
      { go: [], lt: { hazard: 1, brake: 1 }, t: 'רד והסתכל', d: 'לפני הכול: הלכת סביב הרכב? מכשולים, בורות, קווי חשמל נמוכים, ילדים. הפעל צופר רוורס / אורות מצוקה.', w: 'בדוק את הגובה מעליך – גגונים וכבלים.' },
      { go: [[0, -4]], lt: { hazard: 1 }, t: 'נסיעה איטית, מבט בשתי המראות', d: 'קצב הליכה. מסתכלים לסירוגין בשתי המראות: הרווח מהשוליים צריך להיות שווה בשני הצדדים.', w: 'נסיעה בהילוך הנמוך ביותר, ושליטה במצמד/בלם.' },
      { go: [[0.07, -5]], lt: { hazard: 1 }, t: 'סטייה קטנה', d: 'החלק האחורי התחיל לסטות ימינה, לכיוון שורת הקונוסים הימנית: במראה הימנית הרווח קטן, בשמאלית הוא גדל.', w: 'כאן מתקנים – כשהסטייה עוד קטנה.' },
      { go: [[-0.15, -4.5], [0, 0]], lt: { hazard: 1 }, t: 'תיקון קטן', d: 'ברכב קשיח: סובב את ראש ההגה מעט שמאלה – לכיוון שאליו אתה רוצה שהחלק האחורי ילך – ומיד החזר למרכז כשהוא מתחיל לזוז. שים לב: החזית זזה לצד ההפוך (ימינה).', w: 'סיבוב של רבע סיבוב הגה, לא יותר. חכה לתגובה.' },
      { go: [[0.08, -4], [0, 0]], lt: { hazard: 1, brake: 1 }, t: 'יישור ועצירה', d: 'תיקון-נגד קטן כדי ליישר את הרכב, ועצור במרחק בטוח. בלם חנייה. במקרה של ספק – רד שוב והסתכל.', w: 'מותר לעצור ולבדוק כמה פעמים שצריך – זה לא כישלון.' },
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
    scene: { dock: { x: 18, y0: 3, w: 3.6, depth: 8 } }, hud: [4, 36], start: { x: 10, y: 17, r: 0 },
    rules: ['נכנסים לאחור מצד הנהג (שמאל) כשאפשר: כך אתה רואה את הכניסה ישירות ובמראה השמאלית.', 'הכנה טובה = חצי עבודה: התרחק מהמפרץ ככל האפשר לפני ההתחלה, כדי לקבל זווית נוחה.', 'בתא הנהג: חלונות פתוחים, רדיו כבוי – שומעים את הכוון ואת הסביבה.', 'אם אתה בספק – עצור, רד והסתכל (G.O.A.L).'],
    mistakes: ['התחלה קרובה מדי למפרץ – אין מקום לזווית.', 'שכחה של השלוחה האחורית ושל הפינה הקדמית שמתנדנדת החוצה.', 'הגעה לרמפה מהר מדי – פגיעה ברמפה.'],
    steps: [
      { go: [], gear: 'D', t: 'גישה', d: 'סע לאט לאורך הרחבה, כשהמפרץ משמאלך (צד הנהג). השאר מרחק של כמה מטרים מהמפרץ.', w: 'בדוק שהרחבה מימין פנויה – החזית תתנדנד לשם.' },
      { go: [[0, 19.83]], lt: { hazard: 1, brake: 1 }, t: 'עבור את המפרץ', d: 'המשך קדימה עד שהגלגלים האחוריים עברו את המפרץ בכמה מטרים – משאית צריכה מקום לקשת. עצור, הפעל אורות מצוקה.', w: 'רד והסתכל אם צריך. ודא שהכוון במקום.' },
      { go: [[-1, -6.28]], lt: { hazard: 1 }, t: 'הגה שמאלה, לאחור', d: 'סובב שמאלה עד הסוף וסע לאט לאחור: החלק האחורי פונה שמאלה, לתוך המפרץ.', w: 'עקוב במראה השמאלית (וישירות מהחלון) אחרי הפינה האחורית מול קצה המפרץ.' },
      { go: [[-1, -6.286], [0, 0]], lt: { hazard: 1 }, t: 'התיישרות', d: 'כשהרכב כמעט במקביל לקווי המפרץ – יישר את ההגה, ואם צריך תקן מעט.', w: 'השלוחה הקדמית מתנדנדת ימינה – שים עין גם עליה.' },
      { go: [[0, -3.28]], lt: { brake: 1 }, t: 'עד הרמפה', d: 'סע לאחור ישר עד הרמפה, באיטיות מקסימלית. עצור, בלם חנייה, כבה מנוע.', w: 'נעלי ביטחון (רכב מעל 5,000 ק"ג).' },
    ],
    exit: ['ביציאה מהרמפה: סע ישר קדימה עד שכל הרכב מחוץ למפרץ, ורק אז פנה.', 'שלוחה אחורית: בפנייה החלק האחורי זז החוצה לצד ההפוך. מראה!'],
    videos: [
      { id: '6o1DUxUsREs', title: 'Alley Docking / Backing Between Two Trucks', lang: 'en' },
      { id: 'Tj8zdT1FaFE', title: 'CDL: Straight Line, Offset, Alley Dock', lang: 'en' },
    ],
  },
  'moto-park': {
    group: ['moto', 'ebike'], title: 'חניית אופנוע: אלכסון, אחור לשפה', v: 'moto',
    scene: { curb: 20.5, centre: 14.2, parked: [{ x: 22, y: 19.3, c: '#5B6879' }] }, view: [70, 126, 180, 120], hud: [73, 134], start: { x: 13, y: 18.9, r: 0 },
    rules: ['מחנים עם הגלגל האחורי לכיוון המדרכה בזווית – כך יוצאים קדימה, רואים את התנועה, ולא צריך לגרור את האופנוע לאחור במורד.', 'בשיפוע: השאר הילוך ראשון משולב, והחנה כך שהאופנוע נשען בבטחה על הרגלית ולא "רוצה" להתגלגל ממנה.', 'משטח רך (חול, אספלט חם): לוחית מתחת לרגלית – אחרת היא שוקעת והאופנוע נופל.', 'אל תחסום מעבר הולכי רגל, רמפות או יציאות.'],
    mistakes: ['חנייה עם החזית לשפה במורד – אי אפשר להוציא.', 'רגלית על משטח רך.', 'השארת הכידון ישר – האופנוע פחות יציב. מסובבים את הכידון לצד הרגלית.'],
    steps: [
      { go: [], gear: 'D', lt: { indR: 1 }, t: 'בחירת מקום', d: 'עבור לאט, ובחר מקום עם משטח יציב. אותת ימינה.', w: 'בדוק שיפוע ומשטח לפני שעוצרים.' },
      { go: [[-1, 1.73]], lt: { brake: 1 }, t: 'עצירה בזווית', d: 'פנה שמאלה, הרחק מהשפה, ועצור כשהאופנוע בזווית של כ-45° לשפה, החזית לכיוון הכביש. דומם מנוע.', w: 'רגליים על הקרקע, ידיים על הכידון.' },
      { go: [[0, -2.1]], t: 'דחיפה לאחור', d: 'דחוף בעזרת הרגליים לאחור עד שהגלגל האחורי קרוב לשפה.', w: 'בשיפוע במורד לשפה – בלם קדמי לחוץ קלות.' },
      { go: [], steerShow: -1, t: 'רגלית והילוך', d: 'הורד רגלית, סובב כידון לצד הרגלית, השאר בהילוך ראשון. נעל.', w: 'בדוק שהאופנוע יציב לפני שאתה מתרחק.' },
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

// ---------------------------------------------------------------- קינמטיקה
// מחשבת לכל שלב: s = מצב סופי {x,y,r} (מרכז הרכב), path = דגימות לאורך הדרך, gear/steer לתצוגה.
function simulate(m) {
  const V = VEH[m.v], off = -(AXLES[m.v] || AXLES.car)[1] * V.L;
  let th = m.start.r * Math.PI / 180, ax = m.start.x - off * Math.cos(th), ay = m.start.y - off * Math.sin(th);
  const pose = () => ({ x: ax + off * Math.cos(th), y: ay + off * Math.sin(th), r: th * 180 / Math.PI });
  m.steps.forEach(st => {
    const path = [pose()];
    for (const [k, ds] of st.go) {
      const n = Math.max(1, Math.ceil(Math.abs(ds) / 0.1));
      for (let j = 0; j < n; j++) { const d = ds / n; ax += d * Math.cos(th); ay += d * Math.sin(th); th += d * k / V.R; path.push(pose()); }
    }
    const last = [...st.go].reverse().find(g => g[1] !== 0); // הקטע האחרון שבו הרכב זז (קובע הילוך)
    st.s = pose(); st.path = path;
    // gear מפורש בשלב = תצוגה בלבד (למשל "גישה": נוסעים לאט, אבל אין תזוזה מחושבת בשקופית)
    st.gear = st.gear || (last ? (last[1] < 0 ? 'R' : 'D') : 'P');
    // רצף ההיגוי לאורך השלב (למשל "ימינה עד הסוף ← ישר"); steerShow = היגוי בעמידה (בלי תזוזה)
    st.steers = st.steerShow != null ? [st.steerShow] : st.go.map(g => g[0]).filter((k, j, a) => j === 0 || k !== a[j - 1]);
    if (!st.steers.length) st.steers = [0];
    st.steer = st.steers[st.steers.length - 1];
    st.moved = path.length > 1 && st.go.some(g => g[1] !== 0);
  });
}
Object.values(MANEUVERS).forEach(simulate);

// ---------------------------------------------------------------- רינדור סצנה
const px = m => m * S;
const f = v => Math.round(v * 10) / 10;
const cone = (x, y) => `<g transform="translate(${f(x)} ${f(y)})"><rect x="-2.5" y="-2.5" width="5" height="5" rx="1" fill="#1E242B" opacity=".6"/><circle r="2.4" fill="#F57C00"/><circle r="1.3" fill="#fff"/><circle r=".6" fill="#F57C00"/></g>`;
const parkedCar = (x, y, r, c) => at(px(x), px(y), r, carV({ len: 45, w: 18, color: c }));
function sidewalk(y0, h) {
  const o = [`<rect x="0" y="${y0}" width="360" height="${h}" fill="#A3ADB9"/>`];
  for (let x = 0; x < 360; x += 24) o.push(`<line x1="${x}" y1="${y0 + 4}" x2="${x}" y2="${y0 + h}" stroke="#8C96A3" stroke-width="1"/>`);
  o.push(`<rect x="0" y="${y0}" width="360" height="4" fill="#E2E7EC"/>`);
  return o.join('');
}
function sceneSVG(m) {
  const sc = m.scene, out = [];
  out.push(`<rect x="0" y="0" width="360" height="240" fill="var(--asphalt)"/>`);
  if (sc.curb != null) {
    out.push(sidewalk(px(sc.curb), 240 - px(sc.curb)));
    // קו מרכז בכביש דו-סטרי בישראל: לבן מקווקו (צהוב שמור לשפה/תחבורה ציבורית/איסור עצירה)
    if (sc.centre != null) out.push(`<line x1="0" x2="360" y1="${px(sc.centre)}" y2="${px(sc.centre)}" stroke="#F4F6F8" stroke-width="2" stroke-dasharray="20 14" opacity=".9"/>`,
      // בסצנה מוגדלת (view) הכיתוב נופל מחוץ לתמונה ונחתך – לא מציירים אותו
      m.view ? '' : `<text x="8" y="${px(sc.centre) - 7}" direction="rtl" font-size="12.5" fill="#C9D1DA" opacity=".9" text-anchor="end">← תנועה נגדית</text><text x="8" y="${px(sc.centre) + 15}" direction="rtl" font-size="12.5" fill="#C9D1DA" opacity=".9" text-anchor="end">הנתיב שלך →</text>`,
      sidewalk(0, px(sc.centre - 5.8)).replace(/y1="(\d+)"/g, (a, v) => `y1="${+v - 4}"`).replace(`y="0" width="360" height="4" fill="#E2E7EC"`, `y="${px(sc.centre - 5.8) - 4}" width="360" height="4" fill="#E2E7EC"`),
      at(px(17), px(sc.centre - 1.9), 180, carV({ len: 45, w: 18, color: '#9AA5B1' })));
  }
  if (sc.bays) {
    const b = sc.bays;
    out.push(sidewalk(px(b.y0 + b.depth), 240 - px(b.y0 + b.depth)));
    out.push(`<rect x="${px(b.x0 + b.target * b.w) + 2}" y="${px(b.y0) + 2}" width="${px(b.w) - 4}" height="${px(b.depth) - 4}" fill="#F2B705" opacity=".14"/><text x="${px(b.x0 + (b.target + .5) * b.w)}" y="${px(b.y0 + b.depth) - 8}" font-size="13" font-weight="800" fill="#F2B705" text-anchor="middle" opacity=".7">P</text>`);
    for (let i = 0; i <= b.n; i++) out.push(`<line x1="${px(b.x0 + i * b.w)}" x2="${px(b.x0 + i * b.w)}" y1="${px(b.y0)}" y2="${px(b.y0 + b.depth)}" stroke="#F4F6F8" stroke-width="2"/>`);
    out.push(`<line x1="${px(b.x0)}" x2="${px(b.x0 + b.n * b.w)}" y1="${px(b.y0 + b.depth) - 1}" y2="${px(b.y0 + b.depth) - 1}" stroke="#F4F6F8" stroke-width="2"/>`);
    const cols = ['#5B6879', '#8A5A3C', null, '#6E7F8F', '#9AA5B1'];
    for (let i = 0; i < b.n; i++) if (i !== b.target) out.push(parkedCar(b.x0 + (i + .5) * b.w, b.y0 + b.depth / 2 + .3, -90, cols[i]));
  }
  if (sc.alley) {
    const a = sc.alley;
    out.push(`<rect x="0" y="0" width="360" height="240" fill="#000" opacity=".06"/>`);
    for (let x = a.x0; x <= a.x1; x += 3.1) out.push(cone(px(x), px(a.y)), cone(px(x), px(a.y + a.w)));
    out.push(`<text x="${px(a.x1) - 2}" y="${px(a.y) - 10}" direction="rtl" font-size="12.5" fill="#C9D1DA" text-anchor="start">מסלול קונוסים ברוחב ${a.w} מ'</text>`);
  }
  if (sc.dock) {
    const d = sc.dock, x0 = px(d.x), x1 = px(d.x + d.w), yb = px(d.y0 + d.depth);
    out.push(`<rect x="0" y="0" width="360" height="${px(d.y0)}" fill="#6B7684"/><rect x="0" y="${px(d.y0) - 3}" width="360" height="3" fill="#4A5563"/>`);
    out.push(`<text x="60" y="${px(d.y0) - 9}" font-size="12.5" fill="#fff" text-anchor="middle">מחסן</text>`);
    out.push(`<rect x="${x0}" y="${px(d.y0)}" width="${x1 - x0}" height="${yb - px(d.y0)}" fill="#323C48"/>`);
    out.push(`<rect x="${x0 - 30}" y="${px(d.y0)}" width="30" height="${yb - px(d.y0)}" fill="#8995A3"/><rect x="${x1}" y="${px(d.y0)}" width="30" height="${yb - px(d.y0)}" fill="#8995A3"/>`);
    for (let y = px(d.y0) + 6; y < yb; y += 10) out.push(`<line x1="${x0 - 30}" x2="${x0}" y1="${y}" y2="${y}" stroke="#76818F"/><line x1="${x1}" x2="${x1 + 30}" y1="${y}" y2="${y}" stroke="#76818F"/>`);
    out.push(`<rect x="${x0 + 3}" y="${px(d.y0)}" width="${x1 - x0 - 6}" height="3" fill="#F2B705"/><rect x="${x0 + 4}" y="${px(d.y0) + 3}" width="6" height="4" fill="#1E242B"/><rect x="${x1 - 10}" y="${px(d.y0) + 3}" width="6" height="4" fill="#1E242B"/>`);
    out.push(`<text x="${(x0 + x1) / 2}" y="${px(d.y0) - 9}" font-size="12.5" fill="#fff" text-anchor="middle">רמפה</text>`);
  }
  (sc.parked || []).forEach(p => out.push(parkedCar(p.x, p.y, 0, p.c)));
  return out.join('');
}
// חץ כיוון נסיעה על גג הרכב (בתוך קווי המתאר – לא נכנס למדרכה/לרכבים), בכל שלב שבו הרכב זז; ברוורס מצביע אחורה.
function dirArrow(v, gear, moved) {
  if (!moved) return '';
  const L = px(VEH[v].L), sg = gear === 'R' ? -1 : 1, h = Math.max(6, L * .2), x0 = -sg * h, x1 = sg * h, hd = Math.max(5, L * .09);
  return `<g class="pk-dir"><line x1="${x0}" y1="0" x2="${x1}" y2="0" stroke="#0F151C" stroke-width="5.5" stroke-linecap="round" opacity=".55"/><line x1="${x0}" y1="0" x2="${x1}" y2="0" stroke="#fff" stroke-width="3" stroke-linecap="round"/><polygon points="${x1 + sg * hd},0 ${x1},${-hd * .8} ${x1},${hd * .8}" fill="#fff" stroke="#0F151C" stroke-width=".8"/></g>`;
}
function vehicleSVG(v, st, ghost) {
  const lt = ghost ? {} : { ...(st.lt || {}), reverse: st.gear === 'R', blink: true };
  return VEH[v].draw(lt) + (ghost ? '' : dirArrow(v, st.gear, st.moved));
}
const steerTxt = k => k === 0 ? 'ישר' : Math.abs(k) >= .9 ? (k > 0 ? 'ימינה מלא' : 'שמאלה מלא') : (k > 0 ? 'מעט ימינה' : 'מעט שמאלה');
// לוח מצב: הילוך + רצף ההיגוי בשלב (למשל "הגה ימינה מלא ← ישר"). sc = הקטנה כשהסצנה מוגדלת (זום)
function hud(st, v, [hx, hy] = [182, 6], sc = 1) {
  const g = st.gear, gl = g === 'R' ? (v === 'moto' ? 'לאחור' : 'הילוך אחורי') : g === 'D' ? 'קדימה' : 'עומד';
  const rot = Math.max(-1, Math.min(1, st.steer)) * 150, sq = (st.steers || [st.steer]).map(steerTxt).join(' ← ');
  return `<g transform="translate(${hx} ${hy}) scale(${sc})"><rect width="172" height="50" rx="10" fill="#0F151C" opacity=".85"/>
    <g transform="translate(22 25) rotate(${rot})"><circle r="13" fill="none" stroke="#fff" stroke-width="3"/><circle r="3" fill="#fff"/><path d="M-12 2 L-3 1 M12 2 L3 1 M0 3 L0 12" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cy="-13" r="2.8" fill="#F2B705"/></g>
    <text x="166" y="21" direction="rtl" font-size="13" font-weight="800" fill="${g === 'R' ? '#FF8A9A' : g === 'D' ? '#7FE0B0' : '#C9D1DA'}" text-anchor="start">${gl}</text>
    <text x="166" y="40" direction="rtl" font-size="12.5" fill="#fff" text-anchor="start">${v === 'moto' ? 'כידון' : 'הגה'} ${sq}</text></g>`;
}
const pts = path => path.map(p => `${f(px(p.x))},${f(px(p.y))}`).join(' ');

// ---------------------------------------------------------------- רכיב השקופיות
export function renderManeuver(el, key, openVideo, group) {
  const m = MANEUVERS[key]; let i = 0, raf = 0;
  // הציור לפי קבוצת הלומד: בתרגולי רכב כבד, לומד D/D1 רואה אוטובוס (אותה גאומטריה), לא משאית
  const grp = group || LICENSES.find(l => l.id === state.license)?.group;
  const dv = m.v === 'truck' && grp === 'bus' ? 'bus' : m.v;
  el.innerHTML = `<div class="pk">${howto('עבור בין השלבים בחיצים או בהחלקה.', 'כחול = אתה; חץ = כיוון הנסיעה; קו צהוב = הדרך בשלב.')}
    <svg viewBox="${(m.view || [0, 0, 360, 240]).join(' ')}" class="pk-svg illus" role="img"><title class="pk-title">${m.title}</title>${sceneSVG(m)}
      <g class="pk-trail"></g><g class="pk-veh"></g><g class="pk-ann"></g></svg>
    <div class="pk-nav"><button class="pk-btn" data-step="-1" aria-label="השלב הקודם">${ic('chevron-right')}</button>
      <div class="pk-dots">${m.steps.map((_, k) => `<button data-k="${k}" aria-label="שלב ${k + 1}"></button>`).join('')}</div>
      <button class="pk-btn next" data-step="1" aria-label="השלב הבא">${ic('chevron-left')}</button></div>
    <div class="pk-step" aria-live="polite"></div></div>`;
  const veh = el.querySelector('.pk-veh'), trail = el.querySelector('.pk-trail'), ann = el.querySelector('.pk-ann');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.theme === 'car'; // "בנסיעה": תנועה מופחתת
  const place = p => veh.setAttribute('transform', `translate(${f(px(p.x))} ${f(px(p.y))}) rotate(${f(p.r)})`);
  const draw = (animate = true) => {
    cancelAnimationFrame(raf);
    const st = m.steps[i];
    veh.innerHTML = vehicleSVG(dv, st);
    // עקבות: מיקומי השלבים הקודמים שקופים + קו הדרך שנעשתה; הדרך של השלב הנוכחי מודגשת
    trail.innerHTML = m.steps.slice(0, i).map(p => at(px(p.s.x), px(p.s.y), p.s.r, vehicleSVG(dv, p, true), 'opacity=".16"')).join('')
      + m.steps.slice(1, i).map(p => `<polyline points="${pts(p.path)}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="3 4" opacity=".5"/>`).join('')
      + (st.path.length > 1 ? `<polyline points="${pts(st.path)}" fill="none" stroke="#F2B705" stroke-width="2.2" stroke-dasharray="5 4" opacity=".95"/>` : '');
    ann.innerHTML = hud(st, m.v, m.hud, m.view ? m.view[2] / 360 : 1);
    el.querySelector('.pk-title').textContent = `${m.title} – שלב ${i + 1}: ${st.t}. ${st.gear === 'R' ? 'נסיעה לאחור' : st.gear === 'D' ? 'נסיעה קדימה' : 'עומד'}, ${m.v === 'moto' ? 'כידון' : 'הגה'} ${(st.steers || [st.steer]).map(steerTxt).join(' ואז ')}.`;
    el.querySelectorAll('.pk-dots button').forEach((d, k) => d.className = k === i ? 'on' : k < i ? 'done' : '');
    el.querySelector('.pk-step').innerHTML = `<div class="pk-n">שלב ${i + 1} מתוך ${m.steps.length}</div><h3>${st.t}</h3><p>${st.d}</p><p class="pk-watch">${ic('eye')}<span><b>שים לב:</b> ${st.w}</span></p>`;
    el.querySelector('[data-step="-1"]').disabled = i === 0;
    el.querySelector('[data-step="1"]').disabled = i === m.steps.length - 1;
    // אנימציה לאורך המסלול המחושב (הרכב באמת עובר בקשת, לא "מחליק" בקו ישר)
    const path = st.path;
    if (!animate || reduce || path.length < 3) { place(st.s); return; }
    const dur = Math.min(1800, Math.max(700, path.length * 14)); let t0 = null;
    const tick = now => {
      if (!veh.isConnected) return;
      t0 ??= now; const u = Math.min(1, (now - t0) / dur), e = u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      place(path[Math.round(e * (path.length - 1))]);
      if (u < 1) raf = requestAnimationFrame(tick);
    };
    place(path[0]); raf = requestAnimationFrame(tick);
  };
  const go = (k, anim) => { const nk = Math.max(0, Math.min(m.steps.length - 1, k)); const a = anim && nk === i + 1; i = nk; draw(a); };
  // ב-RTL: החץ הימני = השלב הקודם, החץ השמאלי = השלב הבא (כיוון הקריאה)
  el.querySelectorAll('.pk-btn').forEach(b => b.onclick = () => go(i + +b.dataset.step, true));
  el.querySelectorAll('.pk-dots button').forEach(s => s.onclick = () => go(+s.dataset.k, true));
  // החלקה באצבע
  let x0 = null;
  el.querySelector('.pk-svg').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  el.querySelector('.pk-svg').addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(i + (dx > 0 ? 1 : -1), true); x0 = null; });
  draw(false);
}
