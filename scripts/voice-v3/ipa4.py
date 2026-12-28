"""IPA for all explanation sentences (resumable). Order: question by question, so a finished prefix means finished questions."""
import sys,time
from lex import *
from corr import fix
import hy,os
X=json.load(open('texts.json'));B={t for t,f in json.load(open('allparts.json'))}
def order(o):return [t for t in o if t not in B]
def full(L,text):
    t=text
    for a,b in (("ג'י-פי-אס","ג'י-פי-אס"),):t=t.replace(a,b)
    W=fixtext(t).split(' ');hid={};out=[]
    for w in W:                                   # compounds: known ones from the dictionary, the rest as separate words
        a,c,b=P.match(w).groups()
        if c in hy.D:out.append(a+'שלוש'+b);hid[len(out)-1]=hy.D[c]
        elif re.search(r'[א-ת][-/][א-ת]',c) and tok(c,None) is None if not re.search(r'\d',c) else False:
            z=re.split(r'[-/]',c);z[0]=a+z[0];z[-1]+=b;out+=[q for q in z if q]
        else:out.append(w)
    parts=[P.match(w).groups() for w in out];fx=[]
    for i,(a,w,b) in enumerate(parts):
        nxt=parts[i+1][1] if i+1<len(parts) and not b else None
        fx.append(hid.get(i) or tok(w,nxt))
    src=' '.join(a+('שלוש' if f and re.search(r'\d',w) else re.sub('[\u0591-\u05c7]','',w))+b for (a,w,b),f in zip(parts,fx))
    o=L.g.phonemize(src).split(' ')
    if len(o)!=len(parts):
        o=[]
        for a,w,b in parts:o.append(''.join(L.g.phonemize(re.sub('[\u0591-\u05c7]','',a+w+b)).split(' ')))
    r=[];prev=None
    for j,((a,w,b),f,y) in enumerate(zip(parts,fx,o)):
        if f:r.append(a+f+b)
        else:
            m=P.match(y).groups();r.append(m[0]+fix(w,m[1],prev,j)+m[2])
        prev=w if not b else None
    x=' '.join(r)
    for k,v in LAB.items():x=x.replace(k,v)
    return x,[(w,y) for (a,w,b),y,f in zip(parts,r,fx) if not f]
if __name__=='__main__':
    f='ipa4.json';D=json.load(open(f)) if os.path.exists(f) else {};L=Lex();t0=time.time();n=0;bad=0
    J=order(X['main'])+[t for t in order(X['deep']) if t not in X['main']]
    for t in J:
        if t in D:continue
        try:D[t]=full(L,t)
        except Exception as e:D[t]=[None,str(e)];bad+=1
        n+=1
        if n%300==0:json.dump(D,open(f+'.t','w'),ensure_ascii=False);os.replace(f+'.t',f);print(len(D),len(J),bad,round((time.time()-t0)/n,3),flush=True)
    json.dump(D,open(f,'w'),ensure_ascii=False);print('DONE',len(D),bad,flush=True)
