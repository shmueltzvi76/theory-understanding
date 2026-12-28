"""Audible pause before and after the word 'או': the model is asked for a break (dash / comma), then each real gap is widened to GAP."""
from gen3 import *
import re
GAP=.2;O=re.compile(r'(?:[,.]?) (?:— )?ʔˈo[,]? (?:— )?')
PAT=[' — ʔˈo — ',', ʔˈo, ',' — ʔˈo, ','; ʔˈo, ']
def count(ipa):return len(re.findall(r'(?<= )ʔˈo(?=[ ,])',ipa))
def gaps(b,lo=4):
    r=frames(b);on=r<r.max()*.045;o=[];c=0
    for i,x in enumerate(list(on)+[False]):
        if x:c+=1
        else:
            if c>=lo and i-c>8 and i<len(on)-3:o.append((i-c,i))
            c=0
    return o
def pairs(b,n,ipa):
    """the gap pairs that enclose a short voiced stretch ('o'), nearest to where the word should be"""
    G=gaps(b);T=len(b)/441;x=re.sub(r'[ˈ—]','',ipa);pos=[m.start()/len(x) for m in re.finditer(r'(?<= )ʔo(?=[ ,])',x)];out=[];used=set()
    for p in pos:
        c=[(abs((g[1]+h[0])/2/T-p),g,h) for g,h in ((g,h) for i,g in enumerate(G) for h in G[i+1:i+3]) if 7<=h[0]-g[1]<=45 and g not in used and h not in used]
        c=[q for q in c if q[0]<.13]
        if not c:return None
        _,g,h=min(c);used|={g,h};out+=[g,h]
    return sorted(out)
def widen(b,P):
    out=[];at=0
    for s,e in P:
        m=(s+e)//2*441;need=int(GAP*SR)-(e-s)*441
        out.append(b[at:m]);at=m
        if need>0:
            f=min(220,len(out[-1]));t=out[-1].copy();t[-f:]*=np.linspace(1,0,f);out[-1]=t;out.append(np.zeros(need,np.float32));b=b.copy();b[at:at+220]*=np.linspace(0,1,220)
    out.append(b[at:]);return np.concatenate(out)
def take(e,ipa,sp,tries=10):
    n=count(ipa);last=None
    for k in range(tries):
        x=re.sub(r',? ʔˈo,? ',PAT[k%len(PAT)],ipa);a=e.gen(x,sp,crc(x)+(k//len(PAT))*7919);b,_=trim(a);b=b/abs(b).max()*.89
        P=pairs(b,n,x)
        if P:return widen(b,P),x,k,P
    return None
