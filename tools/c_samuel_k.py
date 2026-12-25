import ink2; from ink2 import *
HAIR=(.085,.060,.047)
LR=lambda n,v:{f'{n%"l"}':v,f'{n%"r"}':v}
SHAPE=dict(race={'african':1},age=-1.0,muscle=.22,weight=.42,height=-.35,prop=.5,extra={**LR('cheek/%s-cheek-volume-incr',.55),'head/head-round':.55,'head/head-age-decr':.8,'chin/chin-width-decr':.2,'chin/chin-prominent-decr':.35,'measure/measure-shoulder-dist-decr':.75,'torso/torso-vshape-decr':.6,'torso/torso-scale-horiz-decr':.35,'measure/measure-neck-circ-decr':.45,'measure/measure-upperarm-circ-decr':.4,'measure/measure-wrist-circ-decr':.3})
WARP=dict(head=1.17,eye=(1.36,1.50),jaw=1.0,chin=.01,nose=.84,gaunt=-.02,brow=.0,hands=1.02,mouth=.88)
def kid(f):
    # a short soft face under a big forehead: draw the lower face up, fill the cheeks, flatten the bridge of the nose
    def fn(V):
        V=f(V); hw=ink.W[:,ink.BI['head']]; e=ink.eyec(V); ey=(e[0][1]+e[1][1])/2; ex=abs(e[0][0]); ez=(e[0][2]+e[1][2])/2; u=(ey-V[:,1])/ex; k=hw*np.clip(u/.6,0,1); V[:,1]+=k*np.maximum(0,ey-V[:,1])*.07
        u=(ey-V[:,1])/ex; fr=(hw>.3)*(V[:,2]>ez-.45)
        for s in (1,-1): k=np.exp(-((V[:,0]-s*ex*1.7)/(ex*.75))**2-((u-1.35)/.62)**2)*fr; V[:,0]+=s*.045*k; V[:,2]+=.03*k
        k=np.exp(-(V[:,0]/(ex*.4))**2-((u-.75)/.6)**2)*fr; V[:,2]-=.03*k
        return V
    return fn
def hp(k): return [(0,-62),(30,-62),(50,-60),(60,-54),(66,-44),(84,-38),(100,-34),(130,-34),(175,-18),(215,6),(258,18),(262,18),(262,-164),(0,-164)]
def ex(p,g): pass
st=dict(tone=(.480,.300,.200),hair=HAIR,lip=(.50,.255,.200),liph=(5.6,7.4),nosew=11.5,browt=4.6,browtilt=1.6,browgap=16,line=.9,frown=0,cheek=0,naso=0,sad=.2,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='samuel',shape=SHAPE,warp=kid(warp(**WARP)),out=ink.INKOUT,seed=6,nobake=1,tipk=.50,ink=paintfolds(),folds2=folds2,softn=softnormals(),uvw=dict(linen=1.2,trouser=1.,hair=.7,brace=.6),eyetex='samuel_eye.webp')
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
