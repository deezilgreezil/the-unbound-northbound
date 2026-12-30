import head3; from head3 import *
import c_isaiah_k as I
def shape():
    s=dict(I.SHAPE); s['extra']=dict(s['extra'],**{'cheek/l-cheek-bones-incr':.55,'cheek/r-cheek-bones-incr':.55,'cheek/l-cheek-volume-decr':.5,'cheek/r-cheek-volume-decr':.5,'eyebrows/eyebrows-trans-forward':.35,'eyebrows/eyebrows-trans-down':.35,'head/head-fat-decr':.45,'nose/nose-point-up':.12,'mouth/mouth-scale-vert-decr':.25}); return s
_w=warp(**dict(I.WARP,eye=(1.27,1.22)))
def bend(V):
    """a set brow is part of his face, not only of his temper"""
    e='expression/units/african/'; return _w(V+sum(mh.target_delta(e+t)*q for t,q in (('eyebrows-left-down',.35),('eyebrows-right-down',.35))))
HAIR=(.104,.090,.100)
def sides(Wp,Er,S,D,D2,H,r):
    K_=INKC
    # ============ the sides: hair shaved close, in strokes that follow the skull
    ss=np.linspace(56,262,60); e=np.interp(ss,[56,70,90,112,140,175,215,262],[-68,-66,-64,-62,-56,-39,-15,0]); lo=np.interp(ss,[56,64,80,92,100,108,118,140,160,200,262],[-46,-46,-39,-30,-8,34,-10,-26,36,54,60]); edge=[(63,-70),(63.5,-47),(80,-40),(93,-31),(100,-6),(105,40),(119,42)]; low=[(119,42),(120,-14),(140,-30),(160,-10),(161,34),(200,52),(262,58),(262,-10)]
    P=[(63,-80)]+edge+low+[(262,-20),(215,-34),(175,-56),(140,-72),(112,-78)]; F1=S*.50+H*.50; F2=S*.70+H*.30
    Wp.fill(P,F2,curve=False); M=Wp.A.copy()>.5
    up=[(a,b_) for a,b_ in zip(ss[::6],(e-16)[::6])]; mid=[(a,x+(y-x)*.46+r.uniform(-2,2)) for a,x,y in zip(ss[::3],e[::3],np.maximum(lo[::3],e[::3]+30))][::-1]; Wp.fill(up+mid,F1,curve=False,clip=M)
    for v in np.linspace(-.12,1.0,38):
        s0=62+r.uniform(0,10)
        while s0<262:
            L=r.uniform(16,44)*(1-.35*v); q=np.linspace(s0,min(262,s0+L),5); z=np.interp(q,[56,70,90,112,140,175,205,235,262],[-68,-66,-64,-62,-56,-39,-21,-11,-9])+(np.interp(q,[56,100,112,160,262],[26,60,78,64,58]))*v+np.linspace(-1.2,1.6,5)+r.uniform(-.6,.6); wd=1.05-.55*v; Wp.line(np.c_[q,z],[.15,wd,wd*.9,.15],H*.8,a=.95-.35*v,clip=M,n=6); s0+=L*r.uniform(.75,1.15)+v*7
            if s0>250: break
    Wp.line(edge[:6],[1.0,1.3,1.1,1.2,1.0,.5],H*.7,sharp=True)
    # under the jaw
    Wp.fill([(0,139),(30,137),(58,129),(82,116),(100,96),(116,70),(124,46),(134,40),(150,52),(140,90),(128,118),(120,150),(0,164)],D)
    # ============ ear
    Er.fill([(-13,-2),(-9,-20),(3,-28),(15,-21),(17,-4),(12,10),(5,20),(-3,24),(-8,14)],D); Er.fill([(-9,0),(-4,-10),(4,-11),(9,-3),(8,7),(2,15),(-4,18),(-6,10)],D2); Er.fill([(-7,2),(-1,-5),(4,1),(2,9),(-3,13),(-6,9)],K_)
    Er.line([(-11,-4),(-8,-19),(3,-26.5),(14,-20),(16,-4),(11,10),(4,20)],[.4,1.8,2.2,2.2,1.9,1.2,.3],K_); Er.line([(-2,-20),(6,-15),(10,-5)],[.3,1.5,.3],K_); Er.line([(-13,1),(-8.4,6),(-10.5,13),(-8,19)],[.4,2,1.6,.3],K_)

