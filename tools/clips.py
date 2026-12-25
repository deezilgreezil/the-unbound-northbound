import numpy as np,math,json; from pose import *; import pose, anims
from math import sin,cos,pi
C=[]
def add(name,keys,**k): c=build(name,keys,**k); C.append(c); return c
def derive(name,src,fn,speed=1.0,rng=None):
    c=lib(src); n=c['n']; a,b_=(0,n) if rng is None else rng; keys=[]; m=b_-a
    for i in range(a,b_):
        p=Pose(src,i/c['fps']); p=fn(p,(i-a)/max(1,m-1)) or p; keys.append(((i-a)/c['fps']/speed,p,'l'))
    return add(name,keys)
def P(src='Sword_Idle',t=0): return Pose(src,t)
v=lambda *a:np.array(a,float)
def grip(p,k='R'): return p.fingers(k,'Sword_Idle',0)
# ------------------------------------------------ Isaiah: melee
def guard(two=False):
    p=P('Idle_Loop',0); p.hips(0,-.07,.02,p=4); p.feet((.17,.17,12),(-.17,-.20,-28)); p.spine(8,-14,0).turn('head',2,12); grip(p).hand('R',v(-.27,1.02,.24),hd=(.15,.86,.48),fd=(.35,-.25,.9)); p.fingers('L','Sword_Idle').hand('L',v(.22,1.06,.30),hd=(.2,.9,.2),fd=(-.5,.2,.9)); return p
g=guard()
def m(hx,hy,hz,hp,yw,sp,sy,sr,R,hd,fd,L=None,fl=(.17,.17,12),fr=(-.17,-.20,-28),head=(0,0),el=None):
    p=P('Idle_Loop',0); p.hips(hx,hy,hz,p=hp,yw=yw); p.feet(fl,fr); p.spine(sp,sy,sr); p.turn('head',-sp*.5+head[0],-sy*.8-yw*.7+head[1]); grip(p).hand('R',v(*R),hd=hd,fd=fd,elbow=el)
    p.fingers('L','Sword_Idle').hand('L',v(*(L or (.30,1.05,.12))),hd=(0,1,.3),fd=(-.3,0,1)); return p
w1=m(-.03,-.05,-.04,0,-18,-4,-34,4,(-.42,1.62,-.10),(-.25,.55,-.80),(.1,.75,.65),(.16,1.18,.36),el=v(-.8,.2,-.6))
s1=m(.03,-.12,.12,6,16,18,22,0,(-.02,1.12,.62),(.25,.42,.87),(.75,-.55,.2),(.36,1.05,-.05),fl=(.16,.34,8),fr=(-.17,-.24,-30))
f1=m(.04,-.14,.13,6,24,24,40,0,(.28,.80,.40),(.75,-.35,.55),(.35,-.85,.2),(.40,1.0,-.12),fl=(.16,.34,8),fr=(-.17,-.24,-30),el=v(-.3,-.3,.6))
add('hammer1',[(0,g),(.20,w1,'o'),(.34,s1,'i'),(.44,f1,'o'),(.54,f1),(.86,g)])
w2=m(.03,-.10,.05,4,30,6,48,0,(.34,1.30,.10),(.80,.42,-.40),(.3,.2,.9),(.40,1.0,-.05),fl=(.16,.30,8),fr=(-.17,-.24,-30),el=v(-.2,-.2,.9))
s2=m(-.02,-.12,.14,5,-6,10,-16,0,(-.30,1.18,.62),(-.62,.35,.70),(-.75,-.1,.6),(.34,1.05,.0),fl=(.16,.34,8),fr=(-.17,-.24,-30))
f2=m(-.05,-.10,.10,3,-22,4,-40,0,(-.68,1.12,.16),(-.80,.2,-.55),(-.5,-.3,-.7),(.30,1.05,.1),fl=(.16,.34,8),fr=(-.17,-.24,-30))
add('hammer2',[(0,f1),(.18,w2,'o'),(.31,s2,'i'),(.41,f2,'o'),(.52,f2),(.84,g)])
def two(hx,hy,hz,hp,yw,sp,sy,R,hd,fd,fl=(.19,.20,14),fr=(-.18,-.22,-24),head=0,gap=.16):
    p=P('Idle_Loop',0); p.hips(hx,hy,hz,p=hp,yw=yw); p.feet(fl,fr); p.spine(sp,sy,0); p.turn('head',-sp*.55+head,-sy*.7); R=v(*R); h=v(*hd)/np.linalg.norm(hd); grip(p).hand('R',R,hd=h,fd=fd); p.fingers('L','Sword_Idle').hand('L',R-h*gap+v(.03,0,0),hd=h,fd=fd); return p
