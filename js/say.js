// הקראה בכל מקום: כפתור רמקול קטן ליד כל גוש טקסט, עם הדגשת המשפט המוקרא, ופאנל קול מהיר
// (מהירות, גובה, קול). מנגנון אחד: sayBtn() מחזיר HTML, ומאזין לחיצות יחיד על המסמך.
//   - הכפתור מקריא את המיכל הקרוב [data-read], או יעד מפורש: data-read-target="sel1, sel2"
//     (נבחר בתוך [data-read-scope] הקרוב, אחרת בכל המסמך; הקראה לפי סדר הסלקטורים)
//   - [data-read-skip] לא מוקרא; [data-read-text="..."] מוקרא במקום התוכן שלו
//   - נגיעה שנייה עוצרת; לחיצה ארוכה (או כפתור הכוונון) פותחת את פאנל הקול
import { state, save } from './store.js';
import { ic } from './icons.js';
import { toast } from './fx.js';
import { speakChunks, speak, stop, speaking, onSpeechState, onVoices, hebrewVoices, currentVoice, voiceGender, isOffline, ttsSupported, ttsOpts, recSupported, recOn, loadRec, recBase, recVoice, REC_VOICES, voiceDirs, playVoiceSample, onRecFail } from './tts.js';
import { speechText, splitSentences } from './speechtext.js';
import { mountVoicePacks, packState, offerPack } from './voicepack.js';

const escA = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
// Lucide sliders-horizontal (ISC)
const TUNE = `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>`;
const SAMPLE = 'כך נשמעת ההקראה. לפני צומת מאטים, ומסתכלים לשני הצדדים.';

// דוגמה לקול המכשיר שנבחר (גם כשהקול המוקלט פעיל)
const deviceSample = () => { const v = currentVoice(); speakChunks([speechText(SAMPLE)], v ? { voice: v } : {}); };

// ---------------------------------------------------------------- כפתורים
export function sayBtn(label = 'הקראה', { target, tune = true, text = false, cls = '', bcls = '' } = {}) {
  if (!ttsSupported()) return '';
  return `<span class="rdc ${text ? 'txt' : ''} ${cls}" data-read-skip><button class="rdb ${bcls}" type="button" data-rdb aria-pressed="false" aria-label="${escA(label)}" title="${escA(label)} (לחיצה ארוכה: הגדרות קול)"${target ? ` data-read-target="${escA(target)}"` : ''}>${ic('volume-2')}${text ? `<span>${escA(label)}</span>` : ''}</button>${tune ? tuneBtn() : ''}</span>`;
}
export const tuneBtn = () => ttsSupported() ? `<button class="rdt" type="button" data-rdt aria-haspopup="dialog" aria-label="מהירות, גובה וסוג הקול" title="מהירות, גובה וסוג הקול">${TUNE}</button>` : '';

