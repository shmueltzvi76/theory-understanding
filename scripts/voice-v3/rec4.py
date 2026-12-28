"""Record explanation sentences in v3 (resumable, question order). python rec4.py <seconds>"""
import sys,time
from orpause import *
from lex import LET
O='full4/';os.makedirs(O,exist_ok=True);T0=time.time();LIM=float(sys.argv[1]);W,OF=int(sys.argv[2]),int(sys.argv[3])
H=json.load(open('hash4.json'));f=f'rec4_{W}.json';D=json.load(open(f)) if os.path.exists(f) else {}
if W==0 and not D and os.path.exists('rec4.json'):D=json.load(open('rec4.json'))
OLD=json.load(open('rec4.json'))
I=json.load(open('ipa4fix.json'));e=Eng('m3/onnx','m3/voices/noa.json');n=0
TX=json.load(open('texts.json'))['main']
for i,(t,x) in enumerate(I.items()):
    h=H[t]
    if i%OF!=W or t not in TX or not x:continue
    if (h in D and (D[h][1]==x or count(x))) or (h in OLD and (OLD[h][1]==x or count(x))):continue
    if time.time()-T0>LIM:break
    letters=any(a.strip('.,') in LET for a in t.split());sp=1.0
    if len(t)<=16 and letters:sp=.8
    r=take(e,x,sp) if count(x) else None;y=x;k=0
    if r:b,y,k,_=r
    else:
        S=[]
        for k in range(4):
            a=e.gen(x,sp,crc(x)+k*7919);q=feats(a)
            S.append((q['peak']>.3 and q['voiced']>.5*q['dur'],k,a))
            if S[-1][0] and (len(t)>12 or k>=1):break
        k,a=max(S,key=lambda s:(s[0],-s[1]))[1:];b,_=trim(a);b=b/abs(b).max()*.89
    sf.write(O+f'x{W}.wav',b,SR);subprocess.run(['ffmpeg','-y','-v','error','-i',O+f'x{W}.wav','-ac','1','-b:a','24k','-c:a','libopus','-f','ogg',O+f'x{W}.o'],check=True);os.replace(O+f'x{W}.o',f'{O}{h}-1.opus')
    D[h]=[t,y,sp,k];n+=1
    if n%50==0:json.dump(D,open(f+'.t','w'),ensure_ascii=False);os.replace(f+'.t',f);print(len(D),round((time.time()-T0)/n,2),flush=True)
json.dump(D,open(f+'.t','w'),ensure_ascii=False);os.replace(f+'.t',f);print('DONE',len(D),flush=True)
