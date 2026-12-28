"""Keep only findings that are audible differences, not spelling: compare by sound skeleton."""
import json,re,difflib
R=json.load(open('/home/claude/app/scripts/voice-v3/recorded.json'))
NUM=set('אפס אחת אחד שתיים שתים שניים שנים שני שתי שלוש שלושה ארבע ארבעה חמש חמישה חמשת שש שישה ששת שבע שבעה שמונה תשע תשעה עשר עשרה עשרת עשרים שלושים ארבעים חמישים שישים שבעים שמונים תשעים מאה מאתיים מאות אלף אלפיים אלפים נקודה וחצי וחמישה ואחת ואחד ושתיים ושניים ושלוש ושלושה וארבע וארבעה וחמש ושש ושישה ושבע ושבעה ושמונה ותשע ותשעה ועשר ועשרה ועשרים ושלושים וארבעים וחמישים ושישים ושבעים ושמונים ותשעים מאת'.split())
LET=set('אייי ביי סיי דיי איי אף גיי אייץ איי קיי אל אם אן או פיי קיו אר אס טיי יו ויי זד אלף בית גימל דלת סמך א בי פי טי גי'.split())
def snd(s):
    s=re.sub(r"[^\w]",'',s)
    s=s.translate(str.maketrans('ךםןףץ','כמנפצ')).replace('וו','ב').replace('כ','ח').replace('ק','ח').replace('ט','ת').replace('ש','ס')
    s=re.sub('[אהעיו]','',s);return re.sub(r'(.)\1+',r'\1',s)
def real(x,y):
    w=x.split();g=y.split()
    if x and snd(x)==snd(y):return False
    if x and all(a in LET or re.search(r'\d',a) or a in NUM for a in w):return not(g and all(b in NUM or re.search(r'[\dA-Za-z]',b) or len(b)<=3 for b in g))
    if any(re.search(r'\d',a) or a in LET or a in NUM for a in w) and g:
        w2=[a for a in w if not(re.search(r'\d',a) or a in LET or a in NUM)];g2=[b for b in g if not(re.search(r'[\dA-Za-z]',b) or b in NUM or len(b)==1)]
        return snd(''.join(w2))!=snd(''.join(g2))
    return True
def score(x):
    """0 = clean; otherwise how much of the clip was misheard"""
    a,b,d=x;s=0
    for e,g,r in d:
        if real(e,g):s+=1-difflib.SequenceMatcher(None,snd(e) or '-',snd(g) or '~',autojunk=False).ratio()+.15
    return round(s,2)
if __name__=='__main__':
    o=json.load(open('scan_v3.json'));B=sorted(((score(v),h) for h,v in o.items()),reverse=True);B=[b for b in B if b[0]>0]
    print(len(o),'suspect',len(B),[sum(b[0]>=t for b in B) for t in(.2,.4,.6,.8)])
    for s,h in B[::4][:75]:print(s,R[h][0][:55],[d for d in o[h][2] if real(d[0],d[1])])
