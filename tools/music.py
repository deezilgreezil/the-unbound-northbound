"""Original score, synthesised: bowed strings, low drum, plucked gut-string. Loops wrap their own tails."""
import numpy as np,subprocess,sys,os
from scipy.signal import butter,sosfilt,fftconvolve
SR=32000; OUT='/root/work/game/public/audio/'; R=np.random.default_rng(11)
N=dict(C=0,Db=1,D=2,Eb=3,E=4,F=5,Gb=6,G=7,Ab=8,A=9,Bb=10,B=11)
def hz(n): return 440*2**((N[n[:-1]]+12*(int(n[-1])+1)-69)/12)
def flt(a,lo,hi): return sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),a)
def lp(a,f,o=2): return sosfilt(butter(o,f,fs=SR,output='sos'),a)
def bow(n,d,v=.5,att=.5,rel=.9,vib=1,trem=0,harm=1.0,slide=None,dark=1.0):
    f=hz(n); L=int((d+rel)*SR); t=np.arange(L)/SR; o=np.zeros(L)
    for k in range(3):
        vr=5.1+.4*k; vd=.0042*vib*np.clip(t/.9-.4,0,1); ff=f*(1+vd*np.sin(2*np.pi*vr*t+k*2)+(k-1)*.0016)
        if slide: ff=ff*np.where(t<slide[1],2**(slide[0]/12*(1-t/slide[1])**2),1)
        ph=2*np.pi*np.cumsum(ff)/SR; s=np.zeros(L)
        for h in range(1,int(min(26,7000/f))): s+=np.sin(h*ph+k*h)*(1/h**(1.05+.25*dark))*(1 if h%2 else .8)
        o+=s
    nb=flt(R.normal(size=L),700,3400)*.10*(1+.5*np.sin(t*9)); o=o/3+nb
    body=o*.55+flt(o,240,330)*1.1+flt(o,420,620)*.8+flt(o,1000,1500)*.35*harm; env=np.clip(t/att,0,1)**1.4*np.where(t<d,1,np.clip(1-(t-d)/rel,0,1)**1.6)*(1+.10*np.sin(2*np.pi*.7*t+R.uniform(0,6)))
    if trem: env*=.45+.55*np.abs(np.sin(np.pi*trem*t))
    return body*env*v*.32
def pluck(n,v=.5,d=2.4,br=.5):
    f=hz(n); P=int(SR/f); L=int(d*SR); b=lp(R.uniform(-1,1,P+4),2200+3000*br)[:P]; o=np.zeros(L); o[:P]=b
    for i in range(P,L,P):
        seg=o[i-P:i]; nx=.5*(seg+np.roll(seg,1))*.996; o[i:min(L,i+P)]=nx[:min(L,i+P)-i]
    return (o*.6+flt(o,180,420))*v*.55*np.clip(np.linspace(d*2,0,L),0,1)
def drum(v=.8,f=52,d=.9,sk=.25): t=np.arange(int(d*SR))/SR; return (np.sin(2*np.pi*(f*t+f*.5*(1-np.exp(-t*22))/22*4))*np.exp(-t*6)+lp(R.normal(size=len(t)),500)*np.exp(-t*28)*sk*3)*v
def tick(v=.3): t=np.arange(int(.18*SR))/SR; return flt(R.normal(size=len(t)),1200,4200)*np.exp(-t*45)*v
def scrape(d,v=.2): L=int(d*SR); t=np.linspace(0,1,L); return flt(R.normal(size=L),900,2600)*np.sin(np.pi*t)**2*v*(.5+.5*np.abs(np.sin(t*40)))
class Tr:
    def __init__(s,T): s.T=T; s.n=int(T*SR); s.b=np.zeros((s.n,2))
    def add(s,t,a,pan=0,g=1):
        i=(int(t*SR)+np.arange(len(a)))%s.n; np.add.at(s.b[:,0],i,a*g*np.sqrt((1-pan)/2)*1.4); np.add.at(s.b[:,1],i,a*g*np.sqrt((1+pan)/2)*1.4)
    def out(s,name,rv=2.6,wet=.45,dark=2600,br='80k'):
        n=int(rv*SR); w=np.zeros_like(s.b)
        for c in(0,1): ir=lp(np.random.default_rng(3+c).normal(size=n)*np.exp(-np.arange(n)/SR*6.9/rv),dark); ir/=np.sqrt((ir**2).sum()); x=fftconvolve(np.concatenate([s.b[:,c],s.b[:,c]]),ir)[s.n:2*s.n]; w[:,c]=x
        a=s.b+w*wet; a=a/np.abs(a).max()*.82; a=np.tanh(a*1.15)/1.15
        subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0','-c:a','libmp3lame','-b:a',br,OUT+name+'.mp3'],input=a.astype(np.float32).tobytes()); print(name,s.T,os.path.getsize(OUT+name+'.mp3')//1024,'KB')
