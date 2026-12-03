// אימון תפיסת סיכונים: תרחישים מונפשים במבט-על. הלומד לוחץ ברגע שהוא מזהה סכנה מתפתחת.
// ניקוד לפי מהירות הזיהוי בתוך "חלון הסכנה" (5 = מוקדם מאוד, 1 = ממש בסוף). כל לחיצה לפני הרמז מורידה נקודה; 3 ומעלה = ניחוש → 0.
// מבנה המשוב לפי מודל המודעות למצב של Endsley: איתור הרמז ← הבנת משמעותו ← חיזוי ← פעולה.
import { car, bus, truck, pedestrian, child, ball as ballV, at } from './vehicles.js';

// מבט-על, הרכב שלך (כחול) נוסע למעלה בנתיב הימני. העולם "נגלל" כלפי מטה במהירות v (px/s): מיקום במסך = y בעולם + v·t.
// נתיב ימני (שלך): x 150–240, נתיב נגדי: x 60–150. קו מרכז לבן מקווקו (בישראל קו מרכז הוא לבן). רכבים חונים בצד ימין ופונים קדימה.
// כיוונים ב-at(): ‎-90 = פונה למעלה (כמוך), 90 = פונה למטה (תנועה נגדית), 180 = פונה שמאלה.
const W = 300, H = 420, EGO_Y = 330;
const ROAD = { left: 60, right: 240, mid: 150 };
const YOU = '#1463CC';
const UP = -90, DOWN = 90, LEFT = 180;
const veh = (x, y, deg, o = {}) => at(x, y, deg, car({ len: 48, w: 23, ...o }));
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const seg = (t, t0, t1) => (t - t0) / (t1 - t0);
const blinkOn = t => Math.floor(t * 3) % 2 === 0;
// רכבים חונים לאורך שפת המדרכה הימנית, במיקומי עולם קבועים (לא "קופצים")
const parkedRow = (ys, off, skip = []) => ys.filter(y => !skip.includes(y)).map((y, i) => { const sy = y + off; return sy > -40 && sy < H + 40 ? veh(ROAD.right - 13, sy, UP, { color: ['#5B6879', '#8A5A3C', '#9AA5B1', '#6E7F8F'][i % 4] }) : ''; }).join('');

