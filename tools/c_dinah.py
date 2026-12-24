from parts import *
cfg=dict(name='dinah',shape=dict(race={'african':1},gender='female',age=.08,muscle=.55,weight=.5,height=.1,prop=.7,extra={'eyes/l-eye-scale-incr':.35,'eyes/r-eye-scale-incr':.35,'chin/chin-width-decr':.5,'cheek/l-cheek-bones-incr':.35,'cheek/r-cheek-bones-incr':.35,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.3}),brow=.62)
c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
s=shirt(c,cut=.55,infl=.012,tris=1700,mat='dress',tuck=True,low=.08); boots(c,top=.07,tris=800); k=skirt(c,bottom=.16,tris=1900,flare=1.20)
for q in 'LR': a=H[f'forearm.{q}'];e=H[f'hand.{q}']; band(c,'cuff'+q,s,a+(e-a)*.50,e-a,.03,off=-.001,thick=.006,mat='dress',tris=200,Rmax=.12)
band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.04,off=.0,thick=.004,mat='apron',tris=300,Rmax=.4)
# apron panel laid on the skirt front
t=bvh(k); V=[];F=[];nx,nz=13,16
for i in range(nz):
    z=zw+.005-i/(nz-1)*.52
    for j in range(nx):
        x=(j/(nx-1)-.5)*(.30+.10*i/nz); h=t.ray_cast(Vector((x,-.9,z)),Vector((0,1,0)),2)[0]; y=h.y if h else H['hips'][1]-.15; V.append((x,y-.016-.035*(i/nz)**.6,z))
for i in range(nz-1):
    for j in range(nx-1): a=i*nx+j; F.append([a,a+nx,a+nx+1,a+1])
o=bl.mesh('apron',V,F); so=o.modifiers.new('so','SOLIDIFY'); so.thickness=.003; bl.apply(o); fixn(o); add(c,o,420,'apron')
body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.2)&(c.P[:,2]<zw+.1)); wrap_cloth(c,'wrap',knot='front',seed=1)
def painter(c,m,nm,P,N,ao):
    if m=='dress': r=fb.cloth(P,N,ao,(.36,.205,.13),'rough_linen',8,.5,hem=fl+.18,seed=3); g=(np.abs(((P[...,0]*22)%1)-.5)<.09)|(np.abs(((P[...,2]*22+P[...,1]*22)%1)-.5)<.09); r[0][:]=r[0]*(1-.22*g[...,None]); return r
    if m=='apron': return fb.cloth(P,N,ao,(.62,.57,.47),'rough_linen',8,.7,seed=4)
    if m=='wrap': return fb.cloth(P,N,ao,(.62,.42,.14),'rough_linen',8,.35,seed=6)
    r=fb.leather(P,N,ao,(.12,.08,.055),2,.4); return r
finish(c,1024,painter,skin=skinp.make_skin('young_darkskinned_male_diffuse',tone=(1.12,1.07,1.04),beard=0,sweat=.4),hair=None)
