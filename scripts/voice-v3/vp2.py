import asyncio
from playwright.async_api import async_playwright
U='http://127.0.0.1:8126/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']);er=[]
        c=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,storage_state='st.json');g=await c.new_page()
        g.on('pageerror',lambda e:er.append(str(e)))
        await c.add_init_script("window.__a=[];{const s=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');Object.defineProperty(HTMLMediaElement.prototype,'src',{...s,set(v){__a.push('REC');s.set.call(this,v)}});const k=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{__a.push('DEV');k(u)};Object.defineProperty(SpeechSynthesisUtterance.prototype,'voice',{set(){},get(){return null}});const gv=speechSynthesis.getVoices.bind(speechSynthesis);speechSynthesis.getVoices=()=>[{name:'Test Hebrew',lang:'he-IL',localService:true,default:true}]}")
        lic=lambda l:g.evaluate("async l=>{const s=await import('./js/store.js');s.state.license=l;s.save()}",l)
        T=lambda s='#vdl':g.evaluate("s=>(document.querySelector(s)?.innerText||'-').replace(/\\n+/g,' | ')",s)
        ST=lambda:g.evaluate("localStorage.getItem('teoria-voice-pack')")
        shot=lambda n:g.screenshot(path=f'q{n}.png')
        async def go(h,t=700):await g.evaluate("h=>{location.hash=h}",h);await g.wait_for_timeout(t)
        async def play(tag):
            await g.evaluate("async()=>{__a.length=0;const Q=await(await fetch('data/questions.json')).json();const t=await import('./js/tts.js');window.__q=(window.__q||0)+40;t.speak(Q.filter(q=>q.L.includes('A3'))[__q%40].q)}");await g.wait_for_timeout(1500)
            print(tag,await g.evaluate('__a'),'|',await T('#vfail'))
        await g.goto(U+'#home');await g.wait_for_timeout(2500);await lic('B')
        await go('#settings/voice',1800);print('1 none:',await T());await shot(1)
        await lic('A3');await go('#home');await go('#settings/voice',1200);print('A3:',await T())
        await g.click('.vp-o >> nth=0')
        # slow network
        n=[0]
        async def slow(r):n[0]+=1;await asyncio.sleep(.06);await r.continue_()
        await g.route('**/*?dl',slow)
        await g.click('[data-vp=go]');await g.wait_for_timeout(5000);print('2 running:',await T());await shot(2)
        await go('#home',500);print('home row:',await T('#vph'));await shot(3);await go('#settings/voice',800)
        await g.click('[data-vp=pause]');await g.wait_for_timeout(1200);print('3 paused:',await T());await shot(4);await go('#home',500);print('home row:',await T('#vph'));await shot(5)
        await c.set_offline(True);await play('partial, offline →');await shot(6)
        await g.click('[data-dev]');await g.wait_for_timeout(600);print('chose device:',await g.evaluate('__a'));await c.set_offline(False);await g.wait_for_timeout(300)
        await go('#settings/voice',1000);await g.click('[data-vp=resume]');await g.wait_for_timeout(2500)
        await c.set_offline(True);await g.wait_for_timeout(4000);print('4 net lost:',await T());await c.set_offline(False);await g.wait_for_timeout(2500);print('back online:',(await T())[:60])
        await g.reload();await g.wait_for_timeout(2500);await go('#home',300);print('5 closed+reopened:',await T('#vph'),await ST())
        await g.unroute('**/*?dl');await go('#settings/voice',1200);await g.click('[data-vp=resume]')
        await g.wait_for_selector('.vp-done',timeout=60000);await g.wait_for_timeout(500);print('6 done:',await T(),await ST());await shot(7);await go('#home',500);print('home row:',repr(await T('#vph')))
        await c.set_offline(True);await play('installed, offline →');await c.set_offline(False)
        await go('#settings/voice',900);await g.click('input[value=device]');await g.wait_for_timeout(500);print('7 ask:',await T('#vdev'));await shot(8);await g.click('#vdev [data-dev]');await g.wait_for_timeout(500);await g.evaluate("document.querySelector('#rdset').scrollIntoView()");await shot(9);print('device:',(await T('#rdset'))[:400])
        await g.click('input[value="rec:yael"]');await g.wait_for_timeout(700)
        await lic('B');await go('#home');await go('#settings/voice',2500);print('8 licence changed:',await T());await shot(10);await go('#home',400);print('home row:',await T('#vph'))
        await go('#settings/voice',800);await g.click('[data-vp=change]');await g.wait_for_timeout(300) if await g.locator('[data-vp=change]').count() else None
        await go('#home',300);await go('#settings/voice',800);await g.click('[data-vp=del]');await g.click('[data-vp=del2]');await g.wait_for_timeout(1500);print('9 deleted:',await ST(),await g.evaluate('caches.keys()'))
        print('width',await g.evaluate('document.documentElement.scrollWidth'),'errors',er);await b.close()
asyncio.run(main())
