"""One way of drawing, many faces. Every shape is given on Isaiah's face, in millimetres, and carried to the bones of the person being drawn;
what makes them themselves (eyes, brows, nose, mouth, jaw, age, beard, marks) is given person by person in cast4.py."""
import head4; from head4 import *
W0=dict(eye=89.,jaw=67.)                      # half widths of the face these shapes were made on: at the eyes, at the mouth
def curve(a,b_,h,tp,sq,n=17):
    """from corner a to corner b_, bowed by h, fullest at tp; sq under 1 is squarer, over 1 more pointed"""
    t=np.linspace(0,1,n); p=np.maximum(tp*2*sq,.12);q=np.maximum((1-tp)*2*sq,.12); t_=np.clip(t,1e-6,1-1e-6); s=t_**p*(1-t_)**q; s/=(p/(p+q))**p*(q/(p+q))**q; a=np.array(a,float);b_=np.array(b_,float); P=a+(b_-a)*t[:,None]; P[:,1]+=h*np.where((t>0)&(t<1),s,0); return P
class Map:
    """from the face things were drawn on to this one"""
    def __init__(s,m,sp):
        # m: measured tip, mouth, chin, widths; sp: what the drawing changes
        s.cy=np.array([-140,-60,-20,0,47,80,130,175.]); tip=m['tz']*sp.get('tip',.97); lz=m['lz']*sp.get('mz',.982); ch=m['chin']*sp.get('chz',.97); up=m['up']; s.py=np.array([-140*up,-60*up,-20*up,0,tip,lz,ch,ch+45.]); s.ex=m['we']/W0['eye']; s.jx=m['wm']/W0['jaw']; s.nx=.5*(s.ex+s.jx); s.k=.5*(s.ex+(ch/130)); s.m=m; s.tip,s.lz,s.ch=tip,lz,ch
    def y(s,v): return np.interp(v,s.cy,s.py)
    def iy(s,v): return np.interp(v,s.py,s.cy)
    def fx(s,y): return np.interp(y,[-20,0,30,80,130],[s.ex,s.ex,s.nx,s.jx,s.jx])
    def p(s,P): P=np.asarray(P,float); return np.c_[P[:,0]*s.fx(P[:,1]),s.y(P[:,1])]
    def ip(s,x,y): cy=s.iy(y); return x/s.fx(cy),cy
class Drawn:
    """a sheet you draw on in the old measure"""
    def __init__(s,sh,mp,wrap=False): s.s,s.m,s.w=sh,mp,wrap
    def t(s,P): P=np.array([tuple(p) for p in P],float); return np.c_[P[:,0],s.m.y(P[:,1])] if s.w else s.m.p(P)
    def fill(s,P,col,a=1.,**k): s.s.fill(s.t(P),col,a,**k)
    def line(s,P,w,*a,**k): s.s.line(s.t(P),[x*s.m.k*k.pop('_q',1) for x in w],*a,**k)
    def mask(s,P):
        o=np.zeros_like(s.s.A); r=s.s.mask(crom(list(s.t(P))+[s.t(P)[0]],8)); 
        if r is None: return o
        x0,y0,m=r; o[y0:y0+m.shape[0],x0:x0+m.shape[1]]=m; return o
    def two(s,kind,P,*a,**k):
        for Q in (P,[(-p[0],p[1]) for p in P]): getattr(s,kind)(Q,*a,**k)
def eye_of(sp):
    """the eye as drawn, still in the old measure"""
    e=dict(ix=15.,iy=6.0,ox=58.,oy=-3.,hu=8.4,tu=.62,su=.62,hl=6.6,tl=.56,sl=.62); e.update(sp.get('eye',{})); a,b_=(e['ix'],e['iy']),(e['ox'],e['oy']); return curve(a,b_,-e['hu'],e['tu'],e['su']),curve(a,b_,e['hl'],e['tl'],e['sl']),e