hw=two(0,-.04,-.10,-6,-8,-16,-10,(-.10,1.78,-.12),(-.05,.35,-.93),(0,.93,.35))
hw2=two(0,-.02,-.10,-8,-8,-20,-12,(-.08,1.80,-.18),(-.05,.05,-1),(0,1,.05))
hs=two(0,-.24,.16,16,4,40,2,(-.04,.74,.72),(0,.28,.96),(0,-.96,.28),fl=(.20,.38,12),fr=(-.18,-.26,-26))
add('heavy',[(0,g),(.34,hw,'s'),(.50,hw2,'o'),(.66,hs,'I'),(.88,hs),(1.30,g)])
fin=two(0,-.40,.16,24,2,52,0,(-.03,.42,.66),(0,.05,1),(0,-1,.05),fl=(.22,.40,14),fr=(-.18,-.24,-24))
add('finisher',[(0,g),(.40,hw,'s'),(.62,hw2,'o'),(.78,fin,'I'),(1.10,fin),(1.70,g)])
# from behind: seize, haft across, bring down
tk1=m(0,-.08,.10,10,10,18,14,0,(-.24,1.42,.52),(.7,.7,.1),(.5,0,.9),(.16,1.44,.56),fl=(.16,.32,8))
tk2=m(0,-.12,.04,-6,-8,-10,-14,0,(-.12,1.38,.36),(.85,.3,.3),(.4,0,.9),(.16,1.36,.36),fl=(.16,.30,8))
tk3=m(0,-.36,.10,20,4,36,6,0,(-.16,.72,.50),(.85,.1,.4),(.2,-.6,.8),(.18,.72,.48),fl=(.18,.34,8))
add('takedown',[(0,g),(.26,tk1,'o'),(.55,tk2,'s'),(.95,tk3,'i'),(1.25,tk3),(1.75,g)])
C.append(dict(build('guard',[(0,g),(1.2,g.copy().spine(2,0).turn('head',-1)),(2.4,g)])))
# grappled: forearms braced against something heavier
def br(k,dz,dy=0): p=P('Idle_Loop',0); p.hips(0,-.13+dy,-.06+dz,p=-6,yw=6); p.feet((.20,.20,14),(-.19,-.34,-26)); p.spine(-10+6*sin(k),8*cos(k),0).turn('head',-10,-6); grip(p).hand('R',v(-.20,1.34+.03*sin(k),.40+dz),hd=(.8,.5,.1),fd=(-.1,.5,.9)); p.fingers('L','Idle_Loop').hand('L',v(.20,1.38-.03*sin(k),.42+dz),hd=(-.7,.6,.1),fd=(.1,.6,.8)); return p
add('grappled',[(i*.16,br(i*pi/2.0,.03*(-1)**i,-.02*(i%2)),'s') for i in range(5)])
sv=m(0,-.10,.16,8,4,14,2,0,(-.18,1.36,.70),(.8,.5,.1),(0,.4,1),(.18,1.36,.70),fl=(.18,.36,8)); add('shove',[(0,br(0,0)),(.16,br(0,-.05,-.05)),(.30,sv,'I'),(.46,sv),(.80,g)])
# ------------------------------------------------ long gun
def lg(R,barrel,dn=0,hip=(0,-.03,0),sp=(4,-24,0),roll=0,left=.40,head=(0,18),fl=(.16,.16,10),fr=(-.17,-.20,-40)):
    p=P('Idle_Loop',0); p.hips(*hip,p=2,yw=-14); p.feet(fl,fr); p.spine(*sp); b=v(*barrel);b/=np.linalg.norm(b); up=v(0,1,0)-b*b[1]; up/=np.linalg.norm(up); side=np.cross(up,b)
    p.fingers('R','Pistol_Aim_Neutral').hand('R',v(*R),hd=up*.80+b*.60,fd=b*.80-up*.60+side*.15,elbow=v(-.75,-.7,-.2)); p.fingers('L','Sword_Idle').hand('L',v(*R)+b*left-up*.030+side*.045,hd=b*.92+side*-.2,fd=up*.55-side*.8+b*.1,elbow=v(.55,-.9,.1)); p.turn('head',head[0],head[1]); return p
