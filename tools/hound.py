"""The Hounds: a tracking dog overgrown by The Root. Modelled, painted, rigged and animated from scratch."""
import json,sys,time
import garments as G; from garments import *
import paint as pt, fabrics as fb, glb
from chars import tube, OUT
bl.reset()
S=1.0
# joints (Blender coords: x right-left, -y forward, z up), metres; shoulder height about .68
J=dict(hips=(0,.36,.66),spine1=(0,.20,.68),spine2=(0,.0,.67),chest=(0,-.20,.66),neck=(0,-.38,.72),head=(0,-.55,.86),jaw=(0,-.60,.825),nose=(0,-.83,.80),tail1=(0,.44,.66),tail2=(0,.60,.56),tail3=(0,.74,.46))
for s,x in (('L',.095),('R',-.095)):
    J.update({f'scap.{s}':(x*.8,-.27,.62),f'arm.{s}':(x*1.05,-.31,.47),f'fore.{s}':(x*1.05,-.23,.36),f'paw.{s}':(x*1.05,-.27,.085),f'pawt.{s}':(x*1.05,-.35,.03),
              f'thigh.{s}':(x*.9,.33,.60),f'shin.{s}':(x*1.2,.24,.38),f'hock.{s}':(x*1.2,.42,.235),f'foot.{s}':(x*1.2,.375,.07),f'foott.{s}':(x*1.2,.29,.03)})
J={k:np.array(v) for k,v in J.items()}
def loft(pts,n=18,cap=True):
    """pts: (centre, rx, rz, tilt)"""
    V=[];F=[];C=[np.array(p[0],float) for p in pts]
    for i,p in enumerate(pts):
        d=Vector(C[min(i+1,len(C)-1)]-C[max(i-1,0)]).normalized(); sd=Vector((1,0,0)); up=sd.cross(d).normalized(); up=up if up.z>=-1e-3 else -up
        for j in range(n):
            a=2*math.pi*j/n; V.append(tuple(Vector(C[i])+sd*math.cos(a)*p[1]+up*math.sin(a)*p[2]*(1.0 if math.sin(a)>0 else (p[3] if len(p)>3 else 1))))
    for i in range(len(pts)-1):
        for j in range(n): k=(j+1)%n; F.append([i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j])
    if cap: F.append(list(range(n))); F.append([(len(pts)-1)*n+j for j in range(n)][::-1])
    o=bl.mesh('loft',V,F); fixn(o); return o
body=loft([((0,.47,.655),.03,.03),((0,.43,.655),.075,.085),((0,.34,.655),.105,.115),((0,.22,.665),.088,.095),((0,.08,.655),.095,.105),((0,-.06,.63),.118,.14),((0,-.19,.61),.128,.168),((0,-.30,.625),.112,.155),((0,-.39,.69),.082,.115),((0,-.47,.76),.070,.092),((0,-.545,.835),.066,.078),((0,-.60,.86),.058,.06)])
skull=loft([((0,-.50,.862),.045,.045),((0,-.54,.872),.074,.068),((0,-.60,.872),.078,.066),((0,-.655,.858),.062,.050),((0,-.70,.846),.047,.044),((0,-.75,.840),.041,.039),((0,-.79,.836),.037,.035),((0,-.812,.832),.024,.024)])
jaw=loft([((0,-.565,.832),.050,.026),((0,-.63,.806),.048,.026),((0,-.69,.790),.036,.020),((0,-.745,.782),.030,.016),((0,-.785,.782),.018,.011)])
legs=[]
for s in 'LR':
    f=lambda n:J[n+'.'+s]; x=np.array([1,0,0])*(1 if s=='L' else -1)
    legs.append(loft([(f('scap')+[0,.02,.05],.03,.05),(f('scap'),.052,.085),(f('arm')*.5+f('scap')*.5,.05,.078),(f('arm')+[0,.02,0],.042,.058),(f('fore')+[0,.0,.01],.036,.047),(f('fore')*.55+f('paw')*.45,.029,.034),(f('paw')+[0,0,.03],.027,.030),(f('paw')+[0,-.01,-.01],.031,.033),(f('pawt')+[0,.035,.0],.034,.022),(f('pawt')+[0,-.02,-.006],.028,.016)],14))
    legs.append(loft([(f('thigh')+[0,.02,.05],.035,.06),(f('thigh')+[0,0,-.02],.062,.115),(f('thigh')*.5+f('shin')*.5,.056,.092),(f('shin'),.040,.052),(f('shin')*.5+f('hock')*.5,.035,.045),(f('hock'),.028,.036),(f('hock')*.4+f('foot')*.6,.025,.029),(f('foot')+[0,-.01,-.01],.029,.031),(f('foott')+[0,.03,.0],.032,.021),(f('foott')+[0,-.02,-.006],.027,.015)],14))