def title():
    t=Tr(38.4); b=2.4
    for i,(a,c) in enumerate([('D2','A2'),('D2','A2'),('Bb1','F2'),('C2','G2'),('D2','A2'),('G1','D2'),('A1','E2'),('D2','A2')]): t.add(i*2*b,bow(a,2*b,.55,1.2,1.4),-.2); t.add(i*2*b,bow(c,2*b,.30,1.4,1.4),.25)
    m=[(0,'A3',3),(3,'C4',1),(4,'D4',3),(7,'C4',.5),(7.5,'A3',.5),(8,'G3',2),(10,'A3',2),(12,'F3',3.6)]
    for s,n,d in m: t.add(.6+s*b*1.0*.98,bow(n,d*b*.96,.62,.35,.8,1.3,slide=(-1,.18) if d>2 else None),.05)
    for i in range(16): t.add(i*b,drum(.5 if i%4==0 else .22,46),0)
    for i,n in enumerate(['D3','A3','D4','F4','A3','C4','G3','D3']*4): t.add(i*b/2+.02*R.uniform(),pluck(n,.16,2.5),.4)
    t.out('m_title')
def explore():
    t=Tr(52); 
    for s,n,d,p in[(0,'D2',11,-.2),(12,'C2',9,.1),(24,'D2',12,-.2),(38,'Bb1',11,.1)]: t.add(s,bow(n,d,.40,3.5,3.5,.5,dark=1.6),p)
    for s,n,d in[(3,'A3',3.2),(6.4,'G3',1.6),(8.2,'F3',3.6),(27,'D4',2.6),(29.8,'C4',1.4),(31.4,'A3',4.4),(43,'E3',2.2),(45.4,'D3',4)]: t.add(s,bow(n,d,.26,.9,1.8,1.1),.25)
    for s,n in[(16,'D4'),(16.5,'A3'),(17.4,'F3'),(20,'C4'),(20.6,'G3'),(35,'A3'),(35.7,'D4'),(37,'E4')]: t.add(s,pluck(n,.16,3),-.4)
    for s in(1,25,39): t.add(s,drum(.28,40,1.2,.1))
    for s in(13,33,47): t.add(s,scrape(3.2,.05),.6)
    t.out('m_explore',3.6,.7,2000,'72k')
def suspense():
    t=Tr(24)
    for s,n,d in[(0,'D2',12),(12,'Eb2',11.4)]: t.add(s,bow(n,d,.42,2.5,2,.3,dark=1.7),0)
    for s,n in[(0,'A4'),(6,'Bb4'),(12,'A4'),(18,'Ab4')]: t.add(s,bow(n,5.7,.12,1.8,1.4,.5,trem=9),.5); t.add(s+.1,bow({'A4':'Eb4','Bb4':'E4','Ab4':'D4'}[n],5.6,.10,2,1.4,.5,trem=8),-.5)
    for i in range(16): t.add(i*1.5,drum(.42,44,.7,.08)); t.add(i*1.5+.26,drum(.26,42,.6,.05))
    for s in(4,10.5,17,22): t.add(s,scrape(1.6,.09),-.3 if s<12 else .5)
    t.out('m_suspense',2.6,.5,2400,'64k')
