import json,os,shutil
S='/home/claude/v3/full/';D='/home/claude/app/voice/v5/yaelnew/';os.makedirs(D,exist_ok=True)
want={x.split('-')[0] for x in json.load(open('/home/claude/app/voice/v4/yael/index.json'))}
fs=[f for f in os.listdir(S) if f.endswith('.opus')];idx=[]
for f in sorted(fs):
    assert f.split('-')[0] in want,f
    shutil.copyfile(S+f,D+f);idx.append(f[:-5])
json.dump(idx,open(D+'index.json','w'),separators=(',',':'))
for n,h in ((1,'q1'),(2,'q1473')):
    r=json.load(open('/home/claude/v3/reg.json'))[h[1:]]['file'].split('-')[0]
    p=D+r+'-1.opus'
    if not os.path.exists(p):
        os.system(f'ffmpeg -y -v error -i /home/claude/v3/out3/{h}.wav -ac 1 -b:a 24k -c:a libopus {D}sample-{n}.opus')
    else: shutil.copyfile(p,D+f'sample-{n}.opus')
print(len(idx),'missing',len(want)-len(idx),'MB',sum(os.path.getsize(D+f) for f in os.listdir(D))/1e6)
