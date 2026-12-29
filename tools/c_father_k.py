"""Jonas, Isaiah's father, the way a boy remembers him: a head taller than anybody, and never in a hurry. A smith."""
import ink2; from ink2 import *
GR=(.115,.095,.088)
SHAPE=dict(race={'african':1},age=.52,muscle=.80,weight=.34,height=.62,prop=.7,extra={'head/head-oval':.7,'head/head-scale-vert-incr':.45,'forehead/forehead-scale-vert-incr':.6,'nose/nose-scale-vert-incr':.5,'nose/nose-width3-decr':.2,'nose/nose-curve-convex':.3,'chin/chin-height-incr':.5,'chin/chin-width-decr':.2,'cheek/l-cheek-bones-incr':.6,'cheek/r-cheek-bones-incr':.6,'mouth/mouth-lowerlip-volume-incr':.4,'ears/l-ear-scale-incr':.35,'ears/r-ear-scale-incr':.35})
WARP=dict(head=1.02,eye=(1.12,1.04),jaw=1.0,chin=.05,nose=1.0,gaunt=.07,brow=.05,hands=1.26,neck=1.08)
def hp(k): return [(0,-90),(22,-86),(40,-74),(54,-78),(72,-66),(84,-48),(96,-40),(110,-36),(140,-30),(175,-10),(215,10),(262,20),(262,-300),(0,-300)]
def ex(p,g):
    B=g['B']; o=g['oc']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+4),o[1]-1+q*3),(s*(o[0]+13-q),o[1]-5+q*6)],[1.6,.1],B)
        p.line([(s*(lx+8),lz-16),(s*(lx+15),lz-2),(s*(lx+13),lz+14)],[.2,2.4,.1],B)
    for q in (0,8): p.line([(-24,g['by']-13-q),(-8,g['by']-16-q),(9,g['by']-15-q),(24,g['by']-13-q)],[.1,1.7,1.5,.1],B)
st=dict(tone=(.300,.178,.120),hair=np.array(GR),lip=(.44,.225,.180),liph=(7.4,9.8),nosew=19.5,browt=6.6,browtilt=-1.0,browgap=13.0,line=1.35,cheek=2,sad=1,frown=0,extra=ex,hairpoly=hp,fade=0,beardpoly=[(0,-26),(20,-27),(40,-20),(50,-6),(44,-3),(30,-13),(0,-16)])
cfg=dict(name='father',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=37,nobake=1,ink=paintfolds(),folds2=folds2,apronfolds=1,softn=softnormals(),uvw=dict(UVW,scarf=1.),eyetex='father_eye.webp',rigid={})
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.55,infl=.016,tris=1600,tuck=True,low=.08,open_front=(.026,H['spine.003'][2]+.15)); clean(s,12,.5,c); t=clean(trousers(c,ank=.04,tris=1400),10,.5,c); boots(c,top=.18,tris=800,infl=.012); U=join_tmp([s,t]); cfg['_surf']=U
    ap=skirt(c,'apron',bottom=.40,tris=700,flare=1.10,frames=18,ztop=zw+.04,front_open=0,name='apron'); Q=bl.co(ap); hc=np.array(H['hips'])
    bm=ap; bl.sel(bm)
    import bmesh
    m=bmesh.new(); m.from_mesh(bm.data); bmesh.ops.delete(m,geom=[v for v in m.verts if v.co.y>hc[1]+.01],context='VERTS'); m.to_mesh(bm.data); m.free()
    band(c,'belt',U,[0,hc[1],zw+.03],(0,0,1),.045,off=.012,thick=.008,mat='leather',tris=300,rows=3,Rmax=.5)
    crop2(c,hp,h=.016,side=.010,clump=.005,gap=.14,edge=8.); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.700,.640,.540),5,.08)
    if m=='apron': return flat(P,(.330,.205,.130),5,.14)
    if m=='leather': return flat(P,(.180,.110,.080),7,.12)
    if m=='trouser': return flat(P,(.260,.235,.220),5,.10,(.15,.12,.10),hem=fl+.30)
    if m=='boot': return flat(P,(.120,.085,.070),2,.2)
    if m=='hair': return hairpaint(P,N,GR,3,shine=(1.7,1.7,1.8),curl=130)
    return flat(P,(.34,.30,.27),3,.1)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/father_eye.webp',iris=(.19,.105,.06),white=(.90,.84,.77),ri=.112); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
