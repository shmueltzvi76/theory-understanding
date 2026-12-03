// מאחד את קבצי ההיגיון (out-*.json) לקבצים לפי מאות ב-data/logic, עם בדיקות שלמות.
// שימוש: node scripts/merge-logic.mjs <תיקיית-מקור>
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'fs';
const src = process.argv[2] || '/home/claude/batches';
const Q = JSON.parse(readFileSync('data/questions.json', 'utf8'));
const byId = new Map(Q.map(q => [String(q.id), q]));
// מפתח לפי מזהה: במאגר הראשי id = מספר השאלה; בשאלון אופניים חשמליים (A3) המספור נפרד ו-id = 'e'+n
const bucketOf = id => id.startsWith('e') ? 'e' : String(Math.floor(+id / 100));
const all = {}, problems = [];
const clean = s => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '';
for (const f of readdirSync(src).filter(f => /^out-\d+\.json$/.test(f))) {
  let j; try { j = JSON.parse(readFileSync(`${src}/${f}`, 'utf8')); } catch (e) { problems.push(`${f}: JSON פגום`); continue; }
  const batch = JSON.parse(readFileSync(`${src}/${f.replace('out', 'batch')}`, 'utf8'));
  for (const [key, e] of Object.entries(j)) {
    const ebike = key.startsWith('ebike-'), num = +key.replace('ebike-', '');
    const cands = batch.filter(b => b.n === num && (!ebike || b.licenses.includes('A3')));
    // אם באותה מנה יש שתי שאלות עם אותו מספר, המפתח הפשוט שייך לשאלה שאינה A3
    const b = cands.length > 1 ? cands.find(x => !x.licenses.includes('A3')) : cands[0];
    const q = b && byId.get(b.licenses.includes('A3') && b.licenses.length === 1 ? 'e' + num : String(num));
    if (!q || q.q !== b.question) { problems.push(`${f}: ${key} לא הותאם לשאלה במאגר`); continue; }
    const n = String(q.id);
    const d = {}, keys = Object.keys(e.d || {});
    for (let k = 0; k < 4; k++) {
      if (k === q.c) continue;
      const v = e.d?.[k];
      if (Array.isArray(v) && clean(v[0]) && clean(v[1])) d[k] = [clean(v[0]), clean(v[1])];
      else problems.push(`${n}: חסר הסבר למסיח ${k}`);
    }
    if (keys.includes(String(q.c))) problems.push(`${n}: הסבר "מסיח" לתשובה הנכונה – הוסר`);
    if (!clean(e.rule)) { problems.push(`${n}: חסר כלל`); continue; }
    all[n] = { rule: clean(e.rule), right: clean(e.right), d, c: ['h', 'm', 'l'].includes(e.c) ? e.c : 'm' };
  }
}
if (!existsSync('data/logic')) mkdirSync('data/logic', { recursive: true });
const buckets = {};
for (const [id, e] of Object.entries(all)) (buckets[bucketOf(id)] ||= {})[id] = e;
for (const [b, o] of Object.entries(buckets)) writeFileSync(`data/logic/${b}.json`, JSON.stringify(o));
const missing = Q.filter(q => !all[q.id]).map(q => q.id);
const conf = Object.values(all).reduce((a, e) => (a[e.c]++, a), { h: 0, m: 0, l: 0 });
console.log(`נכתבו ${Object.keys(all).length}/${Q.length} שאלות ב-${Object.keys(buckets).length} קבצים. ביטחון:`, conf);
console.log(`חסרות: ${missing.length}${missing.length ? ' – ' + missing.slice(0, 30).join(',') : ''}`);
if (problems.length) console.log(`בעיות (${problems.length}):\n` + problems.slice(0, 40).join('\n'));
