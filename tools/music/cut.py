import numpy as np,soundfile as sf,subprocess,json,os,hashlib,pyloudnorm as pl,librosa,warnings; warnings.filterwarnings('ignore')
from scipy import signal
OUT='/root/work/game/public/audio/music/'; os.makedirs(OUT,exist_ok=True); PAD=.15
SRC={'R':('The Road to Redemption','Redemption'),'Z':('The Road to Zion','Zion')}; W={k:sf.read(v[1]+'.wav') for k,v in SRC.items()}
# id, source, start, loop start, end, crossfade, category, gain in game (dB), where it plays, why
C=[
('title','R',0.0,27.574,46.440,.9,'Main title and menu',-3,'Title screen and menus','low opening that builds once, then an even middle (loudness spread 3.8 dB)'),
('combat','R',50.352,50.352,79.354,.35,'Standard combat',-1,'Fights with up to two attackers','note attacks up to 2.1 times the track average between 0:54 and 1:04, tempo steps up from 136 to about 141'),
('combat_high','R',79.354,79.354,109.923,.35,'Standard combat',0,'Fights with three or more attackers, or when Isaiah is badly hurt','most percussive stretch of the track (percussive share up to 0.29)'),
('triumph','R',109.923,None,125.0,0,'Emotional cinematics',-1,'The Warden falls','loudest rise in the first two minutes, then a sudden drop at 2:05'),
('boss','R',125.0,138.658,158.929,.3,'Boss battles',0,'Rusk rises (opening 14 s), then the Warden fight','drops to -31 dB, climbs 13 dB in 8 s, then stays loud and percussive (spread 1.4 dB)'),
('suspicion','R',171.166,171.166,181.325,.5,'Stealth and suspicion',-3,'A patrol has heard or seen something, or is searching','two thirds of its energy below 120 Hz, dull tone, pulsing percussion'),
('coda','R',181.325,None,188.35,0,'Emotional cinematics',-3,'Black screen: "Three weeks later"','closing notes falling to silence'),
('sorrow','Z',0.0,15.697,30.917,1.2,'Emotional cinematics',-3,'Sarah at home, the empty cabin, quiet story scenes','sparse and soft-edged: almost no percussion (0.04), long dynamic swells'),
('explore','Z',30.917,44.873,73.700,.9,'Atmospheric exploration',-6,'Quarters, cotton and woods while nobody is hunting','slow, quiet and even, darker tone than the rest of the track'),
('sanctuary','Z',73.700,73.700,102.446,.9,'Safe houses and sanctuary',-5,'The forge with Samuel, the walk home, the hush harbor','steady loudness, few sharp attacks, warmer mid tone'),
('north','Z',102.446,116.773,134.664,1.1,'Atmospheric exploration',-4,'After Isaiah finds the North Star','keeps rising from the piece before it, then holds steady (spread 1.9 dB)'),
('reveal','Z',134.664,None,144.1,0,'Emotional cinematics',-2,'The hidden ledger is opened','full, held 9 s swell that stops dead at 2:24'),
('stealth','Z',144.0,145.369,155.910,.6,'Stealth and suspicion',-5,'Sneaking close to enemies that have not noticed','bass almost gone (0.19 of energy), quiet, picked attacks'),
('freedom','Z',157.250,None,227.60,0,'Freedom and ending credits',0,'From the fence line through the end screen','longest climb in either track, peaking at 3:45 before a hard drop'),
('pursuit','Z',235.741,235.741,256.615,.3,'Enemy pursuit',-1,'Isaiah is being hunted','most frequent attacks of the whole track (1.6 to 2.1 times average) over heavy bass'),
('dread','Z',262.70,263.616,274.889,2.6,'Psychological horror',-2,'The main house, the Hollow standing in line, Jeremiah turning','lowest, darkest passage (tone centre 577 Hz), hardly any attacks'),
('last_blow','Z',280.05,None,287.08,0,'Psychological horror',-2,'Isaiah dies','one hard low hit left to ring out'),
]
SKIP=[('R',46.440,50.352,'join between two sections'),('R',158.929,171.166,'big finish of the fight section; no seamless loop found and too short to stand alone'),('R',188.35,189.96,'silence'),('Z',155.910,157.250,'join between two sections'),('Z',227.60,235.741,'build-up into the pursuit section; a chase has to start at once'),('Z',256.615,262.70,'join between two sections'),('Z',274.889,280.05,'fades almost to nothing (used only as the crossfade tail of dread)')]
def refine(x,sr,s,e):
    # slide the end by up to 45 ms so the waves line up at the join
    n=int(.35*sr); m=x.mean(1); sos=signal.butter(4,1500,output='sos',fs=sr); a=signal.sosfilt(sos,m[max(0,s-n):s+n]); w=int(.045*sr); a0=max(0,s-n); off=e-(s-a0); best=(-9,0)
    seg=signal.sosfilt(sos,m[off-w:off+len(a)+w])
    for d in range(-w,w,4):
        b=seg[w+d:w+d+len(a)]; 
        if len(b)<len(a): continue
        c=(a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum()+1e-9)
        if c>best[0]: best=(c,d)
    return e+best[1],best[0]
