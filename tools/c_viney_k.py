"""Viney. Sixty, cooks for a hundred and six. Long-boned, long-faced, and nobody at Harrow Furnace has ever seen her hurry."""
import ink2; from ink2 import *; from c_dinah_k import folds,wraplines,panel,apl
HAIR=(.30,.28,.27)
SHAPE=dict(race={'african':1},gender='female',age=.80,muscle=.46,weight=.16,height=.46,prop=.8,extra={'head/head-rectangular':.6,'head/head-scale-vert-incr':.5,'head/head-scale-horiz-decr':.5,'nose/nose-scale-vert-incr':.5,'nose/nose-hump-incr':.4,'nose/nose-width3-decr':.3,'cheek/l-cheek-bones-incr':.9,'cheek/r-cheek-bones-incr':.9,'cheek/l-cheek-inner-decr':.6,'cheek/r-cheek-inner-decr':.6,'chin/chin-height-incr':.6,'chin/chin-width-decr':.3,'mouth/mouth-angles-down':.3,'forehead/forehead-scale-vert-incr':.4})
WARP=dict(head=1.03,eye=(1.12,1.02),jaw=.86,chin=.08,nose=.98,gaunt=.09,brow=.02,hands=1.18)
def hp(k): return [(0,-64),(40,-62),(62,-48),(84,-34),(100,-28),(140,-22),(175,-6),(215,14),(262,24),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+3),o[1]-2+q*3),(s*(o[0]+13-q),o[1]-7+q*7)],[1.6,.1],B)
        p.line([(s*(ic[0]+1),ic[1]+8),(s*(ic[0]+11),ic[1]+17),(s*(ic[0]+23),ic[1]+16)],[.2,2.0,.1],B)
        p.line([(s*(lx+7),lz-13),(s*(lx+13),lz+1),(s*(lx+9),lz+18)],[.2,2.2,.1],B); p.fill([(s*46,18),(s*56,24),(s*48,52),(s*38,66),(s*40,44)],np.array(g['S'])*np.array((.72,.66,.68)),1)
    for s in (1,-1): p.line([(s*(o[0]+1),o[1]-2.6),(s*(o[0]+7),o[1]-5.0)],[2.6,.2],B); p.line([(s*(o[0]-2),o[1]-4.0),(s*(o[0]+3),o[1]-8.2)],[2.0,.2],B)
    for q in (0,8): p.line([(-24,g['by']-14-q),(0,g['by']-17-q),(24,g['by']-14-q)],[.1,1.7,.1],B)
st=dict(tone=(.310,.185,.125),hair=HAIR,lip=(.385,.195,.155),liph=(6.0,8.2),nosew=17.0,browt=6.4,browtilt=-1.0,browgap=11.0,line=1.35,frown=0,cheek=3.4,naso=1,sad=1.0,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='viney',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=73,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.10,extrafolds2=lambda c:wraplines()(c)+apl(c),softn=softnormals(dict(dress=.05,apron=.05,wrap=.03,scarf=.02)),uvw=dict(dress=1.,apron=1.,wrap=1.2,boot=.4,scarf=.9),eyetex='viney_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.78,infl=.013,tris=1700,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); k=skirt(c,bottom=.10,tris=2000,flare=1.16); clean(k,6,.5); c.skirt=k; boots(c,top=.10,tris=600,infl=.010)
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.20)&(c.P[:,2]<zw+.1)); panel(c); band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.04,off=.0,thick=.004,mat='apron',tris=300,Rmax=.4)
    band(c,'scarf',s,np.array(H['neck'])+np.array([0,-.010,.012]),(0,-.42,1),.075,off=.004,thick=.012,mat='scarf',tris=480,rows=5,jit=.006,Rmax=.22)
    wrap_cloth(c,'wrap',knot='front',seed=9); c.cfg['_surf']=join_tmp([p[0] for p in c.parts]); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.235,.275,.225),3,.10,(.18,.14,.11),hem=fl+.24)
    if m=='apron': return flat(P,(.700,.650,.540),4,.10,(.33,.24,.17),hem=fl+.50)
    if m=='wrap': return flat(P,(.790,.600,.235),6,.0)
    if m=='scarf': return flat(P,(.430,.200,.150),5,.08)
    return flat(P,(.150,.105,.085),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/viney_eye.webp',iris=(.16,.095,.055),white=(.89,.84,.77),ri=.106); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