def pursuit():
    q=60/138; T=32*q; t=Tr(T)
    for i in range(64):
        n=['D2','D2','F2','D2','D2','Eb2','D2','C2'][i%8] if (i//16)%2==0 else ['Bb1','Bb1','D2','Bb1','C2','C2','Eb2','C2'][i%8]; t.add(i*q/2,bow(n,q*.32,.55 if i%4==0 else .38,.015,.10,0),-.15)
    for i in range(32):
        if i%4==0: t.add(i*q,drum(.85,50))
        if i%8 in(3,6): t.add(i*q+q/2,drum(.55,62,.5))
        t.add(i*q,tick(.10)); t.add(i*q+q/2,tick(.05),.4)
    for s,n,d in[(0,'A4',4),(4,'Bb4',3),(7,'A4',1),(8,'F4',7),(16,'D5',4),(20,'C5',3),(23,'Bb4',1),(24,'A4',7.5)]: t.add(s*q,bow(n,d*q,.24,.12,.4,1.2,trem=138/60*4/2),.3)
    t.out('m_pursuit',1.6,.32,2600,'80k')
def combat():
    q=60/112; T=32*q; t=Tr(T)
    for i in range(32):
        if i%8 in(0,3,6): t.add(i*q,drum(.95,46))
        if i%8 in(2,5): t.add(i*q+q/2,drum(.6,70,.4))
        if i%4==2: t.add(i*q,tick(.28)); 
    for i in range(16): n=['D2','D2','Eb2','D2','F2','Eb2','C2','Db2'][i%8]; t.add(i*2*q,bow(n,q*1.5,.62,.03,.25,.2),-.1); t.add(i*2*q,bow({'D2':'A2','Eb2':'Bb2','F2':'C3','C2':'G2','Db2':'Ab2'}[n],q*1.4,.40,.03,.25,.2),.2)
    for s,n,d in[(0,'D4',1.5),(1.5,'Eb4',.5),(2,'D4',2),(6,'C4',2),(8,'Bb3',4),(16,'F4',1.5),(17.5,'Eb4',.5),(18,'D4',4),(24,'Ab3',2),(26,'A3',5)]: t.add(s*q,bow(n,d*q,.34,.05,.4,1.2,slide=(-1.5,.12)),.15)
    t.out('m_combat',1.5,.3,2600,'80k')
def boss():
    q=60/96; T=48*q; t=Tr(T); ro=['D2','D2','Bb1','C2','D2','D2','F2','E2','D2','D2','G1','A1']
    for i,n in enumerate(ro): 
        t.add(i*4*q,bow(n,4*q*.96,.60,.08,.4,.5),-.1)
        for k in range(8): t.add((i*4+k*.5)*q,bow(n[:-1]+str(int(n[-1])+1),q*.24,.34 if k%4 else .5,.012,.08,0),.25)
        t.add(i*4*q,drum(1.0,42,1.2)); t.add((i*4+1.5)*q,drum(.6,42)); t.add((i*4+2)*q,drum(.9,46)); t.add((i*4+3)*q,drum(.5,60,.5)); t.add((i*4+3.5)*q,drum(.55,60,.5))
        for k in(1,3): a=np.sin(2*np.pi*310*np.arange(int(.5*SR))/SR)*np.exp(-np.arange(int(.5*SR))/SR*14)+np.sin(2*np.pi*873*np.arange(int(.5*SR))/SR)*np.exp(-np.arange(int(.5*SR))/SR*20)*.6; t.add((i*4+k)*q,a*.13,.5)
    for s,n,d in[(0,'A3',3),(3,'D4',1),(4,'F4',3),(7,'E4',1),(8,'D4',2),(10,'Bb3',2),(12,'C4',4),(16,'A4',3),(19,'G4',1),(20,'F4',3),(23,'D4',1),(24,'A4',2),(26,'C5',2),(28,'B4',2),(30,'Ab4',2),(32,'A4',6),(40,'Bb4',4),(44,'A4',3.6)]: t.add(s*q,bow(n,d*q,.34,.08,.5,1.3),.1); t.add(s*q,bow(n[:-1]+str(int(n[-1])-1),d*q,.20,.1,.5,1.2),-.3)
    t.out('m_boss',1.9,.36,2600,'80k')
def sanctuary():
    t=Tr(44.8); b=1.4
    for i,ch in enumerate([('D2','A2','F3'),('Bb1','F2','D3'),('F2','C3','A3'),('C2','G2','E3'),('D2','A2','F3'),('G1','D2','Bb2'),('Bb1','F2','D3'),('F2','C3','A3')]):
        for k,n in enumerate(ch): t.add(i*4*b,bow(n,4*b*.97,.26-.05*k,1.2,1.4,.8,dark=1.4),(-.3,.1,.35)[k])
        for k,o in enumerate([0,1,2,1,2,1,2,1]): n=ch[o]; t.add(i*4*b+k*b/2+R.uniform(0,.025),pluck(n[:-1]+str(int(n[-1])+1),.17 if k else .24,2.6,.3),-.35)
    for s,n,d in[(1,'A3',2),(3,'C4',1),(4,'D4',3),(8,'C4',1.5),(9.5,'A3',.5),(10,'F3',4),(16,'D4',2),(18,'F4',2),(20,'D4',1.5),(21.5,'C4',.5),(22,'A3',2),(24,'Bb3',2),(26,'A3',1),(27,'G3',1),(28,'A3',3.5)]: t.add(s*b,bow(n,d*b*.97,.36,.3,.8,1.3,slide=(-.8,.2) if d>=2 else None),.12)
    t.out('m_sanctuary',2.8,.5,2300,'80k')
{k:v for k,v in globals().items()}[sys.argv[1]]() if len(sys.argv)>1 else None
