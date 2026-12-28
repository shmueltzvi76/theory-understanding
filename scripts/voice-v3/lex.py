"""Text of one app clip -> IPA for BlueTTS. Numbers, letter names and lexicon words are fixed here; the rest is renikud G2P."""
import re,json
F={0:'ʔˈefes',1:'ʔaχˈat',2:'ʃtˈajim',3:'ʃalˈoʃ',4:'ʔˈaʁba',5:'χamˈeʃ',6:'ʃˈeʃ',7:'ʃˈeva',8:'ʃmoonˈe',9:'tˈeʃa',10:'ʔˈeseʁ'}
M={1:'ʔeχˈad',2:'ʃnˈajim',3:'ʃloʃˈa',4:'ʔaʁbaʔˈa',5:'χamiʃˈa',6:'ʃiʃˈa',7:'ʃivʔˈa',8:'ʃmoonˈa',9:'tiʃʔˈa',10:'ʔasaʁˈa'}
FT={1:'ʔaχˈat',2:'ʃtˈejm',3:'ʃlˈoʃ',4:'ʔaʁbˈa',5:'χamˈeʃ',6:'ʃˈeʃ',7:'ʃvˈa',8:'ʃmoonˈe',9:'teʃˈa'}
MT={**M,1:'ʔaχˈad',2:'ʃnˈejm'}
T={2:'ʔesʁˈim',3:'ʃloʃˈim',4:'ʔaʁbaʔˈim',5:'χamiʃˈim',6:'ʃiʃˈim',7:'ʃivʔˈim',8:'ʃmonˈim',9:'tiʃʔˈim'}
TH={3:'ʃlˈoʃet',4:'ʔaʁbˈaʔat',5:'χamˈeʃet',6:'ʃˈeʃet',7:'ʃivʔˈat',8:'ʃmonˈat',9:'tiʃʔˈat',10:'ʔasˈeʁet'}
def ve(w): return ('u' if re.match(r'ʃ[tnlvm]',w) else 've')+w
def words(n,g):
    """list of components; the last one gets 'and'"""
    if n==0: return [F[0]]
    c=[]
    th,n=divmod(n,1000)
    if th==1:c.append('ʔˈelef')
    elif th==2:c.append('ʔalpˈajim')
    elif th in TH:c.append(TH[th]+' ʔalafˈim')
    elif th:c.append(num(th,'m')+' ʔˈelef')
    h,n=divmod(n,100)
    if h==1:c.append('mˈeʔa')
    elif h==2:c.append('matˈajim')
    elif h:c.append(FT[h]+' meʔˈot')
    U=M if g=='m' else F
    if 10<n<20:c.append((MT if g=='m' else FT)[n-10]+(' asˈaʁ' if g=='m' else ' ʔesʁˈe'))
    else:
        t,u=divmod(n,10)
        if t>1:c.append(T[t])
        if t==1:c.append(U[10])
        elif u:c.append(U[u])
    return c
def num(n,g):
    c=words(n,g)
    return ' '.join(c[:-1]+[ve(c[-1])]) if len(c)>1 else c[0]
MASC=re.compile(r'(קילו|מטר|סנטימטר|מילימטר|שקל|אחוז|טונ|טון|ימים|יום|חודש|נוסע|רוכב|ילדים|מקומות|כוח|במרס|בנובמבר)')
def gender(nxt): return 'm' if nxt and MASC.match(nxt) else 'f'
def clock(h,m):
    h=h%12 or 12;b=num(h,'f')
    if m==0:return b
    if m==30:return b+' vaχˈetsi'
    if m==1:return b+' vedakˈa'
    return b+' '+num(m,'f')
def pre(p,w):
    if not p:return w
    f=w[0]
    if p in('מ','מי'):return ('me' if f in 'ʔhχʁ' else 'mi')+w
    if p=='ו':return ve(w)
    return {'ל':'le','ב':'be','כ':'ke'}[p]+w
