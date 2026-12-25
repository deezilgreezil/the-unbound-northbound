import ink2; from ink2 import *
HAIR=(.085,.060,.047)
SHAPE=dict(race={'african':1},age=-.93,muscle=.45,weight=.40,height=.0,prop=.6)
WARP=dict(head=1.06,eye=(1.26,1.34),jaw=.96,chin=.0,nose=.90,gaunt=.0,hands=1.05)
def hp(k): return [(0,-62),(30,-62),(50,-60),(60,-54),(66,-44),(84,-38),(100,-34),(130,-34),(175,-18),(215,6),(258,18),(262,18),(262,-164),(0,-164)]
def ex(p,g): p.line([(-15,g['by']-15),(0,g['by']-16.5),(15,g['by']-15)],[.1,1.0,.1],g['D'])
st=dict(tone=(.480,.300,.200),hair=HAIR,lip=(.50,.255,.200),liph=(6.4,8.2),nosew=14.5,browt=6.6,browtilt=-1.0,browgap=11.5,line=1.2,frown=0,cheek=0,naso=0,sad=.2,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='samuel',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=6,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(),uvw=dict(linen=1.2,trouser=1.,hair=.7,brace=.6),eyetex='samuel_eye.webp')
def head(): return start(cfg)
def hair(c): return crop2(c,hp,h=.012,side=.004,clump=.0055,gap=.14,edge=10.)
def dress_():
    c=head(); zw=waistz(c); H=c.HB
    s=clean(shirt(c,cut=.80,infl=.016,tris=1500,tuck=False,low=.10,open_front=(.012,H['spine.003'][2]+.16)),12,.5,c); t=clean(trousers(c,ank=.16,tris=1200),8,.5,c); c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.10)&(c.P[:,2]<zw+.10))
    cfg['_surf']=join_tmp([s,t]); hair(c); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.735,.660,.520),5,.10)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.6,1.5),curl=130)
    return flat(P,(.345,.300,.265),6,.12,(.22,.16,.12),hem=fl+.24)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/samuel_eye.webp',iris=(.15,.080,.045),white=(.94,.90,.85),ri=.132); Z=min(1024,int(os.environ.get('TEX','2048'))); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=Z)
