// ספריית כלי רכב במבט-על (SVG). כל פונקציה מחזירה מחרוזת SVG.
// מוסכמה קנונית: הרכב ממורכז ב-(0,0) והחזית פונה ל-+x (ימינה במסך).
//   צד שמאל של הרכב (צד הנהג בישראל) = ‎-y (למעלה במסך); צד ימין = ‎+y.
//   כדי לסובב: at(x, y, deg, svg) – deg חיובי = עם כיוון השעון (במסך y למטה).
//   פונה למעלה במסך = ‎-90°, פונה למטה = 90°, פונה שמאלה = 180°.
// מידות ב-px (יחידות SVG). אין מזהי gradient – ההצללה היא שכבות שקופות, כך שאין התנגשויות כשאותו רכב מופיע פעמיים.
// lights: { brake, indL, indR, reverse, hazard, blink } – blink מוסיף class שמהבהב ב-CSS (css/illus.css).

const n2 = v => Math.round(v * 100) / 100;
const R = (x, y, w, h, rx, fill, extra = '') => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}"${rx ? ` rx="${n2(rx)}"` : ''} fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const C = (x, y, r, fill, extra = '') => `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const P = (pts, fill, extra = '') => `<polygon points="${pts.map(([a, b]) => `${n2(a)},${n2(b)}`).join(' ')}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;

const TIRE = '#0F1318', GLASS = '#1A2531', GLASS_HI = '#9CC1E8', CHASSIS = '#232A33', TRIM = '#2B323B';
const AMBER = '#FFB000', AMBER_OFF = '#B8862E', RED_ON = '#FF2B2B', RED_OFF = '#9C1B26', WHITE_ON = '#FFFFFF', HEAD = '#FFF4CC';
const OUTLINE = 'stroke="rgba(0,0,0,.38)" stroke-width=".7"';

const T = (x, y, w, h) => R(x, y, w, h, Math.min(w, h) * .32, TIRE, 'stroke="rgba(255,255,255,.22)" stroke-width=".5"');
export const at = (x, y, deg, svg, extra = '') => `<g transform="translate(${n2(x)} ${n2(y)})${deg ? ` rotate(${n2(deg)})` : ''}"${extra ? ' ' + extra : ''}>${svg}</g>`;

// ---------------------------------------------------------------- פנסים
// איתות: נורית כתומה + הילה. מצב כבוי = עדשה כהה, כדי שהעין תראה מיד מה דולק.
function ind(x, y, s, on, blink) {
  if (!on) return R(x - s / 2, y - s / 2, s, s, s * .3, AMBER_OFF, 'opacity=".75"');
  return `<g${blink ? ' class="v-blink"' : ''}>${C(x, y, s * 1.5, AMBER, 'opacity=".4"')}${R(x - s / 2, y - s / 2, s, s, s * .3, AMBER)}</g>`;
}
function tail(x, y, w, h, on) {
  return on ? `${C(x, y, Math.max(w, h) * 1.25, RED_ON, 'opacity=".35"')}${R(x - w / 2, y - h / 2, w, h, 0.6, RED_ON)}` : R(x - w / 2, y - h / 2, w, h, 0.6, RED_OFF);
}
function rev(x, y, s, on) {
  return on ? `${C(x, y, s * 1.8, WHITE_ON, 'opacity=".45"')}${R(x - s / 2, y - s / 2, s, s, .4, WHITE_ON)}` : R(x - s / 2, y - s / 2, s, s, .4, '#C9D1DA', 'opacity=".55"');
}
// סט פנסים אחוריים + מחווני פנייה בארבע הפינות
function lightSet(hx, hy, L = {}, s = 2) {
  const iL = L.indL || L.hazard, iR = L.indR || L.hazard, b = L.blink;
  return tail(-hx + s * .45, -hy + s * 1.7, s * .9, s * 1.6, L.brake) + tail(-hx + s * .45, hy - s * 1.7, s * .9, s * 1.6, L.brake)
    + rev(-hx + s * .45, -hy + s * 3.2, s * .8, L.reverse) + rev(-hx + s * .45, hy - s * 3.2, s * .8, L.reverse)
    + ind(-hx + s * .5, -hy + s * .5, s * .9, iL, b) + ind(-hx + s * .5, hy - s * .5, s * .9, iR, b)
    + ind(hx - s * .5, -hy + s * .5, s * .9, iL, b) + ind(hx - s * .5, hy - s * .5, s * .9, iR, b);
}

