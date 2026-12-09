// אימון תפיסת סיכונים: תרחישים מונפשים במבט-על. הלומד לוחץ ברגע שהוא מזהה סכנה מתפתחת.
// ניקוד לפי מהירות הזיהוי בתוך "חלון הסכנה" (5 = מוקדם מאוד, 1 = ממש בסוף). כל לחיצה לפני הרמז מורידה נקודה; 3 ומעלה = ניחוש → 0.
// מבנה המשוב לפי מודל המודעות למצב של Endsley: איתור הרמז ← הבנת משמעותו ← חיזוי ← פעולה.
import { car, bus, truck, pedestrian, child, ball as ballV, at } from './vehicles.js';
import { howto } from './sims.js';

// מבט-על, הרכב שלך (כחול) נוסע למעלה בנתיב הימני. העולם "נגלל" כלפי מטה במהירות v (px/s): מיקום במסך = y בעולם + v·t.
// נתיב ימני (שלך): x 150–240, נתיב נגדי: x 60–150. קו מרכז לבן מקווקו (בישראל קו מרכז הוא לבן). רכבים חונים בצד ימין ופונים קדימה.
// כיוונים ב-at(): ‎-90 = פונה למעלה (כמוך), 90 = פונה למטה (תנועה נגדית), 180 = פונה שמאלה.
const W = 300, H = 420, EGO_Y = 330;
const ROAD = { left: 60, right: 240, mid: 150 };
const YOU = '#1463CC';
const UP = -90, DOWN = 90, LEFT = 180;
const veh = (x, y, deg, o = {}) => at(x, y, deg, car({ len: 48, w: 19, ...o })); // 4.5 × 1.8 מ'
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const seg = (t, t0, t1) => (t - t0) / (t1 - t0);
const blinkOn = t => Math.floor(t * 3) % 2 === 0;
// ---------------------------------------------------------------- קינמטיקה
// קנה מידה: רכב פרטי 48px ≈ 4.5 מ' → ≈ 10.7 px למטר. התרחישים מוצגים בהילוך איטי, אבל עקביים:
// כל מיקום מתקבל מאינטגרציה של מהירות (אין "קפיצות"), וכל רכב נע בכיוון החזית שלו (אין החלקה הצידה).
// pw: פונקציה רציפה ליניארית-למקוטעין מנקודות [t, ערך] (מהירות → האטה/האצה קבועה בין הנקודות)
const pw = pts => t => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], seg(t, pts[i - 1][0], pts[i][0])); return pts[pts.length - 1][1]; };
const DT = 1 / 240;
// אינטגרל של מהירות (px/s) מ-0 עד t – מחושב מראש
const integ = (vf, D) => { const n = Math.ceil(D / DT) + 2, a = new Float64Array(n); for (let i = 1; i < n; i++) a[i] = a[i - 1] + vf((i - .5) * DT) * DT; return t => { const x = Math.max(0, t) / DT, i = Math.min(n - 2, Math.floor(x)), f = Math.min(1, x - i); return a[i] + (a[i + 1] - a[i]) * f; }; };
// מסלול קינמטי בעולם: sp(t) מהירות, hd(t) כיוון החזית (מעלות, מוסכמת at()). המהירות תמיד בכיוון החזית.
const track = (t0, D, x0, y0, sp, hd) => {
  const P = [[x0, y0]]; let x = x0, y = y0;
  for (let t = t0; t < D + DT; t += DT) { const a = hd(t + DT / 2) * Math.PI / 180, v = sp(t + DT / 2); x += v * Math.cos(a) * DT; y += v * Math.sin(a) * DT; P.push([x, y]); }
  return t => { if (t <= t0) { const a = hd(t0) * Math.PI / 180, v = sp(t0); return [x0 + v * (t - t0) * Math.cos(a), y0 + v * (t - t0) * Math.sin(a), hd(t0)]; } const u = (t - t0) / DT, i = Math.min(P.length - 2, Math.floor(u)), f = Math.min(1, u - i); return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f, hd(t)]; };
};
// הטיה חלקה (סינוס) – לשינוי נתיב: עולה מ-0, מגיעה לשיא A, וחוזרת ל-0 בסוף [t0, t0+T]
const bump = (t, t0, T, A) => t <= t0 || t >= t0 + T ? 0 : A * Math.sin(Math.PI * (t - t0) / T);
// כל שחקן: {k: סוג, x, y (מסך), r (מעלות), o: אפשרויות ציור}. הציור והבדיקות האוטומטיות משתמשים באותה רשימה.
const DRAW = { car: o => car({ len: 48, w: 19, ...o }), bus: o => bus({ len: 124, w: 27, ...o }), truck: o => truck({ len: 96, w: 27, ...o }), ped: o => pedestrian(o), child: o => child(o), ball: o => ballV(o) };
export const SIZE = { car: [48, 19], bus: [124, 27], truck: [96, 27], ped: [9, 15], child: [7, 11], ball: [10, 10] };
const render = list => list.map(a => at(a.x, a.y, a.r, DRAW[a.k](a.o || {}))).join('');
const parkedActors = (ys, off) => ys.map((y, i) => ({ id: 'p' + y, k: 'car', x: ROAD.right - 13, y: y + off, r: UP, o: { color: ['#5B6879', '#8A5A3C', '#9AA5B1', '#6E7F8F'][i % 4] }, still: 1 })).filter(a => a.y > -40 && a.y < H + 40);

