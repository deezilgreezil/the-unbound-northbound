"""Solomon. A carpenter, sold three times, who has counted the bolts on every door since."""
import ink2; from ink2 import *; import c_gabriel_k as G0
HAIR=(.110,.095,.090)
SHAPE=dict(race={'african':1},age=.50,muscle=.66,weight=.40,height=.26,prop=.8,extra={'chin/chin-width-incr':.35,'chin/chin-prominent-incr':.2})
WARP=dict(head=1.07,eye=(1.20,1.26),jaw=1.02,chin=.05,nose=1.0,gaunt=.05,brow=.03,hands=1.18)
def ex(p,g):
    B=g['B']; ic=g['ic']; o=g['oc']
    for s in (1,-1): p.line([(s*(ic[0]+1),ic[1]+8),(s*(ic[0]+12),ic[1]+14)],[.2,1.7],B); p.line([(s*(o[0]+4),o[1]),(s*(o[0]+12),o[1]+5)],[1.4,.1],B)
    for q in (0,7): p.line([(-26,g['by']-14-q),(0,g['by']-17-q),(26,g['by']-14-q)],[.1,1.6,.1],B)
st=dict(tone=(.300,.182,.130),hair=np.array(HAIR)*.9,lip=(.40,.205,.155),liph=(6.4,8.6),nosew=18.5,browt=10.0,browtilt=2.6,browgap=8.0,line=1.4,cheek=2.6,sad=1.8,frown=1,extra=ex,hairpoly=G0.hp,fadefn=G0.fade,beard=0)
cfg=dict(G0.cfg); cfg.update(name='solomon',shape=SHAPE,warp=warp(**WARP),seed=43,rigid={},eyetex='solomon_eye.webp'); 
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.55,infl=.016,tris=1900,tuck=False,low=.16,open_front=(.030,H['spine.003'][2]+.16)); clean(s,14,.5,c); t=clean(trousers(c,ank=.14,tris=1500),10,.5,c); ragged(c,t,fl+.30,.12,7,holes=.03); ragged_sleeve(c,s,.40,.10,5)
    c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12)); cfg['_surf']=join_tmp([s,t])
    h=bvh(s).ray_cast(Vector((.055,-1,H['spine.003'][2]+.05)),Vector((0,1,0)),2)[0]; add(c,box('tag',(.048,.006,.060),(h.x,h.y-.008,h.z),.004,seg=1),40,'iron'); cfg['rigid']['tag']='spine.003'
    crop2(c,G0.hp,h=.012,side=.004,clump=.004,gap=.12,edge=8.); beardsolid(c,h=.012,point=.008,tris=600); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.590,.575,.550),5,.12)
    if m=='iron': return flat(P,(.62,.62,.64),3,.2)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.7,1.7),curl=140)
    return flat(P,(.300,.290,.300),6,.12,(.20,.14,.10),hem=fl+.36)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/solomon_eye.webp',iris=(.14,.080,.050),white=(.89,.84,.78),ri=.112); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
