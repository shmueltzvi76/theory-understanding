// תמיכה באפליקציה: "תזמין אותי ל…" – איורים, מחירים, ביט והעברה בנקאית (העתקה בלחיצה).
// טהור מבחינת מצב: מקבל את מה שצריך מ-app.js. האפליקציה חינמית לגמרי גם בלי תשלום.

export const APP_NAME = 'תאוריה בהבנה';
export const BIT_PHONE = '053-9311073';
export const BANK = { bank: 'בנק הפועלים (12)', branch: '723', account: '14632', name: 'שמואל צבי' };

// איורים (SVG מקורי, צבעים חמים). הפיצה – הכוכבת: משולש נמשך עם גבינה נמתחת
const PIZZA = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <defs><radialGradient id="pz-ch" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#ffe08a"/><stop offset=".7" stop-color="#ffc43d"/><stop offset="1" stop-color="#f0a21c"/></radialGradient>
  <linearGradient id="pz-cr" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e9a54f"/><stop offset="1" stop-color="#b86b25"/></linearGradient></defs>
  <ellipse cx="60" cy="108" rx="42" ry="6" fill="#000" opacity=".12"/>
  <path d="M14 30 Q60 6 106 30 L64 104 Q60 110 56 104 Z" fill="url(#pz-cr)"/>
  <path d="M20 36 Q60 16 100 36 L62 98 Q60 101 58 98 Z" fill="#d8452b"/>
  <path d="M21 37 Q60 18 99 37 L91 50 Q84 58 88 64 L70 92 Q66 86 60 92 Q55 98 50 90 L32 60 Q38 54 30 50 Z" fill="url(#pz-ch)"/>
  <path d="M30 50 Q38 54 32 60 Q30 72 33 80 Q35 84 33 88" fill="none" stroke="#ffc43d" stroke-width="5" stroke-linecap="round"/>
  <path d="M88 64 Q86 74 90 82" fill="none" stroke="#ffd45c" stroke-width="4" stroke-linecap="round"/>
  <circle cx="45" cy="42" r="6" fill="#c2331d"/><circle cx="45" cy="42" r="2.4" fill="#e65a3c"/>
  <circle cx="72" cy="44" r="6" fill="#c2331d"/><circle cx="72" cy="44" r="2.4" fill="#e65a3c"/>
  <circle cx="60" cy="66" r="6" fill="#c2331d"/><circle cx="60" cy="66" r="2.4" fill="#e65a3c"/>
  <ellipse cx="57" cy="48" rx="4" ry="2.6" fill="#3a2a1d"/><ellipse cx="80" cy="56" rx="3.6" ry="2.4" fill="#3a2a1d"/><ellipse cx="50" cy="78" rx="3.4" ry="2.2" fill="#3a2a1d"/>
  <path d="M66 54 l5 -3 M40 60 l4 3 M74 70 l3 4" stroke="#3f8f3a" stroke-width="3" stroke-linecap="round"/>
  <path d="M26 31 Q60 12 94 31" fill="none" stroke="#f6c681" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
  <path d="M52 8 q4 -6 0 -10 M64 10 q4 -6 0 -10" fill="none" stroke="#c9b8a6" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
</svg>`;
const SHAWARMA = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <ellipse cx="56" cy="108" rx="44" ry="6" fill="#000" opacity=".12"/>
  <rect x="84" y="48" width="24" height="54" rx="5" fill="#e7473c"/><rect x="84" y="58" width="24" height="10" fill="#fff" opacity=".85"/><rect x="92" y="38" width="4" height="16" rx="2" fill="#2f6fd6"/>
  <path d="M14 56 Q16 34 46 30 Q74 28 80 48 L70 100 Q46 108 24 98 Z" fill="#f3d9a6"/>
  <path d="M22 52 Q44 40 72 50 L66 74 Q44 66 26 74 Z" fill="#a0522d"/>
  <path d="M26 50 l10 -6 M40 46 l12 -3 M56 46 l10 2" stroke="#7a3b1c" stroke-width="4" stroke-linecap="round"/>
  <path d="M28 56 q6 -6 12 0 q6 -6 12 0 q6 -6 12 0" fill="none" stroke="#4caf50" stroke-width="4" stroke-linecap="round"/>
  <circle cx="36" cy="62" r="3.4" fill="#e53935"/><circle cx="58" cy="60" r="3.4" fill="#e53935"/>
  <path d="M30 66 q14 6 30 0" fill="none" stroke="#fff3c4" stroke-width="4" stroke-linecap="round"/>
  <path d="M18 70 Q42 84 74 72" fill="none" stroke="#e8c48c" stroke-width="3"/>
</svg>`;
const FALAFEL = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <ellipse cx="60" cy="108" rx="40" ry="6" fill="#000" opacity=".12"/>
  <path d="M20 60 Q22 100 60 102 Q98 100 100 60 Z" fill="#f2d6a0"/>
  <path d="M20 60 Q60 52 100 60" fill="none" stroke="#e2bd7d" stroke-width="3"/>
  <circle cx="38" cy="52" r="11" fill="#8a5a24"/><circle cx="60" cy="46" r="12" fill="#9b6a2c"/><circle cx="82" cy="52" r="11" fill="#8a5a24"/><circle cx="50" cy="38" r="9" fill="#a8752f"/><circle cx="72" cy="36" r="9" fill="#8a5a24"/>
  <g fill="#5c3a12" opacity=".5"><circle cx="35" cy="49" r="1.6"/><circle cx="41" cy="55" r="1.4"/><circle cx="57" cy="43" r="1.6"/><circle cx="64" cy="49" r="1.4"/><circle cx="80" cy="49" r="1.6"/><circle cx="85" cy="55" r="1.4"/></g>
  <path d="M30 62 q8 -6 16 0 q8 -6 16 0 q8 -6 16 0 q8 -6 12 0" fill="none" stroke="#43a047" stroke-width="4" stroke-linecap="round"/>
  <circle cx="44" cy="66" r="3.4" fill="#e53935"/><circle cx="70" cy="66" r="3.4" fill="#e53935"/>
  <path d="M34 70 q26 8 52 0" fill="none" stroke="#f6eccf" stroke-width="4" stroke-linecap="round"/>