tail=loft([(J['tail1']+[0,-.04,0],.035,.035),(J['tail1'],.028,.028),(J['tail2'],.017,.017),(J['tail3'],.006,.006)],10)
ears=[]
for sg in (1,-1):
    e=loft([((sg*.055,-.555,.915),.004,.022),((sg*.082,-.545,.92),.008,.034),((sg*.105,-.54,.885),.006,.034),((sg*.108,-.55,.83),.004,.022),((sg*.104,-.56,.80),.002,.006)],8); ears.append(e)
bl.sel(body,skull,tail,*legs,*ears); bpy.ops.object.join(); dog=body
def rm(o,v,it):
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=v; bl.apply(o); s=o.modifiers.new('s','SMOOTH'); s.factor=.5; s.iterations=it; bl.apply(o)
rm(dog,.0066,6); rm(jaw,.006,3)
# anatomy: ribs, spine ridge, wasted belly, muscle noise
P=bl.co(dog); N=bl.normals(dog); y=P[:,1]; ribs=np.exp(-((y+.10)/.17)**4)*np.exp(-((P[:,2]-.62)/.10)**4)*np.sin((y+P[:,2]*.35)*2*math.pi/.042); ridge=np.exp(-(P[:,0]/.018)**2)*(P[:,2]>.68)*(y>-.35)*(y<.42)*(.6+.4*np.sin(y*2*math.pi/.055)); mus=pt.fbm(P,11,3,3)-.5; hdm=y<-.52
sock=sum(np.exp(-(((P[:,0]-sg*.050)/.017)**2+((y+.668)/.02)**2+((P[:,2]-.885)/.015)**2)) for sg in(1,-1)); snarl=np.exp(-((y+.74)/.05)**2)*(P[:,2]>.835)*np.sin(y*2*math.pi/.016)*.4
P+=N*(ribs*.0065*(np.abs(P[:,0])>.03)+ridge*.010+mus*np.where(hdm,.008,.022)-sock*.016+snarl*.004)[:,None]; bl.setco(dog,P); bl.smooth(dog); bl.smooth(jaw)
# eyes, teeth, tongue
ex=[]
for sg in(1,-1): bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.0105,location=(sg*.046,-.660,.884)); ex.append(bpy.context.object)
bl.sel(*ex); bpy.ops.object.join(); eyes=ex[0]
def cone(p,d,L,r): return tube([p,p+d*L*.5,p+d*L],[r,r*.7,r*.08],5)
tu=[];tl=[]
for i in range(9):
    for sg in(1,-1):
        yy=-.675-i*.0145; L=.030 if i==6 else .014+.005*(i%2); wx=.036-.0012*i; tu.append(cone(Vector((sg*wx,yy,.813)),Vector((0,0,-1)),L,.0042)); 
        if i<8: tl.append(cone(Vector((sg*(wx-.007),yy+.004,.788)),Vector((0,0,1)),L*.85,.0036))
bl.sel(*tu); bpy.ops.object.join(); tu=tu[0]; bl.sel(*tl); bpy.ops.object.join(); tl=tl[0]
# root growths: spine crest, one shoulder split open, tendrils
bm=bmesh.new(); bm.from_mesh(dog.data); tr=BVHTree.FromBMesh(bm); rng=np.random.default_rng(5); sp=[]
for i in range(17):
    yy=rng.uniform(-.42,.34); xx=rng.normal()*.035+.02; h=tr.ray_cast(Vector((xx,yy,1.3)),Vector((0,0,-1)))[0]
    if h is None: continue
    L=rng.uniform(.05,.16)*(1.3 if yy<-.05 else .8); u=Vector((xx*4,rng.uniform(.1,.7),1)).normalized(); sd=Vector(rng.normal(size=3))*.025; sp.append(tube([h-u*.012,h+u*L*.4+sd*.5,h+u*L*.75+sd,h+u*L],[.011,.008,.005,.001],6))
