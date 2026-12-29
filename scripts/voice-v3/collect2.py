"""Texts per licence bank: fb/deep (every explanation, incl. exam review and free writing) and screens (every read button). -> texts2.json {layer:{bank:[...]}}"""
import asyncio,json,sys
from playwright.async_api import async_playwright
U='http://127.0.0.1:8126/'
FB="""async([bank])=>{
 const S=await import('./js/say.js'),T=await import('./js/speechtext.js'),L=await import('./js/logic.js');
 const Q=(await (await fetch('data/questions.json')).json()).filter(q=>q.L.includes(bank));
 const box=document.createElement('article');document.querySelector('main').append(box);const main=new Set(),deep=new Set();
 const add=(o,els)=>S.textOf(els).forEach(s=>T.voiceParts(s).forEach(t=>o.add(t)));
 const sel='.imgfail, .verdict, .keyrule, .lure, .block, .concept, .opts';let n=0;
 const pick=()=>{const out=[];for(const s of sel.split(','))for(const e of box.querySelectorAll(s.trim()))if(!out.includes(e)&&!out.some(x=>x.contains(e))&&!e.closest('[data-read-skip],.hidden')&&!e.closest('details:not([open])'))out.push(e);return out};
 const run=h=>{box.innerHTML=h;add(main,pick());const d=box.querySelectorAll('details');if(d.length){d.forEach(x=>x.open=true);add(deep,pick())}};
 for(const q of Q){await L.prefetchLogic(q.id);
  for(let ch=0;ch<4;ch++){for(const cf of (ch===q.c?[0,2,null]:[2,null]))run(__x.feedbackHTML(q,ch,cf,ch===q.c,false,true));run(__x.feedbackHTML(q,ch,null,ch===q.c,true,true));
   box.innerHTML=__x.writeVerdict(q,{level:'x',best:ch,text:'a'});add(deep,pick())}
  run(__x.feedbackHTML(q,null,null,false,true,true));
  for(const l of ['quote','idea']){box.innerHTML=__x.writeVerdict(q,{level:l,best:0,text:'a'});add(deep,pick())}
  if(++n%50==0)await new Promise(r=>setTimeout(r));}
 box.remove();return {main:[...main],deep:[...deep],n}}"""
SCR="""async()=>{const S=await import('./js/say.js'),T=await import('./js/speechtext.js');const o=new Set();
 const go=()=>document.querySelectorAll('[data-rdb]').forEach(b=>{if(b.closest('.meta'))return;S.textOf(S.__targetsOf(b)).forEach(s=>T.voiceParts(s).forEach(t=>o.add(t)))});
 go();document.querySelectorAll('details').forEach(d=>d.open=true);go();
 const N=document.querySelectorAll('.pk-dots button').length;for(let i=0;i<N;i++){document.querySelectorAll('.pk-dots button')[i].click();go()}
 return [...o]}"""
