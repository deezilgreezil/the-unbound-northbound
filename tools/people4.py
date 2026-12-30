"""Who everybody is: one entry each, nobody's face shared."""
from faces4 import *; import hair4; from hair4 import *
P_={}; PEOPLE=P_
back=lambda q:(q[0]*.004,1.,-.25 if q[1]>10 else .1)
down=lambda q:(q[0]*.006,q[1]*.002,-1.)
sp=lambda c:c.sp['scalp']
def crop(gap=.0125,ln=.016,rad=.0085,zmin=-30,cap_=.005,poly=None,**k):
    """close coils"""
    return lambda c:coil(c,poly or sp(c),zmin=zmin,hgap=gap,hlen=ln,hrad=rad,hside=k.pop('ns',4),hprof=[(0,.85),(.32,1.12),(.66,.85),(1,.08)],cap=cap_,**k)
def tall(gap=.0150,ln=.030,rad=.0120,zmin=30,cap_=.0070,poly=None,**k):
    """the same hand as Isaiah's own hair"""
    return lambda c:coil(c,poly or sp(c),zmin=zmin,hgap=gap,hlen=ln,hrad=rad,hside=4,hprof=[(0,.75),(.22,1.05),(.46,.94),(.74,.60),(1,.06)],cap=cap_,**k)
TEMPLE=[(60,-58),(74,-46),(90,-38),(101,-26),(102,-12),(94,-18),(80,-28),(66,-40)]
NAPE=[(150,-6),(180,4),(220,14),(262,18),(262,42),(220,38),(180,28),(152,16)]
def peek(gap=.010,ln=.011,rad=.0062,front=False,nape=True,poly=None):
    """what a headwrap leaves out: small coils at the temples and the nape"""
    def fn(c):
        o=coil(c,poly or TEMPLE,zmin=-60,hgap=gap,hlen=ln,hrad=rad,hside=4,hprof=[(0,.85),(.4,1.1),(1,.08)],cap=.003,nocap=1)
        if nape: o+=coil(c,NAPE,zmin=-60,hgap=gap*1.5,hlen=ln,hrad=rad*1.4,hside=4,hprof=[(0,.85),(.4,1.1),(1,.08)],cap=.003,nocap=1)
        if front: o+=coil(c,[(0,-66),(24,-64),(46,-58),(60,-50),(52,-46),(30,-54),(0,-57)],zmin=-60,hgap=gap,hlen=ln,hrad=rad,hside=4,hprof=[(0,.85),(.4,1.1),(1,.08)],cap=.003,nocap=1)
        return o
    return fn
WHITEH=(.54,.52,.50); GREYH=(.33,.31,.30)
BR=lambda *a,**k:dict(iris=a or (.24,.11,.055),**k)
OLDW=(.80,.76,.70)
# ================================================================= his own people
P_['sarah']=dict(extra=lambda c,F,W,X,g:F.fill([(29,66),(30.8,64.2),(32.6,66),(30.8,67.8)],g['K'],1.),
 eye=dict(ix=14.5,iy=5.2,ox=58.,oy=-2.6,hu=11.4,tu=.55,su=.60,hl=6.6,tl=.60,sl=.62,r=9.2,py=.6),ball=BR(.22,.10,.05),
 lid=dict(th=.92,wing=1.05,lash=2,fold=4.2,low=.8),brow=dict(ix=8.5,ox=63,gap=8.8,th=5.2,tilt=-1.5,drop=8,taper=.7,ticks=0),
 nose=dict(w=13.2,out=4.2,root=-17.2),mouth=dict(w=20.5,u=6.0,l=8.2,col=(.36,.150,.120),wt=.85,curve=.8),
 jaw=dict(cheek=1.0,mid=.94,low=.83,chin=.71,tip=.78,out=4.6),ridge=1.2,seed=3,hairfn=peek())
P_['samuel']=dict(
 eye=dict(ix=12.5,iy=7.,ox=55.,oy=2.,hu=15.5,tu=.50,su=.52,hl=8.4,tl=.55,sl=.58,r=11.8,py=1.0),ball=BR(.25,.115,.055),
 lid=dict(th=.82,wing=.6,fold=4.6,low=.6),brow=dict(ix=9,ox=54,gap=9.5,th=4.4,tilt=5,drop=7,taper=.8,ticks=0),
 nose=dict(w=11.2,out=1.6,root=-15.5,up=2.5),mouth=dict(w=16.5,u=3.6,l=5.0,col=(.40,.180,.140),wt=.8),
 jaw=dict(cheek=1.03,mid=1.02,low=.94,chin=.82,tip=.88,cw=1.2,out=3.4),ridge=.4,extra_shape={'cheek/l-cheek-volume-incr':.5,'cheek/r-cheek-volume-incr':.5},seed=4,feel=.75,hairfn=crop(.0135,.020,.0100,zmin=10,cap_=.007))
P_['moses']=dict(hair=WHITEH,browc=(.56,.54,.51),beardc=(.50,.48,.46),beardhi=1.5,
 eye=dict(ix=17.,iy=4.6,ox=55.,oy=1.6,hu=6.8,tu=.42,su=.58,hl=5.4,tl=.5,sl=.6,r=7.6,py=1.2),ball=BR(.20,.10,.055,white=OLDW),
 lid=dict(th=1.0,wing=.6,up=0,bag=1.8,heavy=2.2),brow=dict(ix=7,ox=65,gap=6.5,th=9.5,tilt=-6,drop=11,taper=.8,ticks=6,tick=4.2),
 nose=dict(w=18.5,out=7.2,hump=1.2,side=1),mouth=dict(w=21,l=5.5,droop=1.2),
 age=dict(brow=3,furrow=1.1,crow=3,cheek=1.2,hollow=.7,root=1),jaw=dict(cheek=.97,mid=.93,low=.84,chin=.76,tip=.80),beard='full',tash=dict(w=27,th=8.5,drop=9),seed=7,
 hairfn=[crop(.014,.016,.0100,zmin=-60,cap_=.004,hzmax=60),lambda c:beard(c,gap=.0125,ln=.026,rad=.0085)])
P_['jeremiah']=dict(
 eye=dict(ix=15.,iy=5.4,ox=57.5,oy=-1.2,hu=9.6,tu=.60,su=.60,hl=6.4,tl=.56,sl=.60,r=8.8,py=1.),ball=BR(.29,.145,.065),
 lid=dict(th=1.,wing=.9),brow=dict(ix=7.6,ox=64,gap=7.4,th=8.4,tilt=-5,drop=8,taper=.6,ticks=3,cut=.80),
 nose=dict(w=15.,out=5.2,side=1),mouth=dict(w=21,l=6.2,droop=.6),jaw=dict(cheek=.97,mid=.92,low=.85,chin=.79,tip=.84,cw=1.15),
 beard='full',beardjag=1.6,tash=dict(w=25,th=6,drop=8),age=dict(cheek=.8),seed=8,
 extra=lambda c,F,W,X,g:(g['L']([(2,20),(-3.5,25),(2.6,31)],[.3,1.6,.3]),g['L']([(-6,60-36),(-9.5,30)],[1.0,.2])),
 hairfn=lambda c:ropes(c,sp(c),lambda q:(q[0]*.010,(q[1]-4)*.009,.05),gap=.0185,ln=.078,r0=.0074,steps=5,zmin=30,drop=1.5,ns=5,knots=6))
P_['dinah']=dict(tip=.925,mz=.965,
 eye=dict(ix=17.5,iy=3.6,ox=59.,oy=2.4,hu=14.2,tu=.46,su=.48,hl=8.6,tl=.52,sl=.50,r=11.,py=.4),ball=BR(.30,.15,.06),
 lid=dict(th=.85,wing=.45,lash=3,fold=5.2,low=.6,up=0),brow=dict(ix=13,ox=64,gap=13.5,th=3.8,tilt=2,arch=.6,drop=13,taper=.8,ticks=0),
 nose=dict(w=17.6,out=2.2,root=-15.5,up=2.),mouth=dict(w=22.5,u=8.6,l=11.4,col=(.43,.160,.125),wt=.85,curve=1.8),
 jaw=dict(cheek=1.04,mid=1.03,low=.95,chin=.84,tip=.90,cw=1.25,out=3.4),ridge=.4,extra_shape={'cheek/l-cheek-volume-incr':1.,'cheek/r-cheek-volume-incr':1.,'head/head-round':.9},seed=9,
 hairfn=peek(front=True,ln=.012))
P_['esther']=dict(tip=1.02,mz=1.0,chz=1.01,
 eye=dict(ix=16.5,iy=3.4,ox=55.5,oy=2.0,hu=7.2,tu=.42,su=.60,hl=5.2,tl=.5,sl=.6,r=8.0,py=1.2),ball=BR(.17,.085,.045),
 lid=dict(th=1.0,wing=.55,lash=0,fold=3.0,bag=1.0,heavy=2.2,up=0),brow=dict(ix=8,ox=62,gap=7.0,th=7.8,tilt=6,drop=12,taper=.8,ticks=2,tick=2.4),
 nose=dict(w=15.4,out=7.2,hump=1.2,root=-18.2,side=1),mouth=dict(w=22.5,u=3.6,l=6.0,col=(.25,.108,.090),droop=1.8,wt=1.),
 jaw=dict(cheek=.93,mid=.83,low=.75,chin=.69,tip=.76,out=6.4),age=dict(hollow=.9,naso=.5,cheek=.7),extra_shape={'head/head-oval':.8,'head/head-scale-vert-incr':.5,'cheek/l-cheek-bones-incr':.6,'cheek/r-cheek-bones-incr':.6},seed=10,hairfn=peek(ln=.010))
P_['amos']=dict(beardc=(.075,.058,.052),hair=(.085,.066,.058),
 eye=dict(ix=16.5,iy=4.8,ox=55.,oy=-.6,hu=7.4,tu=.55,su=.52,hl=6.0,tl=.5,sl=.55,r=7.8,py=1.4),ball=BR(.21,.105,.05),
 lid=dict(th=1.05,wing=.6,bag=.8),brow=dict(ix=7,ox=63,gap=6.6,th=9.4,tilt=-8,drop=7,taper=.9,ticks=4),
 nose=dict(w=16.5,out=6.4),mouth=dict(w=22,l=5.),jaw=dict(cheek=.985,mid=.95,low=.88,chin=.80,tip=.83,cw=1.2),
 age=dict(brow=2,furrow=.9,crow=2,cheek=1.),beard='full',tash=dict(w=28,th=8,drop=9),extra_shape={'head/head-square':.6,'chin/chin-width-incr':.5},seed=11,
 hairfn=crop(.013,.012,.0085,zmin=-60,cap_=.004,hzmax=60))
P_['father']=dict(hair=(.26,.245,.235),browc=(.115,.10,.095),
 eye=dict(ix=15.,iy=6.0,ox=58.,oy=-2.6,hu=7.6,tu=.62,su=.60,hl=6.4,tl=.54,sl=.62,r=8.,py=1.4),ball=BR(.25,.125,.06,white=(.83,.80,.75)),
 lid=dict(th=1.05,wing=.9,bag=1.4,heavy=1.4),brow=dict(ix=7.2,ox=65,gap=7.8,th=7.6,tilt=-4,drop=9,taper=.6,ticks=4),
 nose=dict(w=14.5,out=5.6,side=1),mouth=dict(w=21.5,l=5.8),jaw=dict(cheek=.97,mid=.93,low=.87,chin=.82,tip=.86,cw=1.25),
 age=dict(brow=3,furrow=.8,crow=3,naso=.6,hollow=.8,cheek=1.),tash=dict(w=25,th=6.5,drop=9,c=(.17,.155,.15)),seed=12,hairfn=crop(.0125,.014,.0088,zmin=-20,cap_=.005))
P_['young']=dict(hair=(.104,.090,.100),
 eye=dict(ix=13.5,iy=7.,ox=57.,oy=-1.8,hu=13.,tu=.60,su=.55,hl=8.,tl=.56,sl=.60,r=10.6,py=1.6),ball=BR(.27,.135,.065),
 lid=dict(th=.95,wing=.9,low=.8),brow=dict(ix=7.8,ox=60,gap=8.2,th=6.2,tilt=-5,drop=7,taper=.6,ticks=3,tick=2.4),
 nose=dict(w=11.,out=2.4,root=-16.),mouth=dict(w=18,l=4.6),jaw=dict(cheek=1.0,mid=.975,low=.90,chin=.80,tip=.85,cw=1.15),ridge=1.0,feel=.8,extra_shape={'cheek/l-cheek-volume-incr':.3,'cheek/r-cheek-volume-incr':.3},seed=13,
 hairfn=tall(.0150,.022,.0118,zmin=14,cap_=.007,hvary=.45))
# ================================================================= the road
P_['ruth']=dict(tip=.985,
 eye=dict(ix=15.5,iy=6.4,ox=58.5,oy=-6.4,hu=6.8,tu=.64,su=.62,hl=5.2,tl=.58,sl=.62,r=7.8,py=.2),ball=BR(.21,.10,.05),
 lid=dict(th=1.05,wing=1.15,lash=1,fold=2.8,heavy=1.),brow=dict(ix=7.2,ox=67,gap=7.0,th=8.0,tilt=-9,drop=5,taper=.7,ticks=2,tick=2.6),
 nose=dict(w=15.2,out=6.6,root=-17.6,hump=.5),mouth=dict(w=23.5,u=5.0,l=7.0,col=(.30,.120,.098),wt=1.05,droop=.6),
 jaw=dict(cheek=1.0,mid=.985,low=.93,chin=.86,tip=.90,out=6.8,cw=1.3),extra_shape={'chin/chin-prominent-incr':.5,'head/head-square':.7,'chin/chin-width-incr':.5,'cheek/l-cheek-bones-incr':.8,'cheek/r-cheek-bones-incr':.8},seed=14,age=dict(cheek=.8),
 hairfn=[lambda c:lay(c,sp(c),back,gap=.0125,ln=.060,h=(.004,.008),rad=.0082,steps=5,wave=.35,zmin=-40),lambda c:cap(c,sp(c),h=.006,tris=500),lambda c:ball((0,c.wrap.cy+.075,c.face.k['top']-.018),.034,.030,.032,n=46,ln=.013,rad=.0088)])
