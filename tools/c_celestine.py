from parts import *
cfg=dict(name='celestine',shape=dict(race={'african':.75,'caucasian':.25},gender='female',age=.62,muscle=.45,weight=.62,height=-.1,prop=.5),brow=.5)
c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
s=shirt(c,cut=.92,infl=.013,tris=1700,mat='dress',tuck=True,low=.08); boots(c,top=.06,tris=600); k=skirt(c,bottom=.10,tris=1900,flare=1.24)
band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.045,off=.003,thick=.006,mat='sash',tris=300,Rmax=.4)
# shawl over the shoulders
tz=H['neck'][2]; sh=shell_torso(c,'shawl',-.35,.032,'shawl',1500,low=-.10,front_open=(.004,.022,tz-.12)); ragged(c,sh,zw+.13,.006,3,freq=60)
body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.16)&(c.P[:,2]<zw+.1)); wrap_cloth(c,'wrap',knot='front',seed=4,infl=.026)
def painter(c,m,nm,P,N,ao):
    if m=='dress': return fb.cloth(P,N,ao,(.12,.14,.21),'rough_linen',8,.4,hem=fl+.12,seed=3)
    if m=='shawl': r=fb.cloth(P,N,ao,(.40,.33,.25),'hessian_230',5,.4,seed=4); return r
    if m=='wrap': r=fb.cloth(P,N,ao,(.52,.14,.10),'rough_linen',8,.3,seed=6); g=(np.abs(((P[...,0]*30)%1)-.5)<.1)|(np.abs(((P[...,2]*30)%1)-.5)<.1); r[0][:]=r[0]*(1-.0*g[...,None])+np.array((.55,.42,.16))*.45*g[...,None]; return r
    if m=='sash': return fb.cloth(P,N,ao,(.10,.10,.13),'rough_linen',8,.4,seed=4)
    return fb.leather(P,N,ao,(.09,.06,.045),2,.4)
finish(c,1024,painter,skin=skinp.make_skin('old_darkskinned_male_diffuse',tone=(1.10,1.03,.99),beard=0,sweat=.2),hair=None)
