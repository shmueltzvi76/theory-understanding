import { icAt } from './icons.js';
import { car, truck, bus, moto, cyclist, at, axles, truckRear, carSide } from './vehicles.js';
// סימולטורים אינטראקטיביים – "להרגיש" את הפיזיקה שמאחורי הכלל.
// כל המספרים הם המחשה פיזיקלית מקורבת; התשובה המחייבת במבחן – מהמאגר הרשמי.
const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const slider = (id, label, min, max, step, val, unit) =>
  `<label class="sl"><span>${label}: <b id="${id}-v">${val}</b> ${unit}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const seg = (id, opts, val) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v == val ? 'on' : ''}">${l}</button>`).join('')}</div>`;
function wire(root, ids, fn) {
  ids.forEach(id => {
    const el = root.querySelector('#' + id);
    if (el.classList.contains('seg')) el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fn(); });
    else el.addEventListener('input', () => { const v = root.querySelector('#' + id + '-v'); if (v) v.textContent = el.value; fn(); });
  });
}
const segVal = (root, id) => root.querySelector('#' + id + ' .on')?.dataset.v;
const num = (root, id) => +root.querySelector('#' + id).value;
const f1 = x => (Math.round(x * 10) / 10).toLocaleString('he-IL');
const f0 = x => Math.round(x).toLocaleString('he-IL');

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
      el.innerHTML = `${seg('veh', Object.entries(VEH).map(([k, v]) => [k, v.name]), v0)}
        ${seg('road', Object.entries(ROAD).map(([k, v]) => [k, v[1]]), 'dry')}
        ${slider('spd', 'מהירות', 10, 120, 5, 80, 'קמ"ש')}
        ${slider('rt', 'זמן תגובה', 0.5, 2.5, 0.25, 1, 'שנ\'')}
        <svg viewBox="0 0 400 120" class="viz" id="svg"></svg><div class="out" id="out"></div>`;
      const draw = () => {
        const V = VEH[segVal(el, 'veh')], mu = ROAD[segVal(el, 'road')][0] * V.mu, kmh = num(el, 'spd'), t = num(el, 'rt');
        const v = kmh / 3.6, dr = v * (t + V.lag), db = v * v / (2 * mu * 9.81), tot = dr + db;
        const ke = 0.5 * V.m * v * v / 1e6, keCar = 0.5 * 1500 * (50 / 3.6) ** 2 / 1e6;
        const sc = 380 / Math.max(160, tot * 1.05);
        el.querySelector('#svg').innerHTML = `
          <line x1="10" y1="80" x2="395" y2="80" stroke="var(--line)" stroke-width="2"/>
          <text x="12" y="14" font-size="9" fill="var(--mute)" text-anchor="end">כיוון נסיעה →</text><rect x="10" y="50" width="${dr * sc}" height="26" fill="var(--warn)" rx="4"/>
          <rect x="${10 + dr * sc}" y="50" width="${db * sc}" height="26" fill="var(--bad)" rx="4"/>
          ${(() => { const k = segVal(el, 'veh'), Lp = VLEN[k], xf = Math.min(392, 10 + tot * sc); return at(xf - Lp / 2, 34, 0, drawV(k, Lp, { lights: { brake: true } })); })()}
          <line x1="${Math.min(392, 10 + tot * sc)}" y1="20" x2="${Math.min(392, 10 + tot * sc)}" y2="80" stroke="var(--ink)" stroke-dasharray="3 3"/>
          ${[0, 25, 50, 75, 100, 150, 200, 250, 300].filter(x => x * sc < 385).map(x => `<text x="${10 + x * sc}" y="98" font-size="9" fill="var(--mute)" text-anchor="middle">${x}</text>`).join('')}
          <text x="200" y="116" font-size="9" fill="var(--mute)" text-anchor="middle">מטרים</text>`;
        el.querySelector('#out').innerHTML = `
          <div class="kpis"><div><b style="color:var(--amber-ink)">${f0(dr)} מ'</b><small>תגובה${V.lag ? ' + השהיית אוויר' : ''}</small></div>
          <div><b style="color:var(--bad)">${f0(db)} מ'</b><small>בלימה</small></div><div><b>${f0(tot)} מ'</b><small>סה"כ</small></div></div>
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
      el.innerHTML = `${slider('spd', 'מהירות', 20, 120, 5, 90, 'קמ"ש')}${slider('gap', 'רווח', 0.5, 5, 0.5, 2, 'שנ\'')}
        ${seg('veh', [['car', 'רכב פרטי'], ['truck', 'משאית']], 'car')}
        <svg viewBox="0 0 400 104" class="viz" id="svg"></svg><div class="out" id="out"></div>`;
      const draw = () => {
        const kmh = num(el, 'spd'), g = num(el, 'gap'), V = VEH[segVal(el, 'veh')], v = kmh / 3.6;
        const gapM = v * g, need = v * (1 + V.lag) + v * v / (2 * 0.7 * V.mu * 9.81) - v * v / (2 * 0.7 * 9.81); // אם הרכב שלפניך בולם במלוא הכוח
        const ok = gapM >= need;
        const sc = Math.min(4, 290 / Math.max(gapM + 10, 60));
        const k = segVal(el, 'veh'), Le = VLEN[k], rear = 362, front = rear - gapM * sc;
        // כותרות בגודל 15 ב-viewBox ברוחב 400 ≈ 12–13px בפועל במסך טלפון
        el.querySelector('#svg').innerHTML = `<text x="6" y="17" font-size="15" font-weight="700" fill="var(--mute)" text-anchor="end">כיוון נסיעה → (הרכבים לא בקנה מידה)</text>
          <rect x="0" y="26" width="400" height="40" fill="var(--asphalt)"/><line x1="0" y1="28" x2="400" y2="28" stroke="#F4F6F8" stroke-width="1.5"/><line x1="0" y1="64" x2="400" y2="64" stroke="#F4F6F8" stroke-width="1.5"/>
          ${at(rear + 17, 46, 0, car({ len: 34, w: 14, color: '#5B6879', lights: { brake: true } }))}
          ${at(front - Le / 2, 46, 0, drawV(k, Le))}
          <line x1="${front}" y1="73" x2="${rear}" y2="73" stroke="${ok ? 'var(--ok)' : 'var(--bad)'}" stroke-width="4"/>
          <text x="${(front + rear) / 2}" y="97" font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)">${f0(gapM)} מ'</text>`;
        el.querySelector('#out').innerHTML = `<p>${g} שניות ב-${kmh} קמ"ש = <b>${f0(gapM)} מטר</b>.</p>
          <p class="${ok ? 'good' : 'badt'}">${ok ? 'אם הרכב שלפניך בולם בחירום – יש לך מספיק זמן ומרחק.' : `אם הרכב שלפניך בולם בחירום – חסרים לך כ-${f0(need - gapM)} מ'. ${V.lag ? 'למשאית יש השהיית בלם אוויר ובלימה ארוכה יותר – לכן 3–4 שניות לפחות.' : 'הגדל רווח.'}`}</p>`;
      };
      wire(el, ['spd', 'gap', 'veh'], draw); draw();
    } },
  // ---------------------------------------------------------------- 3
  offtrack: {
    icon: '', title: 'גלגלים אחוריים חותכים',
    lesson: 'בפנייה הגלגלים האחוריים נעים במעגל קטן יותר. ככל שבסיס הגלגלים ארוך – החיתוך פנימה גדול, בדיוק לאזור המדרכה והרוכבים.',
    render(el) {
      el.innerHTML = `${slider('L', 'בסיס גלגלים', 2.5, 12, 0.5, 6, 'מ\'')}${slider('R', 'רדיוס הגלגל הקדמי', 7, 20, 0.5, 10, 'מ\'')}
        <svg viewBox="-10 -10 230 230" class="viz sq" id="svg"></svg><div class="out" id="out"></div>`;
      const draw = () => {
        const L = num(el, 'L'), R = num(el, 'R'), Rr = Math.sqrt(Math.max(0, R * R - L * L)), cut = R - Rr;
        const s = 200 / 22, cx = 0, cy = 0; // מרכז הסיבוב בפינה
        const arc = (r, col, w, dash) => `<path d="M ${cx + r * s} ${cy} A ${r * s} ${r * s} 0 0 1 ${cx} ${cy + r * s}" fill="none" stroke="${col}" stroke-width="${w}" ${dash ? 'stroke-dasharray="6 4"' : ''}/>`;
        el.querySelector('#svg').innerHTML = `
          <rect x="-10" y="-10" width="230" height="230" fill="var(--asphalt)"/>
          <rect x="-10" y="-10" width="${6.5 * s + 10}" height="${6.5 * s + 10}" fill="#A3ADB9"/><path d="M${6.5 * s} -10 V${6.5 * s} H-10" fill="none" stroke="#E2E7EC" stroke-width="3"/>
          <text x="${1.8 * s}" y="${1.4 * s}" font-size="10" fill="#3A4757" text-anchor="middle">מדרכה</text>
          ${(() => { // המשאית עצמה באמצע הפנייה (ימינה): סרן אחורי על הקשת האדומה, סרן קדמי על הכחולה
            const ph = Math.PI / 4, len = L / .59 * s, dx = -Math.sin(ph), dy = Math.cos(ph), ax = Rr * s * Math.cos(ph), ay = Rr * s * Math.sin(ph), off = -axles('truck', len).rear;
            return at(ax + off * dx, ay + off * dy, 135, truck({ len, w: 2.5 * s, color: YOU, cargoColor: '#DCE6F3', lights: { indR: true } }), 'opacity=".85"'); })()}
          ${arc(R, '#5AA4FF', 3)}${arc(Rr, '#FF5C73', 3, true)}
          <circle cx="${R * s}" cy="0" r="3" fill="#5AA4FF"/><circle cx="${Rr * s}" cy="0" r="3" fill="#FF5C73"/>
          <text x="${R * s + 6}" y="4" font-size="9" fill="#9CC8FF" text-anchor="end">קדמי</text>
          <text x="${Rr * s - 6}" y="4" font-size="9" fill="#FF9AA8" text-anchor="start">אחורי</text>
          ${at(3.9 * s, 3.9 * s, 90, cyclist({ len: 17, w: 6.5, color: '#C8203A' }))}`;
        const hit = Rr < 6.5 * 1.05;
        el.querySelector('#out').innerHTML = `<p>חיתוך פנימה: <b>${f1(cut)} מ'</b> (רדיוס אחורי ${f1(Rr)} מ').</p>
          <p class="${hit ? 'badt' : 'good'}">${hit ? 'הגלגלים האחוריים נכנסים לאזור המדרכה/הרוכב. פתרון: להיכנס עמוק יותר לצומת לפני שמסובבים, ולהשאיר את הירכתיים צמודות לשפה כדי שאיש לא ייכנס מימין.' : 'הגלגלים האחוריים נשארים בכביש. עדיין – מראה ימנית לאורך כל הפנייה.'}</p>
          <p class="hint">רכב פרטי (≈2.7 מ'): חיתוך קטן. משאית (6–8 מ'): חיתוך של מטרים.</p>`;
      };
      wire(el, ['L', 'R'], draw); draw();
    } },
  // ---------------------------------------------------------------- 4
  blindspot: {
    icon: '', title: 'שטחים מתים',
    lesson: 'כל רכב "עיוור" באזורים מסוימים. ברכב כבד – צד ימין, מאחור ומיד מלפנים. אם אינך רואה את המראות שלו – הוא לא רואה אותך.',
    render(el, g) {
      el.innerHTML = `${seg('veh', [['car', 'רכב פרטי'], ['truck', 'משאית'], ['bus', 'אוטובוס'], ['moto', 'אופנוע']], g === 'truck' || g === 'bus' ? g : g === 'moto' ? 'moto' : 'truck')}
        <svg viewBox="0 0 300 300" class="viz sq" id="svg"></svg><div class="out" id="out"></div><p class="hint">לחץ על אזור בכביש כדי לבדוק אם הנהג רואה אותך שם.</p>`;
      const Z = {
        car:   { w: 22, l: 46, zones: [[-44, -10, 22, 34], [44, -10, 22, 34]], note: 'שטח מת קטן יחסית בצדדים-מאחור – לכן מסתכלים מעבר לכתף לפני החלפת נתיב.' },
        truck: { w: 30, l: 130, zones: [[0, 112, 56, 94], [40, -10, 36, 120], [0, -82, 30, 22], [-38, 10, 22, 50]], note: 'לפי המאגר הרשמי (שאלה 1516): השטח המת הגדול ביותר ברכב משא הוא בחלקו האחורי. בנוסף: צד ימין לכל האורך, ומיד לפני הקבינה (נהג גבוה – לא רואה מתחת לחלון).' },
        bus:   { w: 30, l: 120, zones: [[40, -30, 36, 130], [0, 86, 30, 60], [0, -76, 30, 18], [-38, 10, 22, 44]], note: 'דומה למשאית: צד ימין, אחור, וחזית נמוכה. הולכי רגל שיורדים מהאוטובוס מוסתרים על ידו.' },
        moto:  { w: 10, l: 28, zones: [[-20, 4, 14, 20], [20, 4, 14, 20]], note: 'לרוכב יש שטח מת קטן – אבל הוא עצמו נבלע בשטחים המתים של אחרים. מיקום נכון בנתיב = להיות במראה שלהם.' },
      };
      const draw = (px, py) => {
        const k = segVal(el, 'veh'), z = Z[k], cx = 150, cy = 150;
        const zs = z.zones.map(([x, y, w, h]) => [cx + x - w / 2, cy + y - h / 2, w, h]);
        let hitTxt = '';
        if (px != null) { const inside = zs.some(([x, y, w, h]) => px >= x && px <= x + w && py >= y && py <= y + h); hitTxt = inside ? '<p class="badt">שם הנהג לא רואה אותך – לא נשארים שם.</p>' : '<p class="good">באזור הזה סביר שהנהג רואה אותך (במראה או ישירות).</p>'; }
        el.querySelector('#svg').innerHTML = `<rect width="300" height="300" fill="var(--asphalt)"/>
          ${[100, 200].map(x => `<line x1="${x}" y1="0" x2="${x}" y2="300" stroke="#F4F6F8" stroke-width="2" stroke-dasharray="16 12"/>`).join('')}
          ${zs.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FF4D63" opacity=".38" rx="6" stroke="#FF4D63" stroke-width="1" stroke-opacity=".8"/>`).join('')}
          ${at(cx, cy, -90, drawV(k, z.l, { w: z.w }))}
          <text x="292" y="20" font-size="13" font-weight="700" text-anchor="start" fill="#E2E7EC">▲ כיוון נסיעה</text>
          ${px != null ? `<circle cx="${px}" cy="${py}" r="7" fill="var(--warn)" stroke="var(--fg)"/>` : ''}`;
        el.querySelector('#out').innerHTML = `<p>${z.note}</p>${hitTxt}`;
      };
      el.querySelector('#svg').addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); draw((e.clientX - r.left) * 300 / r.width, (e.clientY - r.top) * 300 / r.height); });
      wire(el, ['veh'], () => draw()); draw();
    } },
  // ---------------------------------------------------------------- 5
  rollover: {
    icon: '', title: 'עיקול, מרכז כובד והתהפכות',
    lesson: 'הרכב מתהפך כשהתאוצה הצידית (v²/r) עוברת את הסף ≈ רוחב/(2·גובה מרכז כובד). מטען גבוה מוריד את הסף – ולכן מאטים לפני העיקול.',
    render(el) {
      el.innerHTML = `${slider('h', 'גובה מרכז הכובד', 0.5, 2.6, 0.1, 1.8, 'מ\'')}${slider('r', 'רדיוס העיקול', 20, 300, 10, 80, 'מ\'')}${slider('v', 'מהירות', 10, 110, 5, 60, 'קמ"ש')}
        <svg viewBox="0 0 300 170" class="viz" id="svg"></svg><div class="out" id="out"></div>`;
      const T = 1.9;
      const draw = () => {
        const h = num(el, 'h'), r = num(el, 'r'), kmh = num(el, 'v'), v = kmh / 3.6;
        const thr = T / (2 * h), lat = v * v / (r * 9.81), vmax = Math.sqrt(thr * 9.81 * r) * 3.6;
        const ratio = Math.min(1.3, lat / thr), ang = Math.min(1, ratio) * 22;
        const roll = ratio >= 1;
        el.querySelector('#svg').innerHTML = `<line x1="20" y1="150" x2="280" y2="150" stroke="var(--line)" stroke-width="3"/>
          <g transform="rotate(${roll ? 35 : ang * ratio * 0.6} ${150 + T * 30} 150)">
            ${at(150, 150, 0, truckRear({ W: T * 60, H: h * 45 + 8 }))}
            <line x1="150" y1="${150 - h * 45}" x2="${150 + T * 30}" y2="${150 - h * 45}" stroke="#15202C" stroke-width="1.5"/><line x1="${150 + T * 30}" y1="${150 - h * 45}" x2="${150 + T * 30 + 12}" y2="${150 - h * 45}" stroke="var(--ink)" stroke-width="1.5"/>
            <circle cx="150" cy="${150 - h * 45}" r="6" fill="var(--warn)" stroke="#15202C" stroke-width="1.5"/><text x="${150 + T * 30 + 15}" y="${154 - h * 45}" font-size="11" font-weight="700" fill="var(--ink)" text-anchor="end">מרכז כובד</text>
          </g>
          <text x="150" y="20" font-size="11" fill="var(--mute)" text-anchor="middle">כוח צידי ${f1(lat)}g →</text><text x="150" y="166" font-size="9" fill="var(--mute)" text-anchor="middle">מבט מאחור · העיקול שמאלה, המשאית נדחפת החוצה – ימינה</text>`;
        el.querySelector('#out').innerHTML = `<div class="kpis"><div><b>${f1(thr)}g</b><small>סף התהפכות</small></div><div><b class="${roll ? 'badt' : ''}">${f1(lat)}g</b><small>תאוצה צידית</small></div><div><b>${f0(vmax)}</b><small>קמ"ש מקס' בעיקול</small></div></div>
          <p class="${roll ? 'badt' : ratio > 0.7 ? 'warnt' : 'good'}">${roll ? 'התהפכות. ובפועל – צמיגים, קפיצים ונוזל זורם מורידים את הסף עוד יותר.' : ratio > 0.7 ? 'קרוב לסף – אין מרווח לטעות או לתמרון חירום.' : 'מרווח בטיחות סביר.'}</p>
          <p class="hint">הגבה את המטען מ-1.0 ל-2.0 מ' – המהירות המקסימלית בעיקול יורדת בכ-30%.</p>`;
      };
      wire(el, ['h', 'r', 'v'], draw); draw();
    } },
  // ---------------------------------------------------------------- 6
  descent: {
    icon: '', title: 'ירידה ארוכה: לאן הולכת האנרגיה?',
    lesson: 'בירידה, אנרגיה של m·g·h צריכה להפוך לחום. אם רק בלמי השירות סופגים – הם דועכים. הילוך נמוך ומאט לוקחים את רוב העומס.',
    render(el) {
      el.innerHTML = `${slider('m', 'משקל', 2, 40, 1, 25, 'טון')}${slider('h', 'הפרש גובה', 50, 800, 50, 400, 'מ\'')}
        ${seg('mode', [['N', 'סרק (ניוטרל)'], ['hi', 'הילוך גבוה'], ['lo', 'הילוך נמוך'], ['ret', 'נמוך + מאט']], 'hi')}
        <svg viewBox="0 0 300 60" class="viz" id="svg"></svg><div class="out" id="out"></div>`;
      const SHARE = { N: 0, hi: 0.15, lo: 0.4, ret: 0.8 };
      const draw = () => {
        const m = num(el, 'm') * 1000, h = num(el, 'h'), share = SHARE[segVal(el, 'mode')];
        const E = m * 9.81 * h / 1e6, onBrakes = E * (1 - share);
        const brakeMass = m / 1000 * 25; // ק"ג חומר בלם (תופים/דיסקים) – הערכה גסה
        const dT = onBrakes * 1e6 / (brakeMass * 460) * 0.45; // 45% נשאר בבלמים (השאר מתפזר לאוויר)
        const fade = dT > 300;
        const bar = (x, w, c, t) => `<rect x="${x}" y="15" width="${w}" height="24" fill="${c}"/><text x="${x + w / 2}" y="31" font-size="9" text-anchor="middle" fill="#fff">${w > 40 ? t : ''}</text>`;
        el.querySelector('#svg').innerHTML = bar(10, 280 * share, 'var(--ok)', 'מנוע/מאט') + bar(10 + 280 * share, 280 * (1 - share), 'var(--bad)', 'בלמי שירות');
        el.querySelector('#out').innerHTML = `<p>אנרגיה לפיזור: <b>${f1(E)} MJ</b> (≈ ${f1(E / 3.6)} קוט"ש). על בלמי השירות: <b>${f1(onBrakes)} MJ</b>.</p>
          <p class="${fade ? 'badt' : 'good'}">חימום משוער של הבלמים: <b>+${f0(dT)}°C</b> – ${fade ? 'טווח דעיכה: הבלמים מאבדים יעילות בדיוק כשצריך אותם.' : 'הבלמים נשארים זמינים לעצירה.'}</p>
          <p class="hint">${segVal(el, 'mode') === 'N' ? 'בסרק אין בלימת מנוע בכלל – זה הסיבה שזה אסור.' : 'כלל אצבע: יורדים בהילוך שבו היית עולה. ובתמרור ירידה מסוכנת – חובה להפעיל מאט.'}</p>`;
      };
      wire(el, ['m', 'h', 'mode'], draw); draw();
    } },
  // ---------------------------------------------------------------- 7
  hours: {
    icon: '', title: 'בודק שעות נהיגה (תקנה 168)',
    lesson: 'עד 12 שעות נהיגה ביממה; ½ שעה הפסקה אחרי 4 שעות רצופות. טעינה ופריקה נספרות כ"נהיגה".',
    render(el) {
      const plan = [['drive', 180], ['load', 60], ['break', 30], ['drive', 200]];
      const L = { drive: ['נהיגה', 'var(--blue)'], load: ['טעינה / פריקה', 'var(--amber)'], break: ['הפסקה', 'var(--green)'] };
      el.innerHTML = `<div class="seg" id="add">${Object.entries(L).map(([k, v]) => `<button data-v="${k}">+ ${v[0]}</button>`).join('')}</div>
        ${slider('dur', 'משך הקטע הבא', 15, 300, 15, 60, 'דק\'')}
        <div id="tl" class="tl"></div><div class="row"><button class="btn sm ghost" id="undo">הסר אחרון</button><button class="btn sm ghost" id="clr">נקה</button></div><div class="out" id="out"></div>`;
      const draw = () => {
        const tot = plan.reduce((s, p) => s + p[1], 0) || 1;
        el.querySelector('#tl').innerHTML = plan.map(([k, d]) => `<span class="tl-${k}" style="flex:${d};background:${L[k][1]}" title="${L[k][0]} ${d}">${d >= 45 ? d : ''}</span>`).join('');
        let cont = 0, driveTot = 0; const errs = [];
        plan.forEach(([k, d], i) => {
          if (k === 'break') { if (d >= 30) cont = 0; else errs.push(`הפסקה ${i + 1} קצרה מ-30 דק' – לא מאפסת את רצף הנהיגה.`); return; }
          cont += d; driveTot += d;
          if (cont > 240) errs.push(`בקטע ${i + 1} הגעת ל-${f0(cont)} דק' רצופות – נדרשת הפסקה של ½ שעה אחרי 4 שעות.`);
        });
        if (driveTot > 720) errs.push(`סה"כ ${f1(driveTot / 60)} שעות "נהיגה" – מעל 12.`);
        const loadMin = plan.filter(p => p[0] === 'load').reduce((s, p) => s + p[1], 0);
        el.querySelector('#out').innerHTML = `<p>סה"כ זמן נהיגה לצורך התקנה: <b>${f1(driveTot / 60)} שעות</b>${loadMin ? ` (כולל ${loadMin} דק' טעינה/פריקה)` : ''}.</p>
          ${errs.length ? errs.map(e => `<p class="badt">${e}</p>`).join('') : '<p class="good">התכנון עומד בכללים שנבדקו כאן.</p>'}
          <p class="hint">שים לב: טעינה אינה "מנוחה". כאן חלק גדול מהנבחנים טועים.</p>`;
      };
      el.querySelector('#add').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; plan.push([b.dataset.v, num(el, 'dur')]); draw(); });
      el.querySelector('#dur').addEventListener('input', () => el.querySelector('#dur-v').textContent = num(el, 'dur'));
      el.querySelector('#undo').onclick = () => { plan.pop(); draw(); };
      el.querySelector('#clr').onclick = () => { plan.length = 0; draw(); };
      draw();
    } },
  // ---------------------------------------------------------------- 8
  signs: {
    icon: '', title: 'מפענח תמרורים: צורה + צבע',
    lesson: 'לפני שזוכרים תמרור – קוראים את השפה שלו. צורה וצבע אומרים את סוג המסר; הסמל אומר על מה.',
    render(el) {
      const SH = {
        tri: { n: 'משולש (קודקוד למעלה)', svg: c => `<polygon points="60,10 110,100 10,100" fill="#fff" stroke="${c}" stroke-width="9"/>` },
        inv: { n: 'משולש הפוך', svg: c => `<polygon points="10,15 110,15 60,105" fill="#fff" stroke="${c}" stroke-width="9"/>` },
        oct: { n: 'מתומן', svg: c => `<polygon points="38,8 82,8 112,38 112,82 82,112 38,112 8,82 8,38" fill="${c}"/><text x="60" y="68" fill="#fff" font-size="20" text-anchor="middle" font-weight="700">עצור</text>` },
        circ: { n: 'עיגול', svg: c => c === 'blue' ? `<circle cx="60" cy="60" r="52" fill="#1d5fb8"/>` : `<circle cx="60" cy="60" r="48" fill="#fff" stroke="${c}" stroke-width="10"/>` },
        rect: { n: 'מלבן', svg: c => `<rect x="8" y="22" width="104" height="76" rx="8" fill="${c === 'red' ? '#1d5fb8' : c}"/>` },
      };
      const COL = { red: 'אדום', blue: 'כחול', orange: 'כתום', green: 'ירוק' };
      const meaning = (s, c) => {
        if (s === 'oct') return ['302 – עצור', 'עצירה מוחלטת תמיד. הצורה הייחודית מאפשרת לזהות אותו גם מאחור או מכוסה בשלג.'];
        if (s === 'inv') return ['301 – תן זכות קדימה', 'צורה ייחודית מאותה סיבה. עוצרים רק אם צריך.'];
        if (c === 'orange') return ['אתר עבודה', 'כתום גובר על הסימון הלבן הרגיל – באתר עבודה נוסעים לפי הכתום.'];
        if (s === 'tri') return ['אזהרה (1xx)', 'משהו לפניך מסוכן. אין איסור – יש הוראה לחשוב ולהאט.'];
        if (s === 'circ' && c === 'red') return ['איסור / הגבלה (4xx)', 'מסגרת אדומה = "אסור" או "מוגבל". הסמל אומר מה אסור. קו אלכסוני = סוף הגבלה.'];
        if (s === 'circ' && c === 'blue') return ['הוריה – חובה (2xx)', 'כחול עגול = "עשה". חץ = חובה לנסוע בכיוון הזה.'];
        if (s === 'rect') return ['מודיעין והדרכה (6xx)', 'מלבן = מידע. ובשלטי הכוונה: כחול = דרך מהירה, אדום = ראשית, ירוק = אזורית, שחור = מקומית.'];
        return ['שילוב לא קיים', 'בלוח התמרורים אין שילוב כזה – וזה בדיוק העיקרון: השפה עקבית.'];
      };
      el.innerHTML = `${seg('sh', Object.entries(SH).map(([k, v]) => [k, v.n]), 'circ')}${seg('col', Object.entries(COL).map(([k, v]) => [k, v]), 'red')}
        <div class="sign-box"><svg viewBox="0 0 120 120" width="120" height="120" id="svg"></svg><div id="out" class="out"></div></div>`;
      const draw = () => {
        const s = segVal(el, 'sh'), c = segVal(el, 'col');
        const col = { red: '#d32f2f', blue: 'blue', orange: '#f57c00', green: '#2e7d32' }[c];
        el.querySelector('#svg').innerHTML = SH[s].svg(s === 'oct' ? '#d32f2f' : col);
        const [t, d] = meaning(s, c);
        el.querySelector('#out').innerHTML = `<h4>${t}</h4><p>${d}</p>`;
      };
      wire(el, ['sh', 'col'], draw); draw();
    } },
  // ---------------------------------------------------------------- 9
  slope: {
    icon: '', title: 'חנייה בשיפוע – לאן לסובב?',
    lesson: 'השאלה היחידה: אם הבלם נכשל והרכב מתחיל לזוז – האם הגלגל ייעצר באבן השפה?',
    render(el) {
      el.innerHTML = `${seg('dir', [['down', 'חנייה בירידה'], ['up', 'חנייה בעלייה']], 'down')}
        <p>לאן תפנה את הגלגלים הקדמיים?</p>${seg('ans', [['curb', 'לכיוון המדרכה'], ['road', 'לכיוון הכביש'], ['straight', 'ישר']], '')}
        <svg viewBox="0 0 300 130" class="viz" id="svg"></svg><div class="out" id="out"></div>`;
      const draw = () => {
        const d = segVal(el, 'dir'), a = segVal(el, 'ans');
        const right = d === 'down' ? 'curb' : 'road';
        const tilt = d === 'down' ? 12 : -12;
        el.querySelector('#svg').innerHTML = `<g transform="rotate(${tilt} 150 90)"><rect x="0" y="95" width="300" height="20" fill="var(--card2)"/><rect x="0" y="88" width="300" height="7" fill="var(--mute)"/>
          ${at(150, 96, 0, carSide({ len: 120, color: YOU }))}
          <text x="196" y="44" font-size="11" fill="var(--mute)" text-anchor="middle">חזית</text></g>
          <text x="150" y="16" font-size="10" fill="var(--mute)" text-anchor="middle">${d === 'down' ? 'החזית פונה למטה במדרון' : 'החזית פונה למעלה במדרון'}</text>
          <text x="150" y="125" font-size="10" text-anchor="middle" fill="var(--mute)">אבן שפה / מדרכה מתחת לרכב (מבט צד)</text>`;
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
      el.innerHTML = `${slider('v', 'מהירות', 10, 120, 5, 60, 'קמ"ש')}${slider('r', 'רדיוס העיקול', 15, 300, 5, 60, 'מ\'')}${seg('road', [['dry', 'יבש'], ['wet', 'רטוב']], 'dry')}
        <svg viewBox="0 0 300 150" class="viz" id="svg"></svg><div class="out" id="out"></div>`;
      const draw = () => {
        const v = num(el, 'v') / 3.6, r = num(el, 'r'), mu = segVal(el, 'road') === 'dry' ? 0.9 : 0.5;
        const th = Math.atan(v * v / (9.81 * r)) * 180 / Math.PI, thMax = Math.atan(mu) * 180 / Math.PI, slip = th > thMax;
        el.querySelector('#svg').innerHTML = `<line x1="20" y1="135" x2="280" y2="135" stroke="var(--line)" stroke-width="3"/>
          <g transform="rotate(${Math.min(th, 60)} 150 135)"><line x1="150" y1="135" x2="150" y2="45" stroke="${slip ? 'var(--bad)' : 'var(--acc)'}" stroke-width="10" stroke-linecap="round"/><circle cx="150" cy="38" r="12" fill="var(--fg)"/></g>
          <path d="M150 135 L150 70" stroke="var(--mute)" stroke-dasharray="4 4"/>
          <text x="150" y="20" font-size="12" fill="var(--fg)" text-anchor="middle">הטיה ${f0(th)}° · מקסימום אחיזה ≈ ${f0(thMax)}°</text>`;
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
      el.innerHTML = `<p>לחץ על הרכבים לפי הסדר שבו הם עוברים.</p><svg viewBox="0 0 240 240" class="viz sq" id="svg"></svg><div class="out" id="out"></div><button class="btn sm ghost" id="nx">תרחיש הבא</button>`;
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
          ${sc.cars.map(([p, dir, c]) => { const [x, y, r] = POS[p], on = picked.includes(c); return `<g class="car" data-c="${c}" style="cursor:pointer" role="button" aria-label="הרכב ${CAR[c][2]}"><g transform="translate(${x} ${y}) rotate(${r - 90})">
            <rect x="-24" y="-16" width="48" height="32" fill="transparent"/>
            ${car({ len: 36, w: 16, color: CAR[c][0], lights: { indL: dir === 'left', indR: dir === 'right' } })}
            <path d="${PATH[dir]}" fill="none" stroke="#15202C" stroke-width="5" stroke-linecap="round" opacity=".5"/><path d="${PATH[dir]}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><polygon points="${HEAD[dir]}" fill="#fff" stroke="#15202C" stroke-width=".8"/>
            <g transform="rotate(${90 - r})"><circle r="8.5" fill="#fff" stroke="${on ? '#15202C' : CAR[c][0]}" stroke-width="${on ? 3 : 1.5}"/><text y="4.5" font-size="12" font-weight="800" text-anchor="middle" fill="#15202C">${CAR[c][1]}</text></g></g></g>`; }).join('')}`;
        el.querySelectorAll('.car').forEach(g => g.onclick = () => { const c = g.dataset.c; if (picked.includes(c)) return; picked.push(c); check(); draw(); });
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
      el.innerHTML = `${slider('w', 'משקל כולל מותר', 3000, 20000, 250, 12000, 'ק"ג')}
        <div class="lad" id="bar"></div><div id="list"></div>`;
      const draw = () => {
        const w = num(el, 'w');
        el.querySelector('#w-v').textContent = w.toLocaleString('he-IL');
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