P_['solomon']=dict(hair=(.115,.105,.102),beardc=(.095,.085,.082),
 eye=dict(ix=17.,iy=4.2,ox=57.,oy=-.4,hu=7.8,tu=.48,su=.56,hl=6.2,tl=.5,sl=.58,r=8.2,py=1.3),ball=BR(.19,.09,.045),
 lid=dict(th=1.0,wing=.7,bag=.9,heavy=1.2),brow=dict(ix=8,ox=66,gap=8.,th=8.8,tilt=-4,drop=9,taper=.9,ticks=3),
 nose=dict(w=19.,out=6.,root=-17.),mouth=dict(w=22.5,l=6.6),jaw=dict(cheek=1.0,mid=.97,low=.90,chin=.82,tip=.86,cw=1.2),
 age=dict(brow=1,crow=1),beard='full',tash=dict(w=28,th=8,drop=9),extra_shape={'head/head-square':.4,'nose/nose-width3-incr':.4},seed=15,
 hairfn=[crop(.0130,.015,.0092,zmin=-20,cap_=.006),lambda c:beard(c,gap=.0125,ln=.024,rad=.0082)])
P_['kit']=dict(hair=(.40,.385,.37),browc=(.36,.345,.33),
 eye=dict(ix=17.,iy=4.4,ox=57.,oy=-.8,hu=5.8,tu=.45,su=.50,hl=4.6,tl=.5,sl=.55,r=7.4,py=1.),ball=BR(.18,.09,.045,white=OLDW),
 lid=dict(th=1.05,wing=.7,bag=1.6,heavy=2.4),brow=dict(ix=9,ox=66,gap=7.4,th=7.6,tilt=-5,drop=10,taper=.8,ticks=4),
 nose=dict(w=19.5,out=5.4,root=-16.5),mouth=dict(w=24,u=3.6,l=6.4,col=(.24,.105,.088),curve=1.6),jaw=dict(cheek=1.02,mid=.99,low=.90,chin=.78,tip=.82,cw=1.2),
 age=dict(brow=2,crow=3,naso=1.4,cheek=1.2,marion=1),extra_shape={'head/head-square':.3,'cheek/l-cheek-bones-incr':.7,'cheek/r-cheek-bones-incr':.7},seed=16,
 hairfn=crop(.0135,.015,.0095,zmin=-60,cap_=.004,hzmax=60))
P_['ida']=dict(tip=.96,
 eye=dict(ix=18.,iy=4.0,ox=57.,oy=.8,hu=7.8,tu=.48,su=.52,hl=5.8,tl=.55,sl=.56,r=8.4,py=1.),ball=BR(.20,.095,.05),
 lid=dict(th=.95,wing=.6,lash=0,fold=3.2,bag=1.6,heavy=2.),brow=dict(ix=11,ox=65,gap=9.4,th=5.6,tilt=1,drop=12,taper=.8,ticks=0),
 nose=dict(w=20.,out=4.0,root=-16.2),mouth=dict(w=25,u=6.4,l=10.4,col=(.30,.125,.102),wt=1.,curve=1.),
 jaw=dict(cheek=1.05,mid=1.04,low=.96,chin=.84,tip=.88,cw=1.3),age=dict(naso=1.2,brow=1),extra_shape={'forehead/forehead-scale-vert-incr':.5,'cheek/l-cheek-volume-incr':.9,'cheek/r-cheek-volume-incr':.9,'head/head-round':.5},seed=17,hairfn=peek())
P_['abigail']=dict(tip=.99,
 eye=dict(ix=14.5,iy=3.2,ox=57.5,oy=4.0,hu=13.5,tu=.50,su=.54,hl=7.2,tl=.52,sl=.58,r=10.2,py=.8),ball=BR(.23,.11,.05),
 lid=dict(th=.95,wing=.8,lash=2,fold=4.),brow=dict(ix=7.6,ox=62,gap=9.,th=7.2,tilt=6,drop=9,taper=.6,ticks=2),
 nose=dict(w=12.2,out=5.0),mouth=dict(w=17.5,u=5.0,l=7.2,col=(.34,.145,.115),droop=1.6,wt=.85),
 jaw=dict(cheek=.96,mid=.89,low=.81,chin=.74,tip=.80,cw=1.1,out=3.8),extra_shape={'chin/chin-height-decr':.4,'head/head-oval':.5},age=dict(hollow=.35),seed=18,
 hairfn=[lambda c:ropes(c,sp(c),lambda q:(q[0]*.004,1.,.05),gap=.0165,ln=lambda q:.115,r0=.0062,steps=6,zmin=-10,drop=.5,ns=5,knots=7,h=.003,wave=.05),lambda c:cap(c,sp(c),h=.004,tris=450)])
def bobs(pos,r_=.030,n=44,ln=.012,rad=.0084):
    """puffs, set by where they sit: (x, back, up) in mm from the middle of the head at the eyes"""
    return lambda c:[p for i,(x,y,z) in enumerate(pos) for p in ball((x/1000,c.wrap.cy+y/1000,c.face.cz+z/1000),r_,n=n,ln=ln,rad=rad,seed=i+2)]
def parted(c): return lay(c,sp(c),lambda q:(np.sign(q[0])*.55 if abs(q[0])>4 else .3,.55,.1),gap=.0135,ln=.050,h=(.002,.005),rad=.0072,steps=4,zmin=-40,wave=.25)
KID=dict(jaw=dict(cheek=1.0,mid=.955,low=.83,chin=.64,tip=.73))
P_['june']=dict(jaw=dict(cheek=1.04,mid=1.05,low=.97,chin=.84,tip=.90,cw=1.2,out=3.),
 eye=dict(ix=12.5,iy=6.4,ox=56.,oy=1.0,hu=16.,tu=.48,su=.50,hl=8.8,tl=.52,sl=.55,r=12.2,py=1.0),ball=BR(.21,.10,.048),
 lid=dict(th=.85,wing=.7,lash=2,fold=4.,low=.6),brow=dict(ix=10,ox=54,gap=10,th=3.8,tilt=4,drop=7,taper=.8,ticks=0),
 nose=dict(w=11.6,out=1.4,root=-15.,up=3.),mouth=dict(w=15.5,u=3.8,l=5.4,col=(.40,.165,.13),wt=.8),ridge=.3,feel=.75,extra_shape={'cheek/l-cheek-volume-incr':.8,'cheek/r-cheek-volume-incr':.8},seed=19,
 hairfn=[parted,lambda c:cap(c,sp(c),h=.004,tris=450),bobs([(62,18,92),(-62,18,92),(60,72,46),(-60,72,46)],.027,38)])
P_['lettie']=dict(extra=lambda c,F,W,X,g:[F.fill([(x-1.1*q,y),(x,y-1.1*q),(x+1.1*q,y),(x,y+1.1*q)],g['D'],.9) for x,y,q in ((-48,30,1.2),(-41,35,1),(-33,31,1.1),(-25,37,.9),(-54,37,.9),(-37,42,1),(-12,34,.9),(-3,30,1),(8,35,1),(24,36,1.1),(32,31,.9),(38,38,1.2),(46,33,1),(52,39,.9),(44,43,.9))],
 eye=dict(ix=14.,iy=6.,ox=57.,oy=-1.6,hu=13.4,tu=.54,su=.56,hl=7.6,tl=.56,sl=.6,r=10.6,py=1.),ball=BR(.28,.135,.06),
 lid=dict(th=.88,wing=.95,lash=2,fold=4.2,low=.7),brow=dict(ix=9,ox=58,gap=8.8,th=4.8,tilt=-3,drop=7,taper=.7,ticks=0),
 nose=dict(w=11.8,out=2.6,root=-16.),mouth=dict(w=17.5,u=4.2,l=6.0,col=(.40,.17,.135),wt=.8),jaw=dict(cheek=1.0,mid=.95,low=.85,chin=.73,tip=.80,cw=1.05,out=4.),ridge=.6,feel=.8,seed=20,
 hairfn=[parted,lambda c:cap(c,sp(c),h=.004,tris=450),bobs([(74,30,74),(-74,30,74)],.037,60,.015,.0095)])
P_['caleb']=dict(hair=(.095,.072,.064),
 eye=dict(ix=14.,iy=5.8,ox=57.,oy=.2,hu=11.6,tu=.52,su=.56,hl=7.2,tl=.55,sl=.6,r=9.8,py=1.2),ball=BR(.30,.155,.07),
 lid=dict(th=.95,wing=.7),brow=dict(ix=8,ox=61,gap=8.6,th=6.8,tilt=2,drop=8,taper=.6,ticks=3,tick=2.6),
 nose=dict(w=13.6,out=4.,up=.6),mouth=dict(w=19.5,l=5.4,droop=.4),jaw=dict(cheek=.985,mid=.94,low=.88,chin=.82,tip=.86,cw=1.25,out=5.4),ridge=1.4,extra_shape={'chin/chin-width-incr':.5,'head/head-oval':.4},seed=21,
 hairfn=tall(.0165,.036,.0125,zmin=34,cap_=.008,hvary=.5,sweep=(.10,-.1,.6)))
P_['hester']=dict(hair=(.66,.64,.61),browc=(.44,.42,.40),
 eye=dict(ix=17.,iy=3.8,ox=54.5,oy=2.2,hu=7.0,tu=.42,su=.58,hl=4.8,tl=.48,sl=.6,r=7.6,py=.8),ball=BR(.22,.12,.07,white=OLDW),
 lid=dict(th=.9,wing=.5,up=0,bag=2.2,heavy=3.),brow=dict(ix=11,ox=62,gap=8.4,th=4.4,tilt=4,drop=11,taper=.8,ticks=2,tick=2.),
 nose=dict(w=15.,out=6.,hump=.8,side=1,root=-17.),mouth=dict(w=18.5,u=2.4,l=4.2,col=(.31,.150,.125),droop=1.6,wt=.9),
 jaw=dict(cheek=.95,mid=.86,low=.76,chin=.68,tip=.74),age=dict(brow=3,crow=3,naso=1.6,hollow=1.,cheek=1.2,marion=1,chin=1,root=1),extra_shape={'head/head-oval':.4,'cheek/l-cheek-volume-decr':.5,'cheek/r-cheek-volume-decr':.5},seed=22,hairfn=peek(ln=.013,rad=.0068))
P_['ruby']=dict(
 eye=dict(ix=13.5,iy=6.0,ox=59.,oy=-5.6,hu=11.8,tu=.60,su=.60,hl=6.4,tl=.60,sl=.62,r=9.4,py=.6),ball=BR(.33,.17,.07),
 lid=dict(th=1.0,wing=1.2,lash=3,fold=4.),brow=dict(ix=9,ox=64,gap=9.2,th=4.6,tilt=-9,drop=6,taper=.8,ticks=0),
 nose=dict(w=12.4,out=3.6,root=-17.,up=.8),mouth=dict(w=19.,u=6.6,l=8.8,col=(.45,.160,.135),wt=.85,curve=.6),
 jaw=dict(cheek=.975,mid=.89,low=.74,chin=.58,tip=.68),extra_shape={'cheek/l-cheek-bones-incr':.8,'cheek/r-cheek-bones-incr':.8,'head/head-oval':.35},seed=23,hairfn=peek(front=True))
P_['gabriel']=dict(
 eye=dict(ix=15.5,iy=5.,ox=57.,oy=-2.4,hu=8.0,tu=.60,su=.64,hl=5.6,tl=.56,sl=.62,r=8.2,py=.8),ball=BR(.20,.095,.045),
 lid=dict(th=1.,wing=1.1),brow=dict(ix=8,ox=65,gap=7.6,th=6.6,tilt=-7,drop=7,taper=.6,ticks=2),
 nose=dict(w=13.6,out=6.4,root=-18.4,hump=.6,side=1),mouth=dict(w=20,l=6.),jaw=dict(cheek=.94,mid=.85,low=.72,chin=.60,tip=.68,out=5.6),
 beard='goat',tash=dict(w=23,th=4.6,drop=6),age=dict(cheek=.8),extra_shape={'head/head-oval':.7,'head/head-scale-horiz-decr':.3,'chin/chin-width-decr':.3,'chin/chin-height-incr':.3},seed=24,
 hairfn=lambda c:ropes(c,sp(c),lambda q:(q[0]*.008,-.75 if q[1]<30 else .6,.25),gap=.0165,ln=.058,r0=.0060,steps=5,zmin=30,drop=1.0,ns=5,knots=5))
P_['ned']=dict(hair=(.60,.58,.55),browc=(.60,.58,.54),beardc=(.62,.59,.55),beardhi=1.3,
 eye=dict(ix=18.,iy=3.6,ox=54.,oy=2.6,hu=5.4,tu=.40,su=.60,hl=4.6,tl=.48,sl=.6,r=7.2,py=1.),ball=BR(.24,.15,.10,white=OLDW),
 lid=dict(th=.9,wing=.5,up=0,bag=2.4,heavy=3.),brow=dict(ix=8,ox=64,gap=6.4,th=9.,tilt=1,drop=13,taper=1.,ticks=7,tick=5.),
 nose=dict(w=18.,out=8.,hump=1.8,side=1,root=-16.5),mouth=dict(w=20,l=5.,droop=1.4),jaw=dict(cheek=.96,mid=.88,low=.80,chin=.74,tip=.78),
 age=dict(brow=4,furrow=1.,crow=3,hollow=1.1,cheek=1.2,root=1),beard='full',tash=dict(w=27,th=9,drop=11),seed=25,
 scalp=[(74,-26),(88,-52),(110,-70),(150,-72),(200,-66),(262,-62),(262,30),(215,16),(175,-6),(140,-20),(112,-30),(100,-24),(88,-14)],
 hairfn=[lambda c:coil(c,sp(c),zmin=-60,hgap=.0145,hlen=.022,hrad=.0105,hside=4,hprof=[(0,.85),(.32,1.12),(.66,.85),(1,.08)],cap=.005),lambda c:beard(c,gap=.0135,ln=.034,rad=.0092)])
P_['phillis']=dict(hair=(.68,.66,.63),browc=(.50,.48,.46),
 eye=dict(ix=18.5,iy=3.2,ox=54.,oy=3.2,hu=5.6,tu=.44,su=.56,hl=4.,tl=.5,sl=.6,r=7.4,py=.6),ball=BR(.20,.125,.085,white=OLDW),
 lid=dict(th=.85,wing=.4,up=0,bag=2.6,heavy=3.4),brow=dict(ix=12,ox=60,gap=8.8,th=3.6,tilt=6,drop=12,taper=.8,ticks=2,tick=1.6),
 nose=dict(w=19.5,out=5.2,root=-15.8),mouth=dict(w=21,u=1.8,l=3.4,col=(.24,.115,.095),curve=1.4,wt=.9),jaw=dict(cheek=1.0,mid=.93,low=.80,chin=.68,tip=.74,out=6.5),
 age=dict(brow=4,crow=3,naso=2.,hollow=.9,cheek=1.4,marion=1,chin=1,root=1),extra_shape={'head/head-round':.4},seed=26,hairfn=peek(ln=.010,rad=.0066))
