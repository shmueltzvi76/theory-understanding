from match import *
import re
L={'01':('אפשרות אָלֶף','ʔefʃaʁˈut ˈalef',.75),'02':('אפשרות בֵּית','ʔefʃaʁˈut bˈet',.75),'03':('אפשרות דָּלֶת','ʔefʃaʁˈut dˈalet',.75),'04':('הֵא','hˈeij',.75),'05':('פֵּא','pˈeeij',.75),'06':('פֵא','ffˈeej',.75),'07':('שִׂין','sˈin',.75),'08':('צָדִי','tsˈadik',.75),
'09':('A','ˈej',.75),'10':('ABS','ʔˈej bˈi ʔˈes',.75),'11':('O','ˈou',.75),'12':('3','ʃalˈoʃ',.85),'13':('8','ʃmoonˈe',.85),'14':('12','ʃnˈejm asˈaʁ',.85),'15':('18','ʃmoonˈa asˈaʁ',.85),'16':('70','ʃivʔˈim',.85),'17':('2.8 מטרים','ʃʃtˈajim nekudˈa ʃmoonˈe mˈetʁim',.85),'18':('0.5 שניות','χˈetsi ʃnijˈa',.85)}
SR=44100
def frames(a,n=441): 
    m=len(a)//n; return np.sqrt((a[:m*n].reshape(m,n)**2).mean(1)+1e-12)
def trim(a):
    r=frames(a);on=np.where(r>max(r.max()*.02,1e-3))[0]
    if not len(on): return a,0
    s=max(0,on[0]*441-int(.12*SR));e=min(len(a),(on[-1]+1)*441+int(.12*SR));b=a[s:e]
    return b,on[0]*441-s
def feats(a):
    b,on=trim(a);r=frames(b);v=float((r>.05*r.max()).sum()*.01);seg=b[on:on+int(.15*SR)]
    S=np.abs(np.fft.rfft(seg*np.hanning(len(seg))))**2;f=np.fft.rfftfreq(len(seg),1/SR)
    return dict(peak=float(abs(a).max()),voiced=v,hf=float(np.sqrt(S[f>2500].sum())/ (abs(b).max()+1e-9)),dur=len(b)/SR)
def pick(e,ipa,sp,n=7):
    C=[]
    for k in range(n):
        a=e.gen(ipa,sp,crc(ipa)+k*7919);C.append((k,a,feats(a)))
    mv=np.median([c[2]['voiced'] for c in C]);ok=[c for c in C if c[2]['peak']>.25 and c[2]['voiced']>.8*mv] or C
    fr=re.match(r'ʔ?[ʃχsf]|ts',ipa)
    b=max(ok,key=lambda c:c[2]['hf']) if fr else max(ok,key=lambda c:c[2]['peak']>.4 and 1000-c[0] or 0)
    return b,[c[2]|{'k':c[0]} for c in C]
if __name__=='__main__':
    e=Eng('m3/onnx','m3/voices/noa.json');os.makedirs('out3',exist_ok=True);M={}
    J=[(k,v[1],v[2]) for k,v in L.items()]+[('q'+k,x['ipa'],1.0) for k,x in json.load(open('reg.json')).items()]
    for key,ipa,sp in J:
        (k,a,f),al=pick(e,ipa,sp);b,_=trim(a);b=b/abs(b).max()*.89;sf.write(f'out3/{key}.wav',b,SR)
        M[key]=dict(ipa=ipa,speed=sp,seed=crc(ipa)+k*7919,k=k,**f,quiet=sum(c['peak']<.25 for c in al),durs=[round(c['dur'],2) for c in al]);print(key,ipa,sp,M[key]['k'],{x:round(y,2) for x,y in f.items()},'quiet',M[key]['quiet'],flush=True)
    json.dump(M,open('out3/meta.json','w'),ensure_ascii=False,indent=1)
