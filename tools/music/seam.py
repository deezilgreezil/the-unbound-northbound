import json,librosa,numpy as np
D='/root/work/game/public/audio/music/'; G=json.load(open(D+'soundtrack.json'))
for k,g in G.items():
    y,sr=librosa.load(D+k+'.mp3',sr=44100,mono=True)
    if 'loop' not in g: print(k,'once peak',round(float(np.abs(y).max()),2),'ends at',round(float(np.abs(y[-2000:]).max()),4)); continue
    a,b=[int(q*sr) for q in g['loop']]; z=np.concatenate([y[a:b],y[a:b],y[a:b]]); L=b-a
    S=np.abs(librosa.stft(z,n_fft=1024,hop_length=256)); fl=np.maximum(0,np.diff(np.log(S+1e-3),axis=1)).mean(0); j=int(L/256); at=fl[j-4:j+5].max(); body=fl[8:j-8]; r=librosa.feature.rms(y=z,hop_length=512)[0]; jr=L//512; n=int(1*sr/512)
    print(f"{k:12s} jump at join {at:.3f}, normal attacks 95% {np.percentile(body,95):.3f} max {body.max():.3f}; step sample {abs(z[L]-z[L-1]):.4f} (typical {np.abs(np.diff(z)).mean():.4f}); level before/after {20*np.log10(r[jr-n:jr].mean()/r[jr:jr+n].mean()):+.1f} dB")
