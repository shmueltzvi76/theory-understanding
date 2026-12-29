// הקראה בקול (Web Speech API). עוזר למתקשים בקריאה, ומדמה את מבחן התאוריה בשמע.
// הקול העברי תלוי במכשיר ובדפדפן. קול "מקומי" (localService) עובד גם בלי רשת; קול רשת (למשל
// Microsoft … Online (Natural) ב-Edge, או Google עברית בכרום למחשב) נשמע טבעי יותר אבל דורש חיבור.
import { state } from './store.js';
import { speechChunks, voiceKeys } from './speechtext.js';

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

export const ttsSupported = () => !!synth || canOpus();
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

// ---- קול טבעי מוקלט מראש (Phonikud + Piper): כל השאלות והתשובות במאגר.
// לכל קטע הקראה מחושב מפתח (voiceKeys ב-speechtext.js); אם יש הקלטה – מנגנים אותה, אחרת קול המכשיר.
// גרסת התוכן בנתיב: הקלטה חדשה = תיקייה חדשה (v2…), כך שמטמון ישן לא נשאר לנצח
// קולות מוקלטים (BlueTTS, רישיון MIT). ready: כל הקטעים הוקלטו; אחרת יש רק שתי דוגמאות (sample-1/2) והקול "בקרוב"
export const REC_VOICES = [
  // קול אחד משתי הגרסאות של אותה דוברת: ברירת המחדל לכל קטע היא BlueTTS v3 (dir). קטע שלא מופיע ברשימה שלו מתנגן מגרסה 2.5 (back),
  // כי שם ההקלטה טובה יותר. tempo: v3 מדבר לאט יותר, ובמהירות ברירת המחדל (0.95) הוא מתנגן בדיוק ×1, בלי שהדפדפן ימתח את השמע.
  // sample0: היסט בשמות קובצי הדוגמה, כדי שדוגמה מתוקנת לא תיתקע במטמון
  { id: 'yael', name: 'יעל', g: 'f', ready: true, dir: 'voice/v5/yaelnew/', back: 'voice/v4/yael/', tempo: 1 / 0.95, sample0: 2 },
  { id: 'daniel', name: 'דניאל', g: 'm', ready: false },
  { id: 'ori', name: 'אורי', g: 'm', ready: false },
];
export const REC_ROOT = 'voice/v4/';
export const recVoice = () => { const v = REC_VOICES.find(x => x.id === state.settings.ttsRecVoice && x.ready); return (v || REC_VOICES.find(x => x.ready)).id; };
const voiceOf = id => REC_VOICES.find(x => x.id === id);
export const voiceBase = id => voiceOf(id)?.dir || REC_ROOT + id + '/';
export const recBase = () => voiceBase(recVoice());
// כל התיקיות של קול (הראשית והמשלימה)
export const voiceDirs = id => [voiceBase(id), voiceOf(id)?.back].filter(Boolean);
const recRate = (id, r) => clamp(Math.round(r * (voiceOf(id)?.tempo || 1) * 1000) / 1000, 0.5, 2, 1);
// recSet: מפתח קטע → נתיב ההקלטה המלא (מהתיקייה הראשית של הקול או מהמשלימה)
let recSet = null, recLoading = null, recFor = '';
const canOpus = () => { try { return typeof Audio !== 'undefined' && !!new Audio().canPlayType('audio/ogg; codecs=opus'); } catch { return false; } };
export const recSupported = () => canOpus();
// ברירת מחדל: קול מוקלט (אם הדפדפן מנגן Opus). המשתמש יכול לבחור "קול המכשיר"
export const recOn = () => state.settings.ttsSrc !== 'device' && canOpus();
// רשימת ההקלטות. כישלון (בלי רשת, 404, תשובה שאינה JSON) = null, ואפשר לנסות שוב אחרי 30 שניות או כשהרשת חוזרת
let recFailAt = 0;
export function loadRec() {
  if (recFor !== recVoice()) { recSet = null; recLoading = null; recFor = recVoice(); }
  if (recSet) return Promise.resolve(recSet);
  if (recLoading) return recLoading;
  const id = recVoice(), back = voiceOf(id)?.back;
  // רשומה: "hash" או "hash-R" (R = גרסת הקלטה מחדש, כדי שקטע מתוקן יקבל שם קובץ חדש ולא ייתקע במטמון)
  const index = dir => fetch(dir + 'index.json').then(r => { if (!r.ok) throw new Error('index ' + r.status); return r.json(); })
    .then(a => { if (!Array.isArray(a)) throw new Error('index'); return a.filter(x => typeof x === 'string' && /^[a-z0-9]{1,12}(-\d{1,3})?$/.test(x)).map(x => [x.split('-')[0], dir + x + '.opus']); });
  // הקול הוחלף בזמן הטעינה: התוצאה הישנה נזרקת
  const p = Promise.all([back ? index(back) : [], index(voiceBase(id))])
    .then(([a, b]) => { if (recFor !== id) return null; recSet = new Map([...a, ...b]); return recSet; })
    .catch(() => { if (recFor === id) recFailAt = Date.now(); return null; })
    .finally(() => { if (recLoading === p) recLoading = null; });
  recLoading = p;
  return p;
}
const recRetryOk = () => Date.now() - recFailAt > 30000;
if (typeof addEventListener === 'function') addEventListener('online', () => { recFailAt = 0; });
export const recCount = () => recSet ? recSet.size : 0;
// דוגמה של קול (גם קול שעוד לא הוקלט במלואו)
export function playVoiceSample(id, n = 1) {
  stop(); if (!audioEl) audioEl = new Audio();
  const a = audioEl, o = ttsOpts();
  a.onended = a.onerror = null; a.src = voiceBase(id) + 'sample-' + (n + (voiceOf(id)?.sample0 || 0)) + '.opus'; a.playbackRate = recRate(id, o.rate); a.volume = o.volume;
  a.play()?.catch?.(() => {});
}
// הקלטות לקטע (רשימת מפתחות), או null אם חסרה הקלטה כלשהי
export function clipsFor(chunk) {
  if (!recSet || recFor !== recVoice()) return null;
  const ks = voiceKeys(chunk);
  return ks.length && ks.every(k => recSet.has(k)) ? ks.map(k => recSet.get(k)) : null;
}
let audioEl = null;
const stopAudio = () => { if (audioEl) { try { audioEl.onended = audioEl.onerror = null; audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load(); } catch {} } };
// מנגן רשימת הקלטות ברצף. ok() בסוף, fail() אם קובץ לא נטען (למשל בלי רשת ובלי מטמון)
function playClips(keys, o, g, ok, fail) {
  if (!audioEl) audioEl = new Audio();
  const a = audioEl; let j = 0, dead = false;
  // onerror וגם הדחייה של play() יכולים לירות על אותו קובץ – fail פעם אחת בלבד
  const f = () => { if (dead || g !== gen) return; dead = true; fail(); };
  const one = () => {
    if (g !== gen || dead) return;
    if (j >= keys.length) return ok();
    a.onended = () => { j++; one(); };
    a.onerror = f;
    a.src = keys[j];
    // קטע מהתיקייה המשלימה (2.5) מתנגן במהירות הרגילה שלו
    const r = keys[j].startsWith(recBase()) ? recRate(recVoice(), o.rate) : o.rate;
    a.playbackRate = r; a.defaultPlaybackRate = r; try { a.preservesPitch = true; } catch {}
    a.volume = o.volume;
    const p = a.play(); if (p && p.catch) p.catch(e => { if (e?.name !== 'AbortError') f(); });
  };
  one();
}

