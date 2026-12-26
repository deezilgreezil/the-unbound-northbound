"""Ambrose Tull. Fifty-six, keeper of the furnace. Hired out to it for thirty-one years. He can tell the heat of iron by the sound."""
import ink2; from ink2 import *
GR=(.42,.40,.385)
SHAPE=dict(race={'african':1},age=.60,muscle=.86,weight=.80,height=.12,prop=.45,extra={'head/head-round':.75,'head/head-scale-horiz-incr':.45,'nose/nose-volume-incr':.6,'nose/nose-width3-incr':.6,'nose/nose-flaring-incr':.5,'cheek/l-cheek-volume-incr':.5,'cheek/r-cheek-volume-incr':.5,'mouth/mouth-scale-horiz-incr':.4,'chin/chin-width-incr':.6,'forehead/forehead-scale-vert-incr':.4,'ears/l-ear-scale-incr':.5,'ears/r-ear-scale-incr':.5})
WARP=dict(head=1.05,eye=(1.06,1.02),jaw=1.14,chin=.05,nose=1.12,gaunt=.0,brow=.06,hands=1.26,neck=1.12)
def hp(k): return [(0,-112),(40,-112),(66,-104),(84,-84),(96,-52),(108,-40),(140,-34),(175,-10),(215,16),(262,26),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']
    for s in (1,-1):
        for q in range(4): p.line([(s*(o[0]+3),o[1]-3+q*3),(s*(o[0]+15-q),o[1]-9+q*7)],[1.7,.1],B)
        p.line([(s*(ic[0]+0),ic[1]+9),(s*(ic[0]+12),ic[1]+17),(s*(ic[0]+26),ic[1]+15)],[.2,2.4,.1],B)
    for q in (0,8,16): p.line([(-30+q*.6,g['by']-13-q),(-8,g['by']-16-q),(9,g['by']-15-q),(30-q*.6,g['by']-13-q)],[.1,2.0,1.8,.1],B)
    # iron spits. forty years of it, up one side of the face
    r=np.random.default_rng(4)
    for q in range(9): x=r.uniform(22,58); z=r.uniform(-4,52); p.fill([(x+2.6*math.cos(t),z+1.9*math.sin(t)) for t in np.linspace(0,6.283,8)],(.50,.315,.245),1)
st=dict(tone=(.225,.132,.095),hair=np.array(GR)*.86,lip=(.36,.175,.140),liph=(7.0,9.6),nosew=23.0,browt=12.0,browtilt=1.0,browgap=7.0,line=1.5,cheek=3.8,sad=1.2,frown=1,extra=ex,hairpoly=hp,fade=0,beardpoly=[(62,8),(84,-20),(97,-58),(103,-34),(113,-34),(115,4),(108,38),(84,62),(56,78),(30,84),(34,56),(52,40)])
cfg=dict(name='ambrose',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=71,nobake=1,ink=paintfolds(),folds2=folds2,apronfolds=1,softn=softnormals(),uvw=dict(UVW,scarf=1.),eyetex='ambrose_eye.webp',rigid={})
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl; hy=H['hips'][1]
    s=shirt(c,cut=.30,infl=.018,tris=1700,tuck=False,low=.10,open_front=(.030,H['spine.003'][2]+.17)); clean(s,14,.5,c); t=clean(trousers(c,ank=.05,tris=1400),10,.5,c); boots(c,top=.16,tris=800,infl=.012); ragged_sleeve(c,s,.26,.08,5); U=join_tmp([s,t]); cfg['_surf']=U
    zt=H['spine.003'][2]+.10
    drape(c,'apron',U,[(zt,.110),(zt-.03,.116),(zt-.07,.135),(zt-.11,.165),(zt-.15,.200),(zt-.19,.235),(zw+.02,.262),(zw-.03,.275),(zw-.10,.285),(zw-.18,.285),(zw-.26,.275),(zw-.34,.262),(zw-.42,.25),(zw-.50,.24)],'apron',1500,off=.012,cy=hy,fold=lambda u,v:.006*math.sin(u*9)*max(0,v-.45)*2+.020*max(0,min(1,(v-.45)*3)),lift=lambda u,v:-.010*(1-u*u)*(v>.95))
    cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02
    for x,n in ((.10,'strapL'),(-.10,'strapR')): ringstrap(c,n,join_tmp([U]),np.array([x,cy,(zw+H['neck'][2])/2+.02]),(1,0,0),.036,a0=-150,a1=150,off=.010,thick=.004,mat='leather',tris=240,n=70,Rmax=.46)
    band(c,'scarf',join_tmp([s]),np.array(H['neck'])+np.array([0,-.012,.026]),(0,-.30,1),.046,off=.0,thick=.013,mat='scarf',tris=420,rows=5,jit=.008,Rmax=.18)
    crop2(c,hp,h=.007,side=.004,clump=.004,gap=.13,edge=8.); beardsolid(c,h=.022,point=.004,tris=700); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.520,.215,.165),5,.10)
    if m=='apron':
        r=flat(P,(.300,.190,.125),5,.14); q=pt.vnoise(P,34,6)>.80; r[0][q]=(.120,.080,.065); return r
    if m=='leather': return flat(P,(.200,.125,.085),7,.12)
    if m=='scarf': return flat(P,(.160,.200,.290),6,.10)
    if m=='trouser': return flat(P,(.235,.215,.215),5,.10,(.13,.10,.09),hem=fl+.40)
    if m=='boot': return flat(P,(.130,.090,.070),2,.2)
    if m=='hair': return hairpaint(P,N,GR,3,shine=(1.4,1.4,1.4),curl=130)
    return flat(P,(.34,.30,.27),3,.1)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/ambrose_eye.webp',iris=(.13,.072,.045),white=(.87,.80,.72),ri=.110); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
