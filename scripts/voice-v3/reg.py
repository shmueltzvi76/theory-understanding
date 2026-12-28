from lib import *
import re
ids=['1','305','154','1000','822','1018','1044','1079','e31','1473']
q={str(x['id']):x for x in json.load(open('qs.json'))}
NUM={'e31':[('8 ','שמונה ')],'1473':[('12000','שנים עשר אלף')]}
from renikud_onnx import G2P
g=G2P('m3/frontend/renikud/model.onnx');out={}
for i in ids:
    t=q[i]['parts'][0];s=t
    for a,b in NUM.get(i,[]): s=s.replace(a,b)
    ipa=g.phonemize(s); out[i]=dict(text=t,raw=q[i]['raw'],file=q[i]['files'][0],ipa=ipa);print(i,t,'\n   ',ipa)
json.dump(out,open('reg.json','w'),ensure_ascii=False)
