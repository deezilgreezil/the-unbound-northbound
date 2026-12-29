"""Cato. Twenty-two, and has been twenty-two for a good while. Long neck, ears that stick out, and an expression of being about to laugh."""
import ink2; from ink2 import *; import c_gabriel_k as G0
HAIR=(.060,.045,.040)
SHAPE=dict(race={'african':1},age=.10,muscle=.50,weight=.16,height=.52,prop=.8,extra={'head/head-oval':.6,'head/head-scale-horiz-decr':.4,'ears/l-ear-rot-forward':.8,'ears/r-ear-rot-forward':.8,'nose/nose-scale-horiz-incr':.2,'nose/nose-curve-concave':.4,'cheek/l-cheek-bones-incr':.8,'cheek/r-cheek-bones-incr':.8,'chin/chin-width-decr':.4,'chin/chin-prominent-decr':.2,'mouth/mouth-scale-horiz-incr':.5,'mouth/mouth-angles-up':.6,'neck/neck-scale-vert-incr':.5})
WARP=dict(head=1.04,eye=(1.24,1.20),jaw=.90,chin=.04,nose=.98,gaunt=.07,brow=.0,hands=1.16)
def ex(p,g):
    B=g['B']; o=g['oc']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1): p.line([(s*(lx+4),lz-9),(s*(lx+11),lz-2),(s*(lx+10),lz+6)],[.1,1.8,.1],B); p.line([(s*(o[0]+3),o[1]-1),(s*(o[0]+11),o[1]-5)],[1.5,.1],B)
st=dict(tone=(.205,.122,.090),hair=np.array(HAIR)*.9,lip=(.385,.195,.155),liph=(7.4,9.6),nosew=17.0,browt=7.0,browtilt=-1.8,browgap=12.0,line=1.2,cheek=0,sad=0,frown=0,extra=ex,hairpoly=G0.hp,fadefn=G0.fade,beard=0)
cfg=dict(G0.cfg); cfg.update(name='cato',shape=SHAPE,warp=warp(**WARP),seed=22,rigid={},eyetex='cato_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.70,infl=.017,tris=1800,tuck=False,low=.18,open_front=(.022,H['spine.003'][2]+.12)); clean(s,14,.5,c); t=clean(trousers(c,ank=.10,tris=1500),10,.5,c); ragged(c,t,fl+.22,.08,3,holes=.02)
    c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12)); cfg['_surf']=join_tmp([s,t]); crop2(c,G0.hp,h=.020,side=.010,clump=.004,gap=.12,edge=8.); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.690,.590,.420),5,.12)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.7,1.7),curl=140)
    return flat(P,(.260,.320,.390),6,.12,(.20,.14,.10),hem=fl+.30)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/cato_eye.webp',iris=(.14,.080,.050),white=(.93,.89,.84),ri=.112); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
