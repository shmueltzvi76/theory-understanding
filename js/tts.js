// הקראה בקול (Web Speech API). עוזר למתקשים בקריאה, ומדמה את מבחן התאוריה בשמע.
// הקול העברי תלוי במכשיר ובדפדפן. קול "מקומי" (localService) עובד גם בלי רשת; קול רשת (למשל
// Microsoft … Online (Natural) ב-Edge, או Google עברית בכרום למחשב) נשמע טבעי יותר אבל דורש חיבור.
import { state } from './store.js';
import { speechChunks } from './speechtext.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const isHe = v => /^(he|iw)([-_]|$)/i.test(v.lang || '');
// דירוג איכות: קולות נוירליים > Google > Enhanced/Premium של אפל (כרמית) > כל קול עברי
function rank(v) {
  const n = v.name || '';
  let s = 0;
  if (/natural|neural/i.test(n)) s += 50;
  if (/online/i.test(n)) s += 8;
  if (/google/i.test(n)) s += 30;
  if (/premium/i.test(n)) s += 28;
  if (/enhanced|siri/i.test(n)) s += 24;
  if (/carmit/i.test(n)) s += 12;
  if (/compact|eloquence/i.test(n)) s -= 10;
  if (/he[-_]IL/i.test(v.lang)) s += 2;
  if (v.default) s += 1;
  return s;
}
let voices = [];
const subs = new Set();
// מודיעים למאזינים רק כשרשימת הקולות באמת השתנתה (אחרת: render → hebrewVoices → load → render… בלי סוף)
let sig = '';
function load() {
  if (!synth) return;
  try { voices = synth.getVoices().filter(isHe).sort((a, b) => rank(b) - rank(a)); } catch { voices = []; }
  const s = voices.map(v => v.name + '|' + v.localService).join(',');
  if (s === sig) return;
  sig = s;
  subs.forEach(fn => { try { fn(); } catch {} });
}
if (synth) {
  load();
  // הקולות נטענים באיחור (כרום/אנדרואיד): מאזינים, ובנוסף בודקים שוב אחרי רגע
  synth.addEventListener?.('voiceschanged', load);
  if (!voices.length) [250, 1000, 3000].forEach(t => setTimeout(() => { if (!voices.length) load(); }, t));
}
// קול רשת שנכשל בסשן הזה (למשל רשת חלשה) – עוברים לקול מקומי עד שהרשת חוזרת
let netFailed = false;
if (typeof window !== 'undefined') window.addEventListener('online', () => { netFailed = false; subs.forEach(fn => { try { fn(); } catch {} }); });
if (typeof window !== 'undefined') window.addEventListener('offline', () => subs.forEach(fn => { try { fn(); } catch {} }));

export const ttsSupported = () => !!synth;
export const onVoices = fn => { subs.add(fn); return () => subs.delete(fn); };
export const hebrewVoices = () => { if (!voices.length) load(); return voices.slice(); };
export const hasHebrewVoice = () => hebrewVoices().length > 0;
export const isOffline = () => (typeof navigator !== 'undefined' && navigator.onLine === false) || netFailed;
export function voiceGender(v) {
  const n = v?.name || '';
  if (/hila|carmit|google|female|אישה/i.test(n)) return 'נשי';
  if (/avri|asaf|male|גבר/i.test(n)) return 'גברי';
  return '';
}
// הקול שישמש עכשיו: בחירת המשתמש ← הקול הטוב ביותר. בלי רשת – רק קול מקומי
export function currentVoice() {
  const vs = hebrewVoices();
  if (!vs.length) return null;
  const off = isOffline();
  const ok = v => !off || v.localService !== false;
  const want = state.settings.ttsVoice && vs.find(v => v.name === state.settings.ttsVoice);
  if (want && ok(want)) return want;
  return vs.find(ok) || (off ? null : vs[0]) || null;
}
const clamp = (x, lo, hi, d) => Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
export const ttsOpts = () => ({
  rate: clamp(state.settings.ttsRate, 0.5, 2, 0.95),
  pitch: clamp(state.settings.ttsPitch, 0.5, 2, 1),
  volume: clamp(state.settings.ttsVol, 0, 1, 1),
});

// דור הקראה: כל speak/stop מבטל את ה-callbacks של הקראות קודמות (cancel בחלק מהדפדפנים מפעיל onend/onerror)
let gen = 0, active = false;
const listeners = new Set();
export const onSpeechState = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = on => listeners.forEach(fn => { try { fn(on); } catch {} });

// קטעים מוכנים להקראה, אחד אחרי השני (לא תור אחד ארוך): עוקף את הקטיעה של כרום אחרי ~15 שניות,
// ומאפשר לדעת איזה קטע מוקרא כרגע (להדגשה). onchunk(i) לפני כל קטע; onend בסוף הרגיל בלבד.
export function speakChunks(chunks, { onend, onchunk, voice, rate, pitch, volume } = {}) {
  if (!synth) return false;
  const g = ++gen;
  synth.cancel();
  try { synth.resume(); } catch {}
  chunks = (chunks || []).filter(c => typeof c === 'string' && c.trim());
  active = true; emit(true);
  const o = ttsOpts();
  let i = 0, retried = -1, dog = null;
  const done = () => { clearTimeout(dog); if (g !== gen) return; active = false; emit(false); onend?.(); };
  const next = () => {
    clearTimeout(dog);
    if (g !== gen) return;
    if (i >= chunks.length) return done();
    const txt = chunks[i], at = i;
    const u = new SpeechSynthesisUtterance(txt);
    const v = voice || currentVoice();
    u.lang = v?.lang || 'he-IL'; if (v) u.voice = v;
    u.rate = rate ?? o.rate; u.pitch = pitch ?? o.pitch; u.volume = volume ?? o.volume;
    const adv = () => { if (g !== gen || i !== at) return; i++; next(); };
    u.onend = adv;
    u.onerror = e => {
      if (g !== gen || i !== at) return;
      if (e?.error === 'interrupted' || e?.error === 'canceled') return;
      // קול רשת נכשל (בלי רשת / רשת חלשה): מנסים שוב את אותו קטע בקול מקומי
      if (v && v.localService === false && retried !== at && !voice) { netFailed = true; retried = at; subs.forEach(fn => { try { fn(); } catch {} }); return next(); }
      adv();
    };
    onchunk?.(at);
    synth.speak(u);
    // שומר: בחלק מהמכשירים onend לא נקרא. אם הזמן עבר והמנוע שקט – ממשיכים
    const est = 2500 + txt.length * 110 / (u.rate || 1);
    const watch = () => { if (g !== gen || i !== at) return; if (synth.speaking || synth.pending) { dog = setTimeout(watch, 1500); return; } adv(); };
    dog = setTimeout(watch, est);
  };
  next();
  return true;
}
// טקסט חופשי: מעובד להקראה טבעית ומפוצל למשפטים
export function speak(text, opts = {}) { return speakChunks(speechChunks(text), opts); }
export function stop() { const was = active; gen++; active = false; synth?.cancel(); if (was) emit(false); }
export const speaking = () => active;
// טקסט שאלה מלא להקראה, כולל אותיות האפשרויות
export function questionText(q, order) {
  return `${q.q}. ${order.map((k, j) => `אפשרות ${'אבגד'[j]}: ${q.a[k]}`).join('. ')}.`;
}