def numbers(c,f,sp,mp,ul,ll):
    """the F of head4, for this person"""
    U,L,e=eye_of(sp); M=mp.p; k=mp.k; n=sp.get('nose',{}); nw=n.get('w',12.5); mth=sp.get('mouth',{}); mw=mth.get('w',21.5); ms=mp.m; tz,lz,ch,lx=ms['tz'],ms['lz'],ms['chin'],ms['lipx']; q=(lz-tz)/32.
    T=lambda x,y:tuple(M([(x,y)])[0]); lU,lL=mth.get('u',0),mth.get('l',0)
    move=[((ms['nw'],tz+6*q),T(nw,54)),((0,tz),T(0,47)),((0,tz+10*q),T(0,57)),((lx,lz+.5),T(mw,80.4)),((lx*.5,lz),T(mw*.5,80)),((0,lz),T(0,80)),((0,lz-8.5*q),T(0,75-lU)),((0,lz+9.5*q),T(0,86.5+lL)),((0,ch),T(0,130)),((lx*1.6,lz+13),(lx*1.52,mp.y(93)))]
    sg=.5*(mp.nx+k); J=sp.get('jaw',{}); jy=np.array([15,55,84,104,118,128,150,190.]); js=np.array([1,J.get('cheek',.965),J.get('mid',.895),J.get('low',.77),J.get('chin',.70),J.get('tip',.77),.80,1])
    pr=n.get('out',5.0); hump=n.get('hump',0); up=n.get('up',0); by=n.get('root',-17.8); lip=mth.get('fwd',1.0)
    prof_y=[-7,0,5,18,30,44.5+up*-1,48,53,57.5,62]; ln=lambda y:-15.8+(pr+15.8)*(y-5)/39.5; prof_d=[by+2.8,by,by+2.,ln(18)+hump+n.get('scoop',0),ln(30)+hump*.8+n.get('scoop',0)*1.2,pr,pr-1.4,-4.5+.2*(pr-5)+up,-9.5,-12.5]
    bs=[(0,76.5-lU*.6,13,2.8+lU*.3,1.8*lip+lU*.12),(0,85+lL*.4,12,3.2+lL*.4,1.5*lip+lL*.16),(0,93.5+lL*.7,14,4,-1.6),(0,117,13*J.get('cw',1)*max(1,sp.get('jawline',{}).get('chin',.25)/.25),9,J.get('out',4.6)),(30,-17,34,6.5,sp.get('ridge',2.2)),(66,-3,27,25,-14*sp.get('eyewrap',1.)),(25,81,11,12,-9)]+[tuple(b_) for b_ in sp.get('bumps',[])]
    smooth=[[(0,-7),(12,-9),(62,-13),(66,12),(34,22),(24,40),(26,64),(30,84),(22,99),(0,101)]]
    nn=[(-7,0,9),(0,0,8),(14,0,8),(28,0,9),(40,0,max(11.5,nw*.86)),(48,0,max(12.5,nw*1.06)),(54,0,max(12.5,nw*1.08)),(62,0,max(10,nw*.8))]
    Y=lambda v:float(mp.y(v)); mask=lambda ax,y:(lambda a,b_:(a<np.where(b_<26,72,60))&(b_>-24)&(b_<128)&(a<74-.28*np.maximum(b_-20,0)))(*mp.ip(ax,y))
    return dict(jaw=sp.get('jawline',{}),up=M(U),lo=M(L),move=move,jawy=mp.y(jy),jaws=js*1.0,smooth=[M(P) for P in smooth],mid=[(Y(y),d*sg) for y,d in ((-6,by+2.3),(0,by-1.2),(20,-18.5),(40,-15.5),(55,-13.2),(66,-11))],nose=[(Y(y),0,w*mp.nx) for y,_,w in nn],prof_y=[Y(y) for y in prof_y],prof_d=[d*sg for d in prof_d],
      bumps=[(x*float(mp.fx(y)),Y(y),sx*float(mp.fx(y)),sy*k,d*sg) for x,y,sx,sy,d in bs],mask=mask,mouth=(mw*mp.jx,mp.lz),set=2.4*k+sp.get('sink',0),
      eye=dict(dict(white=(.86,.845,.82),shade=2.6*k,at=tuple(M([(e.get('px',(e['ix']+e['ox'])*.5-.5),e.get('py',1.6))])[0]),r=(e.get('r',8.2)*mp.ex,e.get('r',8.2)*1.07*mp.ex),iris=(.27,.135,.065)),**sp.get('ball',{})),open=[('mouth-open',sp.get('open',1.05))],gape=(3.0*k,7.0*k),mp=mp,e=e,mw=mw,ch=mp.ch)
