from parts import *
cfg=dict(name='josiah',shape=dict(race={'african':1},age=.42,muscle=.45,weight=.36,height=-.05,prop=.5),brow=.7)
c=start(cfg); zw=waistz(c); s=shirt(c,cut=.85,infl=.014,tris=2300,tuck=False,low=.14,open_front=(.05,c.HB['spine.003'][2]+.2)); t=trousers(c,ank=.12,tris=1800)
ragged(c,s,zw-.10,.09,3,holes=.10); ragged_sleeve(c,s,.62,.12,5); ragged(c,t,c.fl+.27,.14,7,holes=.06); fl=c.fl
c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12))
def painter(c,m,nm,P,N,ao):
    if m=='linen': r=fb.cloth(P,N,ao,(.56,.52,.44),'rough_linen',8,.8,seed=5); b_=pt.smoothstep(.55,.72,pt.fbm(P,9,3,71)-np.abs(P[...,0]+.06)*1.2+.12)*(P[...,1]<0); r[0][:]=r[0]*(1-b_[...,None]*.85)+np.array((.20,.03,.02))*b_[...,None]*.85; return r
    return fb.cloth(P,N,ao,(.24,.22,.19),'hessian_230',6,.9,hem=fl+.25,seed=6)
finish(c,1024,painter,skin=skinp.make_skin('middleage_darkskinned_male_diffuse',tone=(.95,.93,.92),beard=.6,grey=.45,sweat=1,veins=.22),hair=lambda c:skinp.hair_shells(c,5,.008,.004))
