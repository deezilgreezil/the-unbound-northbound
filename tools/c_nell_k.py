"""Nell. Nineteen. Freckled, narrow-eyed, wears her hair out because nobody can stop her now."""
import ink2; from ink2 import *; from c_dinah_k import folds
HAIR=(.150,.080,.050)
SHAPE=dict(race={'african':.75,'caucasian':.25},gender='female',age=.02,muscle=.46,weight=.26,height=.22,prop=.85,extra={'head/head-diamond':.6,'nose/nose-scale-vert-decr':.3,'nose/nose-curve-concave':.5,'cheek/l-cheek-bones-incr':.6,'cheek/r-cheek-bones-incr':.6,'chin/chin-width-decr':.5,'eyes/l-eye-height2-decr':.4,'eyes/r-eye-height2-decr':.4,'mouth/mouth-upperlip-volume-incr':.3})
WARP=dict(head=1.07,eye=(1.24,1.04),jaw=.88,chin=.03,nose=.90,gaunt=.03,brow=.0,hands=1.08)
def hp(k): return [(0,-70),(30,-74),(52,-62),(66,-44),(74,-20),(80,2),(84,14),(90,-4),(102,-12),(116,8),(130,30),(162,44),(212,52),(262,56),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; rng=np.random.RandomState(4)
    for s in (1,-1): p.line([(s*(o[0]+1),o[1]-2),(s*(o[0]+9),o[1]-7)],[3.0,.2],B)
    for i in range(34): x=rng.uniform(-46,46); y=rng.uniform(10,36)-abs(x)*.10; r=rng.uniform(.7,1.3); p.fill([(x+r*math.cos(t),y+r*math.sin(t)) for t in np.linspace(0,6.283,7)],np.array(g['S'])*np.array((.60,.52,.50)),.8)
st=dict(tone=(.510,.335,.235),hair=HAIR,lip=(.560,.280,.225),liph=(6.8,8.8),nosew=14.0,browt=5.6,browtilt=-2.0,browgap=11.0,line=1.15,frown=0,cheek=0,naso=0,sad=.2,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='nell',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=19,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.16,extrafolds2=lambda c:[],softn=softnormals(dict(dress=.05,hair=.03)),uvw=dict(dress=1.,sash=1.1,hair=1.1),eyetex='nell_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.52,infl=.013,tris=1500,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); k=skirt(c,bottom=.16,tris=1800,flare=1.20); clean(k,6,.5); ragged_sleeve(c,s,.40,.06,5)
    band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.040,off=.0,thick=.005,mat='sash',tris=280,Rmax=.4)
    body_cover(c,(Wg('hips','thigh.L','thigh.R')>.5)&(c.P[:,2]>fl+.30)&(c.P[:,2]<zw+.1)); crop2(c,hp,h=.052,side=.046,clump=.0065,gap=.12,edge=12.); c.cfg['_surf']=join_tmp([p[0] for p in c.parts if p[2]!='hair']); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.640,.560,.330),3,.10,(.28,.21,.14),hem=fl+.30)
    if m=='sash': return flat(P,(.330,.170,.160),4,.05)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.5,1.4),curl=110)
    return flat(P,(.3,.25,.2),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/nell_eye.webp',iris=(.34,.22,.10),white=(.95,.92,.87),ri=.110); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
