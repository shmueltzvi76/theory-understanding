"""Re-record every clip with the word 'או' with an audible pause on both sides. Resumable."""
import time
from orpause import *
R=json.load(open('/home/claude/app/scripts/voice-v3/recorded.json'));f='oo.json';D=json.load(open(f)) if os.path.exists(f) else {}
e=Eng('m3/onnx','m3/voices/noa.json');J=[h for h,v in R.items() if count(v[1]) and h not in D];t0=time.time()
for i,h in enumerate(J):
    t,x,sp,k=R[h];r=take(e,x,sp)
    if r:
        sf.write('oo/x.wav',r[0],SR);subprocess.run(['ffmpeg','-y','-v','error','-i','oo/x.wav','-ac','1','-b:a','24k','-c:a','libopus',f'oo/{h}.opus'],check=True);D[h]=[r[1],r[2]]
    else:D[h]=None
    if i%20==0:json.dump(D,open(f,'w'),ensure_ascii=False);print(len(D),round((time.time()-t0)/(i+1),2),flush=True)
json.dump(D,open(f,'w'),ensure_ascii=False);print('DONE',len(D),sum(v is None for v in D.values()),flush=True)
