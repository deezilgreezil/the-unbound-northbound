"""Hiram Tully. Fifty-one, eleven years on his own fifty acres, and still walks round the fence of it every morning."""
import ink2; from ink2 import *; import c_cobb_k
GR=(.300,.285,.280)
SHAPE=dict(race={'african':1},age=.56,muscle=.70,weight=.72,height=.16,prop=.65,extra={'head/head-square':.7,'head/head-scale-horiz-incr':.5,'nose/nose-width3-incr':.5,'nose/nose-scale-horiz-incr':.4,'nose/nose-hump-decr':.3,'cheek/l-cheek-volume-incr':.7,'cheek/r-cheek-volume-incr':.7,'chin/chin-width-incr':.6,'mouth/mouth-scale-horiz-incr':.4,'forehead/forehead-scale-vert-decr':.3})
WARP=dict(head=1.08,eye=(1.10,1.02),jaw=1.10,chin=.03,nose=1.08,gaunt=-.02,brow=.03,hands=1.22)
def hp(k): return [(0,-112),(30,-108),(54,-92),(70,-66),(82,-46),(98,-38),(140,-36),(175,-20),(215,6),(262,18),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+3),o[1]-3+q*3),(s*(o[0]+15-q),o[1]-9+q*7)],[1.7,.1],B)
        p.line([(s*(ic[0]+1),ic[1]+8),(s*(ic[0]+12),ic[1]+15),(s*(ic[0]+22),ic[1]+13)],[.2,1.8,.1],B); p.line([(s*(lx+6),lz-15),(s*(lx+17),lz-3)],[.2,2.0],B)
    for q in (0,8): p.line([(-28,g['by']-13-q),(0,g['by']-16-q),(28,g['by']-13-q)],[.1,1.6,.1],B)
st=dict(tone=(.265,.158,.110),hair=np.array(GR)*.9,lip=(.395,.205,.165),liph=(6.0,8.6),nosew=24.0,browt=9.0,browtilt=1.0,browgap=9.0,line=1.4,cheek=2.4,sad=.4,frown=0,extra=ex,hairpoly=hp,fade=0,beardpoly=[(20,40),(44,26),(60,4),(76,-20),(90,-34),(99,-50),(106,-36),(114,-20),(114,20),(108,60),(84,92),(40,104),(0,106),(0,70),(14,66)])
cfg=dict(name='hiram',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=51,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(dict(linen=.05,trouser=.05,vest=.05,scarf=.02)),uvw=dict(vest=1.1,linen=1.2,trouser=1.,boot=.6,hair=.6,felt=.8,scarf=.9),eyetex='hiram_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; s=clean(shirt(c,cut=.62,infl=.016,tris=1700,mat='linen'),12,.5,c); t=clean(trousers(c,ank=.02,tris=1300),10,.5,c); boots(c,top=.24,tris=1000,infl=.013)
    v=shell_torso(c,'vest',-2,.020,'vest',1000,low=.05,front_open=(.0,.075,H['spine.003'][2]+.10)); clean(v,6,.5)
    band(c,'scarf',join_tmp([s,v]),np.array(H['neck'])+np.array([0,-.012,.022]),(0,-.34,1),.044,off=-.001,thick=.012,mat='scarf',tris=420,rows=5,jit=.006,Rmax=.17)
    body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12)); cfg['_surf']=join_tmp([s,t,v])
    crop2(c,hp,h=.010,side=.006,clump=.004,gap=.13,edge=8.); beardsolid(c,h=.022,point=.012,tris=800); hat(c,brim=.092,crown=.100,tris=1000,seed=15,lift=.026); c.zb=skinp.face_marks(c)['eye'][2]+.066; return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.640,.300,.230),5,.10)
    if m=='vest': r=flat(P,(.300,.250,.180),4,.05); q=(np.abs(P[...,0])<.010)&(np.abs(((P[...,2]*14)%1)-.5)<.14)&(P[...,1]<0); r[0][q]=(.70,.60,.40); return r
    if m=='scarf': return flat(P,(.800,.690,.420),6,.08)
    if m=='trouser': return flat(P,(.290,.310,.350),5,.10,(.24,.18,.12),hem=fl+.30)
    if m=='boot': return flat(P,(.200,.130,.090),2,.2,(.30,.22,.15),hem=fl+.12)
    if m=='felt': r=flat(P,(.690,.560,.340),9,.10); k=np.abs(P[...,2]-(c.zb+.018))<.011; r[0][k]=(.28,.16,.10); return r
    if m=='hair': return flat(P,GR,3,.14)
    return flat(P,(.360,.220,.130),7,.12)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/hiram_eye.webp',iris=(.14,.085,.050),white=(.90,.85,.79),ri=.104); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
