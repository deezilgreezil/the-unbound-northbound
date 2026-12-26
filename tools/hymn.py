"""The congregation's one hymn, and the other things they do all together. An original tune, made of nothing but sums of waves; appended to sfx.bin."""
import numpy as np, json, subprocess
from scipy.signal import fftconvolve, butter, sosfilt
SR=32000; OUT='/root/work/game/public/audio/'; R=np.random.default_rng(7)
def formant(f,v):  # how loud a partial at f is, for a mouth shaped v
    F={'oo':[(300,60,1),(700,80,.35),(2300,150,.04)],'mm':[(230,70,1),(900,200,.05)],'ah':[(640,90,1),(1100,110,.7),(2500,180,.12)]}[v]; return sum(a*np.exp(-((f-c)/(b*1.6))**2) for c,b,a in F)+.012/(1+f/900)
def sing(seq,v,part=1.,n=6,spread=9,seed=0,T=None):
    """seq: (midi, beats). n people, none of them quite alone"""
    r=np.random.default_rng(seed); B=.75; T=T or sum(b for _,b in seq)*B; N=int(T*SR); t=np.arange(N)/SR; o=np.zeros(N)
    for k in range(n):
        f=np.zeros(N); at=0
        for m,b in seq: i=int(at*SR); j=min(N,int((at+b*B)*SR)); f[i:j]=440*2**((m-69)/12); at+=b*B
        g=int(.09*SR*r.uniform(.7,1.4)); f=np.convolve(np.concatenate([np.full(g,f[-1]),f,np.full(g,f[0])]),np.ones(g)/g,'same')[g:-g]; f=f*part*2**(r.normal()*spread/1200)*(1+.004*np.sin(2*np.pi*r.uniform(4.6,5.6)*t+r.uniform(0,6))); ph=2*np.pi*np.cumsum(f)/SR; a=np.zeros(N)
        for h in range(1,15):
            w=formant(np.median(f)*h,v)
            if w>.01: a+=w*np.sin(ph*h+r.uniform(0,6))/h**.35
        o+=a*(1+.12*np.sin(2*np.pi*r.uniform(.1,.3)*t+r.uniform(0,6)))
    return o/n
def verb(a,t,wet,seed=1,wrap=False):
    n=int(t*SR); r=np.random.default_rng(seed).normal(size=n)*np.exp(-np.arange(n)/SR*6.9/t); r=sosfilt(butter(2,2600,fs=SR,output='sos'),r); r/=np.sqrt((r*r).sum()); w=fftconvolve(a,r)
    if wrap: o=a.copy(); w2=np.zeros(len(a)); 
    if wrap:
        for i in range(0,len(w),len(a)): s=w[i:i+len(a)]; w2[:len(s)]+=s
        return o+w2*wet
    o=np.zeros(len(a)+n); o[:len(a)]+=a; o[:len(w)]+=w*wet; return o
norm=lambda a,p=.85:a/np.abs(a).max()*p
S={}
lead=[(62,2),(65,1),(67,1),(69,2),(67,1),(65,1),(62,2),(60,2),(62,1),(65,1),(67,2),(65,1),(60,1),(62,2)]
low=[(50,4),(53,2),(50,2),(50,2),(48,2),(50,2),(48,2),(48,2),(50,2)]
mid=[(57,4),(60,2),(57,2),(57,2),(55,2),(57,2),(60,2),(55,2),(57,2)]
h=sing(lead,'oo',1,7,11,1)*.9+sing(lead,'oo',.5,6,9,2)*.8+sing(mid,'mm',1,6,9,3)*.7+sing(low,'mm',1,7,8,4)*.9; S['L_hymn']=norm(verb(h,2.2,.5,3,True),.8)
def br(d,a,b,s):  # thirty people taking one breath
    n=int(d*SR); r=np.random.default_rng(s).normal(size=n); e=np.linspace(0,1,n)**1.6; e[-int(.05*SR):]*=np.linspace(1,0,int(.05*SR)); x=sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),r)*e; return x
S['gasp']=norm(verb(br(.62,700,3400,5)+.5*br(.62,1500,5200,6),1.2,.4,4),.8)
c=sing([(50,3)],'ah',1,8,30,8)+sing([(51,3)],'ah',1,6,30,9)*.8+sing([(57,3)],'ah',1,7,30,10)+sing([(63,3)],'ah',1,7,34,11)*.7; e=np.linspace(0,1,len(c)); e=np.minimum(1,e*7)*np.minimum(1,(1-e)*2.2); S['choir']=norm(verb(c*e,2.4,.5,5),.9)
n=int(8*SR); t=np.arange(n)/SR; d=sum(np.sin(2*np.pi*f*t+p)*a*(1+.4*np.sin(2*np.pi*q*t+p)) for f,p,a,q in [(55,0,1,.125),(55.5,2,.8,.25),(82.5,1,.4,.375),(110.25,3,.3,.125),(165,4,.1,.5)]); w=np.zeros(n)
for k in range(46):  # whispering, no word of it whole
    i=int(R.uniform(0,n)); m=int(R.uniform(.05,.16)*SR); x=sosfilt(butter(2,[R.uniform(900,2200),R.uniform(2600,6000)],'band',fs=SR,output='sos'),R.normal(size=m))*np.hanning(m)*R.uniform(.4,1); w[(i+np.arange(m))%n]+=x
S['L_sense']=norm(d*.5+w*1.5,.75)
def enc(a,k): return subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','56k','-f','mp3','pipe:1'],input=np.asarray(a,np.float32).tobytes(),capture_output=True).stdout
idx=json.load(open(OUT+'sfx.json')); buf=open(OUT+'sfx.bin','rb').read()
first=min([v[0] for k,v in idx.items() if k in S] or [len(buf)]); buf=buf[:first]; idx={k:v for k,v in idx.items() if k not in S}
for k,a in S.items(): b=enc(a,k); idx[k]=[len(buf),len(b),round(len(a)/SR,3)]; buf+=b
open(OUT+'sfx.bin','wb').write(buf); json.dump(idx,open(OUT+'sfx.json','w')); print({k:idx[k] for k in S},len(buf))
