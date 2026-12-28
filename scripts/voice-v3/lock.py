"""Install the compound-word fixes and the takes the user already preferred, under new file names."""
import shutil
from gen3 import *
A='/home/claude/app/voice/';N5=A+'v5/yaelnew/';N4=A+'v4/yael/'
T=json.load(open('hy.json'));rec=json.load(open('/home/claude/app/scripts/voice-v3/recorded.json'))
i5=json.load(open(N5+'index.json'));i4=json.load(open(N4+'index.json'))
def enc(w,o):subprocess.run(['ffmpeg','-y','-v','error','-i',w,'-ac','1','-ar','48000','-b:a','24k','-c:a','libopus',o],check=True)
def put(D,idx,h,w,keep):
    j=next(n for n,x in enumerate(idx) if x.split('-')[0]==h);old=idx[j];r=int(old.split('-')[1]) if '-' in old else 0
    idx[j]=f'{h}-{r+1}';enc(w,D+idx[j]+'.opus')
    if not keep:os.remove(D+old+'.opus')
# v3
e=Eng('m3/onnx','m3/voices/noa.json')
def make(ipa,sp,seed,o):
    a=e.gen(ipa,sp,seed);b,_=trim(a);sf.write(o,b/abs(b).max()*.89,SR);return a
s3=json.load(open('hy_v3/state.json'))
for h,x in T.items():
    if '/' in x['ipa']:
        x['ipa']=x['ipa'].replace('/','');make(x['ipa'],x['sp'],crc(x['ipa']),f'hy_v3/{h}.wav');s3[h]['k']=0
    put(N5,i5,h,f'hy_v3/{h}.wav',False);rec[h]=[x['t'],x['ipa'],x['sp'],s3[h]['k']]
m=json.load(open('out3/meta.json'));reg=json.load(open('reg.json'));seed={}
for q in('1','1018','1473'):            # preferred in round 1: keep the same starting noise
    h=reg[q]['file'].split('-')[0];old=m['q'+q];ipa=rec[h][1]
    a=make(ipa,1.0,old['seed'],f'tmp/l{q}.wav');print(q,ipa==old['ipa'],'same take',round(ncc(dec(f'tmp/l{q}.wav'),dec(f'pg/q{q}b.wav')),3));put(N5,i5,h,f'tmp/l{q}.wav',False);rec[h]=[rec[h][0],ipa,1.0,f"seed:{old['seed']}"]
r2=json.load(open('r2/meta.json'))
for k,h in{'02':'uc2euqrk7r','03':'1ra04zad8db','17':'21v6d0b6wri'}.items():   # preferred in round 2
    ipa=L[k][1];best=None
    for d in np.arange(-.005,.0051,.001):
        a=make(ipa,r2[k]['sp']+d,crc(ipa)+r2[k]['k']*7919,'tmp/t.wav');n=ncc(dec('tmp/t.wav'),dec(f'r2/{k}-b.wav'))
        if best is None or n>best[0]:best=(n,round(r2[k]['sp']+d,3));shutil.copy('tmp/t.wav',f'tmp/l{k}.wav')
    print(k,best);put(N5,i5,h,f'tmp/l{k}.wav',False);rec[h]=[rec[h][0],ipa,best[1],r2[k]['k']]
for n,q in((1,'1'),(2,'1473')):enc(f'tmp/l{q}.wav',N5+f'sample-{n}.opus')
json.dump(i5,open(N5+'index.json','w'),separators=(',',':'));json.dump(rec,open('/home/claude/app/scripts/voice-v3/recorded.json','w'),ensure_ascii=False,separators=(',',':'))
# 2.5: old files stay; the few takes that still came out unclear are left as they were
s25=json.load(open('hy_v25/state.json'));skip=[h for h,x in T.items() if x['t'] in('כביש דו-סטרי','כביש חד-סטרי','כביש דו-סטרי לפניך') or 'מד-אוץ' in x['t'] or (s25[h]['s']<.95 and re.search(r'(^|[^A-Z])(TO|PO)\b',s25[h]['a']))]
print('2.5 left as is',[T[h]['t'] for h in skip])
for h in T:
    if h not in skip:put(N4,i4,h,f'hy_v25/{h}.wav',True)
json.dump(i4,open(N4+'index.json','w'),separators=(',',':'))
for D,i in((N4,i4),(N5,i5)):print(len(i),'missing',[x for x in i if not os.path.exists(D+x+'.opus')])
