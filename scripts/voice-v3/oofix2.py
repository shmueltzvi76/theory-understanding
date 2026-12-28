from orpause import *
import orpause
src=open('duel.py').read();exec(src[:src.index("o=json.load(open('scan_v3.json'))")])
D=json.load(open('oo.json'));RR=json.load(open('/home/claude/app/scripts/voice-v3/recorded.json'));A2=json.load(open('ooasr.json'))
import sys
bad=json.load(open(sys.argv[1]))
e=Eng('m3/onnx','m3/voices/noa.json')
for h in bad:
    t,x,sp,_=RR[h];n=count(x);best=None;c=0
    for k in range(8,48):
        y=re.sub(r',? ʔˈo,? ',PAT[k%4],x);a=e.gen(y,sp,crc(y)+(k//4)*7919);b,_=trim(a);b=b/abs(b).max()*.89;P=pairs(b,n,y)
        if not P:continue
        b=widen(b,P);s,g=hear(t,resample_poly(b,160,441).astype(np.float32));c+=1;s+=max(0,(' '+t+' ').count(' או ')-(' '+g+' ').count(' או '))
        if best is None or s<best[0]:best=(s,b,y,k,g)
        if s==0 or c==7:break
    print(t[:60],best and (best[0],best[3],best[4][:80]),flush=True)
    if best:
        sf.write('oo/x.wav',best[1],SR);subprocess.run(['ffmpeg','-y','-v','error','-i','oo/x.wav','-ac','1','-b:a','24k','-c:a','libopus',f'oo/{h}.opus'],check=True);D[h]=[best[2],best[3]]
json.dump(D,open('oo.json','w'),ensure_ascii=False)
