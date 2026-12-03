// אימון תפיסת סיכונים: תרחישים מונפשים במבט-על. הלומד לוחץ ברגע שהוא מזהה סכנה מתפתחת.
// ניקוד לפי מהירות הזיהוי בתוך "חלון הסכנה" (5 = מוקדם מאוד, 1 = ממש בסוף). לחיצות רבות לפני הרמז = ניחוש → 0.
// מבנה המשוב לפי מודל המודעות למצב של Endsley: איתור הרמז ← הבנת משמעותו ← חיזוי ← פעולה.

const W = 300, H = 420, EGO_Y = 330;
const ROAD = { left: 60, right: 240, mid: 150 };
const carShape = (x, y, color, opts = {}) => {
  const w = opts.w || 26, h = opts.h || 46, r = opts.r || 0;
  return `<g transform="translate(${x} ${y}) rotate(${r})">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="6" fill="${color}"/>
    <rect x="${-w / 2 + 3}" y="${-h / 2 + 7}" width="${w - 6}" height="9" rx="2" fill="#fff" opacity=".5"/>
    ${opts.brake ? `<rect x="${-w / 2}" y="${h / 2 - 4}" width="7" height="4" fill="#FF2D2D"/><rect x="${w / 2 - 7}" y="${h / 2 - 4}" width="7" height="4" fill="#FF2D2D"/>` : ''}
    ${opts.blinkR ? `<circle cx="${w / 2 - 2}" cy="${-h / 2 + 3}" r="3.5" fill="#FFB000"/><circle cx="${w / 2 - 2}" cy="${h / 2 - 3}" r="3.5" fill="#FFB000"/>` : ''}
    ${opts.blinkL ? `<circle cx="${-w / 2 + 2}" cy="${-h / 2 + 3}" r="3.5" fill="#FFB000"/><circle cx="${-w / 2 + 2}" cy="${h / 2 - 3}" r="3.5" fill="#FFB000"/>` : ''}
    ${opts.door ? `<rect x="${-w / 2 - 10}" y="-6" width="10" height="3" fill="${color}"/>` : ''}</g>`;
};
const ped = (x, y, c = '#F2B705', s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="6" fill="${c}"/><circle r="3" fill="#15202C"/></g>`;
const ball = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#FF6B7F" stroke="#fff" stroke-width="1.5"/>`;
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const seg = (t, t0, t1) => (t - t0) / (t1 - t0);

// כל תרחיש: משך, מהירות גלילה (px/s), חלון סכנה, פונקציית ציור, והסבר
export const SCENARIOS = [
  {
    id: 'ball', title: 'רחוב מגורים, רכבים חונים', D: 9, v: 40, win: [3.2, 5.6],
    cue: 'כדור מתגלגל לכביש מבין הרכבים החונים.', meaning: 'כדור = ילד משחק בסביבה. ילד רץ אחרי הכדור בלי להסתכל.', predict: 'תוך שנייה-שתיים ילד יתפרץ לכביש מאחורי הרכב החונה.', act: 'להוריד רגל מהגז ולהניח אותה מעל הבלם כבר בכדור – לא לחכות לילד.',
    draw(t, v) {
      const o = [];
      for (let i = 0; i < 6; i++) o.push(carShape(ROAD.right - 16, -60 + i * 90 + v * t % 90, '#5B6879'));
      if (t > 3.2) o.push(ball(lerp(ROAD.right - 30, ROAD.mid + 20, seg(t, 3.2, 4.8)), 120 + v * (t - 3.2)));
      if (t > 4.6) o.push(ped(lerp(ROAD.right - 30, ROAD.mid + 40, seg(t, 4.6, 6.2)), 105 + v * (t - 3.2), '#0BC27A'));
      return o.join('');
    },
  },
  {
    id: 'pullout', title: 'רכב חונה עומד לצאת', D: 9, v: 45, win: [2.8, 5],
    cue: 'רכב חונה מאותת שמאלה, והגלגלים הקדמיים שלו פונים לכביש.', meaning: 'הנהג מתכוון לצאת מהחנייה – ייתכן שלא ראה אותך.', predict: 'החזית שלו תיכנס לנתיב שלך בעוד רגע.', act: 'להאט, להגדיל מרווח צידי ולהיות מוכן לעצור. לא "לתפוס" את המעבר לפניו.',
    draw(t, v) {
      const o = [];
      for (let i = 0; i < 5; i++) if (i !== 2) o.push(carShape(ROAD.right - 16, -40 + i * 100 + v * t % 100, '#5B6879'));
      const y = 60 + v * t * 0.85, blink = t > 2.8 && Math.floor(t * 3) % 2 === 0;
      const x = t > 4.4 ? lerp(ROAD.right - 16, ROAD.mid + 20, seg(t, 4.4, 6.4)) : ROAD.right - 16;
      o.push(carShape(x, y, '#C8203A', { blinkL: blink, r: t > 4.4 ? -18 : 0 }));
      return o.join('');
    },
  },
  {
    id: 'bus', title: 'אוטובוס עומד בתחנה', D: 9, v: 40, win: [2.4, 5.2],
    cue: 'אוטובוס עומד בתחנה מימין, ומסתיר את המדרכה שלפניו.', meaning: 'נוסעים שירדו נוטים לחצות מלפני האוטובוס – במקום שאתה לא רואה.', predict: 'הולך רגל עלול להופיע מחזית האוטובוס ישר לנתיב שלך.', act: 'להאט ליד האוטובוס, להתרחק ממנו ככל שאפשר ולהיות מוכן לעצור.',
    draw(t, v) {
      const o = [], by = 40 + v * t;
      o.push(`<g transform="translate(${ROAD.right - 18} ${by})"><rect x="-15" y="-70" width="30" height="140" rx="6" fill="#0B7F55"/><rect x="-12" y="-62" width="24" height="10" rx="2" fill="#fff" opacity=".5"/></g>`);
      if (t > 4.4) o.push(ped(lerp(ROAD.right - 28, ROAD.mid + 10, seg(t, 4.4, 6.2)), by - 82, '#F2B705'));
      return o.join('');
    },
  },
  {
    id: 'brake', title: 'נסיעה בטור', D: 8, v: 55, win: [2.6, 4.2],
    cue: 'אורות הבלימה של הרכב שלפניך נדלקים.', meaning: 'הרכב מאט – ואולי גם הרכבים שלפניו.', predict: 'הרווח ביניכם יתכווץ במהירות.', act: 'להוריד רגל מהגז מיד ולהיות מוכן לבלום. כאן מתגלה אם שמרת על 2–4 שניות רווח.',
    draw(t, v) {
      const o = [], gap = t < 2.6 ? 150 : lerp(150, 70, seg(t, 2.6, 5));
      o.push(carShape(ROAD.mid + 45, EGO_Y - gap, '#7A4FD1', { brake: t > 2.6 }));
      o.push(carShape(ROAD.mid + 45, EGO_Y - gap - 90, '#5B6879', { brake: t > 2.2 }));
      return o.join('');
    },
  },
  {
    id: 'side', title: 'כביש צדדי מימין', D: 9, v: 50, win: [3, 5],
    cue: 'רכב מתקרב מהר בכביש הצדדי, ולא נראה שהוא מאט לפני קו העצירה.', meaning: 'ייתכן שהנהג לא רואה אותך או לא מתכוון לתת זכות קדימה.', predict: 'הוא עלול להיכנס לצומת לפניך.', act: 'להוריד מהירות לפני הצומת, לחפש קשר עין, ולוותר על זכות הקדימה אם צריך.',
    draw(t, v) {
      const o = [], jy = 30 + v * t;
      o.push(`<rect x="${ROAD.right}" y="${jy - 25}" width="${W - ROAD.right}" height="50" fill="var(--asphalt)"/><line x1="${ROAD.right + 4}" x2="${ROAD.right + 4}" y1="${jy - 25}" y2="${jy + 25}" stroke="#fff" stroke-width="3"/>`);
      const x = lerp(W + 30, ROAD.right + 18, seg(t, 1.5, 5.2));
      o.push(carShape(x, jy + 12, '#C8203A', { r: 90, w: 24, h: 44 }));
      return o.join('');
    },
  },
  {
    id: 'overtake', title: 'כביש בין-עירוני דו-סטרי', D: 9, v: 60, win: [3.4, 5.4],
    cue: 'רכב בנתיב הנגדי יוצא מאחורי משאית – מתחיל לעקוף לכיוונך.', meaning: 'הוא בנתיב שלך, ומהירות ההתקרבות היא סכום שתי המהירויות.', predict: 'אם הוא לא יספיק לחזור – התנגשות חזיתית.', act: 'להאט מיד ולהתקרב לשול הימני כדי לפנות לו מקום. לא "להילחם" על הנתיב.',
    draw(t, v) {
      const o = [], ty = lerp(-80, 260, seg(t, 0, 8));
      o.push(carShape(ROAD.mid - 45, ty, '#3A4757', { w: 30, h: 90 }));
      const ox = t > 3.4 ? lerp(ROAD.mid - 45, ROAD.mid + 10, seg(t, 3.4, 5.2)) : ROAD.mid - 45;
      o.push(carShape(ox, ty - 90 + (t > 3.4 ? (t - 3.4) * 60 : 0), '#C8203A', { r: 180, blinkR: t > 3 && t < 3.6 }));
      return o.join('');
    },
  },
];

export function runScenario(el, sc, done) {
  el.innerHTML = `<div class="hz">
    <svg viewBox="0 0 ${W} ${H}" class="hz-svg" role="img" aria-label="${sc.title}">
      <rect width="${W}" height="${H}" fill="#7C8B6E"/><rect x="${ROAD.left}" width="${ROAD.right - ROAD.left}" height="${H}" fill="var(--asphalt)"/>
      <g class="hz-lane"></g><g class="hz-world"></g>
      ${carShape(ROAD.mid + 45, EGO_Y, '#0A58B5')}
      <g class="hz-flash" opacity="0"><rect width="${W}" height="${H}" fill="#F2B705" opacity=".25"/></g>
    </svg>
    <button class="hz-tap" type="button">זיהיתי סכנה</button>
    <div class="hz-time"><i></i></div></div>`;
  const world = el.querySelector('.hz-world'), lane = el.querySelector('.hz-lane'), bar = el.querySelector('.hz-time i');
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
    lane.innerHTML = Array.from({ length: 9 }, (_, i) => `<rect x="${ROAD.mid - 2}" y="${(i * 60 + sc.v * t) % 540 - 60}" width="4" height="30" fill="#F2B705"/>`).join('');
    world.innerHTML = sc.draw(t, sc.v);
    bar.style.width = (100 * t / sc.D) + '%';
    raf = requestAnimationFrame(frame);
  };
  const finish = () => {
    if (ended) return; ended = true; cancelAnimationFrame(raf);
    const [a, b] = sc.win, early = taps.filter(x => x < a).length, hit = taps.find(x => x >= a && x <= b);
    let score = 0, why;
    if (early >= 4) why = 'הרבה לחיצות לפני שהופיע רמז – זה ניחוש, לא זיהוי.';
    else if (hit == null) why = taps.some(x => x > b) ? 'זיהית מאוחר מדי – הסכנה כבר התממשה.' : 'לא זיהית את הסכנה.';
    else { score = Math.max(1, 5 - Math.floor(4 * (hit - a) / (b - a))); why = score >= 4 ? 'זיהוי מוקדם – בדיוק כמו נהג מנוסה.' : score >= 2 ? 'זיהית, אבל אפשר מוקדם יותר: הרמז הופיע לפני הסכנה עצמה.' : 'זיהית ממש ברגע האחרון.'; }
    done({ score, why, taps, hit });
  };
  raf = requestAnimationFrame(frame);
  return () => { ended = true; cancelAnimationFrame(raf); };
}
