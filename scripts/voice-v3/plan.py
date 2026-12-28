import json,re,collections,os
from lex import fixtext,P
from corr import fix
R={}
for i in (0,1):
    for l in open(f'full/log{i}.jsonl'):
        d=json.loads(l);R[d['h']]=d
ch=collections.Counter();todo={};un=0
def nw(t):                      # how many IPA words each text word became
    return t
from lex import tok
for d in R.values():
    WW=[P.match(w).groups() for w in fixtext(d['t']).split(' ')];I=d['ipa'].split(' ')
    n=[]
    for j,(a,w,b) in enumerate(WW):
        nx=WW[j+1][1] if j+1<len(WW) and not b else None
        t=tok(w,nx);n.append(len(t.split(' ')) if t else 1)
    if sum(n)!=len(I):un+=1;continue
    p=0;out=[];prev=None
    for j,((a,w,b),k) in enumerate(zip(WW,n)):
        seg=I[p:p+k];p+=k
        if k==1 and not re.search(r'\d',w):
            m=P.match(seg[0]).groups();y=fix(w,m[1],prev,j)
            if y!=m[1]:ch[f'{w}: {m[1]} > {y}']+=1
            seg=[m[0]+y+m[2]]
        out+=seg;prev=w if not b else None
    x=' '.join(out)
    if x!=d['ipa']:todo[d['h']]=x
if __name__=='__main__':
    json.dump(todo,open('todo.json','w'),ensure_ascii=False);print('unaligned',un,'clips to redo',len(todo));print(ch.most_common(260))
    print([d['t'][:60] for d in R.values() if re.search(r'(נהג|הוא|לא) בלם',d['t'])])
