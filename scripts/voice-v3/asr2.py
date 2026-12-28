import json,re,random,time,os,numpy as np
from faster_whisper import WhisperModel
from lib import dec
R={}
for i in (0,1):
    for l in open(f'full/log{i}.jsonl'):
        d=json.loads(l);R[d['h']]=d
random.seed(12);A=[d for d in R.values() if d['dur']>1.6];dig=[d for d in A if re.search(r'\d',d['t'])];let=[d for d in A if re.search(r'[\u05b0-\u05c7]',d['t'])];plain=[d for d in A if d not in dig and d not in let]
S=let+random.sample(dig,130)+random.sample(plain,420);S=list({d['h']:d for d in S}.values())
W=[];c=[];n=0
for d in S:
    if n+d['dur']+1.2>27:W.append(c);c=[];n=0
    c.append(d);n+=d['dur']+1.2
W.append(c);f='asr2.json';out=json.load(open(f)) if os.path.exists(f) else {}
m=WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2',compute_type='int8',cpu_threads=2);t=time.time()
for w,c in enumerate(W):
    if str(w) in out:continue
    if time.time()-t>530:break
    a=[];at=[];p=0
    for d in c:
        y=dec(f"full/{d['h']}-1.opus",16000);at.append((p,p+len(y)/16000));a+=[y,np.zeros(int(1.2*16000),np.float32)];p+=len(y)/16000+1.2
    ws=[x for s in m.transcribe(np.concatenate(a),language='he',beam_size=1,word_timestamps=True)[0] for x in s.words]
    out[str(w)]=[(d['h'],d['t'],''.join(x.word for x in ws if s-.6<=(x.start+x.end)/2<e+.6).strip()) for d,(s,e) in zip(c,at)]
    json.dump(out,open(f,'w'),ensure_ascii=False)
print(len(out),'/',len(W),len(S))