P_['cato']=dict(
 eye=dict(ix=15.,iy=5.4,ox=58.,oy=-3.4,hu=9.8,tu=.58,su=.58,hl=6.6,tl=.58,sl=.62,r=8.8,py=1.),ball=BR(.22,.105,.05),
 lid=dict(th=1.,wing=1.),brow=dict(ix=8.6,ox=62,gap=9.,th=6.8,tilt=-3,drop=7,taper=.5,ticks=2,tick=2.4),
 nose=dict(w=17.,out=4.4,root=-16.8,up=.8),mouth=dict(w=23,u=5.0,l=7.4,col=(.235,.105,.088),curve=1.0),jaw=dict(cheek=.97,mid=.86,low=.74,chin=.62,tip=.70),ridge=2.,seed=27,
 extra=lambda c,F,W,X,g:F.fill([(-3.5,-60),(3,-61),(2,-54),(-2,-54)],g['H']),
 hairfn=crop(.0135,.017,.0098,zmin=2,cap_=.010))
P_['scipio']=dict(hair=(.68,.66,.62),browc=(.68,.65,.61),beardc=(.70,.67,.62),beardhi=1.25,
 eye=dict(ix=17.,iy=4.6,ox=56.,oy=.6,hu=6.2,tu=.46,su=.56,hl=5.,tl=.5,sl=.6,r=7.4,py=1.2),ball=BR(.17,.095,.06,white=OLDW),
 lid=dict(th=1.,wing=.6,up=0,bag=2.,heavy=2.4),brow=dict(ix=7,ox=68,gap=6.6,th=10,tilt=-3,drop=14,taper=1.,ticks=7,tick=5.4),
 nose=dict(w=17.,out=8.,hump=1.2,side=1),mouth=dict(w=20,l=5.),jaw=dict(cheek=.96,mid=.90,low=.80,chin=.74,tip=.80),age=dict(brow=3,furrow=.8,crow=3,hollow=.8,root=1),beard='full',tash=dict(w=29,th=10,drop=14),seed=28,
 scalp=[(80,-30),(96,-50),(120,-58),(150,-56),(200,-46),(262,-40),(262,34),(215,18),(175,-4),(140,-18),(112,-28),(100,-24),(90,-16)],
 hairfn=[lambda c:coil(c,sp(c),zmin=-60,hgap=.0145,hlen=.022,hrad=.0105,hside=4,hprof=[(0,.85),(.32,1.12),(.66,.85),(1,.08)],cap=.005),lambda c:beard(c,gap=.0135,ln=.055,rad=.0098,out=.22,down=1.3)])
P_['nell']=dict(hair=(.170,.088,.050),
 eye=dict(ix=15.,iy=5.4,ox=57.,oy=-1.4,hu=11.6,tu=.52,su=.58,hl=6.8,tl=.56,sl=.62,r=9.6,py=.8),ball=BR(.42,.27,.11),
 lid=dict(th=.88,wing=.9,lash=2,fold=4.),brow=dict(ix=9.4,ox=63,gap=9.4,th=5.,tilt=-2,drop=9,taper=.8,ticks=0),browc=(.115,.060,.036),
 nose=dict(w=13.,out=4.,root=-17.2,up=.6),mouth=dict(w=20,u=5.4,l=7.4,col=(.52,.235,.185),wt=.85),jaw=dict(cheek=.985,mid=.91,low=.77,chin=.63,tip=.71),ridge=1.,seed=29,
 extra=lambda c,F,W,X,g:[F.fill([(x-1.0,y),(x,y-1.0),(x+1.0,y),(x,y+1.0)],g['D']) for x,y in ((-34,24),(-27,28),(-39,31),(-21,23),(-31,34),(-14,26),(14,25),(22,29),(29,24),(34,31),(40,26),(26,35),(-3,31),(5,28))],
 hairfn=lambda c:ropes(c,sp(c),lambda q:(q[0]*.014,(q[1]-10)*.012,.2),gap=.0195,ln=.052,r0=.0098,steps=4,zmin=-20,drop=.65,ns=5,knots=3,wave=1.1,h=.006))
P_['candace']=dict(
 eye=dict(ix=16.,iy=4.4,ox=58.,oy=-3.8,hu=6.8,tu=.62,su=.64,hl=5.2,tl=.56,sl=.62,r=8.,py=.6),ball=BR(.17,.08,.045),
 lid=dict(th=1.0,wing=1.2,lash=1,fold=3.2,heavy=1.6),brow=dict(ix=10,ox=66,gap=9.6,th=4.8,tilt=-9,drop=5,taper=.9,ticks=0),
 nose=dict(w=17.6,out=6.,root=-17.8),mouth=dict(w=22.5,u=7.,l=9.4,col=(.205,.095,.080),wt=.95),jaw=dict(cheek=.98,mid=.90,low=.78,chin=.68,tip=.76,out=6.8),age=dict(naso=.8,brow=1),seed=30,
 hairfn=[peek(ln=.012)])
P_['sukey']=dict(KID,
 eye=dict(ix=13.,iy=6.,ox=57.,oy=-.6,hu=15.,tu=.52,su=.50,hl=8.2,tl=.56,sl=.55,r=12.,py=.8),ball=BR(.19,.09,.045),
 lid=dict(th=.88,wing=.8,lash=2,fold=4.,low=.6),brow=dict(ix=10,ox=54,gap=9.6,th=4.2,tilt=-1,drop=6,taper=.7,ticks=0),
 nose=dict(w=13.4,out=1.6,root=-14.8,up=2.6),mouth=dict(w=17.5,u=4.4,l=6.2,col=(.25,.11,.092),wt=.8,curve=.8),ridge=.3,feel=.75,seed=31,
 hairfn=[parted,lambda c:cap(c,sp(c),h=.004,tris=450),lambda c:plaits(c,[(52,-12,104,.4,-.6),(-52,-12,104,-.4,-.6),(66,48,78,.8,.4),(-66,48,78,-.8,.4),(0,72,92,0,1.)])])
def plaits(c,at,ln=.074,r0=.0115):
    """small plaits: three swellings to the length, tied at the end"""
    f,w,k,t=frame(c); A=[];B=[];C=[]
    for x,y,z,dx,dy in at:
        p0,n=over(t,np.array((x/1000,w.cy+y/1000,f.cz+z/1000)),.0); u=np.linspace(0,1,15); d=np.array((dx,dy,.35)); P=np.array([p0-n*.004+(n*.55+d*.25)*ln*.5*math.sin(min(1,q*1.2)*math.pi*.6)+np.array((dx*.5,dy*.5,-1.))*ln*q*q*.95 for q in u]); A.append(P);B.append(r0*np.interp(u,[0,.1,.8,.88,.94,1],[.8,1,.8,.45,.9,.15])*(1+.22*np.sin(u*math.pi*9)));C.append(np.tile(n+np.array((0,0,.2)),(15,1)))
    return ribbon(A,B,6,.9,up=C)
P_['ambrose']=dict(hair=(.33,.315,.30),browc=(.36,.34,.32),beardc=(.34,.325,.31),beardhi=1.5,
 eye=dict(ix=18.,iy=4.,ox=56.,oy=.8,hu=6.4,tu=.46,su=.52,hl=5.4,tl=.5,sl=.56,r=7.6,py=1.2),ball=BR(.15,.075,.04,white=OLDW),
 lid=dict(th=1.1,wing=.5,up=0,bag=1.8,heavy=2.),brow=dict(ix=7,ox=66,gap=6.,th=11,tilt=-5,drop=10,taper=1.,ticks=6,tick=4.),
 nose=dict(w=22.5,out=6.6,root=-15.8),mouth=dict(w=24,l=7.4),jaw=dict(cheek=1.02,mid=1.0,low=.94,chin=.86,tip=.88,cw=1.3),
 age=dict(brow=3,furrow=1.2,crow=2,cheek=1.2,root=1),beard='jaw',seed=32,
 extra=lambda c,F,W,X,g:(F.fill([(-62,8),(-46,14),(-38,26),(-44,42),(-56,50),(-66,34)],g['S']*np.array((1.35,1.05,1.05)),curve=False),F.line([(-60,14),(-50,22),(-54,32),(-46,42)],[.3,1.4,1.2,.3],g['D']),F.line([(-46,17),(-42,28)],[.3,1.2,.3],g['D'])),
 hairfn=[crop(.0135,.014,.0092,zmin=-20,cap_=.004),lambda c:beard(c,gap=.0135,ln=.016,rad=.0080,z0=98)])
P_['viney']=dict(hair=(.60,.58,.55),browc=(.42,.40,.38),
 eye=dict(ix=16.5,iy=4.4,ox=56.,oy=-1.0,hu=6.6,tu=.55,su=.60,hl=4.4,tl=.5,sl=.6,r=7.6,py=.8),ball=BR(.24,.13,.07,white=OLDW),
 lid=dict(th=.92,wing=.8,bag=2.,heavy=2.6),brow=dict(ix=10,ox=64,gap=8.8,th=4.4,tilt=-6,drop=9,taper=.9,ticks=2,tick=2.),
 nose=dict(w=14.4,out=7.,hump=1.4,side=1),mouth=dict(w=22,u=2.8,l=4.6,col=(.30,.15,.12),curve=2.2,wt=.9),jaw=dict(cheek=.985,mid=.89,low=.76,chin=.64,tip=.72,out=6.),
 age=dict(brow=4,crow=3,naso=1.8,hollow=.9,cheek=1.,marion=1,root=1),seed=33,hairfn=peek(ln=.012,rad=.0066,front=True))
P_['cyrus']=dict(
 eye=dict(ix=15.,iy=5.6,ox=56.5,oy=-1.2,hu=11.4,tu=.56,su=.54,hl=7.4,tl=.55,sl=.58,r=9.8,py=1.2),ball=BR(.24,.115,.055),
 lid=dict(th=1.,wing=.8),brow=dict(ix=8,ox=60,gap=8.2,th=7.6,tilt=1,drop=8,taper=.5,ticks=3,tick=2.6),
 nose=dict(w=18.,out=3.4,root=-16.,up=2.),mouth=dict(w=24,u=5.4,l=7.8,col=(.255,.105,.090),curve=1.6),jaw=dict(cheek=.95,mid=.82,low=.68,chin=.55,tip=.64),ridge=1.4,seed=34,
 hairfn=tall(.0150,.026,.0112,zmin=26,cap_=.008,sweep=(0,.1,.6),hflow=.10))
P_['royal']=dict(
 eye=dict(ix=17.,iy=4.6,ox=56.,oy=-1.,hu=6.4,tu=.55,su=.50,hl=5.6,tl=.5,sl=.54,r=7.6,py=1.2),ball=BR(.20,.10,.05),
 lid=dict(th=1.15,wing=.7,bag=1.),brow=dict(ix=6.4,ox=66,gap=5.8,th=9.8,tilt=-9,drop=8,taper=.9,ticks=3),
 nose=dict(w=18.4,out=6.4,side=1),mouth=dict(w=23,l=6.8,droop=.8),jaw=dict(cheek=.99,mid=.95,low=.88,chin=.82,tip=.86,cw=1.25,out=6.),ridge=4.,age=dict(brow=2,furrow=1.2,crow=1,cheek=1.),tash=dict(w=26,th=7.,drop=12),scalp=None,
 extra=lambda c,F,W,X,g:F.line([(-8,-58),(-3,-66),(4,-70)],[.3,1.4,.3],g['D']),seed=35,hairfn=False)
P_['tobias']=dict(
 eye=dict(ix=15.5,iy=5.,ox=58.5,oy=-2.4,hu=9.2,tu=.55,su=.56,hl=6.6,tl=.56,sl=.60,r=8.8,py=1.1),ball=BR(.20,.095,.045),
 lid=dict(th=1.,wing=.9),brow=dict(ix=8.4,ox=65,gap=8.6,th=7.4,tilt=-3,drop=8,taper=.7,ticks=3),
 nose=dict(w=17.4,out=4.8,root=-17.),mouth=dict(w=22.5,u=4.,l=6.8,col=(.235,.105,.088),curve=1.2),jaw=dict(cheek=1.0,mid=.95,low=.85,chin=.75,tip=.80),beard='chin',tash=dict(w=22,th=3.6,drop=4),seed=36,
 hairfn=crop(.0125,.013,.0088,zmin=4,cap_=.008))
P_['dovie']=dict(
 eye=dict(ix=17.,iy=4.8,ox=58.,oy=.4,hu=8.6,tu=.48,su=.54,hl=6.,tl=.52,sl=.58,r=8.6,py=1.),ball=BR(.21,.10,.05),
 lid=dict(th=.95,wing=.7,lash=1,fold=3.6,bag=1.2),brow=dict(ix=10,ox=63,gap=9.,th=5.6,tilt=2,drop=9,taper=.9,ticks=0),
 nose=dict(w=20.,out=4.,root=-15.6,up=1.),mouth=dict(w=24,u=6.8,l=9.,col=(.245,.110,.090),curve=1.8),jaw=dict(cheek=1.04,mid=1.0,low=.90,chin=.74,tip=.80,cw=1.2),age=dict(naso=1.,crow=2),seed=37,hairfn=peek(front=True,ln=.011))