la=lg((-.155,1.355,.17),(.03,0,1)); add('long_aim',[(0,la),(1.0,la.copy().spine(1.2,0)),(2.0,la)])
lk=lg((-.165,1.375,.09),(.03,.13,1),sp=(-6,-30,0),hip=(0,-.03,-.05)); add('long_fire',[(0,la),(.06,lk,'o'),(.16,lk),(.50,la)])
li=lg((-.24,1.02,.16),(.55,.34,.75),sp=(4,-6,0),head=(0,6),left=.40); add('long_idle',[(0,li),(1.3,li.copy().spine(1.5,0)),(2.6,li)])
def rl(Lp,bx=0,hdn=22):
    p=P('Idle_Loop',0); p.hips(0,-.06,-.02,p=3); p.feet((.20,.18,16),(-.18,-.12,-24)); p.spine(16,0,0).turn('head',hdn,8); p.fingers('R','Sword_Idle').hand('R',v(-.02+bx,.86,.36),hd=(.08,.98,.14),fd=(.5,-.1,.85)); p.fingers('L','Sword_Idle').hand('L',v(*Lp),hd=(-.2,.9,.2),fd=(-.8,0,.6)); return p
top=(.05,1.26,.44); add('long_reload',[(0,la),(.32,rl((.34,.92,.05))),(.62,rl(top)),(.86,rl((.05,1.22,.44))),(1.05,rl((.05,1.42,.45))),(1.28,rl((.05,1.16,.44)),'i'),(1.50,rl((.05,1.44,.45))),(1.72,rl((.05,1.16,.44)),'i'),(1.95,rl((.05,1.42,.45))),(2.2,rl((.05,1.05,.42))),(2.60,la)])
# ------------------------------------------------ revolver
pa=P('Pistol_Aim_Neutral')
def pr(Rp,Lp,hd=(-.35,.85,.35),fd=(.5,.2,.8),lh=(-.3,.6,.4),lf=(-.8,.1,.5),hdn=20):
    p=P('Pistol_Aim_Neutral'); p.spine(6,8,0).turn('head',hdn,2); p.hand('R',v(*Rp),hd=hd,fd=fd); p.fingers('L','Sword_Idle').hand('L',v(*Lp),hd=lh,fd=lf); return p
add('rev_reload',[(0,pa),(.26,pr((-.12,1.20,.36),(.06,1.17,.36))),(.48,pr((-.11,1.19,.36),(.08,1.12,.40),fd=(.2,.75,.6))),(.80,pr((-.11,1.17,.35),(.36,.86,.02),fd=(.2,.75,.6))),(1.15,pr((-.11,1.17,.35),(.05,1.14,.37),fd=(.3,.65,.7))),(1.40,pr((-.11,1.19,.35),(.03,1.16,.38),fd=(.3,.5,.8))),(1.62,pr((-.12,1.22,.36),(.04,1.20,.40),fd=(.5,.2,.8))),(1.95,pa)])
# ------------------------------------------------ traversal, tools
def va(h,z,p_,Lf,Rf,R,L,sp=20):
    q=P('Idle_Loop',0); q.hips(0,h,z,p=p_); q.feet(Lf,Rf); q.spine(sp,0,0).turn('head',-sp*.8); q.fingers('R','Idle_Loop').hand('R',v(*R),hd=(.9,0,.2),fd=(0,-.3,1)); q.fingers('L','Idle_Loop').hand('L',v(*L),hd=(-.9,0,.2),fd=(0,-.3,1)); return q