for i in range(10):
    p=Vector((rng.choice([-1,1])*.2,rng.uniform(-.35,.35),rng.uniform(.5,.8))); h,n,_,_=tr.find_nearest(p); d=Vector(rng.normal(size=3)); pts=[];rd=[]
    for k in range(12):
        pts.append(h+n*.006); rd.append(.010*(1-k/14)); d=(d+Vector(rng.normal(size=3))*.6); d=(d-n*d.dot(n)).normalized(); h,n,_,_=tr.find_nearest(h+d*.026)
    sp.append(tube(pts,rd,6))
bl.sel(*sp); bpy.ops.object.join(); root=sp[0]
parts=[(dog,5200,'hide'),(jaw,500,'hide'),(tu,300,'tooth'),(tl,260,'tooth'),(eyes,220,'eye'),(root,1900,'root')]
BON=['hips','spine1','spine2','chest','neck','head','jaw','tail1','tail2']+[f'{b_}.{s}' for s in 'LR' for b_ in('scap','arm','fore','paw','thigh','shin','hock','foot')]
PAR={'hips':None,'spine1':'hips','spine2':'spine1','chest':'spine2','neck':'chest','head':'neck','jaw':'head','tail1':'hips','tail2':'tail1'}
NXT={'hips':'spine1','spine1':'spine2','spine2':'chest','chest':'neck','neck':'head','head':'nose','jaw':'nose','tail1':'tail2','tail2':'tail3'}
for s in 'LR':
    for a,p,n in(('scap','chest','arm'),('arm','scap','fore'),('fore','arm','paw'),('paw','fore','pawt'),('thigh','hips','shin'),('shin','thigh','hock'),('hock','shin','foot'),('foot','hock','foott')): PAR[f'{a}.{s}']=p if p in('chest','hips') else f'{p}.{s}'; NXT[f'{a}.{s}']=f'{n}.{s}'
bi={k:i for i,k in enumerate(BON)}
def segd(P,a,b_): d=b_-a; t=np.clip(((P-a)@d)/(d@d),0,1); return np.linalg.norm(P-a-np.outer(t,d),axis=1)
def autow(P):
    D=np.stack([segd(P,J[k],J[NXT[k]]) for k in BON],1)
    rad=np.array([.10 if k in('hips','spine1','spine2') else .13 if k=='chest' else .075 if k in('neck','head') else .035 if k=='jaw' else .03 if 'tail' in k else .055 if k[:4] in('scap','thig') else .03 for k in BON]); x=P[:,0]
    for k in BON:
        if k[-2:]=='.L': D[:,bi[k]]+=np.clip(.015-x,0,1)*6
        if k[-2:]=='.R': D[:,bi[k]]+=np.clip(x+.015,0,1)*6
    D[:,bi['jaw']]=9; w=np.exp(-(D/rad)**2*2.2)+1e-9; i=np.argsort(-w,1)[:,4:]; np.put_along_axis(w,i,0,1); return w/w.sum(1)[:,None]
lows=[]
for k,(o,n,m) in enumerate(parts):
    l=o.copy(); l.data=o.data.copy(); bpy.context.collection.objects.link(l); t=sum(len(p.vertices)-2 for p in l.data.polygons)
    if t>n: d=l.modifiers.new('d','DECIMATE'); d.ratio=n/t; bl.apply(l)
    at=l.data.attributes.new('part','INT','POINT'); at.data.foreach_set('value',[k]*len(l.data.vertices)); lows.append(l)
low=lows[0]; bl.sel(*lows); bpy.ops.object.join()
while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
low.data.uv_layers.new(name='UV'); bl.sel(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=1.25,island_margin=.004); bpy.ops.uv.pack_islands(margin=.004); bpy.ops.object.mode_set(mode='OBJECT'); bl.smooth(low)
size=1024; m=bpy.data.materials.new('bk'); m.use_nodes=True; low.data.materials.clear(); low.data.materials.append(m); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.render.bake.use_selected_to_active=True; sc.render.bake.cage_extrusion=.012; sc.render.bake.max_ray_distance=.03; imgs={}; sc.world=bpy.data.worlds.new('w')
for kind,smp in(('NORMAL',1),('AO',12)):
    im=bpy.data.images.new(kind,size,size); im.colorspace_settings.name='Non-Color'; nd=m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; m.node_tree.nodes.active=nd; sc.cycles.samples=smp; bl.sel(low,*[p[0] for p in parts]); bpy.context.view_layer.objects.active=low; bpy.ops.object.bake(type=kind,normal_space='TANGENT'); a=np.empty(size*size*4,np.float32); im.pixels.foreach_get(a); imgs[kind]=a.reshape(size,size,4)[::-1,:,:3]
