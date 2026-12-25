"""Pack CC0 recordings (OpenGameArt mirror) into one sfx.bin of mp3 chunks + index, with a credits list."""
import subprocess,numpy as np,json,os,sys
from concurrent.futures import ThreadPoolExecutor
DL='/root/work/dl/'; LST=[l.rstrip('\n').split(':',1) for l in open('/tmp/sfx.txt')]; SR=32000; OUT='/root/work/game/public/audio/'; os.makedirs(OUT,exist_ok=True); CR={}
def find(sub):
    r=[(d,p) for d,p in LST if sub in p and p.lower().rsplit('.',1)[-1] in('wav','ogg','flac','mp3')]
    if not r:
        import re as _r; pre=_r.split(r'\d',sub.split('/',1)[-1] if False else sub)[0]; r=[(d,p) for d,p in LST if pre in p and p.lower().rsplit('.',1)[-1] in('wav','ogg','flac','mp3')]; print('missing',sub,'->',r[0][1] if r else None)
        if not r: r=[x for x in LST if 'fabric-rustling' in x[1] and x[1].endswith('ogg')]
    r.sort(key=lambda x:len(x[1])); return r[0]
_c={}
def load(sub):
    if sub in _c: return _c[sub]
    d,p=find(sub); raw=subprocess.run(['git','-C',DL+d,'show','HEAD:'+p],capture_output=True,env={**os.environ,'GIT_TERMINAL_PROMPT':'0'}).stdout
    pcm=subprocess.run(['ffmpeg','-v','error','-i','pipe:0','-ac','1','-ar',str(SR),'-f','f32le','pipe:1'],input=raw,capture_output=True).stdout; a=np.frombuffer(pcm,np.float32).copy()
    if len(a)==0: print('EMPTY',sub,p,len(raw)); a=np.zeros(SR//4,np.float32)
    _c[sub]=a; CR.setdefault(p.split('/')[0].strip('"'),set()).add(p.split('/')[-1]); return a
def trim(a,th=.02):
    m=np.abs(a).max()+1e-9; i=np.where(np.abs(a)>m*th)[0]; return a[max(0,i[0]-int(.004*SR)):min(len(a),i[-1]+int(.06*SR))]
def slices(a,n,mx=.45,gap=.16):
    """split a recorded sequence at its loudest onsets"""
    w=int(.01*SR); e=np.sqrt(np.convolve(a*a,np.ones(w)/w,'same'))[::w]; th=e.max()*.28; out=[];i=0; g=int(gap*100)
    while i<len(e):
        if e[i]>th: s=max(0,i*w-int(.012*SR)); out.append(a[s:s+int(mx*SR)].copy()); i+=g
        else: i+=1
    out.sort(key=lambda x:-np.abs(x).max()); return out[:n]
def fade(a,i=.003,o=.05): a=a.copy(); n=int(i*SR);m=min(len(a)//2,int(o*SR)); a[:n]*=np.linspace(0,1,n); a[-m:]*=np.linspace(1,0,m); return a
def norm(a,p=.89): return a/(np.abs(a).max()+1e-9)*p
def pitch(a,f): return np.interp(np.arange(0,len(a)-1,f),np.arange(len(a)),a).astype(np.float32)
def lp(a,fc):
    from scipy.signal import butter,sosfilt; return sosfilt(butter(2,fc,fs=SR,output='sos'),a).astype(np.float32)
def hp(a,fc):
    from scipy.signal import butter,sosfilt; return sosfilt(butter(2,fc,'high',fs=SR,output='sos'),a).astype(np.float32)
def verb(a,t=1.6,wet=.35,seed=1,dark=3000):
    from scipy.signal import fftconvolve; n=int(t*SR); r=np.random.default_rng(seed).normal(size=n)*np.exp(-np.arange(n)/SR*6.9/t); r=lp(r,dark); r/=np.sqrt((r*r).sum()); w=fftconvolve(a,r); o=np.zeros(len(a)+n); o[:len(a)]+=a; o[:len(w)]+=w*wet; return o.astype(np.float32)
def cut(a,s,d): return a[int(s*SR):int((s+d)*SR)]
def loop(a,s,d,x=.6):
    b=a[int(s*SR):int((s+d+x)*SR)].copy(); n=int(x*SR); L=len(b)-n; k=np.sqrt(np.linspace(0,1,n)); b[:n]=b[:n]*k+b[L:L+n]*np.sqrt(1-np.linspace(0,1,n)); return b[:L]
def mix(*xs):
    n=max(len(x) for x in xs); o=np.zeros(n,np.float32)
    for x in xs: o[:len(x)]+=x
    return o
S={}
def one(n,a,o=.05,p=.89): S[n]=norm(fade(a,o=o),p)
def many(n,L): 
    for i,a in enumerate(L): one(f'{n}{i}',a)
def spec():
    K='[kdd]DifferentSteps_0/'; many('step_leaf',slices(load(K+'leaves01'),3)+slices(load(K+'leaves02'),2)); many('step_mud',[trim(load(f'25-CC0-mud-sfx/mud_{i:02d}.ogg'))[:int(.4*SR)] for i in(1,3,5,7,9)]); many('step_wood',slices(load(K+'wood01'),3)+slices(load(K+'wood02'),2)); many('step_dirt',[trim(load(f'footsteps/footsteps/step_lth{i}.ogg'))[:int(.4*SR)] for i in(1,2,4)]); many('step_water',[trim(load(f'100-CC0-SFX_0/splash_0{i}.ogg'))[:int(.6*SR)] for i in(1,2)])
    many('rustle',[trim(load(f'rustle/rustle{i:02d}.flac'))[:int(.7*SR)] for i in(1,3,5,7)]); one('cloth',trim(load('fabric-rustling/rustling'))[:SR]); one('paper',trim(load('100-CC0-SFX_0/paper_03'))[:SR])
    an=load('hammer-on-anvil/forger_0'); many('anvil',slices(an,3,1.2,.4)); many('clang',[trim(load(f'clangs/clang - Marker #{i}.wav'))[:int(1.1*SR)] for i in(1,4,7)]); many('iron',[trim(load(f'cast iron clangs - Marker #{i}.wav'))[:SR] for i in(4,12,20)])
    many('hit',[lp(trim(load(f'hits/hit{i:02d}.mp3.flac')),4200)[:int(.5*SR)] for i in(1,4,7,9)]); many('flesh',[trim(load(f'wet_breaks/Wet Break {i}.wav'))[:int(.7*SR)] for i in(1,3,5,7)]); many('bone',[trim(load(f'deep_breaks/Deep Break {i}.wav'))[:int(.7*SR)] for i in(1,4,8)]); many('splat',[trim(load(f'impsplat/impactsplat0{i}.mp3.flac'))[:int(.7*SR)] for i in(1,4)])
    many('wood',[trim(load(f'wood_impact/crack0{i}.mp3.flac'))[:int(.9*SR)] for i in(1,3,5,7)]); one('woodfall',trim(load('100-CC0-wood-metal-SFX/wood_falling_05'))[:2*SR]); one('crash',mix(trim(load('sfx_breaking_and_falling/bfh1_breaking_01'))[:2*SR],pitch(trim(load('wood_impact/crack04.mp3.flac')),.6)[:2*SR])); one('collapse',mix(pitch(trim(load('cave-in/cave_in')),.85)[:int(3.5*SR)],pitch(trim(load('wood_impact/crack07.mp3.flac')),.5)[:3*SR]),o=.8)
    sw=load('air-whoosh/whoosh2_0'); one('whoosh0',trim(sw)[:int(.5*SR)]); one('whoosh1',pitch(trim(sw),.75)[:int(.6*SR)]); one('whoosh2',pitch(trim(sw),.5)[:int(.9*SR)])
    bp=trim(load('gunshots/Black Powder')); sh=trim(load('sounds/sounds/shotty')); one('revolver',verb(mix(bp[:int(.9*SR)]*.9,sh[:int(.5*SR)]*.35),1.3,.30),o=.4); one('shotgun',verb(mix(pitch(sh,.86)[:int(1.1*SR)],pitch(bp,.7)[:int(1.1*SR)]*.8),1.8,.42),o=.6); one('shot_far',lp(verb(pitch(bp,.9)[:SR],2,.9),1400),o=.8)
    one('cock',trim(load('toy-double-barrel-shotgun-cocked'))[:int(.6*SR)]); one('dry',trim(load('toy-double-barrel-shotgun-left-trigger'))[:int(.4*SR)]); one('reload_a',trim(load('gun-reload-sounds/gunreload1'))[:int(1.4*SR)]); one('ram',trim(load('ShotgunSounds/Shell in Chamber'))[:int(.8*SR)]); one('ratchet',trim(load('workshop - ratchet2'))[:int(1.5*SR)])
    one('door',trim(load('creaky-door-hinge-spooky/creaky_door_hinge'))[:int(3*SR)],o=.3); one('door_open',trim(load('DoorLockSounds/DoorOpen.wav'))[:2*SR]); one('locked',trim(load('LockedDoorHandleJiggle.wav'))[:int(1.2*SR)]); one('unlock',trim(load('DoorLockSounds/UnlockDoor.wav'))[:int(1.5*SR)]); one('irondoor',trim(load('iron-door/iron_door_0'))[:int(2.5*SR)],o=.3); one('chain0',trim(load('winch/winch - Marker #2.wav'))[:int(1.6*SR)]); one('chain1',trim(load('winch/winch - Marker #5.wav'))[:int(1.6*SR)]); one('keys',trim(load('100-CC0-wood-metal-SFX/keys_04'))[:SR]); one('pick',trim(load('lockpicking-sound'))[:2*SR])
    # plantation bell: struck bronze by additive partials
    t=np.arange(int(5*SR))/SR; f0=392; b=sum(a*np.sin(2*np.pi*f0*r*t+i)*np.exp(-t/d) for i,(r,a,d) in enumerate([(.5,.5,3.2),(1,.8,2.4),(1.19,.6,1.9),(1.5,.35,1.5),(2,.7,1.2),(2.51,.35,.8),(3.01,.25,.6),(4.1,.2,.35),(5.4,.15,.2)])); S['bell']=norm(fade(verb((b+np.random.default_rng(1).normal(size=len(t))*np.exp(-t*90)*.6).astype(np.float32),2.5,.35),o=1.2),.8)
    many('hollow',[pitch(trim(load(f'zombies/zombies/zombie-{i}.wav')),.92)[:int(2.4*SR)] for i in(1,4,6,8,13,17)]); one('hollow_scream',verb(pitch(trim(load('zombienoises/fastzombie1')),.85)[:int(2*SR)],1.5,.3),o=.3); one('hollow_die',pitch(trim(load('zombie-pain/zombie_pain.wav')),.85)[:int(2*SR)],o=.3); one('hollow_hurt',pitch(trim(load('zombienoises/zombienoise2')),1.0)[:int(1.2*SR)])
    one('dog_growl',trim(load('dog/dog-growl.flac'))[:3*SR],o=.3); one('dog_snarl',trim(load('dog/dog-snarl.flac'))[:int(1.6*SR)]); bk=load('dog-barking-mono/dog_barking_mono'); many('dog_bark',[pitch(x,.82) for x in slices(bk,3,.5,.25)]); one('dog_howl',verb(pitch(trim(load('wolf-monster-sound/wolf_monster_6')),.95)[:3*SR],2.2,.5),o=.8); one('dog_yelp',pitch(slices(bk,1,.4,.25)[0],1.9))
    one('warden_roar',verb(mix(pitch(trim(load('cc0-deep-monster-roar/monster_roar')),.72)[:int(3.4*SR)],pitch(trim(load('monster-snarls/monster-snarl-attack')),.6)[:3*SR]*.5),1.8,.35,dark=1800),o=.8); many('warden_grunt',[pitch(trim(load(f'silent_beast_growl{x}.mp3')),.75)[:int(1.8*SR)] for x in('','_1','_2')]); one('warden_hurt',pitch(trim(load('monster-snarls/monster-snarl-5')),.62)[:int(1.8*SR)],o=.3); one('slam',mix(pitch(trim(load('wood_impact/crack06.mp3.flac')),.5)[:int(1.4*SR)],lp((np.sin(2*np.pi*(38*np.arange(int(.9*SR))/SR+22*(1-np.exp(-np.arange(int(.9*SR))/SR*14))/14*3))*np.exp(-np.arange(int(.9*SR))/SR*5)).astype(np.float32),400)*1.2),o=.3)
    many('ov',[verb(pitch(trim(load(f'RPG Male Adventurer/{n}.wav')),.86)[:int(1.3*SR)],.7,.18) for n in('attack0','attack3','attackbig0')]); one('ov_shout',verb(pitch(trim(load('yelling sounds/1yell4.wav')),.88)[:int(1.6*SR)],1.4,.4),o=.3); one('ov_hurt',pitch(trim(load('RPG Male Adventurer/hurt2.wav')),.84)[:SR]); one('ov_die',pitch(trim(load('RPG Male Adventurer/death0.wav')),.84)[:2*SR],o=.3)
    many('isa_hurt',[trim(load(f'RPG Male Adventurer/hurt{i}.wav'))[:SR] for i in(5,8)]); many('isa_effort',[trim(load(f'yelling sounds/3grunt{i}.wav'))[:int(.8*SR)] for i in(4,)]+[trim(load('RPG Male Adventurer/attack6.wav'))[:int(.8*SR)]]); one('isa_die',trim(load('grunts-male-death-and-pain/death pain grunts'))[:int(1.8*SR)],o=.3); one('breath',loop(load('breathing-tired/breathing tired'),0,5,.4) if len(load('breathing-tired/breathing tired'))>5.5*SR else trim(load('breathing-tired/breathing tired')),p=.6); one('scream_far',lp(verb(pitch(trim(load('yelling sounds/3yell11.wav')),.95)[:2*SR],2.8,1.1),1500),o=1)
    hb=trim(load('heartbeat-sounds/heartbeat_slow_0'))[:int(1.1*SR)]; one('heart',lp(hb,300)); one('ignite',trim(load('catching-fire/flame_0'))[:2*SR],o=.4); one('water',trim(load('water-splash-and-sand-footsteps/splash1_0'))[:int(1.4*SR)]); one('drink',trim(load('100-CC0-SFX_0/glass_02'))[:int(.8*SR)]); one('owl',verb(trim(load('birdsCrickets/birdNight'))[:3*SR],1.8,.5),o=.5); one('frog0',trim(load('croak_01_0'))[:SR]); one('frog1',trim(load('croak_03'))[:SR]); one('crow',verb(trim(load('crow-caw/crow_caw'))[:2*SR],1.5,.4),o=.5); th=load('rain-long-thunder/rain-thunder'); 
    e=np.array([np.sqrt((lp(th,300)[i:i+SR]**2).mean()) for i in range(0,len(th)-6*SR,SR)]); k=int(e.argmax()); one('thunder',cut(lp(th,900),max(0,k-1),6),o=2)
    # beds
    r=load('amb-rain-loop-2/amb_rain2.flac'); S['L_rain']=norm(loop(r,1,min(9,len(r)/SR-2.2),.8),.6); w=load('windy-ambient-noise/windy_ambiance_0'); S['L_wind']=norm(loop(w,2,min(12,len(w)/SR-4),1),.7); c=load('crickets-ambient-noise-loopable/crickets_1'); S['L_crickets']=norm(loop(c,.5,min(8,len(c)/SR-1.6),.8),.5); f=load('fire-crackling/fire-1_0'); S['L_fire']=norm(loop(f,.5,min(8,len(f)/SR-1.6),.8),.7); sp=load('swamp_sounds/atmosphere_1'); S['L_swamp']=norm(loop(sp,.5,min(10,len(sp)/SR-1.8),.8),.6); wf=load('waterflow-sound/waterflow'); S['L_water']=norm(loop(wf,.5,min(7,len(wf)/SR-1.6),.8),.6)
    n=int(8*SR); g=np.random.default_rng(4).normal(size=n+SR); S['L_inferno']=norm(loop(mix(lp(g.astype(np.float32),180)*3,np.tile(S['L_fire'],3)[:n+SR]*.9),0,8,.9),.8)
def enc(a,k): return subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','56k' if k.startswith('L_') else '64k','-f','mp3','pipe:1'],input=np.asarray(a,np.float32).tobytes(),capture_output=True).stdout
if __name__=='__main__':
    with ThreadPoolExecutor(8) as ex:   # warm the file cache in parallel: replay the spec's lookups
        import re; src=open(__file__).read(); subs=set(re.findall(r"load\('([^']+)'\)",src)); list(ex.map(load,subs))
    spec(); idx={};buf=b'NBPACK01'+b'\0'*8   # own header, so nothing takes the pack for a single mp3 and writes tags into it
    with ThreadPoolExecutor(4) as ex: E=dict(zip(S,ex.map(lambda k:enc(S[k],k),S)))
    for k,b in E.items(): idx[k]=[len(buf),len(b),round(len(S[k])/SR,3)]; buf+=b
    open(OUT+'sfx.bin','wb').write(buf); json.dump(idx,open(OUT+'sfx.json','w')); json.dump({k:sorted(v) for k,v in CR.items()},open('/root/work/out/sfx_credits.json','w'),indent=0); print(len(S),'sounds',len(buf)//1024,'KB'); print({k:v[2] for k,v in idx.items()})