// כל תרחיש: משך, מהירות גלילה (px/s), חלון סכנה, פונקציית ציור, והסבר
export const SCENARIOS = [
  {
    id: 'ball', title: 'רחוב מגורים, רכבים חונים', D: 9, v: 40, win: [3.2, 5.6],
    cue: 'כדור מתגלגל לכביש מבין הרכבים החונים.', meaning: 'כדור = ילד משחק בסביבה. ילד רץ אחרי הכדור בלי להסתכל.', predict: 'תוך שנייה-שתיים ילד יתפרץ לכביש מאחורי הרכב החונה.', act: 'להוריד רגל מהגז ולהניח אותה מעל הבלם כבר בכדור – לא לחכות לילד.',
    env: 'urban',
    draw(t, v) {
      const o = [], off = v * t, ys = [-440, -370, -300, -230, -160, -96, 44, 104, 174, 244, 314];
      o.push(parkedRow(ys, off));
      // הכדור יוצא מהרווח שבין שני רכבים חונים (y בעולם ≈ -26) ומתגלגל עד הנתיב הנגדי
      if (t > 3.2) o.push(at(lerp(ROAD.right - 6, ROAD.mid - 14, seg(t, 3.2, 5.4)), -26 + off, 0, ballV({ r: 5 })));
      // הילד רץ אחרי הכדור ונעצר בקצה הרכבים החונים – צמוד לנתיב שלך, אבל מחוץ למסלול הרכב הכחול (אין חפיפה בשום שלב)
      if (t > 4.6) { const mv = t < 5.8; o.push(at(lerp(ROAD.right + 14, ROAD.mid + 78, seg(t, 4.6, 5.8)), -34 + off, LEFT, child({ size: 1.5, step: mv ? t * 9 : 0 }))); }
      return o.join('');
    },
  },
  {
    id: 'pullout', title: 'רכב חונה עומד לצאת', D: 9, v: 45, win: [2.8, 5],
    cue: 'רכב חונה מאותת שמאלה, והגלגלים הקדמיים שלו פונים לכביש.', meaning: 'הנהג מתכוון לצאת מהחנייה – ייתכן שלא ראה אותך.', predict: 'החזית שלו תיכנס לנתיב שלך בעוד רגע.', act: 'להאט, להגדיל מרווח צידי ולהיות מוכן לעצור. לא "לתפוס" את המעבר לפניו.',
    env: 'urban',
    draw(t, v) {
      const o = [], off = v * t, ys = [-420, -350, -280, -210, -60, 10, 120, 190, 260, 330];
      o.push(parkedRow(ys, off));
      // הרכב האדום חונה ב-y=-140 בעולם; מאותת שמאלה מ-2.8, ומתחיל לצאת לנתיב שלך ב-4.4
      const u = seg(t, 4.4, 6.4), moving = t > 4.4;
      const x = moving ? lerp(ROAD.right - 13, ROAD.mid + 26, u) : ROAD.right - 13;
      const y = -140 + off - (moving ? 16 * (t - 4.4) : 0);
      const r = UP - (moving ? 24 * Math.sin(Math.PI * Math.min(1, u)) : 0);
      o.push(veh(x, y, r, { color: '#C8203A', lights: { indL: t > 2.8 && t < 6.2 && blinkOn(t) } })); // האיתות נכבה כשהרכב סיים להשתלב
      return o.join('');
    },
  },
  {
    id: 'bus', title: 'אוטובוס עומד בתחנה', D: 9, v: 40, win: [2.4, 5.2],
    cue: 'אוטובוס עומד בתחנה מימין, ומסתיר את המדרכה שלפניו.', meaning: 'נוסעים שירדו נוטים לחצות מלפני האוטובוס – במקום שאתה לא רואה.', predict: 'הולך רגל עלול להופיע מחזית האוטובוס ישר לנתיב שלך.', act: 'להאט ליד האוטובוס, להתרחק ממנו ככל שאפשר ולהיות מוכן לעצור.',
    env: 'urban', stop: -20,
    // הרכב הכחול מדגים את התגובה הנכונה: מתרחק מהאוטובוס לפני שהוא עובר לידו (מרווח צידי ≈ 1 מ')
    ego: t => lerp(0, -13, seg(t, 2.4, 3.8)),
    draw(t, v) {
      const o = [], off = v * t, by = 60 + off;
      // אבן שפה אדום-צהוב = תחנה (עצירה לתחבורה ציבורית בלבד) + סככה על המדרכה
      for (let k = 0; k < 9; k++) o.push(`<rect x="${ROAD.right}" y="${by - 72 + k * 16}" width="5" height="16" fill="${k % 2 ? '#F2B705' : '#D32F2F'}"/>`);
      o.push(`<rect x="${ROAD.right + 18}" y="${by - 30}" width="14" height="44" rx="2" fill="#5B6879"/><rect x="${ROAD.right + 20}" y="${by - 28}" width="10" height="40" fill="#B9D6F2" opacity=".6"/>`);
      o.push(at(ROAD.right - 15, by, UP, bus({ len: 124, w: 27, color: '#0B7F55' })));
      // הולך רגל שירד מהאוטובוס חוצה מלפני החזית – מוסתר עד שהוא יוצא לנתיב
      // הוא ממשיך לחצות עד הנתיב הנגדי, כך שהרכב הכחול (שהתרחק מהאוטובוס) לא עובר צמוד אליו
      if (t > 4.4) o.push(at(lerp(ROAD.right - 26, ROAD.mid - 34, seg(t, 4.4, 7.2)), by - 76, LEFT, pedestrian({ size: 1.7, color: '#F2B705', step: t < 7.2 ? t * 8 : 0 })));
      return o.join('');
    },
  },
  {
    id: 'brake', title: 'נסיעה בטור', D: 8, v: 55, win: [2.6, 4.2],
    cue: 'אורות הבלימה של הרכב שלפניך נדלקים.', meaning: 'הרכב מאט – ואולי גם הרכבים שלפניו.', predict: 'הרווח ביניכם יתכווץ במהירות.', act: 'להוריד רגל מהגז מיד ולהיות מוכן לבלום. כאן מתגלה אם שמרת על 2–4 שניות רווח.',
    env: 'rural',
    draw(t, v) {
      const o = [], gap = t < 2.6 ? 150 : lerp(150, 70, seg(t, 2.6, 5));
      o.push(veh(ROAD.mid + 45, EGO_Y - gap, UP, { color: '#7A4FD1', lights: { brake: t > 2.6 } }));
      o.push(veh(ROAD.mid + 45, EGO_Y - gap - 92, UP, { color: '#5B6879', lights: { brake: t > 2.2 } }));
      o.push(veh(ROAD.mid - 45, -60 + (v + 45) * ((t * 1.0) % 6), DOWN, { color: '#9AA5B1' }));
      return o.join('');
    },
  },
  {
    id: 'side', title: 'כביש צדדי מימין', D: 9, v: 50, win: [3, 5],
    cue: 'רכב מתקרב מהר בכביש הצדדי, ולא נראה שהוא מאט לפני קו העצירה.', meaning: 'ייתכן שהנהג לא רואה אותך או לא מתכוון לתת זכות קדימה.', predict: 'הוא עלול להיכנס לצומת לפניך.', act: 'להוריד מהירות לפני הצומת, לחפש קשר עין, ולוותר על זכות הקדימה אם צריך.',
    env: 'urban', side: 30,
    draw(t, v) {
      const o = [], jy = 30 + v * t;
      // הרכב האדום מגיע מהכביש הצדדי מימין, בנתיב הימני שלו (החצי העליון), פונה שמאלה – ולא מאט לפני קו העצירה
      const x = lerp(W + 40, ROAD.right + 14, seg(t, 1.5, 5.2));
      o.push(veh(x, jy - 12, LEFT, { color: '#C8203A' }));
      return o.join('');
    },
  },
  {
    id: 'overtake', title: 'כביש בין-עירוני דו-סטרי', D: 9, v: 25, win: [3.4, 5.4],
    cue: 'רכב בנתיב הנגדי יוצא מאחורי משאית – מתחיל לעקוף לכיוונך.', meaning: 'הוא בנתיב שלך, ומהירות ההתקרבות היא סכום שתי המהירויות.', predict: 'אם הוא לא יספיק לחזור – התנגשות חזיתית.', act: 'להאט מיד ולהתקרב לשול הימני כדי לפנות לו מקום. לא "להילחם" על הנתיב.',
    env: 'rural',
    draw(t, v) {
      // משאית נגדית איטית; רכב אדום צמוד אחריה מאותת שמאלה (3.0) ויוצא לעקוף – לתוך הנתיב שלך, ישר מולך.
      // הוא בקושי מספיק לעבור את המשאית, וחוזר לנתיב שלו (5.6–6.2) כ-1.5 מ' לפני החזית שלך, צמוד לחזית המשאית: חזיתית כמעט.
      const o = [], ty = 90 + 26 * (t - 3.4), tau = Math.max(0, t - 3.4);
      o.push(at(ROAD.mid - 45, ty, DOWN, truck({ len: 96, w: 27, color: '#C8D1DB', cargoColor: '#8C6A45', cargo: 'flat' })));
      // התקדמות יחסית למשאית: האצה (80 px/s²) עד 80 px/s. מיקום צידי בעקומה חלקה (smoothstep)
      const d = tau < 1 ? 40 * tau * tau : 40 + 80 * (tau - 1), cy = ty - 84 + d;
      const sm = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
      const out = seg(t, 3.4, 4.2), back = seg(t, 5.6, 6.2);
      const cx = t < 5.6 ? lerp(ROAD.mid - 45, ROAD.mid + 38, sm(out)) : lerp(ROAD.mid + 38, ROAD.mid - 45, sm(back));
      const r = DOWN - (t > 3.4 && t < 4.2 ? 22 * Math.sin(Math.PI * out) : 0) + (t > 5.6 && t < 6.2 ? 30 * Math.sin(Math.PI * back) : 0);
      o.push(veh(cx, cy, r, { color: '#C8203A', lights: { indL: t > 3 && t < 4.2 && blinkOn(t), indR: t > 5.3 && t < 6.2 && blinkOn(t) } }));
      return o.join('');
    },
  },
];