lm=low.data; part=np.empty(len(lm.vertices),int); lm.attributes['part'].data.foreach_get('value',part); tri=np.array([p.vertices[:] for p in lm.polygons]); uv=np.empty(len(lm.loops)*2,np.float32); lm.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); LP=bl.co(low); LN=bl.normals(low)
key=np.c_[tri.ravel(),np.round(uv*8192)]; _,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=tri.ravel()[ui]; pos=LP[vi];nor=LN[vi];u2=uv[ui];tris=inv.ravel().reshape(-1,3);pp=part[vi]
img,mask=pt.raster(u2,tris,np.c_[pos,nor,pp],size); Pm=img[...,:3];Nm=img[...,3:6];K=np.round(img[...,6]).astype(int); ao=imgs['AO'][...,0]; D=np.zeros((size,size,3));O=np.ones((size,size,3));H=np.zeros((size,size))
for k in range(len(parts)):
    s=mask&(K==k); P=Pm[s];N=Nm[s];A=ao[s]; mt=parts[k][2]
    if mt=='hide':
        fur=pt.fbm(P*np.array((1,.18,1)),260,3,2); n=pt.fbm(P,9,4,4); c=np.array((.115,.085,.062))*(.45+1.0*fur)[...,None]*(.65+.7*n)[...,None]; belly=pt.smoothstep(.62,.50,P[:,2])*(N[:,2]<.2); c=c*(1+.5*belly[...,None])
        mg=pt.smoothstep(.56,.68,pt.fbm(P,7,4,12)); sk=np.array((.33,.21,.175))*(.6+.7*pt.fbm(P,40,3,6))[...,None]; c=c*(1-mg[...,None])+sk*mg[...,None]; vn=pt.smoothstep(.80,.93,pt.ridged(P,15,3,3))*mg; c=c*(1-vn[...,None]*.8)+np.array((.05,.015,.02))*vn[...,None]*.8
        wd=pt.smoothstep(.86,.94,pt.ridged(P,5,2,9)); c=c*(1-wd[...,None])+np.array((.30,.035,.03))*wd[...,None]; muz=pt.smoothstep(-.70,-.80,P[:,1]); c=c*(1-.6*muz[...,None]); gum=pt.smoothstep(.022,.008,np.abs(P[:,2]-.808))*(P[:,1]<-.66)*(P[:,1]>-.82); c=c*(1-gum[...,None])+np.array((.26,.06,.055))*gum[...,None]
        D[s]=c; O[s,1]=.78-.3*mg-.25*wd-.25*gum; O[s,2]=0; H[s]=fur*1.6*(1-mg)-wd*2
    elif mt=='tooth': D[s]=np.array((.62,.52,.36))*(.7+.5*pt.fbm(P,90,2,2))[...,None]; O[s,1]=.35; O[s,2]=0
    elif mt=='eye': D[s]=(.95,.50,.10); O[s,1]=.2; O[s,2]=0
    else: a,r,me,h=fb.root(P,N,A,3); D[s]=a;O[s,1]=r;O[s,2]=0;H[s]=h
O[...,0]=ao; D=D*(.5+.5*ao)[...,None]; f=lambda a:pt.dilate(a,mask); nm=pt.mixn(imgs['NORMAL']*2-1,pt.height_to_normal(H,1.0)); pt.save(f(D),OUT+'/hound_o_d.webp'); pt.save(f(O),OUT+'/hound_o_m.webp',80); pt.save(f(nm*.5+.5),OUT+'/hound_o_n.webp',86)
Wt=autow(pos)
for k in(1,3): Wt[pp==k]=0; Wt[pp==k,bi['jaw']]=1
for k in(2,4): Wt[pp==k]=0; Wt[pp==k,bi['head']]=1
np.savez('/root/work/out/hound.npz',pos=pos,nor=nor,uv=u2,tri=tris,W=Wt); json.dump(dict(J={k:v.tolist() for k,v in J.items()},BON=BON,PAR=PAR,NXT=NXT),open('/root/work/out/hound.json','w')); print('hound tris',len(tris))
