import json,re
from lex import fixtext,P,tok
from corr import fix
from hy import D
D=dict(D);D['אי-אס']='ˈi ˈes'
rx=re.compile(r"[א-ת'\"]+(?:[-/–][א-ת'\"]+)+")
R={}
for i in (0,1):
    for l in open(f'full/log{i}.jsonl'):
        d=json.loads(l);R[d['h']]=d
T={}
for h,d in R.items():
    if not rx.search(d['t']):continue
    W=[P.match(w).groups() for w in fixtext(d['t']).split(' ')];I=d['ipa'].split(' ');n=[]
    for j,(a,w,b) in enumerate(W):
        nx=W[j+1][1] if j+1<len(W) and not b else None;t=tok(w,nx);n.append(len(t.split(' ')) if t else 1)
    assert sum(n)==len(I),d['t']
    p=0;out=[];prev=None
    for j,((a,w,b),k) in enumerate(zip(W,n)):
        seg=I[p:p+k];p+=k
        if w in D:seg=[a+D[w]+b]
        elif k==1 and not re.search(r'\d',w):
            m=P.match(seg[0]).groups();seg=[m[0]+fix(w,m[1],prev,j)+m[2]]
        out+=seg;prev=w if not b else None
    x=' '.join(out).replace(' ˈes, pˈi-',' ˈes pˈi').replace('i- ','i ').replace('n- ','n ').replace(';',',')
    x=re.sub(r'mˈi-$','mi',x)
    T[h]=dict(t=d['t'],ipa=x,sp=d['sp'])
json.dump(T,open('hy.json','w'),ensure_ascii=False)
print(len(T),[v['ipa'] for v in T.values() if re.search(r'[-/]',v['ipa'])])
for v in list(T.values())[::17]:print(v['t'][:90],'=>',v['ipa'][:150])
