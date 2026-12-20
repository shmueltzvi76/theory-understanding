// משוב חושי: צלילים (Web Audio, מסונתזים – בלי קבצים), רטט, התראות ותזכורות.
import { state, save } from './store.js';

const S = () => (state.settings ||= {});
let ctx = null;
function ac() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { ctx = new A({ latencyHint: 'interactive' }); } catch { ctx = new A(); } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// iOS/Chrome דורשים מחווה לפני השמעה; אנדרואיד גם "מרדים" את מנוע השמע אחרי זמן/ברקע.
// מעירים אותו בכל נגיעה (pointerdown קודם ל-click בעשרות מילישניות) – כך הצליל של הלחיצה לא מחכה להתעוררות
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { if (S().sound !== false) ac(); }, { passive: true, capture: true }));

// תו בודד עם מעטפת ADSR קצרה; גל sine/triangle רך – לא מעייף בחזרות רבות
function tone(freq, start, dur, type = 'sine', vol = 1) {
  const c = ac(); if (!c) return;
  const v = (S().volume ?? 0.6) * 0.18 * vol, t = c.currentTime + start;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
const N = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5, G4: 392, A4: 440, E4: 329.63, D4: 293.66, C4: 261.63 };
const SOUNDS = {
  tap:    () => tone(N.A5, 0, 0.05, 'triangle', 0.35),
  ok:     () => { tone(N.E5, 0, 0.14, 'triangle'); tone(N.B5, 0.09, 0.22, 'triangle'); },
  guess:  () => { tone(N.E5, 0, 0.12, 'triangle', 0.8); tone(N.G5, 0.09, 0.18, 'triangle', 0.6); },
  bad:    () => { tone(N.E4, 0, 0.16, 'sine'); tone(N.C4, 0.12, 0.28, 'sine'); },
  start:  () => { tone(N.G4, 0, 0.12); tone(N.D5, 0.12, 0.12); tone(N.G5, 0.24, 0.3, 'triangle'); },
  warn:   () => { tone(N.A5, 0, 0.1, 'square', 0.35); tone(N.A5, 0.2, 0.1, 'square', 0.35); },
  breakt: () => { [N.C5, N.E5, N.G5, N.E5].forEach((f, i) => tone(f, i * 0.16, 0.22, 'triangle', 0.7)); },
  done:   () => { [N.C5, N.E5, N.G5].forEach((f, i) => tone(f, i * 0.11, 0.2, 'triangle')); },
  pass:   () => { [N.C5, N.E5, N.G5, N.C6, N.G5, N.C6, N.E6].forEach((f, i) => tone(f, i * 0.12, i === 6 ? 0.6 : 0.18, 'triangle')); },
  fail:   () => { [N.G4, N.E4, N.D4, N.C4].forEach((f, i) => tone(f, i * 0.18, 0.3, 'sine', 0.8)); },
};
const VIB = { ok: 15, guess: [10, 40, 10], bad: [40, 60, 40], warn: [120, 80, 120], breakt: [60, 60, 60], pass: [30, 50, 30, 50, 120], fail: [200], start: 30 };

export function sfx(name) {
  // מצב לילה (לפני שינה): בלי צלילים ובלי רטט אוטומטיים
  if (document.documentElement.dataset.theme === 'night') return;
  if (S().sound !== false) { try { SOUNDS[name]?.(); } catch {} }
  // רטט מותר רק אחרי נגיעה של המשתמש בדף (אחרת הדפדפן חוסם ומדווח שגיאה בקונסול, למשל בסשן שנפתח אחרי רענון)
  const touched = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
  if (touched && S().vibrate !== false && VIB[name] && navigator.vibrate) { try { navigator.vibrate(VIB[name]); } catch {} }
}