LET={'אֵייי':'ˈej','בִּיי':'bˈi','סִיי':'sˈi','דִיי':'dˈi','אִיי':'ˈi','אֶף':'ˈef',"ג'ִיי":'dʒˈi',"אֵייץ'":'ˈejtʃ','אַאיי':'ˈaj',"ג'ֵיי":'dʒˈej','קֵיי':'kkˈej','אֶל':'ˈel','אֶם':'ˈem','אֶן':'ˈen','אוֹו':'ˈou','פִּיי':'ppˈi','קְיוּ':'kjˈu','אַר':'ˈaʁ','אֶס':'ˈes','טִיי':'tˈi','יוּ':'jˈu','וִיי':'vˈi','דַאבֶּל':'dˈabel','אֶקְס':'ˈeks','וַואי':'wˈaj','זֶד':'zˈed',
'אָלֶף':'ˈalef','בֵּית':'bˈet','גִּימֶל':'ɡˈimel','דָּלֶת':'dˈalet','הֵא':'hˈeij','וָו':'vˈaav','זַיִן':'zˈajinn','חֵית':'χˈet','טֵית':'tˈet','יוּד':'jˈud','כַּף':'kˈaf','לָמֶד':'lˈamed','מֵם':'mˈem','נוּן':'nˈun','סָמֶך':'sˈameχ','עַיִן':'ʔˈajin','פֵּא':'pˈeeij','צָדִי':'tsˈadik','קוּף':'kˈuf','רֵישׁ':'ʁˈeʃ','שִׁין':'ʃˈin','תָּו':'tˈav'}
LET0={'ס':'sˈameχ','פ':'pˈeeij'}
LEX={'חצי':'χˈetsi','וחצי':'vaχˈetsi'}
LAB={'ˈej bˈi ˈes':'ʔˈej bˈi ʔˈes'}
P=re.compile(r'^([,.]*)(.*?)([,.!?;]*)$',re.S)
def fixtext(t):
    t=re.sub(r'(\d)([א-ת]{3,})',r'\1 \2',t)          # 50קילומטר
    t=re.sub(r'(\d)X(\d)',r'\1 על \2',t)
    t=re.sub(r'(\d)\.\.\.(?=\d)',r'\1, ',t)
    t=re.sub(r'(?<!\d)(\d),(\d)(?!\d)',r'\1, \2',t)  # 2,1 = order of vehicles
    t=re.sub(r'(^|\s)-(?=\d)',r'\1',t)
    t=re.sub(r'(^|\s)([א-ת])-\s+(?=\d)',r'\1\2-',t)
    t=re.sub(r'([א-ת]{2,})-(?=\d)',lambda m:m[0] if m[1]=='מי' else m[1]+' ',t)
    return re.sub(r'\s+',' ',t).strip()
def tok(w,nxt):
    """fixed IPA of a token, or None for the G2P"""
    if w in LET:return LET[w]
    if w[:1] in 'בלהומכש' and w[1:] in LET and len(w)>2:return {'ב':'be','ל':'le','ה':'ha','ו':'ve','מ':'me','כ':'ke','ש':'ʃe'}[w[0]]+LET[w[1:]]
    if w in LEX:return LEX[w]
    if not re.search(r'\d',w):return None
    m=re.fullmatch(r'([ספ])-(\d+)',w)
    if m:return LET0[m[1]]+' '+num(int(m[2]),'f')
    m=re.fullmatch(r'(\d+)([ספ])',w)
    if m:return num(int(m[1]),'f')+' '+LET0[m[2]]
    m=re.fullmatch(r'(?:(מי|[מלבכו])-)?(\d+)(?:([.:])(\d+))?',w)
    if not m:raise ValueError('token '+w)
    p,a,s,b=m.groups();a_=int(a)
    if s==':':return pre(p,clock(a_,int(b)))
    if s=='.':
        b=b.rstrip('0')
        z='ʔˈefes '*(len(b)-len(b.lstrip('0')))
        return pre(p,num(a_,'f')+(' nekudˈa '+z+num(int(b),'f') if b else ''))
    g='f' if nxt in('וחצי',) else gender(nxt)
    if a_==2 and nxt and nxt not in('וחצי',) and re.match(r'(קילו|מטר|סנטי|מילי|שנ|נקוד|שעות|דקות|ימים)',nxt):return pre(p,'ʃnˈej' if g=='m' else 'ʃtˈej')
    return pre(p,num(a_,g))
class Lex:
    def __init__(s,model='m3/frontend/renikud/model.onnx'):
        from renikud_onnx import G2P
        s.g=G2P(model);s.bad=[]
    def ipa(s,text):
        t=fixtext(text);W=t.split(' ');parts=[P.match(w).groups() for w in W]
        fix=[]
        for i,(a,w,b) in enumerate(parts):
            nxt=parts[i+1][1] if i+1<len(parts) and not b else None
            fix.append(tok(w,nxt))
        # the G2P sees a plain number word where a fixed token stands, so the neighbours keep their context
        src=' '.join(a+('שלוש' if f and re.search(r'\d',w) else re.sub('[\u0591-\u05c7]','',w) if f else w)+b for (a,w,b),f in zip(parts,fix))
        out=s.g.phonemize(src).split(' ')
        if len(out)!=len(W):
            s.bad.append((text,src,' '.join(out)));return None
        r=[]
        for (a,w,b),f,o in zip(parts,fix,out): r.append(a+f+b if f else o)
        x=' '.join(r)
        for k,v in LAB.items():x=x.replace(k,v)
        x=re.sub(r'(^|, )ʔ(?=ˈej bˈi|ˈaʁba|asaʁ|aʁbaʔˈa)',r'\1',x) if any(fix[:1]) else x
        return x
if __name__=='__main__':
    ap=json.load(open('allparts.json'));L=Lex();R={}
    P_=[p for p,f in ap]+['אפשרות אָלֶף','אפשרות בֵּית','אפשרות גִּימֶל','אפשרות דָּלֶת']
    for p in dict.fromkeys(P_):
        try:R[p]=L.ipa(p)
        except ValueError as e:print('ERR',e,'|',p)
    json.dump(R,open('ipa.json','w'),ensure_ascii=False)
    print(len(R),'misaligned',len(L.bad))
    for b in L.bad[:25]:print(b)
    import random;random.seed(3)
    N=[p for p in R if re.search(r'\d',p) and R[p]]
    for p in random.sample(N,45):print(p[:110],'\n   ',R[p][:190])
    odd=set(''.join(x for x in R.values() if x));print(sorted(odd))