# ------------------------------------------------------------------ drawing
def draw_sides(Wp,Er,st,sp,mp,earz):
    S=np.array(st['tone']);D=S*np.array(st['shade']);D2=S*np.array((.36,.27,.29));H=np.array(st['hair']);K_=INKC; r=np.random.default_rng(sp.get('seed',5)); W_=Drawn(Wp,mp,True)
    # hair painted on the scalp, close cut at its edge, in short strokes
    hp=sp.get('scalp')
    if hp is not None:
        hp=[(a,b_) for a,b_ in hp]; q=sp.get('fade',.0)      # raw millimetres, as the hairline was set out for this head
        HC=np.array(sp.get('scalpc',H)); Wp.fill(hp,HC if not q else S*(1-.62)+HC*.62,curve=True); M=Wp.A.copy()>.5
        if sp.get('strokes',1):
            for _ in range(int(520*sp.get('strokes',1))):
                i=r.integers(0,len(hp)-1); a=np.array(hp[i]);b_=np.array(hp[i+1]); p=a+(b_-a)*r.random()+r.normal(size=2)*(5,7); an=sp.get('strokedir',.35)+r.normal()*.25; d=np.array([math.cos(an),math.sin(an)])*r.uniform(4,10); Wp.line([p-d/2,p,p+d/2],[.2,1.1,.2],HC*(.55 if r.random()<.6 else 1.5),clip=M,n=4)
    # ear
    ln=np.array(sp.get('earc',(1,1,1)))
    Er.fill([(-13,-2),(-9,-20),(3,-28),(15,-21),(17,-4),(12,10),(5,20),(-3,24),(-8,14)],D); Er.fill([(-9,0),(-4,-10),(4,-11),(9,-3),(8,7),(2,15),(-4,18),(-6,10)],D2); Er.fill([(-7,2),(-1,-5),(4,1),(2,9),(-3,13),(-6,9)],K_*ln)
    Er.line([(-11,-4),(-8,-19),(3,-26.5),(14,-20),(16,-4),(11,10),(4,20)],[.4,1.8,2.2,2.2,1.9,1.2,.3],K_); Er.line([(-2,-20),(6,-15),(10,-5)],[.3,1.5,.3],K_); Er.line([(-13,1),(-8.4,6),(-10.5,13),(-8,19)],[.4,2,1.6,.3],K_)
BEARDS=dict(
 # each: the upper edge and the lower edge, round the jaw (mm from the middle of the face, mm down on the old measure)
 full=([(108,22),(104,34),(101,50),(93,62),(82,72),(70,80),(57,86),(46,85),(36,78),(29,70),(21,66),(12,64),(4,65.6),(-3,66.5)],[(-3,160),(24,156),(46,142),(66,130),(86,114),(100,93),(110,64),(114,30)]),
 chin=([(40,104),(32,98),(26,90),(20,91),(12,93.5),(5,92),(-3,92.4)],[(-3,152),(20,146),(36,130),(42,114)]),
 jaw=([(108,20),(103,38),(100,58),(92,76),(80,90),(66,101),(50,108),(34,108),(18,103),(8,97),(-3,96)],[(-3,154),(24,150),(46,138),(66,127),(86,112),(100,91),(110,62),(114,30)]),
 goat=([(34,100),(30,90),(29,78),(26,70),(20,66),(12,64),(4,65.6),(-3,66.5)],[(-3,152),(18,146),(30,128),(35,112)]),
 side=([(98,-44),(94,-16),(90,16),(84,40),(76,58)],[(74,84),(92,80),(104,60),(112,28),(113,-10),(112,-44)]),
 chops=([(98,-44),(94,-14),(88,20),(78,50),(62,66),(44,72),(38,82)],[(44,98),(62,110),(82,106),(98,90),(108,62),(114,28),(113,-10),(112,-44)]))