SPECS=lambda c,F,W,X,g:(F.two('line',[(12,3),(14,-8),(27,-13),(46,-13),(59,-6),(61,5),(52,15),(34,18),(18,14),(12,3)],[1.5]*10,np.array((.62,.45,.16))),F.line([(-12,2),(0,-3),(12,2)],[1.5,1.5,1.5],np.array((.62,.45,.16))),W.line([(58,-3),(80,-6),(104,-10)],[1.5,1.5,1.5],np.array((.62,.45,.16))))
STEEL=lambda c,F,W,X,g:(F.two('fill',[(12,3),(14,-9),(27,-14),(46,-14),(60,-7),(62,5),(53,16),(34,19),(18,15)],np.minimum(g['S']*np.array((1.06,1.13,1.20)),1),.30),F.two('line',[(12,3),(14,-9),(27,-14),(46,-14),(60,-7),(62,5),(53,16),(34,19),(18,15),(12,3)],[3.1]*10,np.array((.105,.085,.085))),F.two('line',[(15,-9.4),(27,-14.2),(45,-14.2),(57,-9.4)],[.3,1.2,1.2,.3],np.array((.80,.76,.66))),F.line([(-12,1),(0,-5),(12,1)],[3.1,3.1,3.1],np.array((.105,.085,.085))),F.line([(45,17),(53,7)],[.4,2.2,.4][:2],np.array((.97,.95,.90))),F.line([(-29,16.4),(-20,8)],[2.2,.4],np.array((.97,.95,.90))),W.line([(58,-4),(80,-7),(104,-11)],[3.1,3.1,3.1],np.array((.105,.085,.085))))
P_['amelia']=dict(
 eye=dict(ix=15.5,iy=5.,ox=57.,oy=-2.2,hu=10.,tu=.54,su=.58,hl=6.4,tl=.56,sl=.62,r=9.,py=.8),ball=BR(.24,.12,.055),
 lid=dict(th=.9,wing=1.,lash=2,fold=3.8),brow=dict(ix=9,ox=64,gap=11.,th=5.,tilt=-4,drop=8,taper=.8,ticks=0),
 nose=dict(w=13.4,out=5.2,root=-17.8),mouth=dict(w=20,u=5.6,l=7.4,col=(.42,.165,.130),wt=.85,curve=.8),jaw=dict(cheek=.97,mid=.89,low=.76,chin=.64,tip=.72,out=5.6),seed=38,extra=SPECS,
 hairfn=[lambda c:lay(c,sp(c),lambda q:(np.sign(q[0])*.5 if q[1]<-20 else 0,1.,-.35 if q[1]<20 else .3),gap=.0125,ln=.062,h=(.004,.010),rad=.0088,steps=5,wave=.6,zmin=-40),lambda c:cap(c,sp(c),h=.006,tris=500),lambda c:ball((0,c.wrap.cy+.098,c.face.cz+.030),.036,.026,.034,n=44,ln=.013,rad=.0092)])
P_['hiram']=dict(hair=(.30,.285,.275),browc=(.28,.265,.255),beardc=(.31,.295,.285),beardhi=1.5,
 eye=dict(ix=17.,iy=4.6,ox=56.,oy=.8,hu=7.,tu=.48,su=.54,hl=5.2,tl=.5,sl=.58,r=7.8,py=1.2),ball=BR(.19,.10,.05,white=OLDW),
 lid=dict(th=1.,wing=.6,bag=1.6,heavy=2.),brow=dict(ix=8.4,ox=66,gap=7.6,th=8.,tilt=0,drop=11,taper=.9,ticks=5,tick=3.6),
 nose=dict(w=21.,out=5.4,root=-15.8),mouth=dict(w=23,l=6.4,curve=.8),jaw=dict(cheek=1.03,mid=1.0,low=.92,chin=.82,tip=.86,cw=1.2),age=dict(brow=2,crow=3,cheek=1.),beard='full',tash=dict(w=28,th=8,drop=9),seed=39,
 hairfn=[crop(.014,.013,.0092,zmin=-60,cap_=.004,hzmax=60),lambda c:beard(c,gap=.013,ln=.024,rad=.0086)])
P_['theo']=dict(
 eye=dict(ix=13.5,iy=6.4,ox=56.,oy=1.2,hu=14.4,tu=.48,su=.54,hl=8.,tl=.54,sl=.58,r=11.4,py=1.),ball=BR(.21,.10,.05),
 lid=dict(th=.85,wing=.6,fold=4.2,low=.6),brow=dict(ix=9.4,ox=56,gap=10.4,th=4.8,tilt=1,drop=8,taper=.8,ticks=0),
 nose=dict(w=13.,out=2.,root=-15.4,up=2.),mouth=dict(w=18,u=4.,l=5.8,col=(.29,.125,.10),wt=.8,curve=1.2),jaw=dict(cheek=1.02,mid=.99,low=.88,chin=.70,tip=.78),ridge=.4,seed=40,feel=.75,hairfn=crop(.0125,.012,.0088,zmin=6,cap_=.006))
# ================================================================= those who hunt them, and those who pay
FAIR=(.70,.58,.60); BLK=np.array((.055,.030,.050)); RED=np.array((.560,.085,.050)); BARK=np.array((.200,.110,.105)); TEETH=np.array((.74,.66,.48))
PALEW=(.88,.85,.82)
LANK=[(70,-46),(84,-60),(110,-66),(150,-62),(200,-56),(262,-50),(262,30),(215,20),(175,4),(140,-14),(112,-24),(98,-22),(86,-26)]
def lank(ln=.085,gap=.013,rad=.0085,poly=LANK,wave=.2,**k): return lambda c:[lay(c,poly,lambda q:(q[0]*.003,.12,-1.),gap=gap,ln=ln,h=(.003,.008),rad=rad,steps=6,free=.55,wave=wave,zmin=-60,zmax=62,drop=.4,flat=.34,**k),cap(c,poly,h=.003,tris=400,uv=(.45,.5))]
def combed(flow=None,ln=.075,gap=.0125,rad=.0098,h=(.003,.009),wave=.10,capuv=(.45,.5),steps=6,**k):
    return lambda c:[lay(c,sp(c),flow or (lambda q:(q[0]*.004,1.,.05 if q[1]<0 else -.45)),gap=gap,ln=ln,h=h,rad=rad,steps=steps,wave=wave,zmin=-60,flat=.34,**k),cap(c,sp(c),h=.004,tris=450,uv=capuv)]
def bristle(gap=.0115,ln=.020,rad=.0058,out=.25,down=1.2,z0=None,s1=108,**k): return lambda c:beard(c,s1=s1,z0=z0,gap=gap,ln=ln,rad=rad,out=out,down=down,**k)
def stache(w=24,ln=.026,gap=.0062,rad=.0052,y=(60,70)):
    """a moustache with body: locks from the middle out and down"""
    def fn(c):
        mp=c.F['mp']; P,N=beardground(c,0,w,y[0],y[1],gap,4,mp=mp); A=[];B=[];C=[]; r=np.random.default_rng(4)
        for p,n in zip(P,N): s=np.sign(p[0]) or 1; L=ln*r.uniform(.8,1.15); u=np.linspace(0,1,5); d=np.array((s*.85,-.05,-.55)); A.append(np.array([p+n*(.001+.0035*math.sin(q*math.pi*.8))+d*L*q+np.array((0,abs(p[0]+d[0]*L*q)*.30,-L*.35*q*q)) for q in u]));B.append(rad*np.array((.6,1.05,1.,.7,.08)));C.append(np.tile(n,(5,1)))
        return ribbon(A,B,4,.7,up=C)
    return fn
P_['rusk']=dict(shade=FAIR,hair=(.095,.072,.062),beardc=(.17,.115,.09),browc=(.09,.065,.055),
 eye=dict(ix=16.,iy=5.2,ox=55.5,oy=-1.2,hu=5.4,tu=.60,su=.46,hl=4.6,tl=.5,sl=.5,r=7.2,py=1.),ball=dict(iris=(.42,.46,.40),white=PALEW),
 lid=dict(th=1.15,wing=.6,bag=1.4,heavy=1.4),brow=dict(ix=5.6,ox=65,gap=5.,th=9.6,tilt=-12,drop=8,taper=.8,ticks=4,tick=4.),
 nose=dict(w=14.,out=9.,hump=2.2,side=1,root=-17.),mouth=dict(w=22,droop=2.4),jaw=dict(cheek=.985,mid=.96,low=.92,chin=.86,tip=.90,cw=1.35,out=6.5),ridge=4.,
 age=dict(brow=2,furrow=1.3,crow=2,cheek=1.3,hollow=.6),stubble=.45,extra_shape={'head/head-square':.6,'chin/chin-width-incr':.7,'chin/chin-height-incr':.4},seed=41,
 extra=lambda c,F,W,X,g:F.line([(31,30),(35,42),(33,56)],[.3,1.7,.3],g['D2']),hairfn=[lank(.080),stache(27,.034)])
def cobb(**k):
    d=dict(shade=(.72,.60,.58),hair=(.30,.19,.115),beardc=(.36,.22,.14),browc=(.20,.125,.08),eye=dict(ix=15.5,iy=5.6,ox=56.,oy=-2.2,hu=7.2,tu=.60,su=.52,hl=5.4,tl=.54,sl=.56,r=7.8,py=1.2),ball=dict(iris=(.26,.42,.52),white=PALEW),
     lid=dict(th=1.05,wing=.7),brow=dict(ix=6,ox=64,gap=6.,th=7.6,tilt=-12,drop=7,taper=.7,ticks=4),nose=dict(w=13.,out=7.4,hump=1.,side=1),mouth=dict(w=21.5,droop=1.6),jaw=dict(cheek=.965,mid=.90,low=.83,chin=.76,tip=.80,cw=1.2),ridge=3.,
     age=dict(furrow=1.,cheek=1.),**{'from':'cobb'},seed=42,hairfn=[lank(.070),stache(25,.030)]); d.update(k); return d
P_['overseer']=cobb()
P_['overseer_b']=cobb(tone=(.735,.535,.420),hair=(.075,.058,.052),beardc=(.13,.095,.080),browc=(.07,.05,.045),beard='chops',eye=dict(ix=17.,iy=4.4,ox=54.,oy=.6,hu=5.6,tu=.46,su=.50,hl=4.6,tl=.5,sl=.55,r=7.2,py=1.),ball=dict(iris=(.23,.14,.08),white=PALEW),
 brow=dict(ix=5,ox=66,gap=5.6,th=9.6,tilt=-6,drop=10,taper=1.,ticks=5,tick=4.),nose=dict(w=16.5,out=6.,root=-16.),mouth=dict(w=23,droop=.8),jaw=dict(cheek=1.02,mid=1.02,low=.98,chin=.88,tip=.90,cw=1.4),age=dict(brow=2,furrow=.8,cheek=1.,naso=1.),seed=43,hairfn=[lank(.045,poly=LANK,gap=.012)])
P_['overseer_c']=cobb(tone=(.780,.575,.470),hair=(.46,.31,.17),beardc=(.52,.36,.21),browc=(.38,.25,.14),eye=dict(ix=14.5,iy=5.6,ox=56.,oy=1.0,hu=8.6,tu=.50,su=.56,hl=6.,tl=.52,sl=.58,r=8.,py=1.),ball=dict(iris=(.36,.44,.34),white=PALEW),
 brow=dict(ix=9,ox=60,gap=8.,th=4.8,tilt=-7,drop=7,taper=.8,ticks=2),nose=dict(w=12.,out=6.4,up=2.,root=-17.4),mouth=dict(w=18.5,droop=1.),jaw=dict(cheek=.95,mid=.84,low=.70,chin=.58,tip=.66,out=3.),ridge=1.5,age=dict(naso=.4),stubble=.10,seed=44,
 extra=lambda c,F,W,X,g:[F.fill([(x-1.1,y),(x,y-1.1),(x+1.1,y),(x,y+1.1)],g['D']) for x,y in ((-34,24),(-27,28),(-21,23),(-31,34),(14,25),(22,29),(29,24),(34,31),(26,35),(5,28))],hairfn=[lank(.095,wave=.5)])
P_['overseer_d']=cobb(tone=(.640,.430,.325),hair=(.36,.34,.32),beardc=(.40,.375,.35),beardhi=1.5,browc=(.33,.31,.29),beard='full',tash=dict(w=27,th=8,drop=10),eye=dict(ix=17.,iy=4.6,ox=54.5,oy=1.4,hu=5.,tu=.45,su=.52,hl=4.6,tl=.5,sl=.55,r=7.,py=1.),ball=dict(iris=(.30,.34,.34),white=OLDW),
 lid=dict(th=1.1,wing=.5,bag=2.,heavy=2.),brow=dict(ix=6,ox=66,gap=5.4,th=9.4,tilt=-8,drop=12,taper=1.,ticks=6,tick=4.6),nose=dict(w=15.5,out=8.6,hump=2.4,side=1),mouth=dict(w=21,droop=1.4),jaw=dict(cheek=.955,mid=.88,low=.82,chin=.76,tip=.80),age=dict(brow=3,furrow=1.2,crow=3,hollow=1.,cheek=1.2),seed=45,hairfn=[lank(.075),bristle(ln=.030,rad=.0074,gap=.0125)])
P_['crowe']=dict(shade=(.72,.60,.58),hair=(.42,.40,.38),browc=(.36,.34,.32),beardc=(.44,.42,.40),beardhi=1.45,
 eye=dict(ix=16.,iy=5.4,ox=57.,oy=-2.8,hu=5.0,tu=.62,su=.60,hl=3.8,tl=.55,sl=.6,r=7.,py=.6),ball=dict(iris=(.56,.50,.26),white=OLDW),
 lid=dict(th=1.15,wing=.9,bag=2.,heavy=1.8),brow=dict(ix=6.4,ox=68,gap=5.4,th=8.6,tilt=-13,drop=9,taper=.9,ticks=6,tick=4.6),
 nose=dict(w=12.6,out=10.6,hump=3.2,side=2,root=-16.4),mouth=dict(w=21,droop=1.),jaw=dict(cheek=.93,mid=.82,low=.74,chin=.68,tip=.74,out=6.),ridge=4.4,
 age=dict(brow=3,furrow=1.3,crow=3,hollow=1.3,cheek=1.),beard='goat',tash=dict(w=26,th=7,drop=12),extra_shape={'cheek/l-cheek-volume-decr':.6,'cheek/r-cheek-volume-decr':.6,'head/head-oval':.4},seed=46,
 hairfn=[lank(.105,rad=.0092,wave=.3),lambda c:beard(c,s1=40,z0=92,gap=.0105,ln=.050,rad=.0078,out=.14,down=1.4)])
P_['ashcroft']=dict(shade=FAIR,hair=(.60,.58,.555),browc=(.55,.53,.50),
 eye=dict(ix=16.,iy=5.0,ox=55.5,oy=-1.6,hu=5.8,tu=.58,su=.62,hl=4.2,tl=.52,sl=.62,r=7.,py=.6),ball=dict(iris=(.36,.48,.60),white=OLDW),
 lid=dict(th=1.0,wing=.8,bag=2.2,heavy=2.4),brow=dict(ix=7,ox=65,gap=6.6,th=6.6,tilt=-11,drop=8,taper=.9,ticks=5,tick=3.6),
 nose=dict(w=11.8,out=9.6,hump=2.4,side=1,root=-17.6),mouth=dict(w=20,droop=1.8,wt=.9),jaw=dict(cheek=.935,mid=.82,low=.74,chin=.66,tip=.72,out=6.4),ridge=3.6,
 age=dict(brow=3,furrow=1.,crow=3,hollow=1.4,naso=1.2,marion=1,root=1),extra_shape={'cheek/l-cheek-volume-decr':.6,'cheek/r-cheek-volume-decr':.6},seed=47,hairfn=combed(ln=.080,rad=.0092))
