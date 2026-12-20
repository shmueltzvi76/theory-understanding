// התקנה (PWA), שיתוף האפליקציה, עזרה בהפצה, וחלון "על הנתונים" לטקסטים המשניים.
// הכול בצד הלקוח: אין מעקב, אין שירות חיצוני. הקישורים לוואטסאפ הם קישורי wa.me רגילים שהמשתמש לוחץ עליהם.
import { ic } from './icons.js';
import { toast } from './fx.js';
import { state, save } from './store.js';

// ---------------------------------------------------------------- התקנה
// beforeinstallprompt נתפס כבר בטעינת המודול (לפני שהמאגר נטען), אחרת האירוע עלול ללכת לאיבוד
let bip = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; fillInstall(); });
addEventListener('appinstalled', () => { bip = null; fillInstall(); toast('האפליקציה הותקנה. אפשר לפתוח אותה ממסך הבית.'); });
export const isStandalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch { return false; } };
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// prompt = הדפדפן מאפשר התקנה בלחיצה; ios = הוראות ידניות (ספארי); null = מותקן / לא נתמך
export const installMode = () => isStandalone() ? null : bip ? 'prompt' : isIOS() ? 'ios' : null;

// מונה פתיחות: פעם אחת לכל לשונית דפדפן
try { if (!sessionStorage.getItem('teoria-open')) { sessionStorage.setItem('teoria-open', '1'); state.ui.opens = (state.ui.opens || 0) + 1; save(); } } catch {}

// מקום לכפתור ההתקנה. מתמלא כשהמצב ידוע, וגם כשהאירוע מגיע אחרי שהמסך כבר צויר
export const installSlot = kind => `<div class="inst-slot" data-inst="${kind}"></div>`;
function fillInstall() {
  const mode = installMode();
  document.querySelectorAll('.inst-slot').forEach(el => {
    const kind = el.dataset.inst;
    if (kind === 'home') {
      el.innerHTML = mode && !state.ui.instOff ? `<div class="inst-card">
        <span class="inst-ic" aria-hidden="true">${ic('smartphone')}</span>
        <span class="t"><b>להתקין את האפליקציה?</b><small>אייקון במסך הבית, פתיחה מהירה, עובדת גם בלי רשת.</small></span>
        <button class="btn sm" type="button" data-install>${mode === 'ios' ? 'איך?' : 'התקנה'}</button>
        <button class="inst-x" type="button" data-inst-off aria-label="לא עכשיו">${ic('x')}</button></div>` : '';
    } else {
      el.innerHTML = isStandalone() ? `<p class="hint inst-ok">${ic('circle-check')} האפליקציה מותקנת במכשיר הזה.</p>`
        : mode ? `<div class="tog"><span><b>התקנה למסך הבית</b><small>${mode === 'ios' ? 'בספארי: שיתוף ← הוסף למסך הבית.' : 'אייקון משלה, פתיחה במסך מלא ועבודה בלי רשת.'}</small></span><button class="btn sm" type="button" data-install>${ic('download')} ${mode === 'ios' ? 'הוראות' : 'התקנה'}</button></div>`
        : `<p class="hint">${ic('download')} כדי להתקין: בתפריט הדפדפן בחר "התקנת אפליקציה" או "הוספה למסך הבית".</p>`;
    }
  });
}
new MutationObserver(() => { if (document.querySelector('.inst-slot:empty')) fillInstall(); }).observe(document.getElementById('app') || document.documentElement, { childList: true, subtree: true });

async function install() {
  if (bip) {
    const e = bip; bip = null;
    try { await e.prompt(); const r = await e.userChoice; if (r?.outcome !== 'accepted') bip = e; } catch {}
    fillInstall(); return;
  }
  if (installMode() === 'ios') sheet('התקנה באייפון', `<ol class="ios-steps">
    <li><span class="ios-k">${ic('square-arrow-up')}</span><span><b>לחץ על "שיתוף"</b><small>בסרגל של ספארי, למטה (באייפד: למעלה)</small></span></li>
    <li><span class="ios-k">${ic('square-plus')}</span><span><b>"הוסף למסך הבית"</b><small>גלול מעט למטה ברשימה אם לא רואים</small></span></li>
    <li><span class="ios-k ios-add">הוסף</span><span><b>אשר ב"הוסף"</b><small>האייקון יופיע במסך הבית, ומשם האפליקציה נפתחת במסך מלא</small></span></li></ol>`);
}

