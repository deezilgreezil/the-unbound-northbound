import librosa,numpy as np,sys,warnings; warnings.filterwarnings('ignore')
from scipy import ndimage as ndi, signal
f=sys.argv[1]; y,sr=librosa.load(f+'.wav',sr=22050,mono=True); hop=512; fps=sr/hop
S=np.abs(librosa.stft(y,n_fft=2048,hop_length=hop)); fr=librosa.fft_frequencies(sr=sr)
rms=librosa.feature.rms(S=S)[0]; db=20*np.log10(rms+1e-6)
H,P=librosa.decompose.hpss(S); perc=(P**2).sum(0)/((S**2).sum(0)+1e-9)
low=(S[fr<120]**2).sum(0)/((S**2).sum(0)+1e-9); high=(S[fr>4000]**2).sum(0)/((S**2).sum(0)+1e-9)
cent=librosa.feature.spectral_centroid(S=S)[0]; on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop)
ch=librosa.feature.chroma_cqt(y=y,sr=sr,hop_length=hop); mf=librosa.feature.mfcc(y=y,sr=sr,hop_length=hop,n_mfcc=14)
print(f,'dur',len(y)/sr); print('silence <-45dB:',[(round(a/fps,2),round(b/fps,2)) for a,b in [(m[0].start,m[0].stop) for m in ndi.find_objects(ndi.label(db<-45)[0])] if (b-a)/fps>.15])
tempo,bt=librosa.beat.beat_track(onset_envelope=on,sr=sr,hop_length=hop,trim=False); print('tempo',tempo,'beats',len(bt))
# novelty at 4 s and 8 s scale
F=np.vstack([mf[1:]/mf[1:].std(1,keepdims=True),ch*2.5,(db/6)[None],(perc*6)[None]]); 
def nov(w):
    k=int(w*fps); c=np.cumsum(np.pad(F,((0,0),(1,0))),1); n=F.shape[1]; o=np.zeros(n)
    for i in range(k,n-k): o[i]=np.linalg.norm((c[:,i]-c[:,i-k])/k-(c[:,i+k]-c[:,i])/k)
    return o
N=nov(6); pk,_=signal.find_peaks(N,distance=int(7*fps),prominence=.5); 
N2=nov(2); 
print('boundaries:',[(round(p/fps,1),round(N[p],1)) for p in pk])
notes='C C# D D# E F F# G G# A A# B'.split()
maj=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); mi=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
def key(c): 
    r=[(np.corrcoef(np.roll(maj,i),c)[0,1],notes[i]) for i in range(12)]+[(np.corrcoef(np.roll(mi,i),c)[0,1],notes[i]+'m') for i in range(12)]; r.sort(reverse=True); return r[0][1]
E=[0]+[p for p in pk]+[len(db)]
for a,b in zip(E,E[1:]):
    s=slice(a,b); t=librosa.feature.tempo(onset_envelope=on[s],sr=sr,hop_length=hop)[0] if b-a>200 else 0
    print(f"{a/fps:6.1f}-{b/fps:6.1f} db {db[s].mean():6.1f} sd {db[s].std():4.1f} perc {perc[s].mean():.2f} low {low[s].mean():.2f} high {high[s].mean():.3f} cent {cent[s].mean():5.0f} on {on[s].mean():.2f} tempo {t:5.1f} key {key(ch[:,s].mean(1))}")
np.savez(f+'.npz',db=db,N=N,N2=N2,bt=bt,perc=perc,on=on)