def etern(c,F,W,X,g):
    r=np.random.default_rng(3); U,L,ic,oc=g['U'],g['Lo'],g['ic'],g['oc']
    F.fill([(7,-150),(120,-150),(120,150),(20,150),(12,118),(17,98),(6,90),(9,76),(3,62),(13,50),(5,30),(12,10),(5,-12),(12,-34),(5,-60),(14,-92)],BARK,curve=False)
    F.fill([(ic[0]-6,ic[1]+3)]+[tuple(p+(0,-6)) for p in U]+[(oc[0]+9,oc[1]-2)]+[tuple(p+(0,6)) for p in L[::-1]],BLK,curve=False)
    for q in range(8):
        x=r.uniform(16,76);z=-110.;P=[(x,z)]
        for j in range(8): x+=r.uniform(-8,8);z+=r.uniform(14,30);P.append((x,z))
        P=[p for p in P if not(ic[0]-6<p[0]<oc[0]+8 and U[:,1].min()-6<p[1]<L[:,1].max()+7)]
        if len(P)>2: F.line(P,[.2,4.4,4.,3.4,2.6,.2],BLK); q%2==0 and F.line([(a+1,b_) for a,b_ in P],[.1,1.7,1.6,1.2,.8,.1],RED)
    F.line([(4,81),(14,79.5),(27,81),(33,78)],[1.,3.4,3.,.4],BLK)
P_['eternal']=dict(P_['ashcroft'],extra=etern,seed=48,feel=1.2,brow=dict(ix=6,ox=66,gap=5.6,th=8.6,tilt=-15,drop=7,taper=.9,ticks=5,tick=4.6),ball=dict(iris=(.98,.66,.24),white=(.90,.82,.66)),extra_shape={'cheek/l-cheek-volume-decr':.6,'cheek/r-cheek-volume-decr':.6})
P_['whitmore']=dict(shade=FAIR,hair=(.205,.165,.135),browc=(.20,.16,.13),beardc=(.23,.185,.15),beard='side',
 eye=dict(ix=17.,iy=4.4,ox=55.,oy=.4,hu=7.4,tu=.46,su=.56,hl=5.4,tl=.5,sl=.6,r=7.4,py=.8),ball=dict(iris=(.42,.50,.52),white=PALEW),
 lid=dict(th=.9,wing=.5,bag=1.6,heavy=1.2),brow=dict(ix=9,ox=62,gap=11.,th=4.8,tilt=-3,drop=9,taper=.9,ticks=2,tick=2.4),
 nose=dict(w=12.8,out=7.,side=1),mouth=dict(w=19,droop=.6,wt=.9),jaw=dict(cheek=.97,mid=.91,low=.81,chin=.70,tip=.76),age=dict(brow=3,crow=2,naso=.9),extra=STEEL,seed=49,hairfn=combed(lambda q:(.8 if q[2]>50 else .15*np.sign(q[0]),.75,-.3),ln=.070,rad=.0095,wave=.3))
P_['voss']=dict(shade=FAIR,hair=(.50,.485,.465),browc=(.46,.44,.42),
 eye=dict(ix=16.,iy=5.,ox=58.,oy=1.6,hu=7.8,tu=.42,su=.60,hl=5.6,tl=.5,sl=.6,r=7.6,py=.8),ball=dict(iris=(.50,.62,.68),white=PALEW),
 lid=dict(th=.95,wing=.6,up=0,bag=1.8,heavy=1.8),brow=dict(ix=9,ox=66,gap=9.,th=6.2,tilt=5,drop=13,taper=.9,ticks=4,tick=3.),
 nose=dict(w=13.4,out=6.6,root=-17.4),mouth=dict(w=22.5,curve=2.2,wt=.95),jaw=dict(cheek=.975,mid=.89,low=.78,chin=.68,tip=.75),age=dict(brow=2,crow=3,naso=1.5,cheek=1.,hollow=.5),seed=50,hairfn=combed(ln=.105,rad=.0105,wave=.7,h=(.004,.011)))
P_['ironbound']=dict(shade=(.60,.48,.52),hair=(.30,.135,.06),beardc=(.34,.155,.07),beardhi=1.6,browc=(.24,.10,.045),
 eye=dict(ix=17.,iy=4.6,ox=54.,oy=-1.8,hu=5.0,tu=.55,su=.50,hl=4.6,tl=.5,sl=.55,r=7.2,py=1.),ball=dict(iris=(1.,.70,.30),white=(.95,.62,.34)),
 lid=dict(th=1.4,wing=.7,bag=1.),brow=dict(ix=4.6,ox=66,gap=4.4,th=11.,tilt=-12,drop=8,taper=1.,ticks=5,tick=4.4),socket=1.6,
 nose=dict(w=19.,out=7.,hump=1.4,root=-15.6),mouth=dict(w=23,droop=2.),jaw=dict(cheek=1.03,mid=1.03,low=.99,chin=.92,tip=.94,cw=1.5,out=7.),ridge=5.,age=dict(brow=2,furrow=1.5,cheek=1.4),beard='full',tash=dict(w=29,th=9,drop=12),seed=51,
 extra=lambda c,F,W,X,g:(F.fill([(16,-34),(60,-38),(88,-22),(96,-70),(66,-108),(24,-104),(10,-66)],BLK,curve=False),F.fill([(19,-38),(58,-42),(85,-27),(91,-70),(64,-104),(27,-100),(14,-66)],np.array((.27,.26,.29)),curve=False),[F.fill([(a+3.2*math.cos(t),b_+3.2*math.sin(t)) for t in np.linspace(0,6.283,9)],np.array((.56,.53,.52))) for a,b_ in ((27,-46),(56,-49),(80,-38),(84,-68),(62,-96),(32,-93),(22,-68))],F.line([(14,-60),(6,-48),(-3,-40),(-9,-24),(-17,-20)],[2.6,2.4,1.8,1.2,.2],RED)),
 hairfn=[crop(.0125,.014,.0082,zmin=-30,cap_=.004),lambda c:beard(c,gap=.0125,ln=.030,rad=.0088)])
def lips_(c_): return dict(col=c_,lowmul=(1.25,1.4,1.35))
P_['beaumont']=dict(shade=(.80,.68,.74),hair=(.42,.13,.065),browc=(.30,.10,.055),
 eye=dict(ix=14.,iy=5.4,ox=59.,oy=-4.4,hu=11.,tu=.58,su=.60,hl=6.2,tl=.60,sl=.62,r=9.,py=.6),ball=dict(iris=(.30,.50,.40),white=(.92,.90,.89)),
 lid=dict(th=1.0,wing=1.35,lash=3,fold=4.6),brow=dict(ix=9.6,ox=66,gap=10.5,th=3.8,tilt=-8,drop=7,taper=.9,ticks=0),
 nose=dict(w=10.4,out=5.,root=-18.,up=1.),mouth=dict(w=18.5,u=5.6,l=7.2,wt=.8,**lips_((.55,.075,.085))),jaw=dict(cheek=.955,mid=.85,low=.70,chin=.55,tip=.65),ridge=1.,seed=52,
 extra=lambda c,F,W,X,g:F.fill([(-34,66),(-32.6,64.6),(-31.2,66),(-32.6,67.4)],g['K']),
 hairfn=[combed(lambda q:(np.sign(q[0])*.25,.7,.75),ln=.075,rad=.0105,wave=.25),lambda c:ball((0,c.wrap.cy+.028,c.face.k['top']+.018),.050,.044,.034,n=54,ln=.020,rad=.0105,seed=4)])
def coll(c,F,W,X,g):
    U,L=g['U'],g['Lo']; m=lambda P:[(-a,b_) for a,b_ in P]
    F.fill(m([(9,-20),(68,-22),(82,4),(80,52),(56,76),(30,72),(13,32),(8,8)]),BLK,curve=False); r=np.random.default_rng(9)
    F.fill(m([(16,2),(35,-8),(58,-2),(36,9)]),RED,curve=False); F.fill(m([(33,-3),(39,-3),(38,4),(34,4)]),np.array((.98,.72,.30)),curve=False)
    for q in range(6): x=22+q*8.4; F.line(m([(x,14),(x+3,34),(x-1,58)]),[.4,3.,.4],RED)
    for q in np.linspace(0,1,7): x=20+42*q; F.fill(m([(x-2.8,70-16*q),(x+2.8,70-16*q),(x+.3,82-16*q)]),TEETH,curve=False)
    for P in ([(16,-44),(22,-32),(18,-22)],[(40,30),(46,40),(42,52)],[(50,-34),(44,-44),(48,-56)],[(28,38),(34,46),(30,56)]): F.line(P,[.3,1.3,.3],g['K'])
P_['collector']=dict(P_['beaumont'],extra=coll,seed=53,feel=1.2)
def mask(c,F,W,X,g):
    U,L=g['U'],g['Lo']; K_=np.array((.040,.034,.044)); top=[(0,-15),(20,-20),(46,-24),(66,-22)]; bot=[(66,4),(48,16),(28,17),(12,14),(5,20),(0,22)]
    F.two('fill',top+bot,K_,curve=False); W.fill([(58,-22),(84,-22),(108,-16),(108,-6),(84,2),(58,8)],K_,curve=False)
    # the eyes again, on top of it
    F.two('fill',[tuple(p+(0,-3.4)) for p in U]+[tuple(p+(0,3.4)) for p in L[::-1]],g['S'],curve=False); F.two('fill',[tuple(p+(0,-2.6)) for p in U]+[tuple(p+(0,1)) for p in U[::-1]],g['K'],curve=False)
P_['gent']=dict(shade=FAIR,hair=(.215,.150,.100),browc=(.19,.13,.09),beardc=(.23,.155,.10),beard='side',
 eye=dict(ix=16.5,iy=4.8,ox=55.,oy=.4,hu=6.4,tu=.48,su=.54,hl=5.2,tl=.5,sl=.58,r=7.4,py=1.),ball=dict(iris=(.34,.30,.22),white=PALEW),lid=dict(th=1.,wing=.5,bag=1.2),brow=dict(ix=7,ox=62,gap=6,th=0,ticks=0),
 nose=dict(w=15.4,out=7.,root=-16.6),mouth=dict(w=20,droop=.6),jaw=dict(cheek=1.03,mid=1.02,low=.95,chin=.80,tip=.84,cw=1.3),age=dict(brow=2,naso=1.,cheek=1.),extra=mask,seed=54,hairfn=[lank(.038,gap=.0115),stache(28,.036,y=(60,70))])
P_['lady']=dict(shade=(.80,.68,.74),hair=(.100,.072,.062),
 eye=dict(ix=15.,iy=5.,ox=57.,oy=-3.,hu=9.4,tu=.55,su=.60,hl=5.6,tl=.58,sl=.62,r=8.6,py=.8),ball=dict(iris=(.26,.20,.15),white=(.91,.89,.88)),lid=dict(th=1.,wing=1.1,lash=2),brow=dict(ix=7,ox=62,gap=6,th=0,ticks=0),
 nose=dict(w=10.8,out=4.6,root=-17.6),mouth=dict(w=17,u=4.2,l=5.8,droop=.8,wt=.8,**lips_((.50,.16,.17))),jaw=dict(cheek=.965,mid=.87,low=.73,chin=.58,tip=.67),ridge=.8,extra=mask,seed=55,
 hairfn=[combed(lambda q:(np.sign(q[0])*.55 if q[1]<0 else 0,.9,-.25),ln=.070,rad=.0100,wave=.2),lambda c:ball((0,c.wrap.cy+.085,c.face.k['top']-.030),.042,.034,.040,n=46,ln=.018,rad=.0100,seed=5)])
P_['steward']=dict(shade=FAIR,hair=(.185,.120,.075),browc=(.17,.11,.07),
 eye=dict(ix=16.,iy=5.4,ox=57.,oy=-3.4,hu=6.8,tu=.62,su=.58,hl=4.8,tl=.56,sl=.6,r=7.4,py=.8),ball=dict(iris=(.34,.42,.46),white=PALEW),lid=dict(th=1.05,wing=.9),brow=dict(ix=7.4,ox=65,gap=7.,th=6.4,tilt=-10,drop=7,taper=.7,ticks=2),
 nose=dict(w=12.4,out=7.4,side=1,root=-18.),mouth=dict(w=20.5,droop=1.2,wt=.95),jaw=dict(cheek=.97,mid=.91,low=.84,chin=.77,tip=.82,cw=1.2,out=6.),ridge=3.,age=dict(cheek=.8,furrow=.6),seed=56,hairfn=combed(lambda q:(.95,.55,-.1),ln=.062,rad=.0095,wave=.15))
def shep(c,F,W,X,g):
    U,L,ic,oc=g['U'],g['Lo'],g['ic'],g['oc']; r=np.random.default_rng(5); lz=g['lz']
    for s in (1,-1):
        F.fill([(s*a,b_) for a,b_ in [(ic[0]-7,ic[1]+3)]+[tuple(p+(0,-8)) for p in U]+[(oc[0]+5,oc[1]-5),(oc[0]+7.5,oc[1]+1),(oc[0]+4,oc[1]+7)]+[tuple(p+(0,9)) for p in L[::-1]]],BLK,curve=False)
        for q in range(4):
            x=s*(ic[0]+5+q*10);z=L[:,1].max()+7;P=[(x,z)]
            for j in range(5): x+=s*r.uniform(-3,3.5);z+=r.uniform(9,16);P.append((x,z))
            F.line(P,[3.8,3.,2.6,2.,1.2,.2],BLK); F.line([(a+.6*s,b_) for a,b_ in P],[1.6,1.3,1.1,.8,.5,.1],RED)
    F.fill([(-24,lz-6),(-10,lz-10),(10,lz-10),(24,lz-6),(26,lz+10),(18,lz+26),(0,lz+30),(-18,lz+26),(-26,lz+10)],BLK,curve=False)
    for x in np.linspace(-19,19,8): F.fill([(x-2.3,lz-9),(x+2.3,lz-9),(x+1.4,lz-2),(x-1.4,lz-2)],TEETH,curve=False); F.fill([(x*.8-1.9,lz+25),(x*.8+1.9,lz+25),(x*.8+1.2,lz+19),(x*.8-1.2,lz+19)],TEETH,curve=False)
