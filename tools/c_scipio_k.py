"""Scipio. Seventy, one eye gone white, and a white beard he was vain about."""
import ink2; from ink2 import *; import c_gabriel_k as G0
WH=(.72,.70,.68)
SHAPE=dict(race={'african':1},age=.88,muscle=.44,weight=.20,height=.38,prop=.7,extra={'head/head-triangular':.5,'head/head-scale-vert-incr':.4,'forehead/forehead-scale-vert-incr':.6,'nose/nose-scale-vert-incr':.6,'nose/nose-hump-incr':.5,'nose/nose-width3-incr':.3,'cheek/l-cheek-inner-decr':.7,'cheek/r-cheek-inner-decr':.7,'cheek/l-cheek-bones-incr':.6,'cheek/r-cheek-bones-incr':.6,'chin/chin-height-incr':.4})
WARP=dict(head=1.05,eye=(1.06,.98),jaw=.90,chin=.06,nose=1.04,gaunt=.12,brow=.04,hands=1.18)
def hp(k): return [(40,-104),(62,-84),(76,-58),(86,-44),(100,-38),(140,-34),(175,-14),(215,12),(262,24),(262,-60),(150,-90),(90,-112)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; m=(ic[0]+o[0])/2; zc=(ic[1]+o[1])/2+1
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+3),o[1]-2+q*3),(s*(o[0]+15-q),o[1]-8+q*7)],[1.7,.1],B)
        p.line([(s*(ic[0]+1),ic[1]+9),(s*(ic[0]+12),ic[1]+18),(s*(ic[0]+25),ic[1]+15)],[.2,2.3,.1],B)
    p.fill([(m+8*math.cos(t),zc+7.4*math.sin(t)) for t in np.linspace(0,6.283,16)],(.70,.72,.74),.9)
    for q in (0,7,14,21): p.line([(-28+q*.5,g['by']-13-q),(-8,g['by']-16-q),(9,g['by']-15-q),(28-q*.5,g['by']-13-q)],[.1,1.6,1.4,.1],B)
st=dict(tone=(.180,.108,.082),hair=np.array(WH)*.9,lip=(.335,.175,.145),liph=(4.4,6.4),nosew=18.0,browt=9.8,browtilt=1.0,browgap=8.0,line=1.35,cheek=2.6,sad=1.2,frown=0,extra=ex,hairpoly=hp,fade=0,beardpoly=[(18,40),(44,28),(60,4),(76,-18),(90,-32),(99,-50),(106,-36),(114,-20),(114,20),(108,60),(84,92),(40,108),(0,112),(0,70),(14,66)])
cfg=dict(G0.cfg); cfg.update(name='scipio',shape=SHAPE,warp=warp(**WARP),seed=70,rigid={},eyetex='scipio_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.94,infl=.018,tris=1800,tuck=False,low=.20,open_front=(.020,H['spine.003'][2]+.13)); clean(s,14,.5,c); t=clean(trousers(c,ank=.08,tris=1500),10,.5,c)
    c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12)); cfg['_surf']=join_tmp([s,t]); crop2(c,hp,h=.016,side=.012,clump=.004,gap=.14,edge=8.); beardsolid(c,h=.034,point=.030,tris=900); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.560,.520,.440),5,.12)
    if m=='hair': return flat(P,WH,3,.12)
    return flat(P,(.330,.260,.190),6,.12,(.20,.14,.10),hem=fl+.30)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/scipio_eye.webp',iris=(.14,.090,.060),white=(.86,.81,.74),ri=.102); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
