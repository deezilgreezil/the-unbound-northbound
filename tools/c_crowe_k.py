import ink2; from ink2 import *
HAIR=(.430,.410,.390)
SHAPE=dict(race={'caucasian':1},age=.62,muscle=.66,weight=.20,height=.42,prop=.8,extra={'nose/nose-hump-incr':.7,'chin/chin-height-incr':.35,'chin/chin-width-incr':.35})
WARP=dict(head=1.07,eye=(1.16,1.14),jaw=.96,chin=.07,nose=.92,gaunt=.125,brow=.05,hands=1.16)
def hp(k): return [(0,-62),(40,-60),(60,-46),(82,-30),(97,-20),(112,-26),(140,-30),(170,10),(215,40),(258,48),(262,48),(262,-164),(0,-164)]
def mean(p,g):
    B=g['B']
    for s in (1,-1):
        for q in range(3): p.line([(s*(g['oc'][0]+4),g['oc'][1]-1.5+q*2.6),(s*(g['oc'][0]+11-q),g['oc'][1]-5+q*5)],[1.4,.1],B)
        p.line([(s*(g['lipx']+7),g['lz']-8),(s*(g['lipx']+10),g['lz']+4),(s*(g['lipx']+8),g['lz']+16)],[.2,1.8,.1],B)
    for q in (0,7): p.line([(-24+q,g['by']-14-q),(-7,g['by']-16-q),(8,g['by']-15-q),(23-q,g['by']-17-q)],[.1,1.7,1.4,.1],B)
    x=-g['oc'][0]+4; p.line([(x+6,g['ic'][1]+13),(x+1,g['ic'][1]+23),(x-5,g['ic'][1]+34)],[.3,3.0,.3],g['S']*1.12); p.line([(x+8,g['ic'][1]+13),(x+3,g['ic'][1]+23),(x-3,g['ic'][1]+34)],[.1,1.2,.1],B)
def stubble(k,g): return []
st=dict(tone=(.640,.440,.330),shmul=(.72,.60,.58),hair=np.array(HAIR)*.8,lip=(.60,.33,.27),liph=(4.0,5.4),browt=9.6,browtilt=4.2,browgap=5.4,mus=0,nosew=15.5,extra=mean,hairpoly=hp,sad=3.4,cheek=2.6,beardtone=(.40,.31,.26))
cfg=dict(name='crowe',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=2,nobake=1,ink=paintfolds(),folds2=lambda c:coat_(c),softn=softnormals(dict(linen=.03,trouser=.05,coat=.05,tails=.05,vest=.05,scarf=.02)),uvw=dict(coat=1.15,vest=1.1,linen=.9,trouser=.75,boot=.55,hair=.7,felt=.8,leather=.7,scarf=1.),eyetex='crowe_eye.webp')
for k_ in list(SHAPE['extra']):
    if not os.path.exists(mh.MH+'/targets/'+k_+'.target'): del SHAPE['extra'][k_]
def head(): return start(cfg)
def hair(c): f=skinp.face_marks(c); hat(c,brim=.128,crown=.098,tris=1100,seed=12,lift=.014); locks(c,f['ear'][2]+.030,n=21,ln=.095,seed=3,wid=.0125); mustache(c,w=.036,h=.0085,drop=.030); beardsolid(c,h=.016,point=.030,tris=700,mat='hair2',seed=3)
def coat_(c):
    H=c.HB; zw=waistz(c); hy=H['hips'][1]; S=[(('coat' if m=='linen' else m),p,w,k) for m,p,w,k in folds2(c)]
    for sg in (1,-1):
        for x,y in ((.13,-.10),(.17,.0),(.12,.12),(.05,.15)): S.append(('coat',[A_([sg*x,hy+y,zw-.02]),A_([sg*x*1.12,hy+y*1.15,zw-.18]),A_([sg*x*1.2,hy+y*1.25,zw-.42])],[13,9,.4],'b'))
        S.append(('coat',[A_([sg*.055,-.25,H['neck'][2]]),A_([sg*.110,-.25,H['spine.003'][2]+.13]),A_([sg*.060,-.25,H['spine.003'][2]+.02])],[2.6,3.0,2.6],'l'))
    for z in (.03,.10,.17,.24): S.append(('vest',[A_([.004,-.3,zw+z]),A_([.0045,-.3,zw+z-.001])],[9,9],'l'))
    return S
