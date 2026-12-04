import { icAt } from './icons.js';
import { car, truck, bus, moto, cyclist, at, axles, truckRear, carSide } from './vehicles.js';
// סימולטורים אינטראקטיביים – "להרגיש" את הפיזיקה שמאחורי הכלל.
// כל המספרים הם המחשה פיזיקלית מקורבת; התשובה המחייבת במבחן – מהמאגר הרשמי.
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
// יחידות להקראה (aria-valuetext): קורא מסך אומר "80 קילומטר לשעה" ולא "80 ק מ ש"
const SAY = { 'קמ"ש': 'קילומטר לשעה', 'שנ\'': 'שניות', 'מ\'': 'מטר', 'טון': 'טון', 'דק\'': 'דקות', 'ק"ג': 'קילוגרם' };
const fmtv = v => (+v).toLocaleString('he-IL');
const slider = (id, label, min, max, step, val, unit) =>
  `<label class="sl" for="${id}"><span>${label}: <b id="${id}-v">${fmtv(val)}</b> ${unit}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" data-unit="${unit}" aria-valuetext="${fmtv(val)} ${SAY[unit] || unit}"></label>`;
const seg = (id, opts, val, label = '') => `<div class="seg" id="${id}" role="group"${label ? ` aria-label="${label}"` : ''}>${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${v == val ? 'on' : ''}" aria-pressed="${v == val}">${l}</button>`).join('')}</div>`;
// "איך זה עובד": שורה-שתיים, מקופל כברירת מחדל – לא מכסה את האיור. אותו רכיב בהמחשות, בתפיסת סיכונים ובחנייה.
export const howto = (doText, seeText) => `<details class="howto"><summary><span class="q" aria-hidden="true">?</span>איך זה עובד</summary><p><b>מה עושים:</b> ${doText}</p>${seeText ? `<p><b>מה רואים:</b> ${seeText}</p>` : ''}</details>`;
// עדכון ערך המחוון: התווית הגלויה + aria-valuetext עם יחידות
const syncSlider = (root, el) => { const v = root.querySelector('#' + el.id + '-v'); if (v) v.textContent = fmtv(el.value); el.setAttribute('aria-valuetext', `${fmtv(el.value)} ${SAY[el.dataset.unit] || el.dataset.unit || ''}`); };
function wire(root, ids, fn) {
  ids.forEach(id => {
    const el = root.querySelector('#' + id);
    if (el.classList.contains('seg')) el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); fn(); });
    else el.addEventListener('input', () => { syncSlider(root, el); fn(); });
  });
}
const segVal = (root, id) => root.querySelector('#' + id + ' .on')?.dataset.v;
const num = (root, id) => +root.querySelector('#' + id).value;
const f1 = x => (Math.round(x * 10) / 10).toLocaleString('he-IL');
const f2 = x => (Math.round(x * 100) / 100).toLocaleString('he-IL');
const f0 = x => Math.round(x).toLocaleString('he-IL');
// ציור SVG עם <title> מתעדכן – תיאור טקסטואלי של מה שמוצג כרגע (לקורא מסך)
const paint = (root, title, html) => { const sv = root.querySelector('#svg'); sv.innerHTML = `<title>${title}</title>${html}`; };
const svgTag = (vb, cls = 'viz') => `<svg viewBox="${vb}" class="${cls}" id="svg" role="img"></svg>`;
// שנתות "עגולות" לציר: צעד 10/25/50/100/200/250/500 כך שיהיו עד ~6 שנתות
const niceStep = max => [10, 20, 25, 50, 100, 200, 250, 500, 1000].find(st => max / st <= 6) || 1000;
const g = 9.81;

const VEH = {
  car:   { name: 'רכב פרטי', m: 1500, lag: 0,   mu: 1,    len: 4.5, icon: 'car-front' },
  moto:  { name: 'אופנוע',   m: 250,  lag: 0,   mu: 0.95, len: 2.2, icon: 'motorbike' },
  truck: { name: 'משאית 12+ ט\'', m: 18000, lag: 0.4, mu: 0.75, len: 12, icon: 'truck' },
  bus:   { name: 'אוטובוס',  m: 15000, lag: 0.4, mu: 0.78, len: 12, icon: 'bus' },
};
// ציור רכב במבט-על לפי סוג, ממורכז, חזית ל-+x (ראו js/vehicles.js). mine = הרכב שלך (כחול).
const YOU = '#1463CC';
const drawV = (k, len, o = {}) => k === 'truck' ? truck({ len, w: len * .28, color: o.color || YOU, ...o }) : k === 'bus' ? bus({ len, w: len * .22, color: o.color || '#0B7F55', ...o })
  : k === 'moto' ? moto({ len, w: len * .38, color: o.color || YOU, ...o }) : car({ len, w: len * .4, color: o.color || YOU, ...o });
const VLEN = { car: 34, moto: 20, truck: 62, bus: 70 };
const ROAD = { dry: [0.7, 'יבש'], wet: [0.4, 'רטוב'], ice: [0.12, 'קרח/שמן'] };

export const SIMS = {
  // ---------------------------------------------------------------- 1
  stopping: {
    icon: '', title: 'מרחק עצירה ואנרגיה',
    lesson: 'מרחק התגובה ליניארי במהירות; מרחק הבלימה – ריבועי. בלם אוויר מוסיף השהיה, ומסה גדולה מוסיפה אנרגיה.',
    render(el, groupHint) {
      const v0 = groupHint === 'truck' || groupHint === 'bus' ? groupHint : groupHint === 'moto' ? 'moto' : 'car';
      el.innerHTML = `${howto('בחר רכב ומצב כביש, והזז את המחוונים. נסה להכפיל את המהירות – מרחק הבלימה גדל פי 4 (בריבוע המהירות).', 'פס צהוב = הדרך שעוברים עד שהרגל מגיעה לבלם (תגובה). פס אדום = הבלימה עצמה. הקו המקווקו = נקודת העצירה. הציר במטרים, בקנה מידה; הרכב עצמו לא בקנה מידה.')}
        ${seg('veh', Object.entries(VEH).map(([k, v]) => [k, v.name]), v0, 'סוג רכב')}
        ${seg('road', Object.entries(ROAD).map(([k, v]) => [k, v[1]]), 'dry', 'מצב הכביש')}
        ${slider('spd', 'מהירות', 10, 120, 5, 80, 'קמ"ש')}
        ${slider('rt', 'זמן תגובה', 0.5, 2.5, 0.25, 1, 'שנ\'')}
        ${svgTag('0 0 400 128')}<div class="out" id="out" aria-live="polite"></div>`;
      const draw = () => {
        const k = segVal(el, 'veh'), V = VEH[k], mu = ROAD[segVal(el, 'road')][0] * V.mu, kmh = num(el, 'spd'), t = num(el, 'rt');
        // d = v·(t_r + השהיית בלם) + v²/(2μg)
        const v = kmh / 3.6, dr = v * (t + V.lag), db = v * v / (2 * mu * g), tot = dr + db;
        const ke = 0.5 * V.m * v * v / 1e6, keCar = 0.5 * 1500 * (50 / 3.6) ** 2 / 1e6;
        const span = Math.max(60, tot * 1.08), sc = 380 / span, st = niceStep(span), xs = 10 + tot * sc, Lp = VLEN[k];
        paint(el, `מרחק עצירה ${f0(tot)} מטר: ${f0(dr)} תגובה ו-${f0(db)} בלימה`, `
          <line x1="10" y1="84" x2="395" y2="84" stroke="var(--line)" stroke-width="2"/>
          <text x="10" y="16" font-size="12" font-weight="700" fill="var(--mute)" text-anchor="end">כיוון נסיעה →</text>
          <rect x="10" y="54" width="${dr * sc}" height="26" fill="var(--warn)" rx="4"/>
          <rect x="${10 + dr * sc}" y="54" width="${db * sc}" height="26" fill="var(--bad)" rx="4"/>
          ${at(xs - Lp / 2, 38, 0, drawV(k, Lp, { lights: { brake: true } }))}
          <line x1="${xs}" y1="24" x2="${xs}" y2="84" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="3 3"/>
          ${Array.from({ length: Math.floor(span / st) + 1 }, (_, i) => i * st).filter(x => 10 + x * sc < 392).map(x => `<line x1="${10 + x * sc}" x2="${10 + x * sc}" y1="84" y2="89" stroke="var(--mute)"/><text x="${10 + x * sc}" y="103" font-size="12" fill="var(--mute)" text-anchor="middle">${x}</text>`).join('')}
          <text x="200" y="123" font-size="12" fill="var(--mute)" text-anchor="middle">מטרים</text>`);
        el.querySelector('#out').innerHTML = `
          <div class="kpis"><div><b style="color:var(--amber-ink)">${f0(dr)} מ'</b><small>תגובה${V.lag ? ' + השהיית אוויר' : ''}</small></div>
          <div><b style="color:var(--bad)">${f0(db)} מ'</b><small>בלימה (μ≈${f2(mu)})</small></div><div><b>${f0(tot)} מ'</b><small>סה"כ</small></div></div>
          <p>אנרגיה קינטית: <b>${f1(ke)} MJ</b> – פי <b>${f1(ke / keCar)}</b> ממכונית ב-50 קמ"ש. זה מה שהבלמים צריכים להפוך לחום.</p>
          <p class="hint">נסה: הכפל את המהירות מ-40 ל-80 – הבלימה גדלה פי 4, לא פי 2.</p>`;
      };
      wire(el, ['veh', 'road', 'spd', 'rt'], draw); draw();
    } },
  // ---------------------------------------------------------------- 2
  following: {
    icon: '', title: 'כלל השניות – רווח מלפנים',
    lesson: 'רווח בזמן "גדל לבד" עם המהירות. השאלה היא לא "כמה מטרים" אלא "כמה זמן יש לי להגיב".',
    render(el) {
      el.innerHTML = `${howto('הזז את המהירות ואת הרווח בשניות. בדוק מתי הקו הופך לאדום.', 'הקו הצבעוני = הרווח שלך במטרים (רווח בשניות × מהירות). הסימון המקווקו = הרווח המינימלי שנדרש אם הרכב שלפניך בולם בחירום (שנייה תגובה + הפרש מרחקי הבלימה).')}
        ${slider('spd', 'מהירות', 20, 120, 5, 90, 'קמ"ש')}${slider('gap', 'רווח', 0.5, 5, 0.5, 2, 'שנ\'')}
        ${seg('veh', [['car', 'רכב פרטי'], ['truck', 'משאית']], 'car', 'הרכב שלך')}
        ${svgTag('0 0 400 110')}<div class="out" id="out" aria-live="polite"></div>`;
      const draw = () => {
        const kmh = num(el, 'spd'), gs = num(el, 'gap'), k = segVal(el, 'veh'), V = VEH[k], v = kmh / 3.6;
        // הרכב שלפנים בולם ב-μ=0.7; אתה מגיב אחרי שנייה (+השהיית אוויר) ובולם ב-0.7·μ של הרכב שלך
        const gapM = v * gs, need = Math.max(0, v * (1 + V.lag) + v * v / (2 * 0.7 * V.mu * g) - v * v / (2 * 0.7 * g));
        const ok = gapM >= need;
        const sc = 290 / Math.max(gapM, need, 20) , Le = VLEN[k], rear = 362, front = rear - gapM * sc, nx = rear - need * sc;
        paint(el, `רווח ${f0(gapM)} מטר; נדרש לפחות ${f0(need)} מטר`, `<text x="6" y="17" font-size="15" font-weight="700" fill="var(--mute)" text-anchor="end">כיוון נסיעה → (הרכבים לא בקנה מידה)</text>
          <rect x="0" y="26" width="400" height="40" fill="var(--asphalt)"/><line x1="0" y1="28" x2="400" y2="28" stroke="#F4F6F8" stroke-width="1.5"/><line x1="0" y1="64" x2="400" y2="64" stroke="#F4F6F8" stroke-width="1.5"/>
          ${at(rear + 17, 46, 0, car({ len: 34, w: 14, color: '#5B6879', lights: { brake: true } }))}
          ${at(front - Le / 2, 46, 0, drawV(k, Le))}
          <line x1="${front}" y1="74" x2="${rear}" y2="74" stroke="${ok ? 'var(--ok)' : 'var(--bad)'}" stroke-width="4"/>
          <line x1="${nx}" x2="${nx}" y1="24" y2="82" stroke="var(--ink)" stroke-width="2" stroke-dasharray="4 3"/>
          <text x="${Math.max(30, Math.min(370, (front + rear) / 2))}" y="99" font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)">${f0(gapM)} מ'</text>`);
        el.querySelector('#out').innerHTML = `<p>${fmtv(gs)} שניות ב-${kmh} קמ"ש = <b>${f0(gapM)} מטר</b>. נדרש בבלימת חירום: <b>${f0(need)} מ'</b> (הקו המקווקו).</p>
          <p class="${ok ? 'good' : 'badt'}">${ok ? 'אם הרכב שלפניך בולם בחירום – יש לך מספיק זמן ומרחק.' : `אם הרכב שלפניך בולם בחירום – חסרים לך כ-${f0(need - gapM)} מ'. ${V.lag ? 'למשאית יש השהיית בלם אוויר ובלימה ארוכה יותר – לכן 3–4 שניות לפחות.' : 'הגדל רווח.'}`}</p>`;
      };
      wire(el, ['spd', 'gap', 'veh'], draw); draw();
    } },
  // ---------------------------------------------------------------- 3
  offtrack: {
    icon: '', title: 'גלגלים אחוריים חותכים',
    lesson: 'בפנייה הגלגלים האחוריים נעים במעגל קטן יותר. ככל שבסיס הגלגלים ארוך – החיתוך פנימה גדול, בדיוק לאזור המדרכה והרוכבים.',
    render(el) {
      el.innerHTML = `${howto('הארך את בסיס הגלגלים (המרחק בין הסרנים) או הקטן את רדיוס הפנייה, וראה את הקו האדום נכנס למדרכה.', 'פנייה ימינה במבט-על. כחול = מסלול מרכז הסרן הקדמי, אדום מקווקו = מסלול מרכז הסרן האחורי (√(R²−L²)), כתום = הגלגל האחורי הפנימי. הכול בקנה מידה (סרגל 5 מ\' בפינה).')}
        ${slider('L', 'בסיס גלגלים', 2.5, 12, 0.5, 6, 'מ\'')}${slider('R', 'רדיוס הסרן הקדמי', 7, 20, 0.5, 9, 'מ\'')}
        ${svgTag('-10 -10 230 230', 'viz sq')}<div class="out" id="out" aria-live="polite"></div>`;
      // מרכז הסיבוב (0,0) בפינת המדרכה. שפת המדרכה: x=SW ו-y=SW עם פינה מעוגלת ברדיוס RC.
      const SW = 5, RC = 3, curbMin = Math.hypot(SW - RC, SW - RC) + RC; // המרחק הקטן ביותר ממרכז הסיבוב לשפה
      const draw = () => {
        const L = num(el, 'L'), Rraw = num(el, 'R'), R = Math.max(Rraw, L + 0.5), W = L < 4 ? 1.8 : 2.5;
        const Rr = Math.sqrt(R * R - L * L), cut = R - Rr, rin = Rr - W / 2, fin = Math.hypot(rin, L); // גלגל אחורי/קדמי פנימי
        // קנה מידה מתכוונן לרדיוס (כדי שהפנייה תמלא את האיור); סרגל 5 מ' מראה את קנה המידה
        const s = 205 / (R + 1.2);
        const arc = (r, col, w, dash) => `<path d="M ${r * s} 0 A ${r * s} ${r * s} 0 0 1 0 ${r * s}" fill="none" stroke="${col}" stroke-width="${w}" ${dash ? 'stroke-dasharray="6 4"' : ''}/>`;
        const S = SW * s, C = RC * s;
        const ph = Math.PI / 4, len = L / .59 * s, dx = -Math.sin(ph), dy = Math.cos(ph), ax = Rr * s * Math.cos(ph), ay = Rr * s * Math.sin(ph), off = -axles('truck', len).rear;
        const veh = L < 4 ? at(ax + (L / 2) * s * dx, ay + (L / 2) * s * dy, 135, car({ len: L / .6 * s, w: W * s, color: YOU, lights: { indR: true } }), 'opacity=".85"')
          : at(ax + off * dx, ay + off * dy, 135, truck({ len, w: W * s, color: YOU, cargoColor: '#DCE6F3', lights: { indR: true } }), 'opacity=".85"');
        const ca = 12 * Math.PI / 180, cr = curbMin + 0.7; // רוכב אופניים בכביש, צמוד לשפה, ממתין ליד המשאית (עוד לא בתוך הקשת שלה)
        const mount = rin < curbMin, rider = rin < curbMin + 1.1, frontUp = fin - W / 2 < curbMin;
        paint(el, `חיתוך ${f1(cut)} מטר. הגלגל האחורי הפנימי ${mount ? 'עולה על המדרכה' : rider ? 'עובר צמוד לשפה – בשטח הרוכב' : 'נשאר בכביש'}`, `
          <rect x="-10" y="-10" width="230" height="230" fill="var(--asphalt)"/>
          <path d="M-10 -10 H${S} V${S - C} A${C} ${C} 0 0 1 ${S - C} ${S} H-10 Z" fill="#A3ADB9"/><path d="M${S} -10 V${S - C} A${C} ${C} 0 0 1 ${S - C} ${S} H-10" fill="none" stroke="#E2E7EC" stroke-width="3"/>
          <text x="${2 * s}" y="${3.6 * s}" font-size="12" fill="#15202C" text-anchor="middle">מדרכה</text>
          ${veh}
          ${arc(R, '#5AA4FF', 3)}${arc(Rr, '#FF5C73', 3, true)}${arc(rin, '#FFB000', 2)}
          ${at(cr * Math.cos(ca) * s + 4, cr * Math.sin(ca) * s, 90 + 12, cyclist({ len: 17, w: 6.5, color: '#C8203A' }))}
          <circle cx="${R * s}" cy="0" r="3" fill="#5AA4FF"/><circle cx="${Rr * s}" cy="0" r="3" fill="#FF5C73"/>
          <text x="${Math.min(R * s + 4, 205)}" y="12" font-size="11" fill="#9CC8FF" text-anchor="end">קדמי</text>
          <text x="${Rr * s - 4}" y="12" font-size="11" fill="#FF9AA8" text-anchor="start">אחורי</text>
          <line x1="${205 - 5 * s}" x2="205" y1="208" y2="208" stroke="#E2E7EC" stroke-width="3"/><text x="${205 - 2.5 * s}" y="202" font-size="11" fill="#E2E7EC" text-anchor="middle">5 מ'</text>`);
        el.querySelector('#out').innerHTML = `<p>חיתוך פנימה: <b>${f1(cut)} מ'</b> (סרן קדמי ${f1(R)} מ', סרן אחורי ${f1(Rr)} מ', גלגל אחורי פנימי ${f1(rin)} מ'; השפה במרחק ${f1(curbMin)} מ' ממרכז הסיבוב).</p>
          ${Rraw < L + 0.5 ? `<p class="warnt">רדיוס ${fmtv(Rraw)} מ' קטן מדי לבסיס גלגלים של ${fmtv(L)} מ' – החישוב משתמש ב-${f1(R)} מ'.</p>` : ''}
          <p class="${rider ? 'badt' : 'good'}">${frontUp ? 'גם הגלגל הקדמי עולה על השפה – הפנייה צרה מדי לרכב הזה. ' : ''}${mount ? 'הגלגל האחורי הפנימי עולה על המדרכה. ' : rider ? 'הגלגל האחורי הפנימי עובר צמוד לשפה – בדיוק איפה שהרוכב עומד. ' : ''}${rider ? 'פתרון: להיכנס עמוק יותר לצומת לפני שמסובבים, ולהשאיר את הירכתיים צמודות לשפה כדי שאיש לא ייכנס מימין.' : 'הגלגלים האחוריים נשארים בכביש. עדיין – מראה ימנית לאורך כל הפנייה.'}</p>
          <p class="hint">רכב פרטי (≈2.7 מ'): חיתוך קטן. משאית (6–8 מ'): חיתוך של מטרים.</p>`;
      };
      wire(el, ['L', 'R'], draw); draw();
    } },
  // ---------------------------------------------------------------- 4
  blindspot: {
    icon: '', title: 'שטחים מתים',
    lesson: 'כל רכב "עיוור" באזורים מסוימים. ברכב כבד – צד ימין, מאחור ומיד מלפנים. אם אינך רואה את המראות שלו – הוא לא רואה אותך.',
    render(el, gh) {
      el.innerHTML = `${howto('בחר רכב, ואז הקש על נקודה בכביש (או: Tab לאיור, חיצים להזזה, Enter לבדיקה). תקבל תשובה אם הנהג רואה אותך שם.', 'מבט-על, הרכב נוסע למעלה בנתיב האמצעי. האזורים האדומים = שטחים מתים. נתיב ≈ 3.5 מ\', בקנה מידה של הרכב.')}
        ${seg('veh', [['car', 'רכב פרטי'], ['truck', 'משאית'], ['bus', 'אוטובוס'], ['moto', 'אופנוע']], gh === 'truck' || gh === 'bus' ? gh : gh === 'moto' ? 'moto' : 'truck', 'סוג רכב')}
        <svg viewBox="0 0 300 300" class="viz sq" id="svg" role="img" tabindex="0"></svg><div class="out" id="out" aria-live="polite"></div>`;
      // קנה מידה ≈ 12.5 px למטר: נתיב 3.5 מ' = 44px. הרכב בנתיב האמצעי (x 128–172).
      const LANE = 44;
      const Z = {
        car:   { w: 22, l: 56, zones: [[-44, 30, 30, 44], [44, 30, 30, 44]], note: 'שטח מת קטן יחסית בצדדים-מאחור – לכן מסתכלים מעבר לכתף לפני החלפת נתיב.' },
        truck: { w: 31, l: 130, zones: [[0, 112, 56, 94], [44, -10, 40, 120], [0, -82, 30, 22], [-40, 10, 26, 50]], note: 'לפי המאגר הרשמי (שאלה 1516): השטח המת הגדול ביותר ברכב משא הוא בחלקו האחורי. בנוסף: צד ימין לכל האורך, ומיד לפני הקבינה (נהג גבוה – לא רואה מתחת לחלון).' },
        bus:   { w: 31, l: 120, zones: [[44, -30, 40, 130], [0, 86, 30, 60], [0, -76, 30, 18], [-40, 10, 26, 44]], note: 'דומה למשאית: צד ימין, אחור, וחזית נמוכה. הולכי רגל שיורדים מהאוטובוס מוסתרים על ידו.' },
        moto:  { w: 10, l: 27, zones: [[-30, 20, 24, 30], [30, 20, 24, 30]], note: 'לרוכב יש שטח מת קטן – אבל הוא עצמו נבלע בשטחים המתים של אחרים. מיקום נכון בנתיב = להיות במראה שלהם.' },
      };
      let probe = null;
      const draw = () => {
        const k = segVal(el, 'veh'), z = Z[k], cx = 150, cy = 150;
        const zs = z.zones.map(([x, y, w, h]) => [cx + x - w / 2, cy + y - h / 2, w, h]);
        let hitTxt = '', inside = false;
        if (probe) { inside = zs.some(([x, y, w, h]) => probe[0] >= x && probe[0] <= x + w && probe[1] >= y && probe[1] <= y + h); hitTxt = inside ? '<p class="badt">שם הנהג לא רואה אותך – לא נשארים שם.</p>' : '<p class="good">באזור הזה סביר שהנהג רואה אותך (במראה או ישירות).</p>'; }
        const lines = [-1.5, -0.5, 0.5, 1.5].map(i => cx + i * LANE);
        paint(el, `שטחים מתים של ${{ car: 'רכב פרטי', truck: 'משאית', bus: 'אוטובוס', moto: 'אופנוע' }[k]}${probe ? (inside ? '; הנקודה שבחרת בשטח מת' : '; הנקודה שבחרת גלויה לנהג') : ''}`, `<rect width="300" height="300" fill="var(--asphalt)"/>
          ${lines.map(x => `<line x1="${x}" y1="0" x2="${x}" y2="300" stroke="#F4F6F8" stroke-width="2" stroke-dasharray="16 12"/>`).join('')}
          ${zs.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FF4D63" opacity=".38" rx="6" stroke="#FF4D63" stroke-width="1" stroke-opacity=".8"/>`).join('')}
          ${at(cx, cy, -90, drawV(k, z.l, { w: z.w }))}
          <text x="292" y="20" font-size="13" font-weight="700" text-anchor="start" fill="#E2E7EC">▲ כיוון נסיעה</text>
          ${probe ? `<circle cx="${probe[0]}" cy="${probe[1]}" r="7" fill="var(--warn)" stroke="#15202C" stroke-width="1.5"/>` : ''}`);
        el.querySelector('#out').innerHTML = `<p>${z.note}</p>${hitTxt}`;
      };
      const sv = el.querySelector('#svg');
      sv.addEventListener('click', e => { const r = sv.getBoundingClientRect(); probe = [(e.clientX - r.left) * 300 / r.width, (e.clientY - r.top) * 300 / r.height]; draw(); });
      sv.addEventListener('keydown', e => {
        const d = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }[e.key];
        if (!d && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault();
        probe = probe || [150, 60]; if (d) probe = [Math.max(5, Math.min(295, probe[0] + d[0])), Math.max(5, Math.min(295, probe[1] + d[1]))]; draw();
      });
      wire(el, ['veh'], draw); draw();
    } },
  // ---------------------------------------------------------------- 5
  rollover: {
    icon: '', title: 'עיקול, מרכז כובד והתהפכות',
    lesson: 'הרכב מתהפך כשהתאוצה הצידית (v²/r) עוברת את הסף ≈ רוחב/(2·גובה מרכז כובד). מטען גבוה מוריד את הסף – ולכן מאטים לפני העיקול.',
    render(el) {
      el.innerHTML = `${howto('הגבה את מרכז הכובד, הקטן את רדיוס העיקול או הגבר מהירות – עד שהקו השחור יוצא מחוץ לגלגל.', 'מבט מאחור, בקנה מידה. הקו השחור = שקול כוח הכובד והכוח הצידי. כל עוד הוא פוגע בקרקע בין הגלגלים – הרכב יציב. כשהוא עובר את הגלגל החיצוני – התהפכות. מסלול (רוחב בין הגלגלים) 1.9 מ\'.')}
        ${slider('h', 'גובה מרכז הכובד', 0.5, 2.6, 0.1, 1.8, 'מ\'')}${slider('r', 'רדיוס העיקול', 20, 300, 10, 80, 'מ\'')}${slider('v', 'מהירות', 10, 110, 5, 60, 'קמ"ש')}
        ${svgTag('0 0 300 250')}<div class="out" id="out" aria-live="polite"></div>`;
      const T = 1.9, S = 45, GY = 222, CX = 150; // S = px למטר; GY = הקרקע
      const draw = () => {
        const h = num(el, 'h'), r = num(el, 'r'), kmh = num(el, 'v'), v = kmh / 3.6;
        const thr = T / (2 * h), lat = v * v / (r * g), vmax = Math.sqrt(thr * g * r) * 3.6;
        const ratio = lat / thr, roll = ratio >= 1;
        const px = CX + T * S / 2;                                   // ציר ההתהפכות: מגע הגלגל החיצוני
        const tip = Math.atan((T / 2) / h) * 180 / Math.PI;           // הזווית שבה מרכז הכובד עובר מעל הגלגל
        const ang = roll ? tip + 6 : Math.min(ratio, 1) * 4;          // לפני הסף: רק הטיית מתלים קלה
        const Wb = T * S / .84, Hb = 4.0 * S - 14;                    // ארגז עד 4 מ'
        const gy = GY - h * S, hitX = CX + h * lat * S;               // השקול פוגע בקרקע ב-h·(a/g) מהמרכז
        const cTop = Math.min(4.0, Math.max(1.3, 2 * h - 1.0));      // מטען: ממורכז בערך סביב מרכז הכובד
        paint(el, `סף התהפכות ${f2(thr)}g, תאוצה צידית ${f2(lat)}g – ${roll ? 'התהפכות' : 'יציב'}`, `<line x1="10" y1="${GY}" x2="290" y2="${GY}" stroke="var(--line)" stroke-width="3"/>
          <g transform="rotate(${f1(ang)} ${px} ${GY})">
            ${at(CX, GY, 0, truckRear({ W: Wb, H: Hb }))}
            <rect x="${CX - Wb / 2 + 4}" y="${GY - cTop * S}" width="${Wb - 8}" height="${Math.max(4, (cTop - 1.0) * S)}" fill="#C79A5B" opacity=".55"/>
            <line x1="${CX}" y1="${gy}" x2="${CX}" y2="${GY}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="3 3"/>
            <line x1="${CX}" y1="${gy}" x2="${hitX}" y2="${GY}" stroke="#15202C" stroke-width="2.5"/>
            <circle cx="${hitX}" cy="${GY}" r="4" fill="${roll ? '#FF2B2B' : '#0B7F55'}" stroke="#fff"/>
            <circle cx="${CX}" cy="${gy}" r="7" fill="var(--warn)" stroke="#15202C" stroke-width="1.5"/>
            <text x="${CX - 10}" y="${gy + 4}" font-size="12" font-weight="700" fill="#15202C" text-anchor="start" paint-order="stroke" stroke="#fff" stroke-width="3">מרכז כובד</text>
          </g>
          <text x="150" y="18" font-size="13" fill="var(--ink)" text-anchor="middle">כוח צידי ${f2(lat)}g →</text>
          <text x="150" y="243" font-size="11" fill="var(--mute)" text-anchor="middle">מבט מאחור · העיקול שמאלה, המשאית נדחפת החוצה – ימינה</text>`);
        el.querySelector('#out').innerHTML = `<div class="kpis"><div><b>${f2(thr)}g</b><small>סף התהפכות (T/2H)</small></div><div><b class="${roll ? 'badt' : ''}">${f2(lat)}g</b><small>תאוצה צידית v²/(g·r)</small></div><div><b>${f0(vmax)}</b><small>קמ"ש מקס' בעיקול</small></div></div>
          <p class="${roll ? 'badt' : ratio > 0.7 ? 'warnt' : 'good'}">${roll ? 'התהפכות. ובפועל – צמיגים, קפיצים ונוזל זורם מורידים את הסף עוד יותר.' : ratio > 0.7 ? 'קרוב לסף – אין מרווח לטעות או לתמרון חירום.' : 'מרווח בטיחות סביר.'}</p>
          <p class="hint">הגבה את המטען מ-1.0 ל-2.0 מ' – המהירות המקסימלית בעיקול יורדת בכ-30% (√½).</p>`;
      };
      wire(el, ['h', 'r', 'v'], draw); draw();
    } },
  // ---------------------------------------------------------------- 6
  descent: {
    icon: '', title: 'ירידה ארוכה: לאן הולכת האנרגיה?',
    lesson: 'בירידה, אנרגיה של m·g·h צריכה להפוך לחום. אם רק בלמי השירות סופגים – הם דועכים. הילוך נמוך ומאט לוקחים את רוב העומס.',
    render(el) {
      el.innerHTML = `${howto('שנה משקל והפרש גובה, ובחר איך יורדים. ראה כמה חום נשאר על הבלמים.', 'אורך הפס = כל האנרגיה לפיזור (m·g·h, בקנה מידה ביחס למקסימום). ירוק = מה שהמנוע/המאט לוקחים, אדום = מה שנשאר לבלמי השירות.')}
        ${slider('m', 'משקל', 2, 40, 1, 25, 'טון')}${slider('h', 'הפרש גובה', 50, 800, 50, 400, 'מ\'')}
        ${seg('mode', [['N', 'סרק (ניוטרל)'], ['hi', 'הילוך גבוה'], ['lo', 'הילוך נמוך'], ['ret', 'נמוך + מאט']], 'hi', 'אופן הירידה')}
        ${svgTag('0 0 300 64')}<div class="out" id="out" aria-live="polite"></div>`;
      const SHARE = { N: 0, hi: 0.15, lo: 0.4, ret: 0.8 }, EMAX = 40000 * g * 800 / 1e6;
      const draw = () => {
        const m = num(el, 'm') * 1000, h = num(el, 'h'), share = SHARE[segVal(el, 'mode')];
        const E = m * g * h / 1e6, onBrakes = E * (1 - share);
        const brakeMass = m / 1000 * 25; // ק"ג חומר בלם (תופים/דיסקים) – הערכה גסה, פרופורציונית למסה
        const dT = onBrakes * 1e6 / (brakeMass * 460) * 0.45; // 45% נשאר בבלמים (השאר מתפזר לאוויר)
        const fade = dT > 300, W = Math.max(24, 280 * E / EMAX);
        const bar = (x, w, c, t) => `<rect x="${x}" y="8" width="${w}" height="26" fill="${c}"/><text x="${x + w / 2}" y="26" font-size="11" font-weight="700" text-anchor="middle" fill="#fff">${w > 60 ? t : ''}</text>`;
        paint(el, `${f1(E)} מגה-ג'אול; ${f1(onBrakes)} על בלמי השירות`, bar(10, W * share, '#0B7F55', 'מנוע/מאט') + bar(10 + W * share, W * (1 - share), '#C8203A', 'בלמי שירות')
          + `<text x="${Math.min(290, 14 + W)}" y="52" font-size="11" fill="var(--mute)" text-anchor="${W > 200 ? 'start' : 'end'}">${f0(E)} MJ</text>`);
        el.querySelector('#out').innerHTML = `<p>אנרגיה לפיזור: <b>${f1(E)} MJ</b> (≈ ${f1(E / 3.6)} קוט"ש). על בלמי השירות: <b>${f1(onBrakes)} MJ</b>.</p>
          <p class="${fade ? 'badt' : 'good'}">חימום משוער של הבלמים: <b>+${f0(dT)}°C</b> – ${fade ? 'טווח דעיכה: הבלמים מאבדים יעילות בדיוק כשצריך אותם.' : 'הבלמים נשארים זמינים לעצירה.'}</p>
          <p class="hint">${segVal(el, 'mode') === 'N' ? 'בסרק אין בלימת מנוע בכלל – זה הסיבה שזה אסור.' : 'כלל אצבע: יורדים בהילוך שבו היית עולה. ובתמרור ירידה מסוכנת – חובה להפעיל מאט.'} החימום תלוי בעיקר בהפרש הגובה: בלמים של רכב כבד גדולים בהתאם.</p>`;
      };
      wire(el, ['m', 'h', 'mode'], draw); draw();
    } },
  // ---------------------------------------------------------------- 7
  hours: {
    icon: '', title: 'בודק שעות נהיגה (תקנה 168)',
    lesson: 'עד 12 שעות נהיגה ביממה; ½ שעה הפסקה אחרי 4 שעות רצופות; 7 שעות מנוחה רצופות לפני יום העבודה. טעינה ופריקה נספרות כ"נהיגה".',
    render(el) {
      const plan = [['drive', 180], ['load', 60], ['break', 30], ['drive', 200]];
      const L = { drive: ['נהיגה', 'var(--blue)'], load: ['טעינה / פריקה', 'var(--amber)'], break: ['הפסקה', 'var(--green)'] };
      el.innerHTML = `${howto('קבע משך בדקות, ואז הוסף קטע (נהיגה / טעינה / הפסקה). הבודק מסמן כל חריגה מיד.', 'ציר הזמן של יום העבודה משמאל לימין. אורך כל קטע יחסי למשכו.')}
        ${seg('rest', [['yes', 'נחתי 7 שעות רצופות לפני'], ['no', 'לא נחתי 7 שעות']], 'yes', 'מנוחה לפני העבודה')}
        <div class="seg" id="add" role="group" aria-label="הוספת קטע">${Object.entries(L).map(([k, v]) => `<button type="button" data-v="${k}">+ ${v[0]}</button>`).join('')}</div>
        ${slider('dur', 'משך הקטע הבא', 15, 300, 15, 60, 'דק\'')}
        <div id="tl" class="tl" role="img"></div><div class="row"><button type="button" class="btn sm ghost" id="undo">הסר אחרון</button><button type="button" class="btn sm ghost" id="clr">נקה</button></div><div class="out" id="out" aria-live="polite"></div>`;
      const draw = () => {
        const tl = el.querySelector('#tl');
        tl.innerHTML = plan.map(([k, d]) => `<span class="tl-${k}" style="flex:${d};background:${L[k][1]}" title="${L[k][0]} ${d}">${d >= 45 ? d : ''}</span>`).join('');
        tl.setAttribute('aria-label', plan.length ? 'ציר הזמן: ' + plan.map(([k, d]) => `${L[k][0]} ${d} דקות`).join(', ') : 'ציר הזמן ריק');
        let cont = 0, driveTot = 0; const errs = [];
        if (segVal(el, 'rest') === 'no') errs.push('לפני תחילת יום העבודה נדרשת מנוחה של 7 שעות רצופות לפחות.');
        plan.forEach(([k, d], i) => {
          if (k === 'break') { if (d >= 30) cont = 0; else errs.push(`הפסקה בקטע ${i + 1} קצרה מ-30 דק' – לא מאפסת את רצף הנהיגה.`); return; }
          const was = cont; cont += d; driveTot += d;
          if (cont > 240) errs.push(was > 240 ? `קטע ${i + 1}: עדיין בלי הפסקה של ½ שעה – כבר ${f0(cont)} דק' רצופות.` : `בקטע ${i + 1} הגעת ל-${f0(cont)} דק' רצופות – נדרשת הפסקה של ½ שעה אחרי 4 שעות.`);
        });
        // 12 שעות בכל חלון של 24 שעות (חלון נע, למקרה שהתכנון ארוך מיממה)
        let t = 0; const iv = plan.map(([k, d]) => { const o = [t, t + d, k !== 'break']; t += d; return o; });
        let worst = 0; for (const [s0] of iv) { const e = s0 + 1440; worst = Math.max(worst, iv.reduce((a, [a0, a1, dr]) => a + (dr ? Math.max(0, Math.min(a1, e) - Math.max(a0, s0)) : 0), 0)); }
        if (worst > 720) errs.push(`${f1(worst / 60)} שעות "נהיגה" בתוך 24 שעות – מעל 12.`);
        const loadMin = plan.filter(p => p[0] === 'load').reduce((s, p) => s + p[1], 0);
        el.querySelector('#out').innerHTML = `<p>סה"כ זמן נהיגה לצורך התקנה: <b>${f1(driveTot / 60)} שעות</b>${loadMin ? ` (כולל ${loadMin} דק' טעינה/פריקה)` : ''}. רצף נוכחי בלי הפסקה: <b>${f0(cont)} דק'</b>.</p>
          ${errs.length ? errs.map(e => `<p class="badt">${e}</p>`).join('') : '<p class="good">התכנון עומד בכללים שנבדקו כאן.</p>'}
          <p class="hint">שים לב: טעינה אינה "מנוחה". כאן חלק גדול מהנבחנים טועים.</p>`;
      };
      el.querySelector('#add').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; plan.push([b.dataset.v, num(el, 'dur')]); draw(); });
      const dur = el.querySelector('#dur'); dur.addEventListener('input', () => syncSlider(el, dur));
      el.querySelector('#undo').onclick = () => { plan.pop(); draw(); };
      el.querySelector('#clr').onclick = () => { plan.length = 0; draw(); };
      wire(el, ['rest'], draw);
      draw();
    } },
  // ---------------------------------------------------------------- 8
  signs: {
    icon: '', title: 'מפענח תמרורים: צורה + צבע',
    lesson: 'לפני שזוכרים תמרור – קוראים את השפה שלו. צורה וצבע אומרים את סוג המסר; הסמל אומר על מה.',
    render(el) {
      const HEX = { red: '#D32F2F', blue: '#1D5FB8', orange: '#F2A900', green: '#2E7D32' };
      // כתום = תמרור זמני באתר עבודה: אותה צורה על רקע צהוב-כתום
      const bg = c => c === 'orange' ? HEX.orange : '#fff', rim = c => c === 'orange' ? HEX.red : HEX[c];
      const SH = {
        tri: { n: 'משולש (קודקוד למעלה)', svg: c => `<polygon points="60,10 110,100 10,100" fill="${bg(c)}" stroke="${rim(c)}" stroke-width="9" stroke-linejoin="round"/>` },
        inv: { n: 'משולש הפוך', svg: c => `<polygon points="10,15 110,15 60,105" fill="${bg(c)}" stroke="${rim(c)}" stroke-width="9" stroke-linejoin="round"/>` },
        oct: { n: 'מתומן', svg: c => `<polygon points="38,8 82,8 112,38 112,82 82,112 38,112 8,82 8,38" fill="${HEX[c]}"/><text x="60" y="68" fill="#fff" font-size="20" text-anchor="middle" font-weight="700">עצור</text>` },
        circ: { n: 'עיגול', svg: c => c === 'blue' || c === 'green' ? `<circle cx="60" cy="60" r="52" fill="${HEX[c]}"/>` : `<circle cx="60" cy="60" r="48" fill="${bg(c)}" stroke="${rim(c)}" stroke-width="10"/>` },
        rect: { n: 'מלבן', svg: c => `<rect x="8" y="22" width="104" height="76" rx="8" fill="${HEX[c]}"/>` },
      };
      const COL = { red: 'אדום', blue: 'כחול', orange: 'כתום', green: 'ירוק' };
      const NO = ['שילוב לא קיים', 'בלוח התמרורים אין שילוב כזה – וזה בדיוק העיקרון: השפה עקבית.'];
      const meaning = (s, c) => {
        if (s === 'oct') return c === 'red' ? ['302 – עצור', 'עצירה מוחלטת תמיד. הצורה הייחודית מאפשרת לזהות אותו גם מאחור או מכוסה בשלג.'] : [NO[0], 'תמרור עצור הוא תמיד אדום – הצורה והצבע שלו ייחודיים כדי שלא יתבלבלו בו.'];
        if (s === 'inv') return c === 'red' ? ['301 – תן זכות קדימה', 'צורה ייחודית מאותה סיבה. עוצרים רק אם צריך.'] : [NO[0], 'תמרור "תן זכות קדימה" הוא תמיד לבן במסגרת אדומה.'];
        if (c === 'orange') return ['אתר עבודה (תמרור זמני)', 'רקע כתום-צהוב = תמרור זמני. באתר עבודה נוסעים לפי הכתום – הוא גובר על הסימון והתמרור הקבוע.'];
        if (s === 'tri') return c === 'red' ? ['אזהרה (1xx)', 'משהו לפניך מסוכן. אין איסור – יש הוראה לחשוב ולהאט.'] : NO;
        if (s === 'circ' && c === 'red') return ['איסור / הגבלה (4xx)', 'מסגרת אדומה = "אסור" או "מוגבל". הסמל אומר מה אסור. קו אלכסוני = סוף הגבלה.'];
        if (s === 'circ' && c === 'blue') return ['הוריה – חובה (2xx)', 'כחול עגול = "עשה". חץ = חובה לנסוע בכיוון הזה.'];
        if (s === 'rect') return ['מודיעין והדרכה (6xx)', 'מלבן = מידע. ובשלטי הכוונה: כחול = דרך מהירה, אדום = ראשית, ירוק = אזורית, שחור = מקומית.'];
        return NO;
      };
      el.innerHTML = `${howto('בחר צורה ואז צבע. כל שילוב מקבל את המשמעות שלו – או "לא קיים".', 'התמרור משתנה לפי הבחירה; ההסבר מימין.')}${seg('sh', Object.entries(SH).map(([k, v]) => [k, v.n]), 'circ', 'צורה')}${seg('col', Object.entries(COL).map(([k, v]) => [k, v]), 'red', 'צבע')}
        <div class="sign-box"><svg viewBox="0 0 120 120" width="120" height="120" id="svg" role="img"></svg><div id="out" class="out" aria-live="polite"></div></div>`;
      const draw = () => {
        const s = segVal(el, 'sh'), c = segVal(el, 'col');
        const [t, d] = meaning(s, c);
        paint(el, `${SH[s].n} ${COL[c]}: ${t}`, SH[s].svg(c));
        el.querySelector('#out').innerHTML = `<h4>${t}</h4><p>${d}</p>`;
      };
      wire(el, ['sh', 'col'], draw); draw();
    } },
  // ---------------------------------------------------------------- 9
  slope: {
    icon: '', title: 'חנייה בשיפוע – לאן לסובב?',
    lesson: 'השאלה היחידה: אם הבלם נכשל והרכב מתחיל לזוז – האם הגלגל ייעצר באבן השפה?',
    render(el) {
      el.innerHTML = `${howto('בחר ירידה או עלייה, ואז בחר לאן לסובב את הגלגלים.', 'למעלה – מבט צד על השיפוע. למטה – מבט-על: אבן השפה, הגלגלים הקדמיים בכיוון שבחרת, והחץ מראה לאן הרכב יתגלגל אם הבלם ייכשל.')}
        ${seg('dir', [['down', 'חנייה בירידה'], ['up', 'חנייה בעלייה']], 'down', 'כיוון השיפוע')}
        <p>לאן תפנה את הגלגלים הקדמיים?</p>${seg('ans', [['curb', 'לכיוון המדרכה'], ['road', 'לכיוון הכביש'], ['straight', 'ישר']], '', 'כיוון הגלגלים')}
        ${svgTag('0 0 300 230')}<div class="out" id="out" aria-live="polite"></div>`;
      const draw = () => {
        const d = segVal(el, 'dir'), a = segVal(el, 'ans');
        const right = d === 'down' ? 'curb' : 'road';
        const tilt = d === 'down' ? 12 : -12;
        // מבט-על: הרכב פונה ימינה (+x), המדרכה מימין לרכב = למטה במסך. גלגל קדמי: ימינה = לכיוון המדרכה.
        const wd = a === 'curb' ? 25 : a === 'road' ? -25 : 0, roll = d === 'down' ? 1 : -1; // התגלגלות: בירידה קדימה, בעלייה אחורה
        const wheel = (x, y) => `<g transform="translate(${x} ${y}) rotate(${wd})"><rect x="-8" y="-3" width="16" height="6" rx="2" fill="#0F1318"/></g>`;
        // לאן ינוע הגלגל הקדמי כשהרכב מתגלגל: קדימה – בכיוון הגלגלים; אחורה – הפוך (החלק האחורי של הגלגל זז לצד ההפוך)
        const ang = wd + (roll > 0 ? 0 : 180), rad = ang * Math.PI / 180;
        const fx = 186, fy = 203, ex = fx + 34 * Math.cos(rad), ey = fy + 34 * Math.sin(rad);
        paint(el, `${d === 'down' ? 'ירידה' : 'עלייה'}; ${a ? `גלגלים ${a === 'curb' ? 'לכיוון המדרכה' : a === 'road' ? 'לכיוון הכביש' : 'ישר'}` : 'עוד לא נבחר כיוון'}`, `<g transform="rotate(${tilt} 150 90)"><rect x="-20" y="96" width="340" height="20" fill="var(--card2)"/><rect x="-20" y="90" width="340" height="6" fill="var(--mute)"/>
          ${at(150, 96, 0, carSide({ len: 120, color: YOU }))}
          <text x="196" y="44" font-size="12" fill="var(--mute)" text-anchor="middle">חזית</text></g>
          <text x="150" y="16" font-size="12" fill="var(--mute)" text-anchor="middle">${d === 'down' ? 'מבט צד: החזית פונה למטה במדרון' : 'מבט צד: החזית פונה למעלה במדרון'}</text>
          <rect x="0" y="150" width="300" height="56" fill="var(--asphalt)"/><rect x="0" y="206" width="300" height="24" fill="#A3ADB9"/><rect x="0" y="204" width="300" height="4" fill="#E2E7EC"/>
          ${at(150, 184, 0, car({ len: 120, w: 46, color: YOU, mirrors: false }))}
          ${a ? wheel(fx, 203) + wheel(fx, 165) : ''}
          ${a ? `<line x1="${fx}" y1="${fy}" x2="${ex}" y2="${ey}" stroke="#F2B705" stroke-width="3"/><circle cx="${ex}" cy="${ey}" r="4" fill="#F2B705"/>` : ''}
          <text x="150" y="226" font-size="11" text-anchor="middle" fill="#15202C">מבט-על · אבן השפה והמדרכה</text>`);
        el.querySelector('#out').innerHTML = !a ? '' : a === right
          ? `<p class="good">נכון. ${d === 'down' ? 'הרכב יידרדר קדימה – הגלגל הקדמי יתקע באבן השפה. ובנוסף: בלם יד + הילוך אחורי.' : 'הרכב יידרדר אחורה – החלק האחורי של הגלגל הקדמי יישען על אבן השפה. ובנוסף: בלם יד + הילוך ראשון.'}</p>`
          : `<p class="badt">${a === 'straight' ? 'גלגלים ישרים לא עוצרים כלום – הרכב יתגלגל לאורך הכביש.' : `אם הרכב יזוז ${d === 'down' ? 'קדימה' : 'אחורה'} – הגלגלים "יובילו" אותו ${a === 'road' ? 'אל תוך הכביש' : 'הרחק מהשפה, ולא ייתקעו בה'}.`} דמיין את הרכב מתחיל לזוז: לאן הגלגל צריך לפגוע?</p>`;
      };
      wire(el, ['dir', 'ans'], draw); draw();
    } },
  // ---------------------------------------------------------------- 10
  lean: {
    icon: '', title: 'אופנוע: זווית הטיה ובלימה',
    lesson: 'tanθ = v²/(g·r). פי 2 מהירות = פי 4 "דרישה" להטיה. בבלימה רוב המשקל עובר קדימה – ולכן הבלם הקדמי הוא העיקרי.',
    render(el) {
      el.innerHTML = `${howto('הזז מהירות ורדיוס, ובחר כביש יבש או רטוב.', 'מבט מאחור על האופנוע. הזווית המצוירת = ההטיה שהעיקול דורש (tanθ = v²/(g·r)). הקו המקווקו האדום = ההטיה המקסימלית שהאחיזה מאפשרת (tanθ = μ).')}
        ${slider('v', 'מהירות', 10, 120, 5, 60, 'קמ"ש')}${slider('r', 'רדיוס העיקול', 15, 300, 5, 60, 'מ\'')}${seg('road', [['dry', 'יבש'], ['wet', 'רטוב']], 'dry', 'מצב הכביש')}
        ${svgTag('0 0 300 160')}<div class="out" id="out" aria-live="polite"></div>`;
      const draw = () => {
        const v = num(el, 'v') / 3.6, r = num(el, 'r'), mu = segVal(el, 'road') === 'dry' ? 0.9 : 0.5;
        const th = Math.atan(v * v / (g * r)) * 180 / Math.PI, thMax = Math.atan(mu) * 180 / Math.PI, slip = th > thMax;
        const mx = 150 + 95 * Math.sin(thMax * Math.PI / 180), my = 140 - 95 * Math.cos(thMax * Math.PI / 180);
        paint(el, `הטיה נדרשת ${f0(th)} מעלות, מקסימום אחיזה ${f0(thMax)} מעלות`, `<line x1="20" y1="140" x2="280" y2="140" stroke="var(--line)" stroke-width="3"/>
          <line x1="150" y1="140" x2="${mx}" y2="${my}" stroke="var(--bad)" stroke-width="2" stroke-dasharray="5 4"/>
          <g transform="rotate(${Math.min(th, 75)} 150 140)"><line x1="150" y1="140" x2="150" y2="52" stroke="${slip ? 'var(--bad)' : 'var(--acc)'}" stroke-width="10" stroke-linecap="round"/><circle cx="150" cy="44" r="12" fill="var(--fg)"/></g>
          <path d="M150 140 L150 72" stroke="var(--mute)" stroke-dasharray="4 4"/>
          <text x="150" y="20" font-size="13" fill="var(--fg)" text-anchor="middle">הטיה ${f0(th)}° · מקסימום אחיזה ≈ ${f0(thMax)}°</text>
          <text x="150" y="156" font-size="11" fill="var(--mute)" text-anchor="middle">מבט מאחור · תאוצה צידית ${f2(v * v / (g * r))}g</text>`);
        el.querySelector('#out').innerHTML = `<p class="${slip ? 'badt' : th > thMax * 0.75 ? 'warnt' : 'good'}">${slip ? 'ההטיה הנדרשת עוברת את האחיזה – הצמיג מחליק. הפתרון היחיד: מהירות נמוכה יותר לפני העיקול.' : th > thMax * 0.75 ? 'קרוב לגבול. אין אחיזה פנויה לבלימה או לחול על הכביש.' : 'נשארת אחיזה פנויה לתיקונים ולבלימה.'}</p>
          <p class="hint">בלימה בתוך הטיה "גונבת" אחיזה מהפנייה. בולמים לפני – בשני הבלמים – ואז נכנסים.</p>`;
      };
      wire(el, ['v', 'r', 'road'], draw); draw();
    } },
  // ---------------------------------------------------------------- 11
  intersection: {
    icon: '', title: 'סדר מעבר בצומת לא מתומרר',
    lesson: 'כלל אחד: נותנים זכות קדימה לבא מימין; הפונה שמאלה נותן גם לבא ממול. מפעילים אותו שוב ושוב עד שכולם עברו.',
    render(el) {
      // רכבים מזוהים בצבע + אות (לא רק בצבע – נגישות לעיוורי צבעים)
      const CAR = { b: ['#0A58B5', 'כ', 'הכחול'], r: ['#C8203A', 'א', 'האדום'], g: ['#0B7F55', 'י', 'הירוק'], y: ['#E0A800', 'צ', 'הצהוב'] };
      const SC = [
        { cars: [['S', 'straight', 'b'], ['W', 'straight', 'r']], order: ['b', 'r'], why: 'מבחינת האדום (ממערב), הכחול בא מימין (מדרום). לכן הכחול עובר ראשון.' },
        { cars: [['S', 'left', 'b'], ['N', 'straight', 'g']], order: ['g', 'b'], why: 'הכחול פונה שמאלה וחוצה את נתיב הירוק שבא ממולו. הפונה שמאלה נותן זכות קדימה לנגדי.' },
        { cars: [['S', 'left', 'b'], ['E', 'straight', 'y'], ['N', 'straight', 'g']], order: ['g', 'y', 'b'], why: 'הירוק (מצפון): אין אף אחד מימינו, עובר ראשון. הצהוב (ממזרח): הירוק מימינו, לכן שני. הכחול פונה שמאלה: הצהוב מימינו והירוק ממולו, לכן אחרון.' },
      ];
      let i = 0, picked = [];
      el.innerHTML = `${howto('הקש על הרכבים לפי הסדר שבו הם עוברים בצומת (אפשר גם Tab ו-Enter).', 'מבט-על, תנועה בצד ימין. כל רכב מסומן בצבע ובאות; החץ הלבן = לאן הוא נוסע (ישר / שמאלה / ימינה).')}<p>לחץ על הרכבים לפי הסדר שבו הם עוברים.</p><svg viewBox="0 0 240 240" class="viz sq" id="svg" role="group" aria-label="צומת לא מתומרר"></svg><div class="out" id="out" aria-live="polite"></div><button type="button" class="btn sm ghost" id="nx">תרחיש הבא</button>`;
      // [x, y, כיוון: 0 = נוסע צפונה/למעלה]. כל רכב בנתיב הימני שלו
      const POS = { S: [140, 205, 0], N: [100, 35, 180], E: [205, 100, 270], W: [35, 140, 90] };
      const ARROW = { straight: '↑', left: '↰', right: '↱' };
      const draw = () => {
        const sc = SC[i];
        // מבט-על: תנועה בצד ימין. כל רכב מצויר פונה לכיוון נסיעתו; החץ הלבן מראה את הכוונה שלו (ישר/שמאלה/ימינה).
        const PATH = { straight: 'M20 0 L50 0', left: 'M20 0 Q44 0 44 -24', right: 'M20 0 Q36 0 36 16' };
        const HEAD = { straight: '50,0 43,-5 43,5', left: '44,-30 39,-22 49,-22', right: '36,22 31,14 41,14' };
        el.querySelector('#svg').innerHTML = `<rect width="240" height="240" fill="#A3ADB9"/><rect x="80" y="0" width="80" height="240" fill="var(--asphalt)"/><rect x="0" y="80" width="240" height="80" fill="var(--asphalt)"/>
          <line x1="120" y1="0" x2="120" y2="80" stroke="#F4F6F8" stroke-width="1.5" stroke-dasharray="8 6"/><line x1="120" y1="160" x2="120" y2="240" stroke="#F4F6F8" stroke-width="1.5" stroke-dasharray="8 6"/>
          <line x1="0" y1="120" x2="80" y2="120" stroke="#F4F6F8" stroke-width="1.5" stroke-dasharray="8 6"/><line x1="160" y1="120" x2="240" y2="120" stroke="#F4F6F8" stroke-width="1.5" stroke-dasharray="8 6"/>
          ${sc.cars.map(([p, dir, c]) => { const [x, y, r] = POS[p], on = picked.includes(c); return `<g class="car" data-c="${c}" style="cursor:pointer" role="button" tabindex="0" aria-pressed="${on}" aria-label="הרכב ${CAR[c][2]} (${CAR[c][1]}), מ${{ S: 'דרום', N: 'צפון', E: 'מזרח', W: 'מערב' }[p]}, ${{ straight: 'נוסע ישר', left: 'פונה שמאלה', right: 'פונה ימינה' }[dir]}"><g transform="translate(${x} ${y}) rotate(${r - 90})">
            <rect x="-24" y="-16" width="48" height="32" fill="transparent"/>
            ${car({ len: 36, w: 16, color: CAR[c][0], lights: { indL: dir === 'left', indR: dir === 'right' } })}
            <path d="${PATH[dir]}" fill="none" stroke="#15202C" stroke-width="5" stroke-linecap="round" opacity=".5"/><path d="${PATH[dir]}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><polygon points="${HEAD[dir]}" fill="#fff" stroke="#15202C" stroke-width=".8"/>
            <g transform="rotate(${90 - r})"><circle r="8.5" fill="#fff" stroke="${on ? '#15202C' : CAR[c][0]}" stroke-width="${on ? 3 : 1.5}"/><text y="4.5" font-size="12" font-weight="800" text-anchor="middle" fill="#15202C">${CAR[c][1]}</text></g></g></g>`; }).join('')}`;
        el.querySelectorAll('.car').forEach(gc => { const pick = () => { const c = gc.dataset.c; if (picked.includes(c)) return; picked.push(c); check(); draw(); el.querySelector(`.car[data-c="${c}"]`)?.focus(); }; gc.onclick = pick; gc.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }; });
      };
      const check = () => {
        const sc = SC[i]; const ok = picked.every((c, k) => c === sc.order[k]);
        if (!ok) { el.querySelector('#out').innerHTML = `<p class="badt">לא בסדר הזה. שאל את כל רכב: "מי מימיני? האם אני פונה שמאלה מול מישהו?"</p><p>${sc.why}</p>`; picked = []; return; }
        if (picked.length === sc.cars.length) el.querySelector('#out').innerHTML = `<p class="good">נכון.</p><p>${sc.why}</p>`;
      };
      el.querySelector('#nx').onclick = () => { i = (i + 1) % SC.length; picked = []; el.querySelector('#out').innerHTML = ''; draw(); };
      draw();
    } },
// ---------------------------------------------------------------- 12
  ladder: {
    icon: '', title: 'סולם המשקלים – מה חל על הרכב שלך?',
    lesson: 'הזז את המשקל הכולל המותר וראה אילו חוקים "נדלקים". כל שאלת משקל במבחן היא: "באיזו מדרגה אני?". ה"למה" ליד כל חוק הוא הסבר של האפליקציה להבנה – לא נימוק רשמי.',
    render(el) {
      const R = [
        [3500, '>', 'דרגה C1 ולא B', 'B עד 3,500 – מעליו "רכב כבד" שדורש הכשרה אחרת.', '1345'],
        [3500, '>', 'אסור לעקוף רכב עוקף', 'רכב ארוך בעקיפה כפולה = זמן ארוך בנתיב הנגדי.', '1447'],
        [3500, '>', 'מגן תת-רכבי מאחור (משא, גרור, עבודה)', 'מונע ממכונית להחליק מתחת למשאית בתאונה מאחור.', '1367'],
        [3500, '>', 'עד 6 נוסעים (בלי מרכב נוסעים), מלבד לצד הנהג', 'ארגז מטען לא מגן על בני אדם.', '1431'],
        [3500, '>', 'עמידה בלילה בדרך לא עירונית: משולש תמיד + פנס נייד או מצוקה', 'רכב גדול עומד = מכשול שמזוהה מאוחר.', '1435'],
        [3500, '>', 'חומ"ס: חנייה רק מעל 400 מ\' ממגורים/ציבור', 'דליפה פוגעת בסביבה כולה.', '757'],
        [3500, '>', 'גובה מטען עד 3.5 מ\' (3,501–8,000)', 'גשרים וכבלים; מרכז כובד.', '1527'],
        [4000, '>', 'תמרור איסור עקיפה לרכב מסחרי מעל 4,000 ק"ג (מותר לעקוף אופנוע)', 'קטעים שבהם עקיפה של רכב ארוך מסוכנת.', '499'],
        [5000, '>', 'שתי נעלי ביטחון (חוץ מאוטובוס)', 'בשיפוע, בלם חנייה לבד עלול לא להחזיק מסה גדולה.', '1362'],
        [6000, '>', 'שעות נהיגה ומנוחה: 7 שעות מנוחה לפני עבודה, 25 שעות רצופות בכל 8 ימים, 52 ימי מנוחה בשנה', 'נהג מקצועי = עייפות מצטברת.', '1320'],
        [7500, '>', 'שתי לוחיות מחזירות אור מאחור', 'מזהים מרחוק בלילה שזה רכב ארוך ואיטי.', '1353'],
        [8000, '>=', 'בלמנוע חובה (דיזל)', 'אנרגיית בלימה ∝ מסה – צריך בלם שלא מתחמם.', '1524'],
        [8000, '>=', 'גובה מטען עד 4 מ\' (8,000–15,000)', 'מדרגה שנייה של גובה.', '1315'],
        [8000, '>=', 'בגרור/נתמך: בלם עצמאי', 'גרור שאיבד אוויר או התנתק – נבלם לבד.', '1373'],
        [10000, '>', 'צומת רב-נתיבי: רק מהנתיב הימני (אלא אם תמרור 613)', 'רכב כבד לא חוסם נתיבים ולא מסתיר רוכבים בפנייה.', '1448'],
        [10000, '>=', 'רישיון מוביל לשירותי הובלה', 'פיקוח על מובילים מקצועיים.', '1455'],
        [10000, '>', 'היתר גרירה; בדיקת חורף מ-1 בנובמבר; איסור חניית לילה באזור מתומרר', 'השפעה גדולה על תשתית ותנועה.', '1359'],
        [12000, '>', 'דרגה C; 50 קמ"ש בעיר ו-80 בכל דרך אחרת', 'אנרגיה קינטית ½mv² – תקרת מהירות נמוכה יותר.', '1346'],
      ];
      el.innerHTML = `${howto('הזז את המשקל הכולל המותר. החוקים שחלים על המשקל הזה מודגשים בירוק; השאר מעומעמים.', 'הפס העליון = המדרגות. מדרגה כחולה = עברת אותה.')}${slider('w', 'משקל כולל מותר', 3000, 20000, 250, 12000, 'ק"ג')}
        <div class="lad" id="bar"></div><div id="list"></div>`;
      const draw = () => {
        const w = num(el, 'w');
        syncSlider(el, el.querySelector('#w'));
        const on = r => r[1] === '>' ? w > r[0] : w >= r[0];
        const steps = [...new Set(R.map(r => r[0]))];
        el.querySelector('#bar').innerHTML = steps.map(t => `<span class="${w > t || (w >= t && R.some(r => r[0] === t && r[1] === '>=')) ? 'on' : ''}">${(t / 1000).toLocaleString('he-IL')}</span>`).join('');
        el.querySelector('#list').innerHTML = steps.map(t => `<div class="lad-step"><h4>${R.find(r => r[0] === t)[1] === '>=' ? `${t.toLocaleString('he-IL')} ק"ג ומעלה` : `מעל ${t.toLocaleString('he-IL')} ק"ג`}</h4>${R.filter(r => r[0] === t).map(r => `<div class="lad-row ${on(r) ? 'on' : 'off'}"><b>${r[2]}</b><small>למה: ${r[3]} · שאלה ${r[4]} במאגר</small></div>`).join('')}</div>`).join('');
      };
      el.querySelector('#w').addEventListener('input', draw); draw();
    } },
};

export const SIM_ORDER = { all: ['stopping', 'following', 'intersection', 'signs', 'slope', 'blindspot'], truck: ['ladder', 'stopping', 'offtrack', 'blindspot', 'descent', 'rollover', 'hours', 'following', 'intersection', 'signs', 'slope'],
  bus: ['ladder', 'stopping', 'offtrack', 'blindspot', 'descent', 'rollover', 'hours', 'following', 'intersection', 'signs', 'slope'],
  moto: ['lean', 'stopping', 'blindspot', 'following', 'intersection', 'signs', 'slope'], ebike: ['stopping', 'blindspot', 'intersection', 'signs'],
  car: ['stopping', 'following', 'intersection', 'blindspot', 'slope', 'signs', 'rollover'], tractor: ['stopping', 'rollover', 'descent', 'blindspot', 'intersection', 'signs', 'slope'] };