// ---------------------------------------------------------------- גאומטריה (לסימולציות קינמטיות)
// מיקום הסרן האחורי והקדמי ביחס למרכז, כשבר מהאורך. סרן אחורי = נקודת הייחוס של תנועת רכב קשיח.
export const AXLES = { car: [.3, -.3], van: [.3, -.29], truck: [.37, -.22], bus: [.3, -.23], moto: [.35, -.35], tractor: [.32, -.22] };
export const axles = (kind, len) => { const a = AXLES[kind] || AXLES.car; return { front: a[0] * len, rear: a[1] * len }; };

// ---------------------------------------------------------------- רכב פרטי
// steer: זווית הגלגלים הקדמיים במעלות (חיובי = ימינה, ‎+y; שלילי = שמאלה). הגלגלים מציצים מהמרכב ולכן נראים מלמעלה.
export function car({ len = 45, w = 18, color = '#5B6879', lights = {}, mirrors = true, shadow = true, steer = 0 } = {}) {
  const hx = len / 2, hy = w / 2, rx = Math.min(w * .32, len * .14), s = Math.max(1.6, w / 9);
  const wl = len * .16, ww = w * .17, xf = axles('car', len).front, xr = axles('car', len).rear;
  const o = [];
  if (shadow) o.push(R(-hx + 1, -hy + 1.6, len, w, rx, '#000', 'opacity=".24"'));
  // גלגלים – מציצים מעט מקצה המרכב
  // גלגל קדמי מוסט (steer) בולט מעט מהמרכב כדי שהזווית תיראה מלמעלה
  for (const x of [xf, xr]) for (const sy of [-1, 1]) { const st = x === xf && steer, wy = sy * (hy - ww * (st ? -.25 : .2)), t = T(x - wl / 2, wy - ww / 2, wl, ww); o.push(st ? `<g transform="rotate(${n2(steer)} ${n2(x)} ${n2(wy)})">${t}</g>` : t); }
  o.push(R(-hx, -hy, len, w, rx, color, OUTLINE));
  // הצללה: צדדים כהים, גב מרכזי בהיר – נותן נפח
  o.push(R(-hx + rx * .6, -hy + .4, len - rx * 1.2, w * .14, w * .07, '#000', 'opacity=".16"'), R(-hx + rx * .6, hy - .4 - w * .14, len - rx * 1.2, w * .14, w * .07, '#000', 'opacity=".16"'));
  o.push(R(-hx + len * .08, -w * .16, len * .84, w * .32, w * .16, '#fff', 'opacity=".10"'));
  // שמשה קדמית, גג, שמשה אחורית, חלונות צד
  const xw1 = len * .2, xw0 = len * .05, xg0 = -len * .2, xb = -len * .31;
  o.push(P([[xw1, -hy * .8], [xw1, hy * .8], [xw0, hy * .66], [xw0, -hy * .66]], GLASS));
  o.push(`<line x1="${n2(xw1 - .8)}" y1="${n2(-hy * .55)}" x2="${n2(xw0 + 1.2)}" y2="${n2(-hy * .2)}" stroke="${GLASS_HI}" stroke-width=".8" opacity=".55"/>`);
  o.push(P([[xg0, -hy * .66], [xg0, hy * .66], [xb, hy * .74], [xb, -hy * .74]], GLASS));
  o.push(P([[xw0, -hy * .66], [xg0, -hy * .66], [xg0 - 1, -hy * .86], [xw0 + 1, -hy * .86]], GLASS, 'opacity=".9"'), P([[xw0, hy * .66], [xg0, hy * .66], [xg0 - 1, hy * .86], [xw0 + 1, hy * .86]], GLASS, 'opacity=".9"'));
  o.push(R(xg0, -hy * .62, xw0 - xg0, w * .62, w * .12, color), R(xg0 + 1, -hy * .5, xw0 - xg0 - 2, w * .2, w * .1, '#fff', 'opacity=".18"'));
  // קווי מכסה מנוע
  o.push(`<path d="M${n2(hx - len * .06)} ${n2(-hy * .5)} Q${n2(xw1 + 2)} ${n2(-hy * .55)} ${n2(xw1 + 1)} ${n2(-hy * .2)} M${n2(hx - len * .06)} ${n2(hy * .5)} Q${n2(xw1 + 2)} ${n2(hy * .55)} ${n2(xw1 + 1)} ${n2(hy * .2)}" fill="none" stroke="#000" stroke-width=".6" opacity=".2"/>`);
  if (mirrors) for (const sy of [-1, 1]) o.push(R(xw1 - s * .2, sy * (hy + s * .55) - s * .55, s * 1.1, s * 1.1, s * .35, color, OUTLINE));
  // פנסי חזית
  o.push(R(hx - s * 1.1, -hy + s * .9, s * .9, w * .17, .6, HEAD), R(hx - s * 1.1, hy - s * .9 - w * .17, s * .9, w * .17, .6, HEAD));
  o.push(lightSet(hx, hy, lights, s));
  return o.join('');
}

