// ההיגיון לכל שאלה: הכלל, למה הנכונה נכונה, ולמה כל מסיח מפתה ואיפה הוא נשבר.
// הנתונים מחולקים לקבצים לפי מאות (data/logic/12.json = שאלות 1200–1299, data/logic/e.json = שאלון A3) ונטענים לפי הצורך,
// כדי שהטעינה הראשונה של האפליקציה תישאר קלה.
const cache = new Map(), pending = new Map();
// המפתח הוא q.id: מספר השאלה במאגר הראשי, 'e'+מספר בשאלון A3
const bucket = id => String(id).startsWith('e') ? 'e' : String(Math.floor(+id / 100));

export function prefetchLogic(id) {
  const b = bucket(id);
  if (cache.has(b) || pending.has(b)) return pending.get(b);
  const p = fetch(`data/logic/${b}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({}))
    .then(j => { cache.set(b, j && typeof j === 'object' ? j : {}); pending.delete(b); return cache.get(b); });
  pending.set(b, p);
  return p;
}

// סינכרוני: מחזיר את ההיגיון אם כבר נטען, אחרת null (והקורא נופל לניתוח האוטומטי)
export function logicFor(id) {
  const e = cache.get(bucket(id))?.[id];
  return e && typeof e.rule === 'string' && e.d && typeof e.d === 'object' ? e : null;
}
