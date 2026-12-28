import json,re,collections
from lex import fixtext,P
R={}
for i in (0,1):
    for l in open(f'full/log{i}.jsonl'):
        d=json.loads(l);R[d['h']]=d
V=collections.defaultdict(lambda:collections.defaultdict(list));G=json.load(open('ipa_num.json'))
C={}
for d in R.values():
    # number tokens expand to several words: align from both ends only when lengths match
    W=fixtext(d['t']).split(' ')
    if re.search(r'\d|[\u05b0-\u05c7]',d['t']):continue
    I=d['ipa'].split(' ')
    if len(W)!=len(I):continue
    for w,x in zip(W,I):V[P.match(w)[2]][P.match(x)[2]].append(d['h'])
if __name__=='__main__':
    print('קילוואט',{k:len(v) for w in V if 'קילוו' in w for k,v in V[w].items()})
    L=[]
    for w,v in V.items():
        n=sum(map(len,v.values()))
        if len(v)>1 and n>=5:L.append((n,w,sorted(((len(x),k) for k,x in v.items()),reverse=True)))
    L.sort(reverse=True);print(len(L))
    for n,w,v in L[:330]:print(w,' '.join(f'{k}:{c}' for c,k in v[:5]),end=' | ')
