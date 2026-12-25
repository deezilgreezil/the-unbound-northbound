import ink2; from ink2 import *; import c_cobb_k
GR=(.070,.048,.040)
SHAPE=dict(race={'african':1},age=.10,muscle=.46,weight=.24,height=.16,prop=.95,extra={'chin/chin-width-decr':.2,'chin/chin-prominent-decr':.2})
WARP=dict(head=1.09,eye=(1.32,1.50),jaw=.90,chin=.03,nose=.90,gaunt=.04,brow=.0,hands=1.12)
def hp(k): return [(0,-80),(30,-78),(52,-66),(66,-50),(84,-42),(100,-38),(140,-36),(175,-20),(215,6),(262,18),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']
    for s in (1,-1):
        p.line([(s*(g['ic'][0]+1),g['ic'][1]+7),(s*(g['ic'][0]+10),g['ic'][1]+14),(s*(g['ic'][0]+20),g['ic'][1]+14)],[.2,1.8,.1],B)
st=dict(tone=(.500,.320,.215),hair=np.array(GR)*.86,lip=(.40,.215,.165),liph=(4.8,6.4),nosew=18.0,browt=7.6,browtilt=-1.2,browgap=11.5,line=1.2,cheek=1.2,sad=2.2,frown=0,extra=ex,hairpoly=hp,fade=0,mus=0,beard=0,naso=0,beardtone=(.44,.28,.19))
cfg=dict(name='caleb',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=4,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(dict(linen=.03,trouser=.05,coat=.05,tails=.05,vest=.05,scarf=.02)),uvw=dict(coat=1.15,vest=1.,linen=.8,trouser=.7,boot=.5,hair=.6,felt=.8,leather=.8,scarf=1.),eyetex='caleb_eye.webp')
def head(): return start(cfg)
def hair(c): crop2(c,hp,h=.022,side=.008,clump=.006,gap=.14,edge=9.)
def dress_():
    c=head(); zw=waistz(c); H=c.HB; s=clean(shirt(c,cut=.45,infl=.016,tris=1800,tuck=False,low=.12,open_front=(.014,H['spine.003'][2]+.18)),12,.5,c); t=clean(trousers(c,ank=.06,tris=1300),8,.5,c); boots(c,top=.10,tris=700,infl=.010); U=join_tmp([s,t]); cfg['_surf']=U
    cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02; ringstrap(c,'brace1',U,np.array([-.092,cy,(zw+H['neck'][2])/2+.02]),(1,0,0),.034,a0=-158,a1=158,off=.007,thick=.004,mat='leather',tris=260,n=70,Rmax=.42)
    band(c,'scarf',join_tmp([s]),np.array(H['neck'])+np.array([0,-.012,.028]),(0,-.32,1),.040,off=-.002,thick=.011,mat='scarf',tris=420,rows=5,jit=.006,Rmax=.16); hair(c); c.zb=skinp.face_marks(c)['eye'][2]+.066; return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.690,.650,.560),4,.12,(.34,.25,.18),hem=waistz(c)-.06)
    if m=='scarf': return flat(P,(.250,.330,.250),6,.10)
    if m=='trouser': return flat(P,(.300,.250,.200),5,.10,(.22,.16,.12),hem=fl+.30)
    if m=='boot': return flat(P,(.175,.120,.090),2,.2)
    if m=='felt': r=flat(P,(.700,.560,.310),9,.10); q=np.abs(((P[...,2]*60)%1)-.5)<.10; r[0][q]*=.80; k=np.abs(P[...,2]-(c.zb+.018))<.010; r[0][k]=(.30,.18,.11); return r
    if m=='hair': return hairpaint(P,N,GR,3,shine=(1.7,1.6,1.5),curl=120)
    return flat(P,(.340,.205,.125),7,.12)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/caleb_eye.webp',iris=(.20,.11,.055),white=(.88,.84,.78),ri=.122); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
