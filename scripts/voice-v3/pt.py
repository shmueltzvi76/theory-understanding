import asyncio,json,re
from playwright.async_api import async_playwright
src=open('collect2.py').read();SCR=re.search(r'SCR="""(.*?)"""',src,re.S)[1];U='http://127.0.0.1:8126/'
async def main():
    X=json.load(open('texts2.json'));H=json.load(open('hash4.json'));A='/home/claude/app/js/';new=set()
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for bank,l in [('A3','A3'),('A','A2'),('A','A1'),('A','A'),('B','B'),('C1','C1'),('C','C'),('C','CE'),('D','D1'),('D','D'),('1','T1')]:
          for air in (None,True,False):
            c=await b.new_context(viewport={'width':390,'height':844},storage_state='st.json',service_workers='block');g=await c.new_page()
            async def say(r):await r.fulfill(body=open(A+'say.js').read()+"\n;export const __targetsOf=(b)=>targetsOf(b);",content_type='application/javascript')
            await c.route('**/js/say.js*',say)
            await g.add_init_script("{const o=JSON.parse(localStorage.getItem('teoria-understand.v1')||'{}');o.license='%s';localStorage.setItem('teoria-understand.v1',JSON.stringify(o))}"%l)
            await g.goto(U+'#pretrip');await g.wait_for_timeout(700)
            if air is not None and await g.locator('#air').count():
                await g.evaluate("v=>{const a=document.querySelector('#air');if(a.checked!==v)a.click()}",air);await g.wait_for_timeout(300)
            hs=['pretrip']+(['roadtest','parking','start/how','examday','hazard','station/1'] if air is None else [])
            for h in hs:
                if h!='pretrip':await g.goto(U+'#'+h);await g.wait_for_timeout(400)
                t=set(await g.evaluate(SCR));new|={x for x in t if x not in H};X['screens'][bank]=sorted(set(X['screens'][bank])|t)
            await c.close()
        await b.close()
    json.dump(X,open('texts2.json','w'),ensure_ascii=False);T=json.load(open('texts.json'))
    q={t for t,f in json.load(open('allparts.json'))};new-=q
    for t in new:T['deep'].setdefault(t,[1,'scr'])
    json.dump(T,open('texts.json','w'),ensure_ascii=False);print(len(new),new)
asyncio.run(main())
