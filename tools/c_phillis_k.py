"""Phillis. Nobody ever wrote down how old she is. Small, round-faced, and every line on her went up at the ends."""
import ink2; from ink2 import *; from c_dinah_k import folds,wraplines,panel,apl
import c_viney_k as V0
HAIR=(.62,.60,.58)
SHAPE=dict(race={'african':1},gender='female',age=.97,muscle=.34,weight=.52,height=-.12,prop=.5,extra={'head/head-round':.8,'head/head-scale-vert-decr':.4,'nose/nose-width3-incr':.5,'nose/nose-scale-vert-decr':.3,'cheek/l-cheek-volume-incr':.6,'cheek/r-cheek-volume-incr':.6,'chin/chin-prominent-incr':.5,'chin/chin-height-decr':.4,'mouth/mouth-scale-horiz-incr':.4,'mouth/mouth-angles-up':.5,'mouth/mouth-upperlip-volume-decr':.5})
WARP=dict(head=1.09,eye=(1.10,.94),jaw=1.02,chin=.0,nose=1.02,gaunt=.0,brow=.01,hands=1.14)
def hp(k): return [(0,-50),(40,-48),(62,-38),(84,-26),(100,-22),(140,-18),(175,-6),(215,14),(262,24),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        for q in range(4): p.line([(s*(o[0]+3),o[1]-3+q*3),(s*(o[0]+16-q),o[1]-10+q*7)],[1.7,.1],B)
        p.line([(s*(ic[0]+1),ic[1]+8),(s*(ic[0]+12),ic[1]+15),(s*(ic[0]+24),ic[1]+13)],[.2,2.1,.1],B); p.line([(s*(ic[0]+4),ic[1]+15),(s*(ic[0]+16),ic[1]+21),(s*(ic[0]+26),ic[1]+17)],[.1,1.4,.1],B)
        p.line([(s*(lx+4),lz-16),(s*(lx+15),lz-6),(s*(lx+17),lz+10)],[.2,2.4,.1],B); p.line([(s*(lx+16),lz-20),(s*(lx+27),lz-4),(s*(lx+24),lz+14)],[.1,1.5,.1],B)
    for q in (-12,-6,0,6,12): p.line([(q,lz-13),(q*.9,lz-8)],[.1,1.1],B)
    for q in (0,7,14): p.line([(-28+q*.5,g['by']-13-q),(-9,g['by']-17-q),(9,g['by']-16-q),(28-q*.5,g['by']-13-q)],[.1,1.6,1.5,.1],B)
st=dict(tone=(.235,.140,.100),hair=HAIR,lip=(.330,.170,.140),liph=(3.8,5.4),nosew=20.0,browt=4.6,browtilt=1.5,browgap=13.0,line=1.35,frown=0,cheek=3.2,naso=1,sad=.4,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(V0.cfg); cfg.update(name='phillis',shape=SHAPE,warp=warp(**WARP),seed=88,eyetex='phillis_eye.webp'); V0.cfg=cfg
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.300,.225,.330),3,.10,(.18,.14,.11),hem=fl+.24)
    if m=='apron': return flat(P,(.760,.730,.660),4,.08,(.33,.24,.17),hem=fl+.40)
    if m=='wrap': return flat(P,(.860,.840,.790),6,.0)
    if m=='scarf': return flat(P,(.260,.330,.300),5,.08)
    return flat(P,(.150,.105,.085),2,.15)
if __name__=='__main__':
    c=V0.dress_(); ink.eye_tex(ink.INKOUT+'/phillis_eye.webp',iris=(.17,.12,.085),white=(.88,.83,.76),ri=.104); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