// רקע נגלל: מדרכות ואבן שפה (עירוני) או שוליים עם קו שפה לבן רציף (בין-עירוני), וקו מרכז לבן מקווקו
function ground(sc, t) {
  const off = sc.v * t, o = [], urban = sc.env !== 'rural';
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

export function runScenario(el, sc, done) {
  el.innerHTML = `<div class="hz">
    <svg viewBox="0 0 ${W} ${H}" class="hz-svg" role="img" aria-label="${sc.title}">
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
    const f = el.querySelector('.hz-flash'); f.setAttribute('opacity', '1'); setTimeout(() => f.setAttribute('opacity', '0'), 120);
    navigator.vibrate?.(15);
  };
  el.querySelector('.hz-tap').addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
  el.querySelector('.hz-svg').addEventListener('pointerdown', tap);
  const frame = now => {
    if (t0 == null) t0 = now;
    const t = (now - t0) / 1000;
    if (t >= sc.D) return finish();
    lane.innerHTML = ground(sc, t);
    world.innerHTML = sc.draw(t, sc.v);
    if (sc.ego) ego.setAttribute('transform', `translate(${sc.ego(t).toFixed(2)} 0)`);
    bar.style.width = (100 * t / sc.D) + '%';
    raf = requestAnimationFrame(frame);
  };
  const finish = () => {
    if (ended) return; ended = true; cancelAnimationFrame(raf);
    const [a, b] = sc.win, early = taps.filter(x => x < a).length, hit = taps.find(x => x >= a && x <= b);
    // כל לחיצה לפני חלון הרמז = ניחוש: מורידה נקודה; 3 ומעלה = 0
    let score = 0, why;
    if (early >= 3) why = 'לחיצות לפני שהופיע רמז נחשבות ניחוש.';
    else if (hit == null) why = taps.some(x => x > b) ? 'זיהית מאוחר מדי – הסכנה כבר התממשה.' : 'לא זיהית את הסכנה.';
    else {
      const base = Math.max(1, 5 - Math.floor(4 * (hit - a) / (b - a)));
      score = Math.max(0, base - early);
      why = early ? `זיהית את הרמז, אבל ${early === 1 ? 'ירדה נקודה על לחיצה' : 'ירדו 2 נקודות על לחיצות'} לפני שהופיע רמז – זה ניחוש, לא זיהוי.`
        : base >= 4 ? 'זיהוי מוקדם – בדיוק כמו נהג מנוסה.' : base >= 2 ? 'זיהית, אבל אפשר מוקדם יותר: הרמז הופיע לפני הסכנה עצמה.' : 'זיהית ממש ברגע האחרון.';
    }
    done({ score, why, taps, hit });
  };
  raf = requestAnimationFrame(frame);
  return () => { ended = true; cancelAnimationFrame(raf); };
}
