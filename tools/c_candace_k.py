"""Candace. Forty-four, six foot, midwife. Every child on the place for twenty years had her hands on it first."""
import ink2; from ink2 import *; from c_dinah_k import folds,wraplines,panel,apl
import c_dovie_k as V0
HAIR=(.120,.105,.100)
SHAPE=dict(race={'african':1},gender='female',age=.50,muscle=.60,weight=.40,height=.70,prop=.85,extra={'head/head-oval':.7,'head/head-scale-vert-incr':.6,'nose/nose-scale-vert-incr':.4,'nose/nose-width3-incr':.2,'mouth/mouth-scale-horiz-incr':.3,'mouth/mouth-lowerlip-volume-incr':.5,'cheek/l-cheek-bones-incr':.5,'cheek/r-cheek-bones-incr':.5,'chin/chin-prominent-incr':.5,'neck/neck-scale-vert-incr':.6})
WARP=dict(head=1.02,eye=(1.12,1.04),jaw=.96,chin=.05,nose=.98,gaunt=.05,brow=.02,hands=1.16)
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1): p.line([(s*(o[0]+1),o[1]-2.4),(s*(o[0]+8),o[1]-6)],[2.6,.2],B); p.line([(s*(ic[0]+2),ic[1]+9),(s*(ic[0]+16),ic[1]+15)],[.2,1.6],B); p.line([(s*(lx+7),lz-11),(s*(lx+12),lz+2)],[.2,1.7],B)
    p.fill([(-9+2.4*math.cos(t),lz-24+2.4*math.sin(t)) for t in np.linspace(0,6.283,9)],(.08,.05,.05),1)
st=dict(tone=(.150,.088,.068),hair=HAIR,lip=(.360,.180,.145),liph=(8.0,11.0),nosew=18.5,browt=6.6,browtilt=.4,browgap=12.0,line=1.25,frown=0,cheek=1.4,naso=1,sad=.4,mus=0,beard=0,fade=0,extra=ex,hairpoly=V0.hp)
cfg=dict(V0.cfg); cfg.update(name='candace',shape=SHAPE,warp=warp(**WARP),seed=44,eyetex='candace_eye.webp'); V0.cfg=cfg
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.260,.350,.330),3,.10,(.18,.14,.11),hem=fl+.24)
    if m=='apron': return flat(P,(.640,.590,.500),4,.10,(.33,.24,.17),hem=fl+.50)
    if m=='wrap': return flat(P,(.560,.250,.110),6,.0)
    if m=='scarf': return flat(P,(.700,.560,.250),5,.08)
    return flat(P,(.150,.105,.085),2,.15)
if __name__=='__main__':
    c=V0.dress_(); ink.eye_tex(ink.INKOUT+'/candace_eye.webp',iris=(.14,.085,.050),white=(.92,.88,.82),ri=.106); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
