// הקראה בקול (Web Speech API). עוזר למתקשים בקריאה, ומדמה את מבחן התאוריה בשמע.
// הקול העברי תלוי במכשיר: באנדרואיד (Google) ובאייפון בדרך כלל קיים he-IL.
import { state } from './store.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null;
function pickVoice() {
  if (!synth) return null;
  const vs = synth.getVoices();
  voice = vs.find(v => /^he(-|_)?/i.test(v.lang) || /^iw/i.test(v.lang)) || null;
  return voice;
}
if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }

export const ttsSupported = () => !!synth;
export const hasHebrewVoice = () => !!(voice || pickVoice());
export function speak(text, { onend } = {}) {
  if (!synth) return false;
  synth.cancel();
  // מפצלים למשפטים: בחלק מהמכשירים קטע ארוך נקטע אחרי ~15 שניות
  const parts = String(text).replace(/\s+/g, ' ').match(/[^.!?:]+[.!?:]?/g) || [text];
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p.trim());
    u.lang = 'he-IL'; if (voice) u.voice = voice;
    u.rate = state.settings.ttsRate || 0.95;
    if (i === parts.length - 1 && onend) u.onend = onend;
    synth.speak(u);
  });
  return true;
}
export function stop() { synth?.cancel(); }
export const speaking = () => !!synth?.speaking;
// טקסט שאלה מלא להקראה, כולל אותיות האפשרויות
export function questionText(q, order) {
  return `${q.q}. ${order.map((k, j) => `אפשרות ${'אבגד'[j]}: ${q.a[k]}`).join('. ')}.`;
}