// ---------------------------------------------------------------- תרחישים
// כל תרחיש: משך D, מהירות הרכב שלך egoV(t) (px/s, עם האטה רציפה כשנכון להאט), חלון הסכנה win (מתי הרמז גלוי),
// actors(t, off) – רשימת השחקנים, deco(t, off) – קישוטים סטטיים, ego(t) – הסטה צידית של הרכב שלך (אופציונלי).
const SC0 = [
  {
    id: 'ball', title: 'רחוב מגורים, רכבים חונים', D: 9, win: [3.2, 5.6],
    cue: 'כדור מתגלגל לכביש מבין הרכבים החונים.', meaning: 'כדור = ילד משחק בסביבה. ילד רץ אחרי הכדור בלי להסתכל.', predict: 'תוך שנייה-שתיים ילד יתפרץ לכביש מאחורי הרכב החונה.', act: 'להוריד רגל מהגז ולהניח אותה מעל הבלם כבר בכדור – לא לחכות לילד.',
    env: 'urban',
    // הרכב שלך מדגים את התגובה: מוריד מהירות בעדינות אחרי הכדור (≈1.4 מ'/ש²)
    egoV: pw([[0, 40], [3.8, 40], [5.0, 22]]),
    actors(t, off) {
      const o = parkedActors([-440, -370, -300, -230, -160, -96, 44, 104, 174, 244, 314], off);
      // הכדור יוצא מהרווח שבין שני רכבים חונים (y בעולם ≈ -26) ומתגלגל, מאט מעט (חיכוך גלגול), עד הנתיב הנגדי
      if (t > 3.2) { const u = Math.min(1, seg(t, 3.2, 5.6)); o.push({ id: 'ball', k: 'ball', x: ROAD.right - 6 - 104 * (u * (2 - u)), y: -26 + off, r: 0, o: { r: 5 } }); }
      // הילד רץ אחרי הכדור (≈2 מ'/ש') ונעצר בקצה הרכבים החונים – צמוד לנתיב שלך, אבל מחוץ למסלול הרכב הכחול
      if (t > 4.6) { const mv = t < 5.8; o.push({ id: 'child', k: 'child', x: lerp(ROAD.right + 14, ROAD.mid + 78, seg(t, 4.6, 5.8)), y: -34 + off, r: LEFT, o: { size: 1.5, step: mv ? t * 9 : 0 }, walker: 1 }); }
      return o;
    },
  },
  {
    id: 'pullout', title: 'רכב חונה עומד לצאת', D: 9, win: [3.15, 5.2],
    cue: 'רכב חונה מאותת שמאלה, והגלגלים הקדמיים שלו פונים לכביש.', meaning: 'הנהג מתכוון לצאת מהחנייה – ייתכן שלא ראה אותך.', predict: 'החזית שלו תיכנס לנתיב שלך בעוד רגע.', act: 'להאט, להגדיל מרווח צידי ולהיות מוכן לעצור. לא "לתפוס" את המעבר לפניו.',
    env: 'urban',
    egoV: pw([[0, 45], [3.4, 45], [4.6, 27]]),
    // הרכב האדום חונה ב-y=-140 בעולם; מאותת מ-2.8 ויוצא ב-4.4: מאיץ (≈2 מ'/ש²) ומשתלב בשינוי כיוון חלק – לא מחליק הצידה
    red: track(4.4, 10, ROAD.right - 13, -140, t => Math.min(34, 22 * Math.max(0, t - 4.4)), t => UP - bump(t, 4.4, 3, 36)),
    actors(t, off) {
      const o = parkedActors([-420, -350, -280, -60, 10, 120, 190, 260, 330], off);
      const [x, y, r] = this.red(t);
      // הגלגלים הקדמיים פונים לכביש (שמאלה) כבר מ-2.8 – חלק מהרמז; מתיישרים בסוף השילוב
      const steer = t < 2.8 ? 0 : t < 5.9 ? -28 : t < 7.4 ? 18 * Math.sin(Math.PI * (t - 5.9) / 1.5) : 0;
      o.push({ id: 'red', k: 'car', x, y: y + off, r, o: { color: '#C8203A', steer, lights: { indL: t > 2.8 && t < 7.4 && blinkOn(t) } } });
      return o;
    },
  },
  {
    id: 'bus', title: 'אוטובוס עומד בתחנה', D: 9.5, win: [2.25, 5.4],
    cue: 'אוטובוס עומד בתחנה מימין, ומסתיר את המדרכה שלפניו.', meaning: 'נוסעים שירדו נוטים לחצות מלפני האוטובוס – במקום שאתה לא רואה.', predict: 'הולך רגל עלול להופיע מחזית האוטובוס ישר לנתיב שלך.', act: 'להאט ליד האוטובוס, להתרחק ממנו ככל שאפשר ולהיות מוכן לעצור.',
    env: 'urban', BY: -134,
    // הרכב הכחול מדגים את התגובה הנכונה: מאט (≈2.3 מ'/ש²) ומתרחק מהאוטובוס לפני שהוא מגיע אליו
    egoV: pw([[0, 60], [2.8, 60], [4.4, 20]]),
    ego: t => lerp(0, -13, (u => u * u * (3 - 2 * u))(Math.max(0, Math.min(1, seg(t, 2.0, 4.0))))),
    deco(t, off) {
      const by = this.BY + off, o = [];
      // אבן שפה אדום-צהוב = תחנה (עצירה לתחבורה ציבורית בלבד) + סככה על המדרכה
      for (let k = 0; k < 9; k++) o.push(`<rect x="${ROAD.right}" y="${by - 72 + k * 16}" width="5" height="16" fill="${k % 2 ? '#F2B705' : '#D32F2F'}"/>`);
      o.push(`<rect x="${ROAD.right + 18}" y="${by - 30}" width="14" height="44" rx="2" fill="#5B6879"/><rect x="${ROAD.right + 20}" y="${by - 28}" width="10" height="40" fill="#B9D6F2" opacity=".6"/>`);
      return o.join('');
    },
    actors(t, off) {
      const by = this.BY + off, o = [{ id: 'bus', k: 'bus', x: ROAD.right - 15, y: by, r: UP, o: { color: '#0B7F55' }, still: 1 }];
      // הולך רגל שירד מהאוטובוס חוצה מלפני החזית (≈1.6 מ'/ש') – מוסתר עד שהוא יוצא לנתיב
      if (t > 4.6) o.push({ id: 'ped', k: 'ped', x: lerp(ROAD.right - 26, ROAD.mid - 34, seg(t, 4.6, 10.2)), y: by - 76, r: LEFT, o: { size: 1.7, color: '#F2B705', step: t * 7 }, walker: 1 });
      return o;
    },
  },
  {
    id: 'brake', title: 'נסיעה בטור', D: 8, win: [2.2, 4.4],
    cue: 'אורות הבלימה נדלקים – קודם ברכב השני שלפניך, ואז ברכב שישר לפניך.', meaning: 'התנועה מלפנים מאטה – והרכב שלפניך יאט בעקבותיה.', predict: 'הרווח ביניכם יתכווץ במהירות.', act: 'להוריד רגל מהגז מיד ולהיות מוכן לבלום. כאן מתגלה אם שמרת על 2–4 שניות רווח.',
    env: 'rural',
    // אתה מגיב ב-4.4 ובולם (≈3.3 מ'/ש²) עד מהירות הטור
    egoV: pw([[0, 55], [4.4, 55], [5.69, 10]]),
    // הרכב שלפניך בולם מ-2.6 (≈2.3 מ'/ש²); הרכב שלפניו – כבר מ-2.2
    lead: integ(pw([[0, 55], [2.6, 55], [4.4, 10]]), 9), lead2: integ(pw([[0, 55], [2.2, 55], [4.0, 10]]), 9),
    actors(t, off) {
      const o = [];
      o.push({ id: 'lead', k: 'car', x: ROAD.mid + 45, y: EGO_Y - 150 - this.lead(t) + off, r: UP, o: { color: '#7A4FD1', lights: { brake: t > 2.6 && t < 4.6 } } });
      o.push({ id: 'lead2', k: 'car', x: ROAD.mid + 45, y: EGO_Y - 242 - this.lead2(t) + off, r: UP, o: { color: '#5B6879', lights: { brake: t > 2.2 && t < 4.2 } } });
      // תנועה נגדית: 45 px/s בכיוון ההפוך
      for (const [i, y0] of [-60, -620].entries()) { const y = y0 + 45 * t + off; if (y > -40 && y < H + 40) o.push({ id: 'on' + i, k: 'car', x: ROAD.mid - 45, y, r: DOWN, o: { color: '#9AA5B1' } }); }
      return o;
    },
  },
  {
    id: 'side', title: 'כביש צדדי מימין', D: 9, win: [3.35, 5.2],
    cue: 'רכב מתקרב מהר בכביש הצדדי, ולא נראה שהוא מאט לפני קו העצירה.', meaning: 'ייתכן שהנהג לא רואה אותך או לא מתכוון לתת זכות קדימה.', predict: 'הוא עלול להיכנס לצומת לפניך.', act: 'להוריד מהירות לפני הצומת, לחפש קשר עין, ולוותר על זכות הקדימה אם צריך.',
    env: 'urban', side: 30,
    egoV: pw([[0, 50], [4.0, 50], [4.8, 30]]),
    // הרכב האדום: 55 px/s בלי להאט, בולם בחוזקה (≈4.7 מ'/ש²) ברגע האחרון ונעצר כשהחזית כבר בתוך הצומת
    redX: integ(pw([[0, 55], [3.65, 55], [4.75, 0]]), 10),
    actors(t, off) {
      // נתיב הכניסה לצומת: החצי העליון של הכביש הצדדי (תנועה בצד ימין), פונה שמאלה
      return [{ id: 'red', k: 'car', x: 318 - (this.redX(t) - this.redX(3)), y: this.side - 12 + off, r: LEFT, o: { color: '#C8203A', lights: { brake: t > 3.65 && t < 5.6 } } }];
    },
  },
  {
    id: 'overtake', title: 'כביש בין-עירוני דו-סטרי', D: 9, win: [3.0, 5.4],
    cue: 'רכב בנתיב הנגדי מאותת שמאלה ויוצא מאחורי משאית – מתחיל לעקוף לכיוונך.', meaning: 'הוא בנתיב שלך, ומהירות ההתקרבות היא סכום שתי המהירויות.', predict: 'אם הוא לא יספיק לחזור – התנגשות חזיתית.', act: 'להאט מיד ולהתקרב לשול הימני כדי לפנות לו מקום. לא "להילחם" על הנתיב.',
    env: 'rural',
    // אתה מאט ומתקרב לשול (כמו שצריך) מ-3.8
    egoV: pw([[0, 25], [3.8, 25], [4.8, 18]]),
    // תזוזה עדינה לשול (≤ ~13°): 9px לאורך 3.4 שניות
    ego: t => lerp(0, 9, (u => u * u * (3 - 2 * u))(Math.max(0, Math.min(1, seg(t, 3.6, 7.0))))),
    // משאית נגדית איטית (20 px/s, למטה במסך). הרכב האדום צמוד אחריה, ומ-3.4 מאיץ (≈2.8 מ'/ש²) ויוצא לעקיפה בשינוי כיוון חלק,
    // עובר את המשאית וחוזר לנתיב שלו. הכיוון 90 = פונה למטה; הטיה לכיוון +x = לנתיב שלך.
    truckY: t => -10 + 20 * t,
    red: track(3.4, 10, ROAD.mid - 45, -10 - 112 + 20 * 3.4, t => Math.min(85, 20 + 36 * Math.max(0, t - 3.4)), t => DOWN - bump(t, 3.4, 2.4, 42) + bump(t, 7.0, 1.6, 42)),
    actors(t, off) {
      const [x, y, r] = this.red(t);
      return [{ id: 'truck', k: 'truck', x: ROAD.mid - 45, y: this.truckY(t) + off, r: DOWN, o: { color: '#C8D1DB', cargoColor: '#8C6A45', cargo: 'flat' } },
        { id: 'red', k: 'car', x, y: y + off, r, o: { color: '#C8203A', lights: { indL: t > 3 && t < 5.8 && blinkOn(t), indR: t > 6.6 && t < 8.6 && blinkOn(t) } } }];
    },
  },
];
// הכנה: מיקום הגלילה off(t) = ∫ egoV; draw(t) = קישוטים + שחקנים
export const SCENARIOS = SC0.map(sc => { sc.off = integ(sc.egoV, sc.D + 1); sc.draw = function (t) { const off = this.off(t); return (this.deco ? this.deco(t, off) : '') + render(this.actors(t, off)); }; return sc; });
// כיוון הרכב שלך כשהוא זז הצידה: atan(Δx/Δy) – כך הוא לא "מחליק" הצידה
export const egoPose = (sc, t) => { if (!sc.ego) return [0, 0]; const h = 1 / 60, dx = (sc.ego(t + h) - sc.ego(t - h)) / (2 * h), v = sc.egoV(t); return [sc.ego(t), Math.atan2(dx, Math.max(1, v)) * 180 / Math.PI]; };

