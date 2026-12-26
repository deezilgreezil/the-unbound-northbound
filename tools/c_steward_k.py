"""A steward of the house. White gloves, a good coat, and a cudgel."""
import ink2; from ink2 import *; import c_cobb_k, c_ashcroft_k as A0
HAIR=(.200,.140,.085)
SHAPE=dict(race={'caucasian':1},age=.40,muscle=.72,weight=.46,height=.34,prop=.6,extra={'chin/chin-width-incr':.4})
WARP=dict(head=1.06,eye=(1.12,1.04),jaw=1.06,chin=.05,nose=.98,gaunt=.04,brow=.05,hands=1.14)
def hp(k): return [(0,-72),(30,-70),(52,-62),(64,-52),(72,-40),(88,-34),(100,-30),(140,-34),(175,-20),(215,6),(262,18),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; lx,lz=g['lipx'],g['lz']; ic=g['ic']
    for s in (1,-1): p.line([(s*(lx+9),lz-9),(s*(lx+13),lz+4),(s*(lx+9),lz+16)],[.2,2.,.1],B); p.line([(s*(ic[0]+1),ic[1]+8),(s*(ic[0]+12),ic[1]+13)],[.2,1.5],B)
    p.line([(-30,g['by']-16),(-6,g['by']-20),(20,g['by']-16)],[.1,1.6,.1],B)
st=dict(tone=(.770,.565,.460),shmul=(.72,.58,.60),hair=np.array(HAIR)*.9,lip=(.56,.33,.28),liph=(2.8,4.0),nosew=16.5,browt=9.0,browtilt=6.0,browgap=6.5,line=1.4,cheek=2.4,sad=0,mus=0,beard=0,extra=ex,hairpoly=hp,fade=0)
cfg=dict(A0.cfg); cfg.update(name='steward',shape=SHAPE,warp=warp(**WARP),seed=37,rigid={},eyetex='steward_eye.webp',uvw=dict(coat=1.15,vest=1.1,linen=.8,trouser=.7,boot=.5,hair=.5,scarf=.8,leather=.6)); A0.cfg=cfg
def hair(c):
    crop2(c,hp,h=.012,side=.006,clump=.004,gap=.14,edge=8.); H=c.HB; zw=waistz(c)
    band(c,'belt',join_tmp([p[0] for p in c.parts if p[2] in('vest','trouser')]),[0,H['hips'][1],zw-.01],(0,0,1),.05,off=.012,thick=.006,mat='leather',tris=240,Rmax=.4)
A0.hair=hair
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c)
    if m=='linen':
        r=flat(P,(.86,.83,.78),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.095,.150,.165); return r
    if m=='coat':
        r=flat(P,(.100,.160,.175),3,.08); q=(np.abs(np.abs(P[...,0])-.082)<.010)&(P[...,1]<H['spine.003'][1])&(np.abs(((P[...,2]*11)%1)-.5)<.12); r[0][q]=(.74,.58,.26); e=(P[...,2]>H['neck'][2]-.02); r[0][e]=(.42,.10,.11); return r
    if m=='vest': return flat(P,(.420,.105,.110),4,.0)
    if m=='trouser': return flat(P,(.215,.210,.235),5,.08)
    if m=='boot': return flat(P,(.070,.060,.065),2,.1)
    if m=='leather': return flat(P,(.120,.085,.070),7,.1)
    if m=='hair': return hairpaint(P,N,HAIR,3,shine=(1.5,1.5,1.5),curl=120)
    return flat(P,(.90,.88,.84),6,.06)
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); q=np.abs(P[...,0])>abs(c.HB['hand.L'][0])-.03; col[q]=(.86,.84,.80); return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
if __name__=='__main__':
    c=A0.dress_(); ink.eye_tex(ink.INKOUT+'/steward_eye.webp',iris=(.26,.30,.32),white=(.92,.88,.82),ri=.102); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st)),nails=False),hair=None,skin_size=min(Z,1024),morphs=False)
