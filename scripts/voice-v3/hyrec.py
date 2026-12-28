"""python hyrec.py v25|v3 : records hy.json, transcribes in batches, retries takes whose words were not heard."""
import sys,time,difflib
from gen3 import *
v=sys.argv[1];e=Eng('m25','m25/voices/libri_female_1088.json') if v=='v25' else Eng('m3/onnx','m3/voices/noa.json')
from faster_whisper import WhisperModel
m=WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2',compute_type='int8',cpu_threads=2)
T=json.load(open('hy.json'));O=f'hy_{v}/';os.makedirs(O,exist_ok=True);S=O+'state.json';st=json.load(open(S)) if os.path.exists(S) else {}
MAP={'משא':'מסע','חד-סיטרי':'חד סטרי'}
def N(s):
    s=re.sub(r'[\u0591-\u05c7]','',s).replace('סיטרי','סטרי');s=re.sub(r'[-/–]',' ',s);s=re.sub(r'(?<=\d),(?=\d)','',s);s=re.sub(r'[^\w ]','',s).replace('חנייה','חניה').replace('חצייה','חציה').replace('משא','מסע')
    return re.sub(r'\s+',' ',s).strip()
def sim(t,a):
    x,y=N(t),N(a);r=difflib.SequenceMatcher(None,x,y,autojunk=False).ratio()
    f=difflib.SequenceMatcher(None,x[:12],y[:14],autojunk=False).ratio()*26/24   # the opening words must be there
    return round(min(r,f+.05),3)
t0=time.time()
for rnd in range(4):
    todo=[h for h in T if st.get(h,{}).get('n',0)<=rnd and st.get(h,{}).get('s',0)<.96]
    for i in range(0,len(todo),6):
        if time.time()-t0>540:json.dump(st,open(S,'w'),ensure_ascii=False);print('PAUSE',rnd,i,len(todo));sys.exit()
        A=[];pos=[];p=0;G=[]
        for h in todo[i:i+6]:
            x=T[h];k=rnd
            a=e.gen(x['ipa'],x['sp'] if v=='v3' else 1.0,crc(x['ipa'])+k*7919);f=feats(a);b,_=trim(a);b=b/abs(b).max()*.89
            y=resample_poly(b,160,441).astype(np.float32);A+=[y,np.zeros(19200,np.float32)];pos.append((p,p+len(y)/16000));p+=len(y)/16000+1.2;G.append((h,b,f,k))
        ws=[w for s in m.transcribe(np.concatenate(A),language='he',beam_size=1,word_timestamps=True)[0] for w in s.words]
        for (h,b,f,k),(s0,s1) in zip(G,pos):
            tx=''.join(w.word for w in ws if s0-.6<=(w.start+w.end)/2<s1+.6).strip();q=sim(T[h]['t'],tx) if f['peak']>.3 else 0
            o=st.get(h,{'s':-1})
            if q>o['s']:o.update(s=q,k=k,a=tx);sf.write(O+h+'.wav',b,SR)
            o['n']=rnd+1;st[h]=o
        json.dump(st,open(S,'w'),ensure_ascii=False)
print('DONE',len(st))
