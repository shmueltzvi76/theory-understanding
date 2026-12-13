// הכנת טקסט עברי להקראה: ראשי תיבות, יחידות, מספרים, קודי רישיון, סימנים – כך שהמנוע יקרא בטבעיות.
// מודול טהור (בלי DOM) – נבדק ב-node.

const Q = `["״]`, G = `['׳]`; // גרשיים / גרש: ASCII ועברי
const HEB = 'א-ת';
// ראשי תיבות ויחידות. הסדר חשוב: הארוך קודם (קמ"ש לפני ק"מ)
const ABBR = [
  [`קמ${Q}ש`, 'קילומטר לשעה'],
  [`סמ${Q}ק`, 'סנטימטר מעוקב'],
  [`ק${Q}ג`, 'קילוגרם'],
  [`ק${Q}מ`, 'קילומטר'],
  [`ס${Q}מ`, 'סנטימטר'],
  [`מ${Q}מ`, 'מילימטר'],
  [`כ${Q}ס`, 'כוח סוס'],
  [`ש${Q}ח`, 'שקלים'],
  [`סה${Q}כ`, 'סך הכול'],
  [`ת${Q}א`, 'תל אביב'],
  [`עפ${Q}י`, 'על פי'],
  [`ע${Q}פ`, 'על פי'],
  [`ע${Q}י`, 'על ידי'],
  [`ביה${Q}ס`, 'בית הספר'],
  [`ביה${Q}ח`, 'בית החולים'],
  [`רלב${Q}ד`, 'הרשות הלאומית לבטיחות בדרכים'],
  [`וכו${G}`, 'וכולי'],
  [`מס${G}`, 'מספר'],
  [`תק${G}`, 'תקנה'],
  [`שנ${G}`, 'שניות'],
];
const LIC_L = { A: 'איי', B: 'בי', C: 'סי', D: 'די', E: 'אי' };
const LIC_D = { 1: 'אחת', 2: 'שתיים', 3: 'שלוש' };