// ---------------------------------------------------------------- ואן / מסחרית
export function van({ len = 50, w = 19, color = '#E9EDF2', lights = {}, mirrors = true, shadow = true } = {}) {
  const hx = len / 2, hy = w / 2, rx = w * .2, s = Math.max(1.6, w / 9);
  const wl = len * .14, ww = w * .17, { front: xf, rear: xr } = axles('van', len), o = [];
  if (shadow) o.push(R(-hx + 1, -hy + 1.6, len, w, rx, '#000', 'opacity=".24"'));
  for (const x of [xf, xr]) for (const sy of [-1, 1]) o.push(T(x - wl / 2, sy * (hy - ww * .2) - ww / 2, wl, ww));
  o.push(R(-hx, -hy, len, w, rx, color, OUTLINE));
  const xw1 = hx - len * .12, xw0 = hx - len * .24;
  o.push(P([[xw1, -hy * .84], [xw1, hy * .84], [xw0, hy * .74], [xw0, -hy * .74]], GLASS));
  o.push(R(-hx + 1.2, -hy * .78, xw0 - (-hx + 1.2), w * .78, w * .1, color), R(-hx + 2, -hy * .3, xw0 + hx - 3, w * .3, w * .1, '#000', 'opacity=".07"'));
  for (let x = -hx + len * .18; x < xw0 - 2; x += len * .14) o.push(`<line x1="${n2(x)}" y1="${n2(-hy * .7)}" x2="${n2(x)}" y2="${n2(hy * .7)}" stroke="#000" stroke-width=".6" opacity=".12"/>`);
  if (mirrors) for (const sy of [-1, 1]) o.push(R(xw1 - s * .5, sy * (hy + s * .6) - s * .6, s * 1.2, s * 1.2, s * .35, TRIM));
  o.push(R(hx - s * 1.1, -hy + s * .9, s * .9, w * .17, .6, HEAD), R(hx - s * 1.1, hy - s * .9 - w * .17, s * .9, w * .17, .6, HEAD));
  o.push(lightSet(hx, hy, lights, s));
  return o.join('');
}

