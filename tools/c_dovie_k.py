"""Dovie. Forty, breaks ore. Broad face, wide-set eyes, a burn on her chin, and shoulders on her like a gate."""
import ink2; from ink2 import *; from c_dinah_k import folds,wraplines,panel,apl
HAIR=(.080,.056,.045)
SHAPE=dict(race={'african':1},gender='female',age=.55,muscle=.78,weight=.52,height=.12,prop=.7,extra={'head/head-round':.6,'head/head-scale-vert-decr':.4,'head/head-scale-horiz-incr':.4,'nose/nose-scale-vert-decr':.4,'nose/nose-width3-incr':.6,'nose/nose-curve-concave':.4,'cheek/l-cheek-volume-incr':.6,'cheek/r-cheek-volume-incr':.6,'chin/chin-width-incr':.5,'chin/chin-height-decr':.4,'mouth/mouth-scale-horiz-incr':.4,'eyes/l-eye-trans-out':.5,'eyes/r-eye-trans-out':.5})
WARP=dict(head=1.07,eye=(1.20,1.14),jaw=1.08,chin=.0,nose=1.02,gaunt=.0,brow=.03,hands=1.20)
def hp(k): return [(0,-64),(40,-62),(62,-48),(84,-34),(100,-28),(140,-22),(175,-6),(215,14),(262,24),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1): p.line([(s*(o[0]+1),o[1]-2.6),(s*(o[0]+7),o[1]-5.0)],[2.6,.2],B); p.line([(s*(ic[0]+3),ic[1]+10),(s*(ic[0]+16),ic[1]+15)],[.2,1.7],B)
    p.fill([(4,lz+20),(18,lz+17),(27,lz+24),(20,lz+34),(8,lz+32)],(.46,.275,.215),1)
st=dict(tone=(.190,.110,.082),hair=HAIR,lip=(.385,.195,.155),liph=(8.2,10.8),nosew=22.0,browt=7.4,browtilt=1.0,browgap=12.0,line=1.3,frown=1,cheek=2.2,naso=1,sad=.8,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='dovie',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=73,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.10,extrafolds2=lambda c:wraplines()(c)+apl(c),softn=softnormals(dict(dress=.05,apron=.05,wrap=.03,scarf=.02)),uvw=dict(dress=1.,apron=1.,wrap=1.2,boot=.4,scarf=.9),eyetex='dovie_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.78,infl=.013,tris=1700,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); k=skirt(c,bottom=.10,tris=2000,flare=1.16); clean(k,6,.5); c.skirt=k; boots(c,top=.10,tris=600,infl=.010)
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.20)&(c.P[:,2]<zw+.1)); panel(c); band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.04,off=.0,thick=.004,mat='apron',tris=300,Rmax=.4)
    band(c,'scarf',s,np.array(H['neck'])+np.array([0,-.010,.012]),(0,-.42,1),.075,off=.004,thick=.012,mat='scarf',tris=480,rows=5,jit=.006,Rmax=.22)
    wrap_cloth(c,'wrap',knot='front',seed=9); c.cfg['_surf']=join_tmp([p[0] for p in c.parts]); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.400,.250,.200),3,.10,(.18,.14,.11),hem=fl+.24)
    if m=='apron': return flat(P,(.430,.380,.310),4,.10,(.33,.24,.17),hem=fl+.50)
    if m=='wrap': return flat(P,(.180,.270,.420),6,.0)
    if m=='scarf': return flat(P,(.620,.560,.430),5,.08)
    return flat(P,(.150,.105,.085),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/dovie_eye.webp',iris=(.16,.095,.055),white=(.89,.84,.77),ri=.106); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