// ---------------------------------------------------------------- איסוף הטקסט מה-DOM, עם מיפוי להדגשה
const SKIP = '[data-read-skip], .btn, .chip, .back, .termhint, .mk, .hidden, [hidden], [aria-hidden="true"], svg, script, style, textarea, input, select, noscript, img, canvas, iframe, video, .rdpop, .delaybar, .delaytxt';
function isBlock(el) {
  const d = getComputedStyle(el).display;
  return !(d === 'inline' || d === 'contents' || d.startsWith('inline'));
}
function collect(root) {
  const blocks = [];
  const open = el => { const b = { el, parts: [] }; blocks.push(b); return b; };
  const walk = (node, cur) => {
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) { cur.parts.push({ node: ch, text: ch.data }); continue; }
      if (ch.nodeType !== 1 || ch.matches(SKIP)) continue;
      if (ch.hasAttribute('data-read-text')) { cur.parts.push({ node: null, text: ` ${ch.getAttribute('data-read-text')} ` }); continue; }
      const d = getComputedStyle(ch).display;
      if (d === 'none') continue;
      if (isBlock(ch)) { walk(ch, open(ch)); cur = open(cur.el); }
      // inline-block (תגית, מונח): מילה נפרדת
      else if (d !== 'inline' && d !== 'contents') { cur.parts.push({ node: null, text: ' ' }); cur = walk(ch, cur); cur.parts.push({ node: null, text: ' ' }); }
      else cur = walk(ch, cur);
    }
    return cur;
  };
  walk(root, open(root));
  // קטעים: לכל גוש – משפטים, עם מיקום בטקסט לצורך הדגשה
  const segs = [];
  for (const b of blocks) {
    let full = ''; const map = [];
    for (const p of b.parts) { map.push({ node: p.node, at: full.length, len: p.text.length }); full += p.text; }
    if (!/[\p{L}\p{N}]/u.test(full)) continue;
    for (const r of splitSentences(full)) {
      const say = speechText(full.slice(r.start, r.end));
      if (/[\p{L}\p{N}]/u.test(say)) segs.push({ el: b.el, map, start: r.start, end: r.end, say });
    }
  }
  return segs;
}
function targetsOf(btn, override) {
  const sel = override || btn.getAttribute('data-read-target');
  if (!sel) { const c = btn.closest('[data-read]'); return c ? [c] : []; }
  const scope = btn.closest('[data-read-scope]') || document;
  const out = [];
  for (const s of sel.split(',').map(x => x.trim()).filter(Boolean)) {
    let list = [];
    try { list = [...scope.querySelectorAll(s)]; } catch {}
    for (const el of list) if (!out.includes(el) && !out.some(o => o.contains(el)) && !el.closest(SKIP) && getComputedStyle(el).display !== 'none' && !el.closest('details:not([open])')) out.push(el);
  }
  return out;
}
export const textOf = (els) => (Array.isArray(els) ? els : [els]).flatMap(collect).map(s => s.say);

// ---------------------------------------------------------------- הדגשה
const HL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';
let lit = null;
function unlight() {
  if (lit?.isConnected) lit.classList.remove('rd-on');
  lit = null;
  if (HL) CSS.highlights.delete('rd');
}
function rangeOf(seg) {
  const at = off => { for (const m of seg.map) if (m.node && off >= m.at && off <= m.at + m.len) return [m.node, off - m.at]; return null; };
  let a = null, b = null;
  for (let o = seg.start; o < seg.end && !a; o++) a = at(o);
  for (let o = seg.end; o > seg.start && !b; o--) b = at(o);
  if (!a || !b || !a[0].isConnected || !b[0].isConnected) return null;
  try { const r = new Range(); r.setStart(a[0], Math.min(a[1], a[0].length)); r.setEnd(b[0], Math.min(b[1], b[0].length)); return r.collapsed ? null : r; } catch { return null; }
}
function light(seg) {
  unlight();
  if (state.settings.ttsHi === false || !seg.el.isConnected) return;
  // קטע בתוך <details> סגור: פותחים כדי שיראו מה מוקרא
  for (let d = seg.el.closest('details:not([open])'); d; d = d.parentElement?.closest('details:not([open])')) d.open = true;
  const r = HL ? rangeOf(seg) : null;
  if (r) CSS.highlights.set('rd', new Highlight(r));
  else { lit = seg.el; lit.classList.add('rd-on'); }
  const box = (r || seg.el).getBoundingClientRect();
  if (box.height && (box.top < 64 || box.bottom > innerHeight - 90)) seg.el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.theme === 'car' ? 'auto' : 'smooth' });
}

