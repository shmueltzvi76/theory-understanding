"""Every text the app can read aloud: explanations of all questions x answers x confidence, and every screen's read buttons."""
import asyncio,json,re
from playwright.async_api import async_playwright
U='http://127.0.0.1:8126/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();c=await b.new_context(viewport={'width':390,'height':844},storage_state='st.json',service_workers='block');g=await c.new_page()
        async def app(r):
            t=open('/home/claude/app/js/app.js').read()+"\n;window.__x={feedbackHTML,FB_SAY,optionsHTML,conceptCard,C,withLogic,layersHTML};"
            await r.fulfill(body=t,content_type='application/javascript')
        await c.route('**/js/app.js*',app)
        g.on('pageerror',lambda e:print('ERR',e))
        await g.goto(U+'#more');await g.wait_for_timeout(1500)
        r=await g.evaluate("""async()=>{
 const S=await import('./js/say.js'),T=await import('./js/speechtext.js'),L=await import('./js/logic.js');
 const Q0=await (await fetch('data/questions.json')).json();const Q=Array.isArray(Q0)?Q0:(Q0.questions||Object.values(Q0));
 const box=document.createElement('article');document.querySelector('main').append(box);const main={},deep={};
 const add=(o,els,id)=>S.textOf(els).forEach(s=>T.voiceParts(s).forEach(t=>{(o[t]??=[0,id])[0]++}));
 const sel='.imgfail, .verdict, .keyrule, .lure, .block, .concept, .opts';let n=0;
 for(const q of Q){await L.prefetchLogic(q.id);
  for(let ch=0;ch<4;ch++)for(const cf of (ch===q.c?[0,2,null]:[2,null])){
   box.innerHTML=__x.feedbackHTML(q,ch,cf,ch===q.c,false,true);
   const pick=o=>{const out=[];for(const s of sel.split(','))for(const e of box.querySelectorAll(s.trim()))if(!out.includes(e)&&!out.some(x=>x.contains(e))&&!e.closest('[data-read-skip],.hidden')&&(o||!e.closest('details:not([open])')))out.push(e);return out};
   add(main,pick(false),q.id);
   if(cf===null){box.querySelectorAll('details').forEach(d=>d.open=true);add(deep,pick(true),q.id)}
  }
  if(++n%100==0)await new Promise(r=>setTimeout(r));}
 box.remove();return {main,deep,n}}""")
        json.dump(r,open('texts.json','w'),ensure_ascii=False)
        M=r['main'];D={k:v for k,v in r['deep'].items() if k not in M};B={t for t,f in json.load(open('allparts.json'))}
        for n,o in(('main',M),('deep only',D)):
            x=[k for k in o if k not in B];print(n,len(o),'to record',len(x),'chars',sum(map(len,x)))
        await b.close()
asyncio.run(main())