export function speechText(raw) {
  let s = String(raw ?? '');
  // סימני כיוון, רווחים מיוחדים, אמוג'י, חצים ותבליטים
  s = s.replace(/[​-‏‪-‮⁦-⁩﻿­]/g, '')
    .replace(/[   ]/g, ' ')
    .replace(/\p{Extended_Pictographic}️?/gu, ' ')
    .replace(/[️⃣]/g, '')
    .replace(/[←→↑↓↔⇐⇒⇔➜➔►▶◀◄•▪●○✓✔✗✘★☆]/g, ', ');
  // יחידות אחרי מספר: מ' = מטר, ד' = דקות, ש' = שעות, ט' = טון
  s = s.replace(new RegExp(`(\\d)\\s*מ${G}(?![${HEB}])`, 'g'), '$1 מטר')
    .replace(new RegExp(`(\\d)\\s*ד${G}(?![${HEB}])`, 'g'), '$1 דקות')
    .replace(new RegExp(`(\\d)\\s*ש${G}(?![${HEB}])`, 'g'), '$1 שעות');
  for (const [re, out] of ABBR) s = s.replace(new RegExp(`(^|[^${HEB}])([בלמהוכש]?)${re}(?![${HEB}])`, 'g'), (_, pre, pfx) => `${pre}${pfx}${pfx ? ' ' : ''}${out}`);
  s = s.replace(/(\d)\s*%/g, '$1 אחוז').replace(/(\d)\s*°/g, '$1 מעלות').replace(/₪\s*(\d[\d,]*)/g, '$1 שקלים').replace(/(\d[\d,]*)\s*₪/g, '$1 שקלים');
  // קודי רישיון: C1 → סי אחת, C+E → סי פלוס אי
  s = s.replace(/(?<![A-Za-z\d])([A-E])([1-3])?(?:\s*\+\s*([A-E]))?(?![A-Za-z\d])/g, (m, a, d, e) =>
    `${LIC_L[a]}${d ? ' ' + LIC_D[d] : ''}${e ? ' פלוס ' + LIC_L[e] : ''}`);
  // ציון/התקדמות: 3/5 → 3 מתוך 5 (באפליקציה "x/y" הוא תמיד חלק מתוך שלם)
  s = s.replace(/(?<![\d/])(\d+)\s*\/\s*(\d+)(?![\d/])/g, '$1 מתוך $2');
  // מפריד אלפים: 12,000 → 12000 (המנוע קורא "שתים עשרה אלף")
  s = s.replace(/(\d{1,3}(?:,\d{3})+)(?![\d])/g, m => m.replace(/,/g, ''));
  // עשרוני: אפסים מיותרים, וחצי
  s = s.replace(/(\d+)\.(\d*?)0+(?!\d)/g, (m, a, b) => b ? `${a}.${b}` : a);
  s = s.replace(/(?<![\d.])0\.5(?![\d.])/g, 'חצי').replace(/(?<![\d.])(\d+)\.5(?![\d.])/g, '$1 וחצי');
  // טווח: 3500–12000 → מ-3500 עד 12000; "בין 3–5" → "בין 3 ל-5". לא תאריך (2026-11-26)
  s = s.replace(/(בין\s+)?(?<![\d\-–.])(\d+(?:\.\d+)?)\s*[–—-]\s*(\d+(?:\.\d+)?)(?![\d\-–])/g, (m, bein, a, b) => bein ? `${bein}${a} ל-${b}` : `מ-${a} עד ${b}`);
  // מירכאות סביב מילים (לא גרשיים בתוך מילה), סוגריים, לוכסן בין מילים
  s = s.replace(/(^|[\s(\[,:;–—-])["״„“”']+/g, '$1').replace(/["״„“”']+(?=[\s.,:;!?)\]–—-]|$)/g, '')
    .replace(/[()[\]{}]/g, ', ')
    .replace(/\s+\/\s+/g, ', ')
    // קו מפריד ונקודתיים = הפסקה קצרה (לא בשעה 20:30)
    .replace(/\s*[–—]\s*/g, ', ').replace(/\s+-\s+/g, ', ')
    .replace(/:(?!\d)|(?<!\d):/g, ',')
    .replace(/[·|]/g, ', ')
    .replace(/…/g, '.')
    .replace(/\s*,(\s*,)+/g, ',')
    .replace(/\s+([,.!?;])/g, '$1')
    .replace(/([,.!?;])(?=[^\s\d,.!?;])/g, '$1 ')
    .replace(/\s+/g, ' ').trim()
    .replace(/^[,.;\s]+/, '').replace(/,$/, '.');
  return s;
}

// פיצול למשפטים לפי מיקום בטקסט המקורי (כדי להדגיש את הקטע המוקרא). קטע ארוך מפוצל בפסיקים:
// בכרום קטע מעל ~15 שניות נקטע.
export function splitSentences(raw, max = 180) {
  const t = String(raw ?? ''), out = [];
  // סורקים תו-תו, וחותכים אחרי . ! ? ; : שאחריהם רווח/סוף (לא 2.5, לא 20:30)
  let start = 0;
  const push = (a, b) => {
    while (a < b && /\s/.test(t[a])) a++;
    while (b > a && /\s/.test(t[b - 1])) b--;
    if (b <= a || !/[\p{L}\p{N}]/u.test(t.slice(a, b))) return;
    if (b - a <= max) { out.push({ start: a, end: b }); return; }
    // ארוך: חותכים בפסיק / קו מפריד הקרוב ביותר לפני max
    let cut = -1;
    for (let i = a + max - 1; i > a + 40; i--) if (/[,–—]/.test(t[i]) && /\s/.test(t[i + 1] || ' ')) { cut = i + 1; break; }
    if (cut < 0) { cut = a + max; while (cut > a + 40 && !/\s/.test(t[cut])) cut--; if (cut <= a + 40) cut = a + max; }
    push(a, cut); push(cut, b);
  };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '\n' || (/[.!?;:]/.test(c) && (i + 1 >= t.length || /\s/.test(t[i + 1])))) {
      push(start, i + 1); start = i + 1;
    }
  }
  push(start, t.length);
  return out;
}

// טקסט → קטעים מוכנים להקראה
export const speechChunks = raw => splitSentences(raw).map(r => speechText(String(raw).slice(r.start, r.end))).filter(x => /[\p{L}\p{N}]/u.test(x));

// ---- מפתחות להקלטות המוכנות (קול טבעי). אותה פונקציה בדפדפן ובסקריפט ההקלטה.
// הטקסט מנורמל (בלי סימני פיסוק בסוף, רווח אחד), כך ש"שאלה?" ו"שאלה?." מקבלים אותה הקלטה.
// "אפשרות א: תשובה" = שתי הקלטות (האות + התשובה), כי סדר התשובות מתערבב בכל הצגה.
export function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
export const voiceNorm = t => String(t).replace(/\s+/g, ' ').replace(/[\s.,;:!?]+$/u, '').trim();
const OPT_RX = /^אפשרות ([אבגד])\s*[.:,]?\s*([\s\S]*)$/;
export function voiceKeys(chunk) {
  const m = String(chunk).trim().match(OPT_RX);
  const parts = m ? ['אפשרות ' + m[1], m[2]] : [chunk];
  return parts.map(voiceNorm).filter(Boolean).map(t => cyrb53(t));
}
