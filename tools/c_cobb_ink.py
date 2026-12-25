import ink; from ink import *; from parts import *
HAIR=(.215,.115,.055)
cfg=dict(name='overseer',out=ink.INKOUT,seed=2,ink=folds(),strokes=dress,eyetex='overseer_eye.webp',shape=dict(race={'caucasian':1},age=.30,muscle=.62,weight=.36,height=.30,prop=.8,extra={'nose/nose-hump-incr':.7,'chin/chin-height-incr':.35,'head/head-invertedtriangular':.35}),warp=warp(head=1.07,eye=(1.10,1.28),jaw=.86,chin=.07,nose=.86,gaunt=.075,brow=.05,hands=1.12))
for k in list(cfg['shape']['extra']):
    if not os.path.exists(mh.MH+'/targets/'+k+'.target'): print('missing',k); del cfg['shape']['extra'][k]
c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
s=shirt(c,cut=.95,infl=.010,tris=900,mat='linen'); t=trousers(c,ank=.02,tris=1100); boots(c,top=.30,tris=1100,infl=.012)
v=shell_torso(c,'vest',-2,.018,'vest',900,low=.05,front_open=(.0,.075,H['spine.003'][2]+.13))
co=shell_torso(c,'coat',.90,.028,'coat',1700,low=.09,front_open=(.075,.05,zw-.1)); tl=skirt(c,'coat',bottom=.44,tris=1500,flare=1.22,frames=26,ztop=zw+.05,front_open=.085,name='tails'); Q=bl.co(tl); hc=np.array(H['hips']); d_=Q-hc; d_[:,2]=0; d_/=np.maximum(np.linalg.norm(d_,axis=1,keepdims=True),1e-6); Q+=d_*(np.clip((zw-Q[:,2])/.12,0,1)*.022)[:,None]; bl.setco(tl,Q); so=tl.modifiers.new('so','SOLIDIFY'); so.thickness=.006; so.offset=1; bl.apply(tl)
band(c,'belt',join_tmp([t,v]),[0,H['hips'][1],zw-.01],(0,0,1),.05,off=.012,thick=.006,mat='leather',tris=240,Rmax=.4)
add(c,box('buckle',(.052,.010,.044),(0,H['hips'][1]-.135,zw-.012),.004,seg=1),40,'brass'); cfg.setdefault('rigid',{})['buckle']='hips'
hat(c,brim=.108,crown=.122,tris=1100,seed=2,lift=.012); k=skinp.face_marks(c); locks(c,k['ear'][2]+.030,n=21,ln=.095,seed=3,wid=.0125); mustache(c,w=.036,h=.0068,drop=.020)
band(c,'scarf',join_tmp([s,v]),np.array(H['neck'])+np.array([0,-.012,.028]),(0,-.32,1),.040,off=-.002,thick=.011,mat='scarf',tris=420,rows=5,jit=.006,Rmax=.16)
N_=H['neck']; xs=ringstrap(c,'xstrap',join_tmp([co]),(np.array([.13,N_[1]-.01,N_[2]+.02])+np.array([-.2,H['hips'][1],zw]))/2,np.cross((np.array([-.2,H['hips'][1],zw])-np.array([.13,N_[1],N_[2]+.02])),np.array([0,1.,0])),.045,off=.006,mat='leather',tris=360,n=90,Rmax=.5,up=np.array([.33,0,.45]))
cfg['_surf']=join_tmp([co,tl,t])
def coat_strokes(c):
    S=[(('coat' if m=='linen' else m),p,[x*1.25 for x in w]) for m,p,w in dress(c) if not (m=='trouser' and abs(p[0][0])<.03)]; hy=H['hips'][1]
    for sg in (1,-1):
        for x,y in ((.13,-.10),(.17,.0),(.12,.12),(.05,.15)): S.append(('coat',[np.array([sg*x,hy+y,zw-.02]),np.array([sg*x*1.12,hy+y*1.15,zw-.18]),np.array([sg*x*1.2,hy+y*1.25,zw-.42])],[3.4,2.6,.4]))
        S.append(('coat',[np.array([sg*.055,-.25,H['neck'][2]+.0]),np.array([sg*.105,-.25,H['spine.003'][2]+.13]),np.array([sg*.060,-.25,H['spine.003'][2]+.02])],[2.2,2.6,2.2]))
    return S