// ---------------------------------------------------------------- משאית קשיחה (C1/C)
// תא נהג מלפנים (+x), רווח, ארגז. סרן קדמי יחיד, סרן אחורי עם גלגלים כפולים.
export function truck({ len = 90, w = 25, color = '#0A58B5', cargo = 'box', cargoColor, lights = {}, mirrors = true, shadow = true, rearAxles = 1 } = {}) {
  const hx = len / 2, hy = w / 2, s = Math.max(1.8, w / 11);
  const cab = Math.min(len * .25, w * 1.0), gap = Math.max(1.2, len * .022), xBox1 = hx - cab - gap;
  const { front: xf, rear: xr } = axles('truck', len), wl = Math.min(len * .1, w * .42), ww = w * .16, o = [];
  if (shadow) o.push(R(-hx + 1.2, -hy + 2, len, w, w * .1, '#000', 'opacity=".26"'));
  // שלדה (נראית ברווח שבין התא לארגז)
  o.push(R(-hx + 2, -hy * .5, len - 4, w * .5, 0, CHASSIS));
  // גלגלים: קדמי יחיד, אחורי כפול (שני צמיגים צמודים)
  for (const sy of [-1, 1]) o.push(T(xf - wl / 2, sy * (hy - ww * .15) - ww / 2, wl, ww));
  for (let k = 0; k < rearAxles; k++) {
    const x = xr - k * wl * 1.15;
    for (const sy of [-1, 1]) { o.push(T(x - wl / 2, sy * (hy - ww * .15) - ww / 2, wl, ww), T(x - wl / 2, sy * (hy - ww * 1.2) - ww / 2, wl, ww)); }
  }
  // ארגז
  const bw = xBox1 + hx, cc = cargoColor || (cargo === 'flat' ? '#8C6A45' : cargo === 'tipper' ? '#D49A1C' : '#E6EAEF');
  o.push(R(-hx, -hy, bw, w, 1.6, cc, OUTLINE));
  if (cargo === 'box') {
    for (let x = -hx + bw / 8; x < xBox1 - 1; x += bw / 8) o.push(`<line x1="${n2(x)}" y1="${n2(-hy + 1)}" x2="${n2(x)}" y2="${n2(hy - 1)}" stroke="#000" stroke-width=".7" opacity=".13"/>`);
    o.push(R(-hx + 1, -hy + 1, bw - 2, w * .13, 1, '#000', 'opacity=".07"'), R(-hx + 1, hy - 1 - w * .13, bw - 2, w * .13, 1, '#000', 'opacity=".1"'));
    o.push(R(-hx + 2, -w * .12, bw - 4, w * .24, 1, '#fff', 'opacity=".35"'));
  } else if (cargo === 'flat') {
    for (let y = -hy + w / 6; y < hy - 1; y += w / 6) o.push(`<line x1="${n2(-hx + 1.5)}" y1="${n2(y)}" x2="${n2(xBox1 - 1.5)}" y2="${n2(y)}" stroke="#4B3826" stroke-width=".7" opacity=".55"/>`);
    o.push(R(-hx + .3, -hy + .3, bw - .6, w - .6, 1.4, 'none', 'stroke="#5B4430" stroke-width="1.6"'));
  } else {
    o.push(R(-hx + 2.2, -hy + 2.2, bw - 4.4, w - 4.4, 1.2, '#000', 'opacity=".22"'));
    for (let x = -hx + bw / 6; x < xBox1 - 2; x += bw / 6) o.push(`<line x1="${n2(x)}" y1="${n2(-hy + .4)}" x2="${n2(x)}" y2="${n2(-hy + 2.2)}" stroke="#000" stroke-width="1" opacity=".3"/><line x1="${n2(x)}" y1="${n2(hy - 2.2)}" x2="${n2(x)}" y2="${n2(hy - .4)}" stroke="#000" stroke-width="1" opacity=".3"/>`);
  }
  // סימון צד כתום לאורך הארגז + פגוש תת-רכבי מאחור
  for (const sy of [-1, 1]) for (let x = -hx + bw * .3; x < xBox1 - 2; x += bw * .3) o.push(R(x - .8, sy * hy - .6, 1.6, 1.2, .3, AMBER, 'opacity=".85"'));
  o.push(R(-hx - 1, -hy * .82, 1.4, w * .82, .5, TRIM));
  // תא הנהג
  const xc0 = hx - cab;
  o.push(R(xc0, -hy + .3, cab, w - .6, w * .14, color, OUTLINE));
  o.push(R(xc0 + cab * .12, -hy + w * .14, cab * .62, w * .72, w * .1, '#fff', 'opacity=".16"'));          // גג
  o.push(R(xc0 + cab * .05, -hy + w * .2, cab * .18, w * .6, w * .06, '#000', 'opacity=".18"'));          // מסיט רוח אחורי
  for (let k = 0; k < 5; k++) o.push(R(hx - cab * .26 - .7, -hy * .6 + k * hy * .3 - .7, 1.4, 1.4, .5, AMBER, 'opacity=".95"')); // פנסי גג
  o.push(R(hx - cab * .14, -hy + w * .08, cab * .09, w * .84, .8, GLASS));                                  // שמשה (נראית מלמעלה כפס)
  o.push(`<line x1="${n2(hx - cab * .1)}" y1="${n2(-hy * .6)}" x2="${n2(hx - cab * .1)}" y2="${n2(-hy * .1)}" stroke="${GLASS_HI}" stroke-width=".8" opacity=".6"/>`);
  o.push(R(hx - 1.2, -hy + .6, 2.2, w - 1.2, 1, TRIM));                                                     // פגוש
  o.push(R(hx - .9, -hy + 1.8, 1.4, w * .16, .4, HEAD), R(hx - .9, hy - 1.8 - w * .16, 1.4, w * .16, .4, HEAD));
  if (mirrors) for (const sy of [-1, 1]) {
    const x0 = hx - cab * .3, y0 = sy * (hy - .5), y1 = sy * (hy + w * .2);
    o.push(`<line x1="${n2(x0)}" y1="${n2(y0)}" x2="${n2(x0 + cab * .1)}" y2="${n2(y1)}" stroke="#56616E" stroke-width="1.1"/>`, R(x0 + cab * .02, y1 - w * .065, cab * .2, w * .13, .8, color, 'stroke="#0B1016" stroke-width=".6"'), R(x0 + cab * .05, y1 - w * .03, cab * .14, w * .06, .3, GLASS_HI, 'opacity=".7"'));
  }
  // פנסים: אחוריים בארגז, מחווני פנייה בפינות התא והארגז
  const L = lights, iL = L.indL || L.hazard, iR = L.indR || L.hazard;
  o.push(tail(-hx + s * .5, -hy + s * 2, s * .9, s * 2, L.brake), tail(-hx + s * .5, hy - s * 2, s * .9, s * 2, L.brake));
  o.push(rev(-hx + s * .5, -hy + s * 3.8, s * .9, L.reverse), rev(-hx + s * .5, hy - s * 3.8, s * .9, L.reverse));
  o.push(ind(-hx + s * .5, -hy + s * .6, s, iL, L.blink), ind(-hx + s * .5, hy - s * .6, s, iR, L.blink));
  o.push(ind(hx - s * .6, -hy + s * .6, s, iL, L.blink), ind(hx - s * .6, hy - s * .6, s, iR, L.blink));
  return o.join('');
}

