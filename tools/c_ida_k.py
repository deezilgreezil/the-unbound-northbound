"""Ida. Forty, a laundress, out of Holly Springs. They gave her a grey shift and a tin tag; she kept her own head cloth."""
import ink2; from ink2 import *; from c_dinah_k import folds,wraplines
import c_dinah_k as D
HAIR=(.080,.056,.046)
SHAPE=dict(race={'african':1},gender='female',age=.38,muscle=.55,weight=.62,height=.04,prop=.75,extra={'cheek/l-cheek-bones-incr':.3,'cheek/r-cheek-bones-incr':.3,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.3})
WARP=dict(head=1.08,eye=(1.24,1.30),jaw=1.0,chin=.04,nose=.98,gaunt=.03,hands=1.12)
def ex(p,g):
    o=g['oc']; ic=g['ic']
    for s in (1,-1): p.line([(s*(o[0]+2),o[1]-2.2),(s*(o[0]+7),o[1]-4.6)],[2.4,.2],g['B']); p.line([(s*(ic[0]+1),ic[1]+8),(s*(ic[0]+12),ic[1]+14)],[.2,1.6],g['B']); p.line([(s*(g['lipx']+11),g['lz']-9),(s*(g['lipx']+15),g['lz']+3)],[.2,1.6],g['B'])
st=dict(tone=(.345,.212,.150),hair=HAIR,lip=(.45,.215,.175),liph=(7.6,10.0),nosew=17.5,browt=8.4,browtilt=1.6,browgap=9.6,line=1.35,frown=0,cheek=1.5,naso=0,sad=1.6,mus=0,beard=0,fade=0,extra=ex,hairpoly=D.hp)
cfg=dict(name='ida',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=41,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.24,extrafolds2=lambda c:wraplines()(c),softn=softnormals(dict(dress=.05,wrap=.03)),uvw=dict(dress=1.,wrap=1.1,tin=.3,cord=.3),eyetex='ida_eye.webp')
def tag(c):
    H=c.HB; s=c.parts[0][0]; h=bvh(s).ray_cast(Vector((.045,-1,H['spine.003'][2]+.05)),Vector((0,1,0)),2)[0]
    add(c,box('tag',(.048,.006,.060),(h.x,h.y-.008,h.z),.004,seg=1),40,'tin'); cfg.setdefault('rigid',{})['tag']='spine.003'
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.40,infl=.014,tris=1500,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); k=skirt(c,bottom=.24,tris=1700,flare=1.14); clean(k,6,.5); ragged(c,k,fl+.34,.08,7); ragged_sleeve(c,s,.30,.10,5)
    body_cover(c,(Wg('hips','thigh.L','thigh.R')>.5)&(c.P[:,2]>fl+.38)&(c.P[:,2]<zw+.1)); tag(c); wrap_cloth(c,'wrap',knot='back' if False else 'front',seed=4); c.cfg['_surf']=join_tmp([p[0] for p in c.parts]); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.560,.550,.530),3,.12,(.28,.21,.16),hem=fl+.42)
    if m=='wrap': return flat(P,(.560,.190,.150),6,.0)
    if m=='tin': return flat(P,(.62,.62,.64),3,.2)
    return flat(P,(.3,.25,.2),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/ida_eye.webp',iris=(.15,.085,.050),white=(.90,.86,.80),ri=.114); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