// ---------------------------------------------------------------- הפעלה / עצירה
let cur = null, mine = false; // הכפתור שמקריא כרגע
function setBtn(b, on) { if (!b) return; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.closest('.rdc')?.classList.toggle('on', on); }
function reset() { setBtn(cur, false); cur = null; unlight(); }
onSpeechState(on => { if (on && !mine) reset(); if (!on) reset(); });
let warned = false;
function warnVoice() {
  if (warned || recOn() || hebrewVoices().length) return;
  warned = true;
  toast('לא נמצא קול עברי במכשיר, ולכן ההקראה עלולה להישמע במבטא זר. אפשר להוסיף קול עברי בהגדרות הטלפון (ההוראות באפליקציה: הגדרות ← כל ההגדרות ← הקראה בקול).', 'warn', 6000);
}
// ---------------------------------------------------------------- הודעות: מתי קול המכשיר הוא באמת אפשרות
function sheet(id, html) {
  document.getElementById(id)?.remove();
  const d = document.createElement('dialog'); d.id = id; d.className = 'sheet'; d.setAttribute('aria-labelledby', id + '-h');
  d.innerHTML = `<div class="sheet-in vsh-in"><button class="x" type="button" data-x aria-label="סגירה">${ic('x')}</button>${html}</div>`;
  document.body.appendChild(d);
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  return d;
}
const tip = html => `<p class="vsh-tip"><span aria-hidden="true">💡</span><span>${html}</span></p>`;
// auto: ההקראה הופעלה לבד (הקראה אוטומטית) – לא קופץ חלון באמצע שאלה, רק הודעה קצרה פעם אחת
let auto = false, autoTold = false;
onRecFail(again => {
  const p = packState(), net = navigator.onLine === false;
  offerPack();
  if (auto) { if (!autoTold) { autoTold = true; toast('אין רשת, והקול של יעל לא מותקן בטלפון. לחיצה על הרמקול מציגה את האפשרויות.', 'info', 5000); } return; }
  const why = p.s === 'part' ? `הורדת הקול נעצרה ב-<bdi>${p.pct}%</bdi>, ולכן הוא עוד לא פועל בלי קליטה. ${net ? 'כשתהיה רשת, ממשיכים את ההורדה מדף הבית.' : 'צריך להמשיך את ההורדה.'}`
    : p.s === 'ready' ? 'הקטע הזה לא נכלל בחבילה שהורדת. אפשר להחליף חבילה בהגדרות.'
    : `מורידים את הקול פעם אחת, והוא פועל גם בלי קליטה.${net ? ' כשתהיה רשת, תופיע תזכורת בדף הבית.' : ''}`;
  const d = sheet('vfail', `<h2 id="vfail-h">${net ? 'אין רשת כרגע' : 'הקול לא נטען'}</h2><p>יעל לא יכולה להקריא את הקטע הזה.</p>${tip(why)}
    ${net ? '' : `<a class="btn wide" href="#settings/voice" data-x>${p.s === 'part' ? 'המשך ההורדה' : 'הורדת הקול'}</a>`}
    ${again && hebrewVoices().length ? `<button class="btn wide${net ? '' : ' ghost'}" type="button" data-dev>להקריא עכשיו בקול המכשיר</button>` : ''}
    <button class="btn wide quiet" type="button" data-x>בלי הקראה</button>`);
  d.querySelector('[data-dev]')?.addEventListener('click', () => { d.close(); again(); });
});
// מי ששוקל לעבור לקול המכשיר: קודם רואה מה ההבדל, ושאפשר להוריד
function askDevice(onYes, onNo) {
  const p = packState(); let yes = false;
  const d = sheet('vdev', `<h2 id="vdev-h">לעבור לקול המכשיר?</h2><p>זה הקול שמותקן בטלפון. הוא נשמע מלאכותי יותר, ולפעמים טועה בניקוד ובמספרים.</p>
    ${p.s === 'ready' ? tip('הקול של יעל כבר מותקן אצלך, ופועל גם בלי קליטה.') : tip(p.s === 'part' ? `אם הסיבה היא קליטה: הורדת הקול של יעל כבר ב-<bdi>${p.pct}%</bdi>. עדיף לסיים אותה.` : 'אם הסיבה היא קליטה: אפשר להוריד את יעל פעם אחת, והיא תקריא גם בלי רשת.')}
    <button class="btn wide" type="button" data-x>${p.s === 'ready' ? 'להישאר עם יעל' : 'להורדת הקול של יעל'}</button>
    <button class="btn wide ghost" type="button" data-dev>לעבור לקול המכשיר</button>`);
  d.querySelector('[data-dev]').addEventListener('click', () => { yes = true; d.close(); });
  d.addEventListener('close', () => yes ? onYes() : onNo());
}