// ---------------------------------------------------------------- אוטובוס
// דלתות בצד ימין (+y). מראות "אוזני ארנב" קדימה.
export function bus({ len = 120, w = 25, color = '#0B7F55', roof = '#E9EDF2', lights = {}, mirrors = true, shadow = true } = {}) {
  const hx = len / 2, hy = w / 2, s = Math.max(1.8, w / 11), { front: xf, rear: xr } = axles('bus', len);
  const wl = Math.min(len * .08, w * .42), ww = w * .16, o = [];
  if (shadow) o.push(R(-hx + 1.2, -hy + 2, len, w, w * .2, '#000', 'opacity=".26"'));
  for (const sy of [-1, 1]) o.push(T(xf - wl / 2, sy * (hy - ww * .15) - ww / 2, wl, ww), T(xr - wl / 2, sy * (hy - ww * .15) - ww / 2, wl, ww));
  o.push(R(-hx, -hy, len, w, w * .2, color, OUTLINE));
  o.push(R(-hx + 2, -hy + 1.2, len - 4, w - 2.4, w * .16, roof));                                        // גג (לבן כברירת מחדל)
  o.push(R(-hx + 2, -hy + 1.2, len - 4, w * .14, w * .07, '#000', 'opacity=".1"'));
  o.push(R(-hx + len * .12, -w * .27, len * .22, w * .54, 2, '#B9C2CC', OUTLINE));                   // מזגן
  for (let x = -hx + len * .15; x < -hx + len * .32; x += len * .035) o.push(`<line x1="${n2(x)}" y1="${n2(-w * .2)}" x2="${n2(x)}" y2="${n2(w * .2)}" stroke="#7D8894" stroke-width=".6"/>`);
  o.push(R(len * .05, -w * .14, w * .28, w * .28, 1, '#9AA5B1'), R(len * .25, -w * .14, w * .28, w * .28, 1, '#9AA5B1')); // פתחי גג
  o.push(`<path d="M${n2(hx - len * .05)} ${n2(-hy + 1)} Q${n2(hx + 1)} ${n2(-hy + 1)} ${n2(hx)} 0 Q${n2(hx + 1)} ${n2(hy - 1)} ${n2(hx - len * .05)} ${n2(hy - 1)} Z" fill="${GLASS}"/>`); // שמשה קדמית
  o.push(`<line x1="${n2(hx - len * .02)}" y1="${n2(-hy * .6)}" x2="${n2(hx - len * .02)}" y2="${n2(-hy * .1)}" stroke="${GLASS_HI}" stroke-width=".9" opacity=".6"/>`);
  for (const x of [hx - len * .11, -len * .02]) o.push(R(x - len * .045, hy - 1.4, len * .09, 1.6, .4, TRIM));  // דלתות – צד ימין
  for (let x = -hx + 2; x < -hx + len * .07; x += 1.6) o.push(`<line x1="${n2(x)}" y1="${n2(-hy * .6)}" x2="${n2(x)}" y2="${n2(hy * .6)}" stroke="#000" stroke-width=".6" opacity=".25"/>`); // רשת מנוע
  if (mirrors) for (const sy of [-1, 1]) o.push(`<path d="M${n2(hx - 2)} ${n2(sy * (hy - 1))} Q${n2(hx + w * .2)} ${n2(sy * (hy + 1))} ${n2(hx + w * .14)} ${n2(sy * (hy - 2))}" fill="none" stroke="#56616E" stroke-width="1.2"/>`, C(hx + w * .14, sy * (hy - 2.6), 1.6, color, 'stroke="#0B1016" stroke-width=".6"'));
  o.push(lightSet(hx, hy, lights, s));
  return o.join('');
}

