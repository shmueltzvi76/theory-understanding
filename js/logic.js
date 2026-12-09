// ההיגיון לכל שאלה: הכלל, למה הנכונה נכונה, ולמה כל מסיח מפתה ואיפה הוא נשבר.
// הנתונים מחולקים לקבצים לפי מאות (data/logic/12.json = שאלות 1200–1299, data/logic/e.json = שאלון A3) ונטענים לפי הצורך,
// כדי שהטעינה הראשונה של האפליקציה תישאר קלה.
const cache = new Map(), pending = new Map();
// המפתח הוא q.id: מספר השאלה במאגר הראשי, 'e'+מספר בשאלון A3
const bucket = id => String(id).startsWith('e') ? 'e' : String(Math.floor(+id / 100));

export function prefetchLogic(id) {
  const b = bucket(id);
  if (cache.has(b) || pending.has(b)) return pending.get(b);
  // כישלון (רשת/שרת) לא נשמר במטמון: הפעם הבאה תנסה שוב. רק תשובה תקינה נשמרת
  const p = fetch(`data/logic/${b}.json`).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => { cache.set(b, j && typeof j === 'object' && !Array.isArray(j) ? j : {}); return cache.get(b); })
    .catch(() => null)
    .finally(() => pending.delete(b));
  pending.set(b, p);
  return p;
}

// סינכרוני: מחזיר את ההיגיון אם כבר נטען, אחרת null (והקורא נופל לניתוח האוטומטי)
export function logicFor(id) {
  const c = cache.get(bucket(id)), e = c && Object.hasOwn(c, id) ? c[id] : null;
  return e && typeof e.rule === 'string' && e.d && typeof e.d === 'object' ? e : null;
}

// תפקיד התמונה בשאלה (data/imgrole.json): { id: { r: 'central' } | { r: 'context', note } }.
// נטען פעם אחת לפי הצורך, כמו ההיגיון. קובץ חסר/פגום = אין הערות (בשקט); כישלון רשת לא נשמר, כדי לנסות שוב
let roles = null, rolesP = null;
export function prefetchImgRoles() {
  if (roles) return Promise.resolve(roles);
  return rolesP ||= fetch('data/imgrole.json').then(r => r.ok ? r.json() : (r.status === 404 ? {} : Promise.reject()))
    .then(j => (roles = j && typeof j === 'object' && !Array.isArray(j) ? j : {}))
    .catch(() => null).finally(() => { rolesP = null; });
}
// סינכרוני: { r: 'central' } או { r: 'context', note } לשאלה, או null (לא נטען / אין נתון / ערך לא תקין)
export function imgRoleFor(id) {
  const e = roles && Object.hasOwn(roles, String(id)) ? roles[String(id)] : null;
  if (!e || typeof e !== 'object') return null;
  if (e.r === 'central') return { r: 'central' };
  if (e.r === 'context') return { r: 'context', note: typeof e.note === 'string' && e.note.trim() ? e.note.trim().slice(0, 200) : '' };
  return null;
}