// רקע נגלל: מדרכות ואבן שפה (עירוני) או שוליים עם קו שפה לבן רציף (בין-עירוני), וקו מרכז לבן מקווקו
function ground(sc, t) {
  const off = sc.off(t), o = [], urban = sc.env !== 'rural';
  if (urban) {
    for (let k = -1; k < 16; k++) { const y = (k * 30 + off % 30); o.push(`<line x1="0" x2="${ROAD.left - 4}" y1="${y}" y2="${y}" stroke="#8C96A3"/><line x1="${ROAD.right + 4}" x2="${W}" y1="${y}" y2="${y}" stroke="#8C96A3"/>`); }
    o.push(`<rect x="${ROAD.left - 4}" width="4" height="${H}" fill="#E2E7EC"/><rect x="${ROAD.right}" width="4" height="${H}" fill="#E2E7EC"/>`);
  } else {
    o.push(`<rect x="${ROAD.left + 4}" width="3" height="${H}" fill="#F4F6F8"/><rect x="${ROAD.right - 7}" width="3" height="${H}" fill="#F4F6F8"/>`);
    for (let k = -1; k < 6; k++) { const y = k * 90 + off % 90; o.push(`<rect x="${ROAD.left - 14}" y="${y}" width="4" height="10" fill="#F4F6F8"/><rect x="${ROAD.left - 14}" y="${y}" width="4" height="3" fill="#D32F2F"/><rect x="${ROAD.right + 10}" y="${y + 45}" width="4" height="10" fill="#F4F6F8"/><rect x="${ROAD.right + 10}" y="${y + 45}" width="4" height="3" fill="#D32F2F"/>`); }
  }
  for (let i = 0; i < 9; i++) o.push(`<rect x="${ROAD.mid - 1.5}" y="${(i * 60 + off) % 540 - 60}" width="3" height="30" fill="#F4F6F8"/>`);
  if (sc.side != null) {
    // כביש צדדי מימין: קו מרכז לבן, קו עצירה לבן רק על הנתיב שנכנס לצומת (החצי העליון), תמרור עצור
    const jy = sc.side + off;
    o.push(`<rect x="${ROAD.right}" y="${jy - 26}" width="${W - ROAD.right}" height="52" fill="var(--asphalt)"/>`);
    o.push(`<line x1="${ROAD.right + 20}" x2="${W}" y1="${jy}" y2="${jy}" stroke="#F4F6F8" stroke-width="2" stroke-dasharray="12 9"/>`);
    o.push(`<rect x="${ROAD.right + 4}" y="${jy - 26}" width="5" height="26" fill="#F4F6F8"/>`);
    o.push(`<g transform="translate(${ROAD.right + 14} ${jy - 36})"><rect x="-1" y="0" width="2" height="8" fill="#8C96A3"/><polygon points="-3.3,-8 3.3,-8 8,-3.3 8,3.3 3.3,8 -3.3,8 -8,3.3 -8,-3.3" fill="#D32F2F" stroke="#fff" stroke-width="1.2"/></g>`);
  }
  return o.join('');
}

