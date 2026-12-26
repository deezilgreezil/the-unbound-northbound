"""Cyrus. Nineteen, a filler: six hundred barrows a shift across the bridge. Long neck, big ears, gap in his teeth, and he will not stop talking."""
import ink2; from ink2 import *
HAIR=(.075,.052,.042)
SHAPE=dict(race={'african':1},age=.06,muscle=.52,weight=.14,height=.40,prop=.85,extra={'head/head-triangular':.0,'head/head-diamond':.7,'head/head-scale-vert-incr':.25,'ears/l-ear-wing-incr':.9,'ears/r-ear-wing-incr':.9,'ears/l-ear-scale-incr':.5,'ears/r-ear-scale-incr':.5,'nose/nose-scale-horiz-incr':.4,'nose/nose-point-up':.5,'nose/nose-scale-vert-decr':.3,'mouth/mouth-scale-horiz-incr':.6,'mouth/mouth-angles-up':.4,'chin/chin-triangle':.5,'chin/chin-width-decr':.4})
WARP=dict(head=1.09,eye=(1.30,1.46),jaw=.86,chin=.02,nose=.94,gaunt=.06,brow=.0,hands=1.20,neck=.92)
def hp(k): return [(0,-54),(34,-55),(56,-52),(68,-44),(78,-34),(90,-26),(104,-26),(140,-28),(175,-16),(215,4),(262,14),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; lx,lz=g['lipx'],g['lz']
    p.line([(56,-20),(50,-8),(54,4)],[.3,2.0,.2],(.55,.36,.28))
    for s in (1,-1): p.line([(s*(lx+4),lz-7),(s*(lx+8),lz),(s*(lx+4),lz+7)],[.1,1.7,.1],B)
st=dict(tone=(.205,.118,.088),hair=HAIR,lip=(.40,.185,.155),liph=(7.6,10.4),nosew=20.0,browt=8.0,browtilt=-2.0,browgap=12.5,line=1.25,cheek=0,sad=0,frown=0,extra=ex,hairpoly=hp,fade=0,beard=0)
cfg=dict(name='cyrus',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=79,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(),uvw=dict(UVW,scarf=1.,felt=.7),eyetex='cyrus_eye.webp',rigid={})
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.12,infl=.012,tris=1500,tuck=True,low=.10,open_front=(.022,H['spine.003'][2]+.20)); clean(s,14,.5,c); t=clean(trousers(c,ank=.20,tris=1700,flare=.016),10,.5,c); ragged(c,t,fl+.34,.12,7,holes=.03); ragged_sleeve(c,s,.10,.06,5)
    c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12)); U=join_tmp([s,t]); cfg['_surf']=U
    cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02
    for x,n in ((.085,'braceL'),(-.085,'braceR')): ringstrap(c,n,U,np.array([x,cy,(zw+H['neck'][2])/2+.02]),(1,0,0),.030,a0=-158,a1=158,off=.007,thick=.004,mat='brace',tris=240,n=70,Rmax=.42)
    # a rag round each hand, where the barrow has been
    for q in 'LR': e=np.array(H[f'hand.{q}']); a=np.array(H[f'forearm.{q}']); band(c,'rag'+q,c.body,a+(e-a)*.93,e-a,.060,off=.003,thick=.006,mat='rag',tris=260,rows=4,jit=.004,Rmax=.10)
    crop2(c,hp,h=.017,side=.005,clump=.005,gap=.13,edge=8.); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.640,.590,.470),5,.16,(.30,.24,.19),hem=waistz(c)+.10)
    if m=='brace': return flat(P,(.160,.110,.090),4,.12)
    if m=='rag': return flat(P,(.560,.520,.460),4,.20)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.6,1.55,1.5),curl=170)
    return flat(P,(.265,.300,.360),6,.12,(.16,.13,.11),hem=fl+.46)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/cyrus_eye.webp',iris=(.17,.095,.052),white=(.91,.87,.81),ri=.120); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