// ---------------------------------------------------------------- טרקטור
export function tractor({ len = 38, w = 20, color = '#0B7F55', lights = {}, shadow = true } = {}) {
  const hx = len / 2, hy = w / 2, s = 1.6, o = [];
  if (shadow) o.push(R(-hx + 1, -hy + 1.6, len, w, 3, '#000', 'opacity=".22"'));
  // גלגלים אחוריים גדולים, קדמיים קטנים
  for (const sy of [-1, 1]) o.push(T(-hx + len * .02, sy * (hy - w * .13) - w * .13, len * .36, w * .26), T(hx - len * .3, sy * (hy - w * .2) - w * .09, len * .2, w * .18));
  for (const sy of [-1, 1]) for (let x = -hx + len * .05; x < -hx + len * .36; x += len * .05) o.push(`<line x1="${n2(x)}" y1="${n2(sy * (hy - w * .02))}" x2="${n2(x + 1)}" y2="${n2(sy * (hy - w * .24))}" stroke="#3A444F" stroke-width=".8"/>`);
  o.push(R(0, -w * .2, hx, w * .4, w * .12, color, OUTLINE));                                             // מכסה מנוע
  o.push(R(hx - 2, -w * .16, 2.4, w * .32, .8, TRIM));                                                     // גריל/משקולות
  o.push(C(len * .2, -w * .12, 1.3, '#1E242B'));                                                           // מפלט
  o.push(R(-hx + len * .03, -hy * .78, len * .5, w * .78, 2.2, color, OUTLINE));                          // כנפיים + תא
  o.push(R(-hx + len * .08, -hy * .58, len * .38, w * .58, 1.8, '#E9EDF2', OUTLINE));                      // גג התא
  o.push(R(-hx + len * .38, -hy * .5, len * .06, w * .5, .6, GLASS));
  o.push(C(-hx + len * .27, 0, 1.6, lights.hazard || lights.beacon !== false ? AMBER : AMBER_OFF), C(-hx + len * .27, 0, 3, AMBER, 'opacity=".3"'));  // צ'קלקה (רכב איטי)
  o.push(R(hx - 1.6, -w * .2 + .6, 1.2, 2, .4, HEAD), R(hx - 1.6, w * .2 - 2.6, 1.2, 2, .4, HEAD));
  o.push(tail(-hx + .8, -hy * .7, 1.2, 2.2, lights.brake), tail(-hx + .8, hy * .7, 1.2, 2.2, lights.brake));
  o.push(ind(-hx + .8, -hy * .45, s, lights.indL || lights.hazard, lights.blink), ind(-hx + .8, hy * .45, s, lights.indR || lights.hazard, lights.blink));
  return o.join('');
}