def draw(c,f,w,sh,st):
    F,Wp,Er,X=sh['front'],sh['wrap'],sh['ear'],sh['crease']; S=np.array(st['tone']); D=S*np.array((.60,.49,.49)); D2=S*np.array((.36,.27,.29)); LT=np.minimum(S*np.array((1.16,1.15,1.12)),1); H=np.array(st['hair']); HL=H*np.array((2.0,1.95,2.0)); HD=H*.42; r=np.random.default_rng(5); lz=f.lz; K_=INKC
    # ============ the sides: hair shaved close, in strokes that follow the skull
    ss=np.linspace(56,262,60); e=np.interp(ss,[56,70,90,112,140,175,215,262],[-68,-66,-64,-62,-56,-39,-15,0]); lo=np.interp(ss,[56,64,80,92,100,108,118,140,160,200,262],[-46,-46,-39,-30,-8,34,-10,-26,36,54,60]); edge=[(63,-70),(63.5,-47),(80,-40),(93,-31),(100,-6),(105,40),(119,42)]; low=[(119,42),(120,-14),(140,-30),(160,-10),(161,34),(200,52),(262,58),(262,-10)]
    P=[(63,-80)]+edge+low+[(262,-20),(215,-34),(175,-56),(140,-72),(112,-78)]; F1=S*.50+H*.50; F2=S*.70+H*.30
    Wp.fill(P,F2,curve=False); M=Wp.A.copy()>.5
    up=[(a,b_) for a,b_ in zip(ss[::6],(e-16)[::6])]; mid=[(a,x+(y-x)*.46+r.uniform(-2,2)) for a,x,y in zip(ss[::3],e[::3],np.maximum(lo[::3],e[::3]+30))][::-1]; Wp.fill(up+mid,F1,curve=False,clip=M)
    for v in np.linspace(-.12,1.0,38):
        s0=62+r.uniform(0,10)
        while s0<262:
            L=r.uniform(16,44)*(1-.35*v); q=np.linspace(s0,min(262,s0+L),5); z=np.interp(q,[56,70,90,112,140,175,205,235,262],[-68,-66,-64,-62,-56,-39,-21,-11,-9])+(np.interp(q,[56,100,112,160,262],[26,60,78,64,58]))*v+np.linspace(-1.2,1.6,5)+r.uniform(-.6,.6); wd=1.05-.55*v; Wp.line(np.c_[q,z],[.15,wd,wd*.9,.15],H*.8,a=.95-.35*v,clip=M,n=6); s0+=L*r.uniform(.75,1.15)+v*7
            if s0>250: break
    Wp.line(edge[:6],[1.0,1.3,1.1,1.2,1.0,.5],H*.7,sharp=True)
    # under the jaw
    Wp.fill([(0,139),(30,137),(58,129),(82,116),(100,96),(116,70),(124,46),(134,40),(150,52),(140,90),(128,118),(120,150),(0,164)],D)
    Wp.fill([(112,20),(104,33),(90,40),(74,51),(58,66),(47,79),(56,92),(90,92),(112,60)],D,curve=False)      # the hollow of the cheek
    # ============ beard: one solid shape with a broken edge, tufts of light, and dark where it is deep
    top=[(104,34),(101,48),(94,62),(84,74),(70,83),(56,86),(44,82),(36,75),(27,69),(15,66.5),(5,70),(-2,70)]; bot=[(-2,150),(24,147),(46,138),(66,130),(86,113),(100,91),(110,62),(113,34)]
    a=scallop(top,1.5,5.2,3); b_=scallop(bot,1.1,5,4); Wp.fill(np.vstack([a,b_]),H,curve=False); BM=np.zeros_like(Wp.A)
    m=Wp.mask(np.vstack([a,b_])); x0,y0,mm=m; BM[y0:y0+mm.shape[0],x0:x0+mm.shape[1]]=mm
    def tuft(s_,z,ln,wd,ang,col):
        d=np.array([math.cos(ang),math.sin(ang)]); n=np.array([-d[1],d[0]]); p=np.array([s_,z]); Q=[p-d*ln*.45,p-d*ln*.15+n*wd*.45,p+d*ln*.10+n*wd*.38,p+d*ln*.13+n*wd*.62,p+d*ln*.55,p+d*ln*.20-n*wd*.30,p+d*ln*.02-n*wd*.55,p-d*ln*.2-n*wd*.35]; Wp.lay(Q,col,1,BM)
    pts=[]
    for _ in range(900):
        s_,z=r.uniform(0,112),r.uniform(68,146)
        if all((s_-a_)**2/70+(z-q)**2/34>1 for a_,q in pts): pts.append((s_,z))
    for s_,z in pts:
        dn=np.interp(s_,[0,40,80,112],[1.45,1.25,1.0,1.35]); tuft(s_,z,r.uniform(8,12),r.uniform(3.4,4.8),dn+r.uniform(-.35,.35),HD if r.random()<.5 else H*1.45)
    for i in range(26): s_=r.uniform(100,113); z=r.uniform(22,50); Wp.line([(s_,z),(s_+1.0,z+r.uniform(5,9))],[.2,1.0,.2],H*.8)
    # ============ the face
    ul,ll=lids3(f.eyes[0] if f.eyes[0]['ce'][0]>0 else f.eyes[1]); ic,oc=ul[0],ul[-1]
    F.two('fill',[(9,-5),(17,-5.5),(30,-8),(45,-11),(38,-6),(27,-3.6),(21,1),(17,7),(12.5,9.5),(9.5,3)],D)     # the hollow under the brow
    F.fill([(-8.8,2),(-6.2,16),(-6.0,30),(-9.5,42),(-16.5,48),(-17.5,55),(-19,48),(-14,38),(-11.4,26),(-12.4,10)],D)      # the far side of the nose
    F.fill([(5.0,14),(3.8,28),(5.6,41),(8.2,37),(7.0,24)],LT); F.two('fill',[(38,15),(50,14),(58,17),(50,25),(41,24)],LT,.75)
    F.fill([(-14,60),(-6,58.6),(0,59.6),(6,58.6),(14,60),(9,64),(3.4,66),(0,69),(-3.4,66),(-9,64)],D)
    # brows: heavy, cut like a blade, with the hairs breaking the top edge
    br=[(10.6,-.2),(10.8,-8.4),(15,-12.6),(30,-18.6),(45,-23.2),(50.5,-21.8),(62,-8.0),(48,-14.6),(33,-10.0),(20,-4.2),(14.5,-.4)]; F.two('fill',br,K_*1.3,curve=False)
    for x,y,l,an in ((16,-12.5,6,-1.15),(20.5,-14.4,6.4,-1.0),(26,-16.8,6.6,-.85),(32,-19,6.4,-.7),(38,-20.8,6.0,-.55),(44,-22.6,5.0,-.35)): F.two('fill',[(x-1.5,y+2),(x+math.cos(an)*l,y+math.sin(an)*l*.62),(x+2.4,y+1.4)],K_*1.3,curve=False)
    for x,y in ((19,-10.5),(27,-13.6),(36,-16.6),(44,-18.6)): F.two('line',[(x,y+1.4),(x+5,y-1.0)],[.2,.75,.2],H*2.1)
    # lids
    t=np.linspace(0,1,len(ul)); th=np.interp(t,[0,.12,.4,.72,.92,1],[1.0,2.0,3.4,4.4,4.2,3.2]); upq=ul+np.c_[np.zeros(len(ul)),-th]; F.two('fill',[tuple(ic+(-3.0,2.6))]+[tuple(p) for p in upq]+[tuple(oc+(6.2,-5.6)),tuple(oc+(3.4,-.8)),tuple(oc+(.6,1.4))]+[tuple(p+(0,1.2)) for p in ul[::-1]],K_,curve=False)
    F.two('line',[ic+(3,-6.4),ul[5]+(0,-6.8),ul[10]+(0,-7.8),oc+(4.5,-8.8)],[.2,1.1,1.2,.3],K_,.9)
    F.two('line',[ll[4]+(0,1.0),ll[8]+(0,1.4),ll[12]+(0,1.3),oc+(1.8,1.2)],[.3,1.2,1.9,.9],K_); F.two('line',[ic+(-3,2.6),ic+(.2,1.6),ll[2]+(0,.6)],[.2,1.6,.3],K_)
    F.two('line',[ll[2]+(0,5),ll[6]+(0,6.4),ll[10]+(1,5.6)],[.2,1.3,.2],D2); F.two('fill',[ll[3]+(0,1.4),ll[8]+(0,2.0),ll[12]+(0,1.8),ll[9]+(0,4),ll[5]+(0,3.8)],D)
    # nose
    F.line([(-7.4,-1),(-6.2,8),(-5.6,16)],[.2,1.5,.2],D2); F.two('line',[(14.8,46),(18.6,51.5),(18.2,57.5),(14.4,60.6)],[.2,2.0,2.3,.5],K_); F.two('fill',[(4.4,58.4),(8,56.2),(12.6,57.4),(13.2,59.8),(9,61.0),(5.4,60.4)],K_); F.line([(-5,58.6),(0,60.4),(5,58.6)],[.3,1.5,.3],K_); F.line([(-3.2,53.6),(0,54.8),(3.6,53.4)],[.2,1.0,.2],D2)
    # mouth
    LU=S*np.array((.70,.48,.47)); LL=S*np.array((.93,.70,.66)); mw=25
    F.fill([(-mw,lz+.4),(-15,lz-5.0),(-5,lz-7.6),(0,lz-6.0),(5,lz-7.6),(15,lz-5.0),(mw,lz+.4),(12,lz+1.4),(0,lz+2),(-12,lz+1.4)],LU,curve=False)
    F.fill([(-mw+1,lz),(0,lz-.6),(mw-1,lz),(15,lz+7.4),(6,lz+10),(-6,lz+10),(-15,lz+7.4)],LL); F.fill([(-11,lz+3.4),(-4,lz+2.6),(5,lz+3),(3,lz+5.6),(-7,lz+5.8)],np.minimum(LL*1.13,1))
    F.line([(-mw-1.6,lz+2.4),(-mw+1,lz+.2),(-13,lz+.2),(-4,lz-.8),(0,lz+.5),(4,lz-.8),(13,lz+.2),(mw-1,lz+.2),(mw+1.6,lz+2.4)],[.5,2.4,1.5,1.7,1.9,1.7,1.5,2.4,.5],K_); F.line([(-9,lz+12.4),(0,lz+13.4),(9,lz+12.4)],[.3,2.0,.3],K_)
    F.two('line',[(22,58),(28.5,65),(31.5,72)],[.2,1.8,.4],D2)
    # brow bone and forehead: few lines, his age and his trade
    F.line([(-23,-42),(-7,-45),(12,-43.4)],[.2,1.1,.2],D2); F.line([(-15,-50.5),(0,-52.4),(17,-50)],[.2,.9,.2],D2); F.two('line',[(5.4,-16),(4.0,-9),(5.0,-2)],[.2,1.2,.2],D2)
    # the scar on his left cheek and through the brow
    F.fill([(47,-26),(50.4,-25),(46.6,-9),(44.4,-9.4)],LT*1.02,curve=False); F.fill([(45,17),(47.4,18),(43.6,34),(38.4,47),(37.6,46),(41.6,32)],np.minimum(LT*np.array((1.05,1.0,.98)),1)); F.line([(47.6,18),(44,34),(38.4,47.6)],[.3,1.5,.3],D2)
    for y in (24,31,38): F.line([(39.5+(38-y)*.2,y),(47.2+(31-y)*.25,y-1.8)],[.2,1.0,.2],D2)
    # ============ ear
    Er.fill([(-13,-2),(-9,-20),(3,-28),(15,-21),(17,-4),(12,10),(5,20),(-3,24),(-8,14)],D); Er.fill([(-9,0),(-4,-10),(4,-11),(9,-3),(8,7),(2,15),(-4,18),(-6,10)],D2); Er.fill([(-7,2),(-1,-5),(4,1),(2,9),(-3,13),(-6,9)],K_)
    Er.line([(-11,-4),(-8,-19),(3,-26.5),(14,-20),(16,-4),(11,10),(4,20)],[.4,1.8,2.2,2.2,1.9,1.2,.3],K_); Er.line([(-2,-20),(6,-15),(10,-5)],[.3,1.5,.3],K_); Er.line([(-13,1),(-8.4,6),(-10.5,13),(-8,19)],[.4,2,1.6,.3],K_); Er.fill([(8,-10),(12,-8),(11,2),(9,6),(9.6,-3)],S)
    # ============ creases that come with the feeling: red anger, green an open mouth, blue fear
    R_,G_,B_=(1,0,0),(0,1,0),(0,0,1)
    X.two('line',[(3.4,-24),(6.0,-13),(4.6,-1)],[.3,3.0,.5],R_); X.line([(-8.6,3.5),(0,6.6),(8.6,3.5)],[.3,2.2,.3],R_); X.line([(-7.4,10),(0,12.6),(7.4,10)],[.3,1.8,.3],R_); X.two('line',[(9,-24),(20,-29),(33,-30)],[.3,1.9,.3],R_)
    X.two('line',[(17,48),(26,58),(32,70),(33,79)],[.4,2.8,2.6,.4],R_); X.two('line',[(23,14),(33,19),(45,18)],[.3,1.8,.3],R_); X.two('line',[(9,20),(14,27),(13,35)],[.2,1.6,.2],R_)
    X.two('line',[(36,64),(42,76),(41,92)],[.4,2.6,.4],G_); X.two('line',[(20,52),(27,57),(34,64)],[.3,2.2,.3],G_); X.line([(-12,112),(0,115),(12,112)],[.3,2,.3],G_)
    for y,q in ((-33,24),(-40,27),(-47,21)): X.line([(-q,y+2.4),(-q*.4,y-.8),(q*.4,y-.6),(q,y+2.4)],[.3,1.9,1.9,.3],B_)
    X.two('line',[(7,-22),(11,-14),(9,-6)],[.3,1.8,.3],B_)
st=dict(tone=(.510,.335,.222),hair=HAIR,hairpoly=I.hp,hzmin=30,hgap=.0150,hlen=.0300,hrad=.0130,hside=5,hprof=[(0,.75),(.22,1.05),(.44,.96),(.52,.72),(.74,.60),(1,.06)],sweep=(0,-.22,.30),cap=.0075,eye=dict(iris=(.185,.092,.048),ri=.138))
if __name__=='__main__':
    cfg=dict(name='isaiah',shape=shape(),warp=bend); build(cfg,st,draw,size=int(os.environ.get('TEX','2048')))