// מקריא את מה שהכפתור מצביע עליו. נגיעה שנייה באותו כפתור – עוצרת
export function sayFrom(btn, override) {
  if (!btn?.isConnected) return false;
  if (cur === btn && speaking()) { stop(); return false; }
  const els = targetsOf(btn, override), segs = els.flatMap(collect);
  if (!segs.length) { toast('אין כאן טקסט להקראה.', 'info', 2500); return false; }
  warnVoice();
  reset();
  mine = true;
  const ok = speakChunks(segs.map(s => s.say), { onchunk: i => light(segs[i]), onend: () => reset() });
  mine = false;
  if (ok) { cur = btn; setBtn(btn, true); }
  return ok;
}
// הקראה אוטומטית (שאלה/הסבר): רק כשיש קול עברי, ולא מעל הקראה שהמשתמש הפעיל
export function autoSay(btn, override) {
  if (!btn || (!recOn() && !hebrewVoices().length)) return false;
  auto = true; const ok = sayFrom(btn, override); auto = ok; return ok;
}

// ---------------------------------------------------------------- פאנל קול מהיר
const RATES = [0.7, 0.85, 1, 1.15, 1.3, 1.5];
const PITCHES = [[0.7, 'נמוך'], [0.85, 'נמוך מעט'], [1, 'רגיל'], [1.15, 'גבוה מעט'], [1.3, 'גבוה']];
const near = (list, v) => list.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
const voiceTag = v => `${v.localService === false ? 'דורש רשת' : 'עובד גם בלי רשת'}${voiceGender(v) ? ' · ' + voiceGender(v) : ''}`;
const prettyName = n => String(n).replace(/^Microsoft\s+/i, '').replace(/\s*-\s*Hebrew.*$/i, '').replace(/\s*\(Hebrew.*?\)/i, '').replace(/\s*Online\s*\((Natural|Neural)\)/i, ' – טבעי').trim();
function voiceOptions() {
  const vs = hebrewVoices(), sel = state.settings.ttsVoice || '', now = currentVoice();
  return `<option value="" ${sel ? '' : 'selected'}>אוטומטי${now ? ` (עכשיו: ${escA(prettyName(now.name))})` : ' – הטוב ביותר'}</option>`
    + vs.map(v => `<option value="${escA(v.name)}" ${v.name === sel ? 'selected' : ''}>${escA(prettyName(v.name))} · ${voiceTag(v)}</option>`).join('');
}
function popHTML() {
  const o = ttsOpts(), vs = hebrewVoices(), r = near(RATES, o.rate), p = near(PITCHES.map(x => x[0]), o.pitch);
  return `<div class="rdp-h"><b>הקול</b><button class="x" type="button" data-rdp-close aria-label="סגירה">${ic('x')}</button></div>
    <div class="rdp-l" id="rdp-r">מהירות</div>
    <div class="seg rdp-seg" role="group" aria-labelledby="rdp-r">${RATES.map(v => `<button type="button" data-set="ttsRate" data-v="${v}" aria-pressed="${v === r}" class="${v === r ? 'on' : ''}"><bdi>×${v}</bdi></button>`).join('')}</div>
    ${recOn() ? '' : `<div class="rdp-l" id="rdp-p">גובה הקול</div>
    <div class="seg rdp-seg" role="group" aria-labelledby="rdp-p">${PITCHES.map(([v, t]) => `<button type="button" data-set="ttsPitch" data-v="${v}" aria-pressed="${v === p}" class="${v === p ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${vs.length ? `<label class="rdp-l" for="rdp-v">קול המכשיר</label><select id="rdp-v" class="field rdp-v">${voiceOptions()}</select>` : ''}`}
    ${recOn() ? `<a class="rdp-more" href="#settings/voice">${packState().s === 'ready' ? 'הקול מותקן בטלפון' : packState().s === 'part' ? 'המשך הורדת הקול' : 'הורדת הקול לשימוש בלי קליטה'} ${ic('chevron-left')}</a>` : ''}
    <a class="rdp-more" href="#settings/tts">כל הגדרות ההקראה ${ic('chevron-left')}</a>`;
}
let pop = null;
export function closeTune() { pop?.remove(); pop = null; }
export function openTune(anchor) {
  closeTune();
  pop = document.createElement('div');
  pop.className = 'rdpop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'הגדרות קול להקראה');
  pop.innerHTML = popHTML();
  document.body.appendChild(pop);
  const place = () => {
    if (!pop || !anchor.isConnected) return;
    const r = anchor.getBoundingClientRect(), w = Math.min(340, innerWidth - 24);
    pop.style.width = w + 'px';
    pop.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
    const below = r.bottom + 10 + pop.offsetHeight < innerHeight;
    pop.style.top = (below ? r.bottom + 8 : Math.max(12, r.top - pop.offsetHeight - 8)) + scrollY + 'px';
  };
  place();
  pop.addEventListener('click', e => {
    if (e.target.closest('[data-rdp-close]')) return closeTune();
    if (e.target.closest('.rdp-more')) return closeTune();
    const b = e.target.closest('[data-set]');
    if (!b) return;
    state.settings[b.dataset.set] = +b.dataset.v; save();
    b.parentElement.querySelectorAll('button').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    speak(SAMPLE);
  });
  pop.querySelector('#rdp-v')?.addEventListener('change', e => { setVoice(e.target.value); deviceSample(); });
  pop.querySelector('button[aria-pressed="true"]')?.focus({ preventScroll: true });
}
function setVoice(name) {
  if (name) state.settings.ttsVoice = String(name).slice(0, 100); else delete state.settings.ttsVoice;
  save();
}

// ---------------------------------------------------------------- מאזינים גלובליים (פעם אחת)
if (typeof document !== 'undefined') {
  let press = null, suppress = null;
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('[data-rdb]');
    if (pop && !e.target.closest?.('.rdpop, [data-rdt]')) closeTune();
    if (!b) return;
    clearTimeout(press?.t);
    press = { b, t: setTimeout(() => { suppress = b; if (document.documentElement.dataset.theme !== 'night') navigator.vibrate?.(15); openTune(b); }, 520) };
  });
  const cancel = () => { clearTimeout(press?.t); press = null; };
  ['pointerup', 'pointercancel', 'pointerleave', 'scroll'].forEach(ev => document.addEventListener(ev, cancel, { passive: true, capture: ev === 'scroll' }));
  document.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-rdb]')) e.preventDefault(); });
  document.addEventListener('click', e => {
    const t = e.target.closest?.('[data-rdt]');
    if (t) { e.preventDefault(); e.stopPropagation(); if (pop) closeTune(); else openTune(t); return; }
    const b = e.target.closest?.('[data-rdb]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (suppress === b) { suppress = null; return; }
    auto = false; sayFrom(b);
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) { closeTune(); } });
  addEventListener('hashchange', closeTune);
}

// ---------------------------------------------------------------- הגדרות → הקראה בקול
const sw = (id, on, title, sub) => `<label class="tog"><span><b>${title}</b><small>${sub}</small></span><input type="checkbox" class="switch" id="${id}" ${on ? 'checked' : ''}></label>`;
const slider = (id, label, min, max, step, v, fmt) => `<label class="sl rds-sl"><span>${label} <output id="${id}-o">${fmt(v)}</output></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${label}"></label>`;
// ההגדרות נטענות מחדש כשרשימת הקולות של המכשיר משתנה; עם יעל זה לא רלוונטי
const F = { rate: v => `×${(+v).toFixed(2).replace(/0$/, '')}`, pitch: v => (+v).toFixed(2).replace(/0$/, ''), vol: v => Math.round(v * 100) + '%' };
// דוגמה לקול המוקלט: שאלה אמיתית מהמאגר (השאלות מוקלטות; משפט חופשי – לא)
const REC_SAMPLE = ['מהי המהירות המרבית המותרת לרכב משא שמשקלו הכולל המותר מעל 12,000 ק"ג בדרך שאינה עירונית?'];
// forceRec: הדוגמה מנגנת את הקול המוכן גם כשנבחר "קול המכשיר"
async function dropOtherVoices(keep) {
  const hold = voiceDirs(keep);
  try { const c = await caches.open('teoria-voice-v4'); for (const r of await c.keys()) { const p = new URL(r.url).pathname; if (p.includes('/voice/') && !hold.some(d => p.includes('/' + d)) && !/sample-\d\.opus$/.test(r.url)) await c.delete(r); } } catch {}
}
export async function speakRecSample() {
  await loadRec();
  try { const Q = await (await fetch('data/questions.json')).json(); const q = Q.find(x => /מהירות/.test(x.q) && /\d/.test(x.q)) || Q[0]; speak(`${q.q} אפשרות א. ${q.a[0]}`, { forceRec: true }); }
  catch { speak(REC_SAMPLE[0], { forceRec: true }); }
}
function settingsHTML() {
  const st = state.settings, o = ttsOpts(), vs = hebrewVoices(), now = currentVoice(), sel = st.ttsVoice || '';
  const missing = sel && !vs.some(v => v.name === sel);
  const off = isOffline();
  if (recOn()) return body();
  return `<div class="rds-now">${ic('volume-2')}<span>${now ? `<b>מקריא עכשיו: ${escA(prettyName(now.name))}</b><small>${voiceTag(now)}${off ? ' · אין רשת כרגע' : ''}</small>` : `<b>אין קול עברי זמין${off && vs.length ? ' בלי רשת' : ''}</b><small>${vs.length ? 'הקולות העבריים במכשיר דורשים רשת. ההקראה תחזור כשתתחבר.' : 'ההקראה תשתמש בקול ברירת המחדל של המכשיר.'}</small>`}</span></div>` + body();
  function body() { return `    ${recSupported() ? `<h3 class="rds-h">מי מקריא</h3>
    <div class="rd-voices" role="radiogroup" aria-label="מי מקריא">
      ${REC_VOICES.map(v => { const on = recOn() && recVoice() === v.id; return `<div class="rd-v${v.ready ? '' : ' soon'}"><label><input type="radio" name="rdsrc" value="rec:${v.id}" ${on ? 'checked' : ''}${v.ready ? '' : ' disabled'}><span><b>${v.name}${v.id === REC_VOICES[0].id ? ' (מומלץ)' : ''}</b><small>${v.ready ? `קול ${v.g === 'f' ? 'נשי' : 'גברי'} טבעי שהוקלט מראש, עם הגייה נכונה.` : `קול ${v.g === 'f' ? 'נשי' : 'גברי'} טבעי · בקרוב. אפשר לשמוע דוגמה.`}</small></span></label>
        <span class="rd-smp"><button class="rdprev" type="button" data-smp="${v.id}:1" aria-label="דוגמה 1 של הקול ${v.name}">${ic('play')}<small>1</small></button><button class="rdprev" type="button" data-smp="${v.id}:2" aria-label="דוגמה 2 של הקול ${v.name}">${ic('play')}<small>2</small></button></span></div>`; }).join('')}
      <div class="rd-v"><label><input type="radio" name="rdsrc" value="device" ${recOn() ? '' : 'checked'}><span><b>קול המכשיר</b><small>הקול שמותקן בטלפון. נשמע מלאכותי יותר.</small></span></label></div>
    </div>
    <div id="vdl-h"${recOn() ? '' : ' hidden'}><h3 class="rds-h">יעל גם בלי קליטה</h3></div><div id="vdl"></div>` : ''}
${recOn() ? '' : `    <h3 class="rds-h">${recSupported() ? 'קול המכשיר' : 'סוג הקול'}</h3>
    ${vs.length ? `<div class="rd-voices" role="radiogroup" aria-label="סוג הקול">
      <div class="rd-v"><label><input type="radio" name="rdv" value="" ${sel ? '' : 'checked'}><span><b>אוטומטי</b><small>הקול הטוב ביותר שזמין כרגע. בלי רשת הוא עובר לבד לקול מקומי.</small></span></label><button class="rdprev" type="button" data-prev="" aria-label="השמעת דוגמה: אוטומטי">${ic('play')}</button></div>
      ${vs.map(v => `<div class="rd-v"><label><input type="radio" name="rdv" value="${escA(v.name)}" ${v.name === sel ? 'checked' : ''}><span><b>${escA(prettyName(v.name))}</b><small><span class="rd-badge ${v.localService === false ? 'net' : 'loc'}">${v.localService === false ? 'דורש רשת' : 'עובד גם בלי רשת'}</span>${voiceGender(v) ? ` · קול ${voiceGender(v)}` : ''}</small></span></label><button class="rdprev" type="button" data-prev="${escA(v.name)}" aria-label="השמעת דוגמה: ${escA(prettyName(v.name))}">${ic('play')}</button></div>`).join('')}
    </div>${missing ? '<p class="hint">הקול שבחרת לא זמין במכשיר הזה כרגע, ולכן נבחר אוטומטית קול אחר.</p>' : ''}`
    : '<p class="hint">לא נמצא קול עברי במכשיר הזה.</p>'}
    <details class="vsh-help"${vs.length ? '' : ' open'}><summary><span aria-hidden="true">💡</span> איך מקבלים קול טוב יותר במכשיר</summary><ul><li><b>אנדרואיד:</b> הגדרות ← נגישות ← המרת טקסט לדיבור ← מנוע Google ← התקנת נתוני קול ← עברית.</li><li><b>אייפון:</b> הגדרות ← נגישות ← תוכן מוקרא ← קולות ← עברית, ולבחור בכרמית המשופרת.</li><li><b>מחשב:</b> בדפדפן Edge יש קולות טבעיים (הילה ואברי). הם דורשים רשת.</li></ul></details>`}
    <h3 class="rds-h">${recOn() ? 'מהירות ועוצמה' : 'מהירות, גובה ועוצמה'}</h3>
    ${slider('rds-rate', 'מהירות', 0.5, 1.6, 0.05, o.rate, F.rate)}
    ${recOn() ? '' : slider('rds-pitch', 'גובה הקול', 0.5, 1.5, 0.05, o.pitch, F.pitch)}
    ${slider('rds-vol', 'עוצמה', 0.1, 1, 0.05, o.volume, F.vol)}
    <div class="row"><button class="btn sm ghost" type="button" data-prev="*">${ic('volume-2')} דוגמה</button><button class="btn sm ghost" type="button" id="rds-reset">${ic('rotate-ccw')} ברירת מחדל</button></div>
    <h3 class="rds-h">הקראה אוטומטית</h3>
    ${sw('ar', !!st.autoRead, 'השאלה', 'כל שאלה מוקראת כשהיא מופיעה (עם האפשרויות, אם הן כבר גלויות).')}
    ${sw('rds-opts', !!st.readOpts, 'האפשרויות', 'כשהתשובות נפתחות, ארבע האפשרויות מוקראות.')}
    ${sw('rds-fb', !!st.readFb, 'ההסבר אחרי תשובה', 'מיד אחרי שענית: התוצאה, הכלל לזכור, למה התשובה פיתתה, וכל אפשרות.')}
    ${sw('rds-hi', st.ttsHi !== false, 'הדגשת המשפט המוקרא', 'המשפט שמוקרא מסומן, והמסך גולל אליו.')}
    <p class="hint">בכל גוש טקסט באפליקציה יש כפתור ${ic('volume-2')} להקראה. לחיצה ארוכה עליו, או על ${TUNE}, פותחת שינוי מהיר של המהירות והקול.</p>`; }
}
export function mountTtsSettings(host) {
  if (!host) return;
  if (!ttsSupported()) { host.innerHTML = '<p class="hint">הדפדפן הזה לא תומך בהקראה.</p>'; return; }
  let offPack = null;
  const render = () => { if (!host.isConnected) return; offPack?.(); host.innerHTML = settingsHTML(); offPack = mountVoicePacks(host.querySelector('#vdl')); };
  render();
  const st = state.settings;
  host.addEventListener('input', e => {
    const t = e.target; if (t.type !== 'range') return;
    const o = host.querySelector('#' + t.id + '-o'); if (o) o.textContent = (t.id === 'rds-rate' ? F.rate : t.id === 'rds-vol' ? F.vol : F.pitch)(t.value);
  });
  host.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'rdv') { setVoice(t.value); deviceSample(); render(); return; }
    if (t.name === 'rdsrc') {
      if (t.value === 'device') { askDevice(() => { st.ttsSrc = 'device'; save(); render(); deviceSample(); }, () => { render(); if (packState().s !== 'ready') host.querySelector('#vdl-h')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); return; }
      const id = t.value.slice(4), prev = recVoice(); st.ttsSrc = 'rec'; st.ttsRecVoice = id; save(); render(); speakRecSample();
      // קול אחר: ההקלטות של הקול הקודם נמחקות מהמכשיר (מקום), והקול החדש יורד לפי הצורך
      if (prev !== id) dropOtherVoices(id);
      return;
    }
    if (t.type === 'range') {
      const v = +t.value;
      if (t.id === 'rds-rate') st.ttsRate = Math.min(2, Math.max(0.5, v));
      if (t.id === 'rds-pitch') st.ttsPitch = Math.min(2, Math.max(0.5, v));
      if (t.id === 'rds-vol') st.ttsVol = Math.min(1, Math.max(0, v));
      save(); if (recOn() && t.id === 'rds-rate') speakRecSample(); else speak(SAMPLE); return;
    }
    if (t.type === 'checkbox') {
      const k = { ar: 'autoRead', 'rds-opts': 'readOpts', 'rds-fb': 'readFb', 'rds-hi': 'ttsHi' }[t.id];
      if (k) { st[k] = t.checked; save(); }
    }
  });
  host.addEventListener('click', e => {
    const smp = e.target.closest('[data-smp]')?.dataset.smp; if (smp) { const [id, n] = smp.split(':'); playVoiceSample(id, +n); return; }
    const p = e.target.closest('[data-prev]');
    if (p) {
      const name = p.dataset.prev;
      const v = name && name !== '*' ? hebrewVoices().find(x => x.name === name) : null;
      speakChunks([speechText(SAMPLE)], v ? { voice: v } : {});
      return;
    }
    if (e.target.closest('#rds-reset')) { delete st.ttsRate; delete st.ttsPitch; delete st.ttsVol; save(); render(); speak(SAMPLE); }
  });
  const off = onVoices(() => { if (!host.isConnected) return off(); if (!recOn()) render(); });
  // הגעה מ"כל הגדרות ההקראה" בפאנל המהיר: גוללים לסעיף (אחרי הגלילה לראש של הנתב)
  if (location.hash === '#settings/voice') setTimeout(() => host.querySelector('#vdl-h')?.scrollIntoView({ block: 'start' }), 60);
  if (/^#settings\/tts/.test(location.hash)) setTimeout(() => (host.closest('details') || host).scrollIntoView({ block: 'start' }), 60);
  // הקורא חייב לשחרר את המנוי ביציאה מהמסך (אחרת הוא מחזיק את ה-DOM הישן עד אירוע קולות הבא)
  return off;
}
