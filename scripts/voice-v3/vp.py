import asyncio
from playwright.async_api import async_playwright
U='http://127.0.0.1:8126/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']);er=[]
        c=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,storage_state='st.json');g=await c.new_page()
        g.on('pageerror',lambda e:er.append(str(e)));g.on('console',lambda m:er.append(m.text) if m.type=='error' else None)
        await g.goto(U+'#home');await g.wait_for_timeout(2500)
        await g.goto(U+'#settings/voice');await g.wait_for_selector('.vp-row',timeout=20000);await g.wait_for_timeout(600);await g.screenshot(path='vp1.png')
        T=lambda:g.evaluate("document.querySelector('#vdl').innerText.replace(/\\n+/g,' | ')")
        N=lambda:g.evaluate("caches.open('teoria-voice-v4').then(c=>c.keys()).then(k=>k.filter(r=>r.url.endsWith('.opus')).length)")
        print(await T())
        await g.click('[data-t=law]');await g.click('[data-t=signs]');await g.click('[data-t=safety]');print('vehicle only:',await T())
        await g.select_option('#vp-lic','A3');print('A3:',await T())
        await g.click('[data-vp=go]');await g.wait_for_timeout(700);print('running:',await T());await g.screenshot(path='vp2.png')
        await g.evaluate("location.hash='#glossary'");await g.wait_for_timeout(9000);print('after leaving, saved',await N())
        await g.evaluate("location.hash='#settings/voice'");await g.wait_for_selector('.vp-row');await g.wait_for_timeout(500);print('back:',await T());await g.screenshot(path='vp3.png')
        # stop + resume
        await g.select_option('#vp-lic','B');await g.click('[data-t=law]');await g.click('[data-l="1"]');await g.click('[data-vp=go]');await g.wait_for_timeout(1500);await g.click('[data-vp=stop]');await g.wait_for_timeout(1200);n=await N();print('stopped:',n,await T());await g.screenshot(path='vp4.png')
        # offline: a downloaded A3 question plays from the recording; then trim
        await g.evaluate("()=>{window.__a=[];const s=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');Object.defineProperty(HTMLMediaElement.prototype,'src',{...s,set(v){__a.push('REC '+v);s.set.call(this,v)}});const k=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{__a.push('DEV '+u.text);k(u)}}")
        await c.set_offline(True)
        await g.evaluate("async()=>{const Q=await(await fetch('data/questions.json')).json();const t=await import('./js/tts.js');t.speak(Q.find(q=>q.L.includes('A3')).q)}");await g.wait_for_timeout(2500);print('offline:',await g.evaluate('__a'))
        await c.set_offline(False)
        await g.select_option('#vp-lic','A3');await g.click('[data-vp=trim]');await g.wait_for_timeout(1500);print('trimmed:',await N(),await T())
        await g.evaluate("location.hash='#practice'");await g.wait_for_timeout(1200)
        print('overflow',await g.evaluate('document.documentElement.scrollWidth'));print('errors',er);await b.close()
asyncio.run(main())