</svg>`;
const ROLL = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <ellipse cx="60" cy="108" rx="46" ry="6" fill="#000" opacity=".12"/>
  <path d="M10 82 Q10 54 40 54 Q66 54 66 82 Q66 98 38 98 Q10 98 10 82 Z" fill="#d99a4e"/>
  <path d="M16 76 Q20 62 38 60 Q58 60 60 76" fill="none" stroke="#f0c07a" stroke-width="4" stroke-linecap="round"/>
  <path d="M26 66 l4 -4 M38 64 l3 -5 M50 66 l3 -4" stroke="#fff3d6" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M72 46 L110 46 L104 100 Q90 106 78 100 Z" fill="#fff"/>
  <path d="M72 46 L110 46 L108 62 L74 62 Z" fill="#6b3e1f"/>
  <path d="M76 70 L106 70 L104 86 L78 86 Z" fill="#8a5a2b"/>
  <text x="91" y="82" font-size="11" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="700">שוקו</text>
  <path d="M100 46 L104 22 L108 22" fill="none" stroke="#2f6fd6" stroke-width="4" stroke-linecap="round"/>
</svg>`;
const OTHER = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <ellipse cx="60" cy="108" rx="34" ry="6" fill="#000" opacity=".12"/>
  <path d="M60 98 C20 72 14 50 28 36 C40 24 56 30 60 42 C64 30 80 24 92 36 C106 50 100 72 60 98 Z" fill="#f2b51d"/>
  <path d="M40 44 C36 50 38 58 44 62" fill="none" stroke="#fff3c4" stroke-width="5" stroke-linecap="round"/>
</svg>`;

// תמונות אמיתיות (רקע לבן, 360px WebP) במקום האיורים
const IMG = k => `<img src="img/support/${k}.webp" alt="" width="360" height="360" decoding="async">`;
export const MENU = [
  { k: 'roll', svg: IMG('roll'), t: 'לחמנייה ושוקו', p: 12, d: 'ארוחת הבוקר הרשמית של מי שמתקן באגים בשתיים בלילה.' },
  { k: 'falafel', svg: IMG('falafel'), t: 'חצי מנה פלאפל', p: 18, d: 'עם חריף. דלק מספיק לעוד 50 שאלות על זכות קדימה.' },
  { k: 'shawarma', svg: IMG('shawarma'), t: 'שווארמה + משקה', p: 50, d: 'בלאפה. כמו במבחן – התשובה הנכונה היא "עם הכול".' },
  { k: 'pizza', svg: IMG('pizza'), t: 'מגש פיצה', p: 60, d: 'ערב שלם של שיפורים לאפליקציה, עם גבינה שנמתחת יותר מעצירה על אדום.' },
  { k: 'other', svg: IMG('other'), t: 'קפה, או כל סכום', p: 0, d: 'גם חמישה שקלים זה פי אינסוף מאפס. מתמטיקה.' },
];

// טקסט להעתקה לכל אמצעי תשלום
export const bitText = () => BIT_PHONE.replace(/-/g, '');
export const bankText = () => `${BANK.bank}\nסניף ${BANK.branch}\nחשבון ${BANK.account}\nעל שם ${BANK.name}\nעבור: תמיכה ב"${APP_NAME}"`;

export async function copy(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    try { const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; }
    catch { return false; }
  }
}