cfg['strokes']=coat_strokes
def painter(c,m,nm,P,N,ao):
    if m=='linen':
        r=flat(P,(.66,.60,.48),1,.14); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.255*.8,.205*.8,.165*.8); v=(np.abs(P[...,0])<=.088)&(P[...,2]<H['spine.003'][2]+.09)&(P[...,2]>zw-.1); r[0][v]=(.22,.055,.042); return r
    if m=='coat': return flat(P,(.255,.205,.165),3,.16,(.17,.12,.085),hem=fl+.36)
    if m=='vest': return flat(P,(.36,.085,.065),4,.2)
    if m=='scarf': return flat(P,(.46,.36,.18),6,.25)
    if m=='trouser': return flat(P,(.34,.30,.25),5,.15,(.18,.13,.09),hem=fl+.22)
    if m=='boot': return flat(P,(.115,.075,.055),2,.25,(.20,.14,.09),hem=fl+.10)
    if m=='felt': r=flat(P,(.115,.085,.075),9,.2); k_=np.abs(P[...,2]-(ZB+.018))<.013; r[0][k_]=(.32,.10,.06); return r
    if m=='brass': return flat(P,(.66,.45,.15),3,.2)
    if m in('hair','hair2'): return hairpaint(P*np.array((1,1,.2)),N,HAIR if m=='hair' else np.array(HAIR)*.8,3,shine=(1.9,1.8,1.6),curl=230)
    return flat(P,(.30,.155,.08),7,.22)
ZB=k['eye'][2]+.062
def mean(p,g):
    D=g['D']*.8; bz=g['bz']; S=g['S']
    for s in (1,-1):
        for q in range(3): p.line([(s*g['oc'][0]+s*3.6,g['oc'][1]-1.6+q*2.2),(s*g['oc'][0]+s*(9-q),g['oc'][1]-4.5+q*4)],[1.1,.1],D)
    p.line([(-20,bz-11),(-6,bz-13),(7,bz-12),(19,bz-14)],[.1,1.3,1.0,.1],D)
    x=-g['oc'][0]+3; p.line([(x+6,g['ic'][1]+13),(x+1,g['ic'][1]+22),(x-5,g['ic'][1]+33)],[.3,2.2,.3],np.minimum(S*1.25,1)); p.line([(x+7,g['ic'][1]+13),(x+2.2,g['ic'][1]+22),(x-3.8,g['ic'][1]+33)],[.1,.9,.1],D)
    p.fill([(-12,g['tz']-3),(0,g['tz']-7),(12,g['tz']-3),(10,g['tz']+2),(0,g['tz']+4),(-10,g['tz']+2)],np.array((.62,.27,.18)),.45)
ink.eye_tex(ink.INKOUT+'/overseer_eye.webp',iris=(.16,.27,.34),white=(.80,.74,.66),ri=.105)
def stub(c,P,N,MU,col,f):
    bm=skinp.beard_mask(c,P)+jag(P,120,3)*.3; q=(bm>.45)&(N[...,1]<.5); col[q]=col[q]*np.array((.70,.66,.68)); d=q&(pt.vnoise(P,1500,4)>.80); col[d]=np.array(HAIR)*.7; return col
st=dict(tone=(.62,.385,.270),shmul=(.60,.46,.46),hair=np.array(HAIR)*.75,lip=(.50,.245,.20),liph=(4.2,6.0),browgap=4.6,browt=6.4,browtilt=4.2,beard=0,scalp=0,gaunt=1.2,fold2=1.0,nosew=13.5,extra=mean,paint=stub)
if __name__=='__main__': finish(c,1024,painter,skin=ink_skin(st,morphs=False),hair=None,morphs=False)
