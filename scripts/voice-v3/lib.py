import sys,zlib,numpy as np,soundfile as sf,subprocess,json,os
sys.path.insert(0,'bluetts/src')
from blue_onnx import BlueTTS
from scipy.signal import resample_poly,correlate
def dec(p,sr=12000):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout
    return np.frombuffer(r,np.float32)
def crc(ipa): return zlib.crc32(f'<he>{ipa}</he>'.encode())
def ncc(a,b):
    # best normalised cross-correlation of the shorter inside the longer
    if len(a)<len(b): a,b=b,a
    b=b-b.mean(); c=correlate(a,b,mode='full',method='fft')
    e=np.sqrt((a**2).sum()*(b**2).sum())+1e-9
    return float(np.abs(c).max()/e)
class Eng:
    def __init__(s,d,v): s.t=BlueTTS(onnx_dir=d,style_json=v,renikud_path='m3/frontend/renikud/model.onnx')
    def gen(s,ipa,speed,seed,**k):
        np.random.seed(seed&0xffffffff)
        a,sr=s.t.synthesize(f'<he>{ipa}</he>',lang='he',speed=speed,text_is_phonemes=True,peak_limit=None,**k); return a
