"""Add the recorded explanation clips to the voice: copy files, extend all5.json and recorded.json."""
import json,os,shutil
A='/home/claude/app/voice/v5/yaelnew/';P='/home/claude/app/scripts/voice-v3/recorded.json'
D={**json.load(open('rec4.json')),**json.load(open('rec4_0.json')),**json.load(open('rec4_1.json'))}
al=json.load(open('all5.json'));R=json.load(open(P));have={x.split('-')[0]:i for i,x in enumerate(al)};V=json.load(open('ver4.json')) if os.path.exists('ver4.json') else {};n=0
for h,v in D.items():
    src=f'full4/{h}-1.opus'
    if not os.path.exists(src) or (h in have and h not in V and h in R and R[h]!=v and not os.path.exists(A+f'{h}-1.opus')):continue
    nm=f'{h}-{V.get(h,1)}'
    if not os.path.exists(A+nm+'.opus') or os.path.getmtime(src)>os.path.getmtime(A+nm+'.opus'):shutil.copy(src,A+nm+'.opus')
    if V.get(h) and os.path.exists(A+f'{h}-{V[h]-1}.opus'):os.remove(A+f'{h}-{V[h]-1}.opus')
    if h in have:al[have[h]]=nm
    else:have[h]=len(al);al.append(nm);n+=1
    R[h]=v
json.dump(al,open('all5.json','w'));json.dump(R,open(P,'w'),ensure_ascii=False);print('added',n,'total',len(al))
