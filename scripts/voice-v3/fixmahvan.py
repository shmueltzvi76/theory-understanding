"""מחוון / מטפה / מברז: right vowels, then the clearest of up to 3 v3 takes (file name bump)."""
import sys,subprocess,time
src=open('duel.py').read();exec(src[:src.index("o=json.load(open('scan_v3.json'))")])
FIX=[(r'miχvˈan',r'maχvˈan'),(r'meχvan',r'maχvan'),(r'meχvˈan',r'maχvˈan'),(r'bamatpˈa\b','bamatpˈe'),(r'\bmatapˈej','matpˈej'),(r'mibaʁˈez','mavʁˈez')]
P='/home/claude/app/scripts/voice-v3/recorded.json';RR=json.load(open(P));al=json.load(open('all5.json'));pos={x.split('-')[0]:i for i,x in enumerate(al)}
done=json.load(open('fixm.json')) if os.path.exists('fixm.json') else {}
T=[]
for h,(t,ipa,sp,k) in RR.items():
    if h in done or not re.search('מחוו|מטפה|מטפי|מברז',t):continue
    n=ipa
    for a,b in FIX:n=re.sub(a,b,n)
    if n!=ipa:T.append((h,t,n,sp))
print('todo',len(T),flush=True);e=Eng('m3/onnx','m3/voices/noa.json');t0=time.time()
for h,t,n,sp in T:
    best=None
    for k in range(3):
        a=e.gen(n,sp,crc(n)+k*7919);b,_=trim(a);b=b/abs(b).max()*.89;s,g=hear(t,resample_poly(b,160,441).astype(np.float32))
        if best is None or s<best[0]:best=(s,k,b,g)
        if s==0:break
    old=al[pos[h]];v=int(old.split('-')[1])+1 if '-' in old else 2;nm=f'{h}-{v}'
    sf.write('duel/x.wav',best[2],SR);subprocess.run(['ffmpeg','-y','-v','error','-i','duel/x.wav','-ac','1','-b:a','24k','-c:a','libopus',A+f'v5/yaelnew/{nm}.opus'],check=True)
    if os.path.exists(A+f'v5/yaelnew/{old}.opus') and old!=nm:os.remove(A+f'v5/yaelnew/{old}.opus')
    al[pos[h]]=nm;RR[h]=[t,n,sp,best[1]];done[h]=[best[0],best[3]]
    json.dump(al,open('all5.json','w'));json.dump(RR,open(P,'w'),ensure_ascii=False);json.dump(done,open('fixm.json','w'),ensure_ascii=False);print(len(done),best[0],t[:60],'|',best[3][:60] if best[0] else '',flush=True)
print('DONE',round(time.time()-t0))
