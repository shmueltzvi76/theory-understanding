import json,shutil,os
A='/home/claude/app/voice/v5/yaelnew/';P='/home/claude/app/scripts/voice-v3/recorded.json'
D=json.load(open('oo.json'));R=json.load(open(P));al=json.load(open('all5.json'));pos={x.split('-')[0]:i for i,x in enumerate(al)};S=json.load(open('scanpick.json'));n=0;q=0
for h,v in D.items():
    if not v:continue
    old=al[pos[h]];nm=f"{h}-{int(old.split('-')[1])+1}"
    shutil.copy(f'oo/{h}.opus',A+nm+'.opus')
    if os.path.exists(A+old+'.opus'):os.remove(A+old+'.opus')
    al[pos[h]]=nm;R[h][1]=v[0];R[h][3]=v[1];n+=1;q+=S.pop(h,None) is not None
json.dump(al,open('all5.json','w'));json.dump(R,open(P,'w'),ensure_ascii=False);json.dump(S,open('scanpick.json','w'),ensure_ascii=False);print(n,'from 2.5 back to v3',q)