P_['shepherd']=dict(P_['voss'],extra=shep,seed=57,feel=1.2,ball=dict(iris=(1.,.86,.52),white=(1.,.90,.62)),brow=dict(ix=7,ox=68,gap=9.,th=6.8,tilt=10,drop=16,taper=.9,ticks=5,tick=4.),F=dict(tuck=1),lid=dict(th=.95,wing=.25,up=0,bag=0.,heavy=1.8),age=dict(brow=2,naso=1.5,cheek=1.,hollow=.5))
P_['brother']=dict(shade=(.70,.60,.64),hair=(.235,.155,.090),browc=(.23,.15,.09),
 eye=dict(ix=14.5,iy=4.6,ox=56.,oy=1.4,hu=10.4,tu=.48,su=.56,hl=6.4,tl=.5,sl=.6,r=7.8,py=.4),ball=dict(iris=(.68,.72,.68),white=PALEW),lid=dict(th=.85,wing=.4,bag=1.6),brow=dict(ix=9,ox=60,gap=10.,th=4.8,tilt=4,drop=8,taper=.8,ticks=2,tick=2.4),
 nose=dict(w=14.,out=6.,up=.6,root=-17.),mouth=dict(w=23,curve=2.4,wt=.9),jaw=dict(cheek=.955,mid=.87,low=.78,chin=.68,tip=.74),age=dict(crow=2,naso=.8,hollow=.8),seed=58,hairfn=combed(lambda q:(q[0]*.006,-.55 if q[1]<10 else .4,-.55),ln=.055,rad=.0105,wave=.1,free=.15,steps=5))
P_['sister']=dict(shade=(.72,.62,.66),hair=(.40,.32,.22),browc=(.34,.26,.17),
 eye=dict(ix=14.5,iy=4.4,ox=56.,oy=.8,hu=11.4,tu=.48,su=.55,hl=6.8,tl=.5,sl=.6,r=8.2,py=.2),ball=dict(iris=(.68,.72,.68),white=PALEW),lid=dict(th=.8,wing=.5,lash=1,bag=1.4),brow=dict(ix=11,ox=60,gap=11.,th=3.2,tilt=5,drop=9,taper=.9,ticks=0),
 nose=dict(w=11.,out=5.6,root=-17.6),mouth=dict(w=20,u=1.8,l=3.,curve=2.,wt=.85,col=(.62,.34,.32)),jaw=dict(cheek=.945,mid=.84,low=.72,chin=.60,tip=.68),age=dict(naso=.7,hollow=.7),seed=59,hairfn=False)
P_['tablea']=dict(shade=FAIR,hair=(.56,.54,.52),browc=(.50,.48,.46),beardc=(.54,.52,.50),beard='side',
 eye=dict(ix=18.,iy=4.,ox=53.,oy=1.,hu=5.6,tu=.45,su=.52,hl=5.,tl=.5,sl=.56,r=6.8,py=1.),ball=dict(iris=(.40,.46,.48),white=OLDW),lid=dict(th=1.,wing=.4,bag=2.2,heavy=2.4),brow=dict(ix=7,ox=64,gap=6.4,th=8.,tilt=-6,drop=12,taper=1.,ticks=5,tick=4.),
 nose=dict(w=17.4,out=7.,root=-15.4),mouth=dict(w=21,droop=2.2),jaw=dict(cheek=1.06,mid=1.08,low=1.04,chin=.88,tip=.90,cw=1.5),age=dict(brow=3,furrow=.8,naso=1.6,cheek=1.,marion=1),seed=60,
 hairfn=[lambda c:lay(c,sp(c),lambda q:(q[0]*.004,.9,-.4),gap=.0125,ln=.048,h=(.004,.010),rad=.0098,steps=5,wave=.4,zmin=-60,flat=.4)])
P_['tableb']=dict(shade=FAIR,hair=(.072,.058,.055),beardc=(.085,.066,.060),
 eye=dict(ix=16.,iy=5.4,ox=57.5,oy=-3.8,hu=7.0,tu=.62,su=.60,hl=5.,tl=.56,sl=.62,r=7.8,py=.8),ball=dict(iris=(.24,.16,.09),white=PALEW),lid=dict(th=1.1,wing=1.),brow=dict(ix=6.6,ox=66,gap=6.8,th=7.8,tilt=-12,drop=7,taper=.7,ticks=3),
 nose=dict(w=12.4,out=8.4,hump=1.2,side=1),mouth=dict(w=20),jaw=dict(cheek=.96,mid=.88,low=.79,chin=.70,tip=.76),ridge=3.,age=dict(furrow=.8,cheek=1.),beard='goat',tash=dict(w=27,th=5,drop=3),seed=61,hairfn=combed(lambda q:(q[0]*.003,1.,.2 if q[1]<0 else -.5),ln=.085,rad=.0105,wave=.35))
def enf(c,F,W,X,g):
    U,L,ic,oc=g['U'],g['Lo'],g['ic'],g['oc']; r=np.random.default_rng(c.sp['seed']); IR=np.array((.30,.29,.32)); IR2=IR*.55
    for s in (1,-1):
        for q in range(3):
            x=s*(oc[0]+3+q*7);z=oc[1]-10-q*3;P=[(x,z)]
            for j in range(4): x+=s*r.uniform(-2,4);z-=r.uniform(8,15);P.append((x,z))
            F.line(P,[3.,2.6,2.,1.2,.1],BLK); F.line([(a+.6,b_) for a,b_ in P],[1.2,1.,.8,.5,.1],RED)
    # the plate: cheekbone to throat, riveted, with a grille to shout through
    F.fill([(-72,14),(-50,20),(-26,25),(-8,24),(0,21),(8,24),(26,25),(50,20),(72,14),(84,60),(70,110),(40,150),(-40,150),(-70,110),(-84,60)],BLK,curve=False); F.fill([(-70,18),(-50,24),(-26,29),(-9,28),(0,25),(9,28),(26,29),(50,24),(70,18),(82,60),(68,108),(38,146),(-38,146),(-68,108),(-82,60)],IR,curve=False); W.fill([(66,16),(92,2),(100,6),(104,40),(100,70),(104,100),(60,130)],IR,curve=False); W.line([(66,16),(92,2),(100,6)],[2.4]*3,BLK,sharp=True)
    F.line([(0,26),(.6,80),(0,140)],[1.8,1.8,1.8],IR2)
    for y in (70,78,86,94): F.line([(-17,y),(0,y+.8),(17,y)],[2.6,3.,2.6],BLK)
    for x,y in ((60,28),(28,36),(66,56),(60,84),(40,118)): F.two('fill',[(x+2.6*math.cos(t),y+2.6*math.sin(t)) for t in np.linspace(0,6.283,9)],IR*1.7)
    F.line([(26,46),(34,60),(29,72),(36,88)],[.4,2.2,1.8,.3],np.array((.40,.19,.10)))
P_['enforcer']=dict(shade=(.62,.52,.58),hair=(.10,.09,.09),
 eye=dict(ix=16.,iy=5.4,ox=56.,oy=-3.2,hu=5.0,tu=.60,su=.54,hl=4.4,tl=.52,sl=.56,r=6.8,py=.8),ball=dict(iris=(1.,.62,.26),white=(.92,.66,.38)),lid=dict(th=1.6,wing=1.),brow=dict(ix=4.8,ox=66,gap=4.8,th=9.,tilt=-15,drop=6,taper=.8,ticks=3),socket=1.5,
 nose=dict(w=13,out=6.),mouth=dict(w=21),jaw=dict(cheek=1.0,mid=1.0,low=.95,chin=.88,tip=.90),ridge=5.,extra=enf,seed=62,feel=.6,hairfn=False)
P_['enforcer_b']=dict(P_['enforcer'],tone=(.520,.415,.375),seed=63,eye=dict(ix=17.,iy=4.4,ox=54.,oy=.6,hu=6.4,tu=.48,su=.50,hl=4.8,tl=.5,sl=.55,r=6.6,py=.8),brow=dict(ix=5.,ox=66,gap=5.4,th=7.,tilt=-8,drop=9,taper=1.,ticks=5,tick=4.),browc=(.34,.31,.29),age=dict(brow=3,furrow=1.4),
 extra=lambda c,F,W,X,g:(enf(c,F,W,X,g),F.line([(-46,-40),(-38,-14),(-30,14),(-28,24)],[.4,3.4,2.8,.4],np.array((.62,.36,.33)))),**{'from':'enforcer'})
P_['enforcer_c']=dict(P_['enforcer'],tone=(.660,.540,.500),seed=64,eye=dict(ix=14.5,iy=6.,ox=55.,oy=-4.6,hu=7.4,tu=.62,su=.60,hl=4.,tl=.55,sl=.6,r=6.4,py=.6),brow=dict(ix=7,ox=62,gap=6.,th=4.6,tilt=-14,drop=5,taper=.8,ticks=0),**{'from':'enforcer'})
def hunt(c,F,W,X,g):
    U,L,ic,oc=g['U'],g['Lo'],g['ic'],g['oc']; lz=g['lz']
    for s in (1,-1):
        S_=lambda P:[(s*a,b_) for a,b_ in P]
        F.fill(S_([(ic[0]-7,ic[1]+2)]+[tuple(p+(0,-9)) for p in U]+[(oc[0]+10,oc[1])]+[tuple(p+(0,11)) for p in L[::-1]]),BLK,curve=False); F.line(S_([(ic[0]-2,ic[1]+1),(36,5),(oc[0]+5,oc[1]+1)]),[1.,4.,1.],RED)
        for q in np.linspace(.12,.9,5): x=ic[0]+(oc[0]-ic[0])*q; F.line(S_([(x-1.5,-7),(x+1.5,12)]),[.6,2.4,.6],RED)
        F.fill(S_([(0,lz-5),(16,lz-6),(34,lz-14),(56,lz-34),(50,lz-14),(36,lz+4),(16,lz+11),(0,lz+12)]),BLK,curve=False)
        for q in np.linspace(.06,1,7): x=2+44*q; z=lz-5-24*q**1.6; F.fill(S_([(x-2.7,z-1),(x+2.7,z-2),(x+.4,z+7)]),TEETH,curve=False); F.fill(S_([(x-2.2,z+13-3*q),(x+2.,z+12-3*q),(x,z+7)]),TEETH*.86,curve=False)
        F.fill(S_([(3,50),(7,46),(9,56),(4,60)]),BLK,curve=False)
P_['huntsman']=dict(shade=(.58,.52,.62),eye=dict(ix=16.,iy=4.,ox=54.,oy=0.,hu=2.4,hl=2.2,r=4.),ball=dict(iris=(.10,.04,.04),white=(.10,.05,.05)),lid=dict(th=.4,wing=.3,low=0),brow=dict(ix=6,ox=62,gap=6,th=0,ticks=0),socket=0,
 nose=dict(w=12,out=1.6,root=-17,hump=0),mouth=dict(w=21),jaw=dict(cheek=.90,mid=.78,low=.72,chin=.66,tip=.72),ridge=5.5,age=dict(hollow=1.4,brow=3,furrow=1.4),extra=hunt,seed=65,hairfn=False)
def crack(c,F,W,X,g):
    U,L,ic,oc=g['U'],g['Lo'],g['ic'],g['oc']; r=np.random.default_rng(c.sp['seed'])
    for s in (1,-1):
        F.fill([(s*a,b_) for a,b_ in [(ic[0]-6,ic[1]+2)]+[tuple(p+(0,-6.5)) for p in U]+[(oc[0]+8,oc[1]-1)]+[tuple(p+(0,7)) for p in L[::-1]]],np.array(g['S'])*np.array((.26,.20,.24)),curve=False)
        x,z=s*(oc[0]+r.uniform(-12,4)),L[:,1].max()+5;P=[(x,z)]
        for q in range(5): x+=s*r.uniform(-2,6);z+=r.uniform(8,15);P.append((x,z))
        F.line(P,[3.,3.2,2.8,2.2,1.5,.3],RED); F.line([P[2],(P[2][0]-s*8,P[2][1]+8),(P[2][0]-s*12,P[2][1]+19)],[2.2,1.6,.2],RED)
    x,z=r.uniform(-30,30),-74.;P=[(x,z)]
    for q in range(4): x+=r.uniform(-8,8);z+=r.uniform(8,13);P.append((x,z))
    F.line(P,[.3,2.4,2.4,1.8,.3],RED)
HOLE=dict(iris=(.98,.66,.20),white=(.74,.50,.30))
def hollow(**k):
    d=dict(shade=(.60,.56,.66),ball=HOLE,lid=dict(th=1.1,wing=.5,bag=1.6),socket=0,browc=(.10,.075,.070),extra=crack,feel=.9,lights=0); d.update(k); return d
P_['hollow_a']=hollow(eye=dict(ix=15.,iy=5.,ox=56.,oy=.6,hu=8.6,tu=.48,su=.54,hl=6.8,tl=.5,sl=.58,r=5.6,py=.6),brow=dict(ix=8,ox=60,gap=8.4,th=4.8,tilt=5,drop=8,taper=.7,ticks=2),nose=dict(w=14.4,out=5.,root=-18),mouth=dict(w=20,u=2.,l=4.,droop=2.,col=(.19,.120,.105)),jaw=dict(cheek=.92,mid=.80,low=.70,chin=.62,tip=.69),age=dict(hollow=1.4,naso=1.),seed=66,hairfn=crop(.015,.018,.0105,zmin=-10,cap_=.005,hvary=.5))
P_['hollow_a2']=hollow(tone=(.300,.245,.215),eye=dict(ix=17.,iy=4.,ox=54.,oy=2.6,hu=7.,tu=.44,su=.58,hl=6.,tl=.5,sl=.6,r=5.2,py=.8),brow=dict(ix=9,ox=62,gap=7.,th=7.,tilt=6,drop=12,taper=1.,ticks=5,tick=4.),browc=(.42,.39,.36),nose=dict(w=18.5,out=5.6,root=-16.),mouth=dict(w=22,u=1.6,l=3.6,droop=2.6,col=(.17,.105,.09)),jaw=dict(cheek=.95,mid=.86,low=.78,chin=.72,tip=.77),age=dict(hollow=1.3,brow=4,naso=1.6,crow=2),
 beard='jaw',beardc=(.40,.37,.35),beardhi=1.4,seed=67,hairfn=[crop(.0145,.013,.0095,zmin=16,cap_=.004,hvary=.4),lambda c:beard(c,gap=.0145,ln=.018,rad=.0080,z0=98)],hair=(.38,.36,.34),**{'from':'hollow'})