// ---------------------------------------------------------------- שיתוף
const APP_URL = () => location.origin + location.pathname.replace(/index\.html$/, '');
const SHARE_TEXT = 'תאוריה בהבנה: לומדים לתאוריה דרך הבנה, לא שינון. חינם, בלי הרשמה, עובד גם בלי רשת.';
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch { return false; }
}
async function shareText(text, title = 'תאוריה בהבנה') {
  const url = APP_URL();
  try { if (navigator.share) { await navigator.share({ title, text, url }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  toast(await copy(`${text}\n${url}`) ? 'הקישור הועתק. אפשר להדביק בכל צ\'אט.' : 'לא הצלחנו להעתיק. הכתובת: ' + url, 'info');
}
export const shareAppBtns = () => `<div class="grow-row">
  <button class="btn ghost" type="button" data-share-app>${ic('share-2')} שתף את האפליקציה</button>
  <button class="btn ghost" type="button" data-spread>${ic('hand-heart')} עזרה בהפצה</button></div>`;

const SPREAD = [
  ['users', 'לחברים', 'מתכונן/ת לתאוריה? מצאתי אפליקציה חינמית שמלמדת להבין את הכללים ולא לשנן תשובות. לכל טעות יש הסבר למה נפלת בה. מבוססת על המאגר הרשמי ועובדת גם בלי רשת.'],
  ['heart-handshake', 'למשפחה', 'אני לומד/ת לתאוריה עם אפליקציה שמסבירה את ההיגיון של כל כלל. אם מישהו במשפחה מתכונן למבחן (רכב, אופנוע, משאית או אופניים חשמליים) – שווה לו לנסות. חינם ובלי הרשמה.'],
  ['graduation-cap', 'למורה הנהיגה', 'שלום, אני לומד/ת תאוריה עם "תאוריה בהבנה": אפליקציה חינמית עם אבחון טעויות חשיבה, המחשות, תפיסת סיכונים ויומן שיעורים. אולי תתאים גם לתלמידים אחרים שלך.'],
];
function spread() {
  const url = APP_URL();
  sheet('עזרה בהפצה', `<p>כל מי שעובר את התאוריה בהבנה, ולא בשינון, נוהג קצת יותר בטוח. בחר הודעה מוכנה ושלח למי שזה יעזור לו:</p>
    <div class="spread">${SPREAD.map(([icn, who, text], i) => `<section class="sp-card">
      <h3>${ic(icn)} ${who}</h3><p class="sp-msg">${text}<br><bdi dir="ltr">${url}</bdi></p>
      <div class="sp-act"><a class="btn sm wa" href="https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}" target="_blank" rel="noopener">${ic('message-circle')} וואטסאפ</a>
        <button class="btn sm ghost" type="button" data-sp-share="${i}">${ic('share-2')} שיתוף</button>
        <button class="btn sm ghost" type="button" data-sp-copy="${i}">${ic('copy')} העתקה</button></div></section>`).join('')}</div>
    <p class="hint">${ic('shield-check')} שום דבר לא נשלח מהאפליקציה: ההודעה נפתחת אצלך, ואתה בוחר למי לשלוח.</p>`);
}

// ---------------------------------------------------------------- "על הנתונים": טקסטים משניים בלחיצה
const FINE = {
  data: ['על הנתונים', `<p><b>השאלות והתמונות</b> לקוחות מהמאגר הרשמי של משרד התחבורה (<bdi>data.gov.il</bdi>), ברישיון <bdi>CC BY</bdi>.</p>
    <p><b>הסיכוי לעבור</b> מחושב בהתפלגות בינומית על 30 שאלות: לכל שאלה ההסתברות שתענה נכון לפי מה שתרגלת, ושאלה שעוד לא ראית נספרת כ-55%. הוא מוצג רק אחרי המבחן המלא הראשון, כי לפני כן הוא נשען בעיקר על ניחוש.</p>
    <p><b>ההסברים, האבחונים וההמחשות</b> נכתבו לאפליקציה ואינם רשמיים. במבחן, התשובה המחייבת היא של המאגר הרשמי.</p>
    <p><a href="#settings/about">כל המקורות והרישיונות</a></p>`],
  sims: ['על ההמחשות', '<p>ההמחשות מבוססות על נוסחאות פיזיקליות מקורבות, כדי להבין את הכלל ואת הסדר-גודל. במבחן התשובה המחייבת היא של המאגר הרשמי.</p>'],
  hazard: ['על התרחישים', '<p>התרחישים הם הדמיה במבט-על, לא מבחן רשמי. המטרה: לאמן את העין לחפש רמזים מוקדמים – כדור, פנסי בלימה, גלגלים שפונים, דלת שנפתחת.</p>'],
  journal: ['על היומן', '<p>היומן נשמר במכשיר בלבד ונכלל בקובץ הגיבוי.</p><p>מינימום השיעורים הוא לפי משרד התחבורה, וייתכנו שינויים. המורה ומשרד הרישוי קובעים.</p>'],
  start: ['מה עוד יש כאן', '<p>מעבר למסלול, כל הכלים פתוחים תמיד מהבית: תרגול חופשי, מבחן מלא, המחשות ומעבדת הטעויות.</p>'],
};
export const fine = (key, label = 'על הנתונים') => FINE[key] ? `<button class="finei" type="button" data-fine="${key}" aria-haspopup="dialog"${label ? '' : ' aria-label="איך זה מחושב"'}>${ic('info')}<span>${label}</span></button>` : '';

// ---------------------------------------------------------------- חלון תחתון משותף
function sheet(title, html) {
  let d = document.getElementById('gsheet');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'gsheet'; d.className = 'sheet'; d.setAttribute('aria-labelledby', 'gsheet-h');
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.x')) d.close(); });
    document.body.appendChild(d);
  }
  d.innerHTML = `<div class="sheet-in"><button class="x" type="button" aria-label="סגירה">${ic('x')}</button><h2 id="gsheet-h" class="gs-h">${title}</h2>${html}</div>`;
  if (!d.open) d.showModal();
}

document.addEventListener('click', e => {
  const t = e.target.closest?.('[data-fine],[data-install],[data-inst-off],[data-share-app],[data-spread],[data-sp-share],[data-sp-copy],#gsheet a[href^="#"]');
  if (!t) return;
  if (t.matches('#gsheet a[href^="#"]')) { document.getElementById('gsheet')?.close(); return; }
  if (t.dataset.fine) { const f = FINE[t.dataset.fine]; if (f) sheet(f[0], f[1]); }
  else if (t.hasAttribute('data-install')) install();
  else if (t.hasAttribute('data-inst-off')) { state.ui.instOff = Date.now(); save(); fillInstall(); toast('בסדר. אפשר להתקין בכל עת: הגדרות ← כל ההגדרות ← על האפליקציה.'); }
  else if (t.hasAttribute('data-share-app')) shareText(SHARE_TEXT);
  else if (t.hasAttribute('data-spread')) spread();
  else if (t.dataset.spShare) shareText(SPREAD[+t.dataset.spShare]?.[2] || SHARE_TEXT);
  else if (t.dataset.spCopy) { const m = SPREAD[+t.dataset.spCopy]; if (m) copy(`${m[2]}\n${APP_URL()}`).then(ok => toast(ok ? 'ההודעה הועתקה.' : 'לא הצלחנו להעתיק.', ok ? 'info' : 'warn')); }
});
