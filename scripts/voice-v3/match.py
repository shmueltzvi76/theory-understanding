from lib import *
import glob,time
B={'01':1.6,'02':1.52,'03':1.52,'04':1.12,'05':1.12,'06':1.12,'07':1.12,'08':1.24,'09':1.04,'10':1.04,'11':1.04,'12':1.24,'13':1.19,'14':1.39,'15':1.47,'16':1.24,'17':2.02,'18':1.39}
files={f[5:7]:f for f in sorted(glob.glob('mail/[01]*.mp3'))}
for k,f in files.items(): subprocess.run(['ffmpeg','-y','-v','error','-ss',str(B[k]),'-i',f,'-ar','24000',f'fixh/{k}.wav'])
E2=['ʔefʃaʁˈut','efʃaʁˈut']
C={'01':[(a+' '+b) for a in E2 for b in('ʔˈalef','ˈalef')],'02':[a+' bˈet' for a in E2],'03':[a+' dˈalet' for a in E2],
'04':['hˈeij'],'05':['pˈeeij'],'06':['ffˈeej'],'07':['sˈin'],'08':['tsˈadik'],'09':['ej','ˈej'],'10':['ʔˈej bˈi ʔˈes','ˈej bˈi ˈes','ej bˈi ʔˈes','ˈej bˈi ʔˈes'],'11':['ˈou'],
'12':['ʃalˈoʃ','ʃʃalˈoʃ'],'13':['ʃmoonˈe','ʃʃmoonˈe'],'14':['ʃnˈejm asˈaʁ','ʃnˈejm ʔasˈaʁ'],'15':['ʃmoonˈa asˈaʁ','ʃmoonˈa ʔasˈaʁ'],'16':['ʃivʔˈim','ʃʃivʔˈim'],
'17':['ʃʃtˈajim nekudˈa ʃmoonˈe mˈetʁim','ʃtˈajim nekudˈa ʃmoonˈe mˈetʁim'],'18':['χˈetsi ʃnijˈa']}
if __name__=='__main__':
    e=Eng('m25','m25/voices/libri_female_1088.json');res={}
    t0=time.time();e.gen('ʃalˈoʃ',1.0,1);print('one',time.time()-t0,flush=True)
    for k,ip in C.items():
        ref=dec(f'fixh/{k}.wav');best=[]
        for i in ip:
            for sp in ([0.75,0.82,0.9] if k<'12' else [0.85,1.0]):
                for off in (0,1000):
                    for n in range(7):
                        a=e.gen(i,sp,crc(i)+off+n*7919);c=ncc(resample_poly(a,40,147),ref);best.append((round(c,3),i,sp,off,n))
                        if c>.93:break
                    if best[-1][0]>.93:break
                if best[-1][0]>.93:break
            if best[-1][0]>.93:break
        best.sort(reverse=True);res[k]=best[0];print(k,best[:2],flush=True)
    json.dump(res,open('match.json','w'))
