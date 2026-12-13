// ניתוח התנהגות הלומד: לא רק "מה טעה" אלא "איך הוא חושב".
// קלט: יומן ניסיונות (practice + exam) עם זמנים, שינויי תשובה, ביטחון וביקורים חוזרים.
// פלט: תובנות מדורגות – כל אחת עם הראיה המספרית שלה והאסטרטגיה המתאימה.

const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const acc = a => a.length ? a.filter(e => e.ok).length / a.length : 0;
const P = x => Math.round(x * 100) + '%';
const sec = ms => (ms / 1000).toFixed(ms < 10000 ? 1 : 0);

export const MIN_SAMPLE = 20;

export function analyzeBehavior(log) {
  const L = log.filter(e => e.total > 400 && e.total < 15 * 60000); // מסננים רעש (לחיצה כפולה / נטישה)
  const n = L.length;
  if (n < MIN_SAMPLE) return { n, insights: [], ready: false };
  const overall = acc(L), med = median(L.map(e => e.total));
  const out = [];
  const add = (o) => out.push(o);

  // 1. אימפולסיביות: תשובות מהירות שטועות יותר
  const fast = L.filter(e => e.total < Math.max(3500, med * 0.5)), slow = L.filter(e => e.total > med * 1.6);
  if (fast.length >= 6 && acc(fast) < overall - 0.12) add({
    id: 'impulsive', sev: (overall - acc(fast)) * fast.length, icon: 'zap', title: 'עונה מהר מדי',
    evidence: `בתשובות המהירות שלך (פחות מ-${sec(Math.max(3500, med * 0.5))} שנ') הדיוק ${P(acc(fast))}, לעומת ${P(overall)} בממוצע. ${fast.length} תשובות כאלה.`,
    why: 'המוח מזהה מילה מוכרת ("עצור", "12 מטר") וקופץ לתשובה לפני שקרא את הנסיבות. בשאלות התאוריה, התנאי הקטן הוא בדיוק מה שנבדק.',
    plan: ['השאר "חשוב קודם" פעיל.', 'הפעל "לקרוא עד הסוף" (הגדרות ← כל ההגדרות ← הלימוד): התשובות נפתחות רק אחרי 3 שניות.', 'לפני שאתה בוחר: מצא בשאלה את הפועל (רשאי/חייב/אסור) ואת הנסיבות (משקל, סוג דרך, שעה).'],
    action: { label: 'להפעיל "לקרוא עד הסוף"', setting: 'readDelay' },
  });
  // 2. התלבטות ארוכה = פער ידע, לא חוסר זהירות
  if (slow.length >= 6 && acc(slow) < overall - 0.12) add({
    id: 'stuck', sev: (overall - acc(slow)) * slow.length, icon: 'clock', title: 'כשאתה מתלבט ארוכות – בדרך כלל חסר ידע',
    evidence: `בשאלות שבהן התעכבת (מעל ${sec(med * 1.6)} שנ') הדיוק ${P(acc(slow))}, לעומת ${P(overall)} בממוצע.`,
    why: 'זמן נוסף לא מייצר ידע שאין. אם אחרי 30 שניות עדיין אין תשובה ברורה – הבעיה היא בכלל עצמו, לא בריכוז.',
    plan: ['בשאלות האלה: לך לכרטיס הכלל ולהמחשה, לא לעוד תרגול.', 'במבחן: אחרי 40 שניות סמן תשובה סבירה, עבור הלאה וחזור בסוף.'],
  });
  // 3. שינוי תשובה: ראשונה נכונה → שינה לשגויה
  const r2w = L.filter(e => e.r2w).length, w2r = L.filter(e => e.w2r).length;
  if (r2w >= 3 && r2w > w2r * 1.3) add({
    id: 'second-guess', sev: r2w * 1.5, icon: 'refresh-cw', title: 'משנה תשובה נכונה לשגויה',
    evidence: `${r2w} פעמים בחרת קודם בתשובה הנכונה ושינית לשגויה. ${w2r ? `רק ${w2r} פעמים השינוי תיקן טעות.` : 'אף שינוי לא תיקן טעות.'}`,
    why: 'הספק הוא לא מידע. כשאין סיבה חדשה וקונקרטית לשנות – האינטואיציה הראשונה שלך מדויקת יותר מהספק.',
    plan: ['שנה תשובה רק אם מצאת מילה ספציפית בשאלה שפספסת. "יש לי הרגשה" אינה סיבה.', 'במבחן: אל תעבור על כל השאלות "ליתר ביטחון" – רק על אלה שסימנת.'],
  });
  else if (w2r >= 3 && w2r > r2w * 1.3) add({
    id: 'self-correct', sev: 1, good: true, icon: 'check', title: 'כשאתה חוזר לבדוק – אתה מתקן',
    evidence: `${w2r} פעמים שינית מתשובה שגויה לנכונה, לעומת ${r2w} פעמים להפך.`,
    why: 'הקריאה השנייה שלך מוצאת את מה שפספסת בראשונה. זה כוח – כדאי לנצל אותו.',
    plan: ['במבחן: השאר 5 דקות בסוף לסבב בדיקה על השאלות שסימנת.'],
  });
  // 4. כיול ביטחון
  const sure = L.filter(e => e.conf === 2), guess = L.filter(e => e.conf === 0);
  if (sure.length >= 8 && acc(sure) < 0.8) add({
    id: 'overconfident', sev: (0.8 - acc(sure)) * sure.length * 1.5, icon: 'shield-check', title: 'בטוח מדי',
    evidence: `כשסימנת "בטוח", צדקת רק ב-${P(acc(sure))} מהמקרים (${sure.length} תשובות). אצל לומד מכויל זה מעל 90%.`,
    why: 'יש כללים שאתה "זוכר" בגרסה לא מדויקת – ולכן אתה בטוח בהם ושוגה. אלה הטעויות המסוכנות במבחן, כי לא תחזור אליהן.',
    plan: ['במעבדת הטעויות: עבור על "טעויות חשיבה מוכרות" – שם יושבות הגרסאות הלא מדויקות.', 'כשאתה בטוח, שאל: "מה הסייג של הכלל הזה?"'],
  });
  if (guess.length >= 8 && acc(guess) > 0.62) add({
    id: 'underconfident', sev: 1, good: true, icon: 'brain', title: 'אתה יודע יותר ממה שאתה חושב',
    evidence: `כשסימנת "ניחוש", צדקת ב-${P(acc(guess))} מהמקרים (${guess.length} תשובות). ניחוש אמיתי היה נותן כ-25%.`,
    why: 'הידע קיים, אבל הביטחון לא. במבחן חוסר ביטחון מוביל לשינויי תשובה מיותרים.',
    plan: ['בשאלות האלה – נסח לעצמך במשפט את הסיבה. ברגע שיש סיבה, יש ביטחון.', 'עשה מבחן מלא: הציון יראה לך את הרמה האמיתית.'],
  });
  // 5. עייפות: ירידה לקראת סוף סשן או מבחן
  const early = L.filter(e => e.pos != null && e.pos < 8), late = L.filter(e => e.pos != null && e.pos >= 15);
  if (early.length >= 8 && late.length >= 8 && acc(late) < acc(early) - 0.15) add({
    id: 'fatigue', sev: (acc(early) - acc(late)) * late.length, icon: 'timer', title: 'הריכוז יורד לקראת הסוף',
    evidence: `בשאלות הראשונות בסשן הדיוק ${P(acc(early))}, ומהשאלה ה-15 והלאה – ${P(acc(late))}.`,
    why: 'הקשב הוא משאב שמתרוקן. במבחן האמיתי יש 30 שאלות – הסוף שלו שווה בדיוק כמו ההתחלה.',
    plan: ['סשנים קצרים יותר (10–15 שאלות) עם הפסקה.', 'במבחן: אחרי שאלה 15 – 20 שניות של נשימה איטית, ואז ממשיכים.', 'בנה סיבולת: מבחן מלא אחד ביום.'],
  });
  // 6. שאלות ארוכות
  const lens = L.map(e => e.len || 0).sort((a, b) => a - b), q75 = lens[Math.floor(lens.length * 0.75)] || 0, q25 = lens[Math.floor(lens.length * 0.25)] || 0;
  const longQ = L.filter(e => e.len >= q75 && q75 > 0), shortQ = L.filter(e => e.len <= q25);
  if (longQ.length >= 6 && shortQ.length >= 6 && acc(longQ) < acc(shortQ) - 0.18) add({
    id: 'long-text', sev: (acc(shortQ) - acc(longQ)) * longQ.length, icon: 'book-open', title: 'שאלות ארוכות קשות לך יותר',
    evidence: `בשאלות הארוכות הדיוק ${P(acc(longQ))}, בקצרות ${P(acc(shortQ))}.`,
    why: 'בשאלה ארוכה יש יותר פרטים להחזיק בראש, והתנאי החשוב "נבלע". זה לא קשור לידע – זה עומס קריאה.',
    plan: ['פרק את השאלה: מי? (סוג רכב) איפה? (סוג דרך) מה השאלה בדיוק?', 'השתמש בהגדרות המונחים (מילה עם קו תחתי) כשמונח לא ברור.'],
  });
  // 7. שאלות עם תמונה
  const img = L.filter(e => e.img), noImg = L.filter(e => !e.img);
  if (img.length >= 6 && noImg.length >= 10 && acc(img) < acc(noImg) - 0.15) add({
    id: 'images', sev: (acc(noImg) - acc(img)) * img.length, icon: 'signpost', title: 'שאלות עם תמונה (תמרורים) קשות יותר',
    evidence: `בשאלות עם תמונה הדיוק ${P(acc(img))}, בלי תמונה ${P(acc(noImg))}.`,
    why: 'זיהוי תמרורים לפי שינון נשבר כשהתמרור דומה לאחר. הצורה והצבע מספרים את סוג המסר עוד לפני הסמל.',
    plan: ['עבור על ההמחשה "מפענח תמרורים".', 'בכל תמרור: קודם צורה וצבע (אזהרה / איסור / חובה / מידע), אחר כך הסמל.'],
    link: '#sim/signs',
  });
  // 8. מבחן: ביקורים חוזרים ותנודות
  const ex = L.filter(e => e.mode === 'exam'), revisited = ex.filter(e => e.visits > 1);
  if (revisited.length >= 4) {
    const flips = revisited.filter(e => e.changes >= 2).length;
    if (flips >= 3 && acc(revisited) < acc(ex) - 0.1) add({
      id: 'exam-loop', sev: flips, icon: 'rotate-ccw', title: 'במבחן אתה חוזר לאותן שאלות ומשנה שוב ושוב',
      evidence: `${revisited.length} שאלות שחזרת אליהן, ${flips} מהן שינית פעמיים ויותר. הדיוק בהן ${P(acc(revisited))}.`,
      why: 'חזרה שוב ושוב לאותה שאלה בלי מידע חדש היא סימן לחרדת מבחן, לא לבדיקה. כל שינוי נוסף רק מגדיל את הספק.',
      plan: ['כלל: שאלה אחת – לכל היותר שינוי אחד, ורק עם סיבה כתובה בראש.', 'לפני מבחן: 4 נשימות איטיות (שאיפה 4 שנ\', נשיפה 6 שנ\'). מוריד דופק ומשפר שליפה.'],
    });
  }
  // 9. נושא איטי וחלש
  const byT = {};
  L.forEach(e => (byT[e.topic] ||= []).push(e));
  const tStats = Object.entries(byT).filter(([, a]) => a.length >= 6).map(([t, a]) => ({ t, acc: acc(a), med: median(a.map(e => e.total)), n: a.length }));
  const worst = tStats.filter(s => s.acc < overall - 0.12).sort((a, b) => a.acc - b.acc)[0];
  if (worst) add({ id: 'topic', sev: (overall - worst.acc) * worst.n, icon: 'target', topic: worst.t, title: 'נושא חלש',
    evidence: `בנושא הזה הדיוק ${P(worst.acc)} (${worst.n} שאלות), לעומת ${P(overall)} בממוצע. זמן חציוני ${sec(worst.med)} שנ'.`,
    why: 'כשנושא שלם חלש, הבעיה בדרך כלל בכמה כללים בסיסיים שמשפיעים על הרבה שאלות.',
    plan: ['עבור על כללי הנושא במסך "הבנה", ואז תרגל רק את הנושא.'], link: `#practice/topic:${worst.t}` });

  out.sort((a, b) => (a.good ? 1 : 0) - (b.good ? 1 : 0) || b.sev - a.sev);
  return { n, overall, med, insights: out, ready: true };
}
