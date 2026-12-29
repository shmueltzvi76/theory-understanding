import asyncio
from playwright.async_api import async_playwright
U='http://127.0.0.1:8126/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']);er=[]
        for l in ('B','C1','D','A'):
            c=await b.new_context(viewport={'width':390,'height':844},storage_state='st.json',service_workers='block');g=await c.new_page();g.on('pageerror',lambda e:er.append(str(e)))
            await g.add_init_script("window.__a=[];{const s=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');Object.defineProperty(HTMLMediaElement.prototype,'src',{...s,set(v){__a.push('REC');s.set.call(this,v)}});const k=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{__a.push('DEV '+u.text);k(u)};const L=localStorage.getItem('teoria-understand.v1');if(L){const o=JSON.parse(L);o.license='%s';localStorage.setItem('teoria-understand.v1',JSON.stringify(o))}}"%l)
            n=0;bad=[]
            for h in 'learn glossary start/how roadtest examday pretrip hazard parking enrich/braking station/1 station/7 concept/row-right concept/row-roundabout'.split():
                await g.goto(U+'#'+h);await g.wait_for_timeout(600)
                k=await g.evaluate("document.querySelectorAll('[data-rdb]').length")
                for i in range(min(k,8)):
                    await g.evaluate("i=>{__a.length=0;document.querySelectorAll('[data-rdb]')[i].click()}",i);await g.wait_for_timeout(250);a=await g.evaluate('__a');n+=1
                    if not a or not all(x=='REC' for x in a):bad.append((h,i,a[:2]))
            print(l,'read buttons pressed',n,'not in recorded voice',bad)
            await c.close()
        print(er);await b.close()
asyncio.run(main())
