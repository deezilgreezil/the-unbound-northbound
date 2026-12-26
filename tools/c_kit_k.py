"""Kit Marrow. Fifty-one, free since she was thirty, and the river has not surprised her yet."""
import ink2; from ink2 import *; import c_ruth_k as R0
from c_dinah_k import folds
GR=(.36,.34,.34)
SHAPE=dict(race={'african':1},gender='female',age=.56,muscle=.72,weight=.52,height=.24,prop=.6,extra={'cheek/l-cheek-bones-incr':.3,'cheek/r-cheek-bones-incr':.3,'mouth/mouth-lowerlip-volume-incr':.3})
WARP=dict(head=1.07,eye=(1.18,1.18),jaw=1.03,chin=.05,nose=1.0,gaunt=.04,hands=1.16)
def hp(k): return [(0,-76),(30,-74),(52,-62),(66,-46),(84,-36),(100,-30),(140,-26),(175,-6),(215,20),(262,30),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+4),o[1]-2+q*3),(s*(o[0]+13-q),o[1]-6+q*6)],[1.6,.1],B)
        p.line([(s*(g['lipx']+7),g['lz']-10),(s*(g['lipx']+11),g['lz']+2),(s*(g['lipx']+8),g['lz']+13)],[.2,1.7,.1],B)
    for q in (0,7): p.line([(-25,g['by']-14-q),(0,g['by']-17-q),(25,g['by']-14-q)],[.1,1.5,.1],B)
st=dict(tone=(.265,.158,.112),hair=np.array(GR)*.86,lip=(.38,.185,.150),liph=(6.0,8.4),nosew=18.5,browt=9.0,browtilt=5.0,browgap=8.0,line=1.4,frown=1,cheek=2.8,naso=0,sad=.4,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(R0.cfg); cfg.update(name='kit',shape=SHAPE,warp=warp(**WARP),seed=61,rigid={},hemz=.20,eyetex='kit_eye.webp',softn=softnormals(dict(dress=.05,coat=.05,hair=.03,scarf=.02,felt=.03)),uvw=dict(dress=1.,coat=1.1,hair=.6,boot=.7,linen=.5,leather=.6,scarf=.8,felt=.8)); R0.cfg=cfg
def hair(c): crop2(c,hp,h=.010,side=.007,clump=.004,gap=.12,edge=8.); hat(c,brim=.070,crown=.095,tris=900,seed=12,lift=.028)
R0.hair=hair
def dress_():
    c=R0.dress_(); H=c.HB; s=join_tmp([p[0] for p in c.parts if p[2]=='coat'])
    band(c,'scarf',s,np.array(H['neck'])+np.array([0,-.006,.024]),(0,-.30,1),.050,off=.004,thick=.013,mat='scarf',tris=420,rows=5,jit=.007,Rmax=.16)
    c.zb=skinp.face_marks(c)['eye'][2]+.064; return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.330,.265,.170),3,.10,(.22,.16,.12),hem=fl+.30)
    if m=='coat':
        r=flat(P,(.120,.165,.255),4,.10); zw=waistz(c)
        for z in (.06,.15,.24,.33): q=(np.abs(np.abs(P[...,0])-.045)<.012)&(np.abs(P[...,2]-zw-z)<.012)&(P[...,1]<c.HB['hips'][1]-.05); r[0][q]=(.70,.56,.28)
        return r
    if m=='linen': return flat(P,(.120,.150,.215),4,.04)
    if m=='scarf': return flat(P,(.700,.420,.120),5,.12)
    if m=='felt': r=flat(P,(.190,.185,.200),9,.12); k=np.abs(P[...,2]-(c.zb+.018))<.005; r[0][k]=(.44,.30,.12); return r
    if m=='hair': return flat(P,GR,3,.14)
    if m=='leather': return flat(P,(.300,.185,.115),2,.12)
    return flat(P,(.150,.105,.085),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/kit_eye.webp',iris=(.14,.080,.048),white=(.90,.86,.79),ri=.110); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