P_['hollow_a3']=hollow(tone=(.395,.330,.275),eye=dict(ix=14.5,iy=5.6,ox=57.,oy=-2.4,hu=10.4,tu=.56,su=.54,hl=7.2,tl=.55,sl=.58,r=5.8,py=.6),brow=dict(ix=7,ox=62,gap=8.,th=6.4,tilt=-2,drop=8,taper=.6,ticks=3),nose=dict(w=16.,out=3.6,up=1.),mouth=dict(w=21,u=4.,l=6.,droop=1.2,col=(.22,.13,.115)),jaw=dict(cheek=.90,mid=.77,low=.66,chin=.55,tip=.63),age=dict(hollow=1.5),seed=68,
 hairfn=lambda c:ropes(c,sp(c),lambda q:(q[0]*.012,(q[1]-6)*.010,.05),gap=.022,ln=.066,r0=.0068,steps=4,zmin=16,drop=1.2,ns=5,knots=5),**{'from':'hollow'})
P_['hollow_b']=hollow(eye=dict(ix=14.5,iy=5.,ox=58.,oy=-1.6,hu=10.,tu=.54,su=.56,hl=6.8,tl=.56,sl=.60,r=5.8,py=.6),lid=dict(th=1.,wing=.8,lash=1,bag=1.4),brow=dict(ix=9,ox=62,gap=9.4,th=3.8,tilt=4,drop=8,taper=.8,ticks=0),nose=dict(w=12.6,out=4.4,root=-17.4),mouth=dict(w=19,u=4.6,l=6.2,droop=1.6,col=(.20,.12,.108)),jaw=dict(cheek=.93,mid=.82,low=.69,chin=.56,tip=.64),age=dict(hollow=1.2),seed=69,
 hairfn=tall(.0195,.040,.0165,zmin=-40,cap_=.010,hvary=.4,hprof=None) if False else (lambda c:coil(c,sp(c),zmin=-40,hgap=.0190,hlen=.036,hrad=.0150,hside=4,hprof=[(0,.75),(.22,1.05),(.46,.94),(.74,.60),(1,.06)],cap=.010)))
P_['hollow_b2']=hollow(tone=(.285,.235,.205),eye=dict(ix=16.5,iy=4.2,ox=55.5,oy=1.8,hu=7.6,tu=.46,su=.56,hl=6.,tl=.5,sl=.6,r=5.4,py=.8),lid=dict(th=1.,wing=.5,bag=2.2),brow=dict(ix=11,ox=62,gap=8.6,th=4.4,tilt=6,drop=11,taper=.9,ticks=1),nose=dict(w=17.,out=4.6,root=-16.),mouth=dict(w=21,u=4.,l=6.,droop=2.4,col=(.16,.10,.088)),jaw=dict(cheek=.98,mid=.90,low=.79,chin=.67,tip=.74),age=dict(hollow=.9,naso=1.6,brow=2,marion=1),seed=70,
 hairfn=[lambda c:ropes(c,sp(c),lambda q:(q[0]*.004,1.,-.1),gap=.0185,ln=.090,r0=.0066,steps=5,zmin=-10,drop=.7,ns=5,knots=6,h=.003),lambda c:cap(c,sp(c),h=.004,tris=400)],**{'from':'hollow'})
P_['hollow_b3']=hollow(tone=(.420,.350,.300),eye=dict(ix=13.5,iy=6.,ox=57.,oy=.4,hu=12.4,tu=.50,su=.52,hl=7.6,tl=.54,sl=.56,r=6.2,py=.6),lid=dict(th=.95,wing=.7,lash=2,bag=1.),brow=dict(ix=10,ox=58,gap=9.6,th=3.6,tilt=7,drop=7,taper=.8,ticks=0),nose=dict(w=12.,out=2.6,root=-16.,up=2.),mouth=dict(w=17.5,u=4.,l=5.6,droop=1.4,col=(.24,.14,.125)),jaw=dict(cheek=.95,mid=.85,low=.72,chin=.57,tip=.66),age=dict(hollow=1.),seed=71,
 hairfn=[parted,lambda c:cap(c,sp(c),h=.004,tris=450),bobs([(0,96,34)],.040,56,.018,.0105)],**{'from':'hollow'})

def grim(c,F,W,X,g):
    crack(c,F,W,X,g); lz=g['lz']; F.fill([(-20,lz-2),(0,lz-3.4),(20,lz-2),(17,lz+7),(0,lz+9),(-17,lz+7)],BLK,curve=False)
    for x in np.linspace(-14,14,7): F.fill([(x-2.1,lz-2.4),(x+2.1,lz-2.4),(x+1.6,lz+3),(x-1.6,lz+3)],TEETH,curve=False)
P_['warden']=dict(shade=(.62,.52,.60),hair=(.15,.105,.080),browc=(.13,.09,.07),ball=dict(iris=(1.,.60,.14),white=(.78,.50,.34)),
 eye=dict(ix=16.,iy=5.6,ox=54.5,oy=-3.,hu=5.6,tu=.58,su=.52,hl=5.,tl=.52,sl=.56,r=6.4,py=1.),lid=dict(th=1.4,wing=.8,bag=1.4),brow=dict(ix=4.6,ox=67,gap=4.8,th=11.,tilt=-14,drop=8,taper=1.,ticks=4,tick=4.),socket=0,
 nose=dict(w=17.,out=6.6,hump=1.6,root=-15.4),mouth=dict(w=22,droop=2.),jaw=dict(cheek=1.02,mid=1.0,low=.95,chin=.88,tip=.90,cw=1.4),ridge=5.5,age=dict(furrow=1.4,brow=2,cheek=1.3),extra=grim,seed=72,**{'from':'warden2'},hairfn=combed(lambda q:(q[0]*.004,1.,-.2),ln=.05,rad=.0090))
# ================================================================= nobody shares a chin
def J_(n,*a,**k): P_[n]['jaw']=dict(zip(('cheek','mid','low','chin','tip','cw','out'),a)); P_[n].update(k)
J_('ruby',1.0,.95,.84,.70,.77,1.,4.4); J_('gabriel',.95,.88,.80,.73,.79,1.05,6.4); J_('ned',.96,.89,.83,.79,.84,1.2,5.); J_('phillis',1.03,1.0,.92,.82,.87,1.2,6.5)
J_('cato',.98,.90,.83,.77,.82,1.15,5.2); J_('scipio',.97,.91,.85,.80,.85,1.2,5.6); J_('nell',1.02,.98,.88,.75,.81,1.1,3.8); J_('candace',1.0,.95,.88,.80,.86,1.2,6.8); J_('sukey',1.05,1.06,.98,.83,.89,1.2,2.8)
J_('viney',.97,.88,.80,.74,.79,1.1,7.); J_('cyrus',.97,.89,.80,.71,.77,1.05,4.2); J_('tobias',.98,.93,.88,.83,.87,1.25,5.4); J_('amelia',.96,.89,.81,.75,.81,1.05,5.8); J_('theo',1.03,1.02,.94,.80,.86,1.2,3.2); J_('hester',.94,.86,.80,.75,.80,1.1,6.4); J_('esther',.93,.84,.78,.74,.80,1.1,6.4)
J_('overseer_c',.97,.89,.80,.70,.77,1.,3.); J_('crowe',.94,.84,.78,.74,.79,1.1,6.6); J_('ashcroft',.94,.85,.79,.74,.79,1.1,5.8); J_('eternal',.94,.85,.79,.74,.79,1.1,5.8); J_('voss',.95,.88,.83,.79,.84,1.2,5.4)
J_('beaumont',.965,.88,.79,.70,.76,.95,5.2); J_('collector',.94,.83,.74,.65,.72,.9,5.2); J_('lady',.98,.91,.82,.72,.79,1.,4.4); J_('brother',.96,.89,.83,.77,.82,1.1,5.); J_('sister',.955,.88,.81,.73,.79,1.,4.6)
J_('hollow_a',.93,.83,.76,.71,.77,1.1,5.); J_('hollow_a2',.95,.87,.82,.79,.83,1.25,5.4); J_('hollow_a3',.91,.80,.73,.67,.73,1.,4.6); J_('hollow_b',.94,.85,.77,.69,.75,1.,4.2); J_('hollow_b2',1.0,.94,.87,.78,.83,1.2,5.); J_('hollow_b3',.97,.90,.80,.71,.78,1.05,3.4)
P_['ruby']['nose']=dict(w=14.8,out=3.0,root=-16.4,up=1.6); P_['ruby']['tip']=.95
P_['amelia']['nose']=dict(w=12.4,out=6.6,root=-18.2); P_['amelia']['mouth']=dict(w=18.5,u=4.6,l=6.4,col=(.36,.145,.115),wt=.95,droop=.8); P_['amelia']['eye']=dict(ix=15.5,iy=4.6,ox=56.,oy=-.6,hu=8.4,tu=.50,su=.58,hl=5.8,tl=.56,sl=.62,r=8.6,py=.8)
P_['nell']['eye']=dict(P_['nell']['eye'],oy=1.8,hu=12.4); P_['nell']['tip']=.94
P_['viney']['tip']=1.03; P_['candace']['chz']=1.0; P_['phillis']['tip']=1.02
# ================================================================= people who used to borrow a face
def var(b,frm=None,drop=(),**k): d={a:v for a,v in P_[b].items() if a not in drop}; d.update(k); d['from']=frm or P_[b].get('from',b); return d
T=lambda b,m:tuple(np.array(b)*np.array(m))
IDA=(.345,.212,.150); SOL=(.300,.182,.130)
# with Ida: Pearl, who is young; Tempe, who is not; Ann, round and tired
P_['ida_b']=var('ida',drop=('age','extra_shape'),tone=T(IDA,1.28),tip=.94,eye=dict(ix=14.,iy=5.8,ox=58.,oy=-2.0,hu=13.,tu=.52,su=.55,hl=7.4,tl=.56,sl=.60,r=10.2,py=.8),ball=BR(.27,.135,.06),lid=dict(th=.88,wing=.95,lash=2,fold=4.2,low=.7),
 brow=dict(ix=9.6,ox=61,gap=9.4,th=4.4,tilt=-2,drop=8,taper=.7,ticks=0),nose=dict(w=13.8,out=2.8,root=-16.,up=1.6),mouth=dict(w=18.5,u=6.2,l=8.4,col=(.43,.170,.135),wt=.82,curve=.4),jaw=dict(cheek=1.02,mid=.98,low=.87,chin=.74,tip=.81,cw=1.05,out=3.6),ridge=.7,seed=81,hairfn=peek(front=True,ln=.013))
P_['ida_c']=var('ida',drop=('extra_shape',),tone=T(IDA,.74),hair=GREYH,browc=(.22,.20,.19),tip=1.04,mz=1.0,chz=1.01,eye=dict(ix=17.,iy=3.6,ox=55.,oy=2.2,hu=6.4,tu=.44,su=.58,hl=4.6,tl=.5,sl=.6,r=7.6,py=1.),ball=BR(.18,.10,.06,white=OLDW),lid=dict(th=.95,wing=.5,up=0,bag=2.2,heavy=2.8),
 brow=dict(ix=10,ox=63,gap=8.,th=5.6,tilt=4,drop=12,taper=.9,ticks=2,tick=2.4),nose=dict(w=17.,out=6.8,hump=1.,side=1,root=-17.6),mouth=dict(w=21.5,u=3.4,l=5.6,col=(.215,.100,.082),droop=1.8),jaw=dict(cheek=.93,mid=.84,low=.80,chin=.78,tip=.83,cw=1.15,out=6.6),age=dict(brow=3,crow=2,naso=1.5,hollow=1.,cheek=1.2,marion=1),extra_shape={'head/head-oval':.6,'head/head-scale-vert-incr':.3},seed=82,hairfn=peek(ln=.011))
P_['ida_d']=var('ida',drop=('age',),tone=T(IDA,1.06),tip=.955,eye=dict(ix=16.,iy=5.6,ox=59.,oy=-4.0,hu=7.4,tu=.62,su=.60,hl=5.4,tl=.56,sl=.62,r=8.4,py=.6),ball=BR(.23,.115,.05),lid=dict(th=1.05,wing=1.1,lash=1,fold=3.2,bag=.8),
 brow=dict(ix=8,ox=66,gap=7.8,th=7.,tilt=-7,drop=6,taper=.8,ticks=1),nose=dict(w=18.4,out=4.6,root=-16.4),mouth=dict(w=23.5,u=7.4,l=9.8,col=(.36,.140,.115),wt=.95,droop=.8),jaw=dict(cheek=1.06,mid=1.06,low=1.0,chin=.88,tip=.92,cw=1.35,out=4.6),extra_shape={'cheek/l-cheek-volume-incr':1.,'cheek/r-cheek-volume-incr':1.,'head/head-round':.8},seed=83,hairfn=peek())
# with Solomon: Wash, clean shaven; Henry, gray; and Little Henry
P_['solomon_b']=var('solomon',drop=('beard','tash','beardc','age','extra_shape'),tone=T(SOL,1.32),hair=(.080,.060,.052),tip=.95,eye=dict(ix=15.,iy=6.,ox=57.,oy=-2.2,hu=9.8,tu=.58,su=.56,hl=6.8,tl=.56,sl=.60,r=9.2,py=1.),ball=BR(.30,.15,.065),lid=dict(th=1.,wing=.9),
 brow=dict(ix=8.4,ox=62,gap=8.8,th=6.4,tilt=-3,drop=7,taper=.6,ticks=2,tick=2.6),nose=dict(w=16.2,out=3.6,root=-16.4,up=1.),mouth=dict(w=21.5,u=4.4,l=6.8,col=(.35,.155,.125),curve=.8),jaw=dict(cheek=1.0,mid=.95,low=.88,chin=.80,tip=.85,cw=1.15,out=4.6),stubble=.05,seed=84,hairfn=tall(.0155,.024,.0118,zmin=20,cap_=.007,hvary=.4))