// ---------------------------------------------------------------- אופנוע (עם רוכב)
export function moto({ len = 21, w = 8, color = '#C8203A', rider = true, riderColor = '#2B323B', lights = {}, shadow = true } = {}) {
  const hx = len / 2, o = [];
  if (shadow) o.push(`<ellipse cx="1" cy="1.4" rx="${n2(hx)}" ry="${n2(w * .42)}" fill="#000" opacity=".22"/>`);
  o.push(T(-hx, -w * .14, len * .3, w * .28), T(hx - len * .28, -w * .12, len * .28, w * .24)); // גלגלים
  o.push(R(-hx + len * .2, -w * .22, len * .5, w * .44, w * .2, color, OUTLINE));                          // מרכב
  o.push(`<ellipse cx="${n2(len * .12)}" cy="0" rx="${n2(len * .13)}" ry="${n2(w * .27)}" fill="${color}" ${OUTLINE}/>`, `<ellipse cx="${n2(len * .14)}" cy="${n2(-w * .06)}" rx="${n2(len * .07)}" ry="${n2(w * .08)}" fill="#fff" opacity=".3"/>`); // מיכל
  o.push(R(-hx + len * .2, -w * .16, len * .28, w * .32, w * .12, '#1E242B'));                              // מושב
  o.push(`<line x1="${n2(hx - len * .3)}" y1="${n2(-w * .62)}" x2="${n2(hx - len * .3)}" y2="${n2(w * .62)}" stroke="#1E242B" stroke-width="1.1" stroke-linecap="round"/>`); // כידון
  o.push(C(hx - len * .27, -w * .68, .9, '#1E242B'), C(hx - len * .27, w * .68, .9, '#1E242B'));
  o.push(C(hx - len * .05, 0, w * .12, HEAD), tail(-hx + .6, 0, 1, w * .24, lights.brake));
  o.push(ind(hx - len * .2, -w * .34, 1.1, lights.indL || lights.hazard, lights.blink), ind(hx - len * .2, w * .34, 1.1, lights.indR || lights.hazard, lights.blink));
  if (rider) {
    o.push(`<ellipse cx="${n2(-len * .08)}" cy="0" rx="${n2(len * .12)}" ry="${n2(w * .46)}" fill="${riderColor}"/>`);
    o.push(`<path d="M${n2(-len * .06)} ${n2(-w * .38)} L${n2(hx - len * .3)} ${n2(-w * .56)} M${n2(-len * .06)} ${n2(w * .38)} L${n2(hx - len * .3)} ${n2(w * .56)}" stroke="${riderColor}" stroke-width="1.6" stroke-linecap="round"/>`);
    o.push(C(len * .02, 0, w * .3, '#F2F4F7', OUTLINE), R(len * .06, -w * .17, w * .14, w * .34, .6, GLASS));  // קסדה + מגן
  }
  return o.join('');
}

// ---------------------------------------------------------------- רוכב אופניים / אופניים חשמליים
export function cyclist({ len = 17, w = 6, color = '#0B7F55', electric = false, shadow = true } = {}) {
  const hx = len / 2, o = [];
  if (shadow) o.push(`<ellipse cx="1" cy="1.2" rx="${n2(hx)}" ry="${n2(w * .45)}" fill="#000" opacity=".2"/>`);
  o.push(R(-hx, -.6, len * .34, 1.2, .6, TIRE), R(hx - len * .34, -.6, len * .34, 1.2, .6, TIRE));
  o.push(`<line x1="${n2(-hx + len * .2)}" y1="0" x2="${n2(hx - len * .24)}" y2="0" stroke="#6B7785" stroke-width="1.2"/>`);
  if (electric) o.push(R(-len * .12, -1.1, len * .22, 2.2, .6, '#1E242B'));
  o.push(`<line x1="${n2(hx - len * .26)}" y1="${n2(-w * .5)}" x2="${n2(hx - len * .26)}" y2="${n2(w * .5)}" stroke="#1E242B" stroke-width="1" stroke-linecap="round"/>`);
  o.push(`<ellipse cx="${n2(-len * .06)}" cy="0" rx="${n2(len * .12)}" ry="${n2(w * .5)}" fill="${color}"/>`);
  o.push(`<path d="M${n2(-len * .04)} ${n2(-w * .42)} L${n2(hx - len * .26)} ${n2(-w * .46)} M${n2(-len * .04)} ${n2(w * .42)} L${n2(hx - len * .26)} ${n2(w * .46)}" stroke="${color}" stroke-width="1.3" stroke-linecap="round"/>`);
  o.push(C(len * .04, 0, w * .3, '#F2F4F7', OUTLINE));
  return o.join('');
}
export const ebike = (o = {}) => cyclist({ ...o, electric: true });