// קטעים מוכנים להקראה, אחד אחרי השני (לא תור אחד ארוך): עוקף את הקטיעה של כרום אחרי ~15 שניות,
// ומאפשר לדעת איזה קטע מוקרא כרגע (להדגשה). onchunk(i) לפני כל קטע; onend בסוף הרגיל בלבד.
// ההקלטה לא נגישה (בלי רשת, והחבילה לא מותקנת): לא מחליפים קול בשקט. מי שנרשם (say.js) שואל את הלומד,
// ו-again() ממשיך מאותו משפט בקול המכשיר. הבחירה תקפה עד שהרשת חוזרת
let recFail = null, deviceOk = false;
export const onRecFail = fn => { recFail = fn; };
if (typeof addEventListener === 'function') addEventListener('online', () => { deviceOk = false; });
export function speakChunks(chunks, { onend, onchunk, voice, rate, pitch, volume, forceRec } = {}) {
  let useRec = (forceRec ? canOpus() : recOn()) && !voice;
  if (!synth && !useRec) return false;
  const g = ++gen;
  synth?.cancel(); stopAudio();
  try { synth?.resume(); } catch {}
  chunks = (chunks || []).filter(c => typeof c === 'string' && c.trim());
  active = true; emit(true);
  const o = ttsOpts();
  let i = 0, retried = -1, dog = null, asked = false, planned = false, reload = -1;
  const blocked = () => {
    if (deviceOk || !recFail) return false;
    const rest = i; stop();
    recFail(synth ? () => { deviceOk = true; return speakChunks(chunks.slice(rest), { onend, onchunk: k => onchunk?.(k + rest), rate, pitch, volume }); } : null);
    return true;
  };
  const done = () => { clearTimeout(dog); if (g !== gen) return; active = false; emit(false); onend?.(); };
  const next = () => {
    clearTimeout(dog);
    if (g !== gen) return;
    if (i >= chunks.length) return done();
    const txt = chunks[i], at = i;
    if (useRec) {
      // הרשימה עוד לא נטענה: טוענים פעם אחת וממשיכים (בלי רשת – שואלים, ראה blocked)
      if ((!recSet || recFor !== recVoice()) && !asked && (recLoading || recRetryOk())) { asked = true; loadRec().then(() => { if (g === gen && i === at) next(); }); return; }
      // קול אחד לכל הקראה: אם חלק מהמשפטים לא הוקלטו (למשל בהסבר), הכול מוקרא בקול המכשיר ולא לסירוגין
      if (!planned) { planned = true; if (!recSet && blocked()) return; if (synth && !chunks.every(clipsFor)) { useRec = false; return next(); } }
      const ks = clipsFor(txt);
      if (ks) {
        onchunk?.(at);
        const adv = () => { if (g !== gen || i !== at) return; i++; next(); };
        // הקלטה שלא נטענה: ניסיון שני, ואם גם הוא נכשל – שואלים, ומי שבחר בקול המכשיר שומע אותו עד הסוף
        playClips(ks, { rate: rate ?? o.rate, volume: volume ?? o.volume }, g, adv, () => { if (g !== gen || i !== at) return; stopAudio(); if (reload !== at) { reload = at; return next(); } if (blocked()) return; if (synth) { useRec = false; speakSynth(txt, at); } else adv(); });
        return;
      }
    }
    if (!synth) { i++; return next(); }
    speakSynth(txt, at);
  };
  const speakSynth = (txt, at) => {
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
export function stop() { const was = active; gen++; active = false; synth?.cancel(); stopAudio(); if (was) emit(false); }
export const speaking = () => active;
// טקסט שאלה מלא להקראה, כולל אותיות האפשרויות
export function questionText(q, order) {
  return `${q.q}. ${order.map((k, j) => `אפשרות ${'אבגד'[j]}: ${q.a[k]}`).join('. ')}.`;
}
