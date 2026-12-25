import ink2; from ink2 import *; import c_cobb_k
GR=(.46,.45,.45)
SHAPE=dict(race={'african':1},age=.62,muscle=.62,weight=.42,height=.20,prop=.75,extra={'chin/chin-width-incr':.25})
WARP=dict(head=1.07,eye=(1.18,1.18),jaw=.98,chin=.05,nose=1.0,gaunt=.06,brow=.03,hands=1.14)
def hp(k): return [(0,-80),(30,-78),(52,-66),(66,-50),(84,-42),(100,-38),(140,-36),(175,-20),(215,6),(262,18),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+4),o[1]-2+q*3),(s*(o[0]+13-q),o[1]-6+q*6)],[1.6,.1],B)
        p.line([(s*(g['ic'][0]+1),g['ic'][1]+7),(s*(g['ic'][0]+10),g['ic'][1]+14),(s*(g['ic'][0]+20),g['ic'][1]+14)],[.2,1.8,.1],B)
    for q in (0,7,14): p.line([(-27+q*.6,g['by']-13-q),(-8,g['by']-16-q),(9,g['by']-15-q),(27-q*.6,g['by']-13-q)],[.1,1.7,1.5,.1],B)
st=dict(tone=(.375,.232,.160),hair=np.array(GR)*.86,lip=(.40,.215,.165),liph=(4.8,6.4),nosew=18.0,browt=9.6,browtilt=3.0,browgap=7.5,line=1.45,cheek=3.4,sad=2.4,frown=1,extra=ex,hairpoly=hp,fade=0)
cfg=dict(name='moses',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=4,nobake=1,ink=paintfolds(),folds2=lambda c:c_cobb_k.coat_(c),softn=softnormals(dict(linen=.03,trouser=.05,coat=.05,tails=.05,vest=.05,scarf=.02)),uvw=dict(coat=1.15,vest=1.,linen=.8,trouser=.7,boot=.5,hair=.6,felt=.8,leather=.8,scarf=1.),eyetex='moses_eye.webp')
def head(): return start(cfg)
def hair(c): crop2(c,hp,h=.007,side=.004,clump=.004,gap=.13,edge=8.); hat(c,brim=.080,crown=.112,tris=1000,seed=7,lift=.030)
def dress_():
    c=head(); zw=waistz(c); H=c.HB; s=clean(shirt(c,cut=.95,infl=.010,tris=900,mat='linen'),10,.5,c); t=clean(trousers(c,ank=.02,tris=1100),10,.5,c); boots(c,top=.22,tris=1000,infl=.012)
    v=shell_torso(c,'vest',-2,.013,'vest',800,low=.05,front_open=(.0,.075,H['spine.003'][2]+.13)); co=shell_torso(c,'coat',.90,.034,'coat',1700,low=.09,front_open=(.075,.05,zw-.1)); clean(co,6,.5); tl=skirt(c,'coat',bottom=.36,tris=1500,flare=1.20,frames=26,ztop=zw+.05,front_open=.085,name='tails'); Q=bl.co(tl); hc=np.array(H['hips']); d_=Q-hc; d_[:,2]=0; d_/=np.maximum(np.linalg.norm(d_,axis=1,keepdims=True),1e-6); Q+=d_*(np.clip((zw-Q[:,2])/.12,0,1)*.022)[:,None]; bl.setco(tl,Q); clean(tl,8,.5); so=tl.modifiers.new('so','SOLIDIFY'); so.thickness=.006; so.offset=1; bl.apply(tl)
    band(c,'scarf',join_tmp([s,v]),np.array(H['neck'])+np.array([0,-.012,.028]),(0,-.32,1),.044,off=-.002,thick=.012,mat='scarf',tris=420,rows=5,jit=.006,Rmax=.16)
    N_=H['neck']; ringstrap(c,'xstrap',join_tmp([co]),(np.array([-.13,N_[1]-.01,N_[2]+.02])+np.array([.2,H['hips'][1],zw]))/2,np.cross((np.array([.2,H['hips'][1],zw])-np.array([-.13,N_[1],N_[2]+.02])),np.array([0,1.,0])),.040,off=.006,mat='leather',tris=360,n=90,Rmax=.5,up=np.array([-.33,0,.45]))
    hipL=np.array(H['thigh.L']); b_=box('bag',(.085,.25,.20),(hipL[0]+.175,hipL[1]+.02,zw-.12),.02,rot=(0,.10,0),seg=2); add(c,b_,240,'leather'); cfg.setdefault('rigid',{})['bag']='hips'
    cfg['_surf']=join_tmp([co,tl,t,v]); hair(c); c.zb=skinp.face_marks(c)['eye'][2]+.066; return c
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c); fl=c.fl
    if m=='linen':
        r=flat(P,(.72,.66,.54),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.165,.165,.165); v=(np.abs(P[...,0])<=.088)&(P[...,2]<H['spine.003'][2]+.09)&(P[...,2]>zw-.1); r[0][v]=(.30,.22,.15); return r
    if m=='coat': return flat(P,(.215,.225,.240),3,.12,(.20,.16,.12),hem=fl+.46)
    if m=='vest': return flat(P,(.385,.290,.190),4,.0)
    if m=='scarf': return flat(P,(.520,.180,.115),6,.10)
    if m=='trouser': return flat(P,(.310,.265,.220),5,.10,(.22,.16,.12),hem=fl+.22)
    if m=='boot': return flat(P,(.165,.110,.085),2,.2,(.24,.17,.12),hem=fl+.10)
    if m=='felt': r=flat(P,(.300,.235,.175),9,.12); k=np.abs(P[...,2]-(c.zb+.018))<.011; r[0][k]=(.13,.10,.085); return r
    if m=='hair': return flat(P,GR,3,.14)
    return flat(P,(.360,.220,.130),7,.12)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/moses_eye.webp',iris=(.13,.075,.050),white=(.88,.84,.78),ri=.108); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
