"""Resumable recorder: python rec3.py <worker> <of>. Writes full/<hash>-1.opus and full/log<worker>.jsonl"""
import sys,time
from gen3 import *
from lex import Lex,LET
import re
w,of=int(sys.argv[1]),int(sys.argv[2])
V='/home/claude/app/voice/v4/yael/';O='full/';os.makedirs(O,exist_ok=True)
ap=[(p,f) for p,f in json.load(open('allparts.json'))]
opt={'אפשרות אָלֶף':'205js03b9eo-1','אפשרות בֵּית':'uc2euqrk7r-1','אפשרות דָּלֶת':'1ra04zad8db-2'}
idx={x.split('-')[0]:x for x in json.load(open(V+'index.json'))};left=set(idx.values())-{f for p,f in ap}-set(opt.values())
opt['אפשרות גִּימֶל']=left.pop();assert not left
ipa={}
for f in ['ipa_num.json']+[f'full/ipa{i}.json' for i in range(of)]:
    if os.path.exists(f):ipa.update(json.load(open(f)))
mine={}
allc=list(opt.items())+sorted(ap,key=lambda x:x[1]);J=[x for i,x in enumerate(allc) if i%of==w]
L=None;e=Eng('m3/onnx','m3/voices/noa.json');log=open(f'full/log{w}.jsonl','a');t0=time.time();n=0
num=lambda t:re.fullmatch(r'[\dספ.\-, ]+',t) is not None
for text,f in J:
    h=f.split('-')[0];out=O+h+'-1.opus'
    if os.path.exists(out):continue
    x=ipa.get(text)
    if x is None:
        L=L or Lex();x=L.ipa(text)
        if x is None:log.write(json.dumps(dict(h=h,t=text,err='align'),ensure_ascii=False)+'\n');log.flush();continue
        mine[text]=x
    x=x.replace('i- ','i ')
    if x.startswith('ʃtˈajim nekudˈa'):x='ʃ'+x
    letters=any(a.strip('.,') in LET for a in text.split());digits=bool(re.search(r'\d',text));short=len(text)<=16
    sp=1.0
    if short and (letters or digits):   # tempo of the approved clip, within limits heard as natural
        d=len(dec(V+f+'.opus',44100))/SR
        a=e.gen(x,1.0,crc(x));q=feats(a)['dur']
        sp=min(max((q-.24)/max(d-.24,.2),.95),1.15 if num(text) else 1.3)
    k,a,ft,try_=0,None,None,0
    if len(text)<=24:(k,a,ft),_=pick(e,x,sp,3)
    else:
        for k in range(4):
            a=e.gen(x,sp,crc(x)+k*7919);ft=feats(a)
            if ft['peak']>.3 and ft['voiced']>.5*ft['dur']:break
    b,_=trim(a);b=b/abs(b).max()*.89
    tmp=f'full/tmp{w}';sf.write(tmp+'.wav',b,SR);subprocess.run(['ffmpeg','-y','-v','error','-i',tmp+'.wav','-ac','1','-b:a','24k','-c:a','libopus','-f','ogg',tmp+'.o'],check=True);os.replace(tmp+'.o',out)
    log.write(json.dumps(dict(h=h,t=text,ipa=x,sp=round(sp,2),k=k,**{a_:round(b_,2) for a_,b_ in ft.items()}),ensure_ascii=False)+'\n');log.flush();n+=1
    if n%50==0:
        json.dump(mine,open(f'full/ipa{w}.json','w'),ensure_ascii=False);print(n,round((time.time()-t0)/n,2),flush=True)
json.dump(mine,open(f'full/ipa{w}.json','w'),ensure_ascii=False);print('DONE',flush=True)
