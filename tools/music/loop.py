import numpy as np,librosa,sys,json,warnings; warnings.filterwarnings('ignore')
hop=256; sr=22050; fps=sr/hop; C={}
def feats(f):
    if f in C: return C[f]
    y,_=librosa.load(f+'.wav',sr=sr,mono=True); S=np.abs(librosa.stft(y,n_fft=2048,hop_length=hop))
    ch=librosa.feature.chroma_cqt(y=y,sr=sr,hop_length=hop); ch=ch/(np.linalg.norm(ch,axis=0)+1e-6)
    mel=librosa.power_to_db(librosa.feature.melspectrogram(S=S**2,sr=sr,n_mels=40)); mel=(mel-mel.mean())/mel.std()
    on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop); on=on/on.std()
    _,bt=librosa.beat.beat_track(onset_envelope=on,sr=sr,hop_length=hop,start_bpm=137,tightness=60,trim=False); n=min(ch.shape[1],mel.shape[1],len(on))
    C[f]=(np.vstack([ch[:,:n]*2.2,mel[:,:n]*.8,on[:n][None]*.7]),bt,n); return C[f]
def dist(F,n,a,b,w):
    a0=max(0,a-w); b0=b-(a-a0); k=min(w,n-b); A=F[:,a0:a+k]; B=F[:,b0:b+k]
    # average over quarter-beat blocks so tiny drift does not count against it
    q=6; m=A.shape[1]//q*q; A=A[:,:m].reshape(len(F),-1,q).mean(2); B=B[:,:m].reshape(len(F),-1,q).mean(2); return np.sqrt(((A-B)**2).sum(0)).mean()
def find(f,sa,sb,la,lb,w=2.6,top=3,beats=4):
    F,bt,n=feats(f); W=int(w*fps); R=[]; rnd=[]
    S=[b for b in bt if sa*fps<=b<=sb*fps]
    for a in S:
        ia=list(bt).index(a)
        for k in range(ia+beats,len(bt),beats):
            e=bt[k]; L=(e-a)/fps
            if L<la: continue
            if L>lb or e+int(.6*fps)>n: break
            R.append((dist(F,n,a,e,W),a/fps,e/fps))
    R.sort(); med=np.median([r[0] for r in R]); 
    return [(round(float(d),2),round(float(a),3),round(float(e),3),round(float(e-a),1)) for d,a,e in R[:top]],round(float(med),2),len(R)
Q=dict(title=('Redemption',6,30,28,75),combat=('Redemption',50,80,22,60),combat2=('Redemption',78,100,16,45),boss=('Redemption',126,150,18,46),stealth=('Redemption',168,176,6,12),
 emotion=('Zion',0,14,14,40),explore=('Zion',12,45,20,50),sanct=('Zion',50,75,20,50),rise=('Zion',100,122,16,42),siege=('Zion',156,200,20,70),pursuit=('Zion',224,236,14,36),horror=('Zion',260,268,8,17),
 free=('Zion',196,206,14,30))
if __name__=='__main__':
    for k,(f,*r) in Q.items():
        if len(sys.argv)>1 and k not in sys.argv[1:]: continue
        try: print(k,f,*find(f,*r))
        except Exception as x: print(k,'ERR',x)
