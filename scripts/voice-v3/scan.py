"""python scan.py v3|v25 [hash list]: transcribe packed windows, then align the text back to each clip."""
import json,sys,os,time,re,difflib,numpy as np
from faster_whisper import WhisperModel
from lib import dec
v=sys.argv[1];D={'v3b':'/home/claude/app/voice/v5/yaelnew/','v3':'/home/claude/app/voice/v5/yaelnew/','v25':'/home/claude/app/voice/v4/yael/'}[v]
rec=json.load(open('/home/claude/app/scripts/voice-v3/recorded.json'))
F={x.split('-')[0]:x for x in (json.load(open('all5.json')) if v[:2]=='v3' else json.load(open(D+'index.json')))}
f=f'scan_{v}.json';out=json.load(open(f)) if os.path.exists(f) else {}
Q={x['id'] for x in []}
qs={y.split('-')[0] for x in json.load(open('qs.json')) for y in x['files']}
# order: questions first, then short clips, then the rest
want=json.load(open(sys.argv[2])) if len(sys.argv)>2 else sorted(F,key=lambda h:(0 if h in qs else 1,len(rec[h][0]),h))
todo=[h for h in want if h not in out]
m=WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2',compute_type='int8',cpu_threads=2)
def N(s):
    s=re.sub(r'[\u0591-\u05c7]','',s);s=re.sub(r'(?<=\d),(?=\d)','',s);s=re.sub(r'[-–/]',' ',s);s=re.sub(r'[^\w ]','',s)
    for a,b in (('חנייה','חניה'),('חצייה','חציה'),('משא','מסע'),('פנייה','פניה'),('ראייה','ראיה'),('אתו','איתו'),('עליה','עלייה')):s=s.replace(a,b)
    return re.sub(r'\s+',' ',s).strip()
def flush(c):
    a=np.concatenate([z for h,y in c for z in (y,np.zeros(9600,np.float32))])
    S=list(m.transcribe(a,language='he',beam_size=1,without_timestamps=True,condition_on_previous_text=False,temperature=0)[0])
    got=N(' '.join(s.text for s in S)).split(' ');exp=[];own=[]
    for h,y in c:
        w=N(rec[h][0]).split(' ');exp+=w;own+=[h]*len(w)
    hit={h:0 for h,_ in c};diff={h:[] for h,_ in c}
    for op,i,j,k,l in difflib.SequenceMatcher(None,exp,got,autojunk=False).get_opcodes():
        if op=='equal':
            for t in range(i,j):hit[own[t]]+=1
        elif i<j:
            x=' '.join(exp[i:j]);y=' '.join(got[k:l]);r=difflib.SequenceMatcher(None,x,y,autojunk=False).ratio()
            for h in dict.fromkeys(own[i:j]):diff[h].append([x,y,round(r,2)])
        else:diff[own[min(i,len(own)-1)]].append(['',' '.join(got[k:l]),0])
    for h,y in c:out[h]=[hit[h],own.count(h),diff[h]]
c=[];n=0;t=time.time();w=0;done=0
for h in todo:
    y=dec(D+F[h]+'.opus',16000);q=len(y)/16000+.6
    if n+q>29 and c:
        flush(c);done+=len(c);c=[];n=0;w+=1
        if w%10==0:json.dump(out,open(f+'.t','w'),ensure_ascii=False);os.replace(f+'.t',f);print(len(out),len(todo)-done,round((time.time()-t)/w,2),flush=True)
    c.append((h,y));n+=q
if c:flush(c)
json.dump(out,open(f,'w'),ensure_ascii=False);print('DONE',len(out),flush=True)
