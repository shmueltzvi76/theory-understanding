"""Every suspect clip: hear the v3 clip again on its own, then 2.5, then new v3 takes. The first clean one wins, otherwise the best score."""
import sys,time,shutil
from gen3 import *
from judge import score,real,R
from faster_whisper import WhisperModel
import importlib.util
src=open('scan.py').read();exec(src[src.index('def N(s)'):src.index('def flush')])
m=WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2',compute_type='int8',cpu_threads=2)
A='/home/claude/app/voice/';i5={x.split('-')[0]:x for x in json.load(open('all5.json'))};i4={x.split('-')[0]:x for x in json.load(open(A+'v4/yael/index.json'))}
def hear(t,y):
    got=N(' '.join(s.text for s in m.transcribe(np.concatenate([np.zeros(4800,np.float32),y,np.zeros(8000,np.float32)]),language='he',beam_size=5,without_timestamps=True,temperature=0)[0])).split(' ');exp=N(t).split(' ');d=[]
    for op,i,j,k,l in difflib.SequenceMatcher(None,exp,got,autojunk=False).get_opcodes():
        if op!='equal':x=' '.join(exp[i:j]);z=' '.join(got[k:l]);d.append([x,z,0])
    return score([0,1,d]),' '.join(got)
import difflib
o=json.load(open('scan_v3.json'));f='duel.json';D=json.load(open(f)) if os.path.exists(f) else {}
S=[h for s,h in sorted(((score(v),h) for h,v in o.items()),reverse=True) if s>0 and not re.fullmatch(r'[\d.,:\- סע]+',R[h][0])]
print(len(o),'suspects',len(S),flush=True);os.makedirs('duel',exist_ok=True);e=None;t0=time.time()
for h in S:
    if h in D:continue
    if time.time()-t0>7000:print('PAUSE',len(D));break
    t,ipa,sp,_=R[h];r={}
    r['v3']=hear(t,dec(A+'v5/yaelnew/'+i5[h]+'.opus',16000))
    if r['v3'][0]>0:r['v25']=hear(t,dec(A+'v4/yael/'+i4[h]+'.opus',16000))
    if min(x[0] for x in r.values())>0:
        e=e or Eng('m3/onnx','m3/voices/noa.json')
        for k in range(20,24):
            a=e.gen(ipa,sp,crc(ipa)+k*7919);b,_=trim(a);b=b/abs(b).max()*.89;r[f'n{k}']=hear(t,resample_poly(b,160,441).astype(np.float32))
            if r[f'n{k}'][0]==0 or r[f'n{k}'][0]<min(x[0] for n,x in r.items() if n!=f'n{k}'):sf.write(f'duel/{h}-{k}.wav',b,SR)
            if r[f'n{k}'][0]==0:break
    w=min(r,key=lambda n:(r[n][0],list(r).index(n)));D[h]=dict(w=w,r=r)
    json.dump(D,open(f,'w'),ensure_ascii=False)
else:print('DONE',len(D))
import collections;print(collections.Counter(x['w'][:2] for x in D.values()))
