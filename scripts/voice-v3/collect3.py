"""Explanation texts by question topic: {topic:{e:[shown right away], d:[only inside the opened deep-dive]}}"""
import asyncio,json,re
src=open('collect2.py').read()
from playwright.async_api import async_playwright
FB=re.search(r'FB="""(.*?)"""',src,re.S)[1].replace("async([bank])","async([tp])").replace("q.L.includes(bank)","q.t===tp").replace("run(__x.feedbackHTML(q,ch,null,ch===q.c,true,true));","").replace("run(__x.feedbackHTML(q,null,null,false,true,true));","{box.innerHTML=__x.feedbackHTML(q,null,null,false,true,true);add(deep,pick())}")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();c=await b.new_context(viewport={'width':390,'height':844},storage_state='st.json',service_workers='block');g=await c.new_page()
        async def app(r):await r.fulfill(body=open('/home/claude/app/js/app.js').read()+"\n;window.__x={feedbackHTML,writeVerdict};",content_type='application/javascript')
        await c.route('**/js/app.js*',app);await g.goto('http://127.0.0.1:8126/#more');await g.wait_for_timeout(1500);O={}
        T=await g.evaluate("async()=>[...new Set((await(await fetch('data/questions.json')).json()).map(q=>q.t))]");print(T,flush=True)
        for t in T:
            r=await g.evaluate(FB,[t]);O[t]={'e':r['main'],'d':r['deep']};print(t,r['n'],len(r['main']),len(r['deep']),flush=True)
        json.dump(O,open('topics.json','w'),ensure_ascii=False);await b.close()
asyncio.run(main())