// ---------------------------------------------------------------- הולך רגל / ילד / כדור
// מבט-על: כתפיים לרוחב (ציר y), ראש במרכז, כפות רגליים בצעד. פונה ל-+x.
export function pedestrian({ size = 1, color = '#F2B705', hair = '#2B2118', step = 0, shadow = true } = {}) {
  const k = size, st = Math.sin(step) * 2.2 * k, o = [];
  if (shadow) o.push(`<ellipse cx="${n2(.8 * k)}" cy="${n2(1 * k)}" rx="${n2(3.6 * k)}" ry="${n2(5 * k)}" fill="#000" opacity=".22"/>`);
  o.push(`<ellipse cx="${n2(st)}" cy="${n2(-1.7 * k)}" rx="${n2(1.8 * k)}" ry="${n2(1.1 * k)}" fill="#1E242B"/><ellipse cx="${n2(-st)}" cy="${n2(1.7 * k)}" rx="${n2(1.8 * k)}" ry="${n2(1.1 * k)}" fill="#1E242B"/>`);
  o.push(`<ellipse cx="0" cy="0" rx="${n2(2.6 * k)}" ry="${n2(5 * k)}" fill="${color}" ${OUTLINE}/>`);
  o.push(C(-st * .5, -4.6 * k, 1.2 * k, color), C(st * .5, 4.6 * k, 1.2 * k, color));
  o.push(C(.3 * k, 0, 2.4 * k, hair), `<ellipse cx="${n2(1.6 * k)}" cy="0" rx="${n2(.8 * k)}" ry="${n2(1.5 * k)}" fill="#E7B48F"/>`);
  return o.join('');
}
export const child = (o = {}) => pedestrian({ size: .72, color: '#0BC27A', hair: '#5A3A22', ...o });
export function ball({ r = 4.5 } = {}) {
  return `${C(1, 1.2, r, '#000', 'opacity=".22"')}${C(0, 0, r, '#FF5C73', 'stroke="#fff" stroke-width="1.2"')}<path d="M${n2(-r)} 0 Q0 ${n2(r * .55)} ${n2(r)} 0 M0 ${n2(-r)} Q${n2(r * .55)} 0 0 ${n2(r)}" fill="none" stroke="#fff" stroke-width="1"/>`;
}

// ---------------------------------------------------------------- מבט מאחור (להמחשת התהפכות)
// משאית ארגז במבט מאחור, ממורכזת ב-x=0, הקרקע ב-y=0. W = רוחב, H = גובה הארגז.
export function truckRear({ W = 114, H = 90, color = '#E6EAEF' } = {}) {
  const hw = W / 2, o = [];
  o.push(R(-hw * .72, -14, W * .72, 8, 1, CHASSIS));                                        // שלדה
  for (const sx of [-1, 1]) { o.push(R(sx * hw * .84 - 11, -20, 22, 20, 4, TIRE), R(sx * hw * .84 - 7, -16, 14, 12, 3, '#2E3742')); } // גלגלים כפולים
  o.push(R(-hw, -14 - H, W, H, 3, color, OUTLINE));                                         // ארגז
  o.push(`<line x1="0" y1="${-14 - H + 3}" x2="0" y2="-17" stroke="#000" stroke-width="1" opacity=".25"/>`); // דלתות
  for (const sx of [-1, 1]) for (const y of [-14 - H * .78, -14 - H * .25]) o.push(R(sx * hw * .5 - 3, y, 6, 3, 1, '#9AA5B1'));
  o.push(R(-hw * .8, -10, W * .8, 4, 1, TRIM));                                             // פגוש תת-רכבי
  for (const sx of [-1, 1]) o.push(R(sx * hw * .86 - 5, -14 - 9, 10, 6, 1.4, RED_OFF), R(sx * hw * .86 - 5, -14 - 15, 10, 5, 1.4, AMBER_OFF));
  return o.join('');
}
// רכב פרטי במבט צד (חזית ל-+x), גלגלים על y=0. len = אורך.
export function carSide({ len = 120, color = '#0A58B5' } = {}) {
  const h = len / 2, r = len * .095, o = [];
  o.push(`<path d="M${-h} ${-r * .9} L${-h} ${-len * .2} Q${-h} ${-len * .24} ${-h + len * .06} ${-len * .25} L${-h + len * .2} ${-len * .26} L${-len * .02} ${-len * .4} L${len * .17} ${-len * .4} L${len * .3} ${-len * .27} L${h - len * .04} ${-len * .24} Q${h} ${-len * .22} ${h} ${-len * .14} L${h} ${-r * .9} Z" fill="${color}" ${OUTLINE}/>`);
  o.push(`<path d="M${-h + len * .23} ${-len * .265} L${-len * .01} ${-len * .37} L${len * .07} ${-len * .37} L${len * .07} ${-len * .265} Z M${len * .1} ${-len * .265} L${len * .1} ${-len * .37} L${len * .16} ${-len * .37} L${len * .26} ${-len * .265} Z" fill="${GLASS}"/>`);
  o.push(R(h - 6, -len * .2, 5, 4, 1, HEAD), R(-h + .5, -len * .2, 4, 5, 1, RED_OFF));
  for (const x of [-h + len * .2, h - len * .2]) o.push(C(x, -r, r, TIRE), C(x, -r, r * .5, '#AEB7C2'));
  return o.join('');
}

export const VEHICLES = { car, van, truck, bus, tractor, moto, cyclist, ebike, pedestrian, child, ball };
export const vehicle = (kind, opts) => (VEHICLES[kind] || car)(opts);
