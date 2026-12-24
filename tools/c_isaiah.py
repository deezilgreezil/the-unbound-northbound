from chars import *; import skinp, fabrics as fb
cfg=dict(name='isaiah',shape=dict(race={'african':1},age=.13,muscle=.86,weight=.52,height=.05,prop=.75,extra={'chin/chin-prominent-incr':.25,'chin/chin-width-incr':.35,'nose/nose-scale-horiz-decr':.12,'eyes/l-eye-scale-incr':.12,'eyes/r-eye-scale-incr':.12,'cheek/l-cheek-bones-incr':.4,'cheek/r-cheek-bones-incr':.4}),rigid={'cuffL':'forearm.L'})
import os
for k in list(cfg['shape']['extra']):
    if not os.path.exists(mh.MH+'/targets/'+k+'.target'): print('missing',k); del cfg['shape']['extra'][k]
c=start(cfg); H=c.HB; zw=waistz(c)
sh=shirt(c,cut=.12,open_front=(.045,H['spine.003'][2]+.27)); log('shirt')
tr=trousers(c); log('trousers')
for s in 'LR':
    a=H[f'forearm.{s}'];e=H[f'hand.{s}']; band(c,'roll'+s,sh,a+(e-a)*.06,e-a,.035,off=-.001,thick=.007,mat='linen',tris=260,jit=.002,Rmax=.12)
    band(c,'hem'+s,tr,[H[f'foot.{s}'][0],H[f'foot.{s}'][1],H[f'foot.{s}'][2]+.055],(0,0,1),.03,off=.0,thick=.004,mat='trouser',tris=200,Rmax=.12)
band(c,'waist',tr,[0,H['hips'][1],zw-.012],(0,0,1),.045,off=.002,thick=.005,mat='trouser2',tris=320,Rmax=.35)
boots(c)
U=join_tmp([sh,tr,c.parts[-2][0]]); 
top=H['neck'][2]; ch=H['spine.003'][2]; cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02; ctr=np.array([0,cy,(zw+top)/2+.02])
for s in (1,-1):
    ringstrap(c,'brace%d'%s,U,ctr+np.array([.088*s,0,0]),(1,0,.0),.032,a0=-158,a1=158,off=.006,mat='brace',tris=260,n=70,Rmax=.42)