i0=P('Jog_Fwd_Loop',.2)
add('vault',[(0,i0),(.16,va(-.10,.05,12,(.15,.15,0,.12,20),(-.15,-.25,0,0,30),(-.24,1.0,.45),(.24,1.0,.45)),'o'),(.36,va(.28,.10,34,(.20,-.05,0,.62,40),(-.18,-.25,0,.70,50),(-.24,.98,.30),(.24,.98,.30),30),'s'),(.54,va(.22,.15,10,(.16,.50,0,.45,-10),(-.16,.25,0,.55,30),(-.26,1.02,-.05),(.26,1.05,-.02),18),'s'),(.70,va(-.16,.12,8,(.15,.38,0,0,0),(-.15,.02,0,.08,30),(-.30,1.0,.1),(.30,1.0,.1),20),'i'),(.92,P('Jog_Fwd_Loop',.5))])
def fo(up): 
    q=P('Idle_Loop',0); q.hips(0,-.05,.02,p=5); q.feet((.20,.16,14),(-.19,-.08,-20)); q.spine(14 if not up else 4,-10 if up else 0,0).turn('head',12,-4); grip(q); q.fingers('L','Sword_Idle').hand('L',v(.24,1.06,.40),hd=(-.75,-.1,.6),fd=(.1,-.6,.7)); return q
fu=fo(1).hand('R',v(-.47,1.50,.24),hd=(.34,.90,.10),fd=(-.75,.2,.62),elbow=v(-1.,-.35,.0)); fd_=fo(0).hand('R',v(-.10,1.10,.50),hd=(.1,.25,.97),fd=(.2,-.95,.2))
add('forge',[(0,fu),(.16,fd_,'I'),(.24,fd_),(.40,fo(0).hand('R',v(-.14,1.24,.46),hd=(.1,.5,.85),fd=(.2,-.85,.45)),'o'),(.82,fu),(1.10,fu)])
def be(y,sp): q=P('Idle_Loop',0); q.hips(0,-.05,0,p=4); q.feet((.20,.16,14),(-.19,-.12,-20)); q.spine(sp,0,0).turn('head',-sp*.4); grip(q).hand('R',v(-.10,y,.42),hd=(.9,.2,0),fd=(0,.2,1)); q.fingers('L','Sword_Idle').hand('L',v(.14,y,.42),hd=(-.9,.2,0),fd=(0,.2,1)); return q
add('bellows',[(0,be(1.52,0)),(.55,be(.95,26)),(1.2,be(1.52,0))])
def hl(a): q=P('Idle_Loop',0); q.hips(0,-.06,0,p=3); q.spine(14,6,0).turn('head',24,14); q.fingers('L','Sword_Idle').hand('L',v(.12,1.12,.34),hd=(-.7,.5,.5),fd=(-.7,.3,.4)); q.fingers('R','Idle_Loop').hand('R',v(.02+.07*cos(a),1.14+.07*sin(a),.40+.03*sin(a)),hd=(.4,.6,.6),fd=(.8,.1,.4)); return q
add('heal',[(0,P('Idle_Loop',0)),(.25,hl(0))]+[(.25+.2*i,hl(i*pi/2),'l') for i in range(1,6)]+[(1.55,P('Idle_Loop',0))])
# ------------------------------------------------ the Hollow
def limp(p,u,arm=1,lean=18,tw=14,lock='R'):
    a=u*2*pi; p.hips(.03*sin(a),-.06,0,p=4); p.spine(lean+3*sin(2*a+1),tw+5*sin(a),9+3*cos(a)); p.turn('neck',10,-8,14); p.turn('head',-18+4*sin(3*a),-10,16+4*sin(2*a+2))
    p.fk(); base=p.P['spine.003']; s_=v(-.34,-.10,.10); p.fingers('R','Idle_Loop').hand('R',base+s_+v(.02*sin(a),.03*sin(a*2),.05*sin(a)),hd=(.2,-.2,1),fd=(.1,-.95,.3)); p.fingers('L','Idle_Loop').hand('L',base+v(.24,-.12+.03*sin(2*a),.36+.05*cos(a)),hd=(-.6,.4,.4),fd=(-.1,-.45,.9),elbow=v(.9,-.4,-.1)); return p
