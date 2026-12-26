"""Tobias. Thirty, hammerman. As wide as a door. Has a girl at Mount Sterling and tells nobody."""
import ink2; from ink2 import *
GR=(.080,.056,.045)
SHAPE=dict(race={'african':1},age=.24,muscle=.98,weight=.62,height=.18,prop=.6,extra={'head/head-square':.85,'head/head-scale-horiz-incr':.3,'head/head-scale-vert-decr':.3,'nose/nose-scale-vert-decr':.4,'nose/nose-width3-incr':.5,'nose/nose-greek-decr':.4,'chin/chin-width-incr':.8,'chin/chin-prominent-incr':.3,'forehead/forehead-scale-vert-decr':.5,'forehead/forehead-trans-backward':.3,'mouth/mouth-upperlip-volume-incr':.5,'mouth/mouth-lowerlip-volume-incr':.5,'ears/l-ear-scale-decr':.4,'ears/r-ear-scale-decr':.4})
WARP=dict(head=1.03,eye=(1.16,1.06),jaw=1.18,chin=.02,nose=1.04,gaunt=.0,brow=.09,hands=1.28,neck=1.22)
def hp(k): return [(0,-66),(36,-66),(60,-62),(74,-52),(84,-40),(96,-36),(108,-34),(140,-30),(175,-12),(215,8),(262,18),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']
    p.line([(-14,g['by']-10),(0,g['by']-13),(14,g['by']-10)],[.1,2.0,.1],B)
    p.line([(-40,-26),(-34,-22),(-28,-24)],[.2,2.6,.2],(.42,.25,.19))
st=dict(tone=(.155,.090,.070),hair=np.array(GR)*.86,lip=(.36,.175,.140),liph=(9.0,11.6),nosew=23.0,browt=12.0,browtilt=1.0,browgap=7.0,line=1.5,cheek=0,sad=0,frown=1,extra=ex,hairpoly=hp,fade=0,beardpoly=[(62,8),(84,-20),(97,-50),(103,-34),(113,-34),(112,4),(103,30),(80,46),(52,56),(28,58),(33,50),(52,36)])
cfg=dict(name='tobias',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=71,nobake=1,ink=paintfolds(),folds2=folds2,apronfolds=1,softn=softnormals(),uvw=dict(UVW,scarf=1.),eyetex='tobias_eye.webp',rigid={})
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl; hy=H['hips'][1]
    s=shirt(c,cut=.30,infl=.018,tris=1700,tuck=False,low=.10,open_front=(.030,H['spine.003'][2]+.17)); clean(s,14,.5,c); t=clean(trousers(c,ank=.05,tris=1400),10,.5,c); boots(c,top=.16,tris=800,infl=.012); ragged_sleeve(c,s,.05,.05,5); U=join_tmp([s,t]); cfg['_surf']=U
    cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02
    for x,n in ((.10,'strapL'),(-.10,'strapR')): ringstrap(c,n,join_tmp([U]),np.array([x,cy,(zw+H['neck'][2])/2+.02]),(1,0,0),.036,a0=-150,a1=150,off=.010,thick=.004,mat='leather',tris=240,n=70,Rmax=.46)
    band(c,'scarf',join_tmp([s]),np.array(H['neck'])+np.array([0,-.012,.026]),(0,-.30,1),.046,off=.0,thick=.013,mat='scarf',tris=420,rows=5,jit=.008,Rmax=.18)
    crop2(c,hp,h=.007,side=.004,clump=.004,gap=.13,edge=8.); beardsolid(c,h=.010,point=.0,tris=600); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.560,.470,.330),5,.10)
    if m=='apron':
        r=flat(P,(.300,.190,.125),5,.14); q=pt.vnoise(P,34,6)>.80; r[0][q]=(.120,.080,.065); return r
    if m=='leather': return flat(P,(.200,.125,.085),7,.12)
    if m=='scarf': return flat(P,(.520,.170,.130),6,.10)
    if m=='trouser': return flat(P,(.235,.215,.215),5,.10,(.13,.10,.09),hem=fl+.40)
    if m=='boot': return flat(P,(.130,.090,.070),2,.2)
    if m=='hair': return hairpaint(P,N,GR,3,shine=(1.4,1.4,1.4),curl=130)
    return flat(P,(.34,.30,.27),3,.1)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/tobias_eye.webp',iris=(.14,.08,.05),white=(.87,.80,.72),ri=.110); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
