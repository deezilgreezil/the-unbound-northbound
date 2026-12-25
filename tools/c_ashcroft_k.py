import ink2; from ink2 import *; import c_cobb_k
WH=(.74,.72,.69)
SHAPE=dict(race={'caucasian':1},age=.80,muscle=.40,weight=.30,height=.28,prop=.7,extra={'nose/nose-hump-incr':.6,'chin/chin-height-incr':.3})
WARP=dict(head=1.07,eye=(1.12,1.06),jaw=.92,chin=.05,nose=.90,gaunt=.11,brow=.04,hands=1.10)
def hp(k): return [(0,-88),(24,-82),(40,-62),(58,-70),(70,-50),(84,-40),(100,-34),(140,-30),(175,-4),(215,30),(262,42),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+4),o[1]-1+q*3),(s*(o[0]+12-q),o[1]-5+q*6)],[1.4,.1],B)
        p.line([(s*(g['ic'][0]+1),g['ic'][1]+7),(s*(g['ic'][0]+10),g['ic'][1]+15),(s*(g['ic'][0]+21),g['ic'][1]+14)],[.2,2.0,.1],B); p.line([(s*(lx+9),lz-8),(s*(lx+13),lz+4),(s*(lx+10),lz+18)],[.2,2.2,.1],B)
        p.fill([(s*(lx+31),lz-44),(s*(lx+35),lz-24),(s*(lx+24),lz-4),(s*(lx+12),lz+4),(s*(lx+15),lz-12),(s*(lx+22),lz-30)],np.array(g['S'])*np.array((.74,.66,.68)),1)
    for q in (0,7,14): p.line([(-26+q*.6,g['by']-13-q),(-8,g['by']-15.5-q),(9,g['by']-14.5-q),(26-q*.6,g['by']-13-q)],[.1,1.5,1.3,.1],B)
st=dict(tone=(.735,.560,.465),shmul=(.70,.58,.60),hair=np.array(WH)*.93,lip=(.58,.35,.31),liph=(2.6,3.8),nosew=14.5,browt=8.4,browtilt=5.5,browgap=6.5,line=1.4,cheek=0,sad=3.6,mus=0,extra=ex,hairpoly=hp,fade=0,beardpoly=[(74,-10),(90,-24),(97,-60),(101,-34),(112,-34),(114,0),(112,26),(104,22),(92,18),(80,8)])
cfg=dict(name='ashcroft',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=8,nobake=1,ink=paintfolds(),folds2=lambda c:c_cobb_k.coat_(c),softn=softnormals(dict(linen=.03,trouser=.05,coat=.05,tails=.05,vest=.05,scarf=.02)),uvw=dict(coat=1.15,vest=1.1,linen=.8,trouser=.7,boot=.5,hair=.8,scarf=1.,brass=.4,steel=.4),eyetex='ashcroft_eye.webp')
def head(): return start(cfg)
def hair(c): return crop2(c,hp,h=.020,side=.012,clump=.004,gap=.20,edge=8.,fade=(62,-30))
def dress_():
    c=head(); zw=waistz(c); H=c.HB; s=clean(shirt(c,cut=.97,infl=.009,tris=900,mat='linen'),10,.5,c); t=clean(trousers(c,ank=.02,tris=1100),10,.5,c); boots(c,top=.10,tris=900,infl=.010)
    v=shell_torso(c,'vest',-2,.012,'vest',900,low=.07,front_open=(.0,.060,H['spine.003'][2]+.15)); co=shell_torso(c,'coat',.93,.031,'coat',1700,low=.09,front_open=(.070,.05,zw-.1)); clean(co,6,.5); tl=skirt(c,'coat',bottom=.44,tris=1500,flare=1.20,frames=26,ztop=zw+.05,front_open=.085,name='tails'); Q=bl.co(tl); hc=np.array(H['hips']); d_=Q-hc; d_[:,2]=0; d_/=np.maximum(np.linalg.norm(d_,axis=1,keepdims=True),1e-6); Q+=d_*(np.clip((zw-Q[:,2])/.12,0,1)*.022)[:,None]; bl.setco(tl,Q); clean(tl,8,.5); so=tl.modifiers.new('so','SOLIDIFY'); so.thickness=.006; so.offset=1; bl.apply(tl)
    band(c,'cravat',join_tmp([s,v]),np.array(H['neck'])+np.array([0,-.010,.034]),(0,-.28,1),.050,off=-.002,thick=.012,mat='scarf',tris=420,rows=5,jit=.003,Rmax=.16); p=np.array(H['neck'])+np.array([0,-.10,-.02])
    k=box('bow',(.060,.022,.034),tuple(bvh(join_tmp([s,v,c.parts[-1][0]])).ray_cast(Vector((0,-1,H['neck'][2]+.010)),Vector((0,1,0)),2)[0]+Vector((0,-.006,0))),.010,seg=2); add(c,k,120,'scarf'); cfg.setdefault('rigid',{})['bow']='neck'
    cfg['_surf']=join_tmp([co,tl,t,v]); hair(c); return c
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c); fl=c.fl
    if m=='linen':
        r=flat(P,(.88,.85,.80),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.10,.095,.115); v=(np.abs(P[...,0])<=.088)&(P[...,2]<H['spine.003'][2]+.11)&(P[...,2]>zw-.1); r[0][v]=(.30,.27,.33); return r
    if m=='coat': return flat(P,(.120,.115,.150),3,.10)
    if m=='vest': r=flat(P,(.430,.385,.400),4,.0); q=(np.abs(P[...,0])<.022)&(np.abs(((P[...,2]*13)%1)-.5)<.10)&(np.abs(P[...,0])>.004); r[0][q]=(.72,.58,.26); return r
    if m=='scarf': return flat(P,(.90,.88,.84),6,.06)
    if m=='trouser': return flat(P,(.300,.285,.310),5,.08)
    if m=='boot': return flat(P,(.085,.075,.085),2,.1)
    if m=='hair': return flat(P,WH,3,.12)
    return flat(P,(.70,.55,.25),3,.2)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/ashcroft_eye.webp',iris=(.30,.36,.42),white=(.90,.84,.78),ri=.100); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