derive('h_walk','Walk_Loop',limp,speed=.72); 
derive('h_idle','Idle_Loop',lambda p,u:limp(p,u,lean=20,tw=10),speed=.8)
def hrun(p,u): a=u*2*pi; p.spine(26,8*sin(a),6); p.turn('head',-26,0,12); p.fk(); b_=p.P['spine.003']; p.fingers('R','Idle_Loop').hand('R',b_+v(-.26,.06,.38+.07*sin(a)),hd=(.5,.5,.2),fd=(.1,-.1,1),elbow=v(-.9,-.3,0)); p.fingers('L','Idle_Loop').hand('L',b_+v(.24,.02,.42-.07*sin(a)),hd=(-.5,.5,.2),fd=(-.1,-.1,1),elbow=v(.9,-.3,0)); return p
derive('h_run','Jog_Fwd_Loop',hrun,speed=1.0)
hi=limp(P('Idle_Loop',0),0)
def ha(hy,hz,sp,sy,R,L,fl=(.18,.14,10),fr=(-.17,-.22,-25),hd=-10): q=P('Idle_Loop',0); q.hips(0,hy,hz,p=sp*.25); q.feet(fl,fr); q.spine(sp,sy,4).turn('head',-sp*.7+hd,-sy*.5,10); q.fingers('R','Idle_Loop').hand('R',v(*R),hd=(.6,.6,.2),fd=(.1,-.2,1),elbow=v(-.9,.1,-.2)); q.fingers('L','Idle_Loop').hand('L',v(*L),hd=(-.6,.6,.2),fd=(-.1,-.2,1),elbow=v(.9,.1,-.2)); return q
add('h_grab',[(0,hi),(.38,ha(-.10,-.10,-8,0,(-.48,1.42,.02),(.48,1.42,.02)),'s'),(.60,ha(-.08,.20,24,0,(-.17,1.36,.74),(.17,1.36,.74),fl=(.17,.42,6)),'I'),(.80,ha(-.10,.20,28,0,(-.10,1.28,.70),(.10,1.28,.70),fl=(.17,.42,6))),(1.20,hi)])
add('h_hold',[(i*.17,ha(-.12+.02*(i%2),.12,20+8*(i%2),6*(-1)**i,(-.18,1.42,.56),(.18,1.40,.56),fl=(.18,.34,8),hd=-16+18*(i%2))) for i in range(5)])
add('h_swipe',[(0,hi),(.34,ha(-.08,-.06,2,-38,(-.56,1.46,-.12),(.30,1.15,.35)),'s'),(.50,ha(-.12,.14,22,26,(.10,1.18,.66),(.36,1.0,.10),fl=(.17,.34,6)),'I'),(.62,ha(-.12,.14,24,42,(.42,1.02,.34),(.36,1.0,.0),fl=(.17,.34,6)),'o'),(1.05,hi)])
# rising: the reversed fall
c=lib('Death01'); n=c['n']; ks=[]
for i in range(0,n,3): ks.append((i/30*.95,Pose('Death01',(n-1-i)/30),'l'))
ks[-1]=(ks[-1][0],P('Death01',0),'s'); ks.append((ks[-1][0]+.45,hi)); add('h_rise',ks)
def sg(sp,sy,hz,hy=-.08): q=P('Idle_Loop',0); q.hips(0,hy,hz,p=sp*.2); q.feet((.18,.02+hz*.6,14),(-.18,-.30+hz*.5,-24)); q.spine(sp,sy,0).turn('head',sp*.5,-sy*.4); q.fingers('R','Idle_Loop').hand('R',v(-.45,1.2,.12),hd=(.3,.6,.6),fd=(-.4,-.2,.8)); q.fingers('L','Idle_Loop').hand('L',v(.42,1.25,.16),hd=(-.3,.6,.6),fd=(.4,-.1,.8)); return q
add('stagger',[(0,hi),(.10,sg(-26,24,-.12),'o'),(.34,sg(-14,14,-.18,-.12)),(.60,sg(16,-8,-.08,-.16)),(.95,hi)])
add('stagger_leg',[(0,hi),(.14,sg(20,-20,.02,-.30),'o'),(.45,sg(34,-14,.05,-.34)),(1.0,hi)])
def kn(k): q=P('Fixing_Kneeling',2.0); q.spine(22+4*k,0,6).turn('head',14+4*k,0,8); q.fk(); b_=q.P['spine.003']; q.fingers('R','Idle_Loop').hand('R',b_+v(-.26,-.38,.18),hd=(.3,0,1),fd=(0,-1,.2)); q.fingers('L','Idle_Loop').hand('L',b_+v(.22,-.40,.22),hd=(-.3,0,1),fd=(0,-1,.2)); return q
add('kneel_in',[(0,hi),(.14,sg(-20,10,-.08),'o'),(.50,kn(0),'i')]); add('kneel_loop',[(0,kn(0)),(.8,kn(1)),(1.6,kn(0))]); add('kneel_out',[(0,kn(0)),(.9,hi)])
dd=Pose('Death01',2.35); add('kneel_death',[(0,kn(0)),(.16,kn(2.5),'o'),(.55,(lambda q:(q.hips(0,-.24,.20,p=46),q.spine(26,0,6),q)[-1])(kn(1)),'i'),(.80,(lambda q:(q.spine(4),q)[-1])((lambda q:(q.hips(0,-.24,.20,p=54),q.spine(28,0,6),q)[-1])(kn(1))))])
# ------------------------------------------------ Overseer
def shout(k): q=P('Idle_Loop',0); q.spine(-8,-10,0).turn('head',-10,8); q.fingers('L','Idle_Loop').hand('L',v(.10,1.60,.20),hd=(-.3,.9,.1),fd=(-.5,.5,.2),elbow=v(.9,-.2,.2)); return q
add('shout',[(0,P('Idle_Loop',0)),(.25,shout(0)),(1.05,shout(0).spine(3)),(1.4,P('Idle_Loop',0))])
def pt_(k): q=P('Idle_Loop',0); q.spine(4,-20,0).turn('head',0,14); grip(q).hand('R',v(-.18,1.46,.62),hd=(.1,.5,.8),fd=(0,.05,1)); return q
add('point',[(0,P('Idle_Loop',0)),(.28,pt_(0),'o'),(.85,pt_(0)),(1.15,P('Idle_Loop',0))])
def look(a): q=P('Idle_Loop',0); q.spine(5,a*.45,0).turn('head',3,a*.6); return q
add('lookabout',[(0,look(0)),(.7,look(48)),(1.4,look(40)),(2.3,look(-50)),(3.1,look(-42)),(3.8,look(0))])
# ------------------------------------------------ The Warden
def wd(hy,hz,sp,sy,R,L,fl=(.26,.18,18),fr=(-.26,-.20,-26),hd=0,hdR=(0,.5,.8),fdR=(0,-.6,.8),yw=0): q=P('Idle_Loop',0); q.hips(0,hy,hz,p=sp*.2,yw=yw); q.feet(fl,fr); q.spine(sp,sy,0).turn('head',-sp*.6+hd,-sy*.6-yw*.5); grip(q).hand('R',v(*R),hd=hdR,fd=fdR); q.fingers('L','Sword_Idle').hand('L',v(*L),hd=(0,.4,.9),fd=(0,-.8,.5)); return q
wi=wd(-.10,0,16,-6,(-.46,.86,.20),(.44,.94,.18)); wi2=wd(-.12,0,21,-6,(-.47,.83,.22),(.45,.92,.20)); add('w_idle',[(0,wi),(1.3,wi2),(2.6,wi)])
def ww(p,u): a=u*2*pi; p.hips(.05*sin(a),-.07,0,p=5); p.spine(14,8*sin(a),6*cos(a)); p.turn('head',-12); p.fk(); b_=p.P['spine.003']; grip(p).hand('R',b_+v(-.42,-.46,.10+.16*sin(a)),hd=(0,.4,.9),fd=(0,-.9,.3)); p.fingers('L','Sword_Idle').hand('L',b_+v(.40,-.42,.10-.18*sin(a)),hd=(0,.4,.9),fd=(0,-.9,.3)); return p
derive('w_walk','Walk_Loop',ww,speed=.80)
add('w_sweep',[(0,wi),(.55,wd(-.14,-.10,4,-52,(-.72,1.30,-.36),(.30,1.15,.40),yw=-20,hdR=(-.8,.3,-.5),fdR=(-.4,.2,-.9)),'s'),(.72,wd(-.14,-.10,4,-56,(-.72,1.34,-.40),(.30,1.15,.40),yw=-22,hdR=(-.8,.3,-.5),fdR=(-.4,.2,-.9))),(.92,wd(-.20,.16,22,14,(-.06,1.05,.74),(.50,1.0,-.10),fl=(.26,.38,14),hdR=(.5,.1,.8),fdR=(.8,-.2,.5)),'I'),(1.06,wd(-.20,.16,24,52,(.52,1.02,.44),(.52,1.0,-.24),fl=(.26,.38,14),yw=14,hdR=(.9,.1,.2),fdR=(.5,-.2,-.6)),'o'),(1.30,wd(-.18,.14,24,54,(.54,.98,.38),(.52,1.0,-.24),fl=(.26,.38,14),yw=14,hdR=(.9,.1,.2),fdR=(.5,-.2,-.6))),(1.85,wi)])
wu=wd(-.02,-.14,-22,0,(-.16,1.92,-.10),(.16,1.92,-.10),hdR=(.3,.2,-.9),fdR=(0,1,.2),hd=8); wdn=wd(-.46,.20,52,0,(-.14,.34,.78),(.16,.36,.78),fl=(.30,.40,20),fr=(-.28,-.24,-28),hdR=(0,.1,1),fdR=(0,-1,.1))
add('w_slam',[(0,wi),(.62,wu,'s'),(.95,wd(.0,-.16,-26,0,(-.16,1.95,-.16),(.16,1.95,-.16),hdR=(.3,.2,-.9),fdR=(0,1,.2),hd=8)),(1.12,wdn,'I'),(1.75,wdn),(2.45,wi)])
def wc(p,u): a=u*2*pi; p.hips(0,-.10,0,p=14); p.spine(34,6*sin(a),0); p.turn('head',-34); p.fk(); b_=p.P['spine.003']; grip(p).hand('R',b_+v(-.20,.02,.40),hd=(.8,.5,0),fd=(.4,.2,.9)); p.fingers('L','Sword_Idle').hand('L',b_+v(.38,-.34,-.05-.2*sin(a)),hd=(0,.4,.9),fd=(0,-.8,.4)); return p
derive('w_charge','Jog_Fwd_Loop',wc,speed=.92)
wrd=wd(-.10,0,-20,0,(-.66,1.22,.14),(.66,1.22,.14),hd=-26,hdR=(.2,.8,.4),fdR=(-.5,.1,.8)); add('w_roar',[(0,wi),(.40,wd(-.20,0,34,0,(-.36,.9,.36),(.36,.9,.36))),(.72,wrd,'i'),(1.65,(lambda q:(q.spine(4),q)[-1])(wrd.copy())),(2.15,wi)])
wk=lambda k:(lambda q:(q.spine(26+3*k,0,6),q.turn('head',10+3*k),q.fingers('R','Sword_Idle').hand('R',v(-.42,.16,.42),hd=(0,.1,1),fd=(0,-1,.2)),q.fingers('L','Sword_Idle').hand('L',v(.40,.62,.40),hd=(0,.2,1),fd=(0,-.8,.5)),q)[-1])(P('Fixing_Kneeling',2.0))
add('w_kneel_in',[(0,wi),(.22,wd(-.16,-.14,-20,22,(-.62,1.2,.10),(.55,1.25,.16)),'o'),(.75,wk(0),'i')]); add('w_kneel',[(0,wk(0)),(.6,wk(1)),(1.2,wk(0))]); add('w_kneel_out',[(0,wk(0)),(.35,wk(-2)),(1.0,wi)])
add('w_flinch',[(0,wi),(.10,wd(-.12,-.08,-6,26,(-.55,1.05,.05),(.52,1.15,.12)),'o'),(.50,wi)])
add('w_tear',[(0,wi),(.5,wd(-.12,.0,26,0,(-.16,1.24,.34),(.16,1.24,.34))),(1.0,wd(-.14,.0,30,4,(-.15,1.22,.34),(.15,1.22,.34))),(1.18,wd(-.06,0,-16,0,(-.72,1.3,.10),(.72,1.3,.10),hd=-20),'I'),(1.7,wd(-.06,0,-18,0,(-.72,1.28,.10),(.72,1.28,.10),hd=-24)),(2.2,wi)])
add('w_death',[(0,wk(0)),(.5,wk(-3)),(1.1,(lambda q:(q.spine(-34),q.turn('head',-20),q)[-1])(wk(-3))),(1.9,(lambda q:(q.hips(0,-.10,.10,p=20),q.spine(10),q)[-1])(wk(2)),'i'),(2.5,(lambda q:(q.hips(0,-.30,.26,p=50),q.spine(16),q)[-1])(wk(2)),'I'),(2.9,(lambda q:(q.hips(0,-.31,.26,p=52),q.spine(18),q)[-1])(wk(2)))])
# ------------------------------------------------ people
def hurt(p,u): a=u*2*pi; p.hips(0,-.07,0,p=6); p.spine(26,10,10+3*sin(a)).turn('head',-4,-8,8); p.fk(); b_=p.P['spine.002']; p.fingers('R','Sword_Idle').hand('R',b_+v(-.02,.04,.24),hd=(.2,.9,.2),fd=(.8,0,.5)); p.fingers('L','Idle_Loop').hand('L',b_+v(.42,.14,.34),hd=(-.4,.5,.6),fd=(.1,0,1)); return p
derive('n_limp','Walk_Loop',hurt,speed=.75); hr=hurt(P('Idle_Loop',0),0); add('n_hurt',[(0,hr),(.9,hr.copy().spine(4)),(1.8,hr)])
def cv(k): q=hurt(P('Fixing_Kneeling',2.0),0); q.spine(14*sin(k),18*cos(k*1.7),12*sin(k*.9)).turn('head',-30*sin(k*1.3),20*cos(k),22*sin(k*2)); return q
add('n_collapse',[(0,hr),(.7,cv(0),'i')]); add('n_convulse',[(i*.11,cv(i*2*pi/9*2),'s') for i in range(10)])
bk=lambda y:(lambda q:(q.turn('head',0,0),q.fingers('R','Idle_Loop').hand('R',v(-.26,1.30,.36+y),hd=(.8,.4,0),fd=(.1,.75,-.5 if y<0 else .6)),q)[-1])(P('Idle_Loop',0)); add('n_beckon',[(0,P('Idle_Loop',0)),(.3,bk(.06)),(.55,bk(-.06)),(.8,bk(.06)),(1.05,bk(-.06)),(1.4,P('Idle_Loop',0))])
ps=lambda p_:(lambda q:(q.spine(p_*.4).turn('head',p_*.6),q.fingers('R','Idle_Loop').hand('R',v(-.02,1.22,.30),hd=(.2,.9,.1),fd=(.8,.3,.3)),q.fingers('L','Idle_Loop').hand('L',v(.06,1.20,.32),hd=(-.2,.9,.1),fd=(-.8,.3,.3)),q)[-1])(P('Idle_Loop',0)); add('n_grief',[(0,ps(26)),(1.4,ps(32)),(2.8,ps(26))])
# ------------------------------------------------ weapon attachment frames (rotation of the prop inside the right hand bone)
def att(p,k='R'): p.fk(); return rig.m2q(p.G[f'hand.{k}'].T)
b0=v(.03,0,1)/np.linalg.norm([.03,0,1]); la.fk(); Rb=np.stack([np.cross(v(0,1,0),b0),v(0,1,0),b0],1)
h=HANDF['R']; pa.fk()
HR=np.stack([h[:,1],h[:,0],np.cross(h[:,1],h[:,0])],1)   # x: knuckles, y: haft up
A=dict(pistol=att(pa).tolist(),long=rig.m2q(la.G['hand.R'].T@Rb).tolist(),haft=rig.m2q(HR).tolist())
hL=HANDF['L']; A['haftL']=rig.m2q(np.stack([hL[:,1],hL[:,0],np.cross(hL[:,1],hL[:,0])],1)).tolist()
json.dump(A,open('/root/work/out/chars/attach.json','w'))
KEEP='idle walk walkf jog sprint crouch crouchwalk roll pistol pistolup pistoldown pistolfire hitchest hithead death interact pickup kneelfix push talk torch sit sittalk sitdown jump land punch'.split()
if __name__=='__main__':
    anims.export([c for c in anims.base() if c['name'] in KEEP]+C,'/root/work/out/chars/anims.glb'); json.dump({c['name']:round(c['dur'],3) for c in C},open('/root/work/out/clipdur.json','w'))