async def main():
    out=json.load(open('texts2.json')) if len(sys.argv)>1 else {'main':{},'deep':{},'screens':{}}
    async with async_playwright() as p:
        b=await p.chromium.launch();c=await b.new_context(viewport={'width':390,'height':844},storage_state='st.json',service_workers='block');g=await c.new_page()
        A='/home/claude/app/js/'
        async def app(r):await r.fulfill(body=open(A+'app.js').read()+"\n;window.__x={feedbackHTML,conceptCard,writeVerdict,C,routes,journey,stHref,state,save,own,stationSummary,SCENARIOS,setTK:v=>TK=v};",content_type='application/javascript')
        async def say(r):await r.fulfill(body=open(A+'say.js').read()+"\n;export const __targetsOf=(b)=>targetsOf(b);",content_type='application/javascript')
        await c.route('**/js/app.js*',app);await c.route('**/js/say.js*',say)
        g.on('pageerror',lambda e:print('ERR',e))
        await g.goto(U+'#more');await g.wait_for_timeout(1200)
        LS=[('A3','A3'),('A','A2'),('A','A1'),('A','A'),('B','B'),('C1','C1'),('C','C'),('C','CE'),('D','D1'),('D','D'),('1','T1')]
        for bank,l in LS:
            async def lic():
                await g.evaluate("l=>{__x.state.license=l;__x.save()}",l)
            await lic();S=set()
            fast=await g.evaluate("()=>[__x.journey().stations.length,__x.journey().stations.map(s=>s.week).at(-1)]")
            ids=await g.evaluate("""async()=>{const K=await import('./js/knowledge.js'),E=await import('./js/enrich.js'),P=await import('./js/parking.js'),H=await import('./js/hazard.js');const g=K.LICENSES.find(x=>x.id===__x.state.license).group;return {c:K.CONCEPTS.map(c=>c.id),e:E.enrichOrder(g),p:P.maneuversFor(g).map(x=>x[0]),h:H.SCENARIOS.map(s=>s.id)}}""")
            R=['learn','glossary','start/how','start','roadtest','examday','pretrip','hazard','focus','numbers','sims','lab','me','journal','plan','eve','level','exammap','more','support','share','acquired','settings']+['parking/'+x for x in ids['p']]+['enrich/'+x for x in ids['e']]+['concept/'+x for x in ids['c']]+[f'station/{i+1}' for i in range(fast[0])]+[f'station/f{i+1}' for i in range(30)]
            for r in R:
                await g.evaluate("r=>{const h='#'+r;if(location.hash===h)dispatchEvent(new HashChangeEvent('hashchange'));else location.hash=h}",r)
                await g.wait_for_timeout(60 if '/' in r else 250)
                S|=set(await g.evaluate(SCR))
            # station summary: titles, every percentage and count; hazard results: every score and reason
            S|=set(await g.evaluate("""async()=>{const T=await import('./js/speechtext.js'),o=new Set(),add=t=>T.speechChunks(t).forEach(c=>T.voiceParts(c).forEach(x=>o.add(x)));
              const S=await import('./js/say.js');const j=__x.journey();
              for(let n=1;n<=Math.max(j.stations.length,30);n++){add(`תחנה ${n} הושלמה`);add(`תחנה ${n} עוד לא הושלמה`)}
              for(let i=0;i<=100;i++)add(i+'%');for(let i=0;i<=60;i++)add(String(i));for(const c of Object.values(__x.C))add(c.title);for(const s of j.stations)add(s.title);
              ['נכון בניסיון הראשון','טעויות שתוקנו','עוד לתקן בתחנה','מה אתה כבר יודע','מה עוד חלש'].forEach(add);
              for(let w=1;w<=12;w++){const d=document.createElement('div');d.innerHTML=`<a class="panel tint-amber jr-soft"><span><b>סיימת את שבוע ${w}</b><br><small>עכשיו: בוחן שבוע ${w} קצר, שאלות מתחנות השבוע בתנאי מבחן.</small></span></a>`;document.querySelector('main').append(d);S.textOf(d).forEach(s=>T.voiceParts(s).forEach(x=>o.add(x)));d.remove()}
              const src=await(await fetch('js/hazard.js')).text(),W=['לחיצות לפני שהופיע רמז נחשבות ניחוש.','זיהית מאוחר מדי – הסכנה כבר התממשה.','לא זיהית את הסכנה.','זיהוי מוקדם – בדיוק כמו נהג מנוסה.','זיהית, אבל אפשר מוקדם יותר: הרמז הופיע לפני הסכנה עצמה.','זיהית ממש ברגע האחרון.','זיהית את הרמז, אבל ירדה נקודה על לחיצה לפני שהופיע רמז – זה ניחוש, לא זיהוי.','זיהית את הרמז, אבל ירדו 2 נקודות על לחיצות לפני שהופיע רמז – זה ניחוש, לא זיהוי.'];
              const d=document.createElement('div');document.querySelector('main').append(d);
              for(const w of W)for(let n=0;n<6;n++){d.innerHTML=`<div class="verdict ok"><div><span class="num">${n}/5</span> ${w}</div></div>`;S.textOf(d).forEach(s=>T.voiceParts(s).forEach(x=>o.add(x)))}
              d.innerHTML=`<div class="verdict warn"><div>התרחיש הופסק – נסה שוב.<br><span>האפליקציה עברה לרקע באמצע התרחיש, ולכן התוצאה לא נשמרה.</span></div></div>`;S.textOf(d).forEach(s=>T.voiceParts(s).forEach(x=>o.add(x)));
              const H=await import('./js/hazard.js');for(const sc of H.SCENARIOS){d.innerHTML=`<section class="block"><h3>מה היה צריך לראות</h3><div class="sa"><span class="lbl">הרמז</span><p>${sc.cue}</p></div><div class="sa"><span class="lbl">המשמעות</span><p>${sc.meaning}</p></div><div class="sa"><span class="lbl">מה עלול לקרות</span><p>${sc.predict}</p></div><div class="sa"><span class="lbl">מה עושים</span><p>${sc.act}</p></div></section>`;S.textOf(d).forEach(s=>T.voiceParts(s).forEach(x=>o.add(x)))}
              d.innerHTML='<p class="hint imgfail">התמונה לא נטענה, ולכן התשובה לא נספרה.</p>';S.textOf(d).forEach(s=>T.voiceParts(s).forEach(x=>o.add(x)));d.remove();
              ['כך נשמעת ההקראה. לפני צומת מאטים, ומסתכלים לשני הצדדים.','כך נשמעת ההקראה במהירות הזו.'].forEach(add);return [...o]}"""))
            out['screens'][bank]=sorted(set(out['screens'].get(bank,[]))|S)
            r=await g.evaluate(FB,[bank])
            for k in('main','deep'):out[k][bank]=sorted(set(out[k].get(bank,[]))|set(r[k]))
            print(l,r['n'],len(S),len(out['main'][bank]),len(out['deep'][bank]),flush=True);json.dump(out,open('texts2.json','w'),ensure_ascii=False)
        await b.close()
asyncio.run(main())