J=join_tmp([U]+[p[0] for p in c.parts if p[0].name.startswith('brace')])
sh_=np.array([-.115,cy,top+.03]); hp=np.array([.19,cy,zw-.02]); dv=(hp-sh_)/np.linalg.norm(hp-sh_); ax=np.cross(dv,np.array([0,1.,0])); mid=(sh_+hp)/2
ringstrap(c,'sstrap',J,mid,ax,.038,off=.007,mat='leather',tris=420,n=100,up=-dv,Rmax=.5)
hipL=np.array(H['thigh.L']); sx=hipL[0]+.115; sy=hipL[1]+.03; sz=zw-.115
bag=[box('b1',(.075,.23,.19),(sx+.012,sy,sz),.018,rot=(0,.10,0),seg=3),box('b2',(.082,.238,.10),(sx+.016,sy,sz+.052),.014,rot=(0,.10,0),seg=2)]
bl.sel(*bag); bpy.ops.object.join(); add(c,bag[0],420,'leather'); c.parts[-1][0].name='bag'; cfg['rigid']['bag']='hips'
for dy in (-.06,.06): add(c,box('bk%d'%(dy>0),(.012,.022,.05),(sx+.058,sy+dy,sz-.0),.003,rot=(0,.10,0),seg=1),44,'brass'); cfg['rigid']['bk%d'%(dy>0)]='hips'
# indigo kerchief at the throat
nk=join_tmp([c.body]); band(c,'kerchief',join_tmp([sh]),np.array(H['neck'])+np.array([0,-.012,.028]),(0,-.32,1),.042,off=-.004,thick=.011,mat='indigo',tris=420,rows=5,jit=.006,Rmax=.16)
kf=bvh(U).find_nearest(Vector((0,-.3,top-.015))); p0=kf[0]+Vector((0,-.012,.03)); k1=tube([p0+Vector((0,0,.008)),p0+Vector((.012,-.006,-.02)),p0+Vector((.022,-.002,-.055)),p0+Vector((.026,.0,-.085))],[.013,.011,.016,.003]); k2=tube([p0,p0+Vector((-.014,-.006,-.022)),p0+Vector((-.026,-.002,-.05)),p0+Vector((-.036,.0,-.072))],[.012,.011,.015,.003]); k3=tube([p0+Vector((-.012,0,.004)),p0+Vector((0,-.012,.004)),p0+Vector((.012,0,.004))],[.011,.014,.011]); bl.sel(k1,k2,k3); bpy.ops.object.join(); add(c,k1,240,'indigo'); k1.name='knot'
# broken shackle on the left wrist: he cut the chain himself
a=H['forearm.L'];e=H['hand.L']; band(c,'cuffL',c.body,a+(e-a)*.88,e-a,.026,off=.003,thick=.006,mat='iron',tris=260,rows=3,Rmax=.09)
d=(e-a)/np.linalg.norm(e-a); q=bvh(c.body).find_nearest(Vector(a+(e-a)*.88+np.array([0,-.1,-.05])))[0]; o=chain(c,[np.array(q)+np.array([0,-.018,-.004]),np.array(q)+np.array([.004,-.03,-.075])],R=.013,r=.0036,tris=70); o.name='links'; cfg['rigid']['links']='forearm.L'
log('parts',len(c.parts))
fl=c.fl
def painter(c,m,nm,P,N,ao):
    if m=='linen': return fb.cloth(P,N,ao,(.74,.68,.56),'rough_linen',8,.55,seed=3)
    if m=='trouser': return fb.cloth(P,N,ao,(.215,.185,.155),'poly_wool_herringbone',7,.7,hem=fl+.05,seed=11)
    if m=='trouser2': return fb.cloth(P,N,ao,(.17,.145,.12),'poly_wool_herringbone',7,.5,seed=11)
    if m=='brace': return fb.leather(P,N,ao,(.20,.115,.065),4,.6)
    if m=='leather': return fb.leather(P,N,ao,(.235,.13,.07),7,.7)
    if m=='boot':
        r=fb.leather(P,N,ao,(.115,.078,.052),2,.4); k=pt.smoothstep(fl+.14,fl+.02,P[...,2])*(.4+.6*pt.fbm(P,20,3,8)); s=(P[...,2]<fl+.018); col=r[0]*(1-k[...,None])+np.array((.13,.095,.062))*k[...,None]; col[s]*=.45; return col,np.clip(r[1]+k*.4,0,1),r[2],r[3]
    if m=='indigo': return fb.cloth(P,N,ao,(.075,.115,.27),'rough_linen',10,.35,seed=8)
    if m=='iron': return fb.iron(P,N,ao,3,.5)
    if m=='brass': return np.ones_like(P)*np.array((.42,.30,.13)),np.full(len(P),.42),np.full(len(P),.9),None
    if m=='horn': return np.ones_like(P)*np.array((.18,.13,.09)),np.full(len(P),.4),np.zeros(len(P)),None
def scar(c,P,N,MU,col,rough,hgt):
    k=skinp.face_marks(c); L=skinp.face_marks(c)
    # old burn flecks on forearms from the forge, a healed cut through the left brow
    fa=pt.smoothstep(.5,.62,np.abs(P[...,0])/.62)*pt.smoothstep(.70,.78,pt.vnoise(P,55,3)); col=col*(1-fa[...,None]*.55)+np.array((.36,.22,.17))*fa[...,None]*.55
    x=P[...,0]-k['ex']*1.18; z=P[...,2]-(k['eye'][2]+.018); s=np.exp(-((x+z*.35)/.0016)**2)*np.exp(-(z/.014)**4)*(P[...,1]<k['mf']+.05); col=col*(1-s[...,None]*.7)+np.array((.42,.27,.21))*s[...,None]*.7; hgt=hgt-s*2
    return col,rough,hgt
skinp.eye_texture(OUT+'/eye_brown.webp')
finish(c,1024,painter,skin=skinp.make_skin(tone=(.98,.95,.93),beard=.85,grey=.12,sweat=.5,paintfn=scar),hair=lambda c:skinp.hair_shells(c,6,.0085,.0048))