def draw_face(c,f,w,sh,st):
    F=c.F; sp=c.sp; mp=F['mp']; Fr,Wp,X=Drawn(sh['front'],mp),Drawn(sh['wrap'],mp,True),Drawn(sh['crease'],mp); S=np.array(st['tone']); D=S*np.array(st['shade']); D2=S*np.array((.36,.27,.29)); H=np.array(st['hair']); K_=INKC*np.array(sp.get('inkmul',1.)); lz=80.; e=F['e']; U,L,_=eye_of(sp); ic,oc=U[0],U[-1]; r=np.random.default_rng(sp.get('seed',5)); lw=sp.get('line',1.); BR=np.array(sp.get('browc',K_*1.15)); mw=F['mw']; LT=np.minimum(S*1.16,1)
    draw_sides(sh['wrap'],sh['ear'],st,sp,mp,0)
    two=Fr.two; L_=lambda P,w_,col=K_,a=1.,**k:Fr.line(P,[q*lw for q in w_],col,a,**k); L2=lambda P,w_,col=K_,a=1.,**k:Fr.two('line',P,[q*lw for q in w_],col,a,**k)
    if sp.get('under'): sp['under'](c,Fr,Wp,X,dict(S=S,D=D,D2=D2,H=H,K=K_,L=L_,L2=L2,LT=LT,U=U,Lo=L))
    # ---- beard, in clean shapes with a few slivers of light
    for nm in ([sp['beard']] if isinstance(sp.get('beard'),str) else sp.get('beard') or []):
        top,bot=BEARDS[nm] if isinstance(nm,str) else nm; BC=np.array(sp.get('beardc',H)); jag=sp.get('beardjag',2.2); T_=[]
        for i in range(len(top)-1):
            a,b_=np.array(top[i],float),np.array(top[i+1],float); d=b_-a; m=max(1,int(np.linalg.norm(d)//13)); T_+=[tuple(a+d*j/m) if j==0 else tuple(a+d*(j/m)+np.array((0,-jag*(.6+.8*r.random())*(1 if (i+j)%2 else -.3)))) for j in range(m)]
        poly=T_+[top[-1]]+list(bot); Wp.fill(poly,BC,curve=False); BM=np.zeros_like(sh['wrap'].A); q=sh['wrap'].mask(Wp.t(poly)); x0,y0,mm=q; BM[y0:y0+mm.shape[0],x0:x0+mm.shape[1]]=mm; HL=np.minimum(BC*sp.get('beardhi',1.8),1)
        for _ in range(sp.get('beardn',34)):
            s0=r.uniform(-2,112); z0=r.uniform(66,142); an=np.interp(s0,[0,40,80,112],[1.5,1.35,1.75,1.75])+r.normal()*.12; ln=r.uniform(11,20); d=np.array((math.cos(an),math.sin(an)))*ln; Wp.line([(s0,z0),(s0+d[0]*.5+1.2,z0+d[1]*.5),(s0+d[0],z0+d[1])],[.2,r.uniform(1.6,2.9),.2],HL if r.random()<.72 else BC*.45,clip=BM)
    if sp.get('stubble'): 
        q=sp['stubble']; Wp.fill(BEARDS['full'][0]+BEARDS['full'][1],S*(1-q)+H*.8*q,curve=False)
    mu=sp.get('tash')
    # ---- the mouth's own piece of skin, inside a beard
    if sp.get('beard') in ('full','goat') : Fr.fill([(0,lz-6.6),(7,lz-8.0),(15,lz-6.0),(23,lz-1.5),(26,lz+3),(21,lz+6.8),(15,lz+9.5),(9,lz+11.2),(4.5,lz+10.4),(3.0,lz+14),(0,lz+16),(-3.0,lz+14),(-4.5,lz+10.4),(-9,lz+11.2),(-15,lz+9.5),(-21,lz+6.8),(-26,lz+3),(-23,lz-1.5),(-15,lz-6.0),(-7,lz-8.0)],S,curve=False)
    # ---- under the brow, tight to the lid
    hu=e['hu']; sk=sp.get('socket',1.)
    if sk: two('fill',[(ic[0]-6.4,ic[1]-10),(ic[0]+2,U[3,1]-6.5*sk),(U[9,0],U[9,1]-6.5*sk),(U[8,0],U[8,1]-2),(U[4,0],U[4,1]-1.5),(ic[0]-1,ic[1]-1.6),(ic[0]-3.6,ic[1]+3.6),(ic[0]-6.8,ic[1]-1)],D,curve=False)
    # ---- brows
    b0=dict(ix=7.,ox=66.,gap=6.4,th=8.6,tilt=-13.,arch=.70,drop=8.,taper=.55,ticks=4,lift=0.); b0.update(sp.get('brow',{})); g=b0; ytop=U[:,1].min()
    if g['th']>0:
        xx=np.array([0,.10,.38,.70,1.]); X_=g['ix']+(g['ox']-g['ix'])*xx; base=ytop-g['gap']-g['lift']; yb=np.array([base+g['tilt']*-.62,base+g['tilt']*-.50,base+g['tilt']*-.06,base+g['tilt']*.36,base+g['tilt']*.36+g['drop']]); t_=g['th']*np.array([.80,1.0,.96*(.5+.5*g['taper']+.25),.74*(g['taper']+.35),0]); ar=g['arch']
        low=[(X_[0]+.8,yb[0]+1.0),(X_[1],yb[1]+.6),(X_[2],yb[2]),(X_[3],yb[3]+1.0)]; topb=[(X_[4],yb[4]),(X_[3]+2,yb[3]-t_[3]),(X_[2],yb[2]-t_[2]),(X_[1],yb[1]-t_[1]),(X_[0],yb[0]-t_[0]*.8)]
        two('fill',low+topb,BR,curve=False)
        for i in range(int(g['ticks'])):
            u=(i+.5)/g['ticks']; x=X_[1]+(X_[3]-X_[1])*u; y=np.interp(x,X_,yb-t_); two('fill',[(x-2.6,y+1.8),(x+3.2,y-g.get('tick',3.2)),(x+3.2,y+1.4)],BR,curve=False)
        if g.get('cut'): x=X_[0]+(X_[4]-X_[0])*g['cut']; y=np.interp(x,X_,yb); Fr.fill([(x+2.5,y-18),(x+5.5,y-18),(x+1.5,y+3),(x-1,y+3)],S,curve=False)
    # ---- the lids
    ld=dict(th=1.,wing=1.,lash=0,fold=0.,low=1.,bag=0.,heavy=0.); ld.update(sp.get('lid',{})); t=np.linspace(0,1,len(U)); th=np.interp(t,[0,.15,.45,.75,.92,1],[.9,2.0,3.5,5.0,5.4,4.6])*ld['th']; upq=U+np.c_[np.zeros(len(U)),-th]; wg=ld['wing']; tl=(oc[1]-ic[1])/(oc[0]-ic[0])
    if ld['heavy']: two('fill',[(ic[0]-1,ic[1]-1)]+[tuple(p+(0,-ld['heavy'])) for p in U[1:]]+[tuple(p+(0,.4)) for p in U[::-1]],D,curve=False)
    two('fill',[(ic[0]-3.2*ld['th'],ic[1]+2.4)]+[tuple(p) for p in upq[:-1]]+[(oc[0]+2.4*wg,oc[1]-5.4*ld['th']),(oc[0]+9.5*wg,oc[1]-6.6*wg*(1 if ld.get('up',1) else -.7)),(oc[0]+4.6*wg,oc[1]-1.4),(oc[0]+1.3,oc[1]+2.6),(oc[0]-.6,oc[1]+.8)]+[tuple(p+(0,1.2)) for p in U[::-1]],K_,curve=False)
    for i in range(int(ld['lash'])): q=U[-2-2*i]; ln=6.2-1.0*i; two('fill',[(q[0]-1.6,q[1]-3.6*ld['th']),(q[0]+ln*.82,q[1]-5.0*ld['th']-ln),(q[0]+2.4,q[1]-3.2*ld['th'])],K_,curve=False)
    if ld['fold']: q=ld['fold']; L2([U[2]+(0,-th[2]-q*.6),U[7]+(0,-th[7]-q),U[12]+(0,-th[12]-q*.95),oc+(4,-th[-1]-q*.7)],[.2,1.2,1.4,.3])
    lo=ld['low']; L2([L[8]+(0,.7),L[11]+(0,1.0),L[13]+(.3,1.0),oc+(1.2,2.0)],[.2,1.0*lo,1.6*lo,2.4*lo]); L2([ic+(-2.8,2.2),ic+(1.0,1.4),L[2]+(0,.4)],[.3,1.2,.2])
    if ld['bag']: q=ld['bag']; L2([L[2]+(0,4.0+q),L[7]+(0,6.0+q),L[12]+(1,4.6+q)],[.2,1.5,.2]); 
    if ld['bag']>1.4: L2([L[4]+(0,8.4+q),L[8]+(0,10.4+q),L[12]+(0,9+q)],[.2,1.1,.2])
    # ---- the nose: its shadow, a tick at each wing
    n=sp.get('nose',{}); nw=n.get('w',12.5); d_=n.get('deep',1.)
    Fr.fill([(-nw*.92,56.5),(-nw*.34,54.2),(0,55.0),(nw*.34,54.2),(nw*.92,56.5),(nw*.5,60.0),(0,62.4*d_+(1-d_)*60),(-nw*.5,60.0)],D,curve=False)
    L2([(nw*.50,56.0),(nw*.80,53.6),(nw*1.0,55.0)],[.3,1.9,.4]); L2([(nw*1.06,47.5-(nw-12)*.2),(nw*1.18,51.8),(nw*1.05,55.6)],[.2,1.2+(nw-12)*.06,.3]); L_([(-3,52.0),(0,53.4),(3,52.0)],[.2,1.2,.2])
    if n.get('hump'): L_([(-4.6,9),(-6.2,17),(-4.8,26)],[.2,1.4,.2])
    if n.get('side',0): L_([(-5.4,2),(-4.6,14),(-6.0,30),(-7.4,40)],[.2,1.3,1.0,.2],D2 if n['side']<2 else K_)
    # ---- the mouth
    m=dict(w=21.5,u=0.,l=0.,droop=.0,col=None,wt=1.,curve=0.); m.update(sp.get('mouth',{})); dr=m['droop']; cv=m['curve']; q=m['wt']
    if m['u'] or m['l']:
        LU=np.array(m['col'] if m['col'] is not None else S*np.array((.82,.56,.54))); LL=np.minimum(LU*np.array(m.get('lowmul',(1.28,1.30,1.28))),1); u_,l_=m['u'],m['l']
        Fr.fill([(-mw,lz+.6+dr),(-mw*.5,lz-u_*.72),(-mw*.17,lz-u_),(0,lz-u_*.74),(mw*.17,lz-u_),(mw*.5,lz-u_*.72),(mw,lz+.6+dr),(mw*.4,lz+1),(0,lz+1.6),(-mw*.4,lz+1)],LU,curve=False)
        Fr.fill([(-mw+1.2,lz+.4+dr),(0,lz-.4),(mw-1.2,lz+.4+dr),(mw*.62,lz+l_*.74),(mw*.26,lz+l_),(-mw*.26,lz+l_),(-mw*.62,lz+l_*.74)],LL,curve=False)
        if l_>5: Fr.fill([(-mw*.36,lz+l_*.42),(-mw*.1,lz+l_*.34),(mw*.24,lz+l_*.42),(mw*.12,lz+l_*.62),(-mw*.24,lz+l_*.64)],np.minimum(LL*1.18,1))
    L_([(-mw-1.6,lz+2.6+dr*1.6-cv*2),(-mw+1.5,lz+.6+dr-cv),(-mw*.47,lz+.3),(-mw*.14,lz-.7),(0,lz+.3),(mw*.14,lz-.7),(mw*.47,lz+.3),(mw-1.5,lz+.6+dr-cv),(mw+1.6,lz+2.6+dr*1.6-cv*2)],np.array([.5,2.4,1.4,1.3,1.6,1.3,1.4,2.4,.5])*q)
    y=lz+7.2+max(0,m['l']-5.5); Fr.fill([(-8,y),(8,y),(5,y+2.6),(-5,y+2.6)],D,curve=False); L_([(-6.4,y-.2),(0,y+.4),(6.4,y-.2)],[.2,1.3,.2])
    # ---- moustache
    if mu:
        t_=dict(w=26,y=66,drop=8,th=7.,c=sp.get('beardc',H),jag=1); t_.update(mu if isinstance(mu,dict) else {}); C_=np.array(t_['c']); w_,y0,dd,h_=t_['w'],t_['y'],t_['drop'],t_['th']; P=[(1.2,y0-1.5),(w_*.35,y0-2.5),(w_*.75,y0+1.5),(w_+1,y0+dd*.6+4),(w_+3.5,y0+dd+8),(w_-2.0,y0+dd+7),(w_*.82,y0+h_+4),(w_*.62,y0+h_+5.5),(w_*.5,y0+h_+2.6),(w_*.34,y0+h_+4),(w_*.2,y0+h_+1),(2,y0+h_+1.4)]; two('fill',P,C_,curve=False)
        for i in range(4): x=w_*(.16+.2*i); two('line',[(x,y0+.5+i*.5),(x+3,y0+h_*.6+i),(x+4+i*.8,y0+h_+1.5+i*1.4)],[.2,1.4,.2],np.minimum(C_*1.9,1) if i%2 else C_*.45)
    # ---- lines of age and habit
    A=sp.get('age',{})
    for i in range(int(A.get('brow',0))): yy=-44-7.5*i+b0['tilt']*.1; h=25-4*i; L_([(-h,yy+2.4+.4*i),(-h*.4,yy-.6),(h*.35,yy-.9),(h*.92,yy+2)],[.2,1.3,1.2,.2],a=.9)
    if A.get('furrow'): q=A['furrow']; L2([(3.6,-18),(3.0,-9),(4.0,-1.5)],[.2,1.5*q,.2])
    if A.get('root'): L_([(-6,3),(0,5),(6,3)],[.2,1.3,.2])
    if A.get('naso'): q=A['naso']; L2([(nw+3.5,56),(nw+8+q,64),(mw+6.5,74+q*2)],[.3,1.1+.7*q,.3])
    if A.get('crow'):
        for i in range(int(A['crow'])): L2([(oc[0]+6.5+.6*i,oc[1]-1+4.2*i),(oc[0]+13,oc[1]-2.2+5.6*i)],[1.1,.2])
    if A.get('hollow'): q=A['hollow']; two('fill',[(66,34),(58,46),(49,60),(41,74),(47,80),(55,72),(62,58),(67,44)],D,.9*min(q,1),curve=False); L2([(64,40),(54,54),(46,70)],[.2,1.5*q,.2])
    if A.get('cheek'): q=A['cheek']; L2([(56,26),(49,33),(41,36)],[.2,1.3*q,.2])
    if A.get('marion'): L2([(mw+2.5,85),(mw+4.5,92),(mw+2.5,100)],[.2,1.4,.2])
    if A.get('chin'): L_([(-9,110),(0,112.5),(9,110)],[.2,1.3,.2])
    # ---- on deep skin the ink alone is not enough: a few clean lights
    if S.mean()<.20 and sp.get('lights',1):
        LG=np.minimum(S*1.42,1); LG2=np.minimum(S*1.24,1); Fr.fill([(-2.2,12),(1.6,10),(2.4,30),(3.6,46),(0,50.5),(-3.8,46),(-2.6,30)],LG2,curve=False); Fr.fill([(-3.4,46),(0,43.5),(3.4,46),(2.2,50),(-2.2,50)],LG,curve=False); two('fill',[(oc[0]-20,24),(oc[0]-6,19),(oc[0]+5,12),(oc[0]+1,21),(oc[0]-10,27)],LG2,curve=False)
        if m['l']>5: Fr.fill([(-mw*.34,lz+m['l']*.40),(mw*.22,lz+m['l']*.36),(mw*.12,lz+m['l']*.62),(-mw*.24,lz+m['l']*.62)],np.minimum(np.array(m['col'] if m['col'] is not None else S)*2.0,1),curve=False)
    # ---- what is theirs alone
    if sp.get('extra'): sp['extra'](c,Fr,Wp,X,dict(S=S,D=D,D2=D2,H=H,K=K_,L=L_,L2=L2,LT=LT,U=U,Lo=L,oc=oc,ic=ic,lz=lz,mw=mw,nw=nw))
    # ---- lines that come with the feeling
    R_,G_,B_=(1,0,0),(0,1,0),(0,0,1); q=sp.get('feel',1.)
    X.two('line',[(3.0,-22),(4.4,-12),(3.0,0)],[.4,3.0*q,.6],R_); X.line([(-7.6,5.5),(0,8.4),(7.6,5.5)],[.4,2.1*q,.4],R_); X.line([(-6.4,12),(0,14.4),(6.4,12)],[.4,1.6*q,.4],R_); X.two('line',[(24,L[7,1]+4.6),(35,L[8,1]+7.0),(46,L[11,1]+6)],[.3,1.8*q,.3],R_); X.two('line',[(nw+4,49),(nw+11,56),(mw+6.5,65)],[.4,2.6*q,.5],R_); X.two('line',[(mw+15,60),(mw+20,70),(mw+20,84)],[.4,2.2*q,.4],G_); X.two('line',[(9.6,18),(13,25),(12,33)],[.2,1.5*q,.2],R_)
    for y,q_ in ((-34,24),(-42,28),(-50,21)): X.line([(-q_,y+2.8),(-q_*.4,y-.8),(q_*.4,y-.6),(q_,y+2.8)],[.3,1.8*q,1.8*q,.3],B_)
