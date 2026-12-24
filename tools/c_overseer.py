from parts import *
cfg=dict(name='overseer',seed=2,shape=dict(race={'caucasian':1},age=.42,muscle=.62,weight=.62,height=.15,prop=.45),eyetex='eye_root.webp',brow=.9)
c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
s=shirt(c,cut=.95,infl=.010,tris=700,mat='linen'); t=trousers(c,ank=.02,tris=900); boots(c,top=.30,tris=1000,infl=.012)
v=shell_torso(c,'vest',-2,.020,'vest',900,low=.05,front_open=(.0,.075,H['spine.003'][2]+.13))
co=shell_torso(c,'coat',.90,.030,'coat',1500,low=.09,front_open=(.075,.05,zw-.1)); tl=skirt(c,'coat',bottom=.42,tris=1300,flare=1.17,frames=26,ztop=zw+.05,front_open=.085,name='tails'); so=tl.modifiers.new('so','SOLIDIFY'); so.thickness=.005; so.offset=1; bl.apply(tl)
band(c,'belt',join_tmp([t,v]),[0,H['hips'][1],zw-.01],(0,0,1),.05,off=.012,thick=.006,mat='leather',tris=240,Rmax=.4)
hat(c,brim=.095,crown=.125,tris=900,seed=2)
N_=H['neck']; tendrils(c,join_tmp([c.body,s]),[N_+np.array([.06,-.02,.03]),N_+np.array([.05,.03,.06]),N_+np.array([.04,-.05,.0]),H['hand.L'],H['hand.L']+np.array([.02,0,-.03])],.17,.009,seed=4,tris=110,out=.008)
keyr=ringstrap(c,'xstrap',join_tmp([co]),(np.array([.13,N_[1]-.01,N_[2]+.02])+np.array([-.2,H['hips'][1],zw]))/2,np.cross((np.array([-.2,H['hips'][1],zw])-np.array([.13,N_[1],N_[2]+.02])),np.array([0,1.,0])),.045,off=.006,mat='leather',tris=360,n=90,Rmax=.5,up=np.array([.33,0,.45]))
def painter(c,m,nm,P,N,ao):
    if m=='root': return fb.root(P,N,ao,3)
    if m=='linen': return fb.cloth(P,N,ao,(.55,.50,.42),'rough_linen',8,.8,seed=1)
    if m=='coat': return fb.cloth(P,N,ao,(.205,.175,.145),'poly_wool_herringbone',6,.65,hem=fl+.35,seed=3)
    if m=='vest': return fb.cloth(P,N,ao,(.25,.11,.08),'poly_wool_herringbone',8,.5,seed=4)
    if m=='trouser': return fb.cloth(P,N,ao,(.30,.27,.22),'poly_wool_herringbone',7,.7,seed=5)
    if m=='boot': r=fb.leather(P,N,ao,(.10,.066,.045),2,.5); k=pt.smoothstep(fl+.22,fl+.02,P[...,2])*(.4+.6*pt.fbm(P,20,3,8)); return r[0]*(1-k[...,None])+np.array((.14,.10,.065))*k[...,None],np.clip(r[1]+k*.4,0,1),r[2],r[3]
    if m=='felt': return fb.cloth(P,N,ao,(.13,.10,.08),'poly_wool_herringbone',5,.8,seed=9,contrast=.15)
    return fb.leather(P,N,ao,(.19,.11,.06),7,.6)
finish(c,1024,painter,skin=skinp.make_skin('middleage_lightskinned_male_diffuse',tone=(.80,.74,.70),beard=.75,beardcol=(.13,.085,.05),grey=.25,sweat=.6,veins=.55),headdec=1.0,morphs=False,hair=None,skin_size=1024)