G={}; M=[]
for id,k,s,ls,e,xf,cat,gain,where,why in C:
    x,sr=W[k]; S,E=int(s*sr),min(len(x),int(e*sr)); lead=int(.012*sr); S=max(0,S-lead)
    if ls is None:
        y=x[S:E].copy(); f=int(.012*sr); y[:f]*=np.linspace(0,1,f)[:,None]; o=int((2.6 if id=='freedom' else .5 if id=='triumph' else .35)*sr); y[-o:]*=(np.cos(np.linspace(0,np.pi/2,o))**2)[:,None]; ent=dict(); corr=None
        if id=='reveal': o=int(.12*sr)
    else:
        L=int(ls*sr); E,corr=refine(x,sr,L,E); n=int(xf*sr); n=min(n,L) ; body=x[L:E].copy(); t=np.linspace(0,1,n)[:,None]
        pre=x[L-n:L]; a=np.sin(t*np.pi/2); b=np.cos(t*np.pi/2)
        if corr>.5: a,b=t,1-t   # waves already agree: equal gain, or the join would swell
        body[-n:]=body[-n:]*b+pre*a
        intro=x[S:L].copy() if L-S>lead+10 else np.zeros((0,2)); p=int(PAD*sr); y=np.vstack([intro,body,np.tile(body,(1,1))[:p]]) if len(intro) else np.vstack([body[-p:],body,body[:p]])
        st=len(intro) if len(intro) else p
        # with an intro, the loop region starts a pad later so any decoder delay still falls inside repeating sound
        if len(intro): y=np.vstack([intro,body,body[:2*p]]); st+=p
        f=int(.012*sr); y=y.copy(); y[:f]*=np.linspace(0,1,f)[:,None]; ent=dict(loop=[round(st/sr,5),round((st+len(body))/sr,5)],start=0 if len(intro) else round(PAD,3))
    m=pl.Meter(sr); l=m.integrated_loudness(y); g=-18-l; y=y*10**(g/20); pk=np.abs(signal.resample_poly(y,4,1,axis=0)).max(); lim=10**(-1.5/20)
    if pk>lim: # soft-limit the few peaks rather than turn the cue down
        env=np.maximum(1,np.abs(y).max(1)/(lim*.97)); env=signal.oaconvolve(np.maximum.reduce([np.roll(env,i) for i in range(-220,221,20)]),np.hanning(441)/np.hanning(441).sum(),'same'); y=y/np.maximum(env,1)[:,None]
    sf.write('/tmp/c.wav',y,sr); fn=f'{id}.mp3'; subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/c.wav','-c:a','libmp3lame','-b:a','112k','-joint_stereo','1','-map_metadata','-1',OUT+fn],check=True)
    G[id]=dict(gain=gain,**ent)
    mono=y.mean(1); 
    M.append(dict(id=id,file='audio/music/'+fn,source=SRC[k][0]+'.mp3',source_start=round(s,3),source_end=round(E/sr if ls is not None else e,3),loop_from=ls,plays='loop' if ls is not None else 'once',seconds=round(len(y)/sr,2),classification=cat,gameplay=where,basis=why,loudness_lufs=round(m.integrated_loudness(y),1),gain_db=gain,join_match=None if corr is None else round(float(corr),2),kb=os.path.getsize(OUT+fn)//1024))
json.dump(G,open(OUT+'soundtrack.json','w'),indent=0)
json.dump(dict(cues=M,not_used=[dict(source=SRC[a][0]+'.mp3',start=b,end=c,reason=d) for a,b,c,d in SKIP]),open('manifest.json','w'),indent=1)
for m in M: print(m['id'],m['seconds'],'s',m['kb'],'KB lufs',m['loudness_lufs'],'join',m['join_match'],G[m['id']])
print(sum(m['kb'] for m in M),'KB')
