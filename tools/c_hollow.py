from parts import *
import sys
which=sys.argv[1]
if which=='a': cfg=dict(name='hollow_a',seed=1,shape=dict(race={'african':1},age=.3,muscle=.42,weight=.12,height=.15,prop=.3),eyetex='eye_root.webp',brow=.5)
else: cfg=dict(name='hollow_b',seed=5,shape=dict(race={'african':.8,'caucasian':.2},gender='female',age=.35,muscle=.4,weight=.18,height=.1,prop=.4),eyetex='eye_root.webp',brow=.4)
c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
if which=='a':
    t=trousers(c,ank=.10,tris=1100); ragged(c,t,fl+.36,.22,9,holes=.10); c.cover[:]=False
    seeds=[H['shoulder.R']+np.array([-.03,.03,.03]),H['spine.003']+np.array([.05,.12,.16]),H['spine.003']+np.array([-.06,.12,.10]),H['neck']+np.array([-.05,.03,.03]),H['spine.002']+np.array([.04,-.14,.10]),H['upper_arm.R'],H['spine.003']+np.array([-.10,-.12,.12]),H['neck']+np.array([.02,.06,.06]),H['forearm.R'],H['shin.L'],H['head']+np.array([-.07,-.02,.06])]
else:
    o=shirt(c,cut=.35,infl=.015,tris=1300,tuck=False,low=.10); sk=skirt(c,bottom=.30,tris=1100,flare=1.08,frames=22); ragged(c,sk,fl+.42,.30,4,holes=.08); ragged_sleeve(c,o,.12,.2,6); c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.6)&(np.abs(c.P[:,2]-zw)<.12))
    U=join_tmp([o]); seeds=[H['shoulder.L']+np.array([.03,.03,.03]),H['neck']+np.array([.05,.03,.05]),H['upper_arm.L'],H['forearm.L'],H['neck']+np.array([-.02,.06,.03]),H['head']+np.array([.07,.0,.05]),H['forearm.R'],H['shin.R']]
surf=c.body if which=='a' else join_tmp([c.body,c.shirt]); tendrils(c,surf,seeds,.30,.013,seed=cfg['seed'],tris=110,out=.012,steps=14)
# spikes of root lifting off the back
rng=np.random.default_rng(cfg['seed']); t=bvh(surf); sp=[]
for i in range(7):
    p=H['spine.003']+np.array([rng.uniform(-.11,.11),.2,rng.uniform(-.02,.30)]); h,n,_,_=t.find_nearest(Vector(p)); L=rng.uniform(.06,.17); u=(n+Vector((0,0,.8))+Vector(rng.normal(size=3))*.25).normalized(); side=Vector(rng.normal(size=3))*.03; sp.append(tube([h-n*.01,h+u*L*.4+side*.4,h+u*L*.75+side,h+u*L+side*.3],[.012,.009,.006,.0015],6))
bl.sel(*sp); bpy.ops.object.join(); sp[0].name='spikes'; add(c,sp[0],520,'root')
def painter(c,m,nm,P,N,ao):
    if m=='root': return fb.root(P,N,ao,3)
    if m=='linen' or m=='dress': return fb.cloth(P,N,ao,(.44,.40,.34) if m=='linen' else (.34,.27,.22),'rough_linen',8,1.0,hem=fl+.4,seed=6)
    return fb.cloth(P,N,ao,(.21,.19,.17),'hessian_230',6,1.0,hem=fl+.3,seed=2)
def pf(c,P,N,MU,col,rough,hgt):
    # sunken, ashen, split where the Root has come through
    g=pt.lum(col); col=col*.62+g*np.array((.86,.88,.78))*.38; sp=pt.smoothstep(.885,.95,pt.ridged(P,8,2,cfg['seed']+60)); col=col*(1-sp[...,None])+np.array((.26,.035,.03))*sp[...,None]; rough=rough*(1-sp)+.42*sp; hgt=hgt-sp*1.2
    k=skinp.face_marks(c); e=np.exp(-(((np.abs(P[...,0])-k['ex'])/.024)**2+((P[...,2]-k['eye'][2])/.02)**2))*(P[...,1]<k['mf']+.06); col=col*(1-.7*e[...,None]); return col,rough,hgt
skinp.eye_texture(OUT+'/eye_root.webp',iris=(.75,.42,.10),scl=(.42,.30,.24))
finish(c,768,painter,skin=skinp.make_skin('middleage_darkskinned_male_diffuse',tone=(1.05,1.03,1.0),beard=.0,sweat=1,veins=.95,paintfn=pf),headdec=1.0,morphs=False,skin_size=1024)