// ---------------------------------------------------------------- toast (הודעה בתוך האפליקציה)
// ms = 0: הודעה קבועה – נשארת עד שהמשתמש סוגר אותה בלחיצה
export function toast(text, kind = 'info', ms = 4200) {
  let host = document.getElementById('toasts');
  if (!host) { host = document.createElement('div'); host.id = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text;
  const close = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
  if (ms > 0) setTimeout(close, ms);
  else {
    t.classList.add('sticky');
    const x = document.createElement('button'); x.type = 'button'; x.className = 'tx'; x.setAttribute('aria-label', 'סגירת ההודעה'); x.textContent = '×';
    x.onclick = close; t.appendChild(x);
  }
  host.appendChild(t);
  return t;
}

// ---------------------------------------------------------------- התראות מערכת
export const notifSupported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const notifState = () => notifSupported() ? Notification.permission : 'unsupported';
export async function askNotifications() {
  if (!notifSupported()) return 'unsupported';
  const r = await Notification.requestPermission();
  if (r === 'granted') { await notify('התראות פעילות', 'נזכיר לך ללמוד ונעדכן אותך במבחן גם כשהמסך כבוי.'); await registerPeriodic(); }
  return r;
}
export async function notify(title, body, tag = 'teoria') {
  if (notifState() !== 'granted') return false;
  try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'he', dir: 'rtl', renotify: true }); return true; }
  catch { return false; }
}
// תזכורת יומית ברקע: Periodic Background Sync (כרום/אנדרואיד באפליקציה מותקנת). באייפון – לא נתמך, ולכן יש גם קובץ יומן.
export async function registerPeriodic() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!('periodicSync' in reg)) return false;
    const p = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (p.state !== 'granted') return false;
    await reg.periodicSync.register('study-reminder', { minInterval: 12 * 3600 * 1000 });
    return true;
  } catch { return false; }
}
export const periodicSupported = () => 'serviceWorker' in navigator && 'periodicSync' in ServiceWorkerRegistration.prototype;

// ה-Service Worker לא רואה את localStorage – שומרים לו "למד היום" במטמון
export async function markStudied() {
  try { const c = await caches.open('teoria-meta'); await c.put('/__last-study', new Response(String(Date.now()))); } catch {}
}

// ---------------------------------------------------------------- קובץ יומן (.ics) – תזכורת מדויקת שעובדת בכל טלפון
const pad = n => String(n).padStart(2, '0');
const icsDate = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
export function downloadICS({ title, desc, start, minutes = 30, daily = false, alarmMin = 0, filename }) {
  if (!(start instanceof Date) || isNaN(start)) return false;
  const end = new Date(start.getTime() + minutes * 60000);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//teoria-understanding//HE', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@teoria`, `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART;TZID=Asia/Jerusalem:${icsDate(start)}`, `DTEND;TZID=Asia/Jerusalem:${icsDate(end)}`,
    `SUMMARY:${title}`, `DESCRIPTION:${desc.replace(/\n/g, '\\n')}`,
    ...(daily ? ['RRULE:FREQ=DAILY'] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, `TRIGGER:-PT${alarmMin}M`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = String(filename || (daily ? 'תזכורת-לימוד' : 'מבחן-תאוריה')).replace(/[\\/:*?"<>|]+/g, '-').replace(/\.ics$/i, '') + '.ics';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return true;
}

// ---------------------------------------------------------------- טיימר פוקוס (25 דק' לימוד → הפסקה)
let focusT = null;
export function startFocusTimer() {
  if (focusT || S().focusTimer === false) return;
  const mins = S().focusMin || 25;
  focusT = setTimeout(() => {
    focusT = null; sfx('breakt');
    toast(`${mins} דקות של ריכוז. 5 דקות הפסקה – קום, שתה מים. הזיכרון מתקבע בהפסקה.`, 'break', 9000);
    if (document.hidden) notify('זמן להפסקה', `למדת ${mins} דקות ברצף. 5 דקות הפסקה.`, 'break');
  }, mins * 60000);
}
export function stopFocusTimer() { clearTimeout(focusT); focusT = null; }
