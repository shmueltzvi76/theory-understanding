// node scripts/build-data.mjs
// ממיר את מאגר השאלות הרשמי (XML מ-data.gov.il) ל-data/questions.json
// מקור: משרד התחבורה והבטיחות בדרכים, data.gov.il (CC BY). הנוסח ומספרי השאלות לא שונו.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { conceptsFor } from '../js/knowledge.js';

// תיקוני תיוג (k) משנים את ההסבר ואת משחק הכללים – אבל לא את שיבוץ השאלה לתחנה במסלול:
// התקדמות שמורה בתחנות נשענת על השיבוץ. u = היחידה במסלול לפני התיקון (journey.js: unitOf)
const UNIT_FREEZE = {"39":"heavy-definitions","194":"road-parts","199":"row-yield-stop","200":"_law","201":"road-parts","202":"road-parts","341":"rollover","389":"pedestrians","789":"road-parts","988":"drivetrain","1039":"drivetrain","1434":"heavy-ladder","1472":"_law:docs","1587":"cyclists","1737":"pedestrians","1748":"pedestrians"};

const TOPIC = { 'חוקי התנועה': 'law', 'תמרורים': 'signs', 'בטיחות': 'safety', 'הכרת הרכב': 'vehicle' };
const ent = s => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const strip = s => ent(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

function parse(file, bankTagOverride) {
  const xml = readFileSync(file, 'utf8');
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1]);
  const out = [];
  for (const it of items) {
    const title = strip(it.match(/<title>([\s\S]*?)<\/title>/)[1]);
    const m = title.match(/^(\d+)\.\s*(.*)$/);
    if (!m) continue;
    const num = parseInt(m[1], 10), q = m[2];
    const desc = it.match(/<!\[CDATA\[([\s\S]*?)\]\]>/)[1];
    const lis = [...desc.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(x => x[1]);
    if (lis.length !== 4) continue;
    const c = lis.findIndex(x => /id="correctAnswer/.test(x));
    if (c < 0) continue;
    const a = lis.map(strip);
    // תמונה במאגר הראשי: tqpic.mot.gov.il/123.jpg; בשאלון A3: tqpic.mot.gov.il/A3/17.jpg
    const imgM = desc.match(/tqpic\.mot\.gov\.il\/(?:(A3)\/)?(\d+)\.jpg/i);
    let img = null;
    // שאלה שתמונתה חסרה מושמטת – אסור להציג "מה פירוש התמרור?" בלי התמרור
    if (imgM) { const f = `img/q/tq_pic_${imgM[1] ? 'A3_' : ''}${imgM[2]}.webp`; if (existsSync(f)) img = f; else continue; } // שאלה שתמונתה חסרה – מושמטת
    const cat = (it.match(/<category>([\s\S]*?)<\/category>/) || [])[1];
    let t = TOPIC[cat?.trim()] || 'safety';
    let L = [...desc.matchAll(/«(.*?)»/g)].map(x => x[1].replace('В', 'B').trim());
    if (bankTagOverride) { L = [bankTagOverride]; t = 'ebike'; }
    const k = conceptsFor(q, a[c], t);
    const id = (bankTagOverride ? 'e' : '') + num;
    out.push({ id, n: num, q, a, c, img, t, L, k, ...(Object.hasOwn(UNIT_FREEZE, id) ? { u: UNIT_FREEZE[id] } : {}) });
  }
  return out;
}

const main = parse('src-data/TheoryExamHE_DATA.xml');
const a3 = parse('src-data/TheoryExamHE_A3_DATA.xml', 'A3');
const all = [...main, ...a3];
writeFileSync('data/questions.json', JSON.stringify(all));
const by = {}; for (const x of all) for (const l of x.L) by[l] = (by[l] || 0) + 1;
const noK = all.filter(x => !x.k.length).length;
console.log('questions', all.length, by, 'without concept', noK);
