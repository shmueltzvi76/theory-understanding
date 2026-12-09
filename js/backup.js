// גיבוי והעברה בין מכשירים: ייצוא כל ההתקדמות לקובץ, מוצפן בסיסמה (AES-GCM 256, מפתח מ-PBKDF2 עם 250,000 סבבים).
// הקובץ נשמר אצל המשתמש בלבד. בלי הסיסמה אי אפשר לקרוא אותו – גם לא אנחנו.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ITER = 250000;

async function key(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function exportBackup(stateObj, pass) {
  const payload = JSON.stringify({ app: 'teoria-understanding', v: 1, at: new Date().toISOString(), state: stateObj });
  let file;
  if (pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pass, salt), enc.encode(payload));
    file = JSON.stringify({ app: 'teoria-understanding', enc: 'AES-GCM/PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(ct) });
  } else file = payload;
  const blob = new Blob([file], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `גיבוי-תאוריה-${new Date().toLocaleDateString('en-CA')}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// מחזיר את אובייקט ה-state מהקובץ, או זורק שגיאה עם הודעה ברורה בעברית
export async function readBackup(text, pass) {
  let j;
  try { j = JSON.parse(text); } catch { throw new Error('הקובץ פגום או שאינו קובץ גיבוי של האפליקציה.'); }
  // "null", מספר או מערך: JSON תקין אבל לא גיבוי
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('זה לא קובץ גיבוי של "תאוריה בהבנה".');
  if (j.app !== 'teoria-understanding') throw new Error('זה לא קובץ גיבוי של "תאוריה בהבנה".');
  if (j.enc) {
    if (!pass) throw new Error('הגיבוי מוצפן. הזן את הסיסמה שבחרת בזמן הייצוא.');
    try {
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(j.iv) }, await key(pass, unb64(j.salt)), unb64(j.data));
      j = JSON.parse(dec.decode(pt));
    } catch { throw new Error('הסיסמה שגויה, או שהקובץ שונה.'); }
    if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('בקובץ אין נתוני התקדמות תקינים.');
  }
  const s = j.state;
  if (!s || typeof s !== 'object' || typeof s.items !== 'object') throw new Error('בקובץ אין נתוני התקדמות תקינים.');
  return s;
}
