"""Theo Tully, eight. Has a tooth out, and a waistcoat that was his brother's."""
import ink2; from ink2 import *; import c_samuel_k as S0
HAIR=(.070,.050,.042)
LR=S0.LR
SHAPE=dict(race={'african':1},age=-1.0,muscle=.30,weight=.62,height=-.46,prop=.5,extra={**LR('cheek/%s-cheek-volume-incr',.9),'head/head-square':.5,'head/head-age-decr':.7,'nose/nose-width3-incr':.6,'chin/chin-width-incr':.3,'mouth/mouth-scale-horiz-incr':.6,'mouth/mouth-angles-up':.5,'measure/measure-shoulder-dist-decr':.65,'torso/torso-vshape-decr':.6,'measure/measure-neck-circ-decr':.35,'measure/measure-upperarm-circ-decr':.3})
WARP=dict(head=1.17,eye=(1.26,1.34),jaw=1.06,chin=.0,nose=.94,gaunt=-.04,brow=.0,hands=1.04,mouth=1.0)
def hp(k): return [(0,-48),(34,-50),(54,-52),(62,-44),(68,-34),(86,-30),(104,-28),(130,-28),(175,-12),(215,8),(258,18),(262,18),(262,-164),(0,-164)]
def ex(p,g):
    lz=g['lz']; p.fill([(4,lz-1.6),(9,lz-1.8),(9,lz+1.6),(4,lz+1.8)],(.10,.04,.04),1)
st=dict(tone=(.250,.148,.102),hair=HAIR,lip=(.420,.205,.165),liph=(6.0,8.2),nosew=15.0,browt=5.2,browtilt=-1.0,browgap=14,line=1.0,frown=0,cheek=0,naso=0,sad=0,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(S0.cfg); cfg.update(name='theo',shape=SHAPE,warp=S0.kid(warp(**WARP)),seed=18,uvw=dict(linen=1.2,trouser=1.,hair=.7,vest=1.,boot=.5),eyetex='theo_eye.webp',softn=softnormals(dict(linen=.05,trouser=.05,vest=.04)))
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB
    s=clean(shirt(c,cut=.88,infl=.014,tris=1400,tuck=True,low=.06),12,.5,c); t=clean(trousers(c,ank=.05,tris=1200),8,.5,c); boots(c,top=.09,tris=700); v=shell_torso(c,'vest',-2,.018,'vest',800,low=.05,front_open=(.0,.050,H['spine.003'][2]+.08)); clean(v,5,.5)
    c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.10)&(c.P[:,2]<zw+.10)); cfg['_surf']=join_tmp([s,t,v]); crop2(c,hp,h=.016,side=.008,clump=.0055,gap=.14,edge=10.); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.800,.760,.660),5,.08)
    if m=='vest': return flat(P,(.470,.330,.170),5,.08)
    if m=='boot': return flat(P,(.170,.115,.085),2,.15)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.6,1.5),curl=140)
    return flat(P,(.250,.265,.300),6,.12,(.24,.18,.12),hem=fl+.16)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/theo_eye.webp',iris=(.14,.075,.045),white=(.94,.91,.86),ri=.126); Z=min(1024,int(os.environ.get('TEX','2048'))); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=Z)
