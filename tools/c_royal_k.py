"""Royal. Fifty-two, a moulder. Bald as a kettle, long jaw, one eye that waters. Has not spoken to a white man since 1849."""
import ink2; from ink2 import *
HAIR=(.075,.052,.042)
SHAPE=dict(race={'african':1},age=.62,muscle=.62,weight=.22,height=.52,prop=.7,extra={'head/head-rectangular':.7,'head/head-scale-horiz-decr':.45,'head/head-back-scale-depth-incr':.5,'nose/nose-hump-incr':.7,'nose/nose-scale-vert-incr':.6,'nose/nose-width3-incr':.3,'chin/chin-height-incr':.7,'chin/chin-prominent-incr':.6,'chin/chin-width-incr':.3,'cheek/l-cheek-inner-decr':.7,'cheek/r-cheek-inner-decr':.7,'forehead/forehead-scale-vert-incr':.6,'mouth/mouth-angles-down':.4,'mouth/mouth-scale-horiz-incr':.3})
WARP=dict(head=1.03,eye=(1.04,.92),jaw=.98,chin=.10,nose=1.10,gaunt=.12,brow=.08,hands=1.24,neck=1.0)
def hp(k): return [(0,-54),(34,-55),(56,-52),(68,-44),(78,-34),(90,-26),(104,-26),(140,-28),(175,-16),(215,4),(262,14),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        for q in range(4): p.line([(s*(o[0]+3),o[1]-3+q*3),(s*(o[0]+15-q),o[1]-9+q*7)],[1.7,.1],B)
        p.line([(s*(ic[0]+0),ic[1]+9),(s*(ic[0]+12),ic[1]+18),(s*(ic[0]+24),ic[1]+16)],[.2,2.4,.1],B); p.line([(s*(lx+6),lz-12),(s*(lx+13),lz+2),(s*(lx+9),lz+20)],[.2,2.6,.1],B)
    for q in (0,8,16): p.line([(-30+q*.6,g['by']-13-q),(-8,g['by']-16-q),(9,g['by']-15-q),(30-q*.6,g['by']-13-q)],[.1,2.0,1.8,.1],B)
    p.line([(26,-40),(34,-20),(33,10)],[.2,3.0,.2],(.44,.27,.21))
st=dict(tone=(.265,.158,.110),hair=HAIR,lip=(.40,.185,.155),liph=(5.4,7.6),nosew=21.0,browt=9.0,browtilt=1.0,browgap=9.0,line=1.5,cheek=4.2,naso=1,sad=1.2,frown=1,extra=ex,hairpoly=hp,fade=0,beard=0)
cfg=dict(name='royal',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=79,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(),uvw=dict(UVW,scarf=1.,felt=.7),eyetex='royal_eye.webp',rigid={})
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.12,infl=.012,tris=1500,tuck=True,low=.10,open_front=(.022,H['spine.003'][2]+.20)); clean(s,14,.5,c); t=clean(trousers(c,ank=.20,tris=1700,flare=.016),10,.5,c); ragged(c,t,fl+.34,.12,7,holes=.03); ragged_sleeve(c,s,.10,.06,5)
    c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12)); U=join_tmp([s,t]); cfg['_surf']=U
    cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02
    for x,n in ((.085,'braceL'),(-.085,'braceR')): ringstrap(c,n,U,np.array([x,cy,(zw+H['neck'][2])/2+.02]),(1,0,0),.030,a0=-158,a1=158,off=.007,thick=.004,mat='brace',tris=240,n=70,Rmax=.42)
    # a rag round each hand, where the barrow has been
    for q in 'LR': e=np.array(H[f'hand.{q}']); a=np.array(H[f'forearm.{q}']); band(c,'rag'+q,c.body,a+(e-a)*.93,e-a,.060,off=.003,thick=.006,mat='rag',tris=260,rows=4,jit=.004,Rmax=.10)
    band(c,'scarf',s,np.array(H['neck'])+np.array([0,-.012,.026]),(0,-.30,1),.05,off=.0,thick=.013,mat='rag',tris=420,rows=5,jit=.008,Rmax=.18); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.300,.330,.300),5,.16,(.30,.24,.19),hem=waistz(c)+.10)
    if m=='brace': return flat(P,(.160,.110,.090),4,.12)
    if m=='rag': return flat(P,(.560,.520,.460),4,.20)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.6,1.55,1.5),curl=170)
    return flat(P,(.330,.275,.215),6,.12,(.16,.13,.11),hem=fl+.46)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/royal_eye.webp',iris=(.15,.085,.05),white=(.91,.87,.81),ri=.120); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
