"""python asrdir.py <dir> <list.json of [hash,text]> <out.json>: batch transcription with the same scoring as scan.py"""
import sys;src=open('scan.py').read()
d,l,f=sys.argv[1:4]
import json,re,time,os,difflib,numpy as np
from faster_whisper import WhisperModel
from lib import dec
from judge import score
L=json.load(open(l));rec={h:[t] for h,t in L};out=json.load(open(f)) if os.path.exists(f) else {}
m=WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2',compute_type='int8',cpu_threads=2)
exec(src[src.index('def N(s)'):src.index('c=[];n=0')])
c=[];n=0;t0=time.time();w=0;LIM=float(sys.argv[4]) if len(sys.argv)>4 else 1e9
for h,t in L:
    if h in out:continue
    p=[x for x in (f'{d}/{h}.opus',f'{d}/{h}-1.opus') if os.path.exists(x)]
    if not p:continue
    y=dec(p[0],16000);q=len(y)/16000+.6
    if n+q>29 and c:
        flush(c);c=[];n=0;w+=1
        if w%10==0:json.dump(out,open(f,'w'),ensure_ascii=False);print(len(out),len(L),round((time.time()-t0)/w,1),flush=True)
        if time.time()-t0>LIM:break
    c.append((h,y));n+=q
if c:flush(c)
json.dump(out,open(f,'w'),ensure_ascii=False);b=[(score(v),h) for h,v in out.items() if score(v)>0];print('DONE',len(out),'suspect',len(b))
