"""Decide per clip: v3 (listed in v5/yaelnew/index.json) or 2.5 (not listed there)."""
import json,re,os
R=json.load(open('/home/claude/app/scripts/voice-v3/recorded.json'));reg=json.load(open('reg.json'));all5=json.load(open('all5.json'))
P={}
for h,(t,*_) in R.items():
    if re.fullmatch(r'[\d.,:\- ]+',t):P[h]='מספר בודד: 2.5 נבחר באוזן בכל המספרים הבודדים בשני הסבבים'
for q in('305','1000','1044','1079','822'):P[reg[q]['file'].split('-')[0]]='נבחר באוזן'
if os.path.exists('scanpick.json'):P.update(json.load(open('scanpick.json')))
B={x.split('-')[0] for x in json.load(open('/home/claude/app/voice/v4/yael/index.json'))};P={h:w for h,w in P.items() if h in B}
json.dump([x for x in all5 if x.split('-')[0] not in P],open('/home/claude/app/voice/v5/yaelnew/index.json','w'),separators=(',',':'))
json.dump({h:[R[h][0],w] for h,w in P.items()},open('/home/claude/app/scripts/voice-v3/picked-2.5.json','w'),ensure_ascii=False,indent=0)
print('2.5:',len(P),'v3:',len(all5)-len(P))