// "איך זה עובד" לתפיסת סיכונים – מוצג מקופל מעל התרחיש (אפשר לשלב גם במסך הפתיחה: import { HAZARD_HOWTO })
export const HAZARD_HOWTO = howto('לחץ "זיהיתי סכנה" (או רווח) ברגע שאתה רואה רמז.', 'אתה ברכב הכחול. מוקדם אחרי הרמז = יותר נקודות; לפני רמז = ניחוש.');
export function runScenario(el, sc, done) {
  // מצב "בנסיעה" (data-theme=car) = תנועה מופחתת, כמו העדפת המערכת
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.theme === 'car';
  el.innerHTML = `<div class="hz">${HAZARD_HOWTO}
    <svg viewBox="0 0 ${W} ${H}" class="hz-svg" role="img" aria-label="${sc.title}"><title>${sc.title}: אתה ברכב הכחול. חפש רמז לסכנה.</title>
      <rect width="${W}" height="${H}" fill="${sc.env === 'rural' ? '#6F8A5E' : '#A3ADB9'}"/><rect x="${ROAD.left}" width="${ROAD.right - ROAD.left}" height="${H}" fill="var(--asphalt)"/>
      <g class="hz-lane"></g><g class="hz-world"></g>
      <g class="hz-ego">${veh(ROAD.mid + 45, EGO_Y, UP, { color: YOU })}</g>
      <g class="hz-flash" opacity="0"><rect width="${W}" height="${H}" fill="#F2B705" opacity=".25"/></g>
    </svg>
    <button class="hz-tap" type="button">זיהיתי סכנה</button>
    <div class="hz-time"><i></i></div></div>`;
  const world = el.querySelector('.hz-world'), lane = el.querySelector('.hz-lane'), ego = el.querySelector('.hz-ego'), bar = el.querySelector('.hz-time i');
  const taps = []; let t0 = null, raf = 0, ended = false;
  const tap = () => {
    if (ended || t0 == null) return;
    const t = (performance.now() - t0) / 1000; taps.push(t);
    // משוב חזותי ללחיצה – בלי הבזק כשהמשתמש ביקש להפחית תנועה
    const f = el.querySelector('.hz-flash'), btn = el.querySelector('.hz-tap');
    if (!reduce) { f.setAttribute('opacity', '1'); setTimeout(() => f.setAttribute('opacity', '0'), 120); }
    btn.classList.add('hit'); setTimeout(() => btn.classList.remove('hit'), 160);
    if (document.documentElement.dataset.theme !== 'night') navigator.vibrate?.(15); // מצב לילה: בלי רטט
  };
  const tapBtn = el.querySelector('.hz-tap');
  tapBtn.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
  // מקלדת: רווח או Enter בכל מקום במסך בזמן התרחיש (בלי גלילה של הדף). לחיצה ארוכה לא נספרת שוב.
  // click מהמקלדת (detail = 0) – רק אם לא כבר נספר כאן (קורא מסך / הפעלה בלי keydown)
  let keyAt = -1e9;
  const onKey = e => {
    if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Spacebar') return;
    if (e.target.closest?.('input,textarea,select,a,summary') ) return;
    if (e.target.closest?.('button') && e.target !== tapBtn) return;
    e.preventDefault(); keyAt = performance.now();
    if (!e.repeat) tap();
  };
  document.addEventListener('keydown', onKey);
  tapBtn.addEventListener('click', e => { if (e.detail === 0 && performance.now() - keyAt > 500) tap(); });
  el.querySelector('.hz-svg').addEventListener('pointerdown', tap);
  // הפוקוס על הכפתור, והכפתור גלוי (במסך נמוך הוא היה מתחת לקו הגלילה)
  tapBtn.focus({ preventScroll: true });
  requestAnimationFrame(() => { if (tapBtn.isConnected && tapBtn.getBoundingClientRect().bottom > innerHeight) tapBtn.scrollIntoView({ block: 'end', behavior: 'auto' }); });
  const frame = now => {
    if (t0 == null) t0 = now;
    const t = (now - t0) / 1000;
    if (t >= sc.D) return finish();
    lane.innerHTML = ground(sc, t);
    world.innerHTML = sc.draw(t);
    if (sc.ego) { const [dx, deg] = egoPose(sc, t); ego.setAttribute('transform', `translate(${dx.toFixed(2)} 0) rotate(${deg.toFixed(2)} ${ROAD.mid + 45} ${EGO_Y})`); }
    bar.style.width = (100 * t / sc.D) + '%';
    raf = requestAnimationFrame(frame);
  };
  const finish = () => {
    if (ended) return; ended = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey);
    const [a, b] = sc.win, early = taps.filter(x => x < a).length, hit = taps.find(x => x >= a && x <= b);
    // כל לחיצה לפני חלון הרמז = ניחוש: מורידה נקודה; 3 ומעלה = 0
    let score = 0, why;
    if (early >= 3) why = 'לחיצות לפני שהופיע רמז נחשבות ניחוש.';
    else if (hit == null) why = taps.some(x => x > b) ? 'זיהית מאוחר מדי – הסכנה כבר התממשה.' : 'לא זיהית את הסכנה.';
    else {
      // חמישה מקטעים שווים בחלון: 5 בחמישית הראשונה ... 1 בחמישית האחרונה
      const base = 5 - Math.min(4, Math.floor(5 * (hit - a) / (b - a)));
      score = Math.max(0, base - early);
      why = early ? `זיהית את הרמז, אבל ${early === 1 ? 'ירדה נקודה על לחיצה' : 'ירדו 2 נקודות על לחיצות'} לפני שהופיע רמז – זה ניחוש, לא זיהוי.`
        : base >= 4 ? 'זיהוי מוקדם – בדיוק כמו נהג מנוסה.' : base >= 2 ? 'זיהית, אבל אפשר מוקדם יותר: הרמז הופיע לפני הסכנה עצמה.' : 'זיהית ממש ברגע האחרון.';
    }
    done({ score, why, taps, hit });
  };
  raf = requestAnimationFrame(frame);
  return () => { ended = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); };
}
