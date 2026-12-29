"""Isaiah at eight. All ears and elbows, head cropped close for the heat, watching his father's hands."""
import ink2; from ink2 import *; import c_samuel_k as S0
HAIR=(.070,.052,.044)
LR=S0.LR
SHAPE=dict(race={'african':1},age=-1.0,muscle=.34,weight=.18,height=-.10,prop=.5,extra={**LR('ears/%s-ear-scale-incr',.9),**LR('ears/%s-ear-wing-incr',.6),**LR('cheek/%s-cheek-bones-incr',.5),'head/head-oval':.6,'head/head-age-decr':.5,'forehead/forehead-scale-vert-incr':.3,'nose/nose-width3-incr':.3,'chin/chin-width-decr':.5,'chin/chin-height-incr':.25,'mouth/mouth-scale-horiz-incr':.4,'measure/measure-shoulder-dist-decr':.6,'torso/torso-scale-horiz-decr':.55,'measure/measure-neck-circ-decr':.7,'measure/measure-upperarm-circ-decr':.6})
WARP=dict(head=1.13,eye=(1.24,1.36),jaw=.94,chin=.04,nose=.92,gaunt=.03,brow=.01,hands=1.12,mouth=1.02)
def hp(k): return [(0,-70),(34,-70),(56,-66),(68,-56),(80,-44),(98,-38),(130,-36),(175,-20),(215,4),(258,16),(262,16),(262,-300),(0,-300)]
def ex(p,g):
    B=g['B']; p.line([(-10,g['by']-9),(0,g['by']-11),(10,g['by']-9)],[.1,1.2,.1],B)
st=dict(tone=(.395,.238,.160),hair=HAIR,lip=(.47,.235,.185),liph=(6.4,8.2),nosew=14.0,browt=6.0,browtilt=3.2,browgap=11,line=1.0,frown=0,cheek=1,naso=0,sad=0,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='young',shape=SHAPE,warp=S0.kid(warp(**WARP)),out=ink.INKOUT,seed=19,nobake=1,tipk=.50,ink=paintfolds(),folds2=folds2,softn=softnormals(),uvw=dict(linen=1.2,trouser=1.,hair=.7,brace=.6),eyetex='young_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB
    # a tow shirt to the knee, and nothing else. It was the one a year they gave to children
    s=clean(shirt(c,cut=.62,infl=.022,tris=1700,tuck=False,low=.30,open_front=(.010,H['spine.003'][2]+.17)),14,.5,c); t=clean(trousers(c,ank=.24,tris=1000),8,.5,c); ragged_sleeve(c,s,.04,.04,9); c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.10)&(c.P[:,2]<zw+.10))
    cfg['_surf']=join_tmp([s,t]); crop2(c,hp,h=.006,side=.003,clump=.004,gap=.12,edge=10.); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.560,.505,.420),5,.12,(.34,.27,.20),hem=fl+.42)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.5,1.4,1.4),curl=140)
    return flat(P,(.400,.350,.290),6,.12,(.22,.16,.12),hem=fl+.24)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/young_eye.webp',iris=(.17,.092,.052),white=(.94,.90,.84),ri=.126); Z=min(1024,int(os.environ.get('TEX','2048'))); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=Z)