P_['solomon_c']=var('solomon',drop=('extra_shape',),tone=T(SOL,.78),hair=(.42,.40,.38),browc=(.38,.36,.34),beardc=(.46,.44,.41),beardhi=1.4,beard='goat',tash=dict(w=26,th=8,drop=10),tip=1.02,eye=dict(ix=17.5,iy=3.8,ox=54.5,oy=2.2,hu=5.8,tu=.44,su=.56,hl=4.8,tl=.5,sl=.6,r=7.4,py=1.1),ball=BR(.18,.10,.06,white=OLDW),lid=dict(th=1.,wing=.5,up=0,bag=2.2,heavy=2.6),
 brow=dict(ix=7,ox=66,gap=6.8,th=8.6,tilt=2,drop=13,taper=1.,ticks=5,tick=4.),nose=dict(w=20.,out=6.6,hump=1.,root=-16.6),mouth=dict(w=22,l=5.6,droop=1.6),jaw=dict(cheek=.96,mid=.90,low=.85,chin=.82,tip=.86,cw=1.25,out=5.6),age=dict(brow=4,crow=3,naso=1.4,hollow=1.,cheek=1.2),seed=85,hairfn=[crop(.0135,.012,.0092,zmin=8,cap_=.004),lambda c:beard(c,s1=44,gap=.0125,ln=.022,rad=.0080)])
P_['solomon_d']=var('solomon',drop=('beard','tash','beardc','age','extra_shape'),tone=T(SOL,1.02),hair=(.070,.052,.046),tip=.94,mz=.975,eye=dict(ix=14.,iy=6.4,ox=57.,oy=.4,hu=12.4,tu=.50,su=.55,hl=7.8,tl=.55,sl=.58,r=10.4,py=1.2),ball=BR(.22,.105,.05),lid=dict(th=.92,wing=.7,fold=4.),
 brow=dict(ix=9.6,ox=58,gap=9.8,th=5.6,tilt=3,drop=8,taper=.7,ticks=2,tick=2.4),nose=dict(w=17.4,out=2.6,root=-15.6,up=2.),mouth=dict(w=19.5,u=5.2,l=7.4,col=(.32,.135,.108),wt=.85),jaw=dict(cheek=1.04,mid=1.03,low=.94,chin=.79,tip=.86,cw=1.15,out=3.4),ridge=.8,seed=86,hairfn=lambda c:ropes(c,sp(c),lambda q:(q[0]*.013,(q[1]-8)*.011,.25),gap=.0175,ln=.040,r0=.0070,steps=4,zmin=22,drop=.7,ns=5,knots=4))
# the stewards, the buyers and the congregation: each time somebody else
STW=(.770,.565,.460)
P_['steward_b']=var('steward',tone=T(STW,(1.03,.98,.95)),hair=(.52,.37,.20),browc=(.44,.31,.17),beardc=(.54,.38,.21),beard='side',tip=1.02,eye=dict(ix=16.5,iy=4.6,ox=54.5,oy=1.0,hu=7.4,tu=.48,su=.54,hl=5.4,tl=.5,sl=.58,r=7.6,py=1.),ball=dict(iris=(.40,.52,.58),white=PALEW),lid=dict(th=.95,wing=.5,bag=1.2),brow=dict(ix=9,ox=60,gap=8.,th=5.,tilt=2,drop=9,taper=.9,ticks=2),
 nose=dict(w=14.6,out=8.2,root=-17.),mouth=dict(w=19,droop=.4),jaw=dict(cheek=.95,mid=.88,low=.80,chin=.71,tip=.77,out=3.6),ridge=1.8,age=dict(naso=1.),seed=87,hairfn=[combed(lambda q:(-.7,.7,-.1),ln=.055,rad=.0092,wave=.5),stache(23,.022)])
P_['steward_c']=var('steward',tone=T(STW,(.90,.84,.80)),hair=(.085,.066,.060),browc=(.075,.055,.05),beardc=(.095,.072,.064),beard='full',tash=dict(w=26,th=7,drop=9),eye=dict(ix=16.5,iy=5.,ox=55.,oy=-1.,hu=5.8,tu=.52,su=.52,hl=5.,tl=.5,sl=.55,r=7.4,py=1.2),ball=dict(iris=(.24,.15,.08),white=PALEW),lid=dict(th=1.1,wing=.6,heavy=1.6),brow=dict(ix=5.4,ox=67,gap=5.8,th=9.4,tilt=-5,drop=9,taper=1.,ticks=4,tick=3.8),
 nose=dict(w=16.,out=7.8,hump=1.4,side=1),mouth=dict(w=22,droop=.8),jaw=dict(cheek=1.02,mid=1.0,low=.95,chin=.88,tip=.90,cw=1.35,out=5.),age=dict(furrow=1.,cheek=.8),seed=88,hairfn=combed(lambda q:(q[0]*.004,1.,-.2),ln=.060,rad=.0100,wave=.25))
P_['steward_d']=var('steward',tone=T(STW,(.98,.92,.92)),hair=(.56,.54,.52),browc=(.50,.48,.46),tip=1.0,eye=dict(ix=17.5,iy=4.,ox=54.,oy=2.,hu=5.2,tu=.44,su=.54,hl=4.6,tl=.5,sl=.58,r=7.,py=1.),ball=dict(iris=(.36,.42,.44),white=OLDW),lid=dict(th=1.,wing=.4,bag=2.4,heavy=2.8),brow=dict(ix=8,ox=65,gap=6.4,th=8.,tilt=3,drop=13,taper=1.,ticks=6,tick=4.4),
 nose=dict(w=17.6,out=7.4,root=-15.8),mouth=dict(w=21.5,droop=2.),jaw=dict(cheek=1.05,mid=1.08,low=1.04,chin=.86,tip=.90,cw=1.4,out=3.6),age=dict(brow=4,naso=1.8,crow=3,marion=1),seed=89,hairfn=combed(lambda q:(q[0]*.006,1.,-.5),ln=.050,rad=.0088,wave=.4))
G0=(.800,.590,.490)
P_['gent_b']=var('gent',drop=('beard',),tone=T(G0,(1.02,1.0,1.02)),hair=(.50,.48,.46),beardc=(.52,.50,.47),beard='chops',tip=1.02,eye=dict(ix=17.,iy=4.4,ox=54.,oy=1.8,hu=5.2,tu=.46,su=.54,hl=4.8,tl=.5,sl=.58,r=7.2,py=1.),ball=dict(iris=(.42,.48,.52),white=OLDW),lid=dict(th=1.,wing=.4,bag=2.2,heavy=2.),nose=dict(w=17.6,out=8.,root=-15.4),mouth=dict(w=21,droop=1.8),jaw=dict(cheek=1.06,mid=1.08,low=1.04,chin=.88,tip=.90,cw=1.5),age=dict(brow=3,naso=1.6,marion=1),seed=90,hairfn=[lank(.050,gap=.0115)])
P_['gent_c']=var('gent',drop=('beard',),tone=T(G0,(.94,.90,.88)),hair=(.080,.062,.056),beardc=(.09,.068,.06),beard='goat',tash=dict(w=26,th=5,drop=4),eye=dict(ix=15.5,iy=5.4,ox=57.5,oy=-3.8,hu=6.6,tu=.62,su=.60,hl=4.6,tl=.56,sl=.62,r=7.6,py=.8),ball=dict(iris=(.22,.15,.09),white=PALEW),lid=dict(th=1.1,wing=1.),nose=dict(w=12.2,out=8.,hump=1.,side=1),mouth=dict(w=19),jaw=dict(cheek=.94,mid=.86,low=.80,chin=.76,tip=.81,cw=1.1,out=5.8),age=dict(cheek=1.),seed=91,hairfn=[lank(.070,gap=.0120,wave=.5)])
P_['lady_b']=var('lady',hair=(.56,.40,.22),eye=dict(ix=16.,iy=4.4,ox=56.,oy=.6,hu=8.6,tu=.50,su=.56,hl=6.,tl=.52,sl=.60,r=8.4,py=.8),ball=dict(iris=(.38,.50,.46),white=(.91,.89,.88)),lid=dict(th=.9,wing=.6,lash=2,bag=1.),nose=dict(w=12.4,out=6.,up=1.6,root=-16.6),mouth=dict(w=15.5,u=3.4,l=5.,droop=1.4,wt=.8,**lips_((.56,.20,.20))),jaw=dict(cheek=1.04,mid=1.03,low=.94,chin=.78,tip=.84,cw=1.15,out=3.6),age=dict(naso=.8),seed=92)
BRO=(.800,.610,.500)
P_['brother_b']=var('brother',tone=T(BRO,(.93,.88,.85)),hair=(.095,.074,.066),browc=(.09,.07,.06),beardc=(.10,.078,.068),beard='jaw',eye=dict(ix=16.,iy=5.2,ox=55.,oy=-.8,hu=7.6,tu=.52,su=.54,hl=5.8,tl=.5,sl=.58,r=7.4,py=.6),brow=dict(ix=7,ox=64,gap=7.4,th=7.4,tilt=-1,drop=9,taper=.9,ticks=4,tick=3.4),nose=dict(w=16.,out=7.,hump=1.,root=-16.4),mouth=dict(w=24,curve=2.6),jaw=dict(cheek=1.0,mid=.97,low=.92,chin=.85,tip=.88,cw=1.3,out=4.8),age=dict(crow=1,naso=.6),seed=93)
P_['brother_c']=var('brother',tone=T(BRO,(1.,.95,.96)),hair=(.58,.56,.53),browc=(.52,.50,.47),eye=dict(ix=17.5,iy=3.8,ox=54.,oy=2.6,hu=6.8,tu=.44,su=.56,hl=5.,tl=.5,sl=.6,r=7.,py=.4),lid=dict(th=.9,wing=.4,bag=2.4,heavy=2.4),brow=dict(ix=9,ox=62,gap=9.,th=6.,tilt=5,drop=12,taper=1.,ticks=5,tick=3.8),nose=dict(w=17.4,out=7.4,root=-15.6),mouth=dict(w=22,curve=2.2),jaw=dict(cheek=.94,mid=.87,low=.83,chin=.80,tip=.84,cw=1.2,out=6.2),age=dict(brow=3,crow=3,naso=1.6,hollow=1.,marion=1),seed=94)
P_['brother_d']=var('brother',tone=T(BRO,(1.04,1.02,1.0)),hair=(.60,.42,.22),browc=(.52,.36,.19),eye=dict(ix=14.,iy=5.4,ox=56.,oy=.4,hu=11.6,tu=.50,su=.55,hl=7.,tl=.52,sl=.60,r=8.2,py=.4),brow=dict(ix=10,ox=58,gap=10.8,th=4.,tilt=3,drop=7,taper=.7,ticks=1),nose=dict(w=12.4,out=5.,up=2.,root=-16.8),mouth=dict(w=20.5,curve=2.2),jaw=dict(cheek=1.02,mid=1.0,low=.90,chin=.76,tip=.82,cw=1.1,out=3.2),age=dict(),seed=95)
SIS=(.830,.640,.545)
P_['sister_b']=var('sister',tone=T(SIS,(.93,.88,.86)),hair=(.10,.075,.066),browc=(.095,.07,.06),eye=dict(ix=15.5,iy=5.,ox=57.,oy=-2.,hu=8.8,tu=.56,su=.58,hl=6.,tl=.54,sl=.60,r=8.,py=.4),brow=dict(ix=8.6,ox=63,gap=8.6,th=5.4,tilt=-3,drop=8,taper=.8,ticks=0),nose=dict(w=13.4,out=6.8,hump=.8,root=-17.4),mouth=dict(w=22,u=2.6,l=4.2,curve=2.2,wt=.9,col=(.58,.28,.26)),jaw=dict(cheek=1.0,mid=.96,low=.90,chin=.82,tip=.86,cw=1.2,out=5.),age=dict(naso=.4),seed=96)
P_['sister_c']=var('sister',tone=T(SIS,(1.,.94,.95)),hair=(.60,.58,.56),browc=(.54,.52,.50),eye=dict(ix=17.,iy=3.6,ox=54.,oy=2.4,hu=7.,tu=.44,su=.56,hl=5.2,tl=.5,sl=.6,r=7.2,py=.4),lid=dict(th=.85,wing=.4,bag=2.4,heavy=2.6),brow=dict(ix=12,ox=60,gap=9.6,th=3.2,tilt=6,drop=12,taper=.9,ticks=0),nose=dict(w=14.6,out=7.,root=-16.),mouth=dict(w=20,u=1.4,l=2.6,curve=2.,wt=.9,col=(.58,.34,.32)),jaw=dict(cheek=.95,mid=.89,low=.85,chin=.79,tip=.83,cw=1.1,out=6.),age=dict(brow=3,crow=3,naso=1.6,hollow=.8,marion=1),seed=97)
P_['sister_d']=var('sister',tone=T(SIS,(1.05,1.03,1.02)),hair=(.52,.26,.12),browc=(.46,.24,.12),eye=dict(ix=14.,iy=5.4,ox=57.,oy=.2,hu=12.6,tu=.52,su=.55,hl=7.4,tl=.54,sl=.60,r=8.8,py=.2),brow=dict(ix=10,ox=60,gap=10.6,th=4.,tilt=1,drop=8,taper=.8,ticks=0),nose=dict(w=11.6,out=3.8,up=2.2,root=-16.4),mouth=dict(w=18,u=3.4,l=4.8,curve=2.,wt=.8,col=(.62,.28,.26)),jaw=dict(cheek=1.04,mid=1.03,low=.93,chin=.77,tip=.83,cw=1.1,out=3.),age=dict(),seed=98,
 extra=lambda c,F,W,X,g:[F.fill([(x-1.0,y),(x,y-1.0),(x+1.0,y),(x,y+1.0)],g['D']) for x,y in ((-34,24),(-27,28),(-39,31),(-21,23),(-31,34),(14,25),(22,29),(29,24),(34,31),(40,26),(26,35),(5,28))])
for n_ in ('enforcer_b','enforcer_c'): P_[n_]['jaw']=dict(P_['enforcer'].get('jaw',{}))
P_['enforcer_b']['jaw'].update(cheek=.96,mid=.90,low=.86,chin=.84,tip=.87); P_['enforcer_c']['jaw'].update(cheek=1.04,mid=1.03,low=1.0,chin=.94,tip=.94)
J_('whitmore',.98,.93,.86,.78,.83,1.1,4.8,age=dict(crow=2,naso=.9)); J_('voss',.96,.90,.86,.83,.87,1.3,5.4)
P_['warden'].update(beard='full',tash=dict(w=28,th=8.5,drop=10),beardc=(.135,.098,.080))
from jawlines import JAWS
assert not set(P_)^set(JAWS),set(P_)^set(JAWS)
for n_,v_ in JAWS.items(): P_[n_]['jawline']=v_
for n_,o_ in dict(june=6.2,sukey=6.2,theo=6.2,samuel=5.8,dinah=5.6).items(): P_[n_]['jaw']=dict(P_[n_].get('jaw',{}),out=o_)
for n_ in ('eternal','ironbound'): P_[n_]['F']=dict(P_[n_].get('F',{}),tuck=1)
