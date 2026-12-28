import sys
from plan import *
from gen3 import *
w=int(sys.argv[1]);todo=json.load(open('todo.json'));f=f'full/redo{w}.jsonl'
done={json.loads(l)['h'] for l in open(f)} if os.path.exists(f) else set()
e=Eng('m3/onnx','m3/voices/noa.json');log=open(f,'a')
for n,(h,x) in enumerate(sorted(todo.items())):
    if n%2!=w or h in done:continue
    x=re.sub(r'mˈi-$','mi',x).replace('n- ','n ').replace(';',',').replace('kˈa”s','kˈoaχ sˈus').replace('/',' ');d=R[h];sp=d['sp']
    for k in range(4):
        a=e.gen(x,sp,crc(x)+k*7919);q=feats(a)
        if q['peak']>.3 and q['voiced']>.5*q['dur']:break
    b,_=trim(a);t=f'full/tmp{w}';sf.write(t+'.wav',b/abs(b).max()*.89,SR)
    subprocess.run(['ffmpeg','-y','-v','error','-i',t+'.wav','-ac','1','-b:a','24k','-c:a','libopus','-f','ogg',t+'.o'],check=True);os.replace(t+'.o',f'full/{h}-1.opus')
    log.write(json.dumps(dict(h=h,t=d['t'],ipa=x,sp=sp,k=k,peak=q['peak'],dur=round(q['dur'],2)),ensure_ascii=False)+'\n');log.flush()
print('DONE',flush=True)
