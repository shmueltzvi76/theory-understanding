// תמיכה באפליקציה: "בא לך לפנק את צוות הפיתוח?" – תמונות, מחירים, ביט / פייבוקס / העברה בנקאית (העתקה בלחיצה).
// טהור מבחינת מצב: מקבל את מה שצריך מ-app.js. האפליקציה חינמית לגמרי גם בלי תשלום.

export const APP_NAME = 'תאוריה בהבנה';
export const BIT_PHONE = '053-9311073';
export const BANK = { bank: 'בנק הפועלים (12)', branch: '723', account: '14632', name: 'שמואל צבי', why: 'תאוריה בהבנה' };

const IMG = k => `<img src="img/support/${k}.webp" alt="" width="360" height="360" decoding="async">`;
// "בא לך לפנק את צוות הפיתוח?" – כל פריט במילים של המשתמש (q), מהזול ליקר, ובסוף סכום חופשי
export const MENU = [
  { k: 'roll', svg: IMG('roll'), t: 'לחמנייה ושוקו', p: 6, q: 'יודע מה? מגיע לך לפחות לחמנייה ושוקו' },
  { k: 'coffee', svg: IMG('coffee'), t: 'קפה', p: 15, q: 'קפה עליי – שתחזיק מעמד עוד לילה של שיפורים' },
  { k: 'ice', svg: IMG('ice'), t: 'גביע גלידה', p: 18, q: 'גביע גלידה עליי – שיהיה מתוק' },
  { k: 'falafel', svg: IMG('falafel2'), t: 'שתי חצי מנות פלאפל לצוות', p: 36, q: 'שתי חצי מנות פלאפל לצוות – שלא תאכל לבד' },
  { k: 'shawarma', svg: IMG('shawarma'), t: 'שווארמה + משקה', p: 50, q: 'שימחת אותי – שווארמה בלאפה ושתייה עליי' },
  { k: 'pizza', svg: IMG('pizza'), t: 'מגש פיצה', p: 60, q: 'עזרתם לי, אז אזמין את הצוות שלך למגש פיצה עליי' },
  { k: 'other', svg: '<span class="spa-coin" aria-hidden="true">₪</span>', t: 'סכום אחר', p: 0, q: 'אני אבחר כמה לפנק' },
];
MENU.forEach(x => { x.d = x.q; }); // תאימות למקומות שמציגים תיאור קצר

// טקסט להעתקה לכל אמצעי תשלום
export const bitText = () => BIT_PHONE.replace(/-/g, '');
export const bankText = () => `${BANK.bank}\nסניף ${BANK.branch}\nחשבון ${BANK.account}\nעל שם ${BANK.name}\nסיבת ההעברה: ${BANK.why}`;

export async function copy(t) {
  // 1) העתקה סינכרונית בתוך מחוות הלחיצה. השדה הזמני נכנס לתוך הדיאלוג הפתוח:
  //    מחוץ ל-<dialog> מודאלי הדף "אינרטי" – אי אפשר לסמן בו טקסט, וההעתקה נכשלת בשקט
  let ok = false;
  try {
    const host = document.querySelector('dialog[open]') || document.body, prev = document.activeElement;
    const a = document.createElement('textarea'); a.value = t; a.setAttribute('aria-hidden', 'true');
    a.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0';
    host.appendChild(a); a.focus({ preventScroll: true }); a.select(); a.setSelectionRange(0, t.length);
    ok = document.execCommand('copy'); a.remove(); prev?.focus?.({ preventScroll: true });
  } catch {}
  // 2) ה-API המודרני – גם אם הראשון הצליח (אותו טקסט, לא מזיק)
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch {}
  return ok;
}