def dress_():
    c=head(); zw=waistz(c); H=c.HB; s=clean(shirt(c,cut=.95,infl=.010,tris=900,mat='linen'),10,.5,c); t=clean(trousers(c,ank=.02,tris=1100),10,.5,c); boots(c,top=.30,tris=1100,infl=.012)
    v=shell_torso(c,'vest',-2,.013,'vest',900,low=.05,front_open=(.0,.075,H['spine.003'][2]+.13)); co=shell_torso(c,'coat',.90,.034,'coat',1700,low=.09,front_open=(.075,.05,zw-.1)); clean(co,6,.5); tl=skirt(c,'coat',bottom=.44,tris=1500,flare=1.22,frames=26,ztop=zw+.05,front_open=.085,name='tails'); Q=bl.co(tl); hc=np.array(H['hips']); d_=Q-hc; d_[:,2]=0; d_/=np.maximum(np.linalg.norm(d_,axis=1,keepdims=True),1e-6); Q+=d_*(np.clip((zw-Q[:,2])/.12,0,1)*.022)[:,None]; bl.setco(tl,Q); clean(tl,8,.5); so=tl.modifiers.new('so','SOLIDIFY'); so.thickness=.006; so.offset=1; bl.apply(tl)
    band(c,'belt',join_tmp([t,v]),[0,H['hips'][1],zw-.01],(0,0,1),.05,off=.012,thick=.006,mat='leather',tris=240,Rmax=.4); add(c,box('buckle',(.052,.010,.044),(0,H['hips'][1]-.135,zw-.012),.004,seg=1),40,'brass'); cfg.setdefault('rigid',{})['buckle']='hips'
    band(c,'scarf',join_tmp([s,v]),np.array(H['neck'])+np.array([0,-.012,.028]),(0,-.32,1),.075,off=.004,thick=.030,mat='scarf',tris=700,rows=6,jit=.020,Rmax=.20); N_=H['neck']
    ringstrap(c,'xstrap',join_tmp([co]),(np.array([.13,N_[1]-.01,N_[2]+.02])+np.array([-.2,H['hips'][1],zw]))/2,np.cross((np.array([-.2,H['hips'][1],zw])-np.array([.13,N_[1],N_[2]+.02])),np.array([0,1.,0])),.045,off=.006,mat='leather',tris=360,n=90,Rmax=.5,up=np.array([.33,0,.45]))
    cfg['_surf']=join_tmp([co,tl,t,v]); hair(c); k_=skinp.face_marks(c); q_=np.array([.112,(k_['mf']+k_['back'])/2+.01,k_['eye'][2]+.085]); add(c,tube([q_,q_+np.array([.010,.035,.05]),q_+np.array([.020,.085,.09]),q_+np.array([.022,.15,.115])],[.004,.016,.018,.002],5),70,'feather'); c.parts[-1][0].name='feather'; cfg.setdefault('rigid',{})['feather']='head'; c.zb=skinp.face_marks(c)['eye'][2]+.062; return c
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c); fl=c.fl
    if m=='linen':
        r=flat(P,(.80,.74,.62),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.185,.200,.155); v=(np.abs(P[...,0])<=.088)&(P[...,2]<H['spine.003'][2]+.09)&(P[...,2]>zw-.1); r[0][v]=(.42,.290,.165); return r
    if m=='coat': return flat(P,(.255,.275,.215),3,.12,(.17,.13,.09),hem=fl+.36)
    if m=='vest': return flat(P,(.500,.345,.200),4,.08)
    if m=='scarf': return flat(P,(.300,.215,.155),6,.30)
    if m=='trouser': return flat(P,(.300,.245,.180),5,.10,(.24,.17,.12),hem=fl+.22)
    if m=='boot': return flat(P,(.165,.110,.085),2,.2,(.24,.17,.12),hem=fl+.10)
    if m=='felt': r=flat(P,(.330,.290,.235),9,.14); k=np.abs(P[...,2]-(c.zb+.018))<.013; r[0][k]=(.16,.10,.07); return r
    if m=='feather': r=flat(P,(.62,.50,.36),3,.1); g=(np.abs(((P[...,1]*30)%1)-.5)<.20); r[0][g]=(.24,.15,.10); return r
    if m=='brass': return flat(P,(.70,.50,.20),3,.2)
    if m in('hair','hair2'): return hairpaint(P*np.array((1,1,.2)),N,HAIR if m=='hair' else np.array(HAIR)*.85,3,shine=(1.5,1.45,1.4),curl=200)
    return flat(P,(.38,.215,.125),7,.12)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/crowe_eye.webp',iris=(.50,.46,.30),white=(.92,.88,.82),ri=.108); Z=int(os.environ.get('TEX','2048')); pn=skinpaint(c,dict(st,hair=np.array(st['beardtone']))) if False else skinpaint(c,st); finish(c,min(Z,2048),painter,skin=body_skin(pn),hair=None,skin_size=min(Z,1024),morphs=False)
